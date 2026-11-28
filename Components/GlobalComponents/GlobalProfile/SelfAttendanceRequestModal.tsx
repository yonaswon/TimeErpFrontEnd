'use client';

import React, { useState } from 'react';
import { X, Send, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../../../api';

interface SelfAttendanceRequestModalProps {
  isOpen: boolean;
  dateIso: string;
  displayDate: string;
  originalIn?: string;
  originalOut?: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export const SelfAttendanceRequestModal: React.FC<SelfAttendanceRequestModalProps> = ({
  isOpen,
  dateIso,
  displayDate,
  originalIn = '',
  originalOut = '',
  onClose,
  onSubmitted,
}) => {
  const [requestedIn, setRequestedIn] = useState('08:30');
  const [requestedOut, setRequestedOut] = useState('17:30');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedIn && !requestedOut) {
      setError('Please provide at least a proposed check-in or check-out time.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await api.post('/lead/attendance/requests/', {
        date: dateIso,
        requested_check_in: requestedIn,
        requested_check_out: requestedOut,
        reason: reason.trim(),
      });

      onSubmitted();
      onClose();
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          err.message ||
          'Failed to submit attendance request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 space-y-4 text-xs">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-100">Request Time Adjustment</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Date & Machine punches context */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
            <div className="text-slate-400">Date: <span className="font-semibold text-slate-200">{displayDate}</span></div>
            <div className="text-[11px] text-slate-400">
              Recorded punch: <span className="font-mono text-slate-300">{originalIn || 'None'} → {originalOut || 'None'}</span>
            </div>
          </div>

          {/* Time Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Proposed In</label>
              <input
                type="time"
                value={requestedIn}
                onChange={(e) => setRequestedIn(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Proposed Out</label>
              <input
                type="time"
                value={requestedOut}
                onChange={(e) => setRequestedOut(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-slate-400 mb-1 font-medium">Reason for Adjustment</label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Fingerprint device did not record punch, left at 5:30 PM."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none text-xs"
            />
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
            >
              {submitting ? (
                <span>Submitting...</span>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Proposal</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
