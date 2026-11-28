'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Clock, Lock, RefreshCw, Wallet } from 'lucide-react';
import api from '@/api';
import { formatMinutesToHM, formatPenaltyEtb } from '../AdminDashBoard/Attendance/attendanceUtils';
import type { AttendanceResponse, EmployeeStat } from '../AdminDashBoard/Attendance/attendanceTypes';

interface FinanceSummary {
  period: { id: number; label: string; status: string; start_date: string; end_date: string | null } | null;
  totals: Record<string, number>;
  payroll_run: { status: string; prepared_by_name?: string; approved_by_name?: string } | null;
  periods: Array<{ id: number; label: string; status: string }>;
}

export default function FinanceReadOnlyDashboard() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [dashboard, setDashboard] = useState<AttendanceResponse | null>(null);
  const [periodId, setPeriodId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (selectedPeriod?: number | null) => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, dashboardRes] = await Promise.all([
        api.get('/hr/finance-summary/', {
          params: selectedPeriod ? { period_id: selectedPeriod } : undefined,
        }),
        api.get('/lead/attendance/manager-dashboard/', {
          params: selectedPeriod ? { period_id: selectedPeriod } : undefined,
        }),
      ]);
      setSummary(summaryRes.data);
      setDashboard(dashboardRes.data);
      if (!selectedPeriod && summaryRes.data?.period?.id) {
        setPeriodId(summaryRes.data.period.id);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load read-only payroll.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(periodId);
  }, [load, periodId]);

  const totals = summary?.totals || {};
  const employees = dashboard?.stats || [];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-slate-100">Payroll overview</h2>
              <span className="rounded-full border border-amber-800/60 bg-amber-950/50 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                Finance · read only
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              HR prepares payroll and attendance; Admin approves and locks. Finance can review but not edit.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={periodId ?? ''}
              onChange={(e) => setPeriodId(e.target.value ? Number(e.target.value) : null)}
              className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none"
            >
              {(summary?.periods || []).map((period) => (
                <option key={period.id} value={period.id}>
                  {period.label} ({period.status})
                </option>
              ))}
            </select>
            <button
              onClick={() => load(periodId)}
              className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-400 hover:text-slate-200"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-800 bg-rose-950/60 p-3 text-xs text-rose-300">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <FinanceMetric label="Employees" value={String(totals.employees ?? '—')} />
        <FinanceMetric label="Total hours" value={`${Number(totals.total_hours || 0).toFixed(1)}h`} />
        <FinanceMetric label="Penalty" value={`${Number(totals.total_penalty_hours || 0).toFixed(1)}h`} />
        <FinanceMetric label="Overtime" value={`${Number(totals.overtime_hours || 0).toFixed(1)}h`} />
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Lock size={14} className="text-slate-500" />
            Payroll run:
            <span className="font-semibold text-slate-100">
              {summary?.payroll_run?.status || 'Not created'}
            </span>
            {summary?.payroll_run?.prepared_by_name && (
              <span className="text-slate-500">· prepared by {summary.payroll_run.prepared_by_name}</span>
            )}
            {summary?.payroll_run?.approved_by_name && (
              <span className="text-slate-500">· approved by {summary.payroll_run.approved_by_name}</span>
            )}
          </div>
          <span className="text-[11px] text-slate-500">
            {summary?.period ? `${summary.period.start_date} → ${summary.period.end_date || 'Open'}` : 'No period'}
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="border-b border-slate-800 p-4">
          <h3 className="text-sm font-semibold text-slate-100">Employee payroll inputs</h3>
          <p className="mt-0.5 text-xs text-slate-400">Review-only view. Edit controls are removed for Finance.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Present</th>
                <th className="px-4 py-3">Absent</th>
                <th className="px-4 py-3">Delay</th>
                <th className="px-4 py-3">Penalty</th>
                <th className="px-4 py-3">Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading && employees.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Loading payroll inputs...</td></tr>
              ) : employees.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No employee data for this period.</td></tr>
              ) : (
                employees.map((employee: EmployeeStat) => (
                  <tr key={employee.zkt_user_id} className="text-slate-300">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">{employee.name}</div>
                      <div className="text-[10px] text-slate-500">ID {employee.zkt_user_id}</div>
                    </td>
                    <td className="px-4 py-3">{employee.working_days}d</td>
                    <td className="px-4 py-3">{employee.absent_days}d</td>
                    <td className="px-4 py-3">{formatMinutesToHM(employee.total_delay_minutes || 0)}</td>
                    <td className="px-4 py-3 text-rose-400">{formatPenaltyEtb(employee.penalty_amount || 0)}</td>
                    <td className="px-4 py-3">{employee.total_hours.toFixed(1)}h</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <Clock size={12} />
        Last ZKT sync: {dashboard?.zkt_last_synced_at ? new Date(dashboard.zkt_last_synced_at).toLocaleString() : '—'}
      </div>
    </div>
  );
}

function FinanceMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold text-slate-100">{value}</div>
    </div>
  );
}
