import React, { useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import { User, Amendment } from '../types';
import { CommentThread } from './CommentThread';
import { ActivityFeed } from './ActivityFeed';
import { RiskDashboard } from './RiskDashboard';
import { SignaturePanel } from './SignaturePanel';
import { VersionCompare } from './VersionCompare';
import { RedlineEditor } from './RedlineEditor';
import { SharePanel } from './SharePanel';
import { DocumentPreview } from './DocumentPreview';
import {
  DocumentArrowUpIcon,
  SparklesIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowLeftIcon,
  ChatBubbleLeftRightIcon,
  ListBulletIcon,
  ShieldExclamationIcon,
  PencilSquareIcon,
  DocumentCheckIcon,
  TagIcon,
  PencilIcon,
  ShareIcon,
} from '@heroicons/react/24/outline';

interface ContractDetailProps {
  contractId: string;
  currentUser: User | null;
  onBack: () => void;
}

interface WorkflowStep {
  id: string;
  sequence: number;
  approver_role: string;
  role_required: string;
  status: 'pending' | 'approved' | 'rejected';
  comments: string;
  action_taken_at: string | null;
}

interface Workflow {
  id: string;
  steps: WorkflowStep[];
}

interface DocumentItem {
  id: string;
  filename: string;
  file: string;
  version: number;
  uploaded_at: string;
}

interface ContractData {
  id: string;
  title: string;
  status: string;
  category: string;
  value: string | null;
  summary: string | null;
  risk_score: number | null;
  risk_summary: string | null;
  effective_date: string | null;
  expiration_date: string | null;
  renewal_date: string | null;
  auto_renew: boolean;
  owner_name: string;
  organization_name: string;
  documents: DocumentItem[];
  tags_detail: { id: string; name: string; color: string }[];
  content_html: string;
  created_at: string;
}

type DetailTab = 'comments' | 'activity' | 'risk' | 'signatures' | 'amendments' | 'redline' | 'sharing';

export const ContractDetail: React.FC<ContractDetailProps> = ({ contractId, currentUser, onBack }) => {
  const [contract, setContract] = useState<ContractData | null>(null);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [amendments, setAmendments] = useState<Amendment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('comments');
  const [showAmendmentModal, setShowAmendmentModal] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ url: string; filename: string } | null>(null);
  const [amendmentForm, setAmendmentForm] = useState({ title: '', reason: '', effective_date: '' });

  const fetchData = async () => {
    try {
      const [contractRes, workflowRes, amendmentRes] = await Promise.all([
        apiClient.get(`/contracts/${contractId}/`),
        apiClient.get(`/workflows/?contract=${contractId}`),
        apiClient.get(`/amendments/?original_contract=${contractId}`),
      ]);
      setContract(contractRes.data);
      setWorkflows(workflowRes.data);
      setAmendments(amendmentRes.data);
    } catch (err) {
      console.error('Failed to load contract details', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [contractId]);

  const handleUpload = async () => {
    if (!uploadFile) return;
    setUploading(true);
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('contract', contractId);
    formData.append('filename', uploadFile.name);
    try {
      await apiClient.post('/documents/', formData);
      setUploadFile(null);
      fetchData();
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setUploading(false);
    }
  };

  const handleApprove = async (stepId: string) => {
    await apiClient.post(`/workflow-steps/${stepId}/approve/`, { comments: 'Approved via UI' });
    fetchData();
  };

  const handleReject = async (stepId: string) => {
    const reason = prompt('Rejection reason:');
    if (reason !== null) {
      await apiClient.post(`/workflow-steps/${stepId}/reject/`, { comments: reason });
      fetchData();
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    try {
      await apiClient.patch(`/contracts/${contractId}/`, { status: newStatus });
      fetchData();
    } catch (err) {
      console.error('Status change failed', err);
    }
  };

  const handleCreateAmendment = async () => {
    try {
      await apiClient.post('/amendments/', {
        original_contract: contractId,
        title: amendmentForm.title,
        reason: amendmentForm.reason,
        effective_date: amendmentForm.effective_date || null,
      });
      setShowAmendmentModal(false);
      setAmendmentForm({ title: '', reason: '', effective_date: '' });
      fetchData();
    } catch (err) {
      console.error('Failed to create amendment', err);
    }
  };

  if (loading || !contract) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-800',
    review: 'bg-yellow-100 text-yellow-800',
    approved: 'bg-green-100 text-green-800',
    executed: 'bg-blue-100 text-blue-800',
    archived: 'bg-red-100 text-red-800',
  };

  const nextStatusMap: Record<string, { label: string; status: string }> = {
    draft: { label: 'Submit for Review', status: 'review' },
    review: { label: 'Approve', status: 'approved' },
    approved: { label: 'Mark Executed', status: 'executed' },
    executed: { label: 'Archive', status: 'archived' },
  };

  const nextAction = nextStatusMap[contract.status];

  const tabs: { key: DetailTab; label: string; icon: React.ReactNode }[] = [
    { key: 'comments', label: 'Comments', icon: <ChatBubbleLeftRightIcon className="w-4 h-4" /> },
    { key: 'activity', label: 'Activity', icon: <ListBulletIcon className="w-4 h-4" /> },
    { key: 'risk', label: 'Risk Analysis', icon: <ShieldExclamationIcon className="w-4 h-4" /> },
    { key: 'signatures', label: 'Signatures', icon: <DocumentCheckIcon className="w-4 h-4" /> },
    { key: 'amendments', label: `Amendments (${amendments.length})`, icon: <PencilSquareIcon className="w-4 h-4" /> },
    { key: 'redline', label: 'Redline', icon: <PencilIcon className="w-4 h-4" /> },
    { key: 'sharing', label: 'Sharing', icon: <ShareIcon className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="text-gray-500 hover:text-gray-700 p-1 rounded hover:bg-gray-100">
          <ArrowLeftIcon className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{contract.title}</h1>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-sm text-gray-500">Created {new Date(contract.created_at).toLocaleDateString()}</p>
            {contract.category && (
              <span className="text-xs px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-full">{contract.category.toUpperCase()}</span>
            )}
            {contract.tags_detail?.map(tag => (
              <span key={tag.id} className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: tag.color + '20', color: tag.color }}>
                <TagIcon className="w-3 h-3 inline mr-0.5" />
                {tag.name}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {contract.risk_score !== null && (
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold
              ${contract.risk_score <= 25 ? 'bg-green-100 text-green-800' : ''}
              ${contract.risk_score > 25 && contract.risk_score <= 50 ? 'bg-yellow-100 text-yellow-800' : ''}
              ${contract.risk_score > 50 && contract.risk_score <= 75 ? 'bg-orange-100 text-orange-800' : ''}
              ${contract.risk_score > 75 ? 'bg-red-100 text-red-800' : ''}
            `}>
              Risk: {contract.risk_score}
            </span>
          )}
          <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${statusColors[contract.status] || ''}`}>
            {contract.status}
          </span>
          {nextAction && (
            <button
              onClick={() => handleStatusChange(nextAction.status)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition"
            >
              {nextAction.label}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: Details + AI Summary + Documents */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contract Info */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Contract Details</h3>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-gray-500">Value</dt><dd className="font-medium">{contract.value ? `$${parseFloat(contract.value).toLocaleString()}` : '—'}</dd></div>
              <div><dt className="text-gray-500">Owner</dt><dd className="font-medium">{contract.owner_name || '—'}</dd></div>
              <div><dt className="text-gray-500">Effective Date</dt><dd className="font-medium">{contract.effective_date || '—'}</dd></div>
              <div><dt className="text-gray-500">Expiration Date</dt><dd className="font-medium">{contract.expiration_date || '—'}</dd></div>
              <div><dt className="text-gray-500">Organization</dt><dd className="font-medium">{contract.organization_name || '—'}</dd></div>
              {contract.renewal_date && (
                <div><dt className="text-gray-500">Renewal Date</dt><dd className="font-medium">{contract.renewal_date} {contract.auto_renew && <span className="text-xs text-green-600 ml-1">(Auto)</span>}</dd></div>
              )}
            </dl>
          </div>

          {/* AI Summary */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center gap-2 mb-4">
              <SparklesIcon className="w-5 h-5 text-purple-500" />
              <h3 className="text-lg font-semibold text-gray-900">AI Summary</h3>
            </div>
            {contract.summary ? (
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{contract.summary}</p>
            ) : contract.documents && contract.documents.length > 0 ? (
              <div className="flex items-center gap-3 text-sm text-amber-600 bg-amber-50 p-4 rounded-lg">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-amber-600"></div>
                <span>AI is processing this contract... This may take a moment.</span>
              </div>
            ) : (
              <p className="text-sm text-gray-400">Upload a document to generate an AI summary.</p>
            )}
          </div>

          {/* Documents */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Documents</h3>
            {contract.documents && contract.documents.length > 0 ? (
              <ul className="divide-y divide-gray-100">
                {contract.documents.map((doc) => (
                  <li key={doc.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{doc.filename}</p>
                      <p className="text-xs text-gray-500">v{doc.version} — {new Date(doc.uploaded_at).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button onClick={() => setPreviewDoc({ url: doc.file, filename: doc.filename })} className="text-purple-600 text-sm hover:underline">Preview</button>
                      <a href={doc.file} target="_blank" rel="noreferrer" className="text-blue-600 text-sm hover:underline">Download</a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-400">No documents uploaded yet.</p>
            )}
            <div className="mt-4 pt-4 border-t border-gray-100">
              <label className="flex items-center gap-3 cursor-pointer bg-gray-50 rounded-lg p-4 border-2 border-dashed border-gray-300 hover:border-blue-400 transition">
                <DocumentArrowUpIcon className="w-6 h-6 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-700">{uploadFile ? uploadFile.name : 'Click to upload a document'}</p>
                  <p className="text-xs text-gray-400">PDF, DOCX up to 50MB</p>
                </div>
                <input type="file" className="hidden" accept=".pdf,.docx,.doc" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
              </label>
              {uploadFile && (
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="mt-3 w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition text-sm font-medium"
                >
                  {uploading ? 'Uploading...' : 'Upload Document'}
                </button>
              )}
            </div>
            {/* Version Compare */}
            {contract.documents && contract.documents.length >= 2 && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <details className="group">
                  <summary className="text-sm font-medium text-blue-600 cursor-pointer hover:text-blue-800 list-none flex items-center gap-1">
                    <span className="group-open:rotate-90 transition-transform">&#9654;</span>
                    Compare Versions
                  </summary>
                  <div className="mt-3">
                    <VersionCompare documents={contract.documents.map(d => ({
                      id: d.id, filename: d.filename, version: d.version, uploaded_at: d.uploaded_at
                    }))} />
                  </div>
                </details>
              </div>
            )}
          </div>

          {/* Tabbed Section: Comments, Activity, Risk, Signatures, Amendments */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="border-b border-gray-200">
              <div className="flex overflow-x-auto">
                {tabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap
                      ${activeTab === tab.key ? 'text-blue-600 border-blue-600' : 'text-gray-500 border-transparent hover:text-gray-700'}
                    `}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-6">
              {activeTab === 'comments' && <CommentThread contractId={contractId} />}
              {activeTab === 'activity' && <ActivityFeed contractId={contractId} />}
              {activeTab === 'risk' && (
                <RiskDashboard
                  contractId={contractId}
                  riskScore={contract.risk_score}
                  riskSummary={contract.risk_summary}
                />
              )}
              {activeTab === 'signatures' && currentUser && (
                <SignaturePanel contractId={contractId} currentUserId={currentUser.id} />
              )}
              {activeTab === 'amendments' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="text-sm font-semibold text-gray-900">Amendment History</h4>
                    <button
                      onClick={() => setShowAmendmentModal(true)}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      + Create Amendment
                    </button>
                  </div>
                  {amendments.length === 0 ? (
                    <p className="text-sm text-gray-400 py-4 text-center">No amendments recorded.</p>
                  ) : (
                    <div className="space-y-3">
                      {amendments.map(a => (
                        <div key={a.id} className="border border-gray-100 rounded-lg p-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="text-sm font-medium text-gray-900">{a.title || 'Untitled Amendment'}</p>
                              <p className="text-xs text-gray-500 mt-1">{a.reason}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-400">{new Date(a.created_at).toLocaleDateString()}</p>
                              {a.effective_date && <p className="text-xs text-gray-500">Effective: {a.effective_date}</p>}
                            </div>
                          </div>
                          <p className="text-xs text-gray-400 mt-2">By {a.created_by_name}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {activeTab === 'redline' && (
                <RedlineEditor contractId={contractId} contentHtml={contract.content_html || ''} />
              )}
              {activeTab === 'sharing' && (
                <SharePanel contractId={contractId} />
              )}
            </div>
          </div>
        </div>

        {/* Right column: Workflow */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Approval Workflow</h3>
            {workflows.length === 0 ? (
              <p className="text-sm text-gray-400">No approval workflow configured for this contract.</p>
            ) : (
              workflows.map((wf) => (
                <div key={wf.id} className="space-y-3">
                  {(wf as any).steps?.map((step: WorkflowStep) => (
                    <div key={step.id} className="border border-gray-100 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {step.status === 'approved' && <CheckCircleIcon className="w-5 h-5 text-green-500" />}
                          {step.status === 'rejected' && <XCircleIcon className="w-5 h-5 text-red-500" />}
                          {step.status === 'pending' && <ClockIcon className="w-5 h-5 text-amber-500" />}
                          <span className="text-sm font-medium">Step {step.sequence}</span>
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full capitalize
                          ${step.status === 'approved' ? 'bg-green-100 text-green-700' : ''}
                          ${step.status === 'rejected' ? 'bg-red-100 text-red-700' : ''}
                          ${step.status === 'pending' ? 'bg-amber-100 text-amber-700' : ''}
                        `}>
                          {step.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mb-2">{step.role_required || step.approver_role}</p>
                      {step.comments && <p className="text-xs text-gray-400 italic">"{step.comments}"</p>}
                      {step.status === 'pending' && (
                        <div className="flex gap-2 mt-3">
                          <button onClick={() => handleApprove(step.id)} className="flex-1 bg-green-600 text-white text-xs py-1.5 rounded hover:bg-green-700 transition">
                            Approve
                          </button>
                          <button onClick={() => handleReject(step.id)} className="flex-1 bg-red-600 text-white text-xs py-1.5 rounded hover:bg-red-700 transition">
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Amendment Creation Modal */}
      {showAmendmentModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowAmendmentModal(false)} />
            <div className="relative bg-white rounded-lg shadow-xl max-w-lg w-full p-6 z-10">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Amendment</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={amendmentForm.title}
                    onChange={(e) => setAmendmentForm({ ...amendmentForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Amendment title"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                  <textarea
                    rows={3}
                    value={amendmentForm.reason}
                    onChange={(e) => setAmendmentForm({ ...amendmentForm, reason: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="Reason for amendment"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={amendmentForm.effective_date}
                    onChange={(e) => setAmendmentForm({ ...amendmentForm, effective_date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <button onClick={() => setShowAmendmentModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">
                    Cancel
                  </button>
                  <button onClick={handleCreateAmendment} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">
                    Create
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <DocumentPreview
          documentUrl={previewDoc.url}
          filename={previewDoc.filename}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};
