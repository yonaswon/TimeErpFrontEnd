'use client';

import React, { useState, useMemo } from 'react';
import {
  Users,
  Clock,
  AlertTriangle,
  FileText,
  Truck,
  CheckCircle2,
  XCircle,
  Search,
  ArrowUpDown,
  TrendingUp,
} from 'lucide-react';
import { AttendanceResponse, EmployeeStat } from './attendanceTypes';
import { formatMinutesToHM, formatPenaltyEtb } from './attendanceUtils';

interface AttendanceOverviewProps {
  response: AttendanceResponse | null;
  loading: boolean;
  onNavigateToTab?: (tab: string) => void;
  onSelectEmployee?: (zktUserId: string) => void;
}

type SortField = 'name' | 'working_days' | 'absent_days' | 'total_delay_minutes' | 'penalty_hours' | 'total_hours';

export const AttendanceOverview: React.FC<AttendanceOverviewProps> = ({
  response,
  loading,
  onNavigateToTab,
  onSelectEmployee,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<SortField>('penalty_hours');
  const [sortAsc, setSortAsc] = useState(false);

  const totals = response?.totals;
  const stats = response?.stats || [];

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false); // default descending
    }
  };

  const filteredStats = useMemo(() => {
    return stats
      .filter((s) => {
        const query = searchTerm.toLowerCase();
        return (
          s.name.toLowerCase().includes(query) ||
          s.zkt_user_id.toLowerCase().includes(query) ||
          (s.telegram_username && s.telegram_username.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => {
        let valA: any = a[sortField];
        let valB: any = b[sortField];
        if (sortField === 'name') {
          valA = (a.name || a.zkt_user_id).toLowerCase();
          valB = (b.name || b.zkt_user_id).toLowerCase();
          return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        valA = Number(valA || 0);
        valB = Number(valB || 0);
        return sortAsc ? valA - valB : valB - valA;
      });
  }, [stats, searchTerm, sortField, sortAsc]);

  if (loading && !response) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mr-3" />
        Loading attendance overview...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Employees</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-100">
            {totals?.employees ?? stats.length}
          </div>
          <div className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <span className="text-emerald-400 font-medium">{totals?.connected ?? 0} connected</span>
            <span>•</span>
            <span className="text-sky-400 font-medium">{totals?.assembly ?? 0} assembly</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Attendance Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-100">
            {totals ? `${totals.present_days}d` : '—'}
          </div>
          <div className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <span className="text-emerald-400 font-medium">{totals?.present_days ?? 0} present</span>
            <span>•</span>
            <span className="text-rose-400 font-medium">{totals?.absent_days ?? 0} absent</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Total Delays</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400">
            {formatMinutesToHM(totals?.total_delay_minutes ?? 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Across {totals?.late_count ?? 0} delayed check-in events
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Penalties</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">
            {totals ? `${totals.total_penalty_hours.toFixed(1)} hrs` : '0 hrs'}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {formatMinutesToHM(totals?.total_penalty_minutes ?? 0)} · {formatPenaltyEtb(totals?.total_penalty_amount)}
          </div>
        </div>
      </div>

      {/* Pending Requests Banner (if any) */}
      {(totals?.pending_requests ?? 0) > 0 && (
        <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-amber-200">
                {totals?.pending_requests} Pending Attendance Edit Request{totals?.pending_requests === 1 ? '' : 's'}
              </div>
              <div className="text-xs text-amber-400/80">
                Waiting on HR: {totals?.pending_finance_requests ?? 0} · Waiting on Admin:{' '}
                {totals?.pending_admin_requests ?? 0}
              </div>
            </div>
          </div>
          {onNavigateToTab && (
            <button
              onClick={() => onNavigateToTab('requests')}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-medium text-xs rounded-lg transition-colors shadow-sm"
            >
              Review Requests
            </button>
          )}
        </div>
      )}

      {/* Employee Statistics Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-200">Staff Attendance Summary</h3>
            <p className="text-xs text-slate-400">
              Aggregated stats for the selected period ({filteredStats.length} staff members)
            </p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search employee..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-full sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-medium">
                <th
                  onClick={() => handleSort('name')}
                  className="py-3 px-4 cursor-pointer hover:text-slate-200 select-none"
                >
                  <div className="flex items-center gap-1.5">
                    Employee
                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </th>
                <th className="py-3 px-4">Connection</th>
                <th
                  onClick={() => handleSort('working_days')}
                  className="py-3 px-4 cursor-pointer hover:text-slate-200 select-none"
                >
                  <div className="flex items-center gap-1.5">
                    Present
                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('absent_days')}
                  className="py-3 px-4 cursor-pointer hover:text-slate-200 select-none"
                >
                  <div className="flex items-center gap-1.5">
                    Absent
                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('total_delay_minutes')}
                  className="py-3 px-4 cursor-pointer hover:text-slate-200 select-none"
                >
                  <div className="flex items-center gap-1.5">
                    Total Delay
                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('penalty_hours')}
                  className="py-3 px-4 cursor-pointer hover:text-slate-200 select-none"
                >
                  <div className="flex items-center gap-1.5">
                    Penalty
                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('total_hours')}
                  className="py-3 px-4 cursor-pointer hover:text-slate-200 select-none"
                >
                  <div className="flex items-center gap-1.5">
                    Total Hours
                    <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredStats.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No employees matching the search criteria.
                  </td>
                </tr>
              ) : (
                filteredStats.map((emp) => (
                  <tr key={emp.zkt_user_id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-200">
                        {emp.name || `User #${emp.zkt_user_id}`}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <span>ID: {emp.zkt_user_id}</span>
                        {emp.is_assembly_team && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10px] bg-sky-950/80 text-sky-400 border border-sky-800/60 rounded">
                            <Truck className="w-2.5 h-2.5" /> Assembly
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {emp.connected ? (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>@{emp.connected_user?.username || emp.telegram_username || 'linked'}</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-950/60 text-amber-400 border border-amber-800/50">
                          <XCircle className="w-3 h-3" />
                          <span>Not Connected</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <span className="font-semibold text-emerald-400">{emp.working_days}</span> d
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {emp.absent_days > 0 ? (
                        <span className="font-semibold text-rose-400">{emp.absent_days}</span>
                      ) : (
                        <span className="text-slate-500">0</span>
                      )}{' '}
                      d
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {(emp.total_delay_minutes || 0) > 0 ? (
                        <span className="text-amber-400 font-medium">
                          {formatMinutesToHM(emp.total_delay_minutes || 0)}
                        </span>
                      ) : (
                        <span className="text-slate-500">0m</span>
                      )}
                      {emp.delays > 0 && (
                        <span className="text-[10px] text-slate-500 ml-1">({emp.delays}x)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {(emp.penalty_hours || 0) > 0 ? (
                        <div>
                          <span className="text-rose-400 font-semibold">
                            {(emp.penalty_hours || 0).toFixed(1)} hrs
                          </span>
                          <div className="text-[10px] text-rose-300/80">
                            {emp.salary_configured
                              ? formatPenaltyEtb(emp.penalty_amount)
                              : 'Set salary in Payroll'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500">0 hrs</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <div className="font-medium text-slate-200">{emp.total_hours.toFixed(1)}h</div>
                      <div className="text-[10px] text-slate-500">avg {emp.avg_hours.toFixed(1)}h/d</div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {onSelectEmployee && (
                        <button
                          onClick={() => onSelectEmployee(emp.zkt_user_id)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors"
                        >
                          View Logs
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
