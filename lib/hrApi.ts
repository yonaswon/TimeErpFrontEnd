import api from '@/api';
import type {
  HRDashboard,
  HRDepartment,
  HRDocument,
  HRDocumentType,
  HREmployee,
  HRLeaveBalance,
  HRLeaveRequest,
  HRLeaveType,
  HRPayrollRun,
  HRPosition,
  HRProfileChangeRequest,
} from '@/types/hr';

const BASE = '/hr';

export async function getHRDashboard(): Promise<HRDashboard> {
  const res = await api.get(`${BASE}/dashboard/`);
  return res.data;
}

export async function listHREmployees(params: Record<string, string | number | undefined> = {}) {
  const res = await api.get(`${BASE}/employees/`, { params });
  return res.data as { employees: HREmployee[]; total: number; limit: number; offset: number };
}

export async function getHREmployee(id: number) {
  const res = await api.get(`${BASE}/employees/${id}/`);
  return res.data as { employee: HREmployee; document_compliance: Record<string, unknown> };
}

export async function createHREmployee(payload: Record<string, unknown>) {
  const res = await api.post(`${BASE}/employees/`, payload);
  return res.data.employee as HREmployee;
}

export async function updateHREmployee(id: number, payload: Record<string, unknown>) {
  const res = await api.patch(`${BASE}/employees/${id}/`, payload);
  return res.data.employee as HREmployee;
}

export async function listHRDepartments() {
  const res = await api.get(`${BASE}/departments/`);
  return res.data.departments as HRDepartment[];
}

export async function createHRDepartment(payload: Partial<HRDepartment>) {
  const res = await api.post(`${BASE}/departments/`, payload);
  return res.data as HRDepartment;
}

export async function listHRPositions() {
  const res = await api.get(`${BASE}/positions/`);
  return res.data.positions as HRPosition[];
}

export async function createHRPosition(payload: Partial<HRPosition>) {
  const res = await api.post(`${BASE}/positions/`, payload);
  return res.data as HRPosition;
}

export async function listHRDocuments(params: Record<string, string | number | undefined> = {}) {
  const res = await api.get(`${BASE}/documents/`, { params });
  return res.data.documents as HRDocument[];
}

export async function uploadHRDocument(form: FormData) {
  const res = await api.post(`${BASE}/documents/`, form);
  return res.data.document as HRDocument;
}

export async function reviewHRDocument(documentId: number, payload: Record<string, unknown>) {
  const res = await api.post(`${BASE}/documents/${documentId}/verify/`, payload);
  return res.data.document as HRDocument;
}

export async function listHRDocumentTypes() {
  const res = await api.get(`${BASE}/document-types/`);
  return res.data.document_types as HRDocumentType[];
}

export async function listHRCompensations(employeeId: number) {
  const res = await api.get(`${BASE}/employees/${employeeId}/compensation/`);
  return res.data.compensations;
}

export async function createHRCompensation(employeeId: number, payload: Record<string, unknown>) {
  const res = await api.post(`${BASE}/employees/${employeeId}/compensation/`, payload);
  return res.data.compensation;
}

export async function listHRLeaveTypes() {
  const res = await api.get(`${BASE}/leave-types/`);
  return res.data.leave_types as HRLeaveType[];
}

export async function listHRLeaveRequests(params: Record<string, string | number | undefined> = {}) {
  const res = await api.get(`${BASE}/leave-requests/`, { params });
  return res.data.leave_requests as HRLeaveRequest[];
}

export async function createHRLeaveRequest(form: FormData) {
  const res = await api.post(`${BASE}/leave-requests/`, form);
  return res.data.leave_request as HRLeaveRequest;
}

export async function reviewHRLeaveRequest(id: number, payload: Record<string, unknown>) {
  const res = await api.post(`${BASE}/leave-requests/${id}/review/`, payload);
  return res.data.leave_request as HRLeaveRequest;
}

export async function listHRLeaveBalances(params: Record<string, string | number | undefined> = {}) {
  const res = await api.get(`${BASE}/leave-balances/`, { params });
  return res.data.balances as HRLeaveBalance[];
}

export async function listHRProfileChanges(params: Record<string, string | number | undefined> = {}) {
  const res = await api.get(`${BASE}/profile-change-requests/`, { params });
  return res.data.profile_change_requests as HRProfileChangeRequest[];
}

export async function reviewHRProfileChange(id: number, payload: Record<string, unknown>) {
  const res = await api.post(`${BASE}/profile-change-requests/${id}/review/`, payload);
  return res.data.profile_change_request as HRProfileChangeRequest;
}

export async function listHRPayrollRuns() {
  const res = await api.get(`${BASE}/payroll-runs/`);
  return res.data.payroll_runs as HRPayrollRun[];
}

export async function createHRPayrollRun(payload: Record<string, unknown>) {
  const res = await api.post(`${BASE}/payroll-runs/`, payload);
  return res.data.payroll_run as HRPayrollRun;
}

export async function actOnHRPayrollRun(id: number, action: 'prepare' | 'approve' | 'lock') {
  const res = await api.post(`${BASE}/payroll-runs/${id}/${action}/`);
  return res.data.payroll_run as HRPayrollRun;
}

export async function getHRFinanceSummary(periodId?: number) {
  const res = await api.get(`${BASE}/finance-summary/`, {
    params: periodId ? { period_id: periodId } : undefined,
  });
  return res.data;
}

export async function getHRMe() {
  const res = await api.get(`${BASE}/me/`);
  return res.data;
}
