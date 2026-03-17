import React, { useEffect, useState, useRef } from 'react';
import { apiClient } from '../api/client';
import { Contract, User, Tag } from '../types';
import {
  DocumentArrowUpIcon,
  XMarkIcon,
  CheckIcon,
  TrashIcon,
  PlusIcon,
  FunnelIcon,
  ArrowDownTrayIcon,
  TagIcon,
} from '@heroicons/react/24/outline';

interface ContractListProps {
  onViewContract: (id: string) => void;
  currentUser: User | null;
}

interface CreateContractForm {
  title: string;
  status: string;
  category: string;
  value: string;
  effective_date: string;
  expiration_date: string;
  renewal_date: string;
  auto_renew: boolean;
}

interface WorkflowStepDraft {
  role: string;
  sequence: number;
}

const WIZARD_STEPS = ['Contract Details', 'Upload Documents', 'Approval Workflow', 'Review & Create'];

const ROLE_OPTIONS = [
  { value: 'legal', label: 'Legal' },
  { value: 'finance', label: 'Finance' },
  { value: 'executive', label: 'Executive' },
  { value: 'admin', label: 'Admin' },
];

const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  { value: 'nda', label: 'NDA' },
  { value: 'msa', label: 'MSA' },
  { value: 'sow', label: 'SOW' },
  { value: 'employment', label: 'Employment' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'lease', label: 'Lease' },
  { value: 'licensing', label: 'Licensing' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'review', label: 'In Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'executed', label: 'Executed' },
  { value: 'archived', label: 'Archived' },
];

export function ContractList({ onViewContract, currentUser: _currentUser }: ContractListProps) {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState('');

  // Wizard state
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [form, setForm] = useState<CreateContractForm>({
    title: '', status: 'draft', category: '', value: '',
    effective_date: '', expiration_date: '', renewal_date: '', auto_renew: false,
  });
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState('custom');
  const [workflowTemplates, setWorkflowTemplates] = useState<any[]>([]);
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStepDraft[]>([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Tags
  const [tags, setTags] = useState<Tag[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const fetchContracts = async () => {
    try {
      setLoading(true);
      let url = '/contracts/';
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (categoryFilter) params.append('category', categoryFilter);
      if (params.toString()) url += `?${params.toString()}`;
      const response = await apiClient.get(url);
      setContracts(response.data);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch contracts');
    } finally {
      setLoading(false);
    }
  };

  const fetchTemplates = async () => {
    try {
      const response = await apiClient.get('/workflow-templates/');
      setWorkflowTemplates(response.data.filter((t: any) => t.is_active));
    } catch (err: any) {
      console.error('Failed to fetch templates:', err);
    }
  };

  const fetchTags = async () => {
    try {
      const response = await apiClient.get('/tags/');
      setTags(response.data);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    fetchContracts();
    fetchTemplates();
    fetchTags();
  }, []);

  useEffect(() => {
    fetchContracts();
  }, [statusFilter, categoryFilter]);

  const resetWizard = () => {
    setWizardStep(0);
    setForm({ title: '', status: 'draft', category: '', value: '', effective_date: '', expiration_date: '', renewal_date: '', auto_renew: false });
    setStagedFiles([]);
    setWorkflowSteps([]);
    setSelectedTemplateId('custom');
    setSelectedTagIds([]);
    setCreateError(null);
    setCreating(false);
  };

  const openWizard = () => { resetWizard(); setShowWizard(true); };
  const closeWizard = () => { setShowWizard(false); resetWizard(); };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(f =>
      f.name.endsWith('.pdf') || f.name.endsWith('.docx') || f.name.endsWith('.doc')
    );
    setStagedFiles(prev => [...prev, ...files]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const fileArray = Array.from(files);
      console.log('[ES-CLM] Files selected:', fileArray.map(f => f.name));
      setStagedFiles(prev => {
        const updated = [...prev, ...fileArray];
        console.log('[ES-CLM] stagedFiles now:', updated.length);
        return updated;
      });
    }
    // Reset input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeFile = (index: number) => setStagedFiles(prev => prev.filter((_, i) => i !== index));

  const addWorkflowStep = () => {
    setWorkflowSteps(prev => [...prev, { role: 'legal', sequence: prev.length + 1 }]);
  };

  const removeWorkflowStep = (index: number) => {
    setWorkflowSteps(prev => prev.filter((_, i) => i !== index).map((s, i) => ({ ...s, sequence: i + 1 })));
  };

  const updateWorkflowStep = (index: number, role: string) => {
    setWorkflowSteps(prev => prev.map((s, i) => i === index ? { ...s, role } : s));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleSubmit = async () => {
    setCreating(true);
    setCreateError(null);

    try {
      let workspaceId: string;
      try {
        const wsResponse = await apiClient.get('/workspaces/');
        if (wsResponse.data.length > 0) {
          workspaceId = wsResponse.data[0].id;
        } else {
          const newWs = await apiClient.post('/workspaces/', { name: 'Default Workspace' });
          workspaceId = newWs.data.id;
        }
      } catch {
        workspaceId = '';
      }

      const contractPayload: any = { title: form.title, status: form.status };
      if (workspaceId) contractPayload.workspace = workspaceId;
      if (form.category) contractPayload.category = form.category;
      if (form.value) contractPayload.value = form.value;
      if (form.effective_date) contractPayload.effective_date = form.effective_date;
      if (form.expiration_date) contractPayload.expiration_date = form.expiration_date;
      if (form.renewal_date) contractPayload.renewal_date = form.renewal_date;
      contractPayload.auto_renew = form.auto_renew;
      if (selectedTagIds.length > 0) contractPayload.tag_ids = selectedTagIds;

      const contractRes = await apiClient.post('/contracts/', contractPayload);
      const contractId = contractRes.data.id;

      const uploadErrors: string[] = [];
      console.log(`[ES-CLM] Uploading ${stagedFiles.length} file(s) for contract ${contractId}`);
      for (const file of stagedFiles) {
        try {
          console.log(`[ES-CLM] Uploading: ${file.name} (${file.size} bytes)`);
          const fd = new FormData();
          fd.append('file', file);
          fd.append('contract', contractId);
          fd.append('filename', file.name);
          const uploadRes = await apiClient.post('/documents/', fd);
          console.log(`[ES-CLM] Upload success: ${file.name}`, uploadRes.data);
        } catch (uploadErr: any) {
          const errMsg = uploadErr.response?.data ? JSON.stringify(uploadErr.response.data) : uploadErr.message;
          console.error(`[ES-CLM] Upload FAILED for ${file.name}:`, errMsg, uploadErr);
          uploadErrors.push(`${file.name}: ${errMsg}`);
        }
      }

      if (selectedTemplateId !== 'custom') {
        try {
          await apiClient.post(`/workflow-templates/${selectedTemplateId}/instantiate/`, { contract_id: contractId });
        } catch {
          uploadErrors.push('Could not instantiate workflow template');
        }
      } else if (workflowSteps.length > 0) {
        try {
          const wfRes = await apiClient.post('/workflows/', { contract: contractId });
          for (const step of workflowSteps) {
            try {
              await apiClient.post('/workflow-steps/', { workflow: wfRes.data.id, role_required: step.role, sequence: step.sequence });
            } catch {
              uploadErrors.push(`Could not create step ${step.sequence}`);
            }
          }
        } catch {
          uploadErrors.push('Could not create approval workflow');
        }
      }

      if (uploadErrors.length > 0) {
        setCreateError('Contract created, but some items had issues:\n' + uploadErrors.join('\n'));
        await fetchContracts();
      } else {
        closeWizard();
        await fetchContracts();
      }
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setCreateError(messages.join('; '));
      } else {
        setCreateError(err.message || 'Failed to create contract');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleExport = async () => {
    try {
      const response = await apiClient.get('/contracts/export/', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'contracts_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  const handleBulkAction = async () => {
    if (!bulkAction || selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);

    if (bulkAction === 'delete') {
      if (!confirm(`Delete ${ids.length} contracts?`)) return;
      for (const id of ids) {
        try { await apiClient.delete(`/contracts/${id}/`); } catch { /* skip */ }
      }
    } else {
      await apiClient.post('/contracts/bulk_update_status/', { ids, status: bulkAction });
    }

    setSelectedIds(new Set());
    setBulkAction('');
    fetchContracts();
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === contracts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(contracts.map(c => c.id)));
    }
  };

  const canProceed = () => {
    if (wizardStep === 0) return form.title.trim().length > 0;
    return true;
  };

  const statusBadge = (s: string) => {
    const colors: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800', review: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800', executed: 'bg-blue-100 text-blue-800',
      archived: 'bg-red-100 text-red-800',
    };
    return colors[s] || 'bg-gray-100 text-gray-800';
  };

  const renderStepper = () => (
    <div className="flex items-center justify-between mb-8 px-2">
      {WIZARD_STEPS.map((label, i) => (
        <div key={label} className="flex items-center flex-1">
          <div className="flex flex-col items-center flex-shrink-0">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold border-2 transition-all
              ${i < wizardStep ? 'bg-green-500 border-green-500 text-white' : ''}
              ${i === wizardStep ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200' : ''}
              ${i > wizardStep ? 'bg-white border-gray-300 text-gray-400' : ''}
            `}>
              {i < wizardStep ? <CheckIcon className="w-5 h-5" /> : i + 1}
            </div>
            <span className={`mt-2 text-xs font-medium whitespace-nowrap ${i === wizardStep ? 'text-blue-600' : 'text-gray-400'}`}>
              {label}
            </span>
          </div>
          {i < WIZARD_STEPS.length - 1 && (
            <div className={`flex-1 h-0.5 mx-3 mt-[-1rem] ${i < wizardStep ? 'bg-green-500' : 'bg-gray-200'}`} />
          )}
        </div>
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return <div className="bg-red-50 p-4 rounded-md"><p className="text-red-700">Error: {error}</p></div>;
  }

  return (
    <>
      <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-200">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-lg leading-6 font-medium text-gray-900">Contract Repository</h3>
            <div className="flex items-center gap-3">
              <button onClick={handleExport} className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                <ArrowDownTrayIcon className="w-4 h-4 mr-1.5" />
                Export
              </button>
              <button onClick={openWizard} className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
                Create New Contract
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <FunnelIcon className="w-4 h-4 text-gray-400" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm border-gray-300 rounded-md px-3 py-1.5">
              {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-sm border-gray-300 rounded-md px-3 py-1.5">
              {CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {(statusFilter || categoryFilter) && (
              <button onClick={() => { setStatusFilter(''); setCategoryFilter(''); }}
                className="text-xs text-blue-600 hover:text-blue-800">Clear filters</button>
            )}
          </div>

          {/* Bulk actions */}
          {selectedIds.size > 0 && (
            <div className="mt-3 flex items-center gap-3 bg-blue-50 px-4 py-2 rounded-lg">
              <span className="text-sm font-medium text-blue-800">{selectedIds.size} selected</span>
              <select value={bulkAction} onChange={(e) => setBulkAction(e.target.value)}
                className="text-sm border-blue-300 rounded-md px-2 py-1">
                <option value="">Choose action...</option>
                <option value="draft">Set Draft</option>
                <option value="review">Set In Review</option>
                <option value="approved">Set Approved</option>
                <option value="archived">Archive</option>
                <option value="delete">Delete</option>
              </select>
              <button onClick={handleBulkAction} disabled={!bulkAction}
                className="text-sm font-medium text-white bg-blue-600 px-3 py-1 rounded-md hover:bg-blue-700 disabled:opacity-50">
                Apply
              </button>
              <button onClick={() => setSelectedIds(new Set())} className="text-sm text-blue-600 hover:text-blue-800">Cancel</button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left">
                  <input type="checkbox" checked={selectedIds.size === contracts.length && contracts.length > 0}
                    onChange={toggleSelectAll} className="rounded border-gray-300 text-blue-600" />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Value</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tags</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Created</th>
                <th className="relative px-6 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {contracts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-gray-500">
                    No contracts found. Get started by creating one.
                  </td>
                </tr>
              ) : (
                contracts.map((contract) => (
                  <tr key={contract.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-4">
                      <input type="checkbox" checked={selectedIds.has(contract.id)}
                        onChange={() => toggleSelect(contract.id)} className="rounded border-gray-300 text-blue-600" />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{contract.title}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusBadge(contract.status)}`}>
                        {contract.status.charAt(0).toUpperCase() + contract.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {contract.category ? contract.category.toUpperCase() : '—'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {contract.value ? `$${parseFloat(contract.value).toLocaleString()}` : '—'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex gap-1 flex-wrap">
                        {contract.tags_detail?.map(tag => (
                          <span key={tag.id} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium"
                            style={{ backgroundColor: tag.color + '20', color: tag.color }}>
                            {tag.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(contract.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button onClick={() => onViewContract(contract.id)} className="text-blue-600 hover:text-blue-900 font-medium">View</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Creation Wizard Modal */}
      {showWizard && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 py-8">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={closeWizard} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl z-10 overflow-hidden">
              <div className="flex items-center justify-between px-8 pt-6 pb-2">
                <h2 className="text-xl font-bold text-gray-900">Create New Contract</h2>
                <button onClick={closeWizard} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              <div className="px-8 pt-4">{renderStepper()}</div>

              {createError && (
                <div className="mx-8 mb-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{createError}</div>
              )}

              <div className="px-8 pb-4 max-h-[50vh] overflow-y-auto">
                {/* Step 1: Contract Details */}
                {wizardStep === 0 && (
                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Contract Title <span className="text-red-500">*</span></label>
                      <input type="text" required autoFocus value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                        placeholder="e.g. Master Services Agreement with Acme Corp" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Status</label>
                        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
                          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm">
                          <option value="draft">Draft</option>
                          <option value="review">In Review</option>
                          <option value="approved">Approved</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Category</label>
                        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm">
                          {CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label || '— Select —'}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Contract Value ($)</label>
                      <input type="number" step="0.01" value={form.value}
                        onChange={(e) => setForm({ ...form, value: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" placeholder="0.00" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Effective Date</label>
                        <input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })}
                          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Expiration Date</label>
                        <input type="date" value={form.expiration_date} onChange={(e) => setForm({ ...form, expiration_date: e.target.value })}
                          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Renewal Date</label>
                        <input type="date" value={form.renewal_date} onChange={(e) => setForm({ ...form, renewal_date: e.target.value })}
                          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
                      </div>
                      <div className="flex items-end">
                        <label className="flex items-center gap-2 pb-2.5 cursor-pointer">
                          <input type="checkbox" checked={form.auto_renew} onChange={(e) => setForm({ ...form, auto_renew: e.target.checked })}
                            className="rounded border-gray-300 text-blue-600" />
                          <span className="text-sm text-gray-700">Auto-renew</span>
                        </label>
                      </div>
                    </div>
                    {tags.length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Tags</label>
                        <div className="flex flex-wrap gap-2">
                          {tags.map(tag => (
                            <button key={tag.id} type="button"
                              onClick={() => setSelectedTagIds(prev =>
                                prev.includes(tag.id) ? prev.filter(id => id !== tag.id) : [...prev, tag.id]
                              )}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition
                                ${selectedTagIds.includes(tag.id) ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}
                              `}
                            >
                              <TagIcon className="w-3 h-3" />
                              {tag.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Step 2: Documents */}
                {wizardStep === 1 && (
                  <div className="space-y-5">
                    <p className="text-sm text-gray-500 mb-4">Upload contract documents (PDF, DOCX). Documents will be uploaded when the contract is created.</p>
                    <div
                      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={handleFileDrop}
                      onClick={() => { console.log('[ES-CLM] Drop zone clicked, triggering file input'); fileInputRef.current?.click(); }}
                      className={`relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all
                        ${dragOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'}`}
                    >
                      <DocumentArrowUpIcon className={`mx-auto h-12 w-12 mb-3 ${dragOver ? 'text-blue-500' : 'text-gray-400'}`} />
                      <p className="text-sm font-medium text-gray-700">{dragOver ? 'Drop files here' : 'Drag & drop files here, or click to browse'}</p>
                      <p className="text-xs text-gray-400 mt-1">PDF, DOCX up to 50MB each</p>
                      <input ref={fileInputRef} type="file" multiple accept=".pdf,.docx,.doc" className="hidden" onChange={handleFileSelect} onClick={(e) => e.stopPropagation()} />
                    </div>
                    {stagedFiles.length > 0 && (
                      <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
                        {stagedFiles.map((file, i) => (
                          <li key={`${file.name}-${i}`} className="flex items-center justify-between px-4 py-3 bg-white hover:bg-gray-50">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded flex items-center justify-center">
                                <span className="text-xs font-bold text-blue-600 uppercase">{file.name.split('.').pop()}</span>
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                                <p className="text-xs text-gray-400">{formatFileSize(file.size)}</p>
                              </div>
                            </div>
                            <button type="button" onClick={() => removeFile(i)} className="text-gray-400 hover:text-red-500 transition p-1">
                              <XMarkIcon className="w-5 h-5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {stagedFiles.length === 0 && (
                      <p className="text-center text-sm text-gray-400 py-2">No files staged yet.</p>
                    )}
                  </div>
                )}

                {/* Step 3: Workflow */}
                {wizardStep === 2 && (() => {
                  const isCustom = selectedTemplateId === 'custom';
                  const activeTemplate = workflowTemplates.find((t: any) => t.id === selectedTemplateId);
                  return (
                    <div className="space-y-5">
                      <p className="text-sm text-gray-500 mb-4">Define the approval workflow for this contract.</p>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Workflow Template</label>
                        <select value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)}
                          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm">
                          <option value="custom">Custom (Define steps manually)</option>
                          {workflowTemplates.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </div>
                      {!isCustom && activeTemplate && (
                        <div className="bg-gray-50 p-4 border rounded-lg">
                          <h4 className="text-sm font-medium text-gray-800 mb-2">Template Preview</h4>
                          <div className="space-y-2 mt-3">
                            {activeTemplate.steps?.map((step: any) => (
                              <div key={step.sequence} className="flex items-center gap-3 text-sm">
                                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">{step.sequence}</div>
                                <span className="font-semibold text-gray-900">{step.name}</span>
                                <span className="text-gray-500 capitalize">({step.approver_role})</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {isCustom && (
                        <>
                          {workflowSteps.map((step, i) => (
                            <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-lg p-4 border border-gray-200">
                              <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold">{step.sequence}</div>
                              <select value={step.role} onChange={(e) => updateWorkflowStep(i, e.target.value)}
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm">
                                {ROLE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                              </select>
                              <button type="button" onClick={() => removeWorkflowStep(i)} className="text-gray-400 hover:text-red-500 p-1">
                                <TrashIcon className="w-5 h-5" />
                              </button>
                            </div>
                          ))}
                          <button type="button" onClick={addWorkflowStep}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition">
                            <PlusIcon className="w-5 h-5" /> Add Approval Step
                          </button>
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* Step 4: Review */}
                {wizardStep === 3 && (
                  <div className="space-y-6">
                    <p className="text-sm text-gray-500">Review the contract details before creating.</p>
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-5">
                      <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">Contract Details</h4>
                      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                        <div><dt className="text-gray-500">Title</dt><dd className="font-medium text-gray-900">{form.title}</dd></div>
                        <div><dt className="text-gray-500">Status</dt><dd className="font-medium text-gray-900 capitalize">{form.status}</dd></div>
                        {form.category && <div><dt className="text-gray-500">Category</dt><dd className="font-medium text-gray-900 uppercase">{form.category}</dd></div>}
                        {form.value && <div><dt className="text-gray-500">Value</dt><dd className="font-medium text-gray-900">${parseFloat(form.value).toLocaleString()}</dd></div>}
                        {form.effective_date && <div><dt className="text-gray-500">Effective</dt><dd className="font-medium">{form.effective_date}</dd></div>}
                        {form.expiration_date && <div><dt className="text-gray-500">Expiration</dt><dd className="font-medium">{form.expiration_date}</dd></div>}
                        {form.renewal_date && <div><dt className="text-gray-500">Renewal</dt><dd className="font-medium">{form.renewal_date} {form.auto_renew && '(Auto)'}</dd></div>}
                      </dl>
                    </div>
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-5">
                      <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">Documents ({stagedFiles.length})</h4>
                      {stagedFiles.length > 0 ? (
                        <ul className="space-y-2">
                          {stagedFiles.map((file, i) => (
                            <li key={i} className="flex items-center gap-2 text-sm">
                              <span className="text-gray-900">{file.name}</span>
                              <span className="text-gray-400">({formatFileSize(file.size)})</span>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="text-sm text-gray-400">No documents</p>}
                    </div>
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-5">
                      <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">Approval Workflow</h4>
                      {selectedTemplateId !== 'custom' ? (
                        <p className="text-sm text-gray-700">Template: <span className="font-medium text-blue-700 bg-blue-50 px-2 py-1 rounded">{workflowTemplates.find((t: any) => t.id === selectedTemplateId)?.name}</span></p>
                      ) : workflowSteps.length > 0 ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          {workflowSteps.map((step, i) => (
                            <React.Fragment key={i}>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-100 text-blue-700 text-xs font-medium capitalize">
                                <span className="w-5 h-5 bg-blue-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold">{step.sequence}</span>
                                {step.role}
                              </span>
                              {i < workflowSteps.length - 1 && <span className="text-gray-300">→</span>}
                            </React.Fragment>
                          ))}
                        </div>
                      ) : <p className="text-sm text-gray-400">No workflow</p>}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-8 py-5 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
                <button type="button" onClick={() => wizardStep === 0 ? closeWizard() : setWizardStep(wizardStep - 1)}
                  className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                  {wizardStep === 0 ? 'Cancel' : 'Back'}
                </button>
                <div className="flex items-center gap-3">
                  {wizardStep < 3 && wizardStep > 0 && (
                    <button type="button" onClick={() => setWizardStep(wizardStep + 1)}
                      className="px-5 py-2.5 text-sm font-medium text-gray-500 hover:text-gray-700 transition">Skip</button>
                  )}
                  {wizardStep < 3 ? (
                    <button type="button" disabled={!canProceed()} onClick={() => setWizardStep(wizardStep + 1)}
                      className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition shadow-sm">Next</button>
                  ) : (
                    <button type="button" onClick={handleSubmit} disabled={creating}
                      className="px-6 py-2.5 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 transition shadow-sm">
                      {creating ? <span className="flex items-center gap-2"><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>Creating...</span> : 'Create Contract'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
