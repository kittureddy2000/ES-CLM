import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { User, Organization } from '../types';
import {
  MagnifyingGlassIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
  UsersIcon,
  BuildingOfficeIcon,
  ShieldCheckIcon,
  PencilIcon,
  EyeIcon,
  ClipboardDocumentIcon,
} from '@heroicons/react/24/outline';

interface AdminPanelProps {
  currentUser: User | null;
}

interface OrgForm {
  name: string;
  domain: string;
  workspace: string;
}

interface InviteForm {
  email: string;
  first_name: string;
  last_name: string;
  role: 'admin' | 'creator' | 'viewer';
}

const emptyOrgForm: OrgForm = { name: '', domain: '', workspace: '' };
const emptyInviteForm: InviteForm = { email: '', first_name: '', last_name: '', role: 'viewer' };

const ROLE_INFO = [
  {
    value: 'admin',
    label: 'Admin',
    color: 'bg-red-100 text-red-800 border-red-200',
    icon: <ShieldCheckIcon className="w-5 h-5 text-red-600" />,
    description: 'Full access to all features. Can manage users, configure workflows, templates, and system settings.',
  },
  {
    value: 'creator',
    label: 'Creator',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: <PencilIcon className="w-5 h-5 text-blue-600" />,
    description: 'Can create, edit, and manage contracts, documents, obligations, and submit requests. Cannot manage users or system settings.',
  },
  {
    value: 'viewer',
    label: 'Viewer',
    color: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <EyeIcon className="w-5 h-5 text-slate-600" />,
    description: 'Read-only access. Can view contracts, documents, and dashboards but cannot create or modify anything.',
  },
];

const ROLE_BADGE: Record<string, string> = {
  admin: 'bg-red-100 text-red-800',
  creator: 'bg-blue-100 text-blue-800',
  viewer: 'bg-slate-100 text-slate-700',
};

export function AdminPanel({ currentUser }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'organizations' | 'roles'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');

  // Invite modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState<InviteForm>({ ...emptyInviteForm });
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<{ email: string; temp_password: string } | null>(null);

  // Org modal
  const [showOrgModal, setShowOrgModal] = useState(false);
  const [editingOrgId, setEditingOrgId] = useState<string | null>(null);
  const [orgForm, setOrgForm] = useState<OrgForm>({ ...emptyOrgForm });
  const [workspaces, setWorkspaces] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      const res = await apiClient.get('/users/');
      setUsers(Array.isArray(res.data) ? res.data : res.data.results || []);
    } catch (err) {
      console.error('Failed to fetch users', err);
    }
  };

  const fetchOrganizations = async () => {
    try {
      const res = await apiClient.get('/organizations/');
      setOrganizations(Array.isArray(res.data) ? res.data : res.data.results || []);
    } catch (err) {
      console.error('Failed to fetch organizations', err);
    }
  };

  const fetchWorkspaces = async () => {
    try {
      const res = await apiClient.get('/workspaces/');
      setWorkspaces(res.data.map((w: any) => ({ id: w.id, name: w.name })));
    } catch (err) {
      console.error('Failed to fetch workspaces', err);
    }
  };

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      await Promise.all([fetchUsers(), fetchOrganizations(), fetchWorkspaces()]);
      setLoading(false);
    };
    fetchAll();
  }, []);

  // ─── User actions ────────────────────────────────────────

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      await apiClient.post(`/users/${userId}/change_role/`, { role: newRole });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole as User['role'] } : u))
      );
    } catch (err) {
      console.error('Failed to update role', err);
    }
  };

  const handleToggleActive = async (user: User) => {
    try {
      const endpoint = user.is_active ? 'deactivate' : 'activate';
      await apiClient.post(`/users/${user.id}/${endpoint}/`);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, is_active: !u.is_active } : u))
      );
    } catch (err) {
      console.error('Failed to toggle user status', err);
    }
  };

  // ─── Invite user ─────────────────────────────────────────

  const openInviteModal = () => {
    setInviteForm({ ...emptyInviteForm });
    setInviteError(null);
    setInviteSuccess(null);
    setShowInviteModal(true);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setInviteError(null);
    try {
      const res = await apiClient.post('/users/invite/', inviteForm);
      setInviteSuccess({ email: res.data.email, temp_password: res.data.temp_password });
      await fetchUsers();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail?.error) {
        setInviteError(detail.error);
      } else if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setInviteError(messages.join('; '));
      } else {
        setInviteError(err.message || 'Failed to invite user');
      }
    } finally {
      setInviting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // ─── Organization actions ────────────────────────────────

  const openCreateOrg = () => {
    setEditingOrgId(null);
    setOrgForm({ ...emptyOrgForm });
    setError(null);
    setShowOrgModal(true);
  };

  const openEditOrg = (org: Organization) => {
    setEditingOrgId(org.id);
    setOrgForm({ name: org.name, domain: org.domain || '', workspace: org.workspace });
    setError(null);
    setShowOrgModal(true);
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: any = { name: orgForm.name, domain: orgForm.domain || null };
      if (orgForm.workspace) payload.workspace = orgForm.workspace;
      if (editingOrgId) {
        await apiClient.put(`/organizations/${editingOrgId}/`, payload);
      } else {
        await apiClient.post('/organizations/', payload);
      }
      setShowOrgModal(false);
      await fetchOrganizations();
    } catch (err: any) {
      const detail = err.response?.data;
      if (detail && typeof detail === 'object') {
        const messages = Object.entries(detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        setError(messages.join('; '));
      } else {
        setError(err.message || 'Failed to save organization');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrg = async (orgId: string) => {
    if (!confirm('Delete this organization?')) return;
    try {
      await apiClient.delete(`/organizations/${orgId}/`);
      await fetchOrganizations();
    } catch (err) {
      console.error('Failed to delete organization', err);
    }
  };

  const filteredUsers = users.filter(
    (u) => !userSearch || u.username.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase()) || (u.first_name || '').toLowerCase().includes(userSearch.toLowerCase())
  );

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
        {/* Tabs */}
        <div className="border-b border-slate-200">
          <nav className="flex space-x-8">
            {[
              { id: 'users' as const, label: 'Users', icon: <UsersIcon className="w-5 h-5" />, count: users.length },
              { id: 'organizations' as const, label: 'Organizations', icon: <BuildingOfficeIcon className="w-5 h-5" />, count: organizations.length },
              { id: 'roles' as const, label: 'Roles & Permissions', icon: <ShieldCheckIcon className="w-5 h-5" /> },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 px-1 border-b-2 text-sm font-medium transition inline-flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
              >
                {tab.icon}
                {tab.label}
                {'count' in tab && <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">{tab.count}</span>}
              </button>
            ))}
          </nav>
        </div>

        {/* ── Users Tab ── */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input type="text" placeholder="Search by name, email..." value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <button onClick={openInviteModal}
                className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition text-sm font-medium shadow-sm">
                <PlusIcon className="w-5 h-5" />
                Invite User
              </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Joined</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-400">No users found.</td></tr>
                  ) : (
                    filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-500 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                              {(user.first_name || user.username || '?')[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-900">{user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username}</p>
                              <p className="text-xs text-slate-400">@{user.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{user.email}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <select value={user.role}
                            onChange={(e) => handleRoleChange(user.id, e.target.value)}
                            disabled={user.id === currentUser?.id}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-full border cursor-pointer ${ROLE_BADGE[user.role] || 'bg-slate-100 text-slate-700'} disabled:opacity-50 disabled:cursor-not-allowed`}>
                            <option value="admin">Admin</option>
                            <option value="creator">Creator</option>
                            <option value="viewer">Viewer</option>
                          </select>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${user.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            {user.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                          {new Date(user.date_joined).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <button onClick={() => handleToggleActive(user)}
                            disabled={user.id === currentUser?.id}
                            className={`text-xs font-medium px-3 py-1.5 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed ${
                              user.is_active ? 'text-red-700 bg-red-50 hover:bg-red-100' : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                            }`}>
                            {user.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Roles & Permissions Tab ── */}
        {activeTab === 'roles' && (
          <div className="space-y-6">
            <p className="text-sm text-slate-600">ES-CLM uses three role levels. Each user is assigned exactly one role within their workspace.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {ROLE_INFO.map(role => (
                <div key={role.value} className={`rounded-xl border-2 p-6 ${role.color}`}>
                  <div className="flex items-center gap-3 mb-4">
                    {role.icon}
                    <h3 className="text-lg font-bold">{role.label}</h3>
                  </div>
                  <p className="text-sm leading-relaxed opacity-90">{role.description}</p>
                  <div className="mt-4 pt-4 border-t border-current/10">
                    <p className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-2">Can access:</p>
                    <ul className="text-xs space-y-1 opacity-80">
                      {role.value === 'admin' && (
                        <>
                          <li>All Creator & Viewer permissions</li>
                          <li>User & workspace management</li>
                          <li>Workflow & template configuration</li>
                          <li>Intake form builder</li>
                          <li>Reports & analytics</li>
                          <li>Webhooks & integrations</li>
                          <li>Bulk import & batch generation</li>
                        </>
                      )}
                      {role.value === 'creator' && (
                        <>
                          <li>All Viewer permissions</li>
                          <li>Create & edit contracts</li>
                          <li>Upload documents</li>
                          <li>Approve/reject workflow steps</li>
                          <li>Sign documents</li>
                          <li>Manage obligations</li>
                          <li>Add comments & redline suggestions</li>
                          <li>Share contracts externally</li>
                          <li>Submit intake requests</li>
                        </>
                      )}
                      {role.value === 'viewer' && (
                        <>
                          <li>View contracts & documents</li>
                          <li>View dashboard & analytics</li>
                          <li>Search contracts</li>
                          <li>View obligations & renewals</li>
                          <li>View audit trails</li>
                        </>
                      )}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Organizations Tab ── */}
        {activeTab === 'organizations' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button onClick={openCreateOrg}
                className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition text-sm font-medium shadow-sm">
                <PlusIcon className="w-5 h-5" /> Add Organization
              </button>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Domain</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Contracts</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Created</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {organizations.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-400">No organizations. Add your counterparties here.</td></tr>
                  ) : (
                    organizations.map((org) => (
                      <tr key={org.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 text-sm font-medium text-slate-900">{org.name}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{org.domain || '—'}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{org.contract_count}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{new Date(org.created_at).toLocaleDateString()}</td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => openEditOrg(org)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition">
                              <PencilSquareIcon className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteOrg(org.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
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
        )}
      </div>

      {/* ── Invite User Modal ── */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowInviteModal(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">Invite New User</h2>
                <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              {inviteSuccess ? (
                <div className="px-6 py-6 space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <p className="text-sm font-medium text-emerald-800">User invited successfully!</p>
                    <p className="text-sm text-emerald-700 mt-1">Share these credentials with the new user:</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-slate-500">Email</label>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="flex-1 bg-slate-100 px-3 py-2 rounded-lg text-sm font-mono">{inviteSuccess.email}</code>
                        <button onClick={() => copyToClipboard(inviteSuccess.email)} className="p-2 text-slate-400 hover:text-blue-600 transition">
                          <ClipboardDocumentIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500">Temporary Password</label>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="flex-1 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg text-sm font-mono text-amber-800">{inviteSuccess.temp_password}</code>
                        <button onClick={() => copyToClipboard(inviteSuccess.temp_password)} className="p-2 text-slate-400 hover:text-blue-600 transition">
                          <ClipboardDocumentIcon className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">The user should change this password after first login.</p>
                    </div>
                  </div>
                  <div className="flex justify-end pt-4 border-t border-slate-200">
                    <button onClick={() => { setShowInviteModal(false); setInviteSuccess(null); }}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition">
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {inviteError && (
                    <div className="mx-6 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{inviteError}</div>
                  )}
                  <form onSubmit={handleInvite} className="px-6 py-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Email Address *</label>
                      <input type="email" required value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                        className="w-full px-4 py-2.5 border border-slate-300 rounded-lg text-sm" placeholder="user@company.com" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">First Name</label>
                        <input type="text" value={inviteForm.first_name}
                          onChange={(e) => setInviteForm({ ...inviteForm, first_name: e.target.value })}
                          className="w-full px-4 py-2.5 border border-slate-300 rounded-lg text-sm" placeholder="John" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Last Name</label>
                        <input type="text" value={inviteForm.last_name}
                          onChange={(e) => setInviteForm({ ...inviteForm, last_name: e.target.value })}
                          className="w-full px-4 py-2.5 border border-slate-300 rounded-lg text-sm" placeholder="Doe" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Role *</label>
                      <div className="space-y-2">
                        {ROLE_INFO.map(role => (
                          <label key={role.value}
                            className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition ${
                              inviteForm.role === role.value ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'
                            }`}>
                            <input type="radio" name="role" value={role.value}
                              checked={inviteForm.role === role.value}
                              onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as InviteForm['role'] })}
                              className="mt-0.5" />
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{role.label}</p>
                              <p className="text-xs text-slate-500 mt-0.5">{role.description}</p>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                      <button type="button" onClick={() => setShowInviteModal(false)}
                        className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition">
                        Cancel
                      </button>
                      <button type="submit" disabled={inviting || !inviteForm.email}
                        className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition">
                        {inviting ? 'Inviting...' : 'Send Invite'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Organization Modal ── */}
      {showOrgModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowOrgModal(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">{editingOrgId ? 'Edit Organization' : 'Add Organization'}</h2>
                <button onClick={() => setShowOrgModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition">
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>
              {error && (
                <div className="mx-6 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
              )}
              <form onSubmit={handleSaveOrg} className="px-6 py-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
                  <input type="text" required value={orgForm.name}
                    onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg text-sm" placeholder="Organization name" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Domain</label>
                  <input type="text" value={orgForm.domain}
                    onChange={(e) => setOrgForm({ ...orgForm, domain: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg text-sm" placeholder="example.com" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Workspace</label>
                  <select value={orgForm.workspace}
                    onChange={(e) => setOrgForm({ ...orgForm, workspace: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg text-sm">
                    <option value="">Select workspace...</option>
                    {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                  <button type="button" onClick={() => setShowOrgModal(false)}
                    className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition">Cancel</button>
                  <button type="submit" disabled={saving || !orgForm.name.trim()}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition">
                    {saving ? 'Saving...' : editingOrgId ? 'Update' : 'Add Organization'}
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
