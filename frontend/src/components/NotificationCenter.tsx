import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { Notification } from '../types';
import {
  BellIcon,
  CheckIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
} from '@heroicons/react/24/outline';

const NOTIFICATION_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'approval', label: 'Approval' },
  { value: 'rejection', label: 'Rejection' },
  { value: 'comment', label: 'Comment' },
  { value: 'signature', label: 'Signature' },
  { value: 'expiration', label: 'Expiration' },
  { value: 'renewal', label: 'Renewal' },
  { value: 'assignment', label: 'Assignment' },
];

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}

function getTypeIcon(type: string): string {
  switch (type) {
    case 'approval': return '✓';
    case 'rejection': return '✗';
    case 'comment': return '💬';
    case 'signature': return '✍';
    case 'expiration': return '⏰';
    case 'renewal': return '🔄';
    case 'assignment': return '👤';
    default: return '📋';
  }
}

export function NotificationCenter() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (typeFilter) params.notification_type = typeFilter;
      const res = await apiClient.get('/notifications/', { params });
      setNotifications(Array.isArray(res.data) ? res.data : res.data.results || []);
    } catch (err) {
      console.error('Failed to fetch notifications', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [typeFilter]);

  const toggleRead = async (notif: Notification) => {
    try {
      if (notif.is_read) {
        await apiClient.post(`/notifications/${notif.id}/mark_unread/`);
      } else {
        await apiClient.post(`/notifications/${notif.id}/mark_read/`);
      }
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: !n.is_read } : n))
      );
    } catch (err) {
      console.error('Failed to toggle read status', err);
    }
  };

  const markAllRead = async () => {
    try {
      await apiClient.post('/notifications/mark_all_read/');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all as read', err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-gray-500 mt-1">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition text-sm font-medium"
          >
            <CheckIcon className="w-4 h-4" />
            Mark All Read
          </button>
        )}
      </div>

      {/* Filter */}
      <div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
        >
          {NOTIFICATION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* Notification List */}
      {notifications.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 text-center py-16">
          <BellIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-lg font-medium text-gray-500">No notifications</p>
          <p className="text-sm text-gray-400 mt-1">You're all caught up!</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-100">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`flex items-start gap-4 px-6 py-4 hover:bg-gray-50 transition ${
                !notif.is_read ? 'bg-blue-50/40' : ''
              }`}
            >
              <span className="flex-shrink-0 text-xl mt-0.5">{getTypeIcon(notif.notification_type)}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className={`text-sm ${!notif.is_read ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                    {notif.title}
                  </p>
                  {!notif.is_read && (
                    <span className="flex-shrink-0 w-2 h-2 rounded-full bg-blue-500" />
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-0.5">{notif.message}</p>
                <p className="text-xs text-gray-400 mt-1">{timeAgo(notif.created_at)}</p>
              </div>
              <button
                onClick={() => toggleRead(notif)}
                className="flex-shrink-0 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition"
                title={notif.is_read ? 'Mark as unread' : 'Mark as read'}
              >
                {notif.is_read ? (
                  <EnvelopeIcon className="w-5 h-5" />
                ) : (
                  <EnvelopeOpenIcon className="w-5 h-5" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
