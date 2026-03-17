import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { AuditTrailEntry } from '../types';
import {
  PlusCircleIcon,
  ArrowPathIcon,
  DocumentArrowUpIcon,
  ChatBubbleLeftIcon,
  CheckCircleIcon,
  XCircleIcon,
  PencilSquareIcon,
  ClockIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';

interface ActivityFeedProps {
  contractId: string;
}

const ACTION_CONFIG: Record<string, { color: string; dotColor: string; icon: React.ReactNode }> = {
  created: {
    color: 'text-blue-700',
    dotColor: 'bg-blue-500',
    icon: <PlusCircleIcon className="w-4 h-4 text-blue-500" />,
  },
  status_change: {
    color: 'text-purple-700',
    dotColor: 'bg-purple-500',
    icon: <ArrowPathIcon className="w-4 h-4 text-purple-500" />,
  },
  document_upload: {
    color: 'text-green-700',
    dotColor: 'bg-green-500',
    icon: <DocumentArrowUpIcon className="w-4 h-4 text-green-500" />,
  },
  comment: {
    color: 'text-gray-700',
    dotColor: 'bg-gray-400',
    icon: <ChatBubbleLeftIcon className="w-4 h-4 text-gray-400" />,
  },
  approval: {
    color: 'text-green-700',
    dotColor: 'bg-green-500',
    icon: <CheckCircleIcon className="w-4 h-4 text-green-500" />,
  },
  rejection: {
    color: 'text-red-700',
    dotColor: 'bg-red-500',
    icon: <XCircleIcon className="w-4 h-4 text-red-500" />,
  },
  signature: {
    color: 'text-indigo-700',
    dotColor: 'bg-indigo-500',
    icon: <PencilSquareIcon className="w-4 h-4 text-indigo-500" />,
  },
  amendment: {
    color: 'text-amber-700',
    dotColor: 'bg-amber-500',
    icon: <ClockIcon className="w-4 h-4 text-amber-500" />,
  },
};

const DEFAULT_CONFIG = {
  color: 'text-gray-700',
  dotColor: 'bg-gray-400',
  icon: <ClockIcon className="w-4 h-4 text-gray-400" />,
};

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

export function ActivityFeed({ contractId }: ActivityFeedProps) {
  const [entries, setEntries] = useState<AuditTrailEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActivity = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get(`/audit-trails/?contract=${contractId}`);
        setEntries(res.data);
      } catch (err) {
        console.error('Failed to fetch activity', err);
      } finally {
        setLoading(false);
      }
    };
    fetchActivity();
  }, [contractId]);

  const handleExport = async () => {
    try {
      const res = await apiClient.get(`/audit-trails/export/?contract=${contractId}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'audit_trail.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export failed', err);
    }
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
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Activity</h3>
        {entries.length > 0 && (
          <button onClick={handleExport} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 transition">
            <ArrowDownTrayIcon className="w-4 h-4" /> Export CSV
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          <ClockIcon className="mx-auto h-10 w-10 mb-2" />
          <p className="text-sm">No activity recorded yet.</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-gray-200" />

          <div className="space-y-4">
            {entries.map((entry) => {
              const config = ACTION_CONFIG[entry.action_type] || DEFAULT_CONFIG;
              return (
                <div key={entry.id} className="relative flex gap-3 items-start">
                  {/* Dot */}
                  <div className={`relative z-10 flex-shrink-0 w-6 h-6 rounded-full border-2 border-white ${config.dotColor} flex items-center justify-center`}>
                    <div className="w-2 h-2 rounded-full bg-white" />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pb-1">
                    <div className="flex items-center gap-2">
                      {config.icon}
                      <span className={`text-sm font-medium ${config.color}`}>
                        {entry.action}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-500">{entry.user_name}</span>
                      <span className="text-xs text-gray-300">-</span>
                      <span className="text-xs text-gray-400">{timeAgo(entry.timestamp)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
