import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
  BookOpenIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ArrowLeftIcon,
} from '@heroicons/react/24/outline';

const CONTRACT_CATEGORIES = [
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

const CLAUSE_TYPES = [
  'indemnification',
  'limitation_of_liability',
  'termination',
  'confidentiality',
  'ip_rights',
  'payment_terms',
  'governing_law',
  'force_majeure',
  'non_compete',
  'data_protection',
  'warranties',
  'dispute_resolution',
  'insurance',
  'other',
];

const POSITIONS = ['preferred', 'acceptable', 'fallback', 'walk_away'] as const;

const POSITION_COLORS: Record<string, string> = {
  preferred: 'bg-green-100 text-green-800',
  acceptable: 'bg-blue-100 text-blue-800',
  fallback: 'bg-amber-100 text-amber-800',
  walk_away: 'bg-red-100 text-red-800',
};

interface Playbook {
  id: string;
  name: string;
  description: string;
  contract_category: string;
  is_active: boolean;
  entries_count?: number;
  created_at: string;
  updated_at: string;
}

interface PlaybookEntry {
  id: string;
  playbook: string;
  clause_type: string;
  position: string;
  title: string;
  guidance: string;
  sample_language: string;
  created_at: string;
  updated_at: string;
}

interface PlaybookForm {
  name: string;
  description: string;
  contract_category: string;
}

interface EntryForm {
  clause_type: string;
  position: string;
  title: string;
  guidance: string;
  sample_language: string;
}

const emptyPlaybookForm: PlaybookForm = {
  name: '',
  description: '',
  contract_category: 'other',
};

const emptyEntryForm: EntryForm = {
  clause_type: 'other',
  position: 'preferred',
  title: '',
  guidance: '',
  sample_language: '',
};

export function PlaybookManager() {
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PlaybookForm>({ ...emptyPlaybookForm });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detail view state
  const [selectedPlaybook, setSelectedPlaybook] = useState<Playbook | null>(null);
  const [entries, setEntries] = useState<PlaybookEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [expandedSamples, setExpandedSamples] = useState<Set<string>>(new Set());

  // Entry modal state
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryForm, setEntryForm] = useState<EntryForm>({ ...emptyEntryForm });
  const [savingEntry, setSavingEntry] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);

  const fetchPlaybooks = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/playbooks/');
      setPlaybooks(res.data);
    } catch (err) {
      console.error('Failed to fetch playbooks', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEntries = async (playbookId: string) => {
    try {
      setLoadingEntries(true);
      const res = await apiClient.get(`/playbook-entries/?playbook=${playbookId}`);
      setEntries(res.data);
    } catch (err) {
      console.error('Failed to fetch entries', err);
    } finally {
      setLoadingEntries(false);
    }
  };

  useEffect(() => {
    fetchPlaybooks();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyPlaybookForm });
    setError(null);
    setShowModal(true);
  };

  const openEdit = (playbook: Playbook) => {
    setEditingId(playbook.id);
    setForm({
      name: playbook.name,
      description: playbook.description,
      contract_category: playbook.contract_category,
    });
    setError(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm({ ...emptyPlaybookForm });
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await apiClient.put(`/playbooks/${editingId}/`, form);
      } else {
        await apiClient.post('/playbooks/', form);
      }
      closeModal();
      await fetchPlaybooks();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setError(messages.join('; '));
      } else {
        setError(err.message || 'Failed to save playbook');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (playbookId: string) => {
    if (!confirm('Are you sure you want to delete this playbook?')) return;
    try {
      await apiClient.delete(`/playbooks/${playbookId}/`);
      await fetchPlaybooks();
    } catch (err) {
      console.error('Failed to delete playbook', err);
    }
  };

  const openPlaybookDetail = (playbook: Playbook) => {
    setSelectedPlaybook(playbook);
    fetchEntries(playbook.id);
  };

  const closeDetail = () => {
    setSelectedPlaybook(null);
    setEntries([]);
    setExpandedSamples(new Set());
  };

  const toggleSample = (entryId: string) => {
    setExpandedSamples((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) {
        next.delete(entryId);
      } else {
        next.add(entryId);
      }
      return next;
    });
  };

  // Entry CRUD
  const openCreateEntry = () => {
    setEditingEntryId(null);
    setEntryForm({ ...emptyEntryForm });
    setEntryError(null);
    setShowEntryModal(true);
  };

  const openEditEntry = (entry: PlaybookEntry) => {
    setEditingEntryId(entry.id);
    setEntryForm({
      clause_type: entry.clause_type,
      position: entry.position,
      title: entry.title,
      guidance: entry.guidance,
      sample_language: entry.sample_language,
    });
    setEntryError(null);
    setShowEntryModal(true);
  };

  const closeEntryModal = () => {
    setShowEntryModal(false);
    setEditingEntryId(null);
    setEntryForm({ ...emptyEntryForm });
    setEntryError(null);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlaybook) return;
    setSavingEntry(true);
    setEntryError(null);
    try {
      const payload = { ...entryForm, playbook: selectedPlaybook.id };
      if (editingEntryId) {
        await apiClient.put(`/playbook-entries/${editingEntryId}/`, payload);
      } else {
        await apiClient.post('/playbook-entries/', payload);
      }
      closeEntryModal();
      await fetchEntries(selectedPlaybook.id);
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setEntryError(messages.join('; '));
      } else {
        setEntryError(err.message || 'Failed to save entry');
      }
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!confirm('Are you sure you want to delete this entry?')) return;
    if (!selectedPlaybook) return;
    try {
      await apiClient.delete(`/playbook-entries/${entryId}/`);
      await fetchEntries(selectedPlaybook.id);
    } catch (err) {
      console.error('Failed to delete entry', err);
    }
  };

  // Group entries by clause_type
  const groupedEntries = entries.reduce<Record<string, PlaybookEntry[]>>((acc, entry) => {
    if (!acc[entry.clause_type]) acc[entry.clause_type] = [];
    acc[entry.clause_type].push(entry);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Detail view
  if (selectedPlaybook) {
    return (
      <>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <button
              onClick={closeDetail}
              className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition"
            >
              <ArrowLeftIcon className="w-4 h-4" />
              Back
            </button>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">{selectedPlaybook.name}</h1>
              <p className="text-sm text-gray-500 mt-1">
                <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 uppercase mr-2">
                  {selectedPlaybook.contract_category}
                </span>
                {selectedPlaybook.description}
              </p>
            </div>
            <button
              onClick={openCreateEntry}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition text-sm font-medium"
            >
              <PlusIcon className="w-5 h-5" />
              Add Entry
            </button>
          </div>

          {loadingEntries ? (
            <div className="flex justify-center items-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <BookOpenIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-lg font-medium">No entries yet</p>
              <p className="mt-1">Add entries to build your negotiation playbook.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {Object.entries(groupedEntries).map(([clauseType, clauseEntries]) => (
                <div key={clauseType}>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4 capitalize">
                    {clauseType.replace(/_/g, ' ')}
                  </h2>
                  <div className="space-y-3">
                    {clauseEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${POSITION_COLORS[entry.position] || 'bg-gray-100 text-gray-700'}`}
                            >
                              {entry.position.replace(/_/g, ' ')}
                            </span>
                            <h3 className="text-base font-semibold text-gray-900">{entry.title}</h3>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => openEditEntry(entry)}
                              className="px-2 py-1 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition"
                            >
                              <PencilSquareIcon className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteEntry(entry.id)}
                              className="px-2 py-1 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50 transition"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-3">{entry.guidance}</p>
                        {entry.sample_language && (
                          <div>
                            <button
                              onClick={() => toggleSample(entry.id)}
                              className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 font-medium"
                            >
                              {expandedSamples.has(entry.id) ? (
                                <ChevronUpIcon className="w-4 h-4" />
                              ) : (
                                <ChevronDownIcon className="w-4 h-4" />
                              )}
                              Sample Language
                            </button>
                            {expandedSamples.has(entry.id) && (
                              <div className="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-700 whitespace-pre-wrap">
                                {entry.sample_language}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add/Edit Entry Modal */}
        {showEntryModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex items-center justify-center min-h-screen px-4">
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={closeEntryModal} />
              <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
                  <h2 className="text-lg font-bold text-gray-900">
                    {editingEntryId ? 'Edit Entry' : 'Add Entry'}
                  </h2>
                  <button
                    onClick={closeEntryModal}
                    className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition"
                  >
                    <XMarkIcon className="w-6 h-6" />
                  </button>
                </div>

                {entryError && (
                  <div className="mx-6 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                    {entryError}
                  </div>
                )}

                <form onSubmit={handleSaveEntry} className="px-6 py-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                    <input
                      type="text"
                      required
                      value={entryForm.title}
                      onChange={(e) => setEntryForm({ ...entryForm, title: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      placeholder="Entry title"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Clause Type</label>
                      <select
                        value={entryForm.clause_type}
                        onChange={(e) => setEntryForm({ ...entryForm, clause_type: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm capitalize"
                      >
                        {CLAUSE_TYPES.map((c) => (
                          <option key={c} value={c}>
                            {c.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Position</label>
                      <select
                        value={entryForm.position}
                        onChange={(e) => setEntryForm({ ...entryForm, position: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm capitalize"
                      >
                        {POSITIONS.map((p) => (
                          <option key={p} value={p}>
                            {p.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Guidance *</label>
                    <textarea
                      required
                      rows={4}
                      value={entryForm.guidance}
                      onChange={(e) => setEntryForm({ ...entryForm, guidance: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      placeholder="Negotiation guidance for this position..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Sample Language</label>
                    <textarea
                      rows={4}
                      value={entryForm.sample_language}
                      onChange={(e) => setEntryForm({ ...entryForm, sample_language: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      placeholder="Sample contract language..."
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={closeEntryModal}
                      className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEntry || !entryForm.title.trim() || !entryForm.guidance.trim()}
                      className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      {savingEntry ? 'Saving...' : editingEntryId ? 'Update Entry' : 'Add Entry'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // List view
  return (
    <>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Negotiation Playbooks</h1>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition text-sm font-medium"
          >
            <PlusIcon className="w-5 h-5" />
            New Playbook
          </button>
        </div>

        {playbooks.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <BookOpenIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-lg font-medium">No playbooks found</p>
            <p className="mt-1">Create a playbook to define your negotiation strategies.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Entries
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {playbooks.map((playbook) => (
                  <tr
                    key={playbook.id}
                    className="hover:bg-gray-50 cursor-pointer transition"
                    onClick={() => openPlaybookDetail(playbook)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{playbook.name}</div>
                      {playbook.description && (
                        <div className="text-sm text-gray-500 truncate max-w-xs">{playbook.description}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 uppercase">
                        {playbook.contract_category}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {playbook.entries_count ?? '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${playbook.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}
                      >
                        {playbook.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openEdit(playbook)}
                          className="px-2 py-1 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition"
                        >
                          <PencilSquareIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(playbook.id)}
                          className="px-2 py-1 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50 transition"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Playbook Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={closeModal} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">
                  {editingId ? 'Edit Playbook' : 'New Playbook'}
                </h2>
                <button
                  onClick={closeModal}
                  className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition"
                >
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              {error && (
                <div className="mx-6 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleSave} className="px-6 py-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Playbook name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select
                    value={form.contract_category}
                    onChange={(e) => setForm({ ...form, contract_category: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  >
                    {CONTRACT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Describe the playbook's purpose..."
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !form.name.trim()}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {saving ? 'Saving...' : editingId ? 'Update Playbook' : 'Create Playbook'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
