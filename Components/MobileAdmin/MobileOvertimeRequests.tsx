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
  Users,
} from 'lucide-react';
import { listOvertimeRequests } from '../AdminDashBoard/Attendance/overtimeApi';
import type { OvertimeListResponse, OvertimeRequest, OvertimeStatus } from '../AdminDashBoard/Attendance/overtimeTypes';
import OvertimeReviewSheet from '../AdminDashBoard/Attendance/OvertimeReviewSheet';

const STATUS_FILTERS: { id: 'all' | OvertimeStatus; label: string; countKey?: OvertimeStatus }[] = [
  { id: 'pending_admin', label: 'Waiting Admin', countKey: 'pending_admin' },
  { id: 'pending_finance', label: 'Waiting HR', countKey: 'pending_finance' },
  { id: 'approved', label: 'Approved', countKey: 'approved' },
  { id: 'in_progress', label: 'In Progress', countKey: 'in_progress' },
  { id: 'completed', label: 'Completed', countKey: 'completed' },
  { id: 'rejected', label: 'Rejected', countKey: 'rejected' },
  { id: 'all', label: 'All' },
];

const TYPE_FILTERS: { id: 'all' | 'after_work' | 'sunday' | 'holiday'; label: string }[] = [
  { id: 'all', label: 'All types' },
  { id: 'after_work', label: 'After Work' },
  { id: 'sunday', label: 'Sunday' },
  { id: 'holiday', label: 'Holiday' },
];

function statusClasses(status: OvertimeStatus) {
  if (status === 'pending_finance') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50';
  if (status === 'pending_admin') return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/50';
  if (status === 'approved') return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50';
  if (status === 'in_progress') return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900/50';
  if (status === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50';
  if (status === 'rejected') return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50';
  return 'bg-gray-50 text-gray-600 border-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';
}

function typeClasses(type: string) {
  if (type === 'sunday') return 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300';
  if (type === 'holiday') return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300';
  return 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300';
}

export default function MobileOvertimeRequests({
  initialStatus = 'pending_admin',
  workspace,
}: {
  initialStatus?: 'all' | OvertimeStatus;
  workspace?: 'hr' | 'admin';
}) {
  const [data, setData] = useState<OvertimeListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OvertimeStatus>(initialStatus);
  const [typeFilter, setTypeFilter] = useState<'all' | 'after_work' | 'sunday' | 'holiday'>('all');
  const [search, setSearch] = useState('');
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
  const totalOpen =
    workspace === 'hr'
      ? counts.pending_finance || 0
      : workspace === 'admin'
      ? counts.pending_admin || 0
      : (counts.pending_admin || 0) + (counts.pending_finance || 0);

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

  const filterLabel = useMemo(() => {
    const item = statusFilters.find((f) => f.id === statusFilter);
    return item?.label || 'Requests';
  }, [statusFilters, statusFilter]);

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Overtime Requests</h3>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            {totalOpen > 0 ? `${totalOpen} awaiting review` : 'HR → Admin → employee work'}
          </p>
        </div>
        <button
          onClick={load}
          className="rounded-xl border border-gray-200 bg-white p-2 text-gray-500 hover:bg-gray-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
          title="Refresh overtime requests"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search requester, employee, or order..."
          className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-xs text-gray-800 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {statusFilters.map((filter) => {
          const count = filter.countKey ? counts[filter.countKey] || 0 : 0;
          const active = statusFilter === filter.id;
          return (
            <button
              key={filter.id}
              onClick={() => setStatusFilter(filter.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-gray-200 bg-white text-gray-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {filter.label}
              {count > 0 && (
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[9px] ${active ? 'bg-white/25' : 'bg-gray-100 text-gray-600 dark:bg-zinc-700 dark:text-zinc-200'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TYPE_FILTERS.map((filter) => {
          const active = typeFilter === filter.id;
          return (
            <button
              key={filter.id}
              onClick={() => setTypeFilter(filter.id)}
              className={`shrink-0 rounded-full border px-3 py-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-gray-200 bg-white text-gray-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && requests.length === 0 ? (
        <div className="flex items-center justify-center py-14 text-xs text-gray-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading overtime requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 p-8 text-center dark:border-zinc-700">
          <Clock className="mx-auto mb-2 h-7 w-7 text-gray-300 dark:text-zinc-600" />
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">No overtime requests</p>
          <p className="mt-1 text-xs text-gray-400">{filterLabel} filter is empty.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {requests.map((request) => (
            <OvertimeRequestCard
              key={request.id}
              request={request}
              onOpen={() => setSelectedId(request.id)}
            />
          ))}
        </div>
      )}

      <OvertimeReviewSheet
        requestId={selectedId}
        onClose={() => setSelectedId(null)}
        onChanged={load}
        workspace={workspace}
      />
    </div>
  );
}

function OvertimeRequestCard({
  request,
  onOpen,
}: {
  request: OvertimeRequest;
  onOpen: () => void;
}) {
  const completed = request.progress.completed || 0;
  return (
    <button
      onClick={onOpen}
      className="w-full rounded-2xl border border-gray-100 bg-white p-3 text-left shadow-sm transition-colors hover:border-emerald-200 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-emerald-800"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-gray-900 dark:text-white">
            {request.requester.name}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1">
              <Calendar size={10} /> {request.date}
            </span>
            <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${typeClasses(request.overtime_type)}`}>
              {request.overtime_type_label}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users size={10} /> {request.participant_count}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${statusClasses(request.status)}`}>
            {request.status_label}
          </span>
          <ChevronRight size={14} className="text-gray-300 dark:text-zinc-500" />
        </div>
      </div>

      <div className="mt-2 flex items-center gap-3 text-[10px] text-gray-500 dark:text-gray-400">
        <span className="inline-flex items-center gap-1">
          <Clock size={10} /> {request.requested_hours}h requested
        </span>
        <span className="inline-flex items-center gap-1">
          <Coins size={10} /> {request.cost_total.toLocaleString()} ETB
        </span>
        {request.status === 'in_progress' || request.status === 'completed' ? (
          <span>{completed}/{request.participant_count} done</span>
        ) : null}
      </div>
    </button>
  );
}
