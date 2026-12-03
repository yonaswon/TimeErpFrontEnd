// Types for the Attendance & Salary Dashboard feature

export type FilterPreset = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'custom';

export type SalaryMode = 'hourly' | 'monthly';

export type DayExemption = 'holiday' | 'leave';

/** Keyed by date string "06 May 2026" — global holidays apply to all employees */
export type HolidaySet = Set<string>;

/** Keyed by "zkt_user_id:date" — per-employee known leave */
export type DayExemptionMap = Record<string, DayExemption>;

export type AttendancePeriodStatus = 'open' | 'closed';

export interface AttendancePeriod {
  id: number;
  start_date: string;
  end_date: string | null;
  status: AttendancePeriodStatus;
  label: string;
  ethiopian_label: string;
  snapshot?: any;
  created_at: string;
  closed_at: string | null;
  created_by?: string | null;
  closed_by?: string | null;
}

export type RequestStatus = 'pending' | 'finance_approved' | 'approved' | 'rejected' | 'cancelled';

export interface AttendanceEditRequest {
  id: number;
  zkt_user_id: string;
  employee_name: string;
  is_assembly_team: boolean;
  date: string;
  date_iso: string;
  original_check_in: string;
  original_check_out: string;
  requested_check_in: string;
  requested_check_out: string;
  approved_check_in: string;
  approved_check_out: string;
  reason: string;
  status: RequestStatus;
  penalty_minutes: number;
  period_id: number | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string;
  finance_reviewed_by?: string | null;
  finance_reviewed_at?: string | null;
  finance_note?: string;
  finance_check_in?: string;
  finance_check_out?: string;
  created_at: string;
}

export interface AttendanceUserItem {
  zkt_user_id: string;
  name?: string;
  name_in_zkt: string;
  connected: boolean;
  connected_user: {
    id: number;
    username: string;
    telegram_user_name: string;
    telegram_id: number;
    full_name?: string;
    roles: string[];
  } | null;
  is_assembly_team: boolean;
  is_hidden: boolean;
  connected_at: string | null;
}

export interface ConnectableUser {
  id: number;
  username: string;
  telegram_user_name: string;
  telegram_id: number;
  full_name?: string;
  display_name?: string;
  roles: string[];
}

export interface DailyLog {
  date: string; // "06 May 2026"
  date_iso?: string;
  ethiopian_date?: string;
  day_of_week?: string;
  check_in: string; // "08:05 AM", "Missed", or "Absent"
  check_out: string; // "05:10 PM", "Missed", or "Absent"
  display_check_in?: string;
  display_check_out?: string;
  all_punches: string[];
  photo_punches?: string[];
  attendance_source?: 'zkt' | 'photo' | 'mixed' | 'photo_fallback' | 'edit' | 'none';
  photo_captures?: Array<{
    id: number;
    direction: 'in' | 'out';
    detected_at?: string | null;
    detected_time_text?: string;
    status: string;
    zkt_match_status?: string;
    zkt_delta_seconds?: number | null;
    image_url: string;
  }>;
  photo_verified?: boolean;
  photo_mismatch?: boolean;
  hours: number;
  missed_in: boolean;
  missed_out: boolean;
  absent: boolean; // true = no biometric tap at all that day
  auto_checkout?: boolean;
  delay_minutes?: number;
  early_leave_minutes?: number;
  penalty_minutes?: number;
  is_sunday?: boolean;
  is_holiday?: boolean;
  is_leave?: boolean;
  status?: string;
  edit?: {
    original_check_in?: string;
    original_check_out?: string;
    approved_check_in?: string;
    approved_check_out?: string;
  } | null;
  request?: AttendanceEditRequest | null;
}

export interface EmployeeStat {
  zkt_user_id: string;
  name: string;
  telegram_username: string;
  connected?: boolean;
  connected_user?: {
    id: number;
    username: string;
    telegram_user_name: string;
    telegram_id: number;
    roles: string[];
  } | null;
  is_assembly_team?: boolean;
  attendance_mode?: 'zkt' | 'photo';
  is_hidden?: boolean;
  working_days: number;
  absent_days: number;
  total_hours: number;
  avg_hours: number;
  delays: number;
  total_delay_minutes?: number;
  early_birds: number;
  early_leave_count?: number;
  total_early_leave_minutes?: number;
  missed_checkouts: number;
  missed_checkins: number;
  penalty_minutes?: number;
  penalty_hours?: number;
  penalty_amount?: number;
  hourly_rate?: number;
  minute_rate?: number;
  salary_configured?: boolean;
  expected_hours?: number;
  pending_requests?: number;
  pending_finance_requests?: number;
  pending_admin_requests?: number;
  daily_logs: DailyLog[];
}

export interface AttendanceResponse {
  start_date: string;
  end_date: string;
  ethiopian_start?: string;
  ethiopian_end?: string;
  ethiopian_range?: string;
  period?: AttendancePeriod | null;
  frozen?: boolean;
  totals?: {
    employees: number;
    connected: number;
    assembly: number;
    workdays: number;
    present_days: number;
    absent_days: number;
    late_count: number;
    total_delay_minutes: number;
    early_leave_count: number;
    total_early_leave_minutes: number;
    total_penalty_minutes: number;
    total_penalty_hours: number;
    total_penalty_amount?: number;
    total_hours: number;
    pending_requests: number;
    pending_finance_requests?: number;
    pending_admin_requests?: number;
  };
  stats: EmployeeStat[];
  setup_required?: boolean;
  zkt_last_synced_at?: string | null;
  zkt_users_count?: number;
  zkt_attendance_count?: number;
}

export interface SelfAttendanceResponse {
  connected: boolean;
  employee: {
    zkt_user_id: string;
    name: string;
    attendance_mode?: 'zkt' | 'photo';
    telegram_username: string;
    is_assembly_team: boolean;
  } | null;
  period: AttendancePeriod | null;
  periods: AttendancePeriod[];
  summary: {
    working_days: number;
    absent_days: number;
    total_hours: number;
    total_delay_minutes: number;
    early_leave_count: number;
    total_early_leave_minutes: number;
    penalty_minutes: number;
    penalty_hours: number;
    penalty_amount?: number;
    hourly_rate?: number;
    minute_rate?: number;
    salary_configured?: boolean;
    missed_checkins: number;
    missed_checkouts: number;
    expected_hours: number;
    delays: number;
  } | null;
  daily_logs: DailyLog[];
  requests: AttendanceEditRequest[];
  zkt_last_synced_at?: string | null;
  captures?: Array<{
    id: number;
    direction: 'in' | 'out';
    image_url: string;
    server_captured_at: string;
    detected_time_text?: string;
    status: string;
    rejection_reason?: string;
    zkt_match_status?: string;
  }>;
  today_punches?: string[];
  unverified_punches?: string[];
}

export interface EditTarget {
  employeeId: string;
  date: string;
  missingField: 'check_in' | 'check_out';
  existingTime: string;
}

// Keyed by "zkt_user_id:date"
export type LocalEditsMap = Record<string, {
  check_in?: string;
  check_out?: string;
  original_check_in?: string;
  original_check_out?: string;
  was_absent?: boolean;
  was_missed_out?: boolean;
}>;
export type DayEdits = { check_in?: string; check_out?: string };

// ─── Overtime & Loan types ────────────────────────────────────────────────────

export type OvertimeType = 'after_work' | 'sunday' | 'holiday';

export interface OvertimeEntry {
  id: string; // client-side uuid or request-generated id
  hours: number;
  type: OvertimeType;
  amount: number; // calculated: basicSalary/30/8 * hours * multiplier
  date?: string;
  request_id?: number;
  participant_id?: number;
  source?: 'overtime_request' | string;
}

export interface PayrollExtra {
  overtime_entries: OvertimeEntry[];
  loan_amount: number;
}

/** Keyed by zkt_user_id */
export type PayrollExtrasMap = Record<string, PayrollExtra>;

// ─── Payroll types ───────────────────────────────────────────────────────────

export interface PayrollConfig {
  agreedNetPays: Record<string, string>;
  workingDays: Record<string, string>;
  transports: Record<string, string>;
  taxableTransports: Record<string, string>;
  defaultTransport: string;
  ignoreTimePenalty: Record<string, boolean>;
}

export interface PayrollRow {
  zkt_user_id: string;
  name: string;
  position: string;
  agreedNetPay: number;
  basicSalary: number;
  workingDays: number;
  salaryForWorkingDays: number;
  nonTaxableTransport: number;
  taxableTransport: number;
  overtimeTotal: number;
  hourPenaltyAmount: number;
  grossPay: number;
  taxableIncome: number;
  incomeTax: number;
  pensionEmployee: number;
  pensionEmployer: number;
  loanAmount: number;
  totalDeduction: number;
  netPay: number;
  penaltyHours: number;
  expectedHours: number;
}
