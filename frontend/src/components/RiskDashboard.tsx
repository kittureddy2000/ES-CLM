import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { ContractClause } from '../types';
import { ShieldExclamationIcon } from '@heroicons/react/24/outline';

interface RiskDashboardProps {
  contractId: string;
  riskScore: number | null;
  riskSummary: string | null;
}

const RISK_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  low: { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-200' },
  medium: { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-200' },
  high: { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-200' },
  critical: { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-200' },
};

function getScoreColor(score: number): string {
  if (score <= 25) return '#22c55e'; // green
  if (score <= 50) return '#eab308'; // yellow
  if (score <= 75) return '#f97316'; // orange
  return '#ef4444'; // red
}

function getScoreLabel(score: number): string {
  if (score <= 25) return 'Low Risk';
  if (score <= 50) return 'Medium Risk';
  if (score <= 75) return 'High Risk';
  return 'Critical Risk';
}

function RiskGauge({ score }: { score: number }) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const color = getScoreColor(score);

  return (
    <div className="flex flex-col items-center">
      <svg width="160" height="160" viewBox="0 0 160 160">
        {/* Background circle */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth="12"
        />
        {/* Progress circle */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          transform="rotate(-90 80 80)"
          className="transition-all duration-700 ease-out"
        />
        {/* Score text */}
        <text x="80" y="75" textAnchor="middle" className="text-3xl font-bold" fill={color}>
          {score}
        </text>
        <text x="80" y="95" textAnchor="middle" className="text-xs" fill="#6b7280">
          / 100
        </text>
      </svg>
      <p className="text-sm font-semibold mt-1" style={{ color }}>
        {getScoreLabel(score)}
      </p>
    </div>
  );
}

export function RiskDashboard({ contractId, riskScore, riskSummary }: RiskDashboardProps) {
  const [clauses, setClauses] = useState<ContractClause[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchClauses = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get(`/contract-clauses/?contract=${contractId}`);
        setClauses(res.data);
      } catch (err) {
        console.error('Failed to fetch contract clauses', err);
      } finally {
        setLoading(false);
      }
    };
    fetchClauses();
  }, [contractId]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (riskScore === null && clauses.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Analysis</h3>
        <div className="text-center py-8 text-gray-400">
          <ShieldExclamationIcon className="mx-auto h-10 w-10 mb-2" />
          <p className="text-sm">Upload a document to analyze contract risk</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Analysis</h3>

      {/* Risk Score Gauge */}
      {riskScore !== null && (
        <div className="flex flex-col items-center mb-6">
          <RiskGauge score={riskScore} />
        </div>
      )}

      {/* Risk Summary */}
      {riskSummary && (
        <div className="mb-6 bg-gray-50 rounded-lg p-4 border border-gray-200">
          <p className="text-sm text-gray-700 leading-relaxed">{riskSummary}</p>
        </div>
      )}

      {/* Clause List */}
      {clauses.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">
            Analyzed Clauses ({clauses.length})
          </h4>
          <div className="space-y-3">
            {clauses.map((clause) => {
              const riskStyle = RISK_COLORS[clause.risk_level] || RISK_COLORS.low;
              return (
                <div
                  key={clause.id}
                  className={`rounded-lg border p-4 ${riskStyle.border}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize">
                        {clause.clause_type.replace(/_/g, ' ')}
                      </span>
                      <h5 className="text-sm font-medium text-gray-900">{clause.title}</h5>
                    </div>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${riskStyle.bg} ${riskStyle.text}`}>
                      {clause.risk_level}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2 mb-2">{clause.text}</p>
                  {clause.risk_explanation && (
                    <p className="text-xs text-gray-500 italic">{clause.risk_explanation}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
