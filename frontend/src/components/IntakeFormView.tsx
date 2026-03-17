import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import {
  DocumentTextIcon,
  CheckCircleIcon,
  ArrowLeftIcon,
  ClipboardDocumentListIcon,
} from '@heroicons/react/24/outline';

interface FormField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'email' | 'textarea' | 'select';
  required: boolean;
  options: string;
}

interface IntakeForm {
  id: string;
  name: string;
  description: string;
  fields: FormField[];
  is_active: boolean;
}

interface IntakeSubmission {
  id: string;
  form: string;
  form_name?: string;
  data: Record<string, string>;
  status: string;
  created_at: string;
}

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  in_review: 'bg-blue-100 text-blue-800',
};

export function IntakeFormView() {
  const [forms, setForms] = useState<IntakeForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedForm, setSelectedForm] = useState<IntakeForm | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submissions, setSubmissions] = useState<IntakeSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const fetchForms = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/intake-forms/?is_active=true');
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setForms(data);
    } catch (err) {
      console.error('Failed to fetch intake forms', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubmissions = async () => {
    try {
      setLoadingSubmissions(true);
      const res = await apiClient.get('/intake-submissions/');
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setSubmissions(data);
    } catch (err) {
      console.error('Failed to fetch submissions', err);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    fetchForms();
    fetchSubmissions();
  }, []);

  const openForm = (form: IntakeForm) => {
    setSelectedForm(form);
    setSubmitted(false);
    setValidationErrors({});
    const defaults: Record<string, string> = {};
    (form.fields || []).forEach((f) => {
      defaults[f.name] = '';
    });
    setFieldValues(defaults);
  };

  const closeForm = () => {
    setSelectedForm(null);
    setFieldValues({});
    setValidationErrors({});
    setSubmitted(false);
  };

  const validate = (): boolean => {
    if (!selectedForm) return false;
    const errors: Record<string, string> = {};
    (selectedForm.fields || []).forEach((field) => {
      if (field.required && !fieldValues[field.name]?.trim()) {
        errors[field.name] = `${field.label || field.name} is required`;
      }
    });
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForm || !validate()) return;

    setSubmitting(true);
    try {
      await apiClient.post('/intake-submissions/', {
        form: selectedForm.id,
        data: fieldValues,
      });
      setSubmitted(true);
      await fetchSubmissions();
    } catch (err) {
      console.error('Failed to submit form', err);
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field: FormField) => {
    const hasError = !!validationErrors[field.name];
    const baseClass = `w-full px-4 py-2.5 border rounded-lg text-sm ${
      hasError ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
    }`;

    const commonProps = {
      value: fieldValues[field.name] || '',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setFieldValues({ ...fieldValues, [field.name]: e.target.value }),
    };

    switch (field.type) {
      case 'textarea':
        return <textarea rows={3} className={baseClass} placeholder={field.label} {...commonProps} />;
      case 'select': {
        const options = (field.options || '').split(',').map((o) => o.trim()).filter(Boolean);
        return (
          <select className={baseClass} {...commonProps}>
            <option value="">Select...</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );
      }
      case 'number':
        return <input type="number" className={baseClass} placeholder={field.label} {...commonProps} />;
      case 'date':
        return <input type="date" className={baseClass} {...commonProps} />;
      case 'email':
        return <input type="email" className={baseClass} placeholder={field.label} {...commonProps} />;
      default:
        return <input type="text" className={baseClass} placeholder={field.label} {...commonProps} />;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Form View / Form List */}
      {selectedForm ? (
        <div className="max-w-2xl mx-auto">
          <button
            onClick={closeForm}
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 mb-4 transition"
          >
            <ArrowLeftIcon className="w-4 h-4" /> Back to forms
          </button>

          {submitted ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <CheckCircleIcon className="mx-auto h-16 w-16 text-green-500 mb-4" />
              <h2 className="text-xl font-bold text-gray-900 mb-2">Submission Received</h2>
              <p className="text-gray-500 mb-6">
                Your request via "{selectedForm.name}" has been submitted successfully.
              </p>
              <button
                onClick={closeForm}
                className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition"
              >
                Back to Forms
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-8 py-6 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900">{selectedForm.name}</h2>
                {selectedForm.description && (
                  <p className="text-sm text-gray-500 mt-1">{selectedForm.description}</p>
                )}
              </div>

              <form onSubmit={handleSubmit} className="px-8 py-6 space-y-5">
                {(selectedForm.fields || []).map((field) => (
                  <div key={field.name}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {field.label || field.name}
                      {field.required && <span className="text-red-500 ml-0.5">*</span>}
                    </label>
                    {renderField(field)}
                    {validationErrors[field.name] && (
                      <p className="mt-1 text-xs text-red-600">{validationErrors[field.name]}</p>
                    )}
                  </div>
                ))}

                {(selectedForm.fields || []).length === 0 && (
                  <p className="text-sm text-gray-400 py-4 text-center">
                    This form has no fields configured.
                  </p>
                )}

                <div className="flex justify-end pt-4 border-t border-gray-200">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {submitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      ) : (
        <>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Contract Request Forms</h1>
            <p className="text-sm text-gray-500 mt-1">Select a form below to submit a new contract request.</p>
          </div>

          {forms.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-lg font-medium">No forms available</p>
              <p className="mt-1">There are no active intake forms at this time.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {forms.map((form) => (
                <div
                  key={form.id}
                  onClick={() => openForm(form)}
                  className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer"
                >
                  <div className="flex items-start gap-3 mb-3">
                    <DocumentTextIcon className="w-6 h-6 text-blue-500 flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-gray-900 truncate">{form.name}</h3>
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 line-clamp-2 mb-3">
                    {form.description || 'No description'}
                  </p>
                  <p className="text-xs text-gray-400">
                    {(form.fields || []).length} field{(form.fields || []).length !== 1 ? 's' : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* My Submissions */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <ClipboardDocumentListIcon className="w-5 h-5 text-gray-500" />
          <h2 className="text-lg font-bold text-gray-900">My Submissions</h2>
        </div>

        {loadingSubmissions ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : submissions.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
            No submissions yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Form</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Data Preview</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {submissions.map((sub) => {
                    const dataEntries = Object.entries(sub.data || {});
                    const preview = dataEntries
                      .slice(0, 3)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(', ');
                    return (
                      <tr key={sub.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {sub.form_name || sub.form}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              STATUS_BADGE[sub.status] || 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(sub.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                          {preview || '--'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
