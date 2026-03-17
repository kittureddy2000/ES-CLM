import React, { useEffect, useState } from 'react';
import {
  PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line, Legend,
} from 'recharts';
import {
  DocumentChartBarIcon,
  CurrencyDollarIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  ShieldExclamationIcon,
} from '@heroicons/react/24/outline';
import { apiClient } from '../api/client';

interface AnalyticsData {
  status_distribution: { status: string; count: number }[];
  category_distribution: { category: string; count: number }[];
  pipeline_value: number;
  executed_value: number;
  total_contracts: number;
  risk_distribution: { low: number; medium: number; high: number; critical: number };
  expiring_soon: number;
  renewals_upcoming: number;
}

interface TrendData {
  month: string;
  count: number;
  total_value: number;
}

interface OrgData {
  organization_name: string;
  count: number;
  total_value: number;
}

const STATUS_COLORS = ['#6b7280', '#f59e0b', '#10b981', '#3b82f6', '#ef4444'];
const RISK_COLORS = { low: '#10b981', medium: '#f59e0b', high: '#f97316', critical: '#ef4444' };
const CATEGORY_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#6b7280'];

export const Dashboard: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [trends, setTrends] = useState<TrendData[]>([]);
  const [orgData, setOrgData] = useState<OrgData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/contracts/analytics/'),
      apiClient.get('/contracts/analytics_trends/').catch(() => ({ data: [] })),
      apiClient.get('/contracts/analytics_by_org/').catch(() => ({ data: [] })),
    ]).then(([analyticsRes, trendsRes, orgRes]) => {
      setData(analyticsRes.data);
      setTrends(trendsRes.data);
      setOrgData(orgRes.data);
      setLoading(false);
    });
  }, []);

  if (loading || !data) {
    return (
      <div className="flex justify-center items-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

  const riskData = Object.entries(data.risk_distribution)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({ name: key, count: value }));

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-3">
          <div className="bg-blue-100 p-2.5 rounded-lg text-blue-600">
            <DocumentChartBarIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Total Contracts</p>
            <p className="text-xl font-bold text-gray-900">{data.total_contracts}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-3">
          <div className="bg-green-100 p-2.5 rounded-lg text-green-600">
            <CurrencyDollarIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Executed Value</p>
            <p className="text-xl font-bold text-gray-900">{formatCurrency(data.executed_value)}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-3">
          <div className="bg-amber-100 p-2.5 rounded-lg text-amber-600">
            <ClockIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Pipeline Value</p>
            <p className="text-xl font-bold text-gray-900">{formatCurrency(data.pipeline_value)}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-3">
          <div className="bg-red-100 p-2.5 rounded-lg text-red-600">
            <ExclamationTriangleIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Expiring Soon</p>
            <p className="text-xl font-bold text-gray-900">{data.expiring_soon}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-3">
          <div className="bg-purple-100 p-2.5 rounded-lg text-purple-600">
            <ArrowPathIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Renewals Due</p>
            <p className="text-xl font-bold text-gray-900">{data.renewals_upcoming}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-3">
          <div className="bg-orange-100 p-2.5 rounded-lg text-orange-600">
            <ShieldExclamationIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">High Risk</p>
            <p className="text-xl font-bold text-gray-900">{(data.risk_distribution.high || 0) + (data.risk_distribution.critical || 0)}</p>
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Status Distribution */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Contract Status</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.status_distribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="count"
                  nameKey="status"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {data.status_distribution.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Trends */}
        {trends.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Monthly Trends</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                  <RechartsTooltip />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="count" stroke="#3b82f6" name="Contracts" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="total_value" stroke="#10b981" name="Value ($)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* By Organization */}
        {orgData.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Contracts by Organization</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orgData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis dataKey="organization_name" type="category" width={120} tick={{ fontSize: 11 }} />
                  <RechartsTooltip />
                  <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Risk Distribution */}
        {riskData.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="count"
                    nameKey="name"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {riskData.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name as keyof typeof RISK_COLORS] || '#6b7280'} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Category Distribution */}
        {data.category_distribution.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">By Category</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.category_distribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <RechartsTooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {data.category_distribution.map((_entry, index) => (
                      <Cell key={`cat-${index}`} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
