import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import {
  CheckIcon,
  XMarkIcon,
  PlusIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

interface RedlineSuggestion {
  id: string;
  suggestion_type: 'insertion' | 'deletion' | 'replacement';
  original_text: string;
  suggested_text: string;
  comment: string;
  position: number;
  status: 'pending' | 'accepted' | 'rejected';
  suggested_by_name: string;
  created_at: string;
}

interface RedlineSession {
  id: string;
  contract: string;
  title: string;
  status: 'active' | 'resolved' | 'archived';
  original_html: string;
  revised_html: string;
  suggestions: RedlineSuggestion[];
  suggestion_count: number;
  pending_count: number;
  created_by_name: string;
  created_at: string;
}

interface RedlineEditorProps {
  contractId: string;
  contentHtml: string;
}

export const RedlineEditor: React.FC<RedlineEditorProps> = ({ contractId, contentHtml }) => {
  const [sessions, setSessions] = useState<RedlineSession[]>([]);
  const [activeSession, setActiveSession] = useState<RedlineSession | null>(null);
  const [loading, setLoading] = useState(true);

  // New session form
  const [showNewSession, setShowNewSession] = useState(false);
  const [sessionTitle, setSessionTitle] = useState('');

  // New suggestion form
  const [showSuggestionForm, setShowSuggestionForm] = useState(false);
  const [suggestionForm, setSuggestionForm] = useState({
    suggestion_type: 'replacement' as 'insertion' | 'deletion' | 'replacement',
    original_text: '',
    suggested_text: '',
    comment: '',
  });

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get(`/redline-sessions/?contract=${contractId}`);
      setSessions(res.data);
      // Auto-select active session if one exists
      const active = res.data.find((s: RedlineSession) => s.status === 'active');
      if (active) setActiveSession(active);
    } catch (err) {
      console.error('Failed to fetch redline sessions', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSessions(); }, [contractId]);

  const handleCreateSession = async () => {
    if (!sessionTitle.trim()) return;
    try {
      const res = await apiClient.post('/redline-sessions/', {
        contract: contractId,
        title: sessionTitle,
        original_html: contentHtml,
      });
      setShowNewSession(false);
      setSessionTitle('');
      await fetchSessions();
      setActiveSession(res.data);
    } catch (err) {
      console.error('Failed to create session', err);
    }
  };

  const handleAddSuggestion = async () => {
    if (!activeSession) return;
    try {
      await apiClient.post('/redline-suggestions/', {
        session: activeSession.id,
        ...suggestionForm,
      });
      setSuggestionForm({ suggestion_type: 'replacement', original_text: '', suggested_text: '', comment: '' });
      setShowSuggestionForm(false);
      await fetchSessions();
      // Refresh active session
      const res = await apiClient.get(`/redline-sessions/${activeSession.id}/`);
      setActiveSession(res.data);
    } catch (err) {
      console.error('Failed to add suggestion', err);
    }
  };

  const handleAcceptSuggestion = async (suggestionId: string) => {
    try {
      await apiClient.post(`/redline-suggestions/${suggestionId}/accept/`);
      if (activeSession) {
        const res = await apiClient.get(`/redline-sessions/${activeSession.id}/`);
        setActiveSession(res.data);
      }
    } catch (err) {
      console.error('Failed to accept suggestion', err);
    }
  };

  const handleRejectSuggestion = async (suggestionId: string) => {
    try {
      await apiClient.post(`/redline-suggestions/${suggestionId}/reject/`);
      if (activeSession) {
        const res = await apiClient.get(`/redline-sessions/${activeSession.id}/`);
        setActiveSession(res.data);
      }
    } catch (err) {
      console.error('Failed to reject suggestion', err);
    }
  };

  const handleAcceptAll = async () => {
    if (!activeSession) return;
    try {
      await apiClient.post(`/redline-sessions/${activeSession.id}/accept_all/`);
      await fetchSessions();
      setActiveSession(null);
    } catch (err) {
      console.error('Failed to accept all', err);
    }
  };

  const handleRejectAll = async () => {
    if (!activeSession) return;
    try {
      await apiClient.post(`/redline-sessions/${activeSession.id}/reject_all/`);
      await fetchSessions();
      setActiveSession(null);
    } catch (err) {
      console.error('Failed to reject all', err);
    }
  };

  const typeIcon = (type: string) => {
    if (type === 'insertion') return <span className="text-green-600 font-bold text-xs">+INS</span>;
    if (type === 'deletion') return <span className="text-red-600 font-bold text-xs">-DEL</span>;
    return <span className="text-amber-600 font-bold text-xs">~REP</span>;
  };

  const statusIcon = (status: string) => {
    if (status === 'accepted') return <CheckCircleIcon className="w-4 h-4 text-green-500" />;
    if (status === 'rejected') return <XCircleIcon className="w-4 h-4 text-red-500" />;
    return <ClockIcon className="w-4 h-4 text-amber-500" />;
  };

  if (loading) {
    return <div className="text-center py-8 text-sm text-gray-400">Loading redline sessions...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Session selector / creator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h4 className="text-sm font-semibold text-gray-900">Redline Sessions</h4>
          {sessions.length > 0 && !activeSession && (
            <select
              onChange={(e) => {
                const s = sessions.find(s => s.id === e.target.value);
                setActiveSession(s || null);
              }}
              className="text-sm border-gray-300 rounded-md"
              value=""
            >
              <option value="">Select session...</option>
              {sessions.map(s => (
                <option key={s.id} value={s.id}>
                  {s.title || 'Untitled'} ({s.status}) — {s.suggestion_count} suggestions
                </option>
              ))}
            </select>
          )}
          {activeSession && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                {activeSession.title || 'Untitled'}
              </span>
              <span className="text-xs text-gray-400">
                {activeSession.pending_count} pending of {activeSession.suggestion_count}
              </span>
              <button onClick={() => setActiveSession(null)} className="text-xs text-gray-400 hover:text-gray-600">
                (switch)
              </button>
            </div>
          )}
        </div>
        <button
          onClick={() => setShowNewSession(true)}
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
        >
          <PlusIcon className="w-4 h-4" /> New Session
        </button>
      </div>

      {/* New session form */}
      {showNewSession && (
        <div className="flex items-center gap-3 bg-blue-50 p-3 rounded-lg border border-blue-200">
          <input
            type="text"
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            placeholder="Session title (e.g., 'Legal Review Round 1')"
            className="flex-1 px-3 py-2 border border-blue-300 rounded-md text-sm"
            autoFocus
          />
          <button onClick={handleCreateSession}
            className="px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700">
            Create
          </button>
          <button onClick={() => setShowNewSession(false)} className="text-gray-400 hover:text-gray-600">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Active session content */}
      {activeSession && (
        <>
          {/* Inline content preview with tracked changes rendered */}
          <div className="border border-gray-200 rounded-lg bg-white">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <span className="text-xs font-medium text-gray-600">Document with tracked changes</span>
              <div className="flex gap-2">
                {activeSession.status === 'active' && activeSession.pending_count > 0 && (
                  <>
                    <button onClick={handleAcceptAll} className="text-xs px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700">
                      Accept All ({activeSession.pending_count})
                    </button>
                    <button onClick={handleRejectAll} className="text-xs px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700">
                      Reject All
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Render contract content with change markers */}
            <div className="p-4 prose prose-sm max-w-none">
              <div dangerouslySetInnerHTML={{ __html: contentHtml || '<p class="text-gray-400">No contract content</p>' }} />
            </div>
          </div>

          {/* Add suggestion button */}
          {activeSession.status === 'active' && (
            <button
              onClick={() => setShowSuggestionForm(true)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition"
            >
              <PlusIcon className="w-5 h-5" /> Add Change Suggestion
            </button>
          )}

          {/* New suggestion form */}
          {showSuggestionForm && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
              <h5 className="text-sm font-semibold text-amber-800">New Change Suggestion</h5>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Change Type</label>
                <select value={suggestionForm.suggestion_type}
                  onChange={(e) => setSuggestionForm({ ...suggestionForm, suggestion_type: e.target.value as any })}
                  className="w-full text-sm border-gray-300 rounded-md">
                  <option value="replacement">Replacement (change text)</option>
                  <option value="insertion">Insertion (add new text)</option>
                  <option value="deletion">Deletion (remove text)</option>
                </select>
              </div>
              {suggestionForm.suggestion_type !== 'insertion' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Original Text (to find in document)</label>
                  <textarea rows={2} value={suggestionForm.original_text}
                    onChange={(e) => setSuggestionForm({ ...suggestionForm, original_text: e.target.value })}
                    className="w-full text-sm border-gray-300 rounded-md" placeholder="Paste the text you want to change..." />
                </div>
              )}
              {suggestionForm.suggestion_type !== 'deletion' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    {suggestionForm.suggestion_type === 'insertion' ? 'Text to Insert' : 'Replacement Text'}
                  </label>
                  <textarea rows={2} value={suggestionForm.suggested_text}
                    onChange={(e) => setSuggestionForm({ ...suggestionForm, suggested_text: e.target.value })}
                    className="w-full text-sm border-gray-300 rounded-md" placeholder="Enter the new text..." />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Comment (optional)</label>
                <input type="text" value={suggestionForm.comment}
                  onChange={(e) => setSuggestionForm({ ...suggestionForm, comment: e.target.value })}
                  className="w-full text-sm border-gray-300 rounded-md" placeholder="Explain why this change is needed" />
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowSuggestionForm(false)} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800">Cancel</button>
                <button onClick={handleAddSuggestion} className="px-3 py-1.5 text-sm bg-amber-600 text-white rounded-md hover:bg-amber-700">
                  Add Suggestion
                </button>
              </div>
            </div>
          )}

          {/* Suggestion list */}
          <div className="space-y-2">
            {activeSession.suggestions.map((s) => (
              <div key={s.id} className={`border rounded-lg p-4 ${
                s.status === 'accepted' ? 'border-green-200 bg-green-50' :
                s.status === 'rejected' ? 'border-red-200 bg-red-50 opacity-60' :
                'border-gray-200 bg-white'
              }`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="mt-0.5">{statusIcon(s.status)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {typeIcon(s.suggestion_type)}
                        <span className="text-xs text-gray-500">by {s.suggested_by_name}</span>
                        <span className="text-xs text-gray-400">{new Date(s.created_at).toLocaleDateString()}</span>
                      </div>
                      {s.original_text && (
                        <div className="text-sm">
                          <span className="bg-red-100 text-red-800 line-through px-1 rounded">{s.original_text}</span>
                        </div>
                      )}
                      {s.suggested_text && (
                        <div className="text-sm mt-1">
                          <span className="bg-green-100 text-green-800 px-1 rounded">{s.suggested_text}</span>
                        </div>
                      )}
                      {s.comment && (
                        <p className="text-xs text-gray-500 mt-1 italic">"{s.comment}"</p>
                      )}
                    </div>
                  </div>
                  {s.status === 'pending' && (
                    <div className="flex gap-1 flex-shrink-0 ml-3">
                      <button onClick={() => handleAcceptSuggestion(s.id)}
                        className="p-1 text-green-600 hover:bg-green-100 rounded transition" title="Accept">
                        <CheckIcon className="w-5 h-5" />
                      </button>
                      <button onClick={() => handleRejectSuggestion(s.id)}
                        className="p-1 text-red-600 hover:bg-red-100 rounded transition" title="Reject">
                        <XMarkIcon className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {activeSession.suggestions.length === 0 && (
              <p className="text-center text-sm text-gray-400 py-4">No suggestions yet. Click "Add Change Suggestion" to start redlining.</p>
            )}
          </div>
        </>
      )}

      {/* No sessions state */}
      {!activeSession && sessions.length === 0 && !showNewSession && (
        <div className="text-center py-8 text-sm text-gray-400">
          No redline sessions yet. Create one to start reviewing and suggesting changes.
        </div>
      )}
    </div>
  );
};
