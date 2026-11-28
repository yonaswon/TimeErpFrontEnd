'use client';

import React, { useEffect, useState } from 'react';
import { BadgeCheck, FileText, Loader2, UserRound, X } from 'lucide-react';
import { getHRMe } from '@/lib/hrApi';

interface MyHRProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MyHR({ isOpen, onClose }: MyHRProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError('');
    getHRMe()
      .then((res) => setData(res))
      .catch((err: any) => setError(err.response?.data?.error || 'Failed to load your HR profile.'))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const employee = data?.employee;
  const leaveRequests = data?.leave_requests || [];
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-800 bg-slate-900 text-xs sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-800 p-4">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400"><UserRound size={18} /></div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">My HR</h2>
              <p className="text-[11px] text-slate-400">Your employee record, documents, and leave.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto p-4 pb-8">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading...</div>
          ) : error ? (
            <div className="rounded-xl border border-rose-800 bg-rose-950/40 p-3 text-rose-300">{error}</div>
          ) : !employee ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-5 text-center text-slate-400">
              No HR employee record is linked to your account yet. Ask HR to link your profile.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3">
                <div className="text-base font-semibold text-slate-100">{employee.full_name}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {employee.position_title || 'No position'} · {employee.department_name || 'Unassigned'}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300">{employee.employee_number || 'No employee number'}</span>
                  <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300">{employee.status.replace('_', ' ')}</span>
                  <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300">Registered {employee.registration_date}</span>
                </div>
              </div>

              {employee.current_compensation && (
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Compensation</div>
                  <div className="mt-1 text-sm font-semibold text-slate-100">
                    {Number(employee.current_compensation.base_salary).toLocaleString()} {employee.current_compensation.currency} base
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Transport {Number(employee.current_compensation.transport_allowance).toLocaleString()}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3">
                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500"><FileText size={12} /> Documents</div>
                {(employee.documents || []).length === 0 ? (
                  <p className="py-2 text-[11px] text-slate-500">No documents uploaded.</p>
                ) : (
                  employee.documents.map((document: any) => (
                    <div key={document.id} className="flex items-center gap-2 border-t border-slate-800 py-2 first:border-0">
                      <span className="flex-1 text-[11px] text-slate-300">{document.document_type_name}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                        <BadgeCheck size={10} /> {document.status}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3">
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Leave requests</div>
                {leaveRequests.length === 0 ? (
                  <p className="py-2 text-[11px] text-slate-500">No leave requests.</p>
                ) : (
                  leaveRequests.slice(0, 8).map((leave: any) => (
                    <div key={leave.id} className="flex items-center justify-between gap-2 border-t border-slate-800 py-2 first:border-0">
                      <div>
                        <div className="text-[11px] text-slate-300">{leave.leave_type_name}</div>
                        <div className="text-[10px] text-slate-500">{leave.start_date} → {leave.end_date}</div>
                      </div>
                      <span className="text-[10px] text-slate-400">{leave.status.replace('_', ' ')}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
