'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Coins,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  adminCompleteOvertimeParticipant,
  getOvertimeRequest,
  listEligibleOvertimeUsers,
  reviewOvertimeRequest,
} from './overtimeApi';
import { getAttendanceViewerRoles } from './attendanceUtils';
import type {
  OvertimeCostInput,
  OvertimeEligibleUser,
  OvertimeRequest,
} from './overtimeTypes';

interface OvertimeReviewSheetProps {
  requestId: number | null;
  onClose: () => void;
  onChanged?: () => void;
  workspace?: 'hr' | 'admin';
}

interface EditParticipant {
  zkt_user_id: string;
  name: string;
  requested_hours: string;
  approved_hours: string;
  status: string;
  telegram_notifiable: boolean;
}

interface EditCost {
  localId: string;
  category: 'food' | 'transport' | 'materials' | 'other';
  title: string;
  amount: string;
  per_participant: boolean;
  note: string;
}

const COST_CATEGORIES: { value: EditCost['category']; label: string }[] = [
  { value: 'food', label: 'Food' },
  { value: 'transport', label: 'Transport' },
  { value: 'materials', label: 'Materials' },
  { value: 'other', label: 'Other' },
];

function statusClasses(status: string) {
  if (status === 'pending_finance') return 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300';
  if (status === 'pending_admin') return 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300';
  if (status === 'approved') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300';
  if (status === 'in_progress') return 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300';
  if (status === 'completed') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300';
  if (status === 'rejected') return 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300';
  return 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-300';
}

function typeClasses(type: string) {
  if (type === 'sunday') return 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300';
  if (type === 'holiday') return 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300';
  return 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300';
}

function localInputValue(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localInputNow() {
  return localInputValue(new Date().toISOString());
}

function toIso(value: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function money(value: number) {
  return `${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
}

export const OvertimeReviewSheet: React.FC<OvertimeReviewSheetProps> = ({
  requestId,
  onClose,
  onChanged,
  workspace,
}) => {
  const [request, setRequest] = useState<OvertimeRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');

  const [participants, setParticipants] = useState<EditParticipant[]>([]);
  const [costs, setCosts] = useState<EditCost[]>([]);
  const [budget, setBudget] = useState('0');
  const [adminNote, setAdminNote] = useState('');
  const [applyHours, setApplyHours] = useState('');

  const [showAddUser, setShowAddUser] = useState(false);
  const [eligible, setEligible] = useState<OvertimeEligibleUser[]>([]);
  const [eligibleSearch, setEligibleSearch] = useState('');
  const [eligibleLoading, setEligibleLoading] = useState(false);

  const [completeParticipantId, setCompleteParticipantId] = useState<number | null>(null);
  const [completeStart, setCompleteStart] = useState(localInputNow());
  const [completeEnd, setCompleteEnd] = useState(localInputNow());
  const [completePayable, setCompletePayable] = useState('');
  const [completeNote, setCompleteNote] = useState('');
  const [completeFiles, setCompleteFiles] = useState<File[]>([]);
  const { isAdmin } = getAttendanceViewerRoles();

  const stageMatchesWorkspace =
    !workspace || !request || request.review_stage === workspace;
  const canReview = !!request?.can_review && stageMatchesWorkspace;
  const canAdminEdit = canReview && request?.review_stage === 'admin';
  const isManagerProgress =
    !!request && ['approved', 'in_progress', 'completed'].includes(request.status);
  const canCompleteOnBehalf = isAdmin && workspace !== 'hr';

  const load = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    setError('');
    try {
      const data = await getOvertimeRequest(requestId, workspace);
      setRequest(data);
      setParticipants(
        data.participants
          .filter((p) => p.status !== 'removed')
          .map((p) => ({
            zkt_user_id: p.zkt_user_id,
            name: p.name,
            requested_hours: String(p.requested_hours ?? data.requested_hours ?? ''),
            approved_hours: String(p.approved_hours ?? data.requested_hours ?? ''),
            status: p.status,
            telegram_notifiable: p.telegram_notifiable,
          }))
      );
      setCosts(
        data.cost_items.map((c, index) => ({
          localId: `cost-${c.id || index}`,
          category: c.category,
          title: c.title,
          amount: String(c.amount ?? ''),
          per_participant: c.per_participant,
          note: c.note || '',
        }))
      );
      setBudget(String(data.additional_budget ?? 0));
      setAdminNote(data.admin_note || '');
      setNote('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load overtime request.');
    } finally {
      setLoading(false);
    }
  }, [requestId, workspace]);

  useEffect(() => {
    if (requestId) {
      load();
    } else {
      setRequest(null);
      setParticipants([]);
      setCosts([]);
      setError('');
    }
  }, [requestId, load]);

  const loadEligible = useCallback(async (search = '') => {
    setEligibleLoading(true);
    try {
      const users = await listEligibleOvertimeUsers(search);
      setEligible(users);
    } catch {
      setEligible([]);
    } finally {
      setEligibleLoading(false);
    }
  }, []);

  useEffect(() => {
    if (showAddUser) {
      loadEligible(eligibleSearch);
    }
  }, [showAddUser, eligibleSearch, loadEligible]);

  const activeCount = participants.length;
  const costTotal = useMemo(
    () =>
      costs.reduce(
        (sum, cost) =>
          sum + (Number(cost.amount) || 0) * (cost.per_participant ? Math.max(activeCount, 1) : 1),
        0
      ),
    [costs, activeCount]
  );

  const addParticipant = (user: OvertimeEligibleUser) => {
    if (participants.some((p) => p.zkt_user_id === user.zkt_user_id)) return;
    setParticipants((prev) => [
      ...prev,
      {
        zkt_user_id: user.zkt_user_id,
        name: user.name,
        requested_hours: String(request?.requested_hours ?? ''),
        approved_hours: String(request?.requested_hours ?? ''),
        status: 'pending',
        telegram_notifiable: user.telegram_notifiable,
      },
    ]);
    setShowAddUser(false);
  };

  const updateParticipant = (zkt: string, field: 'approved_hours' | 'requested_hours', value: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.zkt_user_id === zkt ? { ...p, [field]: value } : p))
    );
  };

  const applyToAll = () => {
    if (!applyHours) return;
    setParticipants((prev) =>
      prev.map((p) => ({ ...p, approved_hours: applyHours }))
    );
  };

  const addCost = () => {
    setCosts((prev) => [
      ...prev,
      {
        localId: `new-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        category: 'food',
        title: '',
        amount: '',
        per_participant: false,
        note: '',
      },
    ]);
  };

  const updateCost = (localId: string, patch: Partial<EditCost>) => {
    setCosts((prev) => prev.map((c) => (c.localId === localId ? { ...c, ...patch } : c)));
  };

  const validateAdminEdits = () => {
    if (!request) return '';
    if (participants.length === 0) return 'At least one employee is required.';
    for (const p of participants) {
      const hours = Number(p.approved_hours);
      if (!Number.isFinite(hours) || hours < 0.5 || hours > 16) {
        return `Approved hours for ${p.name} must be between 0.5 and 16.`;
      }
    }
    for (const c of costs) {
      if (!c.title.trim()) return 'Every cost item needs a title.';
      if (!Number.isFinite(Number(c.amount)) || Number(c.amount) < 0) {
        return 'Cost amounts must be zero or more.';
      }
    }
    return '';
  };

  const review = async (action: 'approve' | 'reject') => {
    if (!request || !canReview) return;
    if (action === 'approve' && request.review_stage === 'admin') {
      const validation = validateAdminEdits();
      if (validation) {
        setError(validation);
        return;
      }
    }
    setSaving(true);
    setError('');
    try {
      const payload: any = {
        action,
        note: note.trim() || undefined,
        workspace: workspace,
      };
      if (request.review_stage === 'admin' && action === 'approve') {
        payload.participants = participants.map((p) => ({
          zkt_user_id: p.zkt_user_id,
          requested_hours: Number(p.requested_hours) || undefined,
          approved_hours: Number(p.approved_hours),
        }));
        payload.cost_items = costs.map<OvertimeCostInput>((c) => ({
          category: c.category,
          title: c.title.trim(),
          amount: Number(c.amount) || 0,
          per_participant: c.per_participant,
          note: c.note,
        }));
        payload.additional_budget = Number(budget) || 0;
        payload.admin_note = adminNote.trim();
      }
      await reviewOvertimeRequest(request.id, payload);
      onChanged?.();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to review overtime request.');
    } finally {
      setSaving(false);
    }
  };

  const submitAdminComplete = async () => {
    if (!request || !completeParticipantId) return;
    if (!completeStart || !completeEnd) {
      setError('Start and end times are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await adminCompleteOvertimeParticipant(request.id, completeParticipantId, {
        startedAt: toIso(completeStart),
        endedAt: toIso(completeEnd),
        payableHours: completePayable || undefined,
        note: completeNote,
        files: completeFiles,
      });
      setCompleteParticipantId(null);
      setCompleteNote('');
      setCompletePayable('');
      setCompleteFiles([]);
      await load();
      onChanged?.();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to complete participant.');
    } finally {
      setSaving(false);
    }
  };

  if (!requestId) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="relative flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl border border-gray-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-3xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-4 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Overtime Request {request ? `#${request.id}` : ''}
            </h3>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {request
                ? `${request.date} · ${request.overtime_type_label} · ${request.requester.name}`
                : 'Loading...'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-zinc-800 dark:hover:text-gray-200"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {loading && !request ? (
            <div className="flex items-center justify-center py-16 text-sm text-gray-400">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading request...
            </div>
          ) : !request ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
              {error || 'Request not found.'}
            </div>
          ) : (
            <div className="space-y-5">
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClasses(request.status)}`}>
                  {request.status_label}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${typeClasses(request.overtime_type)}`}>
                  {request.overtime_type_label}
                </span>
                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {request.work_type_label}
                  {request.order_reference ? ` · ${request.order_reference}` : ''}
                </span>
              </div>

              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/40">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <div className="text-gray-500 dark:text-gray-400">Requested</div>
                    <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {request.requested_hours}h each
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500 dark:text-gray-400">Employees</div>
                    <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {request.participant_count}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500 dark:text-gray-400">Cost total</div>
                    <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {money(costTotal || request.cost_total)}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500 dark:text-gray-400">Budget</div>
                    <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {money(Number(budget) || 0)}
                    </div>
                  </div>
                </div>
                {request.description && (
                  <div className="mt-3 border-t border-gray-200 pt-2 text-gray-600 dark:border-zinc-800 dark:text-gray-300">
                    <span className="text-gray-400 dark:text-gray-500">Reason: </span>
                    {request.description}
                  </div>
                )}
                {request.finance_note && (
                  <div className="mt-2 text-gray-500 dark:text-gray-400">
                    HR note: {request.finance_note}
                  </div>
                )}
                {request.admin_note && (
                  <div className="mt-1 text-gray-500 dark:text-gray-400">
                    Admin note: {request.admin_note}
                  </div>
                )}
              </div>

              {/* Read-only participant list for HR / non-editable stages */}
              {!canAdminEdit && !isManagerProgress && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                    <Users size={16} /> Employees ({request.participant_count})
                  </div>
                  {request.participants
                    .filter((p) => p.status !== 'removed')
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-gray-100 p-2.5 text-xs dark:border-zinc-800"
                      >
                        <div>
                          <div className="font-medium text-gray-900 dark:text-white">{p.name}</div>
                          <div className="text-[10px] text-gray-400">
                            ID {p.zkt_user_id}
                            {!p.telegram_notifiable && ' · Telegram not connected'}
                          </div>
                        </div>
                        <div className="text-right text-[11px] text-gray-500 dark:text-gray-400">
                          <div>Requested {p.requested_hours ?? request.requested_hours}h</div>
                          {p.approved_hours != null && (
                            <div className="font-semibold text-gray-900 dark:text-white">
                              Approved {p.approved_hours}h
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Admin editable participants and costs */}
              {canAdminEdit && (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                        <Users size={16} /> Employees ({participants.length})
                      </div>
                      <button
                        onClick={() => setShowAddUser(true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <UserPlus size={13} /> Add
                      </button>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/40">
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">Apply hours to all</span>
                      <input
                        type="number"
                        min="0.5"
                        max="16"
                        step="0.5"
                        value={applyHours}
                        onChange={(e) => setApplyHours(e.target.value)}
                        className="w-20 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                      />
                      <button
                        onClick={applyToAll}
                        className="rounded-lg bg-gray-900 px-2 py-1 text-[11px] font-semibold text-white dark:bg-zinc-700"
                      >
                        Apply
                      </button>
                    </div>

                    <div className="space-y-2">
                      {participants.map((p) => (
                        <div
                          key={p.zkt_user_id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 p-2.5 dark:border-zinc-800"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-gray-400">
                              ID {p.zkt_user_id}
                              {!p.telegram_notifiable && ' · Telegram not connected'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <div className="text-[10px] text-gray-400">Approved h</div>
                              <input
                                type="number"
                                min="0.5"
                                max="16"
                                step="0.5"
                                value={p.approved_hours}
                                onChange={(e) =>
                                  updateParticipant(p.zkt_user_id, 'approved_hours', e.target.value)
                                }
                                className="w-20 rounded-lg border border-gray-200 bg-white px-2 py-1 text-right text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                              />
                            </div>
                            <button
                              onClick={() =>
                                setParticipants((prev) =>
                                  prev.filter((item) => item.zkt_user_id !== p.zkt_user_id)
                                )
                              }
                              className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/30"
                              title="Remove participant"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                        <Coins size={16} /> Costs & budget
                      </div>
                      <button
                        onClick={addCost}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        <Plus size={13} /> Add cost
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-xs text-gray-500 dark:text-gray-400">Additional budget</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        className="w-32 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-right text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                      />
                      <span className="text-xs text-gray-400">ETB</span>
                    </div>

                    {costs.map((cost) => (
                      <div
                        key={cost.localId}
                        className="space-y-2 rounded-xl border border-gray-100 p-2.5 dark:border-zinc-800"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={cost.category}
                            onChange={(e) =>
                              updateCost(cost.localId, {
                                category: e.target.value as EditCost['category'],
                              })
                            }
                            className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                          >
                            {COST_CATEGORIES.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <input
                            value={cost.title}
                            onChange={(e) => updateCost(cost.localId, { title: e.target.value })}
                            placeholder="Description"
                            className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={cost.amount}
                            onChange={(e) => updateCost(cost.localId, { amount: e.target.value })}
                            placeholder="Amount"
                            className="w-28 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-right text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                          />
                          <label className="flex flex-1 items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400">
                            <input
                              type="checkbox"
                              checked={cost.per_participant}
                              onChange={(e) =>
                                updateCost(cost.localId, { per_participant: e.target.checked })
                              }
                            />
                            Per employee
                          </label>
                          <button
                            onClick={() =>
                              setCosts((prev) => prev.filter((c) => c.localId !== cost.localId))
                            }
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="rounded-xl bg-gray-50 p-2.5 text-xs dark:bg-zinc-950/40">
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <span>Total cost</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{money(costTotal)}</span>
                      </div>
                      {Number(budget) > 0 && costTotal > Number(budget) && (
                        <div className="mt-1 text-amber-600 dark:text-amber-400">
                          Cost exceeds the additional budget by {money(costTotal - Number(budget))}.
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">
                      Admin note
                    </label>
                    <textarea
                      rows={2}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                      placeholder="Reason for changing hours, budget, or employees"
                    />
                  </div>
                </>
              )}

              {/* Progress view for approved / in progress / completed */}
              {isManagerProgress && !canAdminEdit && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                    <Clock size={16} /> Employee progress
                  </div>
                  {request.participants
                    .filter((p) => p.status !== 'removed')
                    .map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-gray-100 p-3 dark:border-zinc-800"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-medium text-gray-900 dark:text-white">{p.name}</div>
                            <div className="text-[10px] text-gray-400">ID {p.zkt_user_id}</div>
                          </div>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClasses(p.status)}`}>
                            {p.status_label}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                          <div>
                            <div>Approved</div>
                            <div className="font-semibold text-gray-900 dark:text-white">{p.approved_hours ?? '—'}h</div>
                          </div>
                          <div>
                            <div>Actual</div>
                            <div className="font-semibold text-gray-900 dark:text-white">{p.actual_hours ?? '—'}h</div>
                          </div>
                          <div>
                            <div>Payable</div>
                            <div className="font-semibold text-gray-900 dark:text-white">{p.payable_hours ?? '—'}h</div>
                          </div>
                        </div>
                        {(p.actual_started_at || p.actual_ended_at) && (
                          <div className="mt-1 text-[10px] text-gray-400">
                            {p.actual_started_at ? new Date(p.actual_started_at).toLocaleString() : '—'}
                            {' → '}
                            {p.actual_ended_at ? new Date(p.actual_ended_at).toLocaleString() : '—'}
                          </div>
                        )}
                        {p.proof_images.length > 0 && (
                          <div className="mt-2 flex gap-2 overflow-x-auto">
                            {p.proof_images.map((proof) => (
                              <a
                                key={proof.id}
                                href={proof.url}
                                target="_blank"
                                rel="noreferrer"
                                className="block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-gray-200 dark:border-zinc-700"
                              >
                                <img src={proof.url} alt="Proof" className="h-full w-full object-cover" />
                              </a>
                            ))}
                          </div>
                        )}
                        {p.payroll_recorded && (
                          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <CheckCircle2 size={11} /> Payroll recorded
                          </div>
                        )}

                        {canCompleteOnBehalf && ['approved', 'started'].includes(p.status) && (
                          <button
                            onClick={() => {
                              setCompleteParticipantId(p.id);
                              setCompleteStart(localInputValue(p.actual_started_at) || localInputNow());
                              setCompleteEnd(localInputNow());
                              setCompletePayable(String(p.approved_hours ?? ''));
                              setCompleteNote('');
                              setCompleteFiles([]);
                            }}
                            className="mt-2 rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:bg-zinc-700"
                          >
                            Complete on behalf
                          </button>
                        )}

                        {completeParticipantId === p.id && (
                          <div className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-zinc-950/40">
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-[10px] text-gray-500 dark:text-gray-400">
                                Start
                                <input
                                  type="datetime-local"
                                  value={completeStart}
                                  onChange={(e) => setCompleteStart(e.target.value)}
                                  className="mt-0.5 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                                />
                              </label>
                              <label className="text-[10px] text-gray-500 dark:text-gray-400">
                                End
                                <input
                                  type="datetime-local"
                                  value={completeEnd}
                                  onChange={(e) => setCompleteEnd(e.target.value)}
                                  className="mt-0.5 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                                />
                              </label>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                min="0.5"
                                max="16"
                                step="0.5"
                                value={completePayable}
                                onChange={(e) => setCompletePayable(e.target.value)}
                                placeholder="Payable hours"
                                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                              />
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(e) => setCompleteFiles(Array.from(e.target.files || []))}
                                className="text-[10px] text-gray-500"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={completeNote}
                              onChange={(e) => setCompleteNote(e.target.value)}
                              placeholder="Note explaining manual completion"
                              className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => setCompleteParticipantId(null)}
                                className="rounded-lg bg-gray-200 px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 dark:bg-zinc-800 dark:text-zinc-300"
                              >
                                Cancel
                              </button>
                              <button
                                disabled={saving}
                                onClick={submitAdminComplete}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
                              >
                                {saving ? 'Saving...' : 'Record completion'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}

              {canReview && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">
                    Review note
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                    placeholder={
                      request.review_stage === 'hr'
                        ? 'HR verification note'
                        : 'Admin approval note'
                    }
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {canReview && (
          <div className="flex items-center gap-2 border-t border-gray-100 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              disabled={saving}
              onClick={() => review('reject')}
              className="flex-1 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              Reject
            </button>
            <button
              disabled={saving}
              onClick={() => review('approve')}
              className="flex-[2] rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : request.review_stage === 'hr' ? 'Approve for Admin' : 'Approve Overtime'}
            </button>
          </div>
        )}

        {showAddUser && (
          <div className="absolute inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center">
            <div className="max-h-[80vh] w-full overflow-hidden rounded-t-3xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-md sm:rounded-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-zinc-800">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">Add employee</span>
                <button onClick={() => setShowAddUser(false)} className="p-1 text-gray-400">
                  <X size={16} />
                </button>
              </div>
              <div className="p-3">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                  <input
                    value={eligibleSearch}
                    onChange={(e) => setEligibleSearch(e.target.value)}
                    placeholder="Search employee..."
                    className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-2 text-xs dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto px-3 pb-4">
                {eligibleLoading ? (
                  <div className="py-8 text-center text-xs text-gray-400">Loading...</div>
                ) : (
                  eligible
                    .filter(
                      (u) => !participants.some((p) => p.zkt_user_id === u.zkt_user_id)
                    )
                    .map((user) => (
                      <button
                        key={user.zkt_user_id}
                        onClick={() => addParticipant(user)}
                        className="mb-1 flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-gray-50 dark:hover:bg-zinc-800"
                      >
                        <div>
                          <div className="text-xs font-medium text-gray-900 dark:text-white">{user.name}</div>
                          <div className="text-[10px] text-gray-400">
                            ID {user.zkt_user_id}
                            {!user.telegram_notifiable && ' · Telegram not connected'}
                          </div>
                        </div>
                        <Plus size={14} className="text-emerald-500" />
                      </button>
                    ))
                )}
                {!eligibleLoading && eligible.length === 0 && (
                  <div className="py-8 text-center text-xs text-gray-400">No employees found.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OvertimeReviewSheet;
