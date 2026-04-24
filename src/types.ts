export type CaseStatus =
  | 'PROCESSING'
  | 'AWAITING_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'COMPLIANT'
  | 'OVERDUE'
  | 'INFORMATIONAL';

export type DashboardSummary = {
  urgent_appeals: number;
  pending_review: number;
  compliant_docs: number;
  ai_confidence: number;
};

export type ActiveTrackItem = {
  case_id: string;
  case_reference: string;
  department: string;
  status: CaseStatus;
  deadline_target: string | null;
  status_color: 'GREEN' | 'AMBER' | 'RED';
};

export type ActivityFeedItem = {
  timestamp: string;
  event_type: string;
  case_reference: string | null;
  actor: string;
  metadata_json: string;
};

export type IngestionJob = {
  id: string;
  case_id: string;
  filename: string;
  stage: string;
  progress: number;
  status: string;
  message: string;
  case_reference: string | null;
  partial_case_reference: string | null;
  partial_petitioner: string | null;
  partial_statutes: string | null;
};

export type CaseRecord = {
  id: string;
  case_reference: string | null;
  court_name: string | null;
  bench_location: string | null;
  order_date: string | null;
  upload_timestamp: string;
  uploaded_by: string | null;
  source: string;
  pdf_path: string;
  status: CaseStatus;
  assigned_department: string | null;
  appeal_window_deadline: string | null;
  compliance_deadline: string | null;
  priority: 'HIGH' | 'MEDIUM' | 'LOW' | null;
};

export type VerificationField = {
  field_name: string;
  value: unknown;
  source_text: string | null;
  offset_start: number | null;
  offset_end: number | null;
  confidence: number;
  confidence_label: 'HIGH' | 'MEDIUM' | 'LOW';
  reviewed: boolean;
  flagged: boolean;
  edited: boolean;
};

export type VerificationResponse = {
  case: CaseRecord;
  fields: VerificationField[];
  llm_reasoning_trace: string;
  raw_text: string;
};

export type ActionPlan = {
  id: string;
  action_type: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  responsible_department: string;
  responsible_department_secondary: string | null;
  appeal_window_deadline: string | null;
  compliance_deadline: string | null;
  compliance_deadline_type: string | null;
  recommended_first_action: string;
  legal_summary: string;
  risk_if_no_action: string;
};

export type ActionItem = {
  id: string;
  action_plan_id: string;
  title: string;
  description: string;
  deadline: string | null;
  responsible_party: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
};

export type ComplianceResponse = {
  case: CaseRecord;
  action_plan: ActionPlan;
  action_items: ActionItem[];
  audit_trail: AuditEvent[];
  precedents: { title: string; relevance: string }[];
};

export type AuditEvent = {
  id: string;
  timestamp: string;
  event_type: string;
  case_reference: string | null;
  actor: string;
  before_json: string;
  after_json: string;
  metadata_json: string;
};

export type AlertItem = {
  id: string;
  created_at: string;
  case_reference: string;
  recipients_json: string;
  message: string;
  severity: string;
  event_type: string;
};
