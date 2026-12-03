'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, ChevronRight, FileText, X, AlertCircle, Check, Timer, Users } from 'lucide-react';
import api from '@/api';
import {
  AttendanceEditRequest,
  AttendanceResponse,
  EmployeeStat,
} from '../AdminDashBoard/Attendance/attendanceTypes';
import {
  formatMinutesToHM,
  formatPenaltyEtb,
  formatZktLastSync,
} from '../AdminDashBoard/Attendance/attendanceUtils';
import MobileOvertimeRequests from './MobileOvertimeRequests';

export default function MobilePayrollAttendance() {
  const [view, setView] = useState<'attendance' | 'overtime'>('attendance');
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<EmployeeStat | null>(null);
  const [showRequests, setShowRequests] = useState(false);
  const [requests, setRequests] = useState<AttendanceEditRequest[]>([]);
  const [reviewing, setReviewing] = useState<AttendanceEditRequest | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/lead/attendance/manager-dashboard/');
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load payroll attendance');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const res = await api.get('/lead/attendance/requests/', {
        params: { status: 'finance_approved' },
      });
      setRequests(res.data.requests || []);
    } catch {
      setRequests([]);
    }
  }, []);

  useEffect(() => {
    load();
    loadRequests();
  }, [load, loadRequests]);

  const handleAdminApprove = async (req: AttendanceEditRequest, reject = false) => {
    setSaving(true);
    try {
      await api.post(`/lead/attendance/requests/${req.id}/review/`, {
        action: reject ? 'reject' : 'approve',
        note: note.trim(),
        penalty_minutes: reject ? 480 : undefined,
      });
      setReviewing(null);
      setNote('');
      await load();
      await loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Review failed');
    } finally {
      setSaving(false);
    }
  };

  const pendingAdmin = data?.totals?.pending_admin_requests || requests.length;
  const employees = data?.stats || [];

  return (
    <div className="px-4 pt-4 pb-8 space-y-4 text-left">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Payroll Attendance</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {data?.period?.ethiopian_label || data?.period?.label || 'No open period'}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 inline-flex items-center gap-1">
          <Clock size={12} />
          ZKT last synced: {formatZktLastSync(data?.zkt_last_synced_at)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-zinc-800">
        <button
          onClick={() => setView('attendance')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            view === 'attendance'
              ? 'bg-white text-gray-900 shadow-sm dark:bg-zinc-700 dark:text-white'
              : 'text-gray-500 dark:text-zinc-400'
          }`}
        >
          <Users size={13} /> Attendance
        </button>
        <button
          onClick={() => setView('overtime')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            view === 'overtime'
              ? 'bg-white text-gray-900 shadow-sm dark:bg-zinc-700 dark:text-white'
              : 'text-gray-500 dark:text-zinc-400'
          }`}
        >
          <Timer size={13} /> Overtime
        </button>
      </div>

      {error && (
        <div className="text-xs text-rose-500 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-xl flex gap-2">
          <AlertCircle size={14} />
          {error}
        </div>
      )}

      {view === 'overtime' && <MobileOvertimeRequests workspace="admin" />}

      {view === 'attendance' && pendingAdmin > 0 && (
        <button
          onClick={() => {
            setShowRequests(true);
            loadRequests();
          }}
          className="w-full flex items-center justify-between p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800"
        >
          <span className="text-sm font-medium text-amber-800 dark:text-amber-200 inline-flex items-center gap-2">
            <FileText size={16} />
            {pendingAdmin} waiting on Admin
          </span>
          <ChevronRight size={16} className="text-amber-500" />
        </button>
      )}

      {view === 'attendance' && (loading && !data ? (
        <div className="py-16 text-center text-sm text-gray-400">Loading…</div>
      ) : (
        <div className="space-y-2">
          {employees.map((emp) => (
            <button
              key={emp.zkt_user_id}
              onClick={() => setSelected(emp)}
              className="w-full text-left p-3 rounded-xl bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-gray-900 dark:text-white">{emp.name}</div>
                  <div className="text-[11px] text-gray-500">
                    {emp.working_days}d present · {emp.absent_days}d absent
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-rose-500">
                    −{(emp.penalty_hours || 0).toFixed(1)}h
                  </div>
                  <div className="text-[11px] text-gray-500">
                    {emp.salary_configured ? formatPenaltyEtb(emp.penalty_amount) : 'No salary'}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      ))}

      {view === 'attendance' && selected && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" onClick={() => setSelected(null)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="relative bg-white dark:bg-zinc-900 rounded-t-2xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 pt-4 pb-3 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm text-gray-900 dark:text-white">{selected.name}</div>
                <div className="text-[11px] text-gray-500">
                  {selected.salary_configured
                    ? `${selected.hourly_rate?.toFixed(2)} ETB/hr · ${formatPenaltyEtb(selected.penalty_amount)}`
                    : 'Set salary on desktop Payroll'}
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="p-1">
                <X size={16} className="text-gray-400" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 space-y-2 pb-8">
              {selected.daily_logs.map((log) => (
                <div
                  key={log.date_iso || log.date}
                  className="text-xs flex justify-between gap-2 border-b border-gray-100 dark:border-zinc-800 pb-2"
                >
                  <div>
                    <div className="font-medium text-gray-800 dark:text-gray-200">{log.date}</div>
                    <div className="text-gray-500 font-mono">
                      {log.check_in || '—'} → {log.check_out || '—'}
                    </div>
                  </div>
                  <div className="text-right text-rose-500">
                    {(log.penalty_minutes || 0) > 0 ? `−${formatMinutesToHM(log.penalty_minutes || 0)}` : '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === 'attendance' && showRequests && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" onClick={() => setShowRequests(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="relative bg-white dark:bg-zinc-900 rounded-t-2xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 pt-4 pb-3 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
              <div className="font-semibold text-sm">Waiting on Admin</div>
              <button onClick={() => setShowRequests(false)} className="p-1">
                <X size={16} className="text-gray-400" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 space-y-3 pb-8">
              {requests.length === 0 ? (
                <p className="text-sm text-gray-500">No requests waiting.</p>
              ) : (
                requests.map((req) => (
                  <div key={req.id} className="p-3 rounded-xl border border-gray-100 dark:border-zinc-800 space-y-2">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{req.employee_name}</div>
                    <div className="text-[11px] text-gray-500">{req.date}</div>
                    <div className="text-xs font-mono">
                      {(req.finance_check_in || req.requested_check_in) || '—'} →{' '}
                      {(req.finance_check_out || req.requested_check_out) || '—'}
                    </div>
                    {req.reason && <p className="text-xs italic text-gray-600 dark:text-gray-400">&ldquo;{req.reason}&rdquo;</p>}
                    {reviewing?.id === req.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          rows={2}
                          placeholder="Note (optional)"
                          className="w-full text-xs p-2 rounded-lg border dark:bg-zinc-800 dark:border-zinc-700"
                        />
                        <div className="flex gap-2">
                          <button
                            disabled={saving}
                            onClick={() => handleAdminApprove(req, false)}
                            className="flex-1 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Check size={12} /> Record
                          </button>
                          <button
                            disabled={saving}
                            onClick={() => handleAdminApprove(req, true)}
                            className="flex-1 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setReviewing(req)}
                        className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Review
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
