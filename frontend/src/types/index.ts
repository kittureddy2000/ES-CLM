export interface Contract {
  id: string;
  title: string;
  status: 'draft' | 'review' | 'approved' | 'executed' | 'archived';
  category: string;
  value: string | null;
  effective_date: string | null;
  expiration_date: string | null;
  renewal_date: string | null;
  auto_renew: boolean;
  renewal_notice_days: number | null;
  owner_name: string;
  organization_name: string;
  summary: string | null;
  risk_score: number | null;
  risk_summary: string | null;
  content_html: string;
  tags_detail: Tag[];
  comment_count: number;
  clause_count: number;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  contract: string;
  file: string;
  filename: string;
  version: number;
  content_hash: string;
  extracted_text: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'admin' | 'creator' | 'viewer';
  workspace: string | null;
  is_active: boolean;
  date_joined: string;
}

export interface Tag {
  id: string;
  workspace: string;
  name: string;
  color: string;
}

export interface ContractTemplate {
  id: string;
  workspace: string;
  name: string;
  description: string;
  content: Record<string, unknown>;
  content_html: string;
  category: string;
  variables: TemplateVariable[];
  is_active: boolean;
  creator_name: string;
  created_at: string;
  updated_at: string;
}

export interface TemplateVariable {
  name: string;
  type: 'text' | 'number' | 'date' | 'select';
  default: string;
  options?: string[];
}

export interface Clause {
  id: string;
  workspace: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  is_standard: boolean;
  creator_name: string;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: string;
  contract: string;
  user: string;
  user_name: string;
  content: string;
  parent: string | null;
  replies: Comment[];
  reply_count: number;
  created_at: string;
  updated_at: string;
}

export interface AuditTrailEntry {
  id: string;
  contract: string;
  user: string;
  user_name: string;
  action: string;
  action_type: string;
  metadata: Record<string, unknown>;
  timestamp: string;
}

export interface Amendment {
  id: string;
  original_contract: string;
  original_contract_title: string;
  amended_contract: string | null;
  amended_contract_title: string | null;
  title: string;
  reason: string;
  effective_date: string | null;
  created_by_name: string;
  created_at: string;
}

export interface Notification {
  id: string;
  notification_type: string;
  title: string;
  message: string;
  is_read: boolean;
  link: string;
  contract: string | null;
  created_at: string;
}

export interface ContractClause {
  id: string;
  contract: string;
  clause_type: string;
  title: string;
  text: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  risk_explanation: string;
  created_at: string;
}

export interface SignatureRequest {
  id: string;
  contract: string;
  contract_title: string;
  requested_by_name: string;
  message: string;
  status: 'pending' | 'completed' | 'declined' | 'expired';
  signatures: SignatureEntry[];
  created_at: string;
  completed_at: string | null;
}

export interface SignatureEntry {
  id: string;
  signer: string;
  signer_name: string;
  signer_email: string;
  status: 'pending' | 'signed' | 'declined';
  signed_name: string;
  signed_at: string | null;
}

export interface Organization {
  id: string;
  workspace: string;
  name: string;
  domain: string | null;
  contract_count: number;
  created_at: string;
  updated_at: string;
}

export interface WorkflowStep {
  id: string;
  sequence: number;
  approver_role: string;
  role_required: string;
  status: 'pending' | 'approved' | 'rejected';
  comments: string;
  action_taken_at: string | null;
}

export interface Workflow {
  id: string;
  contract: string;
  is_active: boolean;
  steps: WorkflowStep[];
}

export interface Obligation {
  id: string;
  contract: string;
  title: string;
  description: string;
  due_date: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  assignee: string | null;
  assignee_name: string;
  created_at: string;
  updated_at: string;
}
