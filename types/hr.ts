export type HREmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';
export type HREmployeeStatus = 'active' | 'probation' | 'on_leave' | 'suspended' | 'terminated';

export interface HRDepartment {
  id: number;
  name: string;
  code: string;
  description: string;
  manager: number | null;
  manager_name?: string | null;
  parent: number | null;
  is_active: boolean;
  headcount?: number;
}

export interface HRPosition {
  id: number;
  title: string;
  code: string;
  department: number | null;
  department_name?: string | null;
  grade: string;
  description: string;
  is_active: boolean;
}

export interface HRCompensation {
  id: number;
  employee: number;
  base_salary: string;
  transport_allowance: string;
  housing_allowance: string;
  other_allowance: string;
  currency: string;
  pay_frequency: string;
  effective_from: string;
  effective_to: string | null;
  is_current: boolean;
  change_reason: string;
  approved_by: number | null;
  approved_by_name?: string | null;
  created_at: string;
}

export interface HRDocument {
  id: number;
  employee: number;
  employee_name?: string;
  document_type: number;
  document_type_name?: string;
  title: string;
  file?: string;
  file_url: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  status: 'missing' | 'pending' | 'verified' | 'rejected' | 'expired';
  note: string;
  created_at: string;
  verified_at: string | null;
}

export interface HREmployee {
  id: number;
  employee_number: string | null;
  full_name: string;
  preferred_name: string;
  profile_photo?: string | null;
  department: number | null;
  department_name?: string | null;
  position: number | null;
  position_title?: string | null;
  manager: number | null;
  manager_name?: string | null;
  employment_type: HREmploymentType;
  status: HREmployeeStatus;
  registration_date: string;
  phone: string;
  work_email: string;
  personal_email: string;
  user: number | null;
  attendance_user: number | null;
  attendance_mode?: 'zkt' | 'photo' | '';
  connected?: boolean;
  details_complete?: boolean;
  details_missing?: string[];
  current_compensation?: {
    base_salary: string;
    transport_allowance: string;
    currency: string;
    effective_from: string;
  } | null;
  document_verified?: number;
  document_total?: number;
  gender?: string;
  date_of_birth?: string | null;
  marital_status?: string;
  nationality?: string;
  alternate_phone?: string;
  address?: string;
  city?: string;
  region?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  work_location?: string;
  probation_end_date?: string | null;
  contract_end_date?: string | null;
  termination_date?: string | null;
  termination_reason?: string;
  bank_name?: string;
  bank_account_name?: string;
  bank_account_number?: string;
  tin_number?: string;
  pension_number?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  direct_reports?: Array<{ id: number; full_name: string; position: string | null }>;
  documents?: HRDocument[];
  compensations?: HRCompensation[];
  leave_balances?: HRLeaveBalance[];
}

export interface HRLeaveBalance {
  id: number;
  employee: number;
  employee_name?: string;
  leave_type: number;
  leave_type_name?: string;
  year: number;
  entitlement: string;
  used: string;
  pending: string;
  remaining: string;
}

export interface HRLeaveType {
  id: number;
  name: string;
  code: string;
  paid: boolean;
  accrual_method: string;
  default_entitlement: string;
  requires_document: boolean;
  is_active: boolean;
}

export interface HRLeaveRequest {
  id: number;
  employee: number;
  employee_name?: string;
  leave_type: number;
  leave_type_name?: string;
  start_date: string;
  end_date: string;
  days: string;
  reason: string;
  status: 'pending_hr' | 'approved' | 'rejected' | 'cancelled';
  reviewed_by: number | null;
  reviewed_by_name?: string | null;
  reviewed_at: string | null;
  review_note: string;
  document?: string | null;
  created_at: string;
  updated_at: string;
}

export interface HRProfileChangeRequest {
  id: number;
  employee: number;
  employee_name?: string;
  requested_changes: Record<string, unknown>;
  status: 'pending_hr' | 'approved' | 'rejected';
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_note: string;
  created_at: string;
}

export interface HRPayrollRun {
  id: number;
  period: number;
  period_label: string;
  status: 'draft' | 'prepared' | 'approved' | 'locked';
  totals: Record<string, number>;
  prepared_by: number | null;
  prepared_by_name?: string | null;
  prepared_at: string | null;
  approved_by: number | null;
  approved_by_name?: string | null;
  approved_at: string | null;
  locked_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface HRDocumentType {
  id: number;
  name: string;
  code: string;
  requires_expiry: boolean;
  is_required: boolean;
  applies_to_employment_type: string;
  is_active: boolean;
}

export interface HRDashboard {
  employees: {
    total: number;
    active: number;
    probation: number;
    on_leave: number;
    suspended: number;
    terminated: number;
    new_this_month: number;
    connected?: number;
    details_incomplete?: number;
  };
  departments: Array<{ department: string; count: number }>;
  requests: {
    attendance: number;
    overtime: number;
    leave: number;
    profile_changes: number;
    total: number;
  };
  documents: { expiring_30_days: number; expired: number };
  data_quality: {
    missing_department: number;
    missing_position: number;
    missing_salary: number;
  };
  periods: Array<{
    id: number;
    label: string;
    status: string;
    start_date: string;
    end_date: string | null;
  }>;
  payroll_runs: Array<{
    id: number;
    period_id: number;
    period_label: string;
    status: string;
    totals: Record<string, number>;
  }>;
}

export interface HRApiError {
  response?: { data?: { error?: string; detail?: string } };
  message?: string;
}
