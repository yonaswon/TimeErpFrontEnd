'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  FileText,
  Inbox,
  LayoutDashboard,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import AttendanceDashboard from '../AdminDashBoard/Attendance/AttendanceDashboard';
import { AttendanceRequests } from '../AdminDashBoard/Attendance/AttendanceRequests';
import { OvertimeRequests } from '../AdminDashBoard/Attendance/OvertimeRequests';
import { getAttendanceViewerRoles } from '../AdminDashBoard/Attendance/attendanceUtils';
import {
  actOnHRPayrollRun,
  createHRCompensation,
  createHRDepartment,
  createHREmployee,
  createHRLeaveRequest,
  createHRPayrollRun,
  createHRPosition,
  getHRDashboard,
  getHREmployee,
  listHRDepartments,
  listHRDocumentTypes,
  listHRDocuments,
  listHREmployees,
  listHRLeaveBalances,
  listHRLeaveRequests,
  listHRLeaveTypes,
  listHRPayrollRuns,
  listHRPositions,
  reviewHRDocument,
  reviewHRLeaveRequest,
  updateHREmployee,
  uploadHRDocument,
} from '@/lib/hrApi';
import type {
  HRDashboard as HRDashboardData,
  HRDepartment,
  HRDocument,
  HRDocumentType,
  HREmployee,
  HRLeaveBalance,
  HRLeaveRequest,
  HRLeaveType,
  HRPayrollRun,
  HRPosition,
} from '@/types/hr';
import './HRDashboard.css';

type HRSection =
  | 'overview'
  | 'people'
  | 'requests'
  | 'time'
  | 'payroll'
  | 'documents'
  | 'organization'
  | 'reports';

const NAV: Array<{ id: HRSection; label: string; icon: React.ElementType; group: string }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'people', label: 'People', icon: Users, group: 'Workspace' },
  { id: 'requests', label: 'Requests', icon: Inbox, group: 'Workspace' },
  { id: 'time', label: 'Time & Attendance', icon: Clock, group: 'Operations' },
  { id: 'payroll', label: 'Payroll', icon: Wallet, group: 'Operations' },
  { id: 'documents', label: 'Documents', icon: FileCheck2, group: 'Records' },
  { id: 'organization', label: 'Organization', icon: Building2, group: 'Records' },
  { id: 'reports', label: 'Reports', icon: BarChart3, group: 'Insight' },
];

const SECTION_LABELS: Record<HRSection, { title: string; subtitle: string }> = {
  overview: { title: 'HR Overview', subtitle: 'People, documents, and requests that need attention.' },
  people: { title: 'People', subtitle: 'Every employee, their record, and their work relationship.' },
  requests: { title: 'Requests', subtitle: 'Attendance, overtime, leave, and profile changes.' },
  time: { title: 'Time & Attendance', subtitle: 'Biometric attendance, overtime, and period controls.' },
  payroll: { title: 'Payroll', subtitle: 'Prepare payroll, review totals, and send it to Admin for approval.' },
  documents: { title: 'Documents', subtitle: 'Contracts, identity, compliance, and expiry tracking.' },
  organization: { title: 'Organization', subtitle: 'Departments, positions, and reporting lines.' },
  reports: { title: 'Reports', subtitle: 'Headcount, workforce, and document compliance.' },
};

export default function HRDashboard() {
  const [section, setSection] = useState<HRSection>('overview');
  const [railOpen, setRailOpen] = useState(false);
  const [dashboard, setDashboard] = useState<HRDashboardData | null>(null);
  const [employees, setEmployees] = useState<HREmployee[]>([]);
  const [departments, setDepartments] = useState<HRDepartment[]>([]);
  const [positions, setPositions] = useState<HRPosition[]>([]);
  const [documentTypes, setDocumentTypes] = useState<HRDocumentType[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HRLeaveType[]>([]);
  const [documents, setDocuments] = useState<HRDocument[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<HRLeaveRequest[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<HRPayrollRun[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null);
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [search, setSearch] = useState('');
  const [includeUnlinked, setIncludeUnlinked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [dash, emps, deps, poss, dtypes, ltypes] = await Promise.all([
          getHRDashboard(),
          listHREmployees({ limit: 300, include_unlinked: includeUnlinked ? 1 : undefined }),
          listHRDepartments(),
          listHRPositions(),
          listHRDocumentTypes(),
          listHRLeaveTypes(),
        ]);
        if (cancelled) return;
        setDashboard(dash);
        setEmployees(emps.employees || []);
        setDepartments(deps || []);
        setPositions(poss || []);
        setDocumentTypes(dtypes || []);
        setLeaveTypes(ltypes || []);
      } catch (err: any) {
        if (!cancelled) setError(err.response?.data?.error || 'Failed to load HR workspace.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey, includeUnlinked]);

  useEffect(() => {
    if (section === 'documents') {
      listHRDocuments().then(setDocuments).catch(() => setDocuments([]));
    }
    if (section === 'requests') {
      listHRLeaveRequests().then(setLeaveRequests).catch(() => setLeaveRequests([]));
    }
    if (section === 'payroll') {
      listHRPayrollRuns().then(setPayrollRuns).catch(() => setPayrollRuns([]));
    }
  }, [section, refreshKey]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((employee) =>
      [
        employee.full_name,
        employee.employee_number,
        employee.phone,
        employee.personal_email,
        employee.work_email,
        employee.department_name,
        employee.position_title,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }, [employees, search]);

  const current = SECTION_LABELS[section];

  return (
    <div className="hr-shell">
      <aside className={`hr-rail ${railOpen ? 'open' : ''}`}>
        <div className="hr-rail-brand">
          <div className="hr-rail-mark">HR</div>
          <div>
            <strong>Time People</strong>
            <span>Human Resources</span>
          </div>
          <button
            className="hr-button hr-button-quiet hr-mobile-trigger"
            style={{ marginLeft: 'auto' }}
            onClick={() => setRailOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>
        <nav className="hr-nav">
          {NAV.map((item, index) => {
            const Icon = item.icon;
            const previous = NAV[index - 1];
            const showGroup = !previous || previous.group !== item.group;
            return (
              <React.Fragment key={item.id}>
                {showGroup && <div className="hr-nav-label">{item.group}</div>}
                <button
                  className={`hr-nav-item ${section === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setSection(item.id);
                    setRailOpen(false);
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </aside>

      {railOpen && <div className="hr-drawer-scrim" onClick={() => setRailOpen(false)} />}

      <main className="hr-main">
        <header className="hr-command">
          <button
            className="hr-button hr-button-quiet hr-mobile-trigger"
            onClick={() => setRailOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={18} />
          </button>
          <div className="hr-command-title">
            <h1>{current.title}</h1>
            <p>{current.subtitle}</p>
          </div>
          <div className="hr-command-actions">
            <label className="hr-search">
              <Search size={14} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={section === 'people' ? 'Search people...' : 'Search HR...'}
                aria-label="Search HR"
              />
              <kbd>⌘K</kbd>
            </label>
            <button className="hr-button hr-button-primary" onClick={() => setShowAddEmployee(true)}>
              <Plus size={14} /> Add employee
            </button>
            <button className="hr-button hr-button-secondary" onClick={refresh} aria-label="Refresh">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        <div className="hr-content">
          {error && (
            <div className="hr-panel hr-panel-pad" style={{ borderColor: 'var(--hr-danger)', color: 'var(--hr-danger)', marginBottom: 18 }}>
              <AlertTriangle size={15} /> {error}
            </div>
          )}

          {section === 'overview' && (
            <HROverview
              dashboard={dashboard}
              loading={loading}
              onSection={setSection}
            />
          )}
          {section === 'people' && (
            <HRPeople
              employees={filteredEmployees}
              loading={loading}
              search={search}
              onSearch={setSearch}
              onSelect={setSelectedEmployee}
              onAdd={() => setShowAddEmployee(true)}
              includeUnlinked={includeUnlinked}
              onIncludeUnlinked={setIncludeUnlinked}
            />
          )}
          {section === 'requests' && (
            <HRRequests
              leaveRequests={leaveRequests}
              dashboard={dashboard}
              onRefresh={() => {
                listHRLeaveRequests().then(setLeaveRequests).catch(() => {});
                refresh();
              }}
            />
          )}
          {section === 'time' && (
            <div className="hr-section">
              <div className="hr-section-head">
                <div>
                  <h2>Time & Attendance</h2>
                  <p>Full attendance, request, overtime, and period management lives here.</p>
                </div>
              </div>
              <AttendanceDashboard />
            </div>
          )}
          {section === 'payroll' && (
            <HRPayroll
              runs={payrollRuns}
              dashboard={dashboard}
              onRefresh={() => {
                listHRPayrollRuns().then(setPayrollRuns).catch(() => {});
                refresh();
              }}
            />
          )}
          {section === 'documents' && (
            <HRDocuments
              documents={documents}
              employees={employees}
              documentTypes={documentTypes}
              onRefresh={() => {
                listHRDocuments().then(setDocuments).catch(() => {});
                refresh();
              }}
            />
          )}
          {section === 'organization' && (
            <HROrganization
              departments={departments}
              positions={positions}
              onRefresh={refresh}
            />
          )}
          {section === 'reports' && <HRReports dashboard={dashboard} employees={employees} />}
        </div>
      </main>

      {selectedEmployee && (
        <HREmployeeDrawer
          employeeId={selectedEmployee}
          documentTypes={documentTypes}
          leaveTypes={leaveTypes}
          departments={departments}
          positions={positions}
          onClose={() => setSelectedEmployee(null)}
          onChanged={refresh}
        />
      )}

      {showAddEmployee && (
        <HRAddEmployeeDrawer
          departments={departments}
          positions={positions}
          employees={employees}
          onClose={() => setShowAddEmployee(false)}
          onCreated={() => {
            setShowAddEmployee(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}

function HROverview({
  dashboard,
  loading,
  onSection,
}: {
  dashboard: HRDashboardData | null;
  loading: boolean;
  onSection: (section: HRSection) => void;
}) {
  if (loading && !dashboard) {
    return (
      <div className="hr-panel">
        <div className="hr-skeleton" />
        <div className="hr-skeleton" />
        <div className="hr-skeleton" />
      </div>
    );
  }
  const employees = dashboard?.employees;
  return (
    <div className="hr-section">
      <div className="hr-pulse">
        <div className="hr-pulse-item">
          <div className="hr-pulse-label">People</div>
          <div className="hr-pulse-value">{employees?.connected ?? '—'}</div>
          <div className="hr-pulse-note">connected of {employees?.total ?? 0} records · {employees?.details_incomplete ?? 0} details incomplete</div>
        </div>
        <div className="hr-pulse-item">
          <div className="hr-pulse-label">Awaiting HR</div>
          <div className="hr-pulse-value">{dashboard?.requests.total ?? '—'}</div>
          <div className="hr-pulse-note">Attendance, overtime, leave, profile changes</div>
        </div>
        <div className="hr-pulse-item">
          <div className="hr-pulse-label">Documents</div>
          <div className="hr-pulse-value">{dashboard?.documents.expiring_30_days ?? '—'}</div>
          <div className="hr-pulse-note">Expiring in 30 days · {dashboard?.documents.expired ?? 0} expired</div>
        </div>
        <div className="hr-pulse-item">
          <div className="hr-pulse-label">Data quality</div>
          <div className="hr-pulse-value">
            {(dashboard?.data_quality.missing_department ?? 0) +
              (dashboard?.data_quality.missing_position ?? 0) +
              (dashboard?.data_quality.missing_salary ?? 0)}
          </div>
          <div className="hr-pulse-note">Missing department, position, or salary</div>
        </div>
      </div>

      <div className="hr-grid-2">
        <div className="hr-panel">
          <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
            <div className="hr-section-head">
              <div>
                <h2>Needs attention</h2>
                <p>Real work waiting for HR.</p>
              </div>
              <button className="hr-button hr-button-secondary" onClick={() => onSection('requests')}>
                Open requests
              </button>
            </div>
          </div>
          <div className="hr-list">
            <HRAttentionRow label="Attendance corrections" value={dashboard?.requests.attendance || 0} onClick={() => onSection('requests')} />
            <HRAttentionRow label="Overtime requests" value={dashboard?.requests.overtime || 0} onClick={() => onSection('requests')} />
            <HRAttentionRow label="Leave requests" value={dashboard?.requests.leave || 0} onClick={() => onSection('requests')} />
            <HRAttentionRow label="Profile changes" value={dashboard?.requests.profile_changes || 0} onClick={() => onSection('requests')} />
            <HRAttentionRow label="Documents expiring" value={dashboard?.documents.expiring_30_days || 0} onClick={() => onSection('documents')} />
          </div>
        </div>

        <div className="hr-panel">
          <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
            <div className="hr-section-head">
              <div>
                <h2>By department</h2>
                <p>Current headcount.</p>
              </div>
            </div>
          </div>
          <div className="hr-list">
            {(dashboard?.departments || []).length === 0 ? (
              <div className="hr-empty">No departments assigned yet.</div>
            ) : (
              dashboard?.departments.map((row) => (
                <div key={row.department} className="hr-list-row" style={{ cursor: 'default' }}>
                  <div className="hr-row-main">
                    <div className="hr-row-title">{row.department}</div>
                    <div className="hr-row-sub">{row.count} employees</div>
                  </div>
                  <ChevronRight size={14} style={{ color: 'var(--hr-muted)' }} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="hr-grid-2">
        <div className="hr-panel">
          <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
            <div className="hr-section-head">
              <div>
                <h2>Payroll periods</h2>
                <p>HR prepares, Admin approves.</p>
              </div>
              <button className="hr-button hr-button-secondary" onClick={() => onSection('payroll')}>
                Open payroll
              </button>
            </div>
          </div>
          <div className="hr-list">
            {(dashboard?.periods || []).length === 0 ? (
              <div className="hr-empty">No attendance periods yet.</div>
            ) : (
              dashboard?.periods.map((period) => (
                <div key={period.id} className="hr-list-row" style={{ cursor: 'default' }}>
                  <div className="hr-row-main">
                    <div className="hr-row-title">{period.label}</div>
                    <div className="hr-row-sub">{period.start_date} → {period.end_date || 'Open'} · {period.status}</div>
                  </div>
                  <span className={`hr-badge ${period.status === 'open' ? 'hr-badge-active' : ''}`}>
                    {period.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="hr-panel">
          <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Quick actions</h2>
            <p style={{ margin: '4px 0 0', color: 'var(--hr-muted)', fontSize: 12 }}>Start the common HR tasks.</p>
          </div>
          <div className="hr-panel-pad hr-toolbar">
            <button className="hr-button hr-button-secondary" onClick={() => onSection('people')}><Users size={14} /> People</button>
            <button className="hr-button hr-button-secondary" onClick={() => onSection('documents')}><Upload size={14} /> Documents</button>
            <button className="hr-button hr-button-secondary" onClick={() => onSection('time')}><Clock size={14} /> Time</button>
            <button className="hr-button hr-button-secondary" onClick={() => onSection('reports')}><BarChart3 size={14} /> Reports</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function HRAttentionRow({ label, value, onClick }: { label: string; value: number; onClick: () => void }) {
  return (
    <button className="hr-list-row" onClick={onClick}>
      <div className="hr-row-main">
        <div className="hr-row-title">{label}</div>
        <div className="hr-row-sub">{value === 0 ? 'Nothing waiting' : `${value} waiting`}</div>
      </div>
      <span className={`hr-badge ${value > 0 ? 'hr-badge-warning' : 'hr-badge-active'}`}>{value}</span>
      <ChevronRight size={14} style={{ color: 'var(--hr-muted)' }} />
    </button>
  );
}

function HRPeople({
  employees,
  loading,
  search,
  onSearch,
  onSelect,
  onAdd,
  includeUnlinked,
  onIncludeUnlinked,
}: {
  employees: HREmployee[];
  loading: boolean;
  search: string;
  onSearch: (value: string) => void;
  onSelect: (id: number) => void;
  onAdd: () => void;
  includeUnlinked: boolean;
  onIncludeUnlinked: (value: boolean) => void;
}) {
  const [detailFilter, setDetailFilter] = useState<'all' | 'complete' | 'incomplete'>('all');
  const visible = employees.filter((employee) => {
    if (detailFilter === 'complete') return employee.details_complete;
    if (detailFilter === 'incomplete') return !employee.details_complete;
    return true;
  });
  return (
    <div className="hr-section">
      <div className="hr-section-head">
        <div>
          <h2>People directory</h2>
          <p>{visible.length} {includeUnlinked ? 'record' : 'connected employee'}{visible.length === 1 ? '' : 's'} shown</p>
        </div>
        <div className="hr-toolbar">
          <label className="hr-search" style={{ minWidth: 280 }}>
            <Search size={14} />
            <input value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search name, role, phone, ID..." />
          </label>
          <button className="hr-button hr-button-primary" onClick={onAdd}><Plus size={14} /> Add employee</button>
        </div>
      </div>
      <div className="hr-toolbar">
        <button className={`hr-button ${detailFilter === 'all' ? 'hr-button-primary' : 'hr-button-secondary'}`} onClick={() => setDetailFilter('all')}>All connected</button>
        <button className={`hr-button ${detailFilter === 'complete' ? 'hr-button-primary' : 'hr-button-secondary'}`} onClick={() => setDetailFilter('complete')}>Details filled</button>
        <button className={`hr-button ${detailFilter === 'incomplete' ? 'hr-button-primary' : 'hr-button-secondary'}`} onClick={() => setDetailFilter('incomplete')}>Details not filled</button>
        <label className="hr-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
          <input type="checkbox" checked={includeUnlinked} onChange={(e) => onIncludeUnlinked(e.target.checked)} />
          Include unlinked records
        </label>
      </div>

      <div className="hr-panel">
        {loading && employees.length === 0 ? (
          <>
            <div className="hr-skeleton" />
            <div className="hr-skeleton" />
            <div className="hr-skeleton" />
          </>
        ) : visible.length === 0 ? (
          <div className="hr-empty">
            <Users size={28} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
            No connected employees found. Connect an ERP user to an attendance employee in Attendance → Team & Connections, or use "Include unlinked records" below.
          </div>
        ) : (
          <div className="hr-list">
            {visible.map((employee) => (
              <button key={employee.id} className="hr-list-row" onClick={() => onSelect(employee.id)}>
                <div className="hr-avatar">
                  {employee.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                </div>
                <div className="hr-row-main">
                  <div className="hr-row-title">
                    {employee.full_name}
                    <span style={{ color: 'var(--hr-muted)', fontWeight: 500, marginLeft: 8, fontSize: 11 }}>
                      {employee.employee_number || `#${employee.id}`}
                    </span>
                  </div>
                  <div className="hr-row-sub">
                    {employee.position_title || 'No position'} · {employee.department_name || 'Unassigned'} · Registered {employee.registration_date}
                  </div>
                </div>
                <span className={`hr-badge ${employee.details_complete ? 'hr-badge-active' : 'hr-badge-warning'}`} title={employee.details_missing?.length ? `Missing: ${employee.details_missing.join(', ')}` : 'Core HR details are complete'}>
                  {employee.details_complete ? 'Details filled' : 'Details not filled'}
                </span>
                {employee.attendance_mode === 'photo' && (
                  <span className="hr-badge" title="Photo-only attendance user">Photo attendance</span>
                )}
                <span className={`hr-badge hr-badge-${employee.status}`}>{employee.status.replace('_', ' ')}</span>
                <ChevronRight size={14} style={{ color: 'var(--hr-muted)' }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HRRequests({
  leaveRequests,
  dashboard,
  onRefresh,
}: {
  leaveRequests: HRLeaveRequest[];
  dashboard: HRDashboardData | null;
  onRefresh: () => void;
}) {
  const preferredTab = useMemo<'attendance' | 'overtime' | 'leave'>(() => {
    const counts = dashboard?.requests;
    if (!counts) return 'attendance';
    if (!counts.attendance && counts.overtime > 0) return 'overtime';
    if (!counts.attendance && !counts.overtime && counts.leave > 0) return 'leave';
    return 'attendance';
  }, [dashboard]);
  const [tab, setTab] = useState<'attendance' | 'overtime' | 'leave'>(preferredTab);
  const autoSelected = useRef(false);

  // When the dashboard counts arrive, land on the tab that actually has work.
  useEffect(() => {
    if (autoSelected.current || !dashboard) return;
    autoSelected.current = true;
    setTab(preferredTab);
  }, [dashboard, preferredTab]);

  const counts = dashboard?.requests;
  const reviewLeave = async (id: number, action: 'approve' | 'reject') => {
    const note = action === 'reject' ? window.prompt('Reason for rejection?') || '' : '';
    try {
      await reviewHRLeaveRequest(id, { action, note });
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to review leave request.');
    }
  };
  return (
    <div className="hr-section">
      <div className="hr-section-head">
        <div>
          <h2>Requests inbox</h2>
          <p>HR reviews first; Admin records the final decision.</p>
        </div>
        <div className="hr-toolbar">
          <button className={`hr-button ${tab === 'attendance' ? 'hr-button-primary' : 'hr-button-secondary'}`} onClick={() => setTab('attendance')}>
            Attendance{(counts?.attendance || 0) > 0 ? ` · ${counts?.attendance}` : ''}
          </button>
          <button className={`hr-button ${tab === 'overtime' ? 'hr-button-primary' : 'hr-button-secondary'}`} onClick={() => setTab('overtime')}>
            Overtime{(counts?.overtime || 0) > 0 ? ` · ${counts?.overtime}` : ''}
          </button>
          <button className={`hr-button ${tab === 'leave' ? 'hr-button-primary' : 'hr-button-secondary'}`} onClick={() => setTab('leave')}>
            Leave{(counts?.leave || 0) > 0 ? ` · ${counts?.leave}` : ''}
          </button>
        </div>
      </div>

      {tab === 'attendance' && (
        <div className="hr-requests-embed">
          <AttendanceRequests defaultQueue="hr" workspace="hr" />
        </div>
      )}
      {tab === 'overtime' && (
        <div className="hr-requests-embed">
          <OvertimeRequests defaultQueue="hr" workspace="hr" />
        </div>
      )}
      {tab === 'leave' && (
        <div className="hr-panel">
          {leaveRequests.length === 0 ? (
            <div className="hr-empty">No leave requests. Approved leave will create attendance leave records.</div>
          ) : (
            <div className="hr-list">
              {leaveRequests.map((leave) => (
                <div key={leave.id} className="hr-list-row" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                  <div className="hr-row-main">
                    <div className="hr-row-title">{leave.employee_name} · {leave.leave_type_name}</div>
                    <div className="hr-row-sub">
                      {leave.start_date} → {leave.end_date} · {leave.days} days · {leave.reason || 'No reason'}
                    </div>
                  </div>
                  <span className={`hr-badge hr-badge-${leave.status === 'pending_hr' ? 'pending' : leave.status}`}>{leave.status.replace('_', ' ')}</span>
                  {leave.status === 'pending_hr' && (
                    <div className="hr-toolbar">
                      <button className="hr-button hr-button-primary" onClick={() => reviewLeave(leave.id, 'approve')}>Approve</button>
                      <button className="hr-button hr-button-danger" onClick={() => reviewLeave(leave.id, 'reject')}>Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function HRDocuments({
  documents,
  employees,
  documentTypes,
  onRefresh,
}: {
  documents: HRDocument[];
  employees: HREmployee[];
  documentTypes: HRDocumentType[];
  onRefresh: () => void;
}) {
  const [employeeId, setEmployeeId] = useState('');
  const [typeId, setTypeId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const upload = async () => {
    if (!employeeId || !typeId || !file) {
      setError('Choose an employee, a document type, and a file.');
      return;
    }
    setSaving(true);
    setError('');
    const form = new FormData();
    form.append('employee', employeeId);
    form.append('document_type', typeId);
    form.append('file', file);
    try {
      await uploadHRDocument(form);
      setFile(null);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to upload document.');
    } finally {
      setSaving(false);
    }
  };

  const verify = async (id: number, action: 'verify' | 'reject') => {
    try {
      await reviewHRDocument(id, { action });
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update document.');
    }
  };

  return (
    <div className="hr-section">
      <div className="hr-section-head">
        <div>
          <h2>Documents</h2>
          <p>Required records, contracts, identity, and compliance.</p>
        </div>
      </div>

      <div className="hr-panel hr-panel-pad">
        <div className="hr-section-head" style={{ marginBottom: 14 }}>
          <div><h2>Upload document</h2><p>Files are private and served through an authenticated endpoint.</p></div>
        </div>
        {error && <div className="hr-badge hr-badge-danger" style={{ marginBottom: 10 }}>{error}</div>}
        <div className="hr-form-grid">
          <label className="hr-field">
            Employee
            <select className="hr-select" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">Select employee</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.full_name}</option>)}
            </select>
          </label>
          <label className="hr-field">
            Document type
            <select className="hr-select" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              <option value="">Select type</option>
              {documentTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </label>
          <label className="hr-field full">
            File
            <input className="hr-input" type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
        </div>
        <div className="hr-toolbar" style={{ marginTop: 12 }}>
          <button className="hr-button hr-button-primary" disabled={saving} onClick={upload}><Upload size={14} /> {saving ? 'Uploading...' : 'Upload document'}</button>
        </div>
      </div>

      <div className="hr-panel">
        {documents.length === 0 ? (
          <div className="hr-empty">No documents uploaded yet.</div>
        ) : (
          <div className="hr-list">
            {documents.map((document) => (
              <div key={document.id} className="hr-list-row" style={{ cursor: 'default' }}>
                <FileText size={18} style={{ color: 'var(--hr-muted)' }} />
                <div className="hr-row-main">
                  <div className="hr-row-title">{document.employee_name} · {document.document_type_name}</div>
                  <div className="hr-row-sub">
                    {document.expiry_date ? `Expires ${document.expiry_date}` : 'No expiry'} · {document.status}
                  </div>
                </div>
                <span className={`hr-badge hr-badge-${document.status}`}>{document.status}</span>
                {document.status === 'pending' && (
                  <div className="hr-toolbar">
                    <button className="hr-button hr-button-secondary" onClick={() => verify(document.id, 'verify')}>Verify</button>
                    <button className="hr-button hr-button-danger" onClick={() => verify(document.id, 'reject')}>Reject</button>
                  </div>
                )}
                {document.file_url && (
                  <a className="hr-button hr-button-quiet" href={document.file_url} target="_blank" rel="noreferrer">View</a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HROrganization({
  departments,
  positions,
  onRefresh,
}: {
  departments: HRDepartment[];
  positions: HRPosition[];
  onRefresh: () => void;
}) {
  const [deptName, setDeptName] = useState('');
  const [posTitle, setPosTitle] = useState('');
  const createDept = async () => {
    if (!deptName.trim()) return;
    await createHRDepartment({ name: deptName.trim() });
    setDeptName('');
    onRefresh();
  };
  const createPos = async () => {
    if (!posTitle.trim()) return;
    await createHRPosition({ title: posTitle.trim() });
    setPosTitle('');
    onRefresh();
  };
  return (
    <div className="hr-section">
      <div className="hr-section-head">
        <div><h2>Organization</h2><p>Departments and positions used across employee records.</p></div>
      </div>
      <div className="hr-grid-2">
        <div className="hr-panel">
          <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
            <div className="hr-section-head"><div><h2>Departments</h2><p>{departments.length} configured</p></div></div>
            <div className="hr-toolbar" style={{ marginTop: 12 }}>
              <input className="hr-input" style={{ flex: 1 }} value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="New department" />
              <button className="hr-button hr-button-primary" onClick={createDept}><Plus size={14} /> Add</button>
            </div>
          </div>
          <div className="hr-list">
            {departments.map((department) => (
              <div key={department.id} className="hr-list-row" style={{ cursor: 'default' }}>
                <div className="hr-row-main">
                  <div className="hr-row-title">{department.name}</div>
                  <div className="hr-row-sub">{department.headcount ?? 0} employees</div>
                </div>
                <span className="hr-badge">{department.is_active ? 'Active' : 'Archived'}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="hr-panel">
          <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
            <div className="hr-section-head"><div><h2>Positions</h2><p>{positions.length} configured</p></div></div>
            <div className="hr-toolbar" style={{ marginTop: 12 }}>
              <input className="hr-input" style={{ flex: 1 }} value={posTitle} onChange={(e) => setPosTitle(e.target.value)} placeholder="New position" />
              <button className="hr-button hr-button-primary" onClick={createPos}><Plus size={14} /> Add</button>
            </div>
          </div>
          <div className="hr-list">
            {positions.map((position) => (
              <div key={position.id} className="hr-list-row" style={{ cursor: 'default' }}>
                <div className="hr-row-main">
                  <div className="hr-row-title">{position.title}</div>
                  <div className="hr-row-sub">{position.department_name || 'No department'} · {position.grade || 'No grade'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function HRPayroll({
  runs,
  dashboard,
  onRefresh,
}: {
  runs: HRPayrollRun[];
  dashboard: HRDashboardData | null;
  onRefresh: () => void;
}) {
  const { isAdmin, isHR } = getAttendanceViewerRoles();
  const [busy, setBusy] = useState<number | null>(null);
  const openPeriod = dashboard?.periods.find((period) => period.status === 'open') || dashboard?.periods[0];
  const createRun = async () => {
    if (!openPeriod) return;
    setBusy(-1);
    try {
      await createHRPayrollRun({ period_id: openPeriod.id });
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to create payroll run.');
    } finally {
      setBusy(null);
    }
  };
  const act = async (id: number, action: 'prepare' | 'approve' | 'lock') => {
    setBusy(id);
    try {
      await actOnHRPayrollRun(id, action);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update payroll run.');
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="hr-section">
      <div className="hr-section-head">
        <div><h2>Payroll run</h2><p>HR prepares the numbers; Admin approves and locks the run.</p></div>
        <button className="hr-button hr-button-primary" onClick={createRun} disabled={!openPeriod || busy !== null}>
          <Plus size={14} /> Prepare period
        </button>
      </div>

      <div className="hr-panel">
        <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
          <div className="hr-section-head">
            <div>
              <h2>{openPeriod?.label || 'No open period'}</h2>
              <p>{openPeriod ? `${openPeriod.start_date} → ${openPeriod.end_date || 'Open'}` : 'Start an attendance period first.'}</p>
            </div>
          </div>
        </div>
        {runs.length === 0 ? (
          <div className="hr-empty">No payroll run yet. Create one for the current period.</div>
        ) : (
          <div className="hr-list">
            {runs.map((run) => (
              <div key={run.id} className="hr-list-row" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                <div className="hr-row-main">
                  <div className="hr-row-title">{run.period_label} · {run.status}</div>
                  <div className="hr-row-sub">
                    {run.totals?.employees ?? 0} employees · {run.totals?.total_hours ?? 0}h · penalty {run.totals?.total_penalty_hours ?? 0}h
                    {run.prepared_by_name ? ` · prepared by ${run.prepared_by_name}` : ''}
                    {run.approved_by_name ? ` · approved by ${run.approved_by_name}` : ''}
                  </div>
                </div>
                <span className={`hr-badge hr-badge-${run.status === 'locked' || run.status === 'approved' ? 'active' : 'pending'}`}>{run.status}</span>
                <div className="hr-toolbar">
                  {isHR && run.status === 'draft' && <button className="hr-button hr-button-primary" disabled={busy === run.id} onClick={() => act(run.id, 'prepare')}>Prepare</button>}
                  {isAdmin && run.status === 'prepared' && <button className="hr-button hr-button-primary" disabled={busy === run.id} onClick={() => act(run.id, 'approve')}>Approve</button>}
                  {isAdmin && run.status === 'approved' && <button className="hr-button hr-button-danger" disabled={busy === run.id} onClick={() => act(run.id, 'lock')}>Lock</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hr-panel hr-panel-pad">
        <div className="hr-section-head" style={{ marginBottom: 12 }}>
          <div><h2>Payroll workspace</h2><p>Salary configuration, overtime, loans, and exports.</p></div>
        </div>
        <AttendanceDashboard initialTab="payroll" />
      </div>
    </div>
  );
}

function HRReports({ dashboard, employees }: { dashboard: HRDashboardData | null; employees: HREmployee[] }) {
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    employees.forEach((employee) => {
      counts[employee.status] = (counts[employee.status] || 0) + 1;
    });
    return counts;
  }, [employees]);
  return (
    <div className="hr-section">
      <div className="hr-section-head">
        <div><h2>Workforce report</h2><p>Real counts from the employee records.</p></div>
      </div>
      <div className="hr-panel hr-panel-pad">
        <div className="hr-kv">
          {Object.entries(statusCounts).map(([status, count]) => (
            <div key={status} className="hr-kv-item">
              <div className="hr-kv-label">{status.replace('_', ' ')}</div>
              <div className="hr-kv-value">{count}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="hr-panel">
        <div className="hr-panel-pad" style={{ borderBottom: '1px solid var(--hr-line)' }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Headcount by department</h2>
        </div>
        <div className="hr-list">
          {(dashboard?.departments || []).map((row) => (
            <div key={row.department} className="hr-list-row" style={{ cursor: 'default' }}>
              <div className="hr-row-main">
                <div className="hr-row-title">{row.department}</div>
                <div className="hr-row-sub">{row.count} employees</div>
              </div>
              <div className="hr-badge">{row.count}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function HREmployeeDrawer({
  employeeId,
  documentTypes,
  leaveTypes,
  departments,
  positions,
  onClose,
  onChanged,
}: {
  employeeId: number;
  documentTypes: HRDocumentType[];
  leaveTypes: HRLeaveType[];
  departments: HRDepartment[];
  positions: HRPosition[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [employee, setEmployee] = useState<HREmployee | null>(null);
  const [balances, setBalances] = useState<HRLeaveBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'personal' | 'employment' | 'compensation' | 'documents' | 'leave'>('overview');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [uploadType, setUploadType] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [baseSalary, setBaseSalary] = useState('');
  const [transport, setTransport] = useState('');
  const [leaveType, setLeaveType] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, balanceRows] = await Promise.all([
        getHREmployee(employeeId),
        listHRLeaveBalances({ employee: employeeId }),
      ]);
      setEmployee(detail.employee);
      setBalances(balanceRows || []);
      const current = detail.employee.compensations?.find((comp) => comp.is_current);
      setBaseSalary(String(current?.base_salary ?? ''));
      setTransport(String(current?.transport_allowance ?? ''));
      setEditForm({
        full_name: detail.employee.full_name || '',
        phone: detail.employee.phone || '',
        work_email: detail.employee.work_email || '',
        personal_email: detail.employee.personal_email || '',
        department: String(detail.employee.department || ''),
        position: String(detail.employee.position || ''),
        employment_type: detail.employee.employment_type || 'full_time',
        status: detail.employee.status || 'active',
        registration_date: detail.employee.registration_date || '',
      });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load employee.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveProfile = async () => {
    try {
      await updateHREmployee(employeeId, {
        ...editForm,
        department: editForm.department || null,
        position: editForm.position || null,
      });
      setEditing(false);
      await load();
      onChanged();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update employee.');
    }
  };

  const upload = async () => {
    if (!uploadType || !uploadFile) return;
    const form = new FormData();
    form.append('employee', String(employeeId));
    form.append('document_type', uploadType);
    form.append('file', uploadFile);
    try {
      await uploadHRDocument(form);
      setUploadFile(null);
      await load();
      onChanged();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to upload document.');
    }
  };

  const saveCompensation = async () => {
    try {
      await createHRCompensation(employeeId, {
        base_salary: baseSalary,
        transport_allowance: transport,
      });
      await load();
      onChanged();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save compensation.');
    }
  };

  const requestLeave = async () => {
    if (!leaveType || !leaveStart || !leaveEnd) return;
    const form = new FormData();
    form.append('employee', String(employeeId));
    form.append('leave_type', leaveType);
    form.append('start_date', leaveStart);
    form.append('end_date', leaveEnd);
    form.append('reason', leaveReason);
    try {
      await createHRLeaveRequest(form);
      setLeaveReason('');
      await load();
      onChanged();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to create leave request.');
    }
  };

  return (
    <>
      <div className="hr-drawer-scrim" onClick={onClose} />
      <aside className="hr-drawer" aria-label="Employee profile">
        <div className="hr-drawer-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="hr-avatar" style={{ width: 44, height: 44, borderRadius: 12 }}>
                  {employee?.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '—'}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, letterSpacing: '-0.02em' }}>{employee?.full_name || 'Employee'}</h2>
                  <p style={{ margin: '3px 0 0', color: 'var(--hr-muted)', fontSize: 12 }}>
                    {employee?.position_title || 'No position'} · {employee?.department_name || 'Unassigned'}
                  </p>
                </div>
              </div>
              <div className="hr-toolbar" style={{ marginTop: 12 }}>
                <span className={`hr-badge hr-badge-${employee?.status || 'active'}`}>{employee?.status?.replace('_', ' ') || '—'}</span>
                <span className="hr-badge">{employee?.employee_number || 'No employee number'}</span>
                <span className="hr-badge">Registered {employee?.registration_date || '—'}</span>
              </div>
            </div>
            <div className="hr-toolbar">
              <button className="hr-button hr-button-secondary" onClick={() => setEditing(!editing)}>{editing ? 'Cancel edit' : 'Edit'}</button>
              <button className="hr-button hr-button-quiet" onClick={onClose} aria-label="Close employee profile"><X size={18} /></button>
            </div>
          </div>
        </div>
        <div className="hr-tabs">
          {(['overview', 'personal', 'employment', 'compensation', 'documents', 'leave'] as const).map((item) => (
            <button key={item} className={`hr-tab ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
        <div className="hr-drawer-body">
          {employee && employee.details_complete === false && (
            <div className="hr-panel hr-panel-pad" style={{ marginBottom: 16, borderColor: 'var(--hr-warning)', background: 'color-mix(in srgb, var(--hr-warning) 6%, var(--hr-surface))' }}>
              <div className="hr-badge hr-badge-warning">Details not filled</div>
              <p style={{ margin: '8px 0 0', color: 'var(--hr-muted)', fontSize: 12 }}>
                Missing: {(employee.details_missing || []).join(', ') || 'core profile details'}.
              </p>
            </div>
          )}
          {editing && (
            <div className="hr-panel hr-panel-pad" style={{ marginBottom: 16 }}>
              <div className="hr-form-grid">
                <label className="hr-field full">Full name<input className="hr-input" value={editForm.full_name || ''} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} /></label>
                <label className="hr-field">Phone<input className="hr-input" value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></label>
                <label className="hr-field">Work email<input className="hr-input" value={editForm.work_email || ''} onChange={(e) => setEditForm({ ...editForm, work_email: e.target.value })} /></label>
                <label className="hr-field">Department<select className="hr-select" value={editForm.department || ''} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}><option value="">Unassigned</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
                <label className="hr-field">Position<select className="hr-select" value={editForm.position || ''} onChange={(e) => setEditForm({ ...editForm, position: e.target.value })}><option value="">Unassigned</option>{positions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
                <label className="hr-field">Employment<select className="hr-select" value={editForm.employment_type || 'full_time'} onChange={(e) => setEditForm({ ...editForm, employment_type: e.target.value })}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="intern">Intern</option><option value="consultant">Consultant</option></select></label>
                <label className="hr-field">Status<select className="hr-select" value={editForm.status || 'active'} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}><option value="active">Active</option><option value="probation">Probation</option><option value="on_leave">On leave</option><option value="suspended">Suspended</option><option value="terminated">Terminated</option></select></label>
                <label className="hr-field">Registration date<input className="hr-input" type="date" value={editForm.registration_date || ''} onChange={(e) => setEditForm({ ...editForm, registration_date: e.target.value })} /></label>
                <label className="hr-field">Personal email<input className="hr-input" value={editForm.personal_email || ''} onChange={(e) => setEditForm({ ...editForm, personal_email: e.target.value })} /></label>
              </div>
              <button className="hr-button hr-button-primary" style={{ marginTop: 12 }} onClick={saveProfile}>Save changes</button>
            </div>
          )}
          {error && <div className="hr-badge hr-badge-danger" style={{ marginBottom: 12 }}>{error}</div>}
          {loading && !employee ? (
            <><div className="hr-skeleton" /><div className="hr-skeleton" /></>
          ) : !employee ? (
            <div className="hr-empty">Employee not found.</div>
          ) : tab === 'overview' ? (
            <div className="hr-stack">
              <div className="hr-kv">
                <HRKV label="Phone" value={employee.phone || '—'} />
                <HRKV label="Work email" value={employee.work_email || '—'} />
                <HRKV label="Manager" value={employee.manager_name || '—'} />
                <HRKV label="Employment" value={employee.employment_type.replace('_', ' ')} />
                <HRKV label="Emergency contact" value={employee.emergency_contact_name || '—'} />
                <HRKV label="Documents" value={`${employee.document_verified ?? 0} verified / ${employee.document_total ?? 0}`} />
              </div>
              {employee.current_compensation && (
                <div className="hr-panel hr-panel-pad">
                  <div className="hr-kv-label">Current compensation</div>
                  <div className="hr-kv-value">{Number(employee.current_compensation.base_salary).toLocaleString()} {employee.current_compensation.currency} base · {Number(employee.current_compensation.transport_allowance).toLocaleString()} transport</div>
                </div>
              )}
            </div>
          ) : tab === 'personal' ? (
            <div className="hr-kv">
              <HRKV label="Gender" value={employee.gender || '—'} />
              <HRKV label="Date of birth" value={employee.date_of_birth || '—'} />
              <HRKV label="Nationality" value={employee.nationality || '—'} />
              <HRKV label="Marital status" value={employee.marital_status || '—'} />
              <HRKV label="Address" value={[employee.address, employee.city, employee.region].filter(Boolean).join(', ') || '—'} />
              <HRKV label="Personal email" value={employee.personal_email || '—'} />
            </div>
          ) : tab === 'employment' ? (
            <div className="hr-kv">
              <HRKV label="Employee number" value={employee.employee_number || '—'} />
              <HRKV label="Department" value={employee.department_name || '—'} />
              <HRKV label="Position" value={employee.position_title || '—'} />
              <HRKV label="Manager" value={employee.manager_name || '—'} />
              <HRKV label="Employment type" value={employee.employment_type.replace('_', ' ')} />
              <HRKV label="Status" value={employee.status.replace('_', ' ')} />
              <HRKV label="Probation ends" value={employee.probation_end_date || '—'} />
              <HRKV label="Contract ends" value={employee.contract_end_date || '—'} />
            </div>
          ) : tab === 'compensation' ? (
            <div className="hr-stack">
              <div className="hr-panel hr-panel-pad">
                <div className="hr-form-grid">
                  <label className="hr-field">Base salary<input className="hr-input" type="number" value={baseSalary ?? ''} onChange={(e) => setBaseSalary(e.target.value)} /></label>
                  <label className="hr-field">Transport allowance<input className="hr-input" type="number" value={transport ?? ''} onChange={(e) => setTransport(e.target.value)} /></label>
                </div>
                <button className="hr-button hr-button-primary" style={{ marginTop: 12 }} onClick={saveCompensation}>Save compensation</button>
              </div>
              <div className="hr-panel">
                <div className="hr-list">
                  {(employee.compensations || []).map((comp) => (
                    <div key={comp.id} className="hr-list-row" style={{ cursor: 'default' }}>
                      <div className="hr-row-main">
                        <div className="hr-row-title">{Number(comp.base_salary).toLocaleString()} {comp.currency}</div>
                        <div className="hr-row-sub">From {comp.effective_from} · {comp.is_current ? 'Current' : 'History'} · {comp.change_reason || 'No reason'}</div>
                      </div>
                      <span className={`hr-badge ${comp.is_current ? 'hr-badge-active' : ''}`}>{comp.is_current ? 'Current' : 'History'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === 'documents' ? (
            <div className="hr-stack">
              <div className="hr-panel hr-panel-pad">
                <div className="hr-form-grid">
                  <label className="hr-field">Document type<select className="hr-select" value={uploadType} onChange={(e) => setUploadType(e.target.value)}><option value="">Select type</option>{documentTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
                  <label className="hr-field">File<input className="hr-input" type="file" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} /></label>
                </div>
                <button className="hr-button hr-button-primary" style={{ marginTop: 12 }} onClick={upload}>Upload</button>
              </div>
              <div className="hr-panel">
                {(employee.documents || []).length === 0 ? <div className="hr-empty">No documents yet.</div> : (
                  <div className="hr-list">
                    {employee.documents?.map((document) => (
                      <div key={document.id} className="hr-list-row" style={{ cursor: 'default' }}>
                        <FileText size={17} style={{ color: 'var(--hr-muted)' }} />
                        <div className="hr-row-main"><div className="hr-row-title">{document.document_type_name}</div><div className="hr-row-sub">{document.expiry_date ? `Expires ${document.expiry_date}` : 'No expiry'}</div></div>
                        <span className={`hr-badge hr-badge-${document.status}`}>{document.status}</span>
                        {document.file_url && <a className="hr-button hr-button-quiet" href={document.file_url} target="_blank" rel="noreferrer">View</a>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hr-stack">
              <div className="hr-panel hr-panel-pad">
                <div className="hr-form-grid">
                  <label className="hr-field">Leave type<select className="hr-select" value={leaveType} onChange={(e) => setLeaveType(e.target.value)}><option value="">Select type</option>{leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
                  <label className="hr-field">Start<input className="hr-input" type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} /></label>
                  <label className="hr-field">End<input className="hr-input" type="date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} /></label>
                  <label className="hr-field full">Reason<textarea className="hr-textarea" value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} /></label>
                </div>
                <button className="hr-button hr-button-primary" style={{ marginTop: 12 }} onClick={requestLeave}>Request leave</button>
              </div>
              <div className="hr-panel">
                {balances.length === 0 ? <div className="hr-empty">No leave balances configured.</div> : (
                  <div className="hr-list">
                    {balances.map((balance) => (
                      <div key={balance.id} className="hr-list-row" style={{ cursor: 'default' }}>
                        <div className="hr-row-main"><div className="hr-row-title">{balance.leave_type_name}</div><div className="hr-row-sub">{balance.year} · {balance.remaining} remaining</div></div>
                        <span className="hr-badge">{balance.entitlement} entitled</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function HRKV({ label, value }: { label: string; value: string }) {
  return (
    <div className="hr-kv-item">
      <div className="hr-kv-label">{label}</div>
      <div className="hr-kv-value">{value}</div>
    </div>
  );
}

function HRAddEmployeeDrawer({
  departments,
  positions,
  employees,
  onClose,
  onCreated,
}: {
  departments: HRDepartment[];
  positions: HRPosition[];
  employees: HREmployee[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    personal_email: '',
    department: '',
    position: '',
    manager: '',
    employment_type: 'full_time',
    status: 'active',
    registration_date: new Date().toISOString().slice(0, 10),
    base_salary: '',
    transport_allowance: '',
    attendance_mode: 'zkt',
    telegram_id: '',
    telegram_username: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!form.full_name.trim()) {
      setError('Full name is required.');
      return;
    }
    if (form.attendance_mode === 'photo' && !form.telegram_id.trim()) {
      setError('Telegram ID is required for outsider photo attendance.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createHREmployee({
        ...form,
        department: form.department || null,
        position: form.position || null,
        manager: form.manager || null,
        compensation: {
          base_salary: form.base_salary || 0,
          transport_allowance: form.transport_allowance || 0,
          effective_from: form.registration_date,
        },
      });
      onCreated();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create employee.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="hr-drawer-scrim" onClick={onClose} />
      <aside className="hr-drawer" aria-label="Add employee">
        <div className="hr-drawer-head">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <div><h2 style={{ margin: 0, fontSize: 20 }}>Add employee</h2><p style={{ margin: '3px 0 0', color: 'var(--hr-muted)', fontSize: 12 }}>Create the core employee record. Documents can be added next.</p></div>
            <button className="hr-button hr-button-quiet" onClick={onClose} aria-label="Close"><X size={18} /></button>
          </div>
        </div>
        <div className="hr-drawer-body">
          {error && <div className="hr-badge hr-badge-danger" style={{ marginBottom: 12 }}>{error}</div>}
          <div className="hr-form-grid">
            <label className="hr-field full">Full name<input className="hr-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
            <label className="hr-field">Phone<input className="hr-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="hr-field">Personal email<input className="hr-input" value={form.personal_email} onChange={(e) => setForm({ ...form, personal_email: e.target.value })} /></label>
            <label className="hr-field">Department<select className="hr-select" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}><option value="">Unassigned</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
            <label className="hr-field">Position<select className="hr-select" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}><option value="">Unassigned</option>{positions.map((position) => <option key={position.id} value={position.id}>{position.title}</option>)}</select></label>
            <label className="hr-field">Manager<select className="hr-select" value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })}><option value="">None</option>{employees.filter((employee) => employee.status !== 'terminated').map((employee) => <option key={employee.id} value={employee.id}>{employee.full_name}</option>)}</select></label>
            <label className="hr-field">Employment type<select className="hr-select" value={form.employment_type} onChange={(e) => setForm({ ...form, employment_type: e.target.value })}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="intern">Intern</option><option value="consultant">Consultant</option></select></label>
            <label className="hr-field">Attendance type<select className="hr-select" value={form.attendance_mode} onChange={(e) => setForm({ ...form, attendance_mode: e.target.value })}><option value="zkt">ZKT fingerprint</option><option value="photo">Outsider / photo attendance</option></select></label>
            {form.attendance_mode === 'photo' && (
              <>
                <label className="hr-field">Telegram ID<input className="hr-input" inputMode="numeric" value={form.telegram_id} onChange={(e) => setForm({ ...form, telegram_id: e.target.value })} placeholder="e.g. 5301464167" /></label>
                <label className="hr-field">Telegram username<input className="hr-input" value={form.telegram_username} onChange={(e) => setForm({ ...form, telegram_username: e.target.value })} placeholder="@username (optional)" /></label>
              </>
            )}
            <label className="hr-field">Status<select className="hr-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="probation">Probation</option><option value="on_leave">On leave</option><option value="suspended">Suspended</option><option value="terminated">Terminated</option></select></label>
            <label className="hr-field">Registration date<input className="hr-input" type="date" value={form.registration_date} onChange={(e) => setForm({ ...form, registration_date: e.target.value })} /></label>
            <label className="hr-field">Base salary<input className="hr-input" type="number" value={form.base_salary} onChange={(e) => setForm({ ...form, base_salary: e.target.value })} /></label>
            <label className="hr-field">Transport allowance<input className="hr-input" type="number" value={form.transport_allowance} onChange={(e) => setForm({ ...form, transport_allowance: e.target.value })} /></label>
          </div>
        </div>
        <div className="hr-drawer-foot">
          <button className="hr-button hr-button-secondary" onClick={onClose}>Cancel</button>
          <button className="hr-button hr-button-primary" disabled={saving} onClick={submit}>{saving ? 'Creating...' : 'Create employee'}</button>
        </div>
      </aside>
    </>
  );
}
