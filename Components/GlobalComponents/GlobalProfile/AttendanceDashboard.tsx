'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Truck,
  Send,
  FileText,
  AlertCircle,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import api from '../../../api';
import { SelfAttendanceResponse, DailyLog, AttendanceEditRequest } from '../../AdminDashBoard/Attendance/attendanceTypes';
import { formatMinutesToHM, formatPenaltyEtb, formatZktLastSync } from '../../AdminDashBoard/Attendance/attendanceUtils';
import { SelfAttendanceRequestModal } from './SelfAttendanceRequestModal';
import AttendancePhotoCard from '../../AttendanceCamera/AttendancePhotoCard';

interface AttendanceDashboardProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AttendanceDashboard({ isOpen, onClose }: AttendanceDashboardProps) {
  const [data, setData] = useState<SelfAttendanceResponse | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Edit request modal
  const [requestTarget, setRequestTarget] = useState<DailyLog | null>(null);

  const fetchSelfAttendance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = {};
      if (selectedPeriodId) params.period_id = selectedPeriodId;

      const res = await api.get('/lead/attendance/me/', { params });
      setData(res.data);

      if (res.data?.period?.id && !selectedPeriodId) {
        setSelectedPeriodId(res.data.period.id);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch personal attendance.');
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodId]);

  useEffect(() => {
    if (isOpen) {
      fetchSelfAttendance();
    }
  }, [isOpen, fetchSelfAttendance]);

  if (!isOpen) return null;

  const employee = data?.employee;
  const summary = data?.summary;
  const period = data?.period;
  const periods = data?.periods || [];
  const dailyLogs = data?.daily_logs || [];
  const requests = data?.requests || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-xs">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <span>My Attendance</span>
                {employee?.is_assembly_team && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold bg-sky-950 text-sky-400 border border-sky-800/60">
                    <Truck className="w-2.5 h-2.5" /> Assembly Team
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-400">
                {employee ? employee.name : 'Personal Biometric Attendance Records'}
                {' · '}ZKT last synced: {formatZktLastSync(data?.zkt_last_synced_at)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {data?.connected && (
            <AttendancePhotoCard onChanged={fetchSelfAttendance} />
          )}

          {/* Not Connected State */}
          {data && !data.connected && (
            <div className="py-12 px-4 text-center space-y-3 bg-slate-950/60 border border-slate-800 rounded-2xl">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-100">Attendance Account Not Connected</h3>
                <p className="text-slate-400 text-[11px] max-w-xs mx-auto">
                  Your Telegram account is not yet connected to a fingerprint biometric user profile in the ERP system.
                </p>
              </div>
              <div className="pt-2">
                <p className="text-[11px] text-emerald-400/90 font-medium">
                  Please ask HR or Admin to connect your account in the Attendance Team settings.
                </p>
              </div>
            </div>
          )}

          {/* Connected View */}
          {data && data.connected && (
            <>
              {/* Period Selector Card */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-slate-300">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span className="font-semibold text-xs text-slate-200">
                    {period?.ethiopian_label || period?.label || 'Select Period'}
                  </span>
                </div>
                {periods.length > 1 && (
                  <select
                    value={selectedPeriodId ?? ''}
                    onChange={(e) => setSelectedPeriodId(Number(e.target.value))}
                    className="px-2 py-1 bg-slate-900 border border-slate-800 rounded-lg text-slate-200 text-xs focus:outline-none"
                  >
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ethiopian_label || p.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Summary KPIs */}
              {summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-0.5">
                      Present Days
                    </span>
                    <span className="text-lg font-bold text-emerald-400">{summary.working_days}d</span>
                  </div>

                  <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-0.5">
                      Absent Days
                    </span>
                    <span className={`text-lg font-bold ${summary.absent_days > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                      {summary.absent_days}d
                    </span>
                  </div>

                  <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-0.5">
                      Total Delay
                    </span>
                    <span className="text-lg font-bold text-amber-400">
                      {formatMinutesToHM(summary.total_delay_minutes)}
                    </span>
                  </div>

                  <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-0.5">
                      Penalty Hours
                    </span>
                    <span className={`text-lg font-bold ${summary.penalty_hours > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                      {summary.penalty_hours > 0 ? `−${summary.penalty_hours.toFixed(1)}h` : '0h'}
                    </span>
                    <span className="block text-[10px] text-rose-300/80 mt-0.5">
                      {summary.salary_configured
                        ? formatPenaltyEtb(summary.penalty_amount)
                        : 'Salary not set'}
                    </span>
                  </div>
                </div>
              )}

              {summary?.salary_configured && (
                <p className="text-[11px] text-slate-500 px-1">
                  Rate: salary / 30 / 8 = {summary.hourly_rate?.toFixed(2)} ETB/hr ·{' '}
                  {summary.minute_rate?.toFixed(4)} ETB/min from period start.
                </p>
              )}

              {/* Daily Records List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-slate-300 font-semibold px-1">
                  <span>Daily Attendance Logs</span>
                  <span className="text-[11px] text-slate-500 font-normal">{dailyLogs.length} days</span>
                </div>

                <div className="space-y-2">
                  {dailyLogs.length === 0 ? (
                    <div className="py-8 text-center text-slate-500">
                      No logs recorded for this period yet.
                    </div>
                  ) : (
                    dailyLogs.map((log, idx) => {
                      const isAbsent = log.absent;
                      const hasIn = log.check_in && log.check_in !== 'Missed' && log.check_in !== 'Absent';
                      const hasOut = log.check_out && log.check_out !== 'Missed' && log.check_out !== 'Absent';
                      const canRequest =
                        !log.is_sunday &&
                        !log.is_holiday &&
                        !log.is_leave &&
                        (log.missed_in || log.missed_out || log.absent);

                      return (
                        <div
                          key={idx}
                          className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3 flex items-center justify-between gap-3 hover:bg-slate-800/20 transition-colors"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-200">{log.date}</span>
                              {log.ethiopian_date && (
                                <span className="text-[10px] text-slate-400">
                                  ({log.ethiopian_date})
                                </span>
                              )}
                              {log.is_sunday && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-800 text-slate-400">
                                  Sunday
                                </span>
                              )}
                              {log.is_holiday && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-blue-950 text-blue-400">
                                  Holiday
                                </span>
                              )}
                              {log.is_leave && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-purple-950 text-purple-400">
                                  Leave
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 text-slate-300 font-mono text-[11px]">
                              <div>
                                <span className="text-slate-500 text-[10px] font-sans mr-1">In:</span>
                                {hasIn ? (
                                  <span className="text-emerald-400 font-semibold">{log.check_in}</span>
                                ) : (
                                  <span className="text-slate-500">Not touched</span>
                                )}
                              </div>
                              <div>
                                <span className="text-slate-500 text-[10px] font-sans mr-1">Out:</span>
                                {log.auto_checkout ? (
                                  <span className="text-sky-400 font-semibold">
                                    05:30 PM <span className="text-[9px] font-sans">(Auto)</span>
                                  </span>
                                ) : hasOut ? (
                                  <span className="text-emerald-400 font-semibold">{log.check_out}</span>
                                ) : (
                                  <span className="text-slate-500">Not touched</span>
                                )}
                              </div>
                            </div>

                            {/* Delay & Penalty badges */}
                            <div className="flex items-center gap-2 pt-0.5">
                              {(log.delay_minutes || 0) > 0 && (
                                <span className="text-[10px] text-amber-400 font-medium">
                                  Delay: −{formatMinutesToHM(log.delay_minutes || 0)}
                                </span>
                              )}
                              {(log.penalty_minutes || 0) > 0 && (
                                <span className="text-[10px] text-rose-400 font-medium">
                                  Penalty: −{formatMinutesToHM(log.penalty_minutes || 0)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action / Request Status */}
                          <div className="shrink-0 text-right">
                            {log.request ? (
                              <span
                                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                                  log.request.status === 'pending'
                                    ? 'bg-amber-950 text-amber-300 border-amber-800'
                                    : log.request.status === 'finance_approved'
                                    ? 'bg-sky-950 text-sky-300 border-sky-800'
                                    : log.request.status === 'approved'
                                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                    : 'bg-rose-950 text-rose-300 border-rose-800'
                                }`}
                              >
                                {log.request.status === 'pending'
                                  ? 'Pending HR'
                                  : log.request.status === 'finance_approved'
                                  ? 'Pending Admin'
                                  : log.request.status === 'approved'
                                  ? 'Req Approved'
                                  : 'Req Rejected'}
                              </span>
                            ) : canRequest ? (
                              <button
                                onClick={() => setRequestTarget(log)}
                                className="px-2.5 py-1.5 bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-slate-300 rounded-lg text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                              >
                                <Send className="w-3 h-3" />
                                <span>Request Edit</span>
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Request Modal */}
        {requestTarget && (
          <SelfAttendanceRequestModal
            isOpen={!!requestTarget}
            dateIso={requestTarget.date_iso || requestTarget.date}
            displayDate={requestTarget.date}
            originalIn={requestTarget.check_in}
            originalOut={requestTarget.check_out}
            onClose={() => setRequestTarget(null)}
            onSubmitted={() => {
              setRequestTarget(null);
              fetchSelfAttendance();
            }}
          />
        )}
      </div>
    </div>
  );
}
