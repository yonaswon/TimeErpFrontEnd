// Types for the multi-employee overtime request workflow.

import type { OvertimeType } from './attendanceTypes';

export type OvertimeStatus =
  | 'pending_finance'
  | 'pending_admin'
  | 'approved'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type OvertimeWorkType =
  | 'order'
  | 'maintenance'
  | 'installation'
  | 'production'
  | 'other';

export type OvertimeParticipantStatus =
  | 'pending'
  | 'approved'
  | 'started'
  | 'completed'
  | 'removed';

export interface OvertimeProofImage {
  id: number;
  url: string;
  caption: string;
  uploaded_at: string | null;
}

export interface OvertimeParticipant {
  id: number;
  zkt_user_id: string;
  name: string;
  status: OvertimeParticipantStatus;
  status_label: string;
  requested_hours: number | null;
  approved_hours: number | null;
  actual_started_at: string | null;
  actual_ended_at: string | null;
  actual_hours: number | null;
  payable_hours: number | null;
  payroll_recorded: boolean;
  payroll_recorded_at: string | null;
  note: string;
  telegram_notifiable: boolean;
  proof_images: OvertimeProofImage[];
  can_start?: boolean;
  can_complete?: boolean;
}

export interface OvertimeCostItem {
  id: number;
  category: 'food' | 'transport' | 'materials' | 'other';
  category_label: string;
  title: string;
  amount: number;
  per_participant: boolean;
  line_total: number;
  note: string;
}

export interface OvertimeRequestEvent {
  id: number;
  action: string;
  actor: string | null;
  details: Record<string, unknown>;
  created_at: string | null;
}

export interface OvertimeRequest {
  id: number;
  requester: {
    zkt_user_id: string;
    name: string;
    telegram_notifiable: boolean;
  };
  is_requester: boolean;
  period_id: number | null;
  date: string;
  date_iso: string;
  overtime_type: OvertimeType;
  overtime_type_label: string;
  requested_hours: number;
  work_type: OvertimeWorkType;
  work_type_label: string;
  order_reference: string;
  description: string;
  status: OvertimeStatus;
  status_label: string;
  additional_budget: number;
  cost_total: number;
  cost_items: OvertimeCostItem[];
  participant_count: number;
  approved_hours_total: number;
  progress: {
    pending: number;
    approved: number;
    started: number;
    completed: number;
  };
  finance_note: string;
  finance_reviewed_by: string | null;
  finance_reviewed_at: string | null;
  admin_note: string;
  admin_reviewed_by: string | null;
  admin_reviewed_at: string | null;
  approved_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  can_review: boolean;
  review_stage: 'hr' | 'admin' | null;
  my_participation: (OvertimeParticipant & {
    can_start: boolean;
    can_complete: boolean;
  }) | null;
  participants: OvertimeParticipant[];
  events?: OvertimeRequestEvent[];
}

export interface OvertimeCounts {
  pending_finance?: number;
  pending_admin?: number;
  approved?: number;
  in_progress?: number;
  completed?: number;
  rejected?: number;
  cancelled?: number;
}

export interface OvertimeListResponse {
  requests: OvertimeRequest[];
  counts: OvertimeCounts;
  type_counts: Partial<Record<OvertimeType, number>>;
  is_manager: boolean;
  is_admin: boolean;
  is_hr: boolean;
  is_finance: boolean;
}

export interface OvertimeEligibleUser {
  zkt_user_id: string;
  name: string;
  connected: boolean;
  telegram_notifiable: boolean;
  is_self: boolean;
  roles: string[];
}

export interface OvertimeCreatePayload {
  date: string;
  overtime_type: OvertimeType;
  requested_hours: number | string;
  work_type: OvertimeWorkType;
  order_reference?: string;
  description: string;
  participants: Array<{ zkt_user_id: string; requested_hours?: number | string }>;
}

export interface OvertimeAdminParticipantInput {
  zkt_user_id: string;
  requested_hours?: number | string | null;
  approved_hours?: number | string | null;
}

export interface OvertimeCostInput {
  category: 'food' | 'transport' | 'materials' | 'other';
  title: string;
  amount: number | string;
  per_participant: boolean;
  note?: string;
}

export interface OvertimeAdminUpdatePayload {
  participants?: OvertimeAdminParticipantInput[];
  cost_items?: OvertimeCostInput[];
  additional_budget?: number | string;
  admin_note?: string;
}
