'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  CalendarCheck,
  FileText,
  Users,
  DollarSign,
  Settings as SettingsIcon,
  UserX,
  AlertTriangle,
  ChevronDown,
  Calendar,
  Clock,
  Timer,
} from 'lucide-react';
import api from '../../../api';
import {
  AttendanceResponse,
  AttendancePeriod,
  HolidaySet,
  DayExemptionMap,
  DayExemption,
} from './attendanceTypes';
import { extractSundaysFromStats, formatZktLastSync, convertDisplayTo24Hour } from './attendanceUtils';
import { exportAttendanceExcel } from './attendanceExport';
import { AttendanceOverview } from './AttendanceOverview';
import AttendanceTable from './AttendanceTable';
import { AttendanceRequests } from './AttendanceRequests';
import { OvertimeRequests } from './OvertimeRequests';
import { AttendanceTeam } from './AttendanceTeam';
import { AttendanceSettings } from './AttendanceSettings';
import PayrollDashboard from './PayrollDashboard';
import RemovedEmployeesPanel, { HiddenEmployee } from './RemovedEmployeesPanel';

type Tab = 'overview' | 'attendance' | 'requests' | 'overtime' | 'team' | 'payroll' | 'settings' | 'removed';

interface AttendanceDashboardProps {
  initialTab?: Tab;
}

export default function AttendanceDashboard({ initialTab = 'overview' }: AttendanceDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [periods, setPeriods] = useState<AttendancePeriod[]>([]);
  const [openPeriod, setOpenPeriod] = useState<AttendancePeriod | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | null>(null);

  const [dashboardData, setDashboardData] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [holidays, setHolidays] = useState<HolidaySet>(new Set());
  const [exemptions, setExemptions] = useState<DayExemptionMap>({});
  const [hiddenEmployees, setHiddenEmployees] = useState<HiddenEmployee[]>([]);
  const [zktLastSyncedAt, setZktLastSyncedAt] = useState<string | null>(null);

  // ── 1. Fetch Periods ────────────────────────────────────────────────────────
  const fetchPeriods = useCallback(async () => {
    try {
      const res = await api.get('/lead/attendance/periods/');
      const periodList: AttendancePeriod[] = res.data.periods || [];
      const currentOpen: AttendancePeriod | null = res.data.open_period || null;

      setPeriods(periodList);
      setOpenPeriod(currentOpen);
      if (res.data.zkt_last_synced_at !== undefined) {
        setZktLastSyncedAt(res.data.zkt_last_synced_at || null);
      }

      // Default to open period, else latest closed period
      if (currentOpen) {
        setSelectedPeriodId(currentOpen.id);
      } else if (periodList.length > 0) {
        setSelectedPeriodId(periodList[0].id);
      }
    } catch (err: any) {
      console.warn('Could not fetch periods:', err);
    }
  }, []);

  useEffect(() => {
    fetchPeriods();
  }, [fetchPeriods]);

  // ── 2. Fetch Dashboard Data for Selected Period ────────────────────────────
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = {};
      if (selectedPeriodId) params.period_id = selectedPeriodId;

      const res = await api.get('/lead/attendance/manager-dashboard/', { params });
      const stats = res.data.stats ?? [];
      setDashboardData(res.data);
      if (res.data.zkt_last_synced_at !== undefined) {
        setZktLastSyncedAt(res.data.zkt_last_synced_at || null);
      }

      // Auto-Sundays
      const sundays = extractSundaysFromStats(stats);

      // Load overrides from DB
      try {
        const ovRes = await api.get('/lead/attendance/overrides/');
        const { leaves = [], holidays: dbHolidays = [] } = ovRes.data;

        const savedExemptions: DayExemptionMap = {};
        for (const l of leaves) {
          savedExemptions[`${l.zkt_user_id}:${l.date}`] = 'leave';
        }

        const allHolidays = new Set<string>([...sundays, ...(dbHolidays as string[])]);
        setHolidays(allHolidays);
        setExemptions(savedExemptions);
      } catch {
        setHolidays(sundays);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to load attendance dashboard data');
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodId]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // ── 3. Fetch Hidden Employees ──────────────────────────────────────────────
  const fetchHiddenEmployees = useCallback(async () => {
    try {
      const res = await api.get('/lead/attendance/hidden-users/');
      const all = res.data.users ?? [];
      const hiddenOnly = all.filter((u: any) => u.is_hidden);
      setHiddenEmployees(hiddenOnly);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchHiddenEmployees();
  }, [fetchHiddenEmployees]);

  // ── 4. Leave/Holiday Exemption Handler ──────────────────────────────────────
  const handleSetExemption = async (
    employeeId: string,
    date: string,
    type: DayExemption | null
  ) => {
    const key = `${employeeId}:${date}`;
    const next = { ...exemptions };
    if (type === null) delete next[key];
    else next[key] = type;
    setExemptions(next);

    try {
      if (type === 'leave') {
        await api.post('/lead/attendance/overrides/', {
          leaves: [{ zkt_user_id: employeeId, date }],
        });
      } else {
        await api.delete('/lead/attendance/overrides/', {
          data: { leaves: [{ zkt_user_id: employeeId, date }] },
        });
      }
      fetchDashboardData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save exemption');
    }
  };

  const handleHideEmployee = async (employeeId: string) => {
    if (!confirm(`Hide employee #${employeeId} from attendance views?`)) return;
    try {
      await api.post('/lead/attendance/hidden-users/', { zkt_user_id: employeeId });
      fetchDashboardData();
      fetchHiddenEmployees();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to hide employee');
    }
  };

  const handleRestoreEmployee = async (employeeId: string) => {
    try {
      await api.delete('/lead/attendance/hidden-users/', {
        data: { zkt_user_id: employeeId },
      });
      fetchDashboardData();
      fetchHiddenEmployees();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to restore employee');
    }
  };

  const handleSavePunch = async (
    employeeId: string,
    date: string,
    field: 'check_in' | 'check_out',
    time24: string,
    originalIn?: string,
    originalOut?: string,
  ) => {
    const emp = dashboardData?.stats.find((e) => e.zkt_user_id === employeeId);
    const log = emp?.daily_logs.find((l) => l.date === date);
    const nextIn =
      field === 'check_in' ? time24 : convertDisplayTo24Hour(log?.check_in || originalIn || '');
    const nextOut =
      field === 'check_out' ? time24 : convertDisplayTo24Hour(log?.check_out || originalOut || '');
    try {
      await api.post('/lead/attendance/overrides/', {
        edits: [
          {
            zkt_user_id: employeeId,
            date,
            check_in: nextIn,
            check_out: nextOut,
            original_check_in: convertDisplayTo24Hour(log?.check_in || ''),
            original_check_out: convertDisplayTo24Hour(log?.check_out || ''),
          },
        ],
      });
      fetchDashboardData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save punch time');
    }
  };

  const handleExport = () => {
    if (!dashboardData?.stats) return;
    const periodLabel =
      dashboardData.period?.ethiopian_label ||
      dashboardData.period?.label ||
      dashboardData.ethiopian_range ||
      'Attendance Export';
    exportAttendanceExcel(dashboardData.stats, {}, holidays, exemptions, periodLabel);
  };

  const activePeriod = periods.find((p) => p.id === selectedPeriodId) || dashboardData?.period;
  const pendingRequestsCount = dashboardData?.totals?.pending_requests || 0;

  return (
    <div className="space-y-5">
      {/* Top Header & Period Selector Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-slate-100">Attendance Management</h2>
            {activePeriod && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  activePeriod.status === 'open'
                    ? 'bg-emerald-950 text-emerald-400 border-emerald-800/60'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {activePeriod.status === 'open' ? 'Live Period' : 'Frozen Snapshot'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
            <span>Advanced biometric tracking, Ethiopian calendar periods & approval workflows.</span>
            <span className="inline-flex items-center gap-1 text-slate-300">
              <Clock className="w-3 h-3 text-emerald-400" />
              ZKT last synced: {formatZktLastSync(zktLastSyncedAt)}
            </span>
          </p>
        </div>

        {/* Period Selector */}
        <div className="flex items-center gap-3">
          <div className="relative min-w-[260px]">
            <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <select
              value={selectedPeriodId ?? ''}
              onChange={(e) => setSelectedPeriodId(e.target.value ? Number(e.target.value) : null)}
              className="w-full pl-9 pr-8 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer"
            >
              {periods.length === 0 ? (
                <option value="">No periods available</option>
              ) : (
                periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.ethiopian_label || p.label} ({p.status.toUpperCase()})
                  </option>
                ))
              )}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-800 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'overview'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('attendance')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'attendance'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Attendance Logs</span>
        </button>

        <button
          onClick={() => setActiveTab('requests')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'requests'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Requests</span>
          {(dashboardData?.totals?.pending_finance_requests ||
            dashboardData?.totals?.pending_admin_requests ||
            pendingRequestsCount) > 0 && (
            <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded-full text-[10px]">
              {pendingRequestsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('overtime')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'overtime'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Timer className="w-4 h-4" />
          <span>Overtime</span>
        </button>

        <button
          onClick={() => setActiveTab('team')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'team'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Team & Connections</span>
        </button>

        <button
          onClick={() => setActiveTab('payroll')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'payroll'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Payroll</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'settings'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <SettingsIcon className="w-4 h-4" />
          <span>Settings & Periods</span>
        </button>

        <button
          onClick={() => setActiveTab('removed')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'removed'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <UserX className="w-4 h-4" />
          <span>Removed ({hiddenEmployees.length})</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tab Panels */}
      <div>
        {activeTab === 'overview' && (
          <AttendanceOverview
            response={dashboardData}
            loading={loading}
            onNavigateToTab={(tab) => setActiveTab(tab as Tab)}
            onSelectEmployee={() => setActiveTab('attendance')}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceTable
            employees={dashboardData?.stats ?? []}
            holidays={holidays}
            exemptions={exemptions}
            onSetExemption={handleSetExemption}
            onExport={handleExport}
            onHideEmployee={handleHideEmployee}
            onSavePunch={handleSavePunch}
          />
        )}

        {activeTab === 'requests' && (
          <AttendanceRequests
            selectedPeriodId={selectedPeriodId}
            onRefreshSummary={fetchDashboardData}
            defaultQueue="admin"
            workspace="admin"
          />
        )}

        {activeTab === 'overtime' && (
          <OvertimeRequests defaultQueue="admin" workspace="admin" />
        )}

        {activeTab === 'team' && (
          <AttendanceTeam
            onRefreshSummary={() => {
              fetchDashboardData();
              fetchHiddenEmployees();
            }}
          />
        )}

        {activeTab === 'payroll' && (
          <PayrollDashboard
            employees={dashboardData?.stats ?? []}
            localEdits={{}}
            holidays={holidays}
            exemptions={exemptions}
            payrollPeriod={activePeriod?.label || 'May 2026'}
            exportPeriodLabel={
              activePeriod?.ethiopian_label ||
              activePeriod?.label ||
              `${dashboardData?.start_date || ''} to ${dashboardData?.end_date || ''}`
            }
          />
        )}

        {activeTab === 'settings' && (
          <AttendanceSettings
            periods={periods}
            openPeriod={openPeriod}
            onRefreshPeriods={() => {
              fetchPeriods();
              fetchDashboardData();
            }}
            pendingRequestsCount={pendingRequestsCount}
          />
        )}

        {activeTab === 'removed' && (
          <RemovedEmployeesPanel
            hiddenEmployees={hiddenEmployees}
            onRestore={handleRestoreEmployee}
          />
        )}
      </div>
    </div>
  );
}
