import React, { useState, useEffect } from 'react';
import {
  Bars3Icon,
  XMarkIcon,
  ChartBarIcon,
  DocumentTextIcon,
  DocumentDuplicateIcon,
  BookOpenIcon,
  InboxArrowDownIcon,
  CalendarIcon,
  ClockIcon,
  CogIcon,
  ChartBarSquareIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';

interface MobileNavProps {
  currentView: string;
  onNavigate: (view: string) => void;
  currentUser: any;
}

interface NavItem {
  view: string;
  label: string;
  icon: React.ReactNode;
}

const mainNavItems: NavItem[] = [
  { view: 'dashboard', label: 'Dashboard', icon: <ChartBarIcon className="w-5 h-5" /> },
  { view: 'contracts', label: 'Contracts', icon: <DocumentTextIcon className="w-5 h-5" /> },
  { view: 'templates', label: 'Templates', icon: <DocumentDuplicateIcon className="w-5 h-5" /> },
  { view: 'clauses', label: 'Clauses', icon: <BookOpenIcon className="w-5 h-5" /> },
  { view: 'intake', label: 'Requests', icon: <InboxArrowDownIcon className="w-5 h-5" /> },
  { view: 'obligations', label: 'Obligations', icon: <CalendarIcon className="w-5 h-5" /> },
  { view: 'renewals', label: 'Renewals', icon: <ClockIcon className="w-5 h-5" /> },
];

const adminNavItems: NavItem[] = [
  { view: 'workflows', label: 'Workflows', icon: <CogIcon className="w-5 h-5" /> },
  { view: 'playbooks', label: 'Playbooks', icon: <BookOpenIcon className="w-5 h-5" /> },
  { view: 'reports', label: 'Reports', icon: <ChartBarSquareIcon className="w-5 h-5" /> },
  { view: 'admin', label: 'Admin', icon: <UserGroupIcon className="w-5 h-5" /> },
];

export const MobileNav: React.FC<MobileNavProps> = ({ currentView, onNavigate, currentUser }) => {
  const [open, setOpen] = useState(false);

  // Close menu on escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [open]);

  const handleNavigate = (view: string) => {
    onNavigate(view);
    setOpen(false);
  };

  const isAdmin = currentUser?.role === 'admin';

  const navLinkClass = (view: string) =>
    `flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
      currentView === view
        ? 'bg-blue-50 text-blue-700'
        : 'text-gray-700 hover:bg-gray-100'
    }`;

  return (
    <>
      {/* Hamburger button - visible only on small screens */}
      <button
        onClick={() => setOpen(true)}
        className="sm:hidden inline-flex items-center justify-center p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition"
        aria-label="Open navigation menu"
      >
        <Bars3Icon className="w-6 h-6" />
      </button>

      {/* Backdrop overlay */}
      <div
        className={`fixed inset-0 z-40 bg-black transition-opacity duration-300 sm:hidden ${
          open ? 'bg-opacity-50 pointer-events-auto' : 'bg-opacity-0 pointer-events-none'
        }`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar panel */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-xl transform transition-transform duration-300 ease-in-out sm:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-gray-200">
          <span className="text-xl font-bold text-blue-900 border-2 border-blue-900 px-2 py-1 rounded">
            ES-CLM
          </span>
          <button
            onClick={() => setOpen(false)}
            className="p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition"
            aria-label="Close navigation menu"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {mainNavItems.map((item) => (
            <button
              key={item.view}
              onClick={() => handleNavigate(item.view)}
              className={`w-full ${navLinkClass(item.view)}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}

          {isAdmin && (
            <>
              <div className="pt-4 pb-2 px-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Admin
                </p>
              </div>
              {adminNavItems.map((item) => (
                <button
                  key={item.view}
                  onClick={() => handleNavigate(item.view)}
                  className={`w-full ${navLinkClass(item.view)}`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </>
          )}
        </nav>

        {/* User info footer */}
        {currentUser && (
          <div className="border-t border-gray-200 px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                {(currentUser.first_name || currentUser.username || '?')[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-700 truncate">
                  {currentUser.first_name || currentUser.username}
                </p>
                <p className="text-xs text-gray-400 capitalize">{currentUser.role}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
