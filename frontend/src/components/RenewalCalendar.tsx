import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { Contract } from '../types';
import {
  CalendarDaysIcon,
  ArrowPathIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

interface RenewalItem {
  id: string;
  title: string;
  date: string;
  daysRemaining: number;
  auto_renew: boolean;
  type: 'expiration' | 'renewal';
}

function getDaysRemaining(dateStr: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function getUrgencyColor(days: number): string {
  if (days < 0) return 'bg-red-100 text-red-800';
  if (days <= 14) return 'bg-red-100 text-red-800';
  if (days <= 30) return 'bg-orange-100 text-orange-800';
  if (days <= 60) return 'bg-yellow-100 text-yellow-800';
  return 'bg-green-100 text-green-800';
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function RenewalCalendar() {
  const [loading, setLoading] = useState(true);
  const [expiringItems, setExpiringItems] = useState<RenewalItem[]>([]);
  const [renewalItems, setRenewalItems] = useState<RenewalItem[]>([]);

  useEffect(() => {
    const fetchContracts = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get('/contracts/');
        const contracts: Contract[] = res.data;
        const now = new Date();
        const ninetyDaysLater = new Date();
        ninetyDaysLater.setDate(now.getDate() + 90);

        const expiring: RenewalItem[] = [];
        const renewals: RenewalItem[] = [];

        contracts.forEach((c) => {
          if (c.expiration_date) {
            const expDate = new Date(c.expiration_date);
            const days = getDaysRemaining(c.expiration_date);
            if (expDate <= ninetyDaysLater && days >= -30) {
              expiring.push({
                id: c.id,
                title: c.title,
                date: c.expiration_date,
                daysRemaining: days,
                auto_renew: c.auto_renew,
                type: 'expiration',
              });
            }
          }

          if (c.renewal_date) {
            const days = getDaysRemaining(c.renewal_date);
            if (days >= -30) {
              renewals.push({
                id: c.id,
                title: c.title,
                date: c.renewal_date,
                daysRemaining: days,
                auto_renew: c.auto_renew,
                type: 'renewal',
              });
            }
          }
        });

        // Sort by date ascending
        expiring.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        renewals.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        setExpiringItems(expiring);
        setRenewalItems(renewals);
      } catch (err) {
        console.error('Failed to fetch contracts', err);
      } finally {
        setLoading(false);
      }
    };
    fetchContracts();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const renderItem = (item: RenewalItem) => {
    const urgencyColor = getUrgencyColor(item.daysRemaining);
    const isPast = item.daysRemaining < 0;

    return (
      <div key={`${item.type}-${item.id}`} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-2">
          <h4 className="text-sm font-semibold text-gray-900 truncate flex-1">{item.title}</h4>
          <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${urgencyColor}`}>
            {isPast ? `${Math.abs(item.daysRemaining)}d overdue` : `${item.daysRemaining}d remaining`}
          </span>
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-500">
          <div className="flex items-center gap-1">
            <CalendarDaysIcon className="w-4 h-4" />
            <span>{formatDate(item.date)}</span>
          </div>
          {item.auto_renew && (
            <div className="flex items-center gap-1 text-green-600">
              <ArrowPathIcon className="w-4 h-4" />
              <span className="text-xs font-medium">Auto-renew</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">Renewals & Expirations</h1>

      {/* Expiring Soon */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <ClockIcon className="w-5 h-5 text-red-500" />
          <h2 className="text-lg font-semibold text-gray-900">Expiring Soon</h2>
          <span className="text-sm text-gray-400">(next 90 days)</span>
        </div>
        {expiringItems.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-6 text-center py-12">
            <CalendarDaysIcon className="mx-auto h-10 w-10 text-gray-400 mb-2" />
            <p className="text-sm text-gray-400">No contracts expiring in the next 90 days.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {expiringItems.map(renderItem)}
          </div>
        )}
      </div>

      {/* Upcoming Renewals */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <ArrowPathIcon className="w-5 h-5 text-blue-500" />
          <h2 className="text-lg font-semibold text-gray-900">Upcoming Renewals</h2>
        </div>
        {renewalItems.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-6 text-center py-12">
            <ArrowPathIcon className="mx-auto h-10 w-10 text-gray-400 mb-2" />
            <p className="text-sm text-gray-400">No upcoming renewals.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renewalItems.map(renderItem)}
          </div>
        )}
      </div>
    </div>
  );
}
