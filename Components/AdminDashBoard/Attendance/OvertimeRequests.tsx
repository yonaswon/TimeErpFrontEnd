'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  Clock,
  Coins,
  Loader2,
  RefreshCw,
  Search,
  Timer,
  Users,
} from 'lucide-react';
import OvertimeReviewSheet from './OvertimeReviewSheet';
import { listOvertimeRequests } from './overtimeApi';
import type {
  OvertimeListResponse,
  OvertimeStatus,
} from './overtimeTypes';
import { getAttendanceViewerRoles } from './attendanceUtils';

const STATUS_FILTERS: { id: 'all' | OvertimeStatus; label: string }[] = [
  { id: 'pending_finance', label: 'Waiting on HR' },
  { id: 'pending_admin', label: 'Waiting on Admin' },
  { id: 'approved', label: 'Approved' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
];

const TYPE_FILTERS: { id: 'all' | 'after_work' | 'sunday' | 'holiday'; label: string }[] = [
  { id: 'all', label: 'All types' },
  { id: 'after_work', label: 'After Work' },
  { id: 'sunday', label: 'Sunday' },
  { id: 'holiday', label: 'Holiday' },
];

function statusClasses(status: OvertimeStatus) {
  if (status === 'pending_finance') return 'bg-amber-950/70 text-amber-300 border-amber-800/60';
  if (status === 'pending_admin') return 'bg-sky-950/70 text-sky-300 border-sky-800/60';
  if (status === 'approved') return 'bg-emerald-950/70 text-emerald-300 border-emerald-800/60';
  if (status === 'in_progress') return 'bg-violet-950/70 text-violet-300 border-violet-800/60';
  if (status === 'completed') return 'bg-emerald-950/70 text-emerald-300 border-emerald-800/60';
  if (status === 'rejected') return 'bg-rose-950/70 text-rose-300 border-rose-800/60';
  return 'bg-slate-800 text-slate-400 border-slate-700';
}

function typeClasses(type: string) {
  if (type === 'sunday') return 'bg-violet-950/70 text-violet-300';
  if (type === 'holiday') return 'bg-rose-950/70 text-rose-300';
  return 'bg-sky-950/70 text-sky-300';
}

export const OvertimeRequests: React.FC<{
  defaultQueue?: 'hr' | 'admin' | 'auto';
  workspace?: 'hr' | 'admin';
}> = ({ defaultQueue = 'auto', workspace }) => {
  const { isAdmin, isHR } = getAttendanceViewerRoles();
  const defaultStatus: 'all' | OvertimeStatus =
    defaultQueue === 'admin'
      ? 'pending_admin'
      : defaultQueue === 'hr'
      ? 'pending_finance'
      : isHR
      ? 'pending_finance'
      : isAdmin
      ? 'pending_admin'
      : 'all';
  const [statusFilter, setStatusFilter] = useState<'all' | OvertimeStatus>(defaultStatus);
  const [typeFilter, setTypeFilter] = useState<'all' | 'after_work' | 'sunday' | 'holiday'>('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<OvertimeListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listOvertimeRequests({
        status: statusFilter === 'all' ? undefined : statusFilter,
        overtime_type: typeFilter === 'all' ? undefined : typeFilter,
        search: search.trim() || undefined,
        workspace,
      });
      setData(res);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load overtime requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search, workspace]);

  useEffect(() => {
    load();
  }, [load]);

  const requests = data?.requests || [];
  const counts = data?.counts || {};
  const statusFilters = useMemo(() => {
    if (workspace === 'hr') {
      return STATUS_FILTERS.filter((filter) =>
        ['pending_finance', 'approved', 'rejected'].includes(filter.id)
      );
    }
    if (workspace === 'admin') {
      return STATUS_FILTERS.filter((filter) =>
        ['pending_admin', 'approved', 'in_progress', 'completed', 'rejected'].includes(filter.id)
      );
    }
    return STATUS_FILTERS;
  }, [workspace]);
  const total = useMemo(() => {
    if (statusFilter === 'all') {
      return (
        (counts.pending_admin || 0) +
        (counts.pending_finance || 0) +
        (counts.in_progress || 0) +
        (counts.approved || 0)
      );
    }
    return counts[statusFilter] || 0;
  }, [counts, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Timer className="h-4 w-4 text-violet-400" />
            Overtime Requests
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            HR verifies and adjusts hours/costs; Admin approves, then employees complete the work.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or order..."
              className="w-56 rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-9 pr-3 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-violet-500"
            />
          </div>
          <button
            onClick={load}
            className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            title="Refresh overtime requests"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-violet-400' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {statusFilters.map((filter) => {
          const count = filter.id !== 'all' ? counts[filter.id] || 0 : 0;
          const active = statusFilter === filter.id;
          return (
            <button
              key={filter.id}
              onClick={() => setStatusFilter(filter.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-violet-500 bg-violet-600 text-white'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {filter.label}
              {count > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${active ? 'bg-white/20' : 'bg-slate-800'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TYPE_FILTERS.map((filter) => {
          const active = typeFilter === filter.id;
          return (
            <button
              key={filter.id}
              onClick={() => setTypeFilter(filter.id)}
              className={`rounded-lg border px-2.5 py-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'border-violet-500 bg-violet-950/60 text-violet-300'
                  : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
              }`}
            >
              {filter.label}
            </button>
          );
        })}
        <span className="ml-auto text-[11px] text-slate-500">{total} active requests</span>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-800 bg-rose-950/60 p-3 text-xs text-rose-300">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        {loading && requests.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading overtime requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">
            <Timer className="mx-auto mb-2 h-8 w-8 opacity-40" />
            No overtime requests for this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {requests.map((request) => (
              <button
                key={request.id}
                onClick={() => setSelectedId(request.id)}
                className="flex w-full flex-col gap-3 p-4 text-left text-xs transition-colors hover:bg-slate-800/20 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100">{request.requester.name}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusClasses(request.status)}`}>
                      {request.status_label}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${typeClasses(request.overtime_type)}`}>
                      {request.overtime_type_label}
                    </span>
                    <span className="text-[11px] text-slate-500">#{request.id}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={11} /> {request.date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users size={11} /> {request.participant_count} employees
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} /> {request.requested_hours}h each
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Coins size={11} /> {request.cost_total.toLocaleString()} ETB
                    </span>
                    {request.order_reference && <span>Order: {request.order_reference}</span>}
                  </div>
                  <div className="line-clamp-1 text-[11px] italic text-slate-500">{request.description}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {request.can_review && (
                    <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-semibold text-slate-950">
                      Review request
                    </span>
                  )}
                  <ChevronRight size={16} className="text-slate-500" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <OvertimeReviewSheet
        requestId={selectedId}
        onClose={() => setSelectedId(null)}
        onChanged={load}
        workspace={workspace}
      />
    </div>
  );
};

export default OvertimeRequests;
