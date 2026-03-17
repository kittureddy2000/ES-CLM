import { useState } from 'react';
import { apiClient } from '../api/client';
import { ArrowsRightLeftIcon } from '@heroicons/react/24/outline';

interface DocumentOption {
  id: string;
  filename: string;
  version: number;
  uploaded_at: string;
}

interface VersionCompareProps {
  documents: DocumentOption[];
}

interface DiffResult {
  diff_lines: string[];
  diff_html: string;
  doc_a: { id: string; filename: string; version: number };
  doc_b: { id: string; filename: string; version: number };
}

export const VersionCompare: React.FC<VersionCompareProps> = ({ documents }) => {
  const [docAId, setDocAId] = useState('');
  const [docBId, setDocBId] = useState('');
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCompare = async () => {
    if (!docAId || !docBId || docAId === docBId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(`/documents/${docAId}/compare/?other=${docBId}`);
      setDiffResult(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Comparison failed');
    } finally {
      setLoading(false);
    }
  };

  if (documents.length < 2) {
    return (
      <div className="text-center py-8 text-sm text-gray-400">
        Need at least 2 document versions to compare.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Selectors */}
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Document A</label>
          <select value={docAId} onChange={(e) => setDocAId(e.target.value)}
            className="w-full text-sm border-gray-300 rounded-md">
            <option value="">Select version...</option>
            {documents.map(d => (
              <option key={d.id} value={d.id}>{d.filename} (v{d.version})</option>
            ))}
          </select>
        </div>
        <ArrowsRightLeftIcon className="w-5 h-5 text-gray-400 mt-5 flex-shrink-0" />
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Document B</label>
          <select value={docBId} onChange={(e) => setDocBId(e.target.value)}
            className="w-full text-sm border-gray-300 rounded-md">
            <option value="">Select version...</option>
            {documents.map(d => (
              <option key={d.id} value={d.id}>{d.filename} (v{d.version})</option>
            ))}
          </select>
        </div>
        <div className="mt-5">
          <button onClick={handleCompare}
            disabled={!docAId || !docBId || docAId === docBId || loading}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 transition">
            {loading ? 'Comparing...' : 'Compare'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">{error}</div>
      )}

      {/* Diff Output */}
      {diffResult && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-900">
              {diffResult.doc_a.filename} v{diffResult.doc_a.version} vs {diffResult.doc_b.filename} v{diffResult.doc_b.version}
            </h4>
            <span className="text-xs text-gray-500">
              {diffResult.diff_lines.filter(l => l.startsWith('+')).length - 1} additions,{' '}
              {diffResult.diff_lines.filter(l => l.startsWith('-')).length - 1} deletions
            </span>
          </div>

          {diffResult.diff_lines.length <= 4 ? (
            <div className="text-center py-8 text-sm text-gray-500 bg-green-50 rounded-lg border border-green-200">
              No differences found between the two versions.
            </div>
          ) : (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <pre className="text-xs leading-relaxed">
                  {diffResult.diff_lines.map((line, i) => {
                    let bg = '';
                    let textColor = 'text-gray-700';
                    if (line.startsWith('+++') || line.startsWith('---')) {
                      bg = 'bg-gray-100';
                      textColor = 'text-gray-600 font-semibold';
                    } else if (line.startsWith('+')) {
                      bg = 'bg-green-50';
                      textColor = 'text-green-800';
                    } else if (line.startsWith('-')) {
                      bg = 'bg-red-50';
                      textColor = 'text-red-800';
                    } else if (line.startsWith('@@')) {
                      bg = 'bg-blue-50';
                      textColor = 'text-blue-700';
                    }
                    return (
                      <div key={i} className={`px-4 py-0.5 ${bg} ${textColor} border-b border-gray-50`}>
                        {line || '\u00A0'}
                      </div>
                    );
                  })}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
