import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { Clause } from '../types';
import {
  PlusIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  TrashIcon,
  ClipboardDocumentIcon,
  XMarkIcon,
  BookOpenIcon,
} from '@heroicons/react/24/outline';

const CLAUSE_CATEGORIES = [
  'indemnification',
  'limitation_of_liability',
  'confidentiality',
  'termination',
  'intellectual_property',
  'force_majeure',
  'governing_law',
  'dispute_resolution',
  'payment_terms',
  'warranties',
  'non_compete',
  'data_protection',
  'other',
];

interface ClauseForm {
  title: string;
  content: string;
  category: string;
  is_standard: boolean;
}

const emptyForm: ClauseForm = {
  title: '',
  content: '',
  category: 'other',
  is_standard: false,
};

export function ClauseLibrary() {
  const [clauses, setClauses] = useState<Clause[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ClauseForm>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchClauses = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/clauses/');
      setClauses(res.data);
    } catch (err) {
      console.error('Failed to fetch clauses', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClauses();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError(null);
    setShowModal(true);
  };

  const openEdit = (clause: Clause) => {
    setEditingId(clause.id);
    setForm({
      title: clause.title,
      content: clause.content,
      category: clause.category,
      is_standard: clause.is_standard,
    });
    setError(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      let workspaceId = '';
      try {
        const wsRes = await apiClient.get('/workspaces/');
        if (wsRes.data.length > 0) workspaceId = wsRes.data[0].id;
      } catch {}

      const payload: any = {
        title: form.title,
        content: form.content,
        category: form.category,
        is_standard: form.is_standard,
      };
      if (workspaceId) payload.workspace = workspaceId;

      if (editingId) {
        await apiClient.put(`/clauses/${editingId}/`, payload);
      } else {
        await apiClient.post('/clauses/', payload);
      }

      closeModal();
      await fetchClauses();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setError(messages.join('; '));
      } else {
        setError(err.message || 'Failed to save clause');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (clauseId: string) => {
    if (!confirm('Are you sure you want to delete this clause?')) return;
    try {
      await apiClient.delete(`/clauses/${clauseId}/`);
      await fetchClauses();
    } catch (err) {
      console.error('Failed to delete clause', err);
    }
  };

  const handleCopy = async (clause: Clause) => {
    try {
      await navigator.clipboard.writeText(clause.content);
      setCopiedId(clause.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      console.error('Failed to copy to clipboard');
    }
  };

  const filtered = clauses.filter((c) => {
    const matchesSearch =
      !search ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.content.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || c.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Clause Library</h1>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition text-sm font-medium"
          >
            <PlusIcon className="w-5 h-5" />
            Add Clause
          </button>
        </div>

        {/* Search & Filter */}
        <div className="flex gap-4">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search clauses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
          >
            <option value="">All Categories</option>
            {CLAUSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>

        {/* Clause Cards */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <BookOpenIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-lg font-medium">No clauses found</p>
            <p className="mt-1">Add a clause to build your library.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((clause) => (
              <div key={clause.id} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-base font-semibold text-gray-900 truncate flex-1">{clause.title}</h3>
                  <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-medium ${clause.is_standard ? 'bg-indigo-100 text-indigo-800' : 'bg-gray-100 text-gray-700'}`}>
                    {clause.is_standard ? 'Standard' : 'Custom'}
                  </span>
                </div>
                <span className="inline-block mb-3 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize">
                  {clause.category.replace(/_/g, ' ')}
                </span>
                <p className="text-sm text-gray-500 line-clamp-3 mb-4">
                  {clause.content}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleCopy(clause)}
                    className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition ${
                      copiedId === clause.id
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <ClipboardDocumentIcon className="w-4 h-4" />
                    {copiedId === clause.id ? 'Copied!' : 'Copy'}
                  </button>
                  <button
                    onClick={() => openEdit(clause)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition"
                  >
                    <PencilSquareIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(clause.id)}
                    className="px-3 py-2 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50 transition"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={closeModal} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">
                  {editingId ? 'Edit Clause' : 'Add Clause'}
                </h2>
                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition">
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Clause title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm capitalize"
                  >
                    {CLAUSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Content *</label>
                  <textarea
                    required
                    rows={6}
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Enter clause content..."
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, is_standard: !form.is_standard })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${form.is_standard ? 'bg-blue-600' : 'bg-gray-200'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${form.is_standard ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                  <label className="text-sm font-medium text-gray-700">Standard clause</label>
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
                    disabled={saving || !form.title.trim() || !form.content.trim()}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {saving ? 'Saving...' : editingId ? 'Update Clause' : 'Add Clause'}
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
