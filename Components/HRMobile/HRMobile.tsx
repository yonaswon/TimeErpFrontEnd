'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Home,
  Inbox,
  LogOut,
  Search,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import MobilePayrollAttendance from '../MobileAdmin/MobilePayrollAttendance';
import MobileOvertimeRequests from '../MobileAdmin/MobileOvertimeRequests';
import {
  getHRDashboard,
  getHREmployee,
  listHREmployees,
  listHRLeaveRequests,
  reviewHRLeaveRequest,
} from '@/lib/hrApi';
import type { HRDashboard as HRDashboardData, HREmployee, HRLeaveRequest } from '@/types/hr';

type HRTab = 'home' | 'people' | 'requests' | 'payroll' | 'profile';

export default function HRMobile({ userData, onRoleSelect }: any) {
  const [tab, setTab] = useState<HRTab>('home');
  const [dashboard, setDashboard] = useState<HRDashboardData | null>(null);
  const [employees, setEmployees] = useState<HREmployee[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<HRLeaveRequest[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dash, people, leaves] = await Promise.all([
        getHRDashboard(),
        listHREmployees({ limit: 300 }),
        listHRLeaveRequests(),
      ]);
      setDashboard(dash);
      setEmployees(people.employees || []);
      setLeaveRequests(leaves || []);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load HR.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((employee) =>
      [employee.full_name, employee.employee_number, employee.department_name, employee.position_title]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }, [employees, search]);

  const reviewLeave = async (id: number, action: 'approve' | 'reject') => {
    const note = action === 'reject' ? window.prompt('Reason for rejection?') || '' : '';
    try {
      await reviewHRLeaveRequest(id, { action, note });
      const leaves = await listHRLeaveRequests();
      setLeaveRequests(leaves);
      const dash = await getHRDashboard();
      setDashboard(dash);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to review leave.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1D1B17] dark:bg-[#151412] dark:text-[#F3EFE6] pb-20">
      <div className="px-4 pt-5">
        {tab === 'home' && (
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6E695F] dark:text-[#A7A093]">
                HR Workspace
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em]">
                Good morning{userData?.telegram_user_name ? `, ${userData.telegram_user_name}` : ''}
              </h1>
              <p className="mt-1 text-xs text-[#6E695F] dark:text-[#A7A093]">
                People, documents, requests, and payroll in one place.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B42318]/25 bg-[#B42318]/5 p-3 text-xs text-[#B42318]">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Pulse label="People" value={dashboard?.employees.total ?? '—'} note={`${dashboard?.employees.active ?? 0} active`} />
              <Pulse label="Awaiting HR" value={dashboard?.requests.total ?? '—'} note="Requests" />
              <Pulse label="Documents" value={dashboard?.documents.expiring_30_days ?? '—'} note="Expiring soon" />
              <Pulse label="Data quality" value={(dashboard?.data_quality.missing_department ?? 0) + (dashboard?.data_quality.missing_position ?? 0)} note="Missing fields" />
            </div>

            <button
              onClick={() => setTab('requests')}
              className="flex w-full items-center justify-between rounded-2xl border border-[#E5DED2] bg-white p-4 text-left dark:border-[#3A352E] dark:bg-[#1E1C19]"
            >
              <div>
                <p className="text-sm font-semibold">Requests inbox</p>
                <p className="mt-0.5 text-[11px] text-[#6E695F] dark:text-[#A7A093]">
                  Attendance, overtime, leave, and profile changes
                </p>
              </div>
              <span className="rounded-full bg-[#E4EEE9] px-2.5 py-1 text-[11px] font-semibold text-[#1F5C4A] dark:bg-[#203A32] dark:text-[#8FD3BE]">
                {dashboard?.requests.total ?? 0}
              </span>
            </button>

            <div className="rounded-2xl border border-[#E5DED2] bg-white p-4 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="text-sm font-semibold">Quick actions</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => setTab('people')} className="rounded-xl border border-[#E5DED2] p-3 text-left text-xs font-medium dark:border-[#3A352E]">
                  <Users size={15} className="mb-2 text-[#1F5C4A] dark:text-[#8FD3BE]" /> People
                </button>
                <button onClick={() => setTab('payroll')} className="rounded-xl border border-[#E5DED2] p-3 text-left text-xs font-medium dark:border-[#3A352E]">
                  <Wallet size={15} className="mb-2 text-[#1F5C4A] dark:text-[#8FD3BE]" /> Payroll
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'people' && (
          <div className="space-y-3">
            <div>
              <h1 className="text-xl font-semibold tracking-[-0.02em]">People</h1>
              <p className="mt-0.5 text-[11px] text-[#6E695F] dark:text-[#A7A093]">{employees.length} connected employees</p>
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-[#E5DED2] bg-white px-3 py-2 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <Search size={14} className="text-[#6E695F]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people..."
                className="w-full bg-transparent text-xs outline-none"
              />
            </label>
            <div className="overflow-hidden rounded-2xl border border-[#E5DED2] bg-white dark:border-[#3A352E] dark:bg-[#1E1C19]">
              {loading && employees.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6E695F]">Loading people...</div>
              ) : filtered.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6E695F]">No employees found.</div>
              ) : (
                filtered.map((employee) => (
                  <button
                    key={employee.id}
                    onClick={() => setSelectedEmployee(employee.id)}
                    className="flex w-full items-center gap-3 border-b border-[#E5DED2] p-3 text-left last:border-0 dark:border-[#3A352E]"
                  >
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#E4EEE9] text-[11px] font-bold text-[#1F5C4A] dark:bg-[#203A32] dark:text-[#8FD3BE]">
                      {employee.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{employee.full_name}</p>
                      <p className="truncate text-[10px] text-[#6E695F] dark:text-[#A7A093]">
                        {employee.position_title || 'No position'} · {employee.department_name || 'Unassigned'}
                      </p>
                      <p className={`mt-0.5 text-[9px] font-semibold ${employee.details_complete ? 'text-[#2F6B4F] dark:text-[#8FD3BE]' : 'text-[#B45309] dark:text-[#F0B27A]'}`}>
                        {employee.details_complete ? 'Details filled' : 'Details not filled'}
                      </p>
                    </div>
                    <ChevronRight size={14} className="text-[#6E695F]" />
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'requests' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold tracking-[-0.02em]">Requests</h1>
              <p className="mt-0.5 text-[11px] text-[#6E695F] dark:text-[#A7A093]">HR reviews first; Admin finalizes.</p>
            </div>
            <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="mb-2 text-xs font-semibold">Leave requests</p>
              {leaveRequests.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-[#6E695F]">No leave requests.</p>
              ) : (
                leaveRequests.map((leave) => (
                  <div key={leave.id} className="border-t border-[#E5DED2] py-3 first:border-0 dark:border-[#3A352E]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold">{leave.employee_name} · {leave.leave_type_name}</p>
                        <p className="mt-0.5 text-[10px] text-[#6E695F] dark:text-[#A7A093]">
                          {leave.start_date} → {leave.end_date} · {leave.days} days
                        </p>
                      </div>
                      <span className="rounded-full border border-[#E5DED2] px-2 py-0.5 text-[9px] font-semibold dark:border-[#3A352E]">
                        {leave.status.replace('_', ' ')}
                      </span>
                    </div>
                    {leave.status === 'pending_hr' && (
                      <div className="mt-2 flex gap-2">
                        <button onClick={() => reviewLeave(leave.id, 'approve')} className="flex-1 rounded-lg bg-[#1F5C4A] py-1.5 text-[10px] font-semibold text-white dark:bg-[#8FD3BE] dark:text-[#151412]">Approve</button>
                        <button onClick={() => reviewLeave(leave.id, 'reject')} className="flex-1 rounded-lg bg-[#B42318] py-1.5 text-[10px] font-semibold text-white">Reject</button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="mb-2 text-xs font-semibold">Overtime requests</p>
              <MobileOvertimeRequests initialStatus="pending_finance" workspace="hr" />
            </div>
          </div>
        )}

        {tab === 'payroll' && <MobilePayrollAttendance />}

        {tab === 'profile' && (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-[-0.02em]">Profile</h1>
            <div className="rounded-2xl border border-[#E5DED2] bg-white p-4 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="text-sm font-semibold">{userData?.telegram_user_name || 'HR user'}</p>
              <p className="mt-1 text-[11px] text-[#6E695F] dark:text-[#A7A093]">HR role · Time People</p>
              <button
                onClick={() => {
                  localStorage.removeItem('access_token');
                  localStorage.removeItem('user_data');
                  window.location.reload();
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#E5DED2] px-3 py-2 text-xs font-medium dark:border-[#3A352E]"
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          </div>
        )}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-[#E5DED2] bg-[#F7F4EE]/95 py-2 backdrop-blur dark:border-[#3A352E] dark:bg-[#151412]/95">
        {[
          { id: 'home' as HRTab, label: 'Home', icon: Home },
          { id: 'people' as HRTab, label: 'People', icon: Users },
          { id: 'requests' as HRTab, label: 'Requests', icon: Inbox },
          { id: 'payroll' as HRTab, label: 'Payroll', icon: Wallet },
          { id: 'profile' as HRTab, label: 'Profile', icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button key={item.id} onClick={() => setTab(item.id)} className={`flex flex-1 flex-col items-center gap-1 py-1 text-[10px] ${active ? 'text-[#1F5C4A] dark:text-[#8FD3BE]' : 'text-[#6E695F] dark:text-[#A7A093]'}`}>
              <Icon size={17} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {selectedEmployee && (
        <HRMobileEmployeeSheet
          employeeId={selectedEmployee}
          onClose={() => setSelectedEmployee(null)}
        />
      )}
    </div>
  );
}

function Pulse({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <div className="rounded-2xl border border-[#E5DED2] bg-white p-4 dark:border-[#3A352E] dark:bg-[#1E1C19]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E695F] dark:text-[#A7A093]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-[-0.04em]">{value}</p>
      <p className="mt-0.5 text-[10px] text-[#6E695F] dark:text-[#A7A093]">{note}</p>
    </div>
  );
}

function HRMobileEmployeeSheet({ employeeId, onClose }: { employeeId: number; onClose: () => void }) {
  const [employee, setEmployee] = useState<HREmployee | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    getHREmployee(employeeId)
      .then((data) => setEmployee(data.employee))
      .catch(() => setEmployee(null))
      .finally(() => setLoading(false));
  }, [employeeId]);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-[#F7F4EE] p-4 dark:bg-[#151412]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">{employee?.full_name || 'Employee'}</h2>
            <p className="text-[11px] text-[#6E695F] dark:text-[#A7A093]">
              {employee?.position_title || 'No position'} · {employee?.department_name || 'Unassigned'}
            </p>
          </div>
          <button onClick={onClose} className="p-1"><X size={18} /></button>
        </div>
        {loading ? (
          <p className="py-8 text-center text-xs text-[#6E695F]">Loading...</p>
        ) : !employee ? (
          <p className="py-8 text-center text-xs text-[#B42318]">Employee not found.</p>
        ) : (
          <div className="space-y-3 pb-8">
            <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <Info label="Employee no." value={employee.employee_number || '—'} />
                <Info label="Registered" value={employee.registration_date} />
                <Info label="Phone" value={employee.phone || '—'} />
                <Info label="Status" value={employee.status.replace('_', ' ')} />
                <Info label="Employment" value={employee.employment_type.replace('_', ' ')} />
                <Info label="Manager" value={employee.manager_name || '—'} />
              </div>
            </div>
            <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="mb-2 text-xs font-semibold">Documents</p>
              {(employee.documents || []).length === 0 ? (
                <p className="py-3 text-[11px] text-[#6E695F]">No documents.</p>
              ) : (
                employee.documents?.map((document) => (
                  <div key={document.id} className="flex items-center gap-2 border-t border-[#E5DED2] py-2 first:border-0 dark:border-[#3A352E]">
                    <FileText size={14} />
                    <span className="flex-1 text-[11px]">{document.document_type_name}</span>
                    <span className="text-[10px] text-[#6E695F]">{document.status}</span>
                  </div>
                ))
              )}
            </div>
            <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="mb-2 text-xs font-semibold">Compensation</p>
              {employee.current_compensation ? (
                <p className="text-[11px] text-[#6E695F] dark:text-[#A7A093]">
                  {Number(employee.current_compensation.base_salary).toLocaleString()} {employee.current_compensation.currency} base · {Number(employee.current_compensation.transport_allowance).toLocaleString()} transport
                </p>
              ) : (
                <p className="text-[11px] text-[#6E695F]">No compensation configured.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-[#6E695F] dark:text-[#A7A093]">{label}</p>
      <p className="mt-0.5 text-[11px] font-medium">{value}</p>
    </div>
  );
}
