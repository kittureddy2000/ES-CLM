import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import {
  ShareIcon,
  ClipboardDocumentIcon,
  TrashIcon,
  LinkIcon,
} from '@heroicons/react/24/outline';

interface Share {
  id: string;
  email: string;
  name: string;
  permission: 'view' | 'comment' | 'negotiate';
  is_active: boolean;
  is_expired: boolean;
  token: string;
  share_url: string;
  access_count: number;
  last_accessed_at: string | null;
  created_at: string;
}

interface SharePanelProps {
  contractId: string;
}

export const SharePanel: React.FC<SharePanelProps> = ({ contractId }) => {
  const [shares, setShares] = useState<Share[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', organization_name: '', permission: 'view' });
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const fetchShares = async () => {
    try {
      const res = await apiClient.get(`/contract-shares/?contract=${contractId}`);
      setShares(res.data);
    } catch (err) {
      console.error('Failed to fetch shares', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchShares(); }, [contractId]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      await apiClient.post('/contract-shares/', {
        contract: contractId,
        email: form.email,
        name: form.name,
        organization_name: form.organization_name,
        permission: form.permission,
      });
      setForm({ email: '', name: '', organization_name: '', permission: 'view' });
      setShowForm(false);
      fetchShares();
    } catch (err) {
      console.error('Failed to create share', err);
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!confirm('Revoke this share link?')) return;
    try {
      await apiClient.post(`/contract-shares/${id}/revoke/`);
      fetchShares();
    } catch (err) {
      console.error('Failed to revoke', err);
    }
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/shared/${token}`;
    navigator.clipboard.writeText(url);
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  };

  const permissionBadge = (p: string) => {
    const colors: Record<string, string> = {
      view: 'bg-gray-100 text-gray-700',
      comment: 'bg-blue-100 text-blue-700',
      negotiate: 'bg-purple-100 text-purple-700',
    };
    return colors[p] || 'bg-gray-100 text-gray-700';
  };

  if (loading) return <div className="text-center py-4 text-sm text-gray-400">Loading shares...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-gray-900">Shared Links</h4>
        <button onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800">
          <ShareIcon className="w-4 h-4" /> Share Contract
        </button>
      </div>

      {showForm && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Email *</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="recipient@company.com" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Name</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="Recipient name" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Organization</label>
              <input type="text" value={form.organization_name} onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" placeholder="Company name" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Permission</label>
              <select value={form.permission} onChange={(e) => setForm({ ...form, permission: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm">
                <option value="view">View Only</option>
                <option value="comment">View & Comment</option>
                <option value="negotiate">View, Comment & Suggest Changes</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800">Cancel</button>
            <button onClick={handleCreate} disabled={creating || !form.email}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50">
              {creating ? 'Sharing...' : 'Create Share Link'}
            </button>
          </div>
        </div>
      )}

      {shares.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">No share links created yet.</p>
      ) : (
        <div className="space-y-2">
          {shares.map((share) => (
            <div key={share.id} className={`border rounded-lg p-3 ${share.is_active && !share.is_expired ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50 opacity-60'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <LinkIcon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{share.name || share.email}</p>
                    <p className="text-xs text-gray-500">{share.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${permissionBadge(share.permission)}`}>
                    {share.permission}
                  </span>
                  {share.access_count > 0 && (
                    <span className="text-xs text-gray-400">{share.access_count} views</span>
                  )}
                  {share.is_active && !share.is_expired && (
                    <>
                      <button onClick={() => copyLink(share.token)}
                        className="p-1 text-gray-400 hover:text-blue-600 transition" title="Copy link">
                        <ClipboardDocumentIcon className="w-4 h-4" />
                      </button>
                      {copied === share.token && <span className="text-xs text-green-600">Copied!</span>}
                      <button onClick={() => handleRevoke(share.id)}
                        className="p-1 text-gray-400 hover:text-red-600 transition" title="Revoke">
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {(!share.is_active || share.is_expired) && (
                    <span className="text-xs text-red-500">{share.is_expired ? 'Expired' : 'Revoked'}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
