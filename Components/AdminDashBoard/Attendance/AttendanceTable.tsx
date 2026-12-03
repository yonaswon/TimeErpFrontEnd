'use client';

import React, { useState, useMemo } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Umbrella,
  BookOpen,
  X,
  Download,
  Search,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  UserMinus,
  CheckCircle2,
  XCircle,
  Truck,
  FileText,
  Camera,
} from 'lucide-react';
import {
  EmployeeStat,
  HolidaySet,
  DayExemptionMap,
  DayExemption,
  EditTarget,
} from './attendanceTypes';
import {
  isDayExempted,
  formatPenaltyMinutes,
  calculateExpectedHoursFromLogs,
  formatMinutesToHM,
} from './attendanceUtils';
import EditPunchModal from './EditPunchModal';
import api from '../../../api';

interface AttendanceTableProps {
  employees: EmployeeStat[];
  holidays: HolidaySet;
  exemptions: DayExemptionMap;
  onSetExemption: (employeeId: string, date: string, type: DayExemption | null) => void;
  onExport: () => void;
  onHideEmployee: (employeeId: string) => void;
  onSavePunch?: (
    employeeId: string,
    date: string,
    field: 'check_in' | 'check_out',
    time24: string,
  ) => void;
}

const LUNCH_OUT = '07:00 AM';
const LUNCH_IN = '08:00 AM';

const TH: React.CSSProperties = {
  padding: '8px 10px',
  textAlign: 'left',
  fontSize: 10,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--admin-text-secondary)',
  borderBottom: '2px solid var(--admin-border)',
  whiteSpace: 'nowrap',
  background: 'var(--admin-bg)',
};

export default function AttendanceTable({
  employees,
  holidays,
  exemptions,
  onSetExemption,
  onExport,
  onHideEmployee,
  onSavePunch,
}: AttendanceTableProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    employees.forEach((e) => {
      init[e.zkt_user_id] = true;
    });
    return init;
  });
  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [photoViewer, setPhotoViewer] = useState<EmployeeStat['daily_logs'][number] | null>(null);

  const toggle = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));
  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    employees.forEach((e) => {
      next[e.zkt_user_id] = true;
    });
    setCollapsed(next);
  };
  const expandAll = () => {
    const next: Record<string, boolean> = {};
    employees.forEach((e) => {
      next[e.zkt_user_id] = false;
    });
    setCollapsed(next);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.zkt_user_id.toLowerCase().includes(q) ||
        (e.telegram_username && e.telegram_username.toLowerCase().includes(q))
    );
  }, [employees, search]);

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            size={13}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--admin-text-secondary)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            placeholder="Search employee…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl text-sm outline-none"
            style={{
              height: 36,
              paddingLeft: 30,
              paddingRight: 12,
              background: 'var(--admin-card)',
              border: '1px solid var(--admin-border)',
              color: 'var(--admin-text)',
            }}
          />
        </div>
        <button
          onClick={collapseAll}
          className="flex items-center gap-1.5 rounded-xl text-xs font-semibold"
          style={{
            padding: '7px 14px',
            background: 'var(--admin-bg)',
            border: '1px solid var(--admin-border)',
            color: 'var(--admin-text-secondary)',
            cursor: 'pointer',
          }}
        >
          <ChevronsDownUp size={13} />
          Collapse All
        </button>
        <button
          onClick={expandAll}
          className="flex items-center gap-1.5 rounded-xl text-xs font-semibold"
          style={{
            padding: '7px 14px',
            background: 'var(--admin-bg)',
            border: '1px solid var(--admin-border)',
            color: 'var(--admin-text-secondary)',
            cursor: 'pointer',
          }}
        >
          <ChevronsUpDown size={13} />
          Expand All
        </button>
        <div style={{ flex: 1 }} />
        <button
          onClick={onExport}
          className="flex items-center gap-2 rounded-xl text-sm font-semibold shadow-sm"
          style={{
            padding: '8px 18px',
            background: 'var(--admin-primary, #2563EB)',
            color: '#fff',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <Download size={14} />
          Export Excel
        </button>
      </div>

      {/* Table */}
      <div
        className="rounded-2xl border overflow-hidden shadow-sm"
        style={{ background: 'var(--admin-card)', borderColor: 'var(--admin-border)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse" style={{ minWidth: 1050, fontSize: 12 }}>
            <thead>
              <tr>
                <th style={{ ...TH, width: 220 }}>Date / Period</th>
                <th style={{ ...TH, width: 120 }}>Time In</th>
                <th style={{ ...TH, width: 90 }}>Lunch Out</th>
                <th style={{ ...TH, width: 90 }}>Lunch In</th>
                <th style={{ ...TH, width: 130 }}>Time Out</th>
                <th style={{ ...TH, width: 95 }}>Morning Delay</th>
                <th style={{ ...TH, width: 95 }}>Early Leave</th>
                <th style={{ ...TH, width: 110 }}>Day Penalty</th>
                <th style={{ ...TH, width: 120 }}>Status</th>
                <th style={{ ...TH, width: 90 }}>Exemption</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => {
                const isCollapsed = collapsed[emp.zkt_user_id] ?? true;
                const logs = emp.daily_logs || [];
                const totalPenaltyHours =
                  typeof emp.penalty_hours === 'number'
                    ? emp.penalty_hours
                    : logs.reduce((acc, l) => acc + (l.penalty_minutes || 0), 0) / 60;
                const expectedHours =
                  typeof emp.expected_hours === 'number'
                    ? emp.expected_hours
                    : calculateExpectedHoursFromLogs(logs, emp.zkt_user_id, holidays, exemptions);

                return (
                  <React.Fragment key={emp.zkt_user_id}>
                    {/* ── Employee summary row ── */}
                    <tr
                      style={{
                        background: 'var(--admin-bg)',
                        borderTop: '2px solid var(--admin-border)',
                        borderBottom: isCollapsed
                          ? '1px solid var(--admin-border)'
                          : '2px solid var(--admin-border)',
                        cursor: 'pointer',
                      }}
                      onClick={() => toggle(emp.zkt_user_id)}
                    >
                      <td colSpan={2} style={{ padding: '10px 14px' }}>
                        <div className="flex items-center gap-2">
                          <span style={{ color: 'var(--admin-text-secondary)' }}>
                            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                style={{
                                  fontWeight: 700,
                                  fontSize: 13,
                                  color: 'var(--admin-text)',
                                }}
                              >
                                {emp.name || `User #${emp.zkt_user_id}`}
                              </span>
                              {emp.is_assembly_team && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10px] bg-sky-950/80 text-sky-400 border border-sky-800/60 rounded">
                                  <Truck className="w-2.5 h-2.5" /> Assembly
                                </span>
                              )}
                              {emp.attendance_mode === 'photo' && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10px] bg-violet-950/80 text-violet-300 border border-violet-800/60 rounded">
                                  <Camera className="w-2.5 h-2.5" /> Photo attendance
                                </span>
                              )}
                              {emp.connected ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  <span>@{emp.connected_user?.username || emp.telegram_username}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-950/60 text-amber-400 border border-amber-800/50">
                                  <XCircle className="w-2.5 h-2.5" />
                                  <span>Not Connected</span>
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                fontSize: 11,
                                color: 'var(--admin-text-secondary)',
                              }}
                            >
                              Biometric ID: {emp.zkt_user_id}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td colSpan={3} style={{ padding: '10px 8px' }}>
                        <div className="flex items-center gap-3 text-xs">
                          <span style={{ color: 'var(--admin-text-secondary)' }}>
                            Present:{' '}
                            <strong style={{ color: 'var(--admin-success, #16A34A)' }}>
                              {emp.working_days}d
                            </strong>
                          </span>
                          <span style={{ color: 'var(--admin-text-secondary)' }}>
                            Absent:{' '}
                            <strong
                              style={{
                                color:
                                  emp.absent_days > 0
                                    ? 'var(--admin-danger, #DC2626)'
                                    : 'var(--admin-text-secondary)',
                              }}
                            >
                              {emp.absent_days}d
                            </strong>
                          </span>
                          {(emp.total_delay_minutes || 0) > 0 && (
                            <span style={{ color: 'var(--admin-text-secondary)' }}>
                              Delay:{' '}
                              <strong style={{ color: 'var(--admin-warning, #F59E0B)' }}>
                                {formatMinutesToHM(emp.total_delay_minutes || 0)}
                              </strong>
                            </span>
                          )}
                        </div>
                      </td>

                      <td colSpan={3} style={{ padding: '10px 8px' }}>
                        <div className="flex items-center gap-3 text-xs">
                          <span style={{ color: 'var(--admin-text-secondary)' }}>
                            Hours:{' '}
                            <strong style={{ color: 'var(--admin-text)' }}>
                              {emp.total_hours.toFixed(1)}h
                            </strong>
                            <span style={{ opacity: 0.6 }}> / {expectedHours}h</span>
                          </span>
                          <span style={{ color: 'var(--admin-text-secondary)' }}>
                            Penalty:{' '}
                            <strong
                              style={{
                                color:
                                  totalPenaltyHours > 0
                                    ? 'var(--admin-danger, #DC2626)'
                                    : 'var(--admin-success, #16A34A)',
                              }}
                            >
                              {totalPenaltyHours > 0 ? `−${totalPenaltyHours.toFixed(1)}h` : '0h'}
                            </strong>
                          </span>
                        </div>
                      </td>

                      <td colSpan={2} style={{ padding: '10px 14px', textAlign: 'right' }}>
                        <div
                          className="flex items-center justify-end gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => onHideEmployee(emp.zkt_user_id)}
                            title="Hide employee from attendance views"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 10,
                              fontWeight: 600,
                              background: 'rgba(220,38,38,0.06)',
                              color: 'var(--admin-danger, #DC2626)',
                              border: '1px solid rgba(220,38,38,0.2)',
                              cursor: 'pointer',
                            }}
                          >
                            <UserMinus size={11} />
                            Hide
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* ── Daily log rows ── */}
                    {!isCollapsed &&
                      logs.map((log, i) => {
                        const key = `${emp.zkt_user_id}:${log.date}`;
                        const isHoliday = holidays.has(log.date) || log.is_holiday;
                        const isLeave = exemptions[key] === 'leave' || log.is_leave;
                        const isExempted = isHoliday || isLeave || log.is_sunday;
                        const isAbsent = log.absent && !isExempted;
                        const isAttention = (log.missed_in || log.missed_out) && !isExempted;

                        const dayPenaltyMin = isExempted
                          ? 0
                          : typeof log.penalty_minutes === 'number'
                          ? log.penalty_minutes
                          : log.absent
                          ? 480
                          : 0;

                        const delayMin = log.delay_minutes || 0;
                        const earlyLeaveMin = log.early_leave_minutes || 0;

                        let rowBg = i % 2 === 0 ? 'var(--admin-card)' : 'var(--admin-bg)';
                        if (isExempted) {
                          rowBg = isHoliday
                            ? 'rgba(37,99,235,0.05)'
                            : isLeave
                            ? 'rgba(139,92,246,0.05)'
                            : 'rgba(100,116,139,0.04)';
                        } else if (isAbsent) {
                          rowBg = 'rgba(220,38,38,0.05)';
                        } else if (dayPenaltyMin > 0) {
                          rowBg = 'rgba(245,158,11,0.04)';
                        }

                        return (
                          <tr
                            key={i}
                            style={{
                              background: rowBg,
                              borderBottom: '1px solid var(--admin-border)',
                            }}
                          >
                            {/* Date */}
                            <td
                              style={{
                                padding: '7px 10px 7px 32px',
                                whiteSpace: 'nowrap',
                                color: 'var(--admin-text-secondary)',
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-slate-300">{log.date}</span>
                                {log.ethiopian_date && (
                                  <span className="text-[10px] text-slate-500">
                                    • {log.ethiopian_date}
                                  </span>
                                )}
                                {(log.photo_captures?.length || 0) > 0 && (
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setPhotoViewer(log);
                                    }}
                                    className={`ml-2 inline-flex items-center gap-1 rounded px-1 py-0.2 text-[9px] ${
                                      log.photo_mismatch
                                        ? 'bg-amber-950/70 text-amber-300'
                                        : 'bg-emerald-950/70 text-emerald-300'
                                    }`}
                                    title={log.photo_mismatch ? 'Photo differs from ZKT by more than 2 minutes' : 'View photo evidence'}
                                  >
                                    <Camera size={9} /> {log.photo_captures?.length}
                                    {log.photo_mismatch ? ' mismatch' : ''}
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Time In */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {isAbsent ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSavePunch &&
                                    setEditTarget({
                                      employeeId: emp.zkt_user_id,
                                      date: log.date,
                                      missingField: 'check_in',
                                      existingTime: log.check_out,
                                    })
                                  }
                                  style={{ color: 'var(--admin-danger, #DC2626)' }}
                                  className="hover:underline"
                                >
                                  Absent
                                </button>
                              ) : log.missed_in && !isExempted ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSavePunch &&
                                    setEditTarget({
                                      employeeId: emp.zkt_user_id,
                                      date: log.date,
                                      missingField: 'check_in',
                                      existingTime: log.check_out,
                                    })
                                  }
                                  style={{ color: 'var(--admin-warning, #F59E0B)' }}
                                  className="hover:underline"
                                >
                                  Missed
                                </button>
                              ) : isExempted && !log.check_in ? (
                                <span style={{ color: 'var(--admin-text-secondary)' }}>—</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSavePunch &&
                                    setEditTarget({
                                      employeeId: emp.zkt_user_id,
                                      date: log.date,
                                      missingField: 'check_in',
                                      existingTime: log.check_out,
                                    })
                                  }
                                  style={{
                                    color:
                                      delayMin > 0
                                        ? 'var(--admin-warning, #F59E0B)'
                                        : 'var(--admin-success, #16A34A)',
                                  }}
                                  className="hover:underline"
                                >
                                  {log.check_in || '—'}
                                </button>
                              )}
                            </td>

                            {/* Lunch Out */}
                            <td
                              style={{
                                padding: '7px 10px',
                                whiteSpace: 'nowrap',
                                color: 'var(--admin-text-secondary)',
                              }}
                            >
                              {!isAbsent && !isExempted && log.hours > 0 ? LUNCH_OUT : '—'}
                            </td>

                            {/* Lunch In */}
                            <td
                              style={{
                                padding: '7px 10px',
                                whiteSpace: 'nowrap',
                                color: 'var(--admin-text-secondary)',
                              }}
                            >
                              {!isAbsent && !isExempted && log.hours > 0 ? LUNCH_IN : '—'}
                            </td>

                            {/* Time Out */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {isAbsent ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSavePunch &&
                                    setEditTarget({
                                      employeeId: emp.zkt_user_id,
                                      date: log.date,
                                      missingField: 'check_out',
                                      existingTime: log.check_in,
                                    })
                                  }
                                  style={{ color: 'var(--admin-danger, #DC2626)' }}
                                  className="hover:underline"
                                >
                                  Absent
                                </button>
                              ) : log.auto_checkout ? (
                                <div className="flex items-center gap-1.5">
                                  <span style={{ color: 'var(--admin-primary, #2563EB)' }}>
                                    {log.check_out || '05:30 PM'}
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-sky-950 text-sky-400 border border-sky-800/60">
                                    Auto 5:30
                                  </span>
                                </div>
                              ) : log.missed_out && !isExempted ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSavePunch &&
                                    setEditTarget({
                                      employeeId: emp.zkt_user_id,
                                      date: log.date,
                                      missingField: 'check_out',
                                      existingTime: log.check_in,
                                    })
                                  }
                                  style={{ color: 'var(--admin-warning, #F59E0B)' }}
                                  className="hover:underline"
                                >
                                  Missed
                                </button>
                              ) : isExempted && !log.check_out ? (
                                <span style={{ color: 'var(--admin-text-secondary)' }}>—</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSavePunch &&
                                    setEditTarget({
                                      employeeId: emp.zkt_user_id,
                                      date: log.date,
                                      missingField: 'check_out',
                                      existingTime: log.check_in,
                                    })
                                  }
                                  style={{
                                    color:
                                      earlyLeaveMin > 0
                                        ? 'var(--admin-warning, #F59E0B)'
                                        : 'var(--admin-primary, #2563EB)',
                                  }}
                                  className="hover:underline"
                                >
                                  {log.check_out || '—'}
                                </button>
                              )}
                            </td>

                            {/* Morning delay */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                              {isExempted ? (
                                <span style={{ color: 'var(--admin-text-secondary)' }}>—</span>
                              ) : delayMin > 0 ? (
                                <span
                                  style={{
                                    color: 'var(--admin-danger, #DC2626)',
                                    fontWeight: 600,
                                  }}
                                >
                                  −{formatPenaltyMinutes(delayMin)}
                                </span>
                              ) : (
                                <span style={{ color: 'var(--admin-success, #16A34A)', fontSize: 10 }}>
                                  ✓
                                </span>
                              )}
                            </td>

                            {/* Early leave */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                              {isExempted ? (
                                <span style={{ color: 'var(--admin-text-secondary)' }}>—</span>
                              ) : earlyLeaveMin > 0 ? (
                                <span
                                  style={{
                                    color: 'var(--admin-danger, #DC2626)',
                                    fontWeight: 600,
                                  }}
                                >
                                  −{formatPenaltyMinutes(earlyLeaveMin)}
                                </span>
                              ) : (
                                <span style={{ color: 'var(--admin-success, #16A34A)', fontSize: 10 }}>
                                  ✓
                                </span>
                              )}
                            </td>

                            {/* Day penalty total */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                              {isExempted ? (
                                <span
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontSize: 10,
                                    fontWeight: 600,
                                    background: 'rgba(37,99,235,0.08)',
                                    color: 'var(--admin-primary, #2563EB)',
                                  }}
                                >
                                  Exempt ✓
                                </span>
                              ) : dayPenaltyMin > 0 ? (
                                <span
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontWeight: 700,
                                    fontSize: 11,
                                    background: 'rgba(220,38,38,0.1)',
                                    color: 'var(--admin-danger, #DC2626)',
                                  }}
                                >
                                  −{formatPenaltyMinutes(dayPenaltyMin)}
                                </span>
                              ) : (
                                <span
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontSize: 10,
                                    fontWeight: 600,
                                    background: 'rgba(22,163,74,0.1)',
                                    color: 'var(--admin-success, #16A34A)',
                                  }}
                                >
                                  ✓ 0:00
                                </span>
                              )}
                            </td>

                            {/* Status */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                              <div className="flex flex-col gap-0.5">
                                {isHoliday && (
                                  <span
                                    style={{
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 600,
                                      background: 'rgba(37,99,235,0.1)',
                                      color: 'var(--admin-primary, #2563EB)',
                                    }}
                                  >
                                    Holiday
                                  </span>
                                )}
                                {isLeave && !isHoliday && (
                                  <span
                                    style={{
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 600,
                                      background: 'rgba(139,92,246,0.1)',
                                      color: '#7C3AED',
                                    }}
                                  >
                                    Known Leave
                                  </span>
                                )}
                                {isAbsent && (
                                  <span
                                    style={{
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 600,
                                      background: 'rgba(220,38,38,0.1)',
                                      color: 'var(--admin-danger, #DC2626)',
                                    }}
                                  >
                                    Absent
                                  </span>
                                )}
                                {isAttention && !isAbsent && (
                                  <span
                                    style={{
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 600,
                                      background: 'rgba(245,158,11,0.1)',
                                      color: 'var(--admin-warning, #F59E0B)',
                                    }}
                                  >
                                    Attention
                                  </span>
                                )}
                                {log.request && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                      log.request.status === 'pending'
                                        ? 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                                        : log.request.status === 'finance_approved'
                                        ? 'bg-sky-950/80 text-sky-300 border-sky-800/60'
                                        : log.request.status === 'approved'
                                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                                        : 'bg-rose-950/80 text-rose-300 border-rose-800/60'
                                    }`}
                                  >
                                    Req: {log.request.status === 'finance_approved' ? 'Admin' : log.request.status === 'pending' ? 'HR' : log.request.status}
                                  </span>
                                )}
                                {log.edit && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] bg-sky-950 text-sky-400 border border-sky-800/50">
                                    Approved Edit
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Exemption Actions */}
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                              <div className="flex items-center gap-1">
                                {!isHoliday && (
                                  isLeave ? (
                                    <button
                                      onClick={() => onSetExemption(emp.zkt_user_id, log.date, null)}
                                      title="Remove leave exemption"
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 3,
                                        padding: '3px 7px',
                                        borderRadius: 4,
                                        fontSize: 10,
                                        fontWeight: 600,
                                        background: 'rgba(139,92,246,0.1)',
                                        color: '#7C3AED',
                                        border: '1px solid rgba(139,92,246,0.2)',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <X size={9} />
                                      Leave
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() =>
                                        onSetExemption(emp.zkt_user_id, log.date, 'leave')
                                      }
                                      title="Mark as known leave"
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 3,
                                        padding: '3px 7px',
                                        borderRadius: 4,
                                        fontSize: 10,
                                        fontWeight: 600,
                                        background: 'rgba(139,92,246,0.08)',
                                        color: '#7C3AED',
                                        border: '1px solid rgba(139,92,246,0.15)',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <BookOpen size={9} />
                                      Leave
                                    </button>
                                  )
                                )}
                                {isHoliday && (
                                  <span
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 3,
                                      padding: '3px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 600,
                                      background: 'rgba(37,99,235,0.1)',
                                      color: 'var(--admin-primary, #2563EB)',
                                      border: '1px solid rgba(37,99,235,0.2)',
                                    }}
                                  >
                                    <Umbrella size={9} />
                                    Holiday
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {photoViewer && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => setPhotoViewer(null)}>
          <div
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-4 text-slate-200"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Photo evidence · {photoViewer.date}</h3>
                <p className="text-[10px] text-slate-400">
                  {photoViewer.attendance_source === 'photo' || photoViewer.attendance_source === 'photo_fallback'
                    ? 'Photo attendance'
                    : 'ZKT punch with photo verification'}
                </p>
              </div>
              <button onClick={() => setPhotoViewer(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800">
                <X size={16} />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(photoViewer.photo_captures || []).map((capture) => (
                <div key={capture.id} className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                  <img
                    src={`${(api.defaults.baseURL || '').replace(/\/$/, '')}${capture.image_url}`}
                    alt="Attendance evidence"
                    className="h-48 w-full object-cover"
                  />
                  <div className="space-y-0.5 p-2 text-[10px] text-slate-400">
                    <p className="font-semibold text-slate-200">
                      {capture.direction === 'in' ? 'Check in' : 'Check out'} · {capture.detected_time_text || '—'}
                    </p>
                    <p>
                      {capture.zkt_match_status === 'matched'
                        ? 'Matches ZKT'
                        : capture.zkt_match_status === 'mismatch'
                        ? `ZKT differs by ${capture.zkt_delta_seconds ?? '?'}s`
                        : 'No ZKT match yet'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <EditPunchModal
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSubmit={(time) => {
          if (editTarget && onSavePunch) {
            onSavePunch(editTarget.employeeId, editTarget.date, editTarget.missingField, time);
          }
          setEditTarget(null);
        }}
      />
    </div>
  );
}
