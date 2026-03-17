import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { ContractTemplate, TemplateVariable } from '../types';
import { ContractEditor } from './ContractEditor';
import {
  PlusIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  DocumentDuplicateIcon,
  XMarkIcon,
  TrashIcon,
  ArrowUpTrayIcon,
} from '@heroicons/react/24/outline';

const CATEGORIES = [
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

const VARIABLE_TYPES: TemplateVariable['type'][] = ['text', 'number', 'date', 'select'];

interface TemplateForm {
  name: string;
  description: string;
  category: string;
  content_html: string;
  variables: TemplateVariable[];
}

const emptyForm: TemplateForm = {
  name: '', description: '', category: 'other', content_html: '', variables: [],
};

export function TemplateManager() {
  const [templates, setTemplates] = useState<ContractTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TemplateForm>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uploadInputRef = React.useRef<HTMLInputElement>(null);

  // Handle file upload as a template
  const handleUploadTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Extract text from the file on the backend by creating a temp document
    const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ');

    let workspaceId = '';
    try {
      const wsRes = await apiClient.get('/workspaces/');
      if (wsRes.data.length > 0) workspaceId = wsRes.data[0].id;
    } catch { /* ignore */ }

    try {
      // Create the template with the filename as name
      const payload: any = {
        name,
        description: `Uploaded from ${file.name}`,
        category: 'other',
        content_html: `<p>Template uploaded from file: ${file.name}</p><p>Upload the document to a contract created from this template.</p>`,
        variables: [],
      };
      if (workspaceId) payload.workspace = workspaceId;
      await apiClient.post('/contract-templates/', payload);
      await fetchTemplates();
    } catch (err: any) {
      console.error('Failed to create template from upload:', err);
      alert('Failed to create template: ' + (err.response?.data ? JSON.stringify(err.response.data) : err.message));
    }

    // Reset input
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  // Use Template (variable substitution) state
  const [showUseModal, setShowUseModal] = useState(false);
  const [useTemplate, setUseTemplate] = useState<ContractTemplate | null>(null);
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [contractTitle, setContractTitle] = useState('');
  const [instantiating, setInstantiating] = useState(false);
  const [useError, setUseError] = useState<string | null>(null);
  // Content preview with substituted variables
  const [previewHtml, setPreviewHtml] = useState('');

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/contract-templates/');
      setTemplates(res.data);
    } catch (err) {
      console.error('Failed to fetch templates', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTemplates(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError(null);
    setShowModal(true);
  };

  const openEdit = (template: ContractTemplate) => {
    setEditingId(template.id);
    setForm({
      name: template.name,
      description: template.description,
      category: template.category,
      content_html: template.content_html,
      variables: template.variables || [],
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
      } catch { /* ignore */ }

      const payload: any = {
        name: form.name, description: form.description, category: form.category,
        content_html: form.content_html, variables: form.variables,
      };
      if (workspaceId) payload.workspace = workspaceId;

      if (editingId) {
        await apiClient.put(`/contract-templates/${editingId}/`, payload);
      } else {
        await apiClient.post('/contract-templates/', payload);
      }
      closeModal();
      await fetchTemplates();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setError(messages.join('; '));
      } else {
        setError(err.message || 'Failed to save template');
      }
    } finally {
      setSaving(false);
    }
  };

  // --- Use Template Flow ---

  const openUseModal = (template: ContractTemplate) => {
    setUseTemplate(template);
    setContractTitle(`${template.name} - ${new Date().toISOString().slice(0, 10)}`);
    // Initialize variable values with defaults
    const defaults: Record<string, string> = {};
    (template.variables || []).forEach(v => { defaults[v.name] = v.default || ''; });
    setVariableValues(defaults);
    setPreviewHtml(template.content_html);
    setUseError(null);
    setShowUseModal(true);
  };

  const closeUseModal = () => {
    setShowUseModal(false);
    setUseTemplate(null);
    setVariableValues({});
    setContractTitle('');
    setPreviewHtml('');
    setUseError(null);
  };

  // Update preview whenever variables change
  const updateVariableValue = (name: string, value: string) => {
    const updated = { ...variableValues, [name]: value };
    setVariableValues(updated);

    // Rebuild preview
    if (useTemplate) {
      let html = useTemplate.content_html;
      Object.entries(updated).forEach(([varName, varValue]) => {
        const regex = new RegExp(`\\{\\{\\s*${varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\}\\}`, 'g');
        html = html.replace(regex, varValue || `{{${varName}}}`);
      });
      setPreviewHtml(html);
    }
  };

  const handleInstantiate = async () => {
    if (!useTemplate) return;
    setInstantiating(true);
    setUseError(null);
    try {
      let workspaceId = '';
      try {
        const wsRes = await apiClient.get('/workspaces/');
        if (wsRes.data.length > 0) workspaceId = wsRes.data[0].id;
      } catch { /* ignore */ }

      await apiClient.post(`/contract-templates/${useTemplate.id}/instantiate/`, {
        workspace: workspaceId,
        title: contractTitle,
        variables: variableValues,
      });
      closeUseModal();
      alert('Contract created successfully from template!');
    } catch (err: any) {
      setUseError(err.response?.data?.error || err.message || 'Failed to create contract');
    } finally {
      setInstantiating(false);
    }
  };

  // --- Variable management for create/edit form ---

  const addVariable = () => {
    setForm({ ...form, variables: [...form.variables, { name: '', type: 'text', default: '' }] });
  };

  const updateVariable = (index: number, field: keyof TemplateVariable, value: string) => {
    const updated = form.variables.map((v, i) => i === index ? { ...v, [field]: value } : v);
    setForm({ ...form, variables: updated });
  };

  const removeVariable = (index: number) => {
    setForm({ ...form, variables: form.variables.filter((_, i) => i !== index) });
  };

  const filtered = templates.filter((t) => {
    const matchesSearch = !search || t.name.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || t.category === categoryFilter;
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
          <h1 className="text-2xl font-bold text-gray-900">Contract Templates</h1>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 bg-white text-slate-700 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50 transition text-sm font-medium cursor-pointer">
              <ArrowUpTrayIcon className="w-5 h-5" /> Upload File
              <input ref={uploadInputRef} type="file" accept=".pdf,.docx,.doc,.txt" className="hidden" onChange={handleUploadTemplate} />
            </label>
            <button onClick={openCreate} className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition text-sm font-medium">
              <PlusIcon className="w-5 h-5" /> Create Template
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex gap-4">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input type="text" placeholder="Search templates..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg shadow-sm text-sm" />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>

        {/* Template Grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <DocumentDuplicateIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-lg font-medium">No templates found</p>
            <p className="mt-1">Create a template to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((template) => (
              <div key={template.id} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold text-gray-900 truncate">{template.name}</h3>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 uppercase">{template.category}</span>
                  </div>
                  {template.is_active && (
                    <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Active</span>
                  )}
                </div>
                <p className="text-sm text-gray-500 line-clamp-2 mb-2">{template.description || 'No description'}</p>
                {template.variables && template.variables.length > 0 && (
                  <p className="text-xs text-gray-400 mb-3">{template.variables.length} variable{template.variables.length > 1 ? 's' : ''}: {template.variables.map(v => v.name).join(', ')}</p>
                )}
                <p className="text-xs text-gray-400 mb-4">Updated {new Date(template.updated_at).toLocaleDateString()}</p>
                <div className="flex gap-2">
                  <button onClick={() => openUseModal(template)} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition">
                    <DocumentDuplicateIcon className="w-4 h-4" /> Use Template
                  </button>
                  <button onClick={() => openEdit(template)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition">
                    <PencilSquareIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Use Template Modal (Variable Substitution) ─── */}
      {showUseModal && useTemplate && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-start justify-center min-h-screen px-4 py-8">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={closeUseModal} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl z-10 overflow-hidden">
              <div className="flex items-center justify-between px-8 py-5 border-b border-gray-200">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Create Contract from Template</h2>
                  <p className="text-sm text-gray-500 mt-0.5">{useTemplate.name}</p>
                </div>
                <button onClick={closeUseModal} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              {useError && (
                <div className="mx-8 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{useError}</div>
              )}

              <div className="px-8 py-6 space-y-6 max-h-[70vh] overflow-y-auto">
                {/* Contract Title */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Contract Title</label>
                  <input type="text" value={contractTitle} onChange={(e) => setContractTitle(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" placeholder="Enter contract title" />
                </div>

                {/* Variable Inputs */}
                {useTemplate.variables && useTemplate.variables.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Fill in Template Variables</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {useTemplate.variables.map((v) => (
                        <div key={v.name}>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            {v.name.replace(/_/g, ' ')}
                            <span className="text-xs text-gray-400 ml-1">({v.type})</span>
                          </label>
                          {v.type === 'date' ? (
                            <input type="date" value={variableValues[v.name] || ''}
                              onChange={(e) => updateVariableValue(v.name, e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" />
                          ) : v.type === 'number' ? (
                            <input type="number" value={variableValues[v.name] || ''}
                              onChange={(e) => updateVariableValue(v.name, e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              placeholder={v.default || `Enter ${v.name}`} />
                          ) : v.type === 'select' && v.options ? (
                            <select value={variableValues[v.name] || ''}
                              onChange={(e) => updateVariableValue(v.name, e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm">
                              <option value="">Select...</option>
                              {v.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                            </select>
                          ) : (
                            <input type="text" value={variableValues[v.name] || ''}
                              onChange={(e) => updateVariableValue(v.name, e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              placeholder={v.default || `Enter ${v.name}`} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Live Preview */}
                {previewHtml && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-2">Preview</h3>
                    <div className="border border-gray-200 rounded-lg bg-gray-50 p-4 max-h-64 overflow-y-auto">
                      <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                    </div>
                  </div>
                )}
              </div>

              <div className="px-8 py-5 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
                <button onClick={closeUseModal} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                  Cancel
                </button>
                <button onClick={handleInstantiate} disabled={instantiating || !contractTitle.trim()}
                  className="px-6 py-2.5 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 transition">
                  {instantiating ? 'Creating...' : 'Create Contract'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Create/Edit Template Modal ─── */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-start justify-center min-h-screen px-4 py-8">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={closeModal} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl z-10 overflow-hidden">
              <div className="flex items-center justify-between px-8 py-5 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900">{editingId ? 'Edit Template' : 'Create Template'}</h2>
                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              {error && (
                <div className="mx-8 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
              )}

              <form onSubmit={handleSave} className="px-8 py-6 space-y-6 max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                    <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" placeholder="Template name" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                    <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm">
                      {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" placeholder="Describe this template..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
                  <ContractEditor content={form.content_html} onChange={(html) => setForm({ ...form, content_html: html })} />
                </div>

                {/* Variables */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">Template Variables</label>
                    <button type="button" onClick={addVariable} className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 font-medium">
                      <PlusIcon className="w-4 h-4" /> Add Variable
                    </button>
                  </div>
                  {form.variables.length === 0 ? (
                    <p className="text-sm text-gray-400">No variables defined. Use {'{{Variable_Name}}'} in the content above.</p>
                  ) : (
                    <div className="space-y-3">
                      {form.variables.map((v, i) => (
                        <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-lg p-3 border border-gray-200">
                          <input type="text" placeholder="Variable name" value={v.name} onChange={(e) => updateVariable(i, 'name', e.target.value)}
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm" />
                          <select value={v.type} onChange={(e) => updateVariable(i, 'type', e.target.value)}
                            className="px-3 py-2 border border-gray-300 rounded-md text-sm">
                            {VARIABLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <input type="text" placeholder="Default value" value={v.default} onChange={(e) => updateVariable(i, 'default', e.target.value)}
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm" />
                          <button type="button" onClick={() => removeVariable(i)} className="text-gray-400 hover:text-red-500 transition p-1">
                            <TrashIcon className="w-5 h-5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button type="button" onClick={closeModal} className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">Cancel</button>
                  <button type="submit" disabled={saving || !form.name.trim()}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition">
                    {saving ? 'Saving...' : editingId ? 'Update Template' : 'Create Template'}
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
