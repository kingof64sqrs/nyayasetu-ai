import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  ClipboardCheck,
  Clock3,
  FileSearch,
  FileUp,
  Gavel,
  LayoutDashboard,
  Shield,
} from 'lucide-react';
import { api } from './api';
import type {
  ActiveTrackItem,
  AlertItem,
  AuditEvent,
  CaseRecord,
  ComplianceResponse,
  DashboardSummary,
  IngestionJob,
  VerificationField,
  VerificationResponse,
} from './types';

type View = 'dashboard' | 'ingestion' | 'verification' | 'compliance' | 'audit';

function formatTime(value: string | null): string {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleString();
}

function countdown(value: string | null): string {
  if (!value) return 'N/A';
  const target = new Date(value).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return 'OVERDUE';
  const totalMinutes = Math.floor(diff / 1000 / 60);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  return `${String(days).padStart(2, '0')}:${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function App() {
  const [view, setView] = useState<View>('dashboard');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activeTrack, setActiveTrack] = useState<ActiveTrackItem[]>([]);
  const [jobs, setJobs] = useState<IngestionJob[]>([]);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [verification, setVerification] = useState<VerificationResponse | null>(null);
  const [compliance, setCompliance] = useState<ComplianceResponse | null>(null);
  const [brief, setBrief] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const selectedCase = useMemo(() => cases.find((item) => item.id === selectedCaseId) ?? null, [cases, selectedCaseId]);

  async function refreshDashboard() {
    const [s, track, c, a] = await Promise.all([
      api.dashboardSummary(),
      api.activeTrack(),
      api.listCases(),
      api.alerts(),
    ]);
    setSummary(s);
    setActiveTrack(track);
    setCases(c);
    setAlerts(a);
  }

  async function refreshIngestion() {
    const [j, c] = await Promise.all([api.listJobs(), api.listCases()]);
    setJobs(j);
    setCases(c);
  }

  async function refreshAudit() {
    setAudit(await api.audit());
  }

  useEffect(() => {
    (async () => {
      try {
        setError('');
        await Promise.all([refreshDashboard(), refreshIngestion(), refreshAudit()]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load app data');
      }
    })();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      refreshDashboard().catch(() => null);
      refreshIngestion().catch(() => null);
    }, 4000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedCaseId) {
      setVerification(null);
      setCompliance(null);
      return;
    }
    if (view === 'verification') {
      api.getVerification(selectedCaseId).then(setVerification).catch((err) => setError(String(err)));
    }
    if (view === 'compliance') {
      api.getCompliance(selectedCaseId).then(setCompliance).catch((err) => setError(String(err)));
    }
  }, [selectedCaseId, view]);

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return;
    try {
      setBusy(true);
      setError('');
      for (const file of Array.from(files)) {
        await api.uploadPdf(file, 'reviewing.officer@karnataka.gov');
      }
      await refreshIngestion();
      await refreshDashboard();
      setView('ingestion');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  async function openCaseForVerification(caseId: string) {
    setSelectedCaseId(caseId);
    setView('verification');
    const data = await api.getVerification(caseId);
    setVerification(data);
  }

  async function openCaseForCompliance(caseId: string) {
    setSelectedCaseId(caseId);
    setView('compliance');
    const data = await api.getCompliance(caseId);
    setCompliance(data);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <Gavel size={20} />
          <div>
            <h1>NyayaSetu</h1>
            <p>ಕಾನೂನು ಅನುಸರಣೆ ವೇದಿಕೆ</p>
          </div>
        </div>
        <div className="header-actions">
          <label className="upload-inline">
            <FileUp size={16} />
            Upload PDF
            <input type="file" accept="application/pdf" multiple onChange={(e) => handleUpload(e.target.files)} />
          </label>
          <div className="chip">
            <Bell size={14} />
            {alerts.length} alerts
          </div>
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <button className={view === 'dashboard' ? 'active' : ''} onClick={() => setView('dashboard')}>
            <LayoutDashboard size={16} /> Dashboard
          </button>
          <button className={view === 'ingestion' ? 'active' : ''} onClick={() => setView('ingestion')}>
            <FileUp size={16} /> Ingestion
          </button>
          <button className={view === 'verification' ? 'active' : ''} onClick={() => setView('verification')}>
            <FileSearch size={16} /> Verification
          </button>
          <button className={view === 'compliance' ? 'active' : ''} onClick={() => setView('compliance')}>
            <Shield size={16} /> Compliance
          </button>
          <button className={view === 'audit' ? 'active' : ''} onClick={() => setView('audit')}>
            <ClipboardCheck size={16} /> Audit
          </button>
        </aside>

        <main className="content">
          {error && <div className="error">{error}</div>}
          {busy && <div className="notice">Working on your request...</div>}

          {view === 'dashboard' && (
            <section>
              <h2>Command Dashboard</h2>
              <div className="kpi-grid">
                <article className="kpi warning">
                  <h3>Urgent Appeals</h3>
                  <p>{summary?.urgent_appeals ?? 0}</p>
                </article>
                <article className="kpi neutral">
                  <h3>Pending Review</h3>
                  <p>{summary?.pending_review ?? 0}</p>
                </article>
                <article className="kpi success">
                  <h3>Compliant Docs</h3>
                  <p>{summary?.compliant_docs ?? 0}</p>
                </article>
                <article className="kpi accent">
                  <h3>AI Confidence</h3>
                  <p>{summary?.ai_confidence ?? 0}%</p>
                </article>
              </div>

              <div className="panel">
                <h3>Active Compliance Track</h3>
                <table>
                  <thead>
                    <tr>
                      <th>Case</th>
                      <th>Department</th>
                      <th>Status</th>
                      <th>Countdown (d:h:m)</th>
                      <th>Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTrack.map((item) => (
                      <tr key={item.case_id}>
                        <td>{item.case_reference}</td>
                        <td>{item.department ?? 'Unassigned'}</td>
                        <td>{item.status}</td>
                        <td>{countdown(item.deadline_target)}</td>
                        <td>
                          <button onClick={() => openCaseForCompliance(item.case_id)}>View</button>
                        </td>
                      </tr>
                    ))}
                    {activeTrack.length === 0 && (
                      <tr>
                        <td colSpan={5}>No approved cases yet. Approve a case from verification.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="panel">
                <h3>Latest Alerts</h3>
                <ul className="timeline">
                  {alerts.slice(0, 6).map((item) => (
                    <li key={item.id}>
                      <strong>{item.severity}</strong> {item.message}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {view === 'ingestion' && (
            <section>
              <h2>Ingestion Queue</h2>
              <div className="panel">
                <h3>Processing Jobs</h3>
                <table>
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Case Ref (partial)</th>
                      <th>Petitioner (partial)</th>
                      <th>Stage</th>
                      <th>Progress</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((job) => (
                      <tr key={job.id}>
                        <td>{job.filename}</td>
                        <td>{job.partial_case_reference ?? '-'}</td>
                        <td>{job.partial_petitioner ?? '-'}</td>
                        <td>{job.stage}</td>
                        <td>{job.progress}%</td>
                        <td>
                          {job.stage === 'READY_FOR_REVIEW' ? (
                            <button onClick={() => openCaseForVerification(job.case_id)}>Confirm Extraction</button>
                          ) : (
                            <span className="muted">Waiting</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {jobs.length === 0 && (
                      <tr>
                        <td colSpan={6}>Upload PDFs to start the pipeline.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {view === 'verification' && (
            <section>
              <h2>Verification Engine</h2>
              {!selectedCaseId && (
                <div className="panel">
                  <h3>Select Case For Verification</h3>
                  <ul className="case-list">
                    {cases
                      .filter((item) => item.status === 'AWAITING_REVIEW')
                      .map((item) => (
                        <li key={item.id}>
                          <span>{item.case_reference ?? item.id}</span>
                          <button onClick={() => openCaseForVerification(item.id)}>Review</button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {verification && (
                <div className="split">
                  <article className="panel">
                    <h3>Source Text</h3>
                    <pre className="source-box">{verification.raw_text}</pre>
                  </article>

                  <article className="panel">
                    <h3>Extracted Fields</h3>
                    <div className="field-stack">
                      {verification.fields.map((field) => (
                        <div key={field.field_name}>
                          <FieldCard
                            field={field}
                            caseId={verification.case.id}
                            onRefresh={async () => setVerification(await api.getVerification(verification.case.id))}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="actions-row">
                      <button
                        onClick={async () => {
                          if (!verification) return;
                          try {
                            await api.decideCase(verification.case.id, {
                              decision: 'APPROVE',
                              actor: 'reviewing.officer@karnataka.gov',
                              overall_confidence_assessment: 'Verified by officer',
                            });
                            await refreshDashboard();
                            setView('dashboard');
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Approval failed');
                          }
                        }}
                      >
                        <CheckCheck size={16} /> Approve & Finalize
                      </button>
                      <button
                        className="secondary"
                        onClick={async () => {
                          if (!verification) return;
                          const reason = window.prompt('Rejection reason');
                          if (!reason) return;
                          await api.decideCase(verification.case.id, {
                            decision: 'REJECT',
                            actor: 'reviewing.officer@karnataka.gov',
                            rejection_reason: reason,
                          });
                          await refreshDashboard();
                          setView('dashboard');
                        }}
                      >
                        Reject
                      </button>
                    </div>

                    <div className="reasoning">
                      <h4>LLM Reasoning Trace</h4>
                      <p>{verification.llm_reasoning_trace}</p>
                    </div>
                  </article>
                </div>
              )}
            </section>
          )}

          {view === 'compliance' && (
            <section>
              <h2>Compliance Status & Action Plan</h2>
              {!selectedCaseId && (
                <div className="panel">
                  <h3>Select Verified Case</h3>
                  <ul className="case-list">
                    {cases
                      .filter((item) => ['VERIFIED', 'COMPLIANT', 'OVERDUE'].includes(item.status))
                      .map((item) => (
                        <li key={item.id}>
                          <span>{item.case_reference}</span>
                          <button onClick={() => openCaseForCompliance(item.id)}>Open</button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {compliance && (
                <div className="split">
                  <article className="panel">
                    <h3>
                      {compliance.case.case_reference} • {compliance.action_plan.priority}
                    </h3>
                    <p>{compliance.action_plan.legal_summary}</p>
                    <div className="notice-grid">
                      <div>
                        <Clock3 size={14} /> Appeal Deadline: {formatTime(compliance.action_plan.appeal_window_deadline)}
                      </div>
                      <div>
                        <AlertTriangle size={14} /> Compliance Deadline: {formatTime(compliance.action_plan.compliance_deadline)}
                      </div>
                    </div>

                    <h4>Action Items</h4>
                    <ul className="task-list">
                      {compliance.action_items.map((item) => (
                        <li key={item.id}>
                          <div>
                            <strong>{item.title}</strong>
                            <p>{item.description}</p>
                            <small>{item.deadline ? `Deadline: ${formatTime(item.deadline)}` : 'No deadline'}</small>
                          </div>
                          <select
                            value={item.status}
                            onChange={async (e) => {
                              await api.updateActionItem(
                                compliance.case.id,
                                item.id,
                                e.target.value as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED',
                                'decision.maker@karnataka.gov',
                              );
                              setCompliance(await api.getCompliance(compliance.case.id));
                              await refreshDashboard();
                            }}
                          >
                            <option value="PENDING">Pending</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="COMPLETED">Completed</option>
                          </select>
                        </li>
                      ))}
                    </ul>

                    <button
                      onClick={async () => {
                        const generated = await api.generateBrief(compliance.case.id, 'decision.maker@karnataka.gov');
                        setBrief(generated.brief);
                      }}
                    >
                      Generate IAS Brief
                    </button>
                    {brief && <p className="brief">{brief}</p>}
                  </article>

                  <article className="panel">
                    <h3>Audit Trail</h3>
                    <ul className="timeline">
                      {compliance.audit_trail.slice(0, 20).map((item) => (
                        <li key={item.id}>
                          <strong>{item.event_type}</strong> by {item.actor} at {formatTime(item.timestamp)}
                        </li>
                      ))}
                    </ul>
                    <h4>Precedents</h4>
                    <ul className="timeline">
                      {compliance.precedents.map((item) => (
                        <li key={item.title}>
                          <strong>{item.title}</strong> - {item.relevance}
                        </li>
                      ))}
                    </ul>
                  </article>
                </div>
              )}
            </section>
          )}

          {view === 'audit' && (
            <section>
              <h2>System Audit</h2>
              <div className="panel">
                <h3>Immutable Events</h3>
                <table>
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Case</th>
                      <th>Event</th>
                      <th>Actor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.map((item) => (
                      <tr key={item.id}>
                        <td>{formatTime(item.timestamp)}</td>
                        <td>{item.case_reference ?? '-'}</td>
                        <td>{item.event_type}</td>
                        <td>{item.actor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {selectedCase && (
            <div className="footnote">Selected case: {selectedCase.case_reference ?? selectedCase.id}</div>
          )}
        </main>
      </div>
    </div>
  );
}

function FieldCard({
  field,
  caseId,
  onRefresh,
}: {
  field: VerificationField;
  caseId: string;
  onRefresh: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState<string>(typeof field.value === 'string' ? field.value : JSON.stringify(field.value));
  const color = field.confidence >= 90 ? 'good' : field.confidence >= 70 ? 'medium' : 'low';

  return (
    <div className={`field-card ${color}`}>
      <div className="field-head">
        <strong>{field.field_name}</strong>
        <span>{field.confidence}%</span>
      </div>
      {!editing && <p>{typeof field.value === 'string' ? field.value : JSON.stringify(field.value)}</p>}
      {editing && <textarea value={value} onChange={(e) => setValue(e.target.value)} rows={3} />}
      <small>Source: {field.source_text ?? '-'}</small>
      <div className="card-actions">
        <button
          className="secondary"
          onClick={async () => {
            await api.viewField(caseId, field.field_name, 'reviewing.officer@karnataka.gov');
            await onRefresh();
          }}
        >
          Mark Reviewed
        </button>
        <button
          className="secondary"
          onClick={async () => {
            await api.reviewField(caseId, field.field_name, { actor: 'reviewing.officer@karnataka.gov', flagged: true });
            await onRefresh();
          }}
        >
          Flag Review
        </button>
        {!editing ? (
          <button className="secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
        ) : (
          <button
            onClick={async () => {
              await api.editField(caseId, field.field_name, {
                value,
                reason: 'Officer correction after source review',
                actor: 'reviewing.officer@karnataka.gov',
              });
              setEditing(false);
              await onRefresh();
            }}
          >
            Save
          </button>
        )}
      </div>
    </div>
  );
}

export default App;
