import React, { useState, useEffect, useRef } from 'react';
import { apiClient } from '../api/client';
import {
  CloudArrowUpIcon,
  DocumentIcon,
  XMarkIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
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

interface Workspace {
  id: string;
  name: string;
}

interface ImportResult {
  created: number;
  errors: number;
  contracts: Array<{ id: string; title: string; filename: string }>;
  error_details: Array<{ filename: string; error: string }>;
}

export function BulkImport() {
  const [files, setFiles] = useState<File[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('other');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchWorkspaces = async () => {
      try {
        const res = await apiClient.get('/workspaces/');
        setWorkspaces(res.data);
        if (res.data.length > 0) setSelectedWorkspace(res.data[0].id);
      } catch (err) {
        console.error('Failed to fetch workspaces', err);
      }
    };
    fetchWorkspaces();
  }, []);

  const acceptedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  const isAcceptedFile = (file: File) => {
    return (
      acceptedTypes.includes(file.type) ||
      file.name.endsWith('.pdf') ||
      file.name.endsWith('.docx')
    );
  };

  const handleFiles = (incoming: FileList | File[]) => {
    const valid = Array.from(incoming).filter(isAcceptedFile);
    setFiles((prev) => [...prev, ...valid]);
    setResult(null);
    setError(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (files.length === 0 || !selectedWorkspace) return;
    setUploading(true);
    setProgress(0);
    setResult(null);
    setError(null);

    try {
      const formData = new FormData();
      files.forEach((file) => formData.append('files', file));
      formData.append('workspace', selectedWorkspace);
      formData.append('category', selectedCategory);

      const res = await apiClient.post('/bulk-import/upload/', formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(pct);
          }
        },
      });

      setResult(res.data);
      setFiles([]);
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object' && detail.error) {
        setError(detail.error);
      } else {
        setError(err.message || 'Upload failed');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900">Bulk Import</h1>

      {/* Configuration */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Workspace *</label>
            <select
              value={selectedWorkspace}
              onChange={(e) => setSelectedWorkspace(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="">Select workspace...</option>
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Drop Zone */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition ${
            dragOver
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400 bg-gray-50'
          }`}
        >
          <CloudArrowUpIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-base font-medium text-gray-700">
            Drag and drop files here, or click to browse
          </p>
          <p className="text-sm text-gray-500 mt-1">Accepts PDF and DOCX files</p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx"
            className="hidden"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />
        </div>

        {/* File List */}
        {files.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-sm font-medium text-gray-700">{files.length} file(s) selected</p>
            {files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2 border border-gray-200"
              >
                <div className="flex items-center gap-3">
                  <DocumentIcon className="w-5 h-5 text-gray-400" />
                  <span className="text-sm text-gray-700">{file.name}</span>
                  <span className="text-xs text-gray-400">
                    ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <button
                  onClick={() => removeFile(index)}
                  className="text-gray-400 hover:text-red-500 transition"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Progress */}
        {uploading && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-1">
              <span>Uploading...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Upload Button */}
        <div className="mt-6">
          <button
            onClick={handleUpload}
            disabled={uploading || files.length === 0 || !selectedWorkspace}
            className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm font-medium"
          >
            <CloudArrowUpIcon className="w-5 h-5" />
            {uploading ? 'Importing...' : `Import All (${files.length} file${files.length !== 1 ? 's' : ''})`}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <ExclamationTriangleIcon className="w-6 h-6 text-red-600" />
            <h3 className="text-base font-semibold text-red-800">Import Failed</h3>
          </div>
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-gray-900">Import Results</h2>

          <div className="flex gap-4">
            <div className="flex items-center gap-2 bg-green-50 rounded-lg px-4 py-3 border border-green-200">
              <CheckCircleIcon className="w-5 h-5 text-green-600" />
              <span className="text-sm font-medium text-green-800">
                {result.created} contract(s) created
              </span>
            </div>
            {result.errors > 0 && (
              <div className="flex items-center gap-2 bg-red-50 rounded-lg px-4 py-3 border border-red-200">
                <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
                <span className="text-sm font-medium text-red-800">
                  {result.errors} error(s)
                </span>
              </div>
            )}
          </div>

          {/* Created Contracts */}
          {result.contracts.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Created Contracts</h3>
              <div className="space-y-1">
                {result.contracts.map((contract) => (
                  <div
                    key={contract.id}
                    className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 rounded-lg px-4 py-2"
                  >
                    <CheckCircleIcon className="w-4 h-4 text-green-500" />
                    <span className="text-blue-600">{contract.title}</span>
                    <span className="text-gray-400 text-xs">({contract.filename})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Errors */}
          {result.error_details.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Errors</h3>
              <div className="space-y-1">
                {result.error_details.map((err, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-sm text-red-700 bg-red-50 rounded-lg px-4 py-2"
                  >
                    <ExclamationTriangleIcon className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                    <span>
                      <span className="font-medium">{err.filename}:</span> {err.error}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
