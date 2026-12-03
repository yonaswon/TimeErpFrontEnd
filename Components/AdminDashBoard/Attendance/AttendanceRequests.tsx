'use client';

import React, { useEffect, useState } from 'react';
import {
  FileText,
  AlertCircle,
  Search,
  RefreshCw,
} from 'lucide-react';
import api from '../../../api';
import { AttendanceEditRequest, RequestStatus } from './attendanceTypes';
import { RequestReviewModal } from './RequestReviewModal';
import { getAttendanceViewerRoles } from './attendanceUtils';

interface AttendanceRequestsProps {
  selectedPeriodId?: number | null;
  onRefreshSummary?: () => void;
  defaultQueue?: 'hr' | 'admin' | 'auto';
  workspace?: 'hr' | 'admin';
}

function statusLabel(status: RequestStatus) {
  if (status === 'pending') return 'Waiting on HR';
  if (status === 'finance_approved') return 'Waiting on Admin';
  if (status === 'approved') return 'Approved';
  if (status === 'rejected') return 'Rejected';
  return 'Cancelled';
}

export const AttendanceRequests: React.FC<AttendanceRequestsProps> = ({
  selectedPeriodId,
  onRefreshSummary,
  defaultQueue = 'auto',
  workspace,
}) => {
  const [requests, setRequests] = useState<AttendanceEditRequest[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isAdmin, isHR } = getAttendanceViewerRoles();
  const defaultFilter: RequestStatus | 'all' =
    defaultQueue === 'admin'
      ? 'finance_approved'
      : defaultQueue === 'hr'
      ? 'pending'
      : isHR
      ? 'pending'
      : isAdmin
      ? 'finance_approved'
      : 'pending';
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>(defaultFilter);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<AttendanceEditRequest | null>(null);

  const fetchRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      if (selectedPeriodId) params.period_id = selectedPeriodId;

      const resp = await api.get('/lead/attendance/requests/', { params });

      setRequests(resp.data.requests || []);
      setCounts(resp.data.counts || {});
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to load attendance requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [statusFilter, selectedPeriodId]);

  const filteredRequests = requests.filter((r) => {
    const q = searchTerm.toLowerCase();
    return (
      r.employee_name.toLowerCase().includes(q) ||
      r.zkt_user_id.toLowerCase().includes(q) ||
      (r.reason && r.reason.toLowerCase().includes(q))
    );
  });

  const canReview = (req: AttendanceEditRequest) => {
    if (workspace === 'hr') return req.status === 'pending' && isHR;
    if (workspace === 'admin') return req.status === 'finance_approved' && isAdmin;
    if (req.status === 'pending') return isHR;
    if (req.status === 'finance_approved') return isAdmin;
    return false;
  };

  const allFilters: { id: 'all' | RequestStatus; label: string; countKey?: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Waiting on HR', countKey: 'pending' },
    { id: 'finance_approved', label: 'Waiting on Admin', countKey: 'finance_approved' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
  ];
  const filters = allFilters.filter((filter) => {
    if (workspace === 'hr') {
      return ['pending', 'approved', 'rejected'].includes(filter.id);
    }
    if (workspace === 'admin') {
      return ['finance_approved', 'approved', 'rejected'].includes(filter.id);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                statusFilter === f.id
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {f.label}
              {f.countKey && (counts[f.countKey] || 0) > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-400/20 text-amber-300 rounded-full text-[10px]">
                  {counts[f.countKey]}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search request..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-full"
            />
          </div>
          <button
            onClick={fetchRequests}
            title="Refresh requests"
            className="p-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        {loading && requests.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs flex flex-col items-center justify-center">
            <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-emerald-500 mb-2" />
            Loading attendance edit requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-xs">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
            {statusFilter === 'all'
              ? 'No attendance edit requests found.'
              : statusFilter === 'pending'
              ? 'No attendance requests waiting on HR.'
              : statusFilter === 'finance_approved'
              ? 'No attendance requests waiting on Admin.'
              : statusFilter === 'approved'
              ? 'No approved attendance requests.'
              : statusFilter === 'rejected'
              ? 'No rejected attendance requests.'
              : 'No attendance edit requests found.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {filteredRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 hover:bg-slate-800/20 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-100 text-sm">{req.employee_name}</span>
                    <span className="text-slate-500 text-[11px] font-mono">ID: {req.zkt_user_id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                        req.status === 'pending'
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                          : req.status === 'finance_approved'
                          ? 'bg-sky-950/80 text-sky-300 border-sky-800/60'
                          : req.status === 'approved'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                          : req.status === 'rejected'
                          ? 'bg-rose-950/80 text-rose-300 border-rose-800/60'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {statusLabel(req.status)}
                      {req.status === 'rejected' ? ` (${req.penalty_minutes / 60}h)` : ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-400 text-[11px]">
                    <div>
                      <span className="text-slate-500">Date:</span>{' '}
                      <span className="text-slate-300 font-medium">{req.date}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Machine:</span>{' '}
                      <span className="text-slate-300 font-mono">
                        {req.original_check_in || '—'} → {req.original_check_out || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Requested:</span>{' '}
                      <span className="text-emerald-400 font-mono font-semibold">
                        {req.requested_check_in || '—'} → {req.requested_check_out || '—'}
                      </span>
                    </div>
                  </div>

                  {req.reason && (
                    <div className="text-slate-300 italic bg-slate-950/50 px-2.5 py-1.5 rounded-lg border border-slate-800/40 max-w-2xl">
                      "{req.reason}"
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setSelectedRequest(req)}
                    className={`px-4 py-2 text-xs rounded-xl transition-colors ${
                      canReview(req)
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold shadow-sm'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {canReview(req) ? 'Review' : 'View Details'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedRequest && (
        <RequestReviewModal
          isOpen={!!selectedRequest}
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onReviewed={() => {
            fetchRequests();
            if (onRefreshSummary) onRefreshSummary();
          }}
          canReview={canReview(selectedRequest)}
          stageLabel={statusLabel(selectedRequest.status)}
        />
      )}
    </div>
  );
};
