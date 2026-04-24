import type {
  ActionItem,
  ActiveTrackItem,
  AlertItem,
  AuditEvent,
  CaseRecord,
  ComplianceResponse,
  DashboardSummary,
  IngestionJob,
  VerificationResponse,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

export const api = {
  health: () => request<{ status: string }>('/health'),

  dashboardSummary: () => request<DashboardSummary>('/api/dashboard/summary'),
  activeTrack: (department?: string) =>
    request<ActiveTrackItem[]>(
      `/api/dashboard/active-track${department ? `?department=${encodeURIComponent(department)}` : ''}`,
    ),
  activityFeed: () => request('/api/activity/feed') as Promise<any[]>,

  uploadPdf: async (file: File, uploadedBy: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('uploaded_by', uploadedBy);
    return request<{ job_id: string; case_id: string; status: string }>('/api/ingestion/upload', {
      method: 'POST',
      body: form,
    });
  },

  listJobs: () => request<IngestionJob[]>('/api/ingestion/jobs'),
  getJob: (jobId: string) => request<IngestionJob>(`/api/ingestion/jobs/${jobId}`),
  listCases: (status?: string) => request<CaseRecord[]>(`/api/cases${status ? `?status=${status}` : ''}`),

  getVerification: (caseId: string) => request<VerificationResponse>(`/api/cases/${caseId}/verification`),

  viewField: async (caseId: string, fieldName: string, actor: string) => {
    const form = new FormData();
    form.append('actor', actor);
    return request<{ status: string }>(`/api/cases/${caseId}/fields/${fieldName}/view`, {
      method: 'POST',
      body: form,
    });
  },

  editField: (caseId: string, fieldName: string, payload: { value: unknown; reason: string; actor: string }) =>
    request<{ status: string }>(`/api/cases/${caseId}/fields/${fieldName}/edit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  reviewField: (caseId: string, fieldName: string, payload: { actor: string; flagged: boolean }) =>
    request<{ status: string }>(`/api/cases/${caseId}/fields/${fieldName}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  decideCase: (
    caseId: string,
    payload: {
      decision: 'APPROVE' | 'REJECT';
      actor: string;
      rejection_reason?: string;
      overall_confidence_assessment?: string;
    },
  ) =>
    request<{ status: string; new_status: string }>(`/api/cases/${caseId}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getCompliance: (caseId: string) => request<ComplianceResponse>(`/api/cases/${caseId}/compliance`),

  updateActionItem: (caseId: string, itemId: string, status: ActionItem['status'], actor: string) =>
    request<{ status: string }>(`/api/cases/${caseId}/action-items/${itemId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, actor }),
    }),

  generateBrief: (caseId: string, actor: string) =>
    request<{ brief: string }>(`/api/cases/${caseId}/ias-brief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actor }),
    }),

  audit: () => request<AuditEvent[]>('/api/audit'),
  alerts: () => request<AlertItem[]>('/api/alerts'),
};
