import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { SignatureRequest, SignatureEntry, User } from '../types';
import {
  PencilIcon,
  XMarkIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';

interface SignaturePanelProps {
  contractId: string;
  currentUserId: string;
}

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  pending: { bg: 'bg-amber-100', text: 'text-amber-800' },
  completed: { bg: 'bg-green-100', text: 'text-green-800' },
  declined: { bg: 'bg-red-100', text: 'text-red-800' },
  expired: { bg: 'bg-gray-100', text: 'text-gray-800' },
  signed: { bg: 'bg-green-100', text: 'text-green-800' },
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <ClockIcon className="w-4 h-4 text-amber-500" />,
  completed: <CheckCircleIcon className="w-4 h-4 text-green-500" />,
  signed: <CheckCircleIcon className="w-4 h-4 text-green-500" />,
  declined: <XCircleIcon className="w-4 h-4 text-red-500" />,
  expired: <ClockIcon className="w-4 h-4 text-gray-400" />,
};

export function SignaturePanel({ contractId, currentUserId }: SignaturePanelProps) {
  const [requests, setRequests] = useState<SignatureRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showSignModal, setShowSignModal] = useState(false);
  const [signingEntryId, setSigningEntryId] = useState<string | null>(null);
  const [signedName, setSignedName] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [message, setMessage] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get(`/signature-requests/?contract=${contractId}`);
      setRequests(res.data);
    } catch (err) {
      console.error('Failed to fetch signature requests', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [contractId]);

  const openRequestModal = async () => {
    setShowRequestModal(true);
    setMessage('');
    setSelectedUserIds([]);
    try {
      const res = await apiClient.get('/users/');
      setUsers(Array.isArray(res.data) ? res.data : res.data.results || []);
    } catch (err) {
      console.error('Failed to fetch users', err);
    }
  };

  const handleRequestSignatures = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUserIds.length === 0) return;
    setSaving(true);
    try {
      await apiClient.post('/signature-requests/', {
        contract: contractId,
        message,
        signers: selectedUserIds,
      });
      setShowRequestModal(false);
      await fetchRequests();
    } catch (err: any) {
      console.error('Failed to create signature request', err);
      alert('Failed to request signatures: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSaving(false);
    }
  };

  const openSignModal = (entryId: string) => {
    setSigningEntryId(entryId);
    setSignedName('');
    setConsentChecked(false);
    setShowSignModal(true);
  };

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signingEntryId || !signedName.trim() || !consentChecked) return;
    setSaving(true);
    try {
      await apiClient.post(`/signatures/${signingEntryId}/sign/`, {
        signed_name: signedName.trim(),
      });
      setShowSignModal(false);
      await fetchRequests();
    } catch (err: any) {
      console.error('Failed to sign', err);
      alert('Failed to sign: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleDecline = async (entryId: string) => {
    if (!confirm('Are you sure you want to decline this signature request?')) return;
    try {
      await apiClient.post(`/signatures/${entryId}/decline/`);
      await fetchRequests();
    } catch (err: any) {
      console.error('Failed to decline', err);
    }
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Signatures</h3>
          <button
            onClick={openRequestModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition"
          >
            <PlusIcon className="w-4 h-4" />
            Request Signatures
          </button>
        </div>

        {requests.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <PencilIcon className="mx-auto h-10 w-10 mb-2" />
            <p className="text-sm">No signature requests yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((req) => {
              const statusStyle = STATUS_STYLES[req.status] || STATUS_STYLES.pending;
              return (
                <div key={req.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {STATUS_ICONS[req.status]}
                      <span className="text-sm font-medium text-gray-900">
                        Requested by {req.requested_by_name}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusStyle.bg} ${statusStyle.text}`}>
                      {req.status}
                    </span>
                  </div>
                  {req.message && (
                    <p className="text-sm text-gray-500 mb-3 italic">"{req.message}"</p>
                  )}
                  <div className="space-y-2">
                    {req.signatures.map((sig: SignatureEntry) => {
                      const sigStyle = STATUS_STYLES[sig.status] || STATUS_STYLES.pending;
                      const isCurrentUser = sig.signer === currentUserId;
                      const isPending = sig.status === 'pending';
                      return (
                        <div key={sig.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-2">
                            {STATUS_ICONS[sig.status]}
                            <div>
                              <p className="text-sm font-medium text-gray-900">{sig.signer_name}</p>
                              <p className="text-xs text-gray-400">{sig.signer_email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${sigStyle.bg} ${sigStyle.text}`}>
                              {sig.status}
                            </span>
                            {sig.signed_at && (
                              <span className="text-xs text-gray-400">
                                {new Date(sig.signed_at).toLocaleDateString()}
                              </span>
                            )}
                            {isCurrentUser && isPending && (
                              <div className="flex gap-1 ml-2">
                                <button
                                  onClick={() => openSignModal(sig.id)}
                                  className="px-2 py-1 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 transition"
                                >
                                  Sign
                                </button>
                                <button
                                  onClick={() => handleDecline(sig.id)}
                                  className="px-2 py-1 bg-red-600 text-white rounded text-xs font-medium hover:bg-red-700 transition"
                                >
                                  Decline
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Request Signatures Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowRequestModal(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">Request Signatures</h2>
                <button onClick={() => setShowRequestModal(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleRequestSignatures} className="px-6 py-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Add a message for the signers..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Signers *</label>
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                    {users.length === 0 ? (
                      <p className="p-4 text-sm text-gray-400 text-center">No users found</p>
                    ) : (
                      users.map((user) => (
                        <label
                          key={user.id}
                          className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition ${
                            selectedUserIds.includes(user.id) ? 'bg-blue-50' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedUserIds.includes(user.id)}
                            onChange={() => toggleUserSelection(user.id)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{user.username}</p>
                            <p className="text-xs text-gray-400">{user.email}</p>
                          </div>
                        </label>
                      ))
                    )}
                  </div>
                  {selectedUserIds.length > 0 && (
                    <p className="text-xs text-gray-500 mt-1">{selectedUserIds.length} signer(s) selected</p>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => setShowRequestModal(false)}
                    className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || selectedUserIds.length === 0}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {saving ? 'Sending...' : 'Send Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Sign Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowSignModal(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md z-10 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">Sign Document</h2>
                <button onClick={() => setShowSignModal(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSign} className="px-6 py-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type your full name *</label>
                  <input
                    type="text"
                    required
                    value={signedName}
                    onChange={(e) => setSignedName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    placeholder="Your full legal name"
                  />
                  {signedName && (
                    <div className="mt-3 p-4 bg-gray-50 rounded-lg border border-gray-200 text-center">
                      <p className="text-2xl font-serif italic text-gray-800">{signedName}</p>
                      <p className="text-xs text-gray-400 mt-1">Signature preview</p>
                    </div>
                  )}
                </div>

                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="consent"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="consent" className="text-sm text-gray-600">
                    I agree to sign this document electronically
                  </label>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => setShowSignModal(false)}
                    className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !signedName.trim() || !consentChecked}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {saving ? 'Signing...' : 'Sign Document'}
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
