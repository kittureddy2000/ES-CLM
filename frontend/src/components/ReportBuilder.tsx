import React, { useState } from 'react';
import { apiClient } from '../api/client';
import {
  DocumentTextIcon,
  ClipboardDocumentListIcon,
  ChartBarIcon,
  BuildingOfficeIcon,
  ShieldExclamationIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';

interface ReportCard {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  type: 'download' | 'table';
}

const REPORTS: ReportCard[] = [
  {
    id: 'contract_summary',
    title: 'Contract Summary',
    description: 'Export all contracts as a CSV file with key details including status, dates, and parties.',
    icon: DocumentTextIcon,
    type: 'download',
  },
  {
    id: 'audit_trail',
    title: 'Audit Trail Report',
    description: 'Export a complete audit trail of all contract actions and changes as CSV.',
    icon: ClipboardDocumentListIcon,
    type: 'download',
  },
  {
    id: 'contract_trends',
    title: 'Contract Trends',
    description: 'View contract creation and completion trends over time.',
    icon: ChartBarIcon,
    type: 'table',
  },
  {
    id: 'by_org',
    title: 'Contracts by Organization',
    description: 'See contract distribution and metrics grouped by organization.',
    icon: BuildingOfficeIcon,
    type: 'table',
  },
  {
    id: 'risk_summary',
    title: 'Risk Summary',
    description: 'View the distribution of risk scores across your contract portfolio.',
    icon: ShieldExclamationIcon,
    type: 'table',
  },
];

export function ReportBuilder() {
  const [generating, setGenerating] = useState<string | null>(null);
  const [tableData, setTableData] = useState<{ reportId: string; columns: string[]; rows: Record<string, any>[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const downloadBlob = (data: BlobPart, filename: string, mimeType: string) => {
    const blob = new Blob([data], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleGenerate = async (report: ReportCard) => {
    setGenerating(report.id);
    setError(null);

    try {
      switch (report.id) {
        case 'contract_summary': {
          const res = await apiClient.get('/contracts/export/', { responseType: 'blob' });
          downloadBlob(res.data, 'contract_summary.csv', 'text/csv');
          break;
        }
        case 'audit_trail': {
          const res = await apiClient.get('/audit-trails/export/', { responseType: 'blob' });
          downloadBlob(res.data, 'audit_trail.csv', 'text/csv');
          break;
        }
        case 'contract_trends': {
          const res = await apiClient.get('/contracts/analytics_trends/');
          const data = Array.isArray(res.data) ? res.data : res.data.results || [];
          if (data.length > 0) {
            setTableData({
              reportId: report.id,
              columns: Object.keys(data[0]),
              rows: data,
            });
          } else {
            setTableData({ reportId: report.id, columns: [], rows: [] });
          }
          break;
        }
        case 'by_org': {
          const res = await apiClient.get('/contracts/analytics_by_org/');
          const data = Array.isArray(res.data) ? res.data : res.data.results || [];
          if (data.length > 0) {
            setTableData({
              reportId: report.id,
              columns: Object.keys(data[0]),
              rows: data,
            });
          } else {
            setTableData({ reportId: report.id, columns: [], rows: [] });
          }
          break;
        }
        case 'risk_summary': {
          const res = await apiClient.get('/contracts/analytics_trends/');
          const raw = Array.isArray(res.data) ? res.data : res.data.results || [];
          // Build risk distribution from available data
          const riskBuckets: Record<string, number> = { low: 0, medium: 0, high: 0, critical: 0 };
          raw.forEach((item: any) => {
            const score = item.risk_score ?? item.risk_level;
            if (score !== undefined && score !== null) {
              const level =
                typeof score === 'string'
                  ? score.toLowerCase()
                  : score <= 25
                    ? 'low'
                    : score <= 50
                      ? 'medium'
                      : score <= 75
                        ? 'high'
                        : 'critical';
              riskBuckets[level] = (riskBuckets[level] || 0) + 1;
            }
          });
          const riskRows = Object.entries(riskBuckets).map(([level, count]) => ({
            risk_level: level,
            count,
          }));
          setTableData({
            reportId: report.id,
            columns: ['risk_level', 'count'],
            rows: riskRows,
          });
          break;
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to generate report');
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Report Builder</h1>
      </div>

      {/* Date Range Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Date Range Filter</h2>
        <div className="flex gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
          </div>
          <p className="text-xs text-gray-400 pb-2">Date filtering coming soon</p>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {REPORTS.map((report) => {
          const Icon = report.icon;
          const isGenerating = generating === report.id;
          return (
            <div
              key={report.id}
              className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow flex flex-col"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-blue-50 rounded-lg">
                  <Icon className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="text-base font-semibold text-gray-900">{report.title}</h3>
              </div>
              <p className="text-sm text-gray-500 mb-4 flex-1">{report.description}</p>
              <button
                onClick={() => handleGenerate(report)}
                disabled={isGenerating}
                className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm font-medium"
              >
                {isGenerating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Generating...
                  </>
                ) : report.type === 'download' ? (
                  <>
                    <ArrowDownTrayIcon className="w-4 h-4" />
                    Download CSV
                  </>
                ) : (
                  <>
                    <ChartBarIcon className="w-4 h-4" />
                    Generate
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Results Table */}
      {tableData && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-bold text-gray-900">
              {REPORTS.find((r) => r.id === tableData.reportId)?.title} Results
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {tableData.rows.length} record(s)
            </p>
          </div>

          {tableData.rows.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <p className="text-sm">No data available for this report.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {tableData.columns.map((col) => (
                      <th
                        key={col}
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                      >
                        {col.replace(/_/g, ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {tableData.rows.map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      {tableData.columns.map((col) => (
                        <td key={col} className="px-6 py-3 whitespace-nowrap text-sm text-gray-700">
                          {row[col] !== null && row[col] !== undefined ? String(row[col]) : '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
