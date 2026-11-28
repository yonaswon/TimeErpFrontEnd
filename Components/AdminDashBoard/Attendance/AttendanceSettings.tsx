'use client';

import React, { useState } from 'react';
import api from '../../../api';
import {
  Calendar,
  Play,
  Square,
  RotateCcw,
  Clock,
  ShieldAlert,
  Truck,
  CheckCircle2,
  AlertTriangle,
  History,
  Sparkles,
} from 'lucide-react';
import { AttendancePeriod } from './attendanceTypes';
import {
  ETHIOPIAN_MONTHS,
  getMonthBounds,
  dualRangeLabel,
} from '../../../lib/ethiopianCalendar';

function localIsoDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return localIsoDate(dt);
}

interface AttendanceSettingsProps {
  periods: AttendancePeriod[];
  openPeriod: AttendancePeriod | null;
  onRefreshPeriods: () => void;
  pendingRequestsCount?: number;
}

export const AttendanceSettings: React.FC<AttendanceSettingsProps> = ({
  periods,
  openPeriod,
  onRefreshPeriods,
  pendingRequestsCount = 0,
}) => {
  // Start Period Modal State
  const [showStartModal, setShowStartModal] = useState(false);
  const [startMode, setStartMode] = useState<'ethiopian' | 'custom' | 'cycle'>('cycle');
  const [ethYear, setEthYear] = useState<number>(2019);
  const [ethMonth, setEthMonth] = useState<number>(1);
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [cycleStart, setCycleStart] = useState<string>(localIsoDate());
  const [startLoading, setStartLoading] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // End Period Modal State
  const [showEndModal, setShowEndModal] = useState(false);
  const [endDateInput, setEndDateInput] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [endLoading, setEndLoading] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  // Reopen State
  const [reopenLoading, setReopenLoading] = useState<number | null>(null);

  // Calculated preview for start modal
  const previewRange = React.useMemo(() => {
    try {
      if (startMode === 'ethiopian') {
        const bounds = getMonthBounds(ethYear, ethMonth);
        return {
          start: bounds.startDateIso,
          end: bounds.endDateIso,
          label: dualRangeLabel(bounds.startDateIso, bounds.endDateIso),
        };
      }
      if (startMode === 'cycle' && cycleStart) {
        const endIso = addDaysIso(cycleStart, 29);
        if (endIso) {
          return {
            start: cycleStart,
            end: endIso,
            label: dualRangeLabel(cycleStart, endIso),
          };
        }
      }
      if (startMode === 'custom' && customStart && customEnd) {
        return {
          start: customStart,
          end: customEnd,
          label: dualRangeLabel(customStart, customEnd),
        };
      }
    } catch {
      return null;
    }
    return null;
  }, [startMode, ethYear, ethMonth, customStart, customEnd, cycleStart]);

  const handleStartPeriod = async () => {
    setStartLoading(true);
    setStartError(null);

    try {
      let payload: any = {};
      if (startMode === 'ethiopian') {
        payload = { ethiopian_year: ethYear, ethiopian_month: ethMonth };
      } else if (startMode === 'cycle') {
        payload = { start_date: cycleStart, days: 30 };
      } else {
        payload = { start_date: customStart, end_date: customEnd };
      }

      await api.post('/lead/attendance/periods/', payload);
      setShowStartModal(false);
      onRefreshPeriods();
    } catch (err: any) {
      setStartError(
        err.response?.data?.error || err.message || 'Failed to start attendance period.'
      );
    } finally {
      setStartLoading(false);
    }
  };

  const handleEndPeriod = async () => {
    if (!openPeriod) return;
    setEndLoading(true);
    setEndError(null);

    try {
      await api.post(`/lead/attendance/periods/${openPeriod.id}/end/`, {
        end_date: endDateInput,
      });

      setShowEndModal(false);
      onRefreshPeriods();
    } catch (err: any) {
      setEndError(
        err.response?.data?.error || err.message || 'Failed to end attendance period.'
      );
    } finally {
      setEndLoading(false);
    }
  };

  const handleEditRange = async () => {
    if (!openPeriod) return;
    setEditLoading(true);
    setEditError(null);
    try {
      await api.post(`/lead/attendance/periods/${openPeriod.id}/update/`, {
        start_date: editStart,
        end_date: editEnd,
      });
      setShowEditModal(false);
      onRefreshPeriods();
    } catch (err: any) {
      setEditError(err.response?.data?.error || err.message || 'Failed to update period range.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleReopenPeriod = async (periodId: number) => {
    if (!confirm('Reopen this closed attendance period? Calculations will become live and editable again.')) {
      return;
    }
    setReopenLoading(periodId);
    try {
      await api.post(`/lead/attendance/periods/${periodId}/reopen/`, {});
      onRefreshPeriods();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to reopen period');
    } finally {
      setReopenLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Period Status Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Active Attendance Period</h3>
              {openPeriod ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                  OPEN
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400">
                  NO ACTIVE PERIOD
                </span>
              )}
            </div>
            {openPeriod ? (
              <div className="mt-1 space-y-0.5">
                <div className="text-base font-bold text-slate-100">
                  {openPeriod.ethiopian_label || openPeriod.label}
                </div>
                <div className="text-xs text-slate-400">
                  {openPeriod.start_date} → {openPeriod.end_date || 'Open'} • counts from start date through today (30-day cycle)
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 mt-1">
                No open period active. Start a period to track monthly attendance and accept employee edit requests.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {openPeriod ? (
              <>
                <button
                  onClick={() => {
                    setEditError(null);
                    setEditStart(openPeriod.start_date);
                    setEditEnd(openPeriod.end_date || addDaysIso(openPeriod.start_date, 29));
                    setShowEditModal(true);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-colors border border-slate-700 flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Edit Range</span>
                </button>
                <button
                  onClick={() => {
                    setEndError(null);
                    setShowEndModal(true);
                  }}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>End Period</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setStartError(null);
                  setCycleStart(localIsoDate());
                  setShowStartModal(true);
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start New Period</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* System Attendance Rules Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-1.5">
          <div className="flex items-center gap-2 text-slate-300 font-semibold">
            <Clock className="w-4 h-4 text-emerald-400" />
            <span>Standard Working Hours</span>
          </div>
          <p className="text-slate-400">
            Work shifts are defined from <span className="text-slate-200 font-medium">08:30 AM to 05:30 PM (EAT)</span>. Morning delays start calculating after 08:30.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-1.5">
          <div className="flex items-center gap-2 text-slate-300 font-semibold">
            <Truck className="w-4 h-4 text-sky-400" />
            <span>Assembly & Delivery Policy</span>
          </div>
          <p className="text-slate-400">
            Staff flagged as Assembly Team automatically receive a <span className="text-slate-200 font-medium">05:30 PM checkout</span> once any punch is recorded that day (0 early-leave penalty).
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-1.5">
          <div className="flex items-center gap-2 text-slate-300 font-semibold">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Absence & Rejection Penalties</span>
          </div>
          <p className="text-slate-400">
            Days with zero punches or rejected requests default to an <span className="text-slate-200 font-medium">8-hour penalty (480 min)</span>, adjustable upon review.
          </p>
        </div>
      </div>

      {/* Period History Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-100">Period History & Saved Snapshots</h3>
          </div>
          <span className="text-xs text-slate-500">{periods.length} total periods</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-medium">
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4">Date Range</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Closed Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {periods.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No periods created yet.
                  </td>
                </tr>
              ) : (
                periods.map((p, idx) => {
                  const isLatestClosed =
                    p.status === 'closed' &&
                    periods.filter((x) => x.status === 'closed')[0]?.id === p.id &&
                    !openPeriod;

                  return (
                    <tr key={p.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-200">
                          {p.ethiopian_label || p.label}
                        </div>
                        <div className="text-[11px] text-slate-500">Period #{p.id}</div>
                      </td>

                      <td className="py-3 px-4 text-slate-300 font-mono text-[11px]">
                        {p.start_date} → {p.end_date || 'Open'}
                      </td>

                      <td className="py-3 px-4">
                        {p.status === 'open' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                            OPEN
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-400">
                            FROZEN SNAPSHOT
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-400 text-[11px]">
                        {p.closed_at ? p.closed_at.split('T')[0] : '—'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {isLatestClosed && (
                          <button
                            onClick={() => handleReopenPeriod(p.id)}
                            disabled={reopenLoading === p.id}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{reopenLoading === p.id ? 'Reopening...' : 'Reopen'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Start Period Modal */}
      {showStartModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-400 fill-current" />
                <h3 className="text-sm font-semibold text-slate-100">Start Attendance Period</h3>
              </div>
              <button
                onClick={() => setShowStartModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            {startError && (
              <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300">
                {startError}
              </div>
            )}

            {/* Mode selection */}
            <div>
              <label className="block text-slate-400 font-medium mb-1.5">Period Type</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setStartMode('ethiopian')}
                  className={`py-2 px-2.5 rounded-xl border text-center font-medium transition-all ${
                    startMode === 'ethiopian'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  Ethiopian Month
                </button>
                <button
                  type="button"
                  onClick={() => setStartMode('cycle')}
                  className={`py-2 px-2.5 rounded-xl border text-center font-medium transition-all ${
                    startMode === 'cycle'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  30-Day Cycle
                </button>
                <button
                  type="button"
                  onClick={() => setStartMode('custom')}
                  className={`py-2 px-2.5 rounded-xl border text-center font-medium transition-all ${
                    startMode === 'custom'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  Custom Range
                </button>
              </div>
            </div>

            {/* Mode Specific Inputs */}
            {startMode === 'ethiopian' && (
              <div className="grid grid-cols-2 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <label className="block text-slate-400 mb-1">Ethiopian Year</label>
                  <select
                    value={ethYear}
                    onChange={(e) => setEthYear(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                  >
                    {[2018, 2019, 2020].map((y) => (
                      <option key={y} value={y}>
                        {y} EC
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ethiopian Month</label>
                  <select
                    value={ethMonth}
                    onChange={(e) => setEthMonth(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                  >
                    {ETHIOPIAN_MONTHS.map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m} (M{idx + 1})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {startMode === 'cycle' && (
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
                <label className="block text-slate-400">Start Date</label>
                <input
                  type="date"
                  value={cycleStart}
                  onChange={(e) => setCycleStart(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                />
                <p className="text-[11px] text-slate-500">
                  Pick the day counting should begin (even mid-month). The period runs 30 days from that start.
                </p>
              </div>
            )}

            {startMode === 'custom' && (
              <div className="grid grid-cols-2 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <label className="block text-slate-400 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">End Date</label>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                  />
                </div>
              </div>
            )}

            {/* Live Range Preview */}
            {previewRange && (
              <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl space-y-1">
                <div className="text-emerald-400 font-medium flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Computed Range Preview:</span>
                </div>
                <div className="text-slate-200 font-semibold">{previewRange.label}</div>
                <div className="text-[11px] text-slate-400 font-mono">
                  {previewRange.start} → {previewRange.end}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowStartModal(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartPeriod}
                disabled={!previewRange || startLoading}
                className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-semibold rounded-lg shadow-sm"
              >
                {startLoading ? 'Starting...' : 'Confirm & Open Period'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End Period Confirmation Modal */}
      {showEndModal && openPeriod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Square className="w-4 h-4 text-rose-400 fill-current" />
                <h3 className="text-sm font-semibold text-slate-100">End & Freeze Attendance Period</h3>
              </div>
              <button
                onClick={() => setShowEndModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            {endError && (
              <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300">
                {endError}
              </div>
            )}

            {pendingRequestsCount > 0 && (
              <div className="p-3 bg-amber-950/60 border border-amber-800 rounded-xl text-amber-300 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Warning: {pendingRequestsCount} Pending Edit Request(s)</span>
                </div>
                <p className="text-[11px] text-amber-300/80">
                  You must resolve or review all pending requests before closing this period.
                </p>
              </div>
            )}

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
              <label className="block text-slate-400 font-medium">Period End Date</label>
              <input
                type="date"
                value={endDateInput}
                onChange={(e) => setEndDateInput(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
              />
              <p className="text-[11px] text-slate-500">
                Ending the period calculates and freezes attendance statistics for accounting and payroll.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowEndModal(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEndPeriod}
                disabled={endLoading}
                className="px-4 py-1.5 bg-rose-500 hover:bg-rose-400 text-white font-semibold rounded-lg shadow-sm"
              >
                {endLoading ? 'Closing...' : 'Close & Freeze Period'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && openPeriod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-100">Edit Period Range</h3>
              </div>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-200">
                ✕
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300">{editError}</div>
            )}

            <div className="grid grid-cols-2 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
              <div>
                <label className="block text-slate-400 mb-1">Start Date</label>
                <input
                  type="date"
                  value={editStart}
                  onChange={(e) => {
                    setEditStart(e.target.value);
                    if (e.target.value) setEditEnd(addDaysIso(e.target.value, 29));
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">End Date</label>
                <input
                  type="date"
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Changing the start date sets a new 30-day window. You can still adjust the end date if needed. Live totals count from the start date through today.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEditRange}
                disabled={!editStart || !editEnd || editLoading}
                className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-semibold rounded-lg shadow-sm"
              >
                {editLoading ? 'Saving...' : 'Save Range'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
