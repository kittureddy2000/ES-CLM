import { useState, useEffect } from 'react';
import { apiClient, initCsrf } from './api/client';
import { User } from './types';
import { ContractList } from './components/ContractList';
import { ContractEditor } from './components/ContractEditor';
import { Dashboard } from './components/Dashboard';
import { ObligationTracker } from './components/ObligationTracker';
import { ContractDetail } from './components/ContractDetail';
import { SearchBar } from './components/SearchBar';
import { WorkflowDesigner } from './components/WorkflowDesigner';
import { TemplateManager } from './components/TemplateManager';
import { ClauseLibrary } from './components/ClauseLibrary';
import { NotificationBell } from './components/NotificationBell';
import { NotificationCenter } from './components/NotificationCenter';
import { AdminPanel } from './components/AdminPanel';
import { RenewalCalendar } from './components/RenewalCalendar';
import { IntakeFormView } from './components/IntakeFormView';
import { IntakeFormBuilder } from './components/IntakeFormBuilder';
import { PlaybookManager } from './components/PlaybookManager';
import { BulkImport } from './components/BulkImport';
import { ReportBuilder } from './components/ReportBuilder';
import { MyTasks } from './components/MyTasks';
import {
  DocumentTextIcon,
  CalendarDaysIcon,
  CogIcon,
  DocumentDuplicateIcon,
  BookOpenIcon,
  UserGroupIcon,
  ClockIcon,
  InboxArrowDownIcon,
  ChartBarSquareIcon,
  BookOpenIcon as PlaybookIcon,
  ArrowRightStartOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
  ClipboardDocumentCheckIcon,
  ArrowUpTrayIcon,
  ShieldCheckIcon,
  HomeIcon,
  ChevronLeftIcon,
} from '@heroicons/react/24/outline';

const API_BASE = 'http://localhost:8000';
const OAUTH_LOGIN_URL = `${API_BASE}/accounts/google/login/?process=login`;


type ViewType = 'dashboard' | 'contracts' | 'obligations' | 'workflows' | 'editor' |
  'detail' | 'templates' | 'clauses' | 'notifications' | 'admin' | 'renewals' |
  'intake' | 'intake-admin' | 'playbooks' | 'bulk-import' | 'reports' | 'my-tasks';

interface NavItem {
  id: ViewType;
  label: string;
  icon: React.ReactNode;
  matchIds?: ViewType[];
}

const VIEW_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  contracts: 'Contracts',
  detail: 'Contract Details',
  editor: 'Contract Editor',
  templates: 'Contract Templates',
  clauses: 'Clause Library',
  intake: 'Contract Requests',
  'intake-admin': 'Intake Form Builder',
  obligations: 'Obligations',
  renewals: 'Renewals & Expirations',
  workflows: 'Workflow Designer',
  playbooks: 'Negotiation Playbooks',
  reports: 'Reports',
  admin: 'Administration',
  notifications: 'Notifications',
  'my-tasks': 'My Tasks',
  'bulk-import': 'Bulk Import',
};

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [editorContent, setEditorContent] = useState('<h2>Master Services Agreement</h2><p>This Agreement is entered into by and between {{Company_Name}} and Element Science.</p>');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const init = async () => {
      await initCsrf();
      try {
        const response = await apiClient.get('/users/me/');
        setCurrentUser(response.data);
      } catch (err) {
        console.error('Failed to fetch user:', err);
      }
    };
    init();
  }, []);

  const handleViewContract = (id: string) => {
    setSelectedContractId(id);
    setCurrentView('detail');
  };

  const navigate = (view: ViewType) => {
    setCurrentView(view);
    setMobileMenuOpen(false);
  };

  // ─── Navigation structure ────────────────────────────────

  const mainNav: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <HomeIcon className="w-5 h-5" /> },
    { id: 'my-tasks', label: 'My Tasks', icon: <ClipboardDocumentCheckIcon className="w-5 h-5" /> },
    { id: 'contracts', label: 'Contracts', icon: <DocumentTextIcon className="w-5 h-5" />, matchIds: ['contracts', 'detail', 'editor'] },
    { id: 'intake', label: 'Requests', icon: <InboxArrowDownIcon className="w-5 h-5" /> },
  ];

  const manageNav: NavItem[] = [
    { id: 'templates', label: 'Templates', icon: <DocumentDuplicateIcon className="w-5 h-5" /> },
    { id: 'clauses', label: 'Clause Library', icon: <BookOpenIcon className="w-5 h-5" /> },
    { id: 'obligations', label: 'Obligations', icon: <CalendarDaysIcon className="w-5 h-5" /> },
    { id: 'renewals', label: 'Renewals', icon: <ClockIcon className="w-5 h-5" /> },
    { id: 'playbooks', label: 'Playbooks', icon: <PlaybookIcon className="w-5 h-5" /> },
  ];

  const adminNav: NavItem[] = [
    { id: 'workflows', label: 'Workflows', icon: <CogIcon className="w-5 h-5" /> },
    { id: 'reports', label: 'Reports', icon: <ChartBarSquareIcon className="w-5 h-5" /> },
    { id: 'bulk-import', label: 'Bulk Import', icon: <ArrowUpTrayIcon className="w-5 h-5" /> },
    { id: 'admin', label: 'Users & Orgs', icon: <UserGroupIcon className="w-5 h-5" /> },
  ];

  const isActive = (item: NavItem) => {
    if (item.matchIds) return item.matchIds.includes(currentView);
    return currentView === item.id;
  };

  // ─── Sidebar renderer ────────────────────────────────────

  const renderNavItem = (item: NavItem) => {
    const active = isActive(item);
    return (
      <button
        key={item.id}
        onClick={() => navigate(item.id)}
        className={`sidebar-item w-full ${active ? 'sidebar-item-active' : 'sidebar-item-inactive'}`}
        title={sidebarCollapsed ? item.label : undefined}
      >
        <span className="flex-shrink-0">{item.icon}</span>
        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
        {active && !sidebarCollapsed && (
          <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-600" />
        )}
      </button>
    );
  };

  const sidebarContent = (mobile = false) => (
    <>
      {/* Logo */}
      <div className={`flex items-center ${mobile ? 'justify-between' : sidebarCollapsed ? 'justify-center' : 'justify-between'} px-4 h-16 border-b border-slate-200/80`}>
        {(!sidebarCollapsed || mobile) ? (
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => navigate('dashboard')}>
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-none">ES-CLM</h1>
              <p className="text-[10px] text-slate-400 leading-none mt-0.5">Contract Management</p>
            </div>
          </div>
        ) : (
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center cursor-pointer" onClick={() => navigate('dashboard')}>
            <ShieldCheckIcon className="w-5 h-5 text-white" />
          </div>
        )}
        {mobile && (
          <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
            <XMarkIcon className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
        {/* Main */}
        {!sidebarCollapsed && <div className="sidebar-section">Main</div>}
        {mainNav.map(renderNavItem)}

        {/* Manage */}
        {!sidebarCollapsed && <div className="sidebar-section">Manage</div>}
        {sidebarCollapsed && <div className="my-3 mx-2 h-px bg-slate-200" />}
        {manageNav.map(renderNavItem)}

        {/* Admin */}
        {currentUser?.role === 'admin' && (
          <>
            {!sidebarCollapsed && <div className="sidebar-section">Admin</div>}
            {sidebarCollapsed && <div className="my-3 mx-2 h-px bg-slate-200" />}
            {adminNav.map(renderNavItem)}
          </>
        )}
      </nav>

      {/* Collapse toggle (desktop only) */}
      {!mobile && (
        <div className="border-t border-slate-200/80 p-3">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="sidebar-item sidebar-item-inactive w-full"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronLeftIcon className={`w-5 h-5 transition-transform duration-200 ${sidebarCollapsed ? 'rotate-180' : ''}`} />
            {!sidebarCollapsed && <span>Collapse</span>}
          </button>
        </div>
      )}

      {/* User section */}
      {currentUser && (!sidebarCollapsed || mobile) && (
        <div className="border-t border-slate-200/80 p-3">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-500 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
              {(currentUser.first_name || currentUser.username || '?')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{currentUser.first_name || currentUser.username}</p>
              <p className="text-xs text-slate-400 capitalize">{currentUser.role}</p>
            </div>
          </div>
          <button
            onClick={async () => {
              try { await apiClient.post('/auth/logout/'); } catch { /* ignore */ }
              setCurrentUser(null);
            }}
            className="sidebar-item sidebar-item-inactive w-full mt-1 text-red-500 hover:text-red-600 hover:bg-red-50"
          >
            <ArrowRightStartOnRectangleIcon className="w-5 h-5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </>
  );

  // ─── View title ──────────────────────────────────────────

  const pageTitle = VIEW_TITLES[currentView] || '';

  // ─── Login form state ────────────────────────────────────

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await apiClient.post('/auth/login/', { email: loginEmail, password: loginPassword });
      setCurrentUser(res.data);
    } catch (err: any) {
      setLoginError(err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoggingIn(false);
    }
  };

  // ─── Not logged in ───────────────────────────────────────

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/30">
              <ShieldCheckIcon className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">ES-CLM</h1>
            <p className="text-blue-200">Contract Lifecycle Management Platform</p>
          </div>

          {/* Login Card */}
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-8">
            {/* Email/Password Form */}
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-blue-100 mb-1.5">Email</label>
                <input
                  type="text"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-blue-300/50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-sm"
                  placeholder="you@company.com"
                  autoComplete="email"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-blue-100 mb-1.5">Password</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-blue-300/50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-sm"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
              </div>

              {loginError && (
                <div className="bg-red-500/20 border border-red-400/30 rounded-lg px-4 py-2.5 text-sm text-red-200">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn || !loginEmail || !loginPassword}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-sm transition shadow-lg shadow-blue-600/30 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loggingIn ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-4 my-6">
              <div className="flex-1 h-px bg-white/20" />
              <span className="text-xs text-blue-300/60 uppercase tracking-wider">or</span>
              <div className="flex-1 h-px bg-white/20" />
            </div>

            {/* Google SSO */}
            <a
              href={OAUTH_LOGIN_URL}
              className="w-full inline-flex items-center justify-center gap-3 bg-white text-slate-900 px-6 py-3 rounded-xl hover:bg-slate-50 transition text-sm font-semibold shadow-lg no-underline"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              Sign in with Google
            </a>
          </div>

          <p className="text-blue-300/40 text-xs mt-6 text-center">Enterprise contract management for modern teams</p>
        </div>
      </div>
    );
  }

  // ─── Main layout ─────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* ── Desktop Sidebar ── */}
      <aside className={`hidden lg:flex lg:flex-col bg-white border-r border-slate-200/80 transition-all duration-200 flex-shrink-0 ${sidebarCollapsed ? 'w-[68px]' : 'w-64'}`}>
        {sidebarContent()}
      </aside>

      {/* ── Mobile Sidebar Overlay ── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-72 bg-white shadow-2xl z-10 flex flex-col animate-[slideIn_200ms_ease-out]">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* ── Main Content Area ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* ── Top Header Bar ── */}
        <header className="h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-4 lg:px-8 flex-shrink-0">
          <div className="flex items-center gap-4">
            {/* Mobile hamburger */}
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition">
              <Bars3Icon className="w-6 h-6" />
            </button>
            {/* Page title */}
            <h2 className="text-lg font-semibold text-slate-800">{pageTitle}</h2>
          </div>
          <div className="flex items-center gap-3">
            <SearchBar onSelectContract={handleViewContract} />
            <NotificationBell />
            {/* Quick user avatar (compact, for header) */}
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                {(currentUser.first_name || currentUser.username || '?')[0].toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        {/* ── Page Content ── */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6 xl:p-8">
            {currentView === 'dashboard' && <Dashboard />}
            {currentView === 'contracts' && (
              <ContractList onViewContract={handleViewContract} currentUser={currentUser} />
            )}
            {currentView === 'templates' && <TemplateManager />}
            {currentView === 'clauses' && <ClauseLibrary />}
            {currentView === 'obligations' && <ObligationTracker />}
            {currentView === 'intake' && <IntakeFormView />}
            {currentView === 'intake-admin' && <IntakeFormBuilder />}
            {currentView === 'renewals' && <RenewalCalendar />}
            {currentView === 'playbooks' && <PlaybookManager />}
            {currentView === 'reports' && <ReportBuilder />}
            {currentView === 'my-tasks' && <MyTasks onViewContract={handleViewContract} />}
            {currentView === 'bulk-import' && <BulkImport />}
            {currentView === 'workflows' && <WorkflowDesigner />}
            {currentView === 'notifications' && <NotificationCenter />}
            {currentView === 'admin' && <AdminPanel currentUser={currentUser} />}
            {currentView === 'detail' && selectedContractId && (
              <ContractDetail
                contractId={selectedContractId}
                currentUser={currentUser}
                onBack={() => setCurrentView('contracts')}
              />
            )}
            {currentView === 'editor' && (
              <div className="card p-6">
                <div className="mb-4 flex justify-between items-center bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">Drafting: Master Services Agreement</h3>
                    <p className="text-sm text-slate-500">Auto-saving enabled</p>
                  </div>
                  <button onClick={() => setCurrentView('contracts')} className="text-slate-600 hover:text-slate-900 text-sm font-medium">
                    Cancel
                  </button>
                </div>
                <ContractEditor content={editorContent} onChange={setEditorContent} />
              </div>
            )}
        </main>
      </div>
    </div>
  );
}

export default App;
