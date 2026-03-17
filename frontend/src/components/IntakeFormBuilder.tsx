import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
  DocumentTextIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';

const CATEGORY_OPTIONS = [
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

const FIELD_TYPES = ['text', 'number', 'date', 'email', 'textarea', 'select'] as const;
type FieldType = (typeof FIELD_TYPES)[number];

interface FormField {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string;
}

interface IntakeFormData {
  name: string;
  description: string;
  default_category: string;
  contract_template: string;
  workflow_template: string;
  fields: FormField[];
  is_active: boolean;
}

interface IntakeForm {
  id: string;
  name: string;
  description: string;
  default_category: string;
  contract_template: string;
  workflow_template: string;
  fields: FormField[];
  is_active: boolean;
  submission_count?: number;
  created_at: string;
  updated_at: string;
}

interface DropdownOption {
  id: string;
  name: string;
}

const emptyField: FormField = { name: '', label: '', type: 'text', required: false, options: '' };

const emptyForm: IntakeFormData = {
  name: '',
  description: '',
  default_category: 'other',
  contract_template: '',
  workflow_template: '',
  fields: [],
  is_active: true,
};

export function IntakeFormBuilder() {
  const [forms, setForms] = useState<IntakeForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<IntakeFormData>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [contractTemplates, setContractTemplates] = useState<DropdownOption[]>([]);
  const [workflowTemplates, setWorkflowTemplates] = useState<DropdownOption[]>([]);

  const fetchForms = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/intake-forms/');
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setForms(data);
    } catch (err) {
      console.error('Failed to fetch intake forms', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdowns = async () => {
    try {
      const [ctRes, wfRes] = await Promise.all([
        apiClient.get('/contract-templates/'),
        apiClient.get('/workflow-templates/'),
      ]);
      const ctData = Array.isArray(ctRes.data) ? ctRes.data : ctRes.data.results || [];
      const wfData = Array.isArray(wfRes.data) ? wfRes.data : wfRes.data.results || [];
      setContractTemplates(ctData.map((t: any) => ({ id: t.id, name: t.name })));
      setWorkflowTemplates(wfData.map((t: any) => ({ id: t.id, name: t.name })));
    } catch (err) {
      console.error('Failed to fetch templates', err);
    }
  };

  useEffect(() => {
    fetchForms();
    fetchDropdowns();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError(null);
    setShowModal(true);
  };

  const openEdit = (intakeForm: IntakeForm) => {
    setEditingId(intakeForm.id);
    setForm({
      name: intakeForm.name,
      description: intakeForm.description,
      default_category: intakeForm.default_category || 'other',
      contract_template: intakeForm.contract_template || '',
      workflow_template: intakeForm.workflow_template || '',
      fields: intakeForm.fields || [],
      is_active: intakeForm.is_active,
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
      const payload = {
        name: form.name,
        description: form.description,
        default_category: form.default_category,
        contract_template: form.contract_template || null,
        workflow_template: form.workflow_template || null,
        fields: form.fields,
        is_active: form.is_active,
      };

      if (editingId) {
        await apiClient.put(`/intake-forms/${editingId}/`, payload);
      } else {
        await apiClient.post('/intake-forms/', payload);
      }
      closeModal();
      await fetchForms();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setError(messages.join('; '));
      } else {
        setError(err.message || 'Failed to save intake form');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this intake form?')) return;
    try {
      await apiClient.delete(`/intake-forms/${id}/`);
      await fetchForms();
    } catch (err) {
      console.error('Failed to delete intake form', err);
    }
  };

  // Field management
  const addField = () => {
    setForm({ ...form, fields: [...form.fields, { ...emptyField }] });
  };

  const updateField = (index: number, key: keyof FormField, value: string | boolean) => {
    const updated = form.fields.map((f, i) => (i === index ? { ...f, [key]: value } : f));
    setForm({ ...form, fields: updated });
  };

  const removeField = (index: number) => {
    setForm({ ...form, fields: form.fields.filter((_, i) => i !== index) });
  };

  const moveField = (index: number, direction: 'up' | 'down') => {
    const newFields = [...form.fields];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newFields.length) return;
    [newFields[index], newFields[targetIndex]] = [newFields[targetIndex], newFields[index]];
    setForm({ ...form, fields: newFields });
  };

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
          <h1 className="text-2xl font-bold text-gray-900">Intake Forms</h1>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition text-sm font-medium"
          >
            <PlusIcon className="w-5 h-5" /> Create Form
          </button>
        </div>

        {/* Forms Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fields</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submissions</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {forms.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-500">
                      <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                      <p className="text-lg font-medium">No intake forms yet</p>
                      <p className="mt-1">Create a form to start collecting contract requests.</p>
                    </td>
                  </tr>
                ) : (
                  forms.map((f) => (
                    <tr
                      key={f.id}
                      className="hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => openEdit(f)}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {f.name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                        {f.description || '--'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {(f.fields || []).length}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {f.submission_count ?? 0}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            f.is_active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {f.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={`#/intake-forms/${f.id}/submissions`}
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                            title="View Submissions"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => openEdit(f)}
                            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition"
                            title="Edit"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(f.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition"
                            title="Delete"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-start justify-center min-h-screen px-4 py-8">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={closeModal} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl z-10 overflow-hidden">
              <div className="flex items-center justify-between px-8 py-5 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingId ? 'Edit Intake Form' : 'Create Intake Form'}
                </h2>
                <button
                  onClick={closeModal}
                  className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition"
                >
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              {error && (
                <div className="mx-8 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleSave} className="px-8 py-6 space-y-6 max-h-[75vh] overflow-y-auto">
                {/* Basic Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm"
                      placeholder="Form name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Default Category</label>
                    <select
                      value={form.default_category}
                      onChange={(e) => setForm({ ...form, default_category: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm"
                    placeholder="Describe this intake form..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Contract Template</label>
                    <select
                      value={form.contract_template}
                      onChange={(e) => setForm({ ...form, contract_template: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm"
                    >
                      <option value="">None</option>
                      {contractTemplates.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Workflow Template</label>
                    <select
                      value={form.workflow_template}
                      onChange={(e) => setForm({ ...form, workflow_template: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm"
                    >
                      <option value="">None</option>
                      {workflowTemplates.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Active Toggle */}
                <div className="flex items-center gap-3">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                  <span className="text-sm font-medium text-gray-700">
                    {form.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {/* Dynamic Field Builder */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-700">Form Fields</label>
                    <button
                      type="button"
                      onClick={addField}
                      className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 font-medium"
                    >
                      <PlusIcon className="w-4 h-4" /> Add Field
                    </button>
                  </div>

                  {form.fields.length === 0 ? (
                    <p className="text-sm text-gray-400">No fields added yet. Click "Add Field" to start building the form.</p>
                  ) : (
                    <div className="space-y-3">
                      {form.fields.map((field, i) => (
                        <div
                          key={i}
                          className="bg-gray-50 rounded-lg p-4 border border-gray-200 space-y-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => moveField(i, 'up')}
                                disabled={i === 0}
                                className="text-gray-400 hover:text-gray-600 disabled:opacity-30 transition"
                              >
                                <ChevronUpIcon className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveField(i, 'down')}
                                disabled={i === form.fields.length - 1}
                                className="text-gray-400 hover:text-gray-600 disabled:opacity-30 transition"
                              >
                                <ChevronDownIcon className="w-4 h-4" />
                              </button>
                            </div>
                            <input
                              type="text"
                              placeholder="Field name"
                              value={field.name}
                              onChange={(e) => updateField(i, 'name', e.target.value)}
                              className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                            />
                            <input
                              type="text"
                              placeholder="Label"
                              value={field.label}
                              onChange={(e) => updateField(i, 'label', e.target.value)}
                              className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                            />
                            <select
                              value={field.type}
                              onChange={(e) => updateField(i, 'type', e.target.value)}
                              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                            >
                              {FIELD_TYPES.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                            <label className="inline-flex items-center gap-1.5 text-sm text-gray-600 whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) => updateField(i, 'required', e.target.checked)}
                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              />
                              Required
                            </label>
                            <button
                              type="button"
                              onClick={() => removeField(i)}
                              className="text-gray-400 hover:text-red-500 transition p-1"
                            >
                              <TrashIcon className="w-5 h-5" />
                            </button>
                          </div>
                          {field.type === 'select' && (
                            <div className="ml-8">
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Options (comma-separated)
                              </label>
                              <input
                                type="text"
                                placeholder="Option 1, Option 2, Option 3"
                                value={field.options}
                                onChange={(e) => updateField(i, 'options', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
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
                    {saving ? 'Saving...' : editingId ? 'Update Form' : 'Create Form'}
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
