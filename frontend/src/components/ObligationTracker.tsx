import React, { useEffect, useState } from 'react';
import { format, parseISO, isPast, isToday } from 'date-fns';
import {
  CalendarIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  PencilIcon,
  TrashIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline';
import { apiClient } from '../api/client';

interface ObligationItem {
  id: string;
  contract: string;
  title: string;
  description: string;
  due_date: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  assignee: string | null;
  assignee_name: string;
}

interface ContractOption {
  id: string;
  title: string;
}

interface ObligationForm {
  title: string;
  description: string;
  due_date: string;
  status: string;
  contract: string;
}

const EMPTY_FORM: ObligationForm = { title: '', description: '', due_date: '', status: 'pending', contract: '' };

export const ObligationTracker: React.FC = () => {
  const [obligations, setObligations] = useState<ObligationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [contracts, setContracts] = useState<ContractOption[]>([]);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ObligationForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');

  const fetchObligations = async () => {
    try {
      setLoading(true);
      let url = '/obligations/';
      if (statusFilter) url += `?status=${statusFilter}`;
      const res = await apiClient.get(url);
      setObligations(res.data);
    } catch (err) {
      console.error('Failed to fetch obligations', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchContracts = async () => {
    try {
      const res = await apiClient.get('/contracts/');
      setContracts(res.data.map((c: any) => ({ id: c.id, title: c.title })));
    } catch (err) {
      console.error('Failed to fetch contracts for dropdown', err);
    }
  };

  useEffect(() => { fetchObligations(); }, [statusFilter]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalError(null);
    setShowModal(true);
    fetchContracts();
  };

  const openEditModal = (ob: ObligationItem) => {
    setModalMode('edit');
    setEditingId(ob.id);
    setForm({
      title: ob.title,
      description: ob.description || '',
      due_date: ob.due_date,
      status: ob.status,
      contract: ob.contract,
    });
    setModalError(null);
    setShowModal(true);
    fetchContracts();
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);

    try {
      const payload: any = {
        title: form.title,
        due_date: form.due_date,
        status: form.status,
        contract: form.contract,
      };
      if (form.description) payload.description = form.description;

      if (modalMode === 'edit' && editingId) {
        await apiClient.patch(`/obligations/${editingId}/`, payload);
      } else {
        await apiClient.post('/obligations/', payload);
      }
      closeModal();
      await fetchObligations();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setModalError(messages.join('; '));
      } else {
        setModalError(err.message || 'Failed to save obligation');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this obligation?')) return;
    try {
      await apiClient.delete(`/obligations/${id}/`);
      await fetchObligations();
    } catch (err) {
      console.error('Failed to delete obligation', err);
    }
  };

  const handleQuickStatus = async (id: string, newStatus: string) => {
    try {
      await apiClient.patch(`/obligations/${id}/`, { status: newStatus });
      await fetchObligations();
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const getStatusColor = (status: string, dueDate: string) => {
    if (status === 'completed') return 'bg-green-100 text-green-800';
    if (status === 'overdue' || (status !== 'completed' && isPast(parseISO(dueDate)) && !isToday(parseISO(dueDate)))) {
      return 'bg-red-100 text-red-800';
    }
    if (status === 'in_progress') return 'bg-blue-100 text-blue-800';
    return 'bg-amber-100 text-amber-800';
  };

  const getStatusIcon = (status: string, dueDate: string) => {
    if (status === 'completed') return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
    if (status === 'overdue' || (status !== 'completed' && isPast(parseISO(dueDate)) && !isToday(parseISO(dueDate)))) {
      return <ExclamationCircleIcon className="w-5 h-5 text-red-500" />;
    }
    return <CalendarIcon className="w-5 h-5 text-amber-500" />;
  };

  const nextStatus: Record<string, { label: string; status: string }> = {
    pending: { label: 'Start', status: 'in_progress' },
    in_progress: { label: 'Complete', status: 'completed' },
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Obligation Tracker</h1>
          <button onClick={openCreateModal} className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition">
            New Obligation
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <FunnelIcon className="w-4 h-4 text-gray-400" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border-gray-300 rounded-md px-3 py-1.5">
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
          {statusFilter && (
            <button onClick={() => setStatusFilter('')} className="text-xs text-blue-600 hover:text-blue-800">Clear</button>
          )}
        </div>

        <div className="bg-white rounded-xl shadow overflow-hidden border border-gray-200">
          <div className="divide-y divide-gray-200">
            {obligations.map((obligation) => {
              const action = nextStatus[obligation.status];
              return (
                <div key={obligation.id} className="p-6 hover:bg-gray-50 transition-colors group">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 flex-1 min-w-0">
                      <div className="flex-shrink-0">
                        {getStatusIcon(obligation.status, obligation.due_date)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-lg font-medium text-gray-900">{obligation.title}</h3>
                        <p className="text-sm text-gray-500 mt-1 truncate">{obligation.description || 'No description provided'}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4 text-sm flex-shrink-0">
                      <div className="flex flex-col items-end">
                        <span className="text-gray-500">Due Date</span>
                        <span className="font-medium text-gray-900">{format(parseISO(obligation.due_date), 'MMM dd, yyyy')}</span>
                      </div>
                      <div className="flex flex-col items-end w-24">
                        <span className="text-gray-500">Assignee</span>
                        <span className="font-medium text-gray-900 truncate">{obligation.assignee_name || 'Unassigned'}</span>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider ${getStatusColor(obligation.status, obligation.due_date)}`}>
                        {obligation.status.replace('_', ' ')}
                      </span>

                      {/* Quick status + edit/delete */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {action && (
                          <button
                            onClick={() => handleQuickStatus(obligation.id, action.status)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 transition"
                          >
                            {action.label}
                          </button>
                        )}
                        <button onClick={() => openEditModal(obligation)}
                          className="p-1 text-gray-400 hover:text-blue-600 transition" title="Edit">
                          <PencilIcon className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(obligation.id)}
                          className="p-1 text-gray-400 hover:text-red-600 transition" title="Delete">
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {obligations.length === 0 && (
              <div className="p-12 text-center text-gray-500">
                <CalendarIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <p className="text-lg font-medium">No obligations found</p>
                <p className="mt-1">Create an obligation to track important dates and renewals.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={closeModal} />
            <div className="relative bg-white rounded-lg shadow-xl max-w-lg w-full p-6 z-10">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                {modalMode === 'edit' ? 'Edit Obligation' : 'New Obligation'}
              </h3>

              {modalError && (
                <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
                  {modalError}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Contract *</label>
                  <select
                    required
                    value={form.contract}
                    onChange={(e) => setForm({ ...form, contract: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
                    disabled={modalMode === 'edit'}
                  >
                    <option value="">Select a contract...</option>
                    {contracts.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                  <input
                    type="text" required value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="e.g. Annual license renewal"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    rows={3} value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Optional details about this obligation"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                    <input
                      type="date" required value={form.due_date}
                      onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="overdue">Overdue</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4 border-t">
                  <button type="button" onClick={closeModal}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">
                    Cancel
                  </button>
                  <button type="submit"
                    disabled={saving || !form.title.trim() || !form.due_date || !form.contract}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
                    {saving ? 'Saving...' : modalMode === 'edit' ? 'Save Changes' : 'Create Obligation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
