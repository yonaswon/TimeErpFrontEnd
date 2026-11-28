'use client';

import React, { useState, useEffect } from 'react';
import { X, Check, AlertCircle, Clock, ShieldAlert } from 'lucide-react';
import api from '../../../api';
import { AttendanceEditRequest } from './attendanceTypes';

interface RequestReviewModalProps {
  request: AttendanceEditRequest | null;
  isOpen: boolean;
  onClose: () => void;
  onReviewed: () => void;
  canReview: boolean;
  stageLabel: string;
}

export const RequestReviewModal: React.FC<RequestReviewModalProps> = ({
  request,
  isOpen,
  onClose,
  onReviewed,
  canReview,
  stageLabel,
}) => {
  const [mode, setMode] = useState<'approve' | 'adjust' | 'reject'>('approve');
  const [adjustedIn, setAdjustedIn] = useState('');
  const [adjustedOut, setAdjustedOut] = useState('');
  const [penaltyHours, setPenaltyHours] = useState('8');
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (request) {
      setMode('approve');
      const defaultIn =
        request.status === 'finance_approved'
          ? request.finance_check_in || request.requested_check_in
          : request.requested_check_in;
      const defaultOut =
        request.status === 'finance_approved'
          ? request.finance_check_out || request.requested_check_out
          : request.requested_check_out;
      setAdjustedIn(defaultIn || '08:30');
      setAdjustedOut(defaultOut || '17:30');
      setPenaltyHours('8');
      setReviewNote('');
      setError(null);
    }
  }, [request]);

  if (!isOpen || !request) return null;

  const handleSubmit = async () => {
    if (!canReview) return;
    setSubmitting(true);
    setError(null);

    try {
      const payload: Record<string, unknown> = {
        note: reviewNote.trim(),
      };

      if (mode === 'approve') {
        payload.action = 'approve';
      } else if (mode === 'adjust') {
        payload.action = 'approve';
        payload.check_in = adjustedIn;
        payload.check_out = adjustedOut;
      } else {
        payload.action = 'reject';
        payload.penalty_minutes = Math.round(parseFloat(penaltyHours || '0') * 60);
      }

      await api.post(`/lead/attendance/requests/${request.id}/review/`, payload);

      onReviewed();
      onClose();
    } catch (err: any) {
      setError(
        err.response?.data?.error || err.message || 'Failed to submit review. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const approveLabel =
    request.status === 'pending' ? 'Send to Admin' : 'Record Times';
  const adjustLabel =
    request.status === 'pending' ? 'Adjust & Send to Admin' : 'Adjust & Record';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-100">Review Attendance Edit Request</h3>
            <p className="text-xs text-slate-400">
              Request #{request.id} • {request.employee_name} • {stageLabel}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-2">
            <div className="flex justify-between items-center text-slate-300">
              <span className="text-slate-400">Date:</span>
              <span className="font-medium text-slate-200">{request.date} ({request.date_iso})</span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span className="text-slate-400">Biometric Machine Punches:</span>
              <span className="font-mono text-slate-300">
                {request.original_check_in || '—'} → {request.original_check_out || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-300">
              <span className="text-slate-400">Employee Requested:</span>
              <span className="font-mono font-semibold text-emerald-400">
                {request.requested_check_in || '—'} → {request.requested_check_out || '—'}
              </span>
            </div>
            {(request.finance_check_in || request.finance_check_out) && (
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">HR Times:</span>
                <span className="font-mono font-semibold text-sky-300">
                  {request.finance_check_in || '—'} → {request.finance_check_out || '—'}
                </span>
              </div>
            )}
            {request.reason && (
              <div className="pt-2 border-t border-slate-800/60 text-slate-300">
                <span className="text-slate-400 block mb-0.5">Reason:</span>
                <p className="italic text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800/40">
                  "{request.reason}"
                </p>
              </div>
            )}
            {request.finance_note && (
              <div className="text-slate-400">
                HR note: {request.finance_note}
                {request.finance_reviewed_by ? ` (by ${request.finance_reviewed_by})` : ''}
              </div>
            )}
          </div>

          {canReview ? (
            <>
              <div>
                <label className="block text-slate-400 font-medium mb-1.5">Decision Action</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('approve')}
                    className={`py-2 px-3 rounded-xl border text-center font-medium transition-all ${
                      mode === 'approve'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {approveLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('adjust')}
                    className={`py-2 px-3 rounded-xl border text-center font-medium transition-all ${
                      mode === 'adjust'
                        ? 'bg-sky-500/20 border-sky-500 text-sky-300 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Adjust Times
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('reject')}
                    className={`py-2 px-3 rounded-xl border text-center font-medium transition-all ${
                      mode === 'reject'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-300 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Reject
                  </button>
                </div>
              </div>

              {mode === 'adjust' && (
                <div className="p-3 bg-sky-950/30 border border-sky-800/40 rounded-xl space-y-3">
                  <div className="text-sky-300 font-medium flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    <span>Approved Punch Times</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Check-In</label>
                      <input
                        type="time"
                        value={adjustedIn}
                        onChange={(e) => setAdjustedIn(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Check-Out</label>
                      <input
                        type="time"
                        value={adjustedOut}
                        onChange={(e) => setAdjustedOut(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {mode === 'reject' && (
                <div className="p-3 bg-rose-950/30 border border-rose-800/40 rounded-xl space-y-3">
                  <div className="text-rose-300 font-medium flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Penalty Hours to Apply</span>
                  </div>
                  <div>
                    <input
                      type="number"
                      min="0"
                      max="24"
                      step="0.5"
                      value={penaltyHours}
                      onChange={(e) => setPenaltyHours(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-rose-500"
                      placeholder="8"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Default 8 hours (full-day penalty). Set to 0 if rejecting without adding penalties.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-slate-400 font-medium mb-1">Review Note (Optional)</label>
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="e.g. Verified with team lead."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none text-xs"
                />
              </div>
            </>
          ) : (
            <p className="text-slate-400">
              This request is waiting on {request.status === 'pending' ? 'HR' : 'Admin'}. You can view details only.
            </p>
          )}
        </div>

        <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl transition-colors"
          >
            {canReview ? 'Cancel' : 'Close'}
          </button>
          {canReview && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className={`px-5 py-2 text-xs font-semibold rounded-xl transition-colors shadow-sm flex items-center gap-1.5 ${
                mode === 'reject'
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : mode === 'adjust'
                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {submitting ? (
                <span className="flex items-center gap-1.5">
                  <span className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-current" />
                  Saving...
                </span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    {mode === 'approve'
                      ? approveLabel
                      : mode === 'adjust'
                      ? adjustLabel
                      : 'Confirm Rejection'}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
