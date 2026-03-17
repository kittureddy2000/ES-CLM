import { useState, useEffect, useCallback } from 'react';
import { MagnifyingGlassIcon, XMarkIcon, DocumentTextIcon, DocumentIcon } from '@heroicons/react/24/outline';
import { apiClient } from '../api/client';

interface SearchResult {
  id: string;
  title: string;
  status: string;
  summary?: string;
  match_type?: 'contract' | 'document';
  match_document?: string;
  snippet?: string;
}

interface SearchBarProps {
  onSelectContract: (id: string) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({ onSelectContract }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const debounce = (fn: Function, ms: number) => {
    let timer: ReturnType<typeof setTimeout>;
    return (...args: any[]) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  };

  const search = useCallback(
    debounce(async (q: string) => {
      if (q.length < 2) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        // Try semantic search first
        const res = await apiClient.get(`/contracts/semantic_search/?q=${encodeURIComponent(q)}`);
        if (res.data.length > 0) {
          setResults(res.data.map((r: any) => ({ ...r, match_type: 'contract' })));
        } else {
          throw new Error('No semantic results');
        }
      } catch {
        // Fallback to full-text search across contracts AND documents
        try {
          const res = await apiClient.get(`/contracts/fulltext_search/?q=${encodeURIComponent(q)}`);
          setResults(res.data);
        } catch {
          // Final fallback to basic search
          try {
            const res = await apiClient.get(`/contracts/?search=${encodeURIComponent(q)}`);
            setResults(res.data.map((r: any) => ({ ...r, match_type: 'contract' })));
          } catch {
            setResults([]);
          }
        }
      } finally {
        setLoading(false);
      }
    }, 400),
    []
  );

  useEffect(() => {
    search(query);
  }, [query, search]);

  return (
    <div className="relative">
      <div className="flex items-center bg-gray-100 rounded-lg px-3 py-2 w-72 focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white transition-all">
        <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 mr-2 flex-shrink-0" />
        <input
          type="text"
          placeholder="Search contracts & documents..."
          className="bg-transparent border-none outline-none text-sm w-full text-gray-700 placeholder-gray-400"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => setShowResults(true)}
          onBlur={() => setTimeout(() => setShowResults(false), 200)}
        />
        {query && (
          <button onClick={() => { setQuery(''); setResults([]); }}>
            <XMarkIcon className="w-4 h-4 text-gray-400 hover:text-gray-600" />
          </button>
        )}
      </div>

      {showResults && (query.length >= 2) && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-y-auto">
          {loading && (
            <div className="p-4 text-center text-sm text-gray-500">Searching...</div>
          )}
          {!loading && results.length === 0 && (
            <div className="p-4 text-center text-sm text-gray-500">No results found</div>
          )}
          {!loading && results.map((r) => (
            <button
              key={r.id}
              className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors border-b border-gray-100 last:border-0"
              onClick={() => {
                onSelectContract(r.id);
                setQuery('');
                setShowResults(false);
              }}
            >
              <div className="flex items-start gap-2">
                {r.match_type === 'document' ? (
                  <DocumentIcon className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                ) : (
                  <DocumentTextIcon className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900">{r.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 capitalize">{r.status}</span>
                    {r.match_type === 'document' && r.match_document && (
                      <span className="text-xs text-amber-600">in {r.match_document}</span>
                    )}
                  </div>
                  {r.snippet && (
                    <p className="text-xs text-gray-400 mt-1 line-clamp-2">{r.snippet}</p>
                  )}
                  {!r.snippet && r.summary && (
                    <p className="text-xs text-gray-400 mt-1 truncate">{r.summary.slice(0, 100)}...</p>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
