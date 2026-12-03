'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Loader2,
  Plus,
  Search,
  Timer,
  Users,
  X,
} from 'lucide-react';
import {
  cancelOvertimeRequest,
  completeOvertimeRequest,
  createOvertimeRequest,
  listEligibleOvertimeUsers,
  listOvertimeRequests,
  startOvertimeRequest,
} from '../../AdminDashBoard/Attendance/overtimeApi';
import OvertimeReviewSheet from '../../AdminDashBoard/Attendance/OvertimeReviewSheet';
import type {
  OvertimeEligibleUser,
  OvertimeRequest,
  OvertimeWorkType,
} from '../../AdminDashBoard/Attendance/overtimeTypes';
import type { OvertimeType } from '../../AdminDashBoard/Attendance/attendanceTypes';
import LiveCameraCapture from '../../AttendanceCamera/LiveCameraCapture';

interface OvertimeDashboardProps {
  isOpen: boolean;
  onClose: () => void;
}

const WORK_TYPES: { value: OvertimeWorkType; label: string }[] = [
  { value: 'order', label: 'Order' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'installation', label: 'Installation' },
  { value: 'production', label: 'Production' },
  { value: 'other', label: 'Other' },
];

function todayIso() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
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
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function typeForDate(date: string): OvertimeType {
  const parsed = new Date(`${date}T12:00:00`);
  return parsed.getDay() === 0 ? 'sunday' : 'after_work';
}

function statusClasses(status: string) {
  if (status === 'pending_finance') return 'bg-amber-500/15 text-amber-300 border-amber-700/50';
  if (status === 'pending_admin') return 'bg-sky-500/15 text-sky-300 border-sky-700/50';
  if (status === 'approved') return 'bg-emerald-500/15 text-emerald-300 border-emerald-700/50';
  if (status === 'in_progress') return 'bg-violet-500/15 text-violet-300 border-violet-700/50';
  if (status === 'completed') return 'bg-emerald-500/15 text-emerald-300 border-emerald-700/50';
  if (status === 'rejected') return 'bg-rose-500/15 text-rose-300 border-rose-700/50';
  return 'bg-slate-800 text-slate-400 border-slate-700';
}

export default function OvertimeDashboard({ isOpen, onClose }: OvertimeDashboardProps) {
  const [requests, setRequests] = useState<OvertimeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [startTarget, setStartTarget] = useState<OvertimeRequest | null>(null);
  const [finishTarget, setFinishTarget] = useState<OvertimeRequest | null>(null);
  const [reviewTarget, setReviewTarget] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listOvertimeRequests();
      setRequests(data.requests || []);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load overtime requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      load();
    }
  }, [isOpen, load]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-2 backdrop-blur-md sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 text-xs shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-violet-500/20 p-2 text-violet-300">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">Overtime</h2>
              <p className="text-[11px] text-slate-400">Request and complete overtime work</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!showCreate && (
              <button
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Plus size={12} /> New
              </button>
            )}
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200">
              <X size={17} />
            </button>
          </div>
        </div>

        {showCreate ? (
          <CreateOvertimeForm
            onCancel={() => setShowCreate(false)}
            onCreated={() => {
              setShowCreate(false);
              load();
            }}
          />
        ) : (
          <div className="flex-1 overflow-y-auto p-4 pb-8">
            {error && (
              <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-800 bg-rose-950/50 p-3 text-rose-300">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {loading && requests.length === 0 ? (
              <div className="flex items-center justify-center py-16 text-slate-400">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading overtime...
              </div>
            ) : requests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center">
                <Timer className="mx-auto mb-2 h-8 w-8 text-slate-600" />
                <p className="text-sm font-medium text-slate-300">No overtime requests</p>
                <p className="mt-1 text-slate-500">Tap New to request overtime for yourself or your team.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {requests.map((request) => (
                  <OvertimeCard
                    key={request.id}
                    request={request}
                    onStart={() => setStartTarget(request)}
                    onFinish={() => setFinishTarget(request)}
                    onReview={() => setReviewTarget(request.id)}
                    onCancel={async () => {
                      if (!confirm('Cancel this overtime request?')) return;
                      try {
                        await cancelOvertimeRequest(request.id);
                        load();
                      } catch (err: any) {
                        alert(err.response?.data?.error || 'Failed to cancel request.');
                      }
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {startTarget && (
          <StartSheet
            request={startTarget}
            onClose={() => setStartTarget(null)}
            onStarted={() => {
              setStartTarget(null);
              load();
            }}
          />
        )}

        {finishTarget && (
          <FinishSheet
            request={finishTarget}
            onClose={() => setFinishTarget(null)}
            onFinished={() => {
              setFinishTarget(null);
              load();
            }}
          />
        )}

        <OvertimeReviewSheet
          requestId={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onChanged={load}
        />
      </div>
    </div>
  );
}

function OvertimeCard({
  request,
  onStart,
  onFinish,
  onReview,
  onCancel,
}: {
  request: OvertimeRequest;
  onStart: () => void;
  onFinish: () => void;
  onReview: () => void;
  onCancel: () => void;
}) {
  const mine = request.my_participation;
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-slate-100">{request.requester.name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Calendar size={10} /> {request.date}
            </span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">
              {request.overtime_type_label}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users size={10} /> {request.participant_count}
            </span>
          </div>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${statusClasses(request.status)}`}>
          {request.status_label}
        </span>
      </div>

      <p className="mt-2 line-clamp-2 text-[11px] text-slate-400">{request.description}</p>

      <div className="mt-2 flex items-center gap-3 text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Clock size={10} /> {request.requested_hours}h
        </span>
        {mine?.approved_hours != null && <span>Approved: {mine.approved_hours}h</span>}
        {mine && <span>My status: {mine.status_label}</span>}
        {mine?.payroll_recorded && (
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <CheckCircle2 size={10} /> Payroll recorded
          </span>
        )}
      </div>

      {mine?.actual_hours != null && (
        <div className="mt-2 rounded-xl bg-slate-900 p-2 text-[10px] text-slate-400">
          Actual: {mine.actual_hours}h · Payable: {mine.payable_hours ?? '—'}h
        </div>
      )}

      {mine?.proof_images?.length ? (
        <div className="mt-2 flex gap-2 overflow-x-auto">
          {mine.proof_images.map((proof) => (
            <a
              key={proof.id}
              href={proof.url}
              target="_blank"
              rel="noreferrer"
              className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-700"
            >
              <img src={proof.url} alt="Proof" className="h-full w-full object-cover" />
            </a>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {request.can_review && (
          <button
            onClick={onReview}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
          >
            <CheckCircle2 size={12} /> Review
          </button>
        )}
        {mine?.can_start && (
          <button
            onClick={onStart}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Clock size={12} /> Start Task
          </button>
        )}
        {mine?.can_complete && (
          <button
            onClick={onFinish}
            className="inline-flex items-center gap-1 rounded-lg bg-violet-500 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-400"
          >
            <Camera size={12} /> Finish Task
          </button>
        )}
        {request.is_requester && request.status === 'pending_finance' && (
          <button
            onClick={onCancel}
            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-400 hover:bg-rose-950/50 hover:text-rose-300"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

function CreateOvertimeForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [date, setDate] = useState(todayIso());
  const [overtimeType, setOvertimeType] = useState<OvertimeType>(typeForDate(todayIso()));
  const [hours, setHours] = useState('4');
  const [workType, setWorkType] = useState<OvertimeWorkType>('order');
  const [orderReference, setOrderReference] = useState('');
  const [description, setDescription] = useState('');
  const [participants, setParticipants] = useState<string[]>([]);
  const [users, setUsers] = useState<OvertimeEligibleUser[]>([]);
  const [search, setSearch] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoadingUsers(true);
    listEligibleOvertimeUsers()
      .then((list) => {
        if (cancelled) return;
        setUsers(list);
        const self = list.find((u) => u.is_self);
        if (self) setParticipants([self.zkt_user_id]);
      })
      .catch(() => setUsers([]))
      .finally(() => !cancelled && setLoadingUsers(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.zkt_user_id.includes(q)
    );
  }, [users, search]);

  const toggle = (zkt: string) => {
    setParticipants((prev) =>
      prev.includes(zkt) ? prev.filter((id) => id !== zkt) : [...prev, zkt]
    );
  };

  const submit = async () => {
    setError('');
    if (!participants.length) {
      setError('Select at least one employee.');
      return;
    }
    if (!description.trim()) {
      setError('Enter the reason for the overtime.');
      return;
    }
    setSaving(true);
    try {
      await createOvertimeRequest({
        date,
        overtime_type: overtimeType,
        requested_hours: hours,
        work_type: workType,
        order_reference: orderReference.trim(),
        description: description.trim(),
        participants: participants.map((zkt) => ({ zkt_user_id: zkt })),
      });
      onCreated();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create overtime request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 pb-8">
      <button onClick={onCancel} className="mb-3 inline-flex items-center gap-1 text-[11px] text-slate-400">
        <ChevronLeft size={14} /> Back
      </button>

      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-800 bg-rose-950/50 p-3 text-rose-300">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[11px] text-slate-400">
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setOvertimeType(typeForDate(e.target.value));
              }}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            />
          </label>
          <label className="block text-[11px] text-slate-400">
            Type
            <select
              value={overtimeType}
              onChange={(e) => setOvertimeType(e.target.value as OvertimeType)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            >
              <option value="after_work">After Work</option>
              <option value="sunday">Sunday</option>
              <option value="holiday">Holiday</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[11px] text-slate-400">
            Hours per employee
            <input
              type="number"
              min="0.5"
              max="16"
              step="0.5"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            />
          </label>
          <label className="block text-[11px] text-slate-400">
            Work type
            <select
              value={workType}
              onChange={(e) => setWorkType(e.target.value as OvertimeWorkType)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            >
              {WORK_TYPES.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-[11px] text-slate-400">
          Order reference (optional)
          <input
            value={orderReference}
            onChange={(e) => setOrderReference(e.target.value)}
            placeholder="ORD-123"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
          />
        </label>

        <label className="block text-[11px] text-slate-400">
          Reason / work description
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What work will be done and why is overtime needed?"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
          />
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">Employees ({participants.length})</span>
            <div className="relative w-40">
              <Search className="absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-7 pr-2 text-[10px] text-slate-100"
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/40 p-1">
            {loadingUsers ? (
              <div className="py-6 text-center text-[11px] text-slate-500">Loading employees...</div>
            ) : (
              filteredUsers.map((user) => (
                <label
                  key={user.zkt_user_id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-800/60"
                >
                  <input
                    type="checkbox"
                    checked={participants.includes(user.zkt_user_id)}
                    onChange={() => toggle(user.zkt_user_id)}
                    className="h-3.5 w-3.5 accent-emerald-500"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium text-slate-200">{user.name}</span>
                    <span className="block text-[9px] text-slate-500">
                      ID {user.zkt_user_id}
                      {!user.telegram_notifiable && ' · Telegram not connected'}
                    </span>
                  </span>
                  {user.is_self && (
                    <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[8px] font-semibold text-emerald-300">
                      Me
                    </span>
                  )}
                </label>
              ))
            )}
          </div>
        </div>
      </div>

      <button
        disabled={saving}
        onClick={submit}
        className="mt-4 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
      >
        {saving ? 'Submitting...' : 'Submit Overtime Request'}
      </button>
    </div>
  );
}

function StartSheet({
  request,
  onClose,
  onStarted,
}: {
  request: OvertimeRequest;
  onClose: () => void;
  onStarted: () => void;
}) {
  const [startedAt, setStartedAt] = useState(localInputNow());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      await startOvertimeRequest(request.id, toIso(startedAt));
      onStarted();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to start task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="absolute inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-sm rounded-t-3xl border border-slate-800 bg-slate-900 p-4 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Start Overtime</h3>
          <button onClick={onClose} className="p-1 text-slate-400">
            <X size={16} />
          </button>
        </div>
        <p className="mb-3 text-[11px] text-slate-400">
          {request.date} · {request.overtime_type_label}
        </p>
        {error && <div className="mb-2 rounded-lg bg-rose-950/50 p-2 text-[11px] text-rose-300">{error}</div>}
        <label className="block text-[11px] text-slate-400">
          Start time
          <input
            type="datetime-local"
            value={startedAt}
            onChange={(e) => setStartedAt(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
          />
        </label>
        <button
          disabled={saving}
          onClick={submit}
          className="mt-3 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-50"
        >
          {saving ? 'Starting...' : 'Start Task'}
        </button>
      </div>
    </div>
  );
}

function FinishSheet({
  request,
  onClose,
  onFinished,
}: {
  request: OvertimeRequest;
  onClose: () => void;
  onFinished: () => void;
}) {
  const [endedAt, setEndedAt] = useState(localInputNow());
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!files.length) {
      setError('At least one reference photo is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await completeOvertimeRequest(request.id, {
        endedAt: toIso(endedAt),
        note: note.trim(),
        files,
      });
      onFinished();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to finish task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="absolute inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 p-4 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Finish Overtime</h3>
          <button onClick={onClose} className="p-1 text-slate-400">
            <X size={16} />
          </button>
        </div>
        <p className="mb-3 text-[11px] text-slate-400">
          Approved: {request.my_participation?.approved_hours ?? request.requested_hours}h · {request.date}
        </p>
        {error && <div className="mb-2 rounded-lg bg-rose-950/50 p-2 text-[11px] text-rose-300">{error}</div>}

        <label className="block text-[11px] text-slate-400">
          End time
          <input
            type="datetime-local"
            value={endedAt}
            onChange={(e) => setEndedAt(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
          />
        </label>

        <label className="mt-3 block text-[11px] text-slate-400">
          Work proof photo(s)
        </label>
        <button
          type="button"
          onClick={() => setCameraOpen(true)}
          className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950 py-3 text-xs font-semibold text-slate-300 hover:border-emerald-700 hover:text-emerald-300"
        >
          <Camera size={14} /> Take proof photo {files.length ? `(${files.length}/5)` : ''}
        </button>
        {files.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {files.map((file, index) => (
              <span key={`${file.name}-${index}`} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[10px] text-slate-300">
                {file.name}
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                  className="text-rose-400"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <LiveCameraCapture
          open={cameraOpen}
          onClose={() => setCameraOpen(false)}
          onCapture={(file) => setFiles((prev) => [...prev, file].slice(0, 5))}
          title="Overtime work proof"
        />

        <label className="mt-3 block text-[11px] text-slate-400">
          Note (optional)
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
          />
        </label>

        <button
          disabled={saving}
          onClick={submit}
          className="mt-3 w-full rounded-xl bg-violet-500 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Recording...' : 'Finish & Record Payroll'}
        </button>
      </div>
    </div>
  );
}
