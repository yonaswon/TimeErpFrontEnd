import api from '../../../api';
import type {
  OvertimeAdminUpdatePayload,
  OvertimeCreatePayload,
  OvertimeEligibleUser,
  OvertimeListResponse,
  OvertimeRequest,
} from './overtimeTypes';

const BASE = '/lead/attendance/overtime-requests';

export interface OvertimeListParams {
  status?: string;
  overtime_type?: string;
  period_id?: number | string;
  date_from?: string;
  date_to?: string;
  employee?: string;
  search?: string;
  workspace?: 'hr' | 'admin';
}

export async function listOvertimeRequests(params: OvertimeListParams = {}): Promise<OvertimeListResponse> {
  const res = await api.get<OvertimeListResponse>(`${BASE}/`, { params });
  return res.data;
}

export async function getOvertimeRequest(
  id: number,
  workspace?: 'hr' | 'admin'
): Promise<OvertimeRequest> {
  const res = await api.get<{ request: OvertimeRequest }>(`${BASE}/${id}/`, {
    params: workspace ? { workspace } : undefined,
  });
  return res.data.request;
}

export async function createOvertimeRequest(payload: OvertimeCreatePayload): Promise<OvertimeRequest> {
  const res = await api.post<{ request: OvertimeRequest }>(`${BASE}/`, payload);
  return res.data.request;
}

export async function updateOvertimeRequest(
  id: number,
  payload: OvertimeAdminUpdatePayload
): Promise<OvertimeRequest> {
  const res = await api.patch<{ request: OvertimeRequest }>(`${BASE}/${id}/`, payload);
  return res.data.request;
}

export async function reviewOvertimeRequest(
  id: number,
  payload: OvertimeAdminUpdatePayload & {
    action: 'approve' | 'reject';
    note?: string;
    workspace?: 'hr' | 'admin';
  }
): Promise<OvertimeRequest> {
  const res = await api.post<{ request: OvertimeRequest }>(`${BASE}/${id}/review/`, payload);
  return res.data.request;
}

export async function startOvertimeRequest(id: number, startedAt?: string): Promise<OvertimeRequest> {
  const res = await api.post<{ request: OvertimeRequest }>(`${BASE}/${id}/start/`, {
    started_at: startedAt || undefined,
  });
  return res.data.request;
}

export async function completeOvertimeRequest(
  id: number,
  data: { endedAt: string; note?: string; files: File[] }
): Promise<OvertimeRequest> {
  const form = new FormData();
  form.append('ended_at', data.endedAt);
  if (data.note) form.append('note', data.note);
  data.files.forEach((file) => form.append('proof_images', file));
  const res = await api.post<{ request: OvertimeRequest }>(`${BASE}/${id}/complete/`, form);
  return res.data.request;
}

export async function adminCompleteOvertimeParticipant(
  requestId: number,
  participantId: number,
  data: {
    startedAt: string;
    endedAt: string;
    payableHours?: string | number;
    note?: string;
    files?: File[];
  }
): Promise<OvertimeRequest> {
  const form = new FormData();
  form.append('started_at', data.startedAt);
  form.append('ended_at', data.endedAt);
  if (data.payableHours !== undefined && data.payableHours !== '') {
    form.append('payable_hours', String(data.payableHours));
  }
  if (data.note) form.append('note', data.note);
  (data.files || []).forEach((file) => form.append('proof_images', file));
  const res = await api.post<{ request: OvertimeRequest }>(
    `${BASE}/${requestId}/participants/${participantId}/complete/`,
    form
  );
  return res.data.request;
}

export async function removeOvertimeParticipant(
  requestId: number,
  participantId: number,
  reason: string
): Promise<OvertimeRequest> {
  const res = await api.delete<{ request: OvertimeRequest }>(
    `${BASE}/${requestId}/participants/${participantId}/`,
    { data: { reason } }
  );
  return res.data.request;
}

export async function updateOvertimePayableHours(
  requestId: number,
  participantId: number,
  payableHours: number | string,
  reason: string
): Promise<OvertimeRequest> {
  const res = await api.patch<{ request: OvertimeRequest }>(
    `${BASE}/${requestId}/participants/${participantId}/`,
    { payable_hours: payableHours, reason }
  );
  return res.data.request;
}

export async function cancelOvertimeRequest(id: number, note?: string): Promise<OvertimeRequest> {
  const res = await api.post<{ request: OvertimeRequest }>(`${BASE}/${id}/cancel/`, { note });
  return res.data.request;
}

export async function listEligibleOvertimeUsers(search = ''): Promise<OvertimeEligibleUser[]> {
  const res = await api.get<{ users: OvertimeEligibleUser[] }>(`${BASE}/eligible-users/`, {
    params: search ? { search } : undefined,
  });
  return res.data.users || [];
}

export async function getOvertimeSummary() {
  const res = await api.get(`${BASE}/summary/`);
  return res.data;
}
