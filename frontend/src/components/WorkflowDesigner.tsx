import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import {
  CogIcon,
  PlusIcon,
  TrashIcon,
  ArrowLeftIcon,
  FunnelIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

interface StepCondition {
  id?: string;
  field: string;
  operator: string;
  value: string;
  logic_group: string;
}

interface WorkflowTemplateStep {
  id?: string;
  name: string;
  step_type: string;
  approver_role: string;
  sequence: number;
  is_parallel: boolean;
  is_conditional: boolean;
  conditions: StepCondition[];
}

interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  updated_at: string;
  steps: WorkflowTemplateStep[];
}

const ROLE_OPTIONS = [
  { value: 'legal', label: 'Legal' },
  { value: 'finance', label: 'Finance' },
  { value: 'executive', label: 'Executive' },
  { value: 'admin', label: 'Admin' },
];

const FIELD_OPTIONS = [
  { value: 'contract_value', label: 'Contract Value' },
  { value: 'contract_status', label: 'Contract Status' },
  { value: 'document_count', label: 'Document Count' },
];

const OPERATOR_OPTIONS = [
  { value: 'gt', label: 'Greater Than' },
  { value: 'lt', label: 'Less Than' },
  { value: 'eq', label: 'Equal To' },
  { value: 'gte', label: 'Greater Than or Equal' },
  { value: 'lte', label: 'Less Than or Equal' },
  { value: 'contains', label: 'Contains' },
];

export const WorkflowDesigner: React.FC = () => {
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTemplate, setCurrentTemplate] = useState<WorkflowTemplate | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/workflow-templates/');
      setTemplates(res.data);
    } catch (err) {
      console.error('Failed to fetch templates:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    setCurrentTemplate({
      id: '',
      name: 'New Workflow Template',
      description: '',
      is_active: true,
      updated_at: new Date().toISOString(),
      steps: [],
    });
  };

  const handleEdit = async (id: string) => {
    try {
      setLoading(true);
      const res = await apiClient.get(`/workflow-templates/${id}/`);
      setCurrentTemplate(res.data);
    } catch (err) {
      console.error('Failed to fetch template details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      setLoading(true);
      await apiClient.delete(`/workflow-templates/${id}/`);
      fetchTemplates();
    } catch (err) {
      console.error('Failed to delete template:', err);
      setLoading(false);
    }
  };

  const saveTemplate = async () => {
    if (!currentTemplate) return;
    try {
      setSaving(true);
      const payload = {
        name: currentTemplate.name,
        description: currentTemplate.description,
        is_active: currentTemplate.is_active,
        steps: currentTemplate.steps,
      };

      if (currentTemplate.id) {
        await apiClient.put(`/workflow-templates/${currentTemplate.id}/`, payload);
      } else {
        await apiClient.post('/workflow-templates/', payload);
      }
      setCurrentTemplate(null);
      fetchTemplates();
    } catch (err) {
      console.error('Failed to save template:', err);
      alert('Failed to save template. Please check the console for details.');
    } finally {
      setSaving(false);
    }
  };

  const addStep = () => {
    if (!currentTemplate) return;
    const newStep: WorkflowTemplateStep = {
      name: `Step ${currentTemplate.steps.length + 1}`,
      step_type: 'approval',
      approver_role: 'legal',
      sequence: currentTemplate.steps.length + 1,
      is_parallel: false,
      is_conditional: false,
      conditions: [],
    };
    setCurrentTemplate({
      ...currentTemplate,
      steps: [...currentTemplate.steps, newStep],
    });
  };

  const updateStep = (index: number, updates: Partial<WorkflowTemplateStep>) => {
    if (!currentTemplate) return;
    const newSteps = [...currentTemplate.steps];
    newSteps[index] = { ...newSteps[index], ...updates };
    setCurrentTemplate({ ...currentTemplate, steps: newSteps });
  };

  const removeStep = (index: number) => {
    if (!currentTemplate) return;
    const newSteps = currentTemplate.steps.filter((_, i) => i !== index).map((s, i) => ({
      ...s,
      sequence: i + 1,
      name: s.name.startsWith('Step ') ? `Step ${i + 1}` : s.name
    }));
    setCurrentTemplate({ ...currentTemplate, steps: newSteps });
  };

  const addCondition = (stepIndex: number) => {
    if (!currentTemplate) return;
    const newSteps = [...currentTemplate.steps];
    newSteps[stepIndex].conditions.push({
      field: 'contract_value',
      operator: 'gt',
      value: '0',
      logic_group: 'AND',
    });
    newSteps[stepIndex].is_conditional = true;
    setCurrentTemplate({ ...currentTemplate, steps: newSteps });
  };

  const updateCondition = (stepIndex: number, condIndex: number, updates: Partial<StepCondition>) => {
    if (!currentTemplate) return;
    const newSteps = [...currentTemplate.steps];
    newSteps[stepIndex].conditions[condIndex] = {
      ...newSteps[stepIndex].conditions[condIndex],
      ...updates,
    };
    setCurrentTemplate({ ...currentTemplate, steps: newSteps });
  };

  const removeCondition = (stepIndex: number, condIndex: number) => {
    if (!currentTemplate) return;
    const newSteps = [...currentTemplate.steps];
    newSteps[stepIndex].conditions = newSteps[stepIndex].conditions.filter((_, i) => i !== condIndex);
    if (newSteps[stepIndex].conditions.length === 0) {
      newSteps[stepIndex].is_conditional = false;
    }
    setCurrentTemplate({ ...currentTemplate, steps: newSteps });
  };

  // --- Render Views ---

  if (loading && !currentTemplate) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // 1. Template List View
  if (!currentTemplate) {
    return (
      <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
        <div className="px-6 py-5 border-b border-gray-200 sm:flex sm:items-center sm:justify-between">
          <h3 className="text-lg leading-6 font-medium text-gray-900">Workflow Templates</h3>
          <div className="mt-3 flex sm:mt-0 sm:ml-4">
            <button
              onClick={handleCreateNew}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
            >
              <PlusIcon className="w-5 h-5 mr-2" />
              Create Template
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Steps</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Updated</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {templates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                    No workflow templates found. Create one to get started.
                  </td>
                </tr>
              ) : (
                templates.map((tmpl) => (
                  <tr key={tmpl.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => handleEdit(tmpl.id)}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {tmpl.name}
                      {tmpl.description && <p className="text-xs text-gray-500 font-normal mt-1">{tmpl.description}</p>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {tmpl.steps ? tmpl.steps.length : 0} steps
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tmpl.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                        {tmpl.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(tmpl.updated_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button onClick={(e) => handleDelete(tmpl.id, e)} className="text-red-600 hover:text-red-900 ml-4 p-1">
                        <TrashIcon className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 2. Template Designer View
  return (
    <div className="bg-white shadow rounded-lg border border-gray-200">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-200 bg-gray-50 rounded-t-lg flex items-center justify-between">
        <div className="flex items-center">
          <button onClick={() => setCurrentTemplate(null)} className="mr-4 text-gray-400 hover:text-gray-600 transition">
            <ArrowLeftIcon className="w-6 h-6" />
          </button>
          <div>
            <input
              type="text"
              value={currentTemplate.name}
              onChange={(e) => setCurrentTemplate({ ...currentTemplate, name: e.target.value })}
              className="text-xl font-bold bg-transparent border-none p-0 focus:ring-0 text-gray-900 placeholder-gray-400 w-full"
              placeholder="Workflow Name"
            />
            <input
              type="text"
              value={currentTemplate.description}
              onChange={(e) => setCurrentTemplate({ ...currentTemplate, description: e.target.value })}
              className="text-sm text-gray-500 bg-transparent border-none p-0 focus:ring-0 mt-1 w-full"
              placeholder="Add a description..."
            />
          </div>
        </div>
        <div>
          <button
            onClick={saveTemplate}
            disabled={saving}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Template'}
          </button>
        </div>
      </div>

      {/* Visual Builder */}
      <div className="p-6">
        <div className="max-w-3xl mx-auto">
          {currentTemplate.steps.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
              <CogIcon className="mx-auto h-12 w-12 text-gray-400 mb-3" />
              <p className="text-gray-500 font-medium text-sm">No steps defined yet</p>
            </div>
          ) : (
            <div className="space-y-6">
              {currentTemplate.steps.map((step, sIdx) => (
                <div key={sIdx} className="relative bg-white border border-gray-300 rounded-xl shadow-sm hover:shadow transition p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm border border-blue-200">
                        {step.sequence}
                      </div>
                      <input
                        type="text"
                        value={step.name}
                        onChange={(e) => updateStep(sIdx, { name: e.target.value })}
                        className="font-semibold text-gray-800 border-none bg-transparent p-0 focus:ring-0 text-lg"
                        placeholder="Step Name"
                      />
                    </div>
                    <button onClick={() => removeStep(sIdx)} className="text-gray-400 hover:text-red-500 p-1">
                      <TrashIcon className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Approver Role</label>
                      <select
                        value={step.approver_role}
                        onChange={(e) => updateStep(sIdx, { approver_role: e.target.value })}
                        className="w-full text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                      >
                        {ROLE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        onClick={() => addCondition(sIdx)}
                        className={`text-sm font-medium px-3 py-2 rounded-md transition inline-flex items-center ${step.is_conditional ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                      >
                        <FunnelIcon className="w-4 h-4 mr-1.5" />
                        {step.is_conditional ? 'Edit Conditions' : 'Add Conditions'}
                      </button>
                    </div>
                  </div>

                  {/* Conditions Editor */}
                  {step.is_conditional && step.conditions.length > 0 && (
                    <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <h4 className="text-xs font-semibold text-amber-800 uppercase tracking-wider mb-3">Execute step only if:</h4>
                      <div className="space-y-3">
                        {step.conditions.map((cond, cIdx) => (
                          <div key={cIdx} className="flex gap-2 items-center">
                            {cIdx > 0 && (
                              <select
                                value={cond.logic_group}
                                onChange={(e) => updateCondition(sIdx, cIdx, { logic_group: e.target.value })}
                                className="w-20 text-xs border-amber-300 rounded-md bg-white focus:ring-amber-500"
                              >
                                <option value="AND">AND</option>
                                <option value="OR">OR</option>
                              </select>
                            )}
                            <select
                              value={cond.field}
                              onChange={(e) => updateCondition(sIdx, cIdx, { field: e.target.value })}
                              className="flex-1 text-sm border-amber-300 rounded-md bg-white focus:ring-amber-500"
                            >
                              {FIELD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <select
                              value={cond.operator}
                              onChange={(e) => updateCondition(sIdx, cIdx, { operator: e.target.value })}
                              className="w-32 text-sm border-amber-300 rounded-md bg-white text-center focus:ring-amber-500"
                            >
                              {OPERATOR_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <input
                              type="text"
                              value={cond.value}
                              onChange={(e) => updateCondition(sIdx, cIdx, { value: e.target.value })}
                              className="flex-1 text-sm border-amber-300 rounded-md bg-white focus:ring-amber-500"
                              placeholder="Value..."
                            />
                            <button onClick={() => removeCondition(sIdx, cIdx)} className="text-amber-500 hover:text-red-500 p-1">
                              <XMarkIcon className="w-5 h-5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3">
                        <button onClick={() => addCondition(sIdx)} className="text-xs font-medium text-amber-700 hover:text-amber-900 border border-amber-300 bg-white px-2 py-1 rounded">
                          + Add Condition
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {sIdx < currentTemplate.steps.length - 1 && (
                    <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 w-0.5 h-6 bg-gray-300"></div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 text-center">
            <button
              onClick={addStep}
              className="inline-flex items-center px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:text-blue-600 hover:border-blue-400 hover:bg-blue-50 transition w-full justify-center"
            >
              <PlusIcon className="w-5 h-5 mr-2" />
              Add Approval Step
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
