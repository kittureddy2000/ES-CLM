import { useState, useEffect } from 'react';
import {
  ClipboardDocumentCheckIcon,
  CalendarDaysIcon,
  PencilSquareIcon,
  ExclamationTriangleIcon,
  CheckIcon,
  XMarkIcon,
  PlayIcon,
  CheckCircleIcon,
  ClockIcon,
  ArrowTopRightOnSquareIcon,
} from '@heroicons/react/24/outline';
import { apiClient } from '../api/client';

interface ApprovalItem {
  id: string;
  sequence: number;
  role_required: string;
  status: string;
  sla_deadline?: string | null;
  workflow: string; // workflow UUID
  contractId: string;
  contractTitle: string;
}

interface ObligationItem {
  id: string;
  title: string;
  description: string;
  due_date: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  contract: string;
}

interface SignatureItem {
  id: string;
  status: 'pending' | 'signed' | 'declined';
  signature_request: string;
  contractId: string;
  contractTitle: string;
}

interface MyTasksProps {
  onViewContract?: (id: string) => void;
}

export const MyTasks: React.FC<MyTasksProps> = ({ onViewContract }) => {
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [obligations, setObligations] = useState<ObligationItem[]>([]);
  const [signatures, setSignatures] = useState<SignatureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchAll = async () => {
    try {
      setLoading(true);

      // Fetch workflow steps, obligations, signatures in parallel
      const [stepsRes, oblRes, sigRes] = await Promise.all([
        apiClient.get('/workflow-steps/?status=pending').catch(() => ({ data: [] })),
        apiClient.get('/obligations/').catch(() => ({ data: [] })),
        apiClient.get('/signatures/?status=pending').catch(() => ({ data: [] })),
      ]);

      // For workflow steps, we need to resolve workflow -> contract
      // Fetch all workflows to get contract IDs
      const steps = Array.isArray(stepsRes.data) ? stepsRes.data : [];
      const workflowIds = [...new Set(steps.map((s: any) => s.workflow))];

      // Fetch workflows to get contract IDs
      const workflowMap: Record<string, string> = {};
      for (const wfId of workflowIds) {
        try {
          const wfRes = await apiClient.get(`/workflows/${wfId}/`);
          workflowMap[wfId] = wfRes.data.contract;
        } catch { /* skip */ }
      }

      // Fetch contract titles
      const contractIds = [...new Set([
        ...Object.values(workflowMap),
        ...steps.map((s: any) => s.contract).filter(Boolean),
      ])];
      const contractTitles: Record<string, string> = {};
      for (const cId of contractIds) {
        try {
          const cRes = await apiClient.get(`/contracts/${cId}/`);
          contractTitles[cId] = cRes.data.title;
        } catch { /* skip */ }
      }

      // Build approval items with contract info
      const approvalItems: ApprovalItem[] = steps.map((s: any) => {
        const contractId = workflowMap[s.workflow] || '';
        return {
          id: s.id,
          sequence: s.sequence,
          role_required: s.role_required || '',
          status: s.status,
          sla_deadline: s.sla_deadline,
          workflow: s.workflow,
          contractId,
          contractTitle: contractTitles[contractId] || 'Unknown Contract',
        };
      });
      setApprovals(approvalItems);

      // Obligations
      const oblItems = (Array.isArray(oblRes.data) ? oblRes.data : []).filter(
        (o: any) => o.status !== 'completed'
      );
      setObligations(oblItems);

      // Signatures - resolve contract titles via signature requests
      const sigs = Array.isArray(sigRes.data) ? sigRes.data : [];
      const sigRequestIds = [...new Set(sigs.map((s: any) => s.signature_request))];
      const sigContractMap: Record<string, { contractId: string; contractTitle: string }> = {};
      for (const srId of sigRequestIds) {
        try {
          const srRes = await apiClient.get(`/signature-requests/${srId}/`);
          const cId = srRes.data.contract;
          sigContractMap[srId] = {
            contractId: cId,
            contractTitle: contractTitles[cId] || srRes.data.contract_title || 'Unknown Contract',
          };
        } catch { /* skip */ }
      }

      const sigItems: SignatureItem[] = sigs.map((s: any) => ({
        id: s.id,
        status: s.status,
        signature_request: s.signature_request,
        contractId: sigContractMap[s.signature_request]?.contractId || '',
        contractTitle: sigContractMap[s.signature_request]?.contractTitle || 'Unknown Contract',
      }));
      setSignatures(sigItems);

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const isOverdue = (dateStr: string | null | undefined): boolean => {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  };

  const formatDate = (dateStr: string | null | undefined): string => {
    if (!dateStr) return '--';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const overdueCount = obligations.filter(
    (o) => o.status === 'overdue' || (o.due_date && isOverdue(o.due_date))
  ).length;

  const handleApproval = async (stepId: string, action: 'approve' | 'reject') => {
    setActionLoading(stepId);
    try {
      await apiClient.post(`/workflow-steps/${stepId}/${action}/`, {
        comments: action === 'approve' ? 'Approved via My Tasks' : 'Rejected via My Tasks',
      });
      setApprovals((prev) => prev.filter((a) => a.id !== stepId));
    } catch (err) {
      console.error('Failed to update approval step', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleObligationAction = async (oblId: string, newStatus: 'in_progress' | 'completed') => {
    setActionLoading(oblId);
    try {
      await apiClient.patch(`/obligations/${oblId}/`, { status: newStatus });
      if (newStatus === 'completed') {
        setObligations((prev) => prev.filter((o) => o.id !== oblId));
      } else {
        setObligations((prev) => prev.map((o) => (o.id === oblId ? { ...o, status: newStatus } : o)));
      }
    } catch (err) {
      console.error('Failed to update obligation', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSign = async (signatureId: string) => {
    setActionLoading(signatureId);
    try {
      await apiClient.post(`/signatures/${signatureId}/sign/`, { signed_name: 'Signed via My Tasks' });
      setSignatures((prev) => prev.filter((s) => s.id !== signatureId));
    } catch (err) {
      console.error('Failed to sign', err);
    } finally {
      setActionLoading(null);
    }
  };

  const navigateToContract = (contractId: string) => {
    if (onViewContract && contractId) {
      onViewContract(contractId);
    }
  };

  const ContractLink: React.FC<{ contractId: string; title: string }> = ({ contractId, title }) => (
    <button
      onClick={() => navigateToContract(contractId)}
      className="text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline truncate text-left flex items-center gap-1"
    >
      {title}
      <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
    </button>
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center space-x-3">
          <div className="bg-amber-100 p-2.5 rounded-lg text-amber-600">
            <ClipboardDocumentCheckIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Pending Approvals</p>
            <p className="text-xl font-bold text-slate-900">{approvals.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center space-x-3">
          <div className="bg-red-100 p-2.5 rounded-lg text-red-600">
            <ExclamationTriangleIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Overdue Obligations</p>
            <p className="text-xl font-bold text-slate-900">{overdueCount}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center space-x-3">
          <div className="bg-purple-100 p-2.5 rounded-lg text-purple-600">
            <PencilSquareIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Pending Signatures</p>
            <p className="text-xl font-bold text-slate-900">{signatures.length}</p>
          </div>
        </div>
      </div>

      {/* Pending Approvals */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <ClipboardDocumentCheckIcon className="w-5 h-5 text-amber-600" />
          Pending Approvals
        </h2>
        {approvals.length === 0 ? (
          <div className="text-center py-10">
            <CheckCircleIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No pending approvals. You're all caught up!</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {approvals.map((step) => (
              <div key={step.id} className="flex items-center justify-between py-4">
                <div className="flex-1 min-w-0">
                  <ContractLink contractId={step.contractId} title={step.contractTitle} />
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-slate-500">Step {step.sequence}</span>
                    <span className="text-xs text-slate-500 capitalize">Role: {step.role_required || '--'}</span>
                    {step.sla_deadline && (
                      <span className="flex items-center gap-1 text-xs">
                        <ClockIcon className="w-3.5 h-3.5" />
                        <span className={isOverdue(step.sla_deadline) ? 'text-red-600 font-medium' : 'text-slate-500'}>
                          Due: {formatDate(step.sla_deadline)}
                        </span>
                        {isOverdue(step.sla_deadline) && (
                          <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">Overdue</span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <button onClick={() => handleApproval(step.id, 'approve')} disabled={actionLoading === step.id}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition">
                    <CheckIcon className="w-4 h-4" /> Approve
                  </button>
                  <button onClick={() => handleApproval(step.id, 'reject')} disabled={actionLoading === step.id}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition">
                    <XMarkIcon className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* My Obligations */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <CalendarDaysIcon className="w-5 h-5 text-blue-600" />
          My Obligations
        </h2>
        {obligations.length === 0 ? (
          <div className="text-center py-10">
            <CheckCircleIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No outstanding obligations.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {obligations.map((obl) => {
              const overdue = obl.status === 'overdue' || isOverdue(obl.due_date);
              return (
                <div key={obl.id} className="flex items-center justify-between py-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{obl.title}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className={`text-xs ${overdue ? 'text-red-600 font-medium' : 'text-slate-500'}`}>
                        Due: {formatDate(obl.due_date)}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
                        overdue ? 'bg-red-100 text-red-800' :
                        obl.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {overdue ? 'overdue' : obl.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    {obl.status === 'pending' && (
                      <button onClick={() => handleObligationAction(obl.id, 'in_progress')} disabled={actionLoading === obl.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition">
                        <PlayIcon className="w-4 h-4" /> Start
                      </button>
                    )}
                    {(obl.status === 'pending' || obl.status === 'in_progress') && (
                      <button onClick={() => handleObligationAction(obl.id, 'completed')} disabled={actionLoading === obl.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition">
                        <CheckCircleIcon className="w-4 h-4" /> Complete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending Signatures */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <PencilSquareIcon className="w-5 h-5 text-purple-600" />
          Pending Signatures
        </h2>
        {signatures.length === 0 ? (
          <div className="text-center py-10">
            <CheckCircleIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No signatures awaiting your action.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {signatures.map((sig) => (
              <div key={sig.id} className="flex items-center justify-between py-4">
                <div className="flex-1 min-w-0">
                  <ContractLink contractId={sig.contractId} title={sig.contractTitle} />
                  <span className="text-xs text-slate-500 mt-1 block">Signature required</span>
                </div>
                <div className="ml-4">
                  <button onClick={() => handleSign(sig.id)} disabled={actionLoading === sig.id}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 disabled:opacity-50 transition">
                    <PencilSquareIcon className="w-4 h-4" /> Sign
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
