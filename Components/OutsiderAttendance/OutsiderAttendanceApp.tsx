'use client';

import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock, LogOut, UserRound } from 'lucide-react';
import api from '../../api';
import AttendancePhotoCard from '../AttendanceCamera/AttendancePhotoCard';

export default function OutsiderAttendanceApp({ userData }: { userData?: any }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/lead/attendance/me/');
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load your attendance.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_data');
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#F7F4EE] px-4 pb-10 pt-6 text-[#1D1B17] dark:bg-[#151412] dark:text-[#F3EFE6]">
      <div className="mx-auto max-w-md space-y-4">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1F5C4A] dark:text-[#8FD3BE]">
              Time People · Attendance
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em]">
              {data?.employee?.name || userData?.telegram_user_name || 'Welcome'}
            </h1>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6E695F] dark:text-[#A7A093]">
              <CalendarDays size={13} />
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
              })}
            </p>
          </div>
          <button
            onClick={logout}
            className="rounded-xl border border-[#E5DED2] bg-white p-2 text-[#6E695F] dark:border-[#3A352E] dark:bg-[#1E1C19] dark:text-[#A7A093]"
            title="Logout"
          >
            <LogOut size={15} />
          </button>
        </header>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="rounded-2xl border border-[#E5DED2] bg-white p-8 text-center text-xs text-[#6E695F] dark:border-[#3A352E] dark:bg-[#1E1C19] dark:text-[#A7A093]">
            Loading attendance...
          </div>
        ) : (
          <>
            <AttendancePhotoCard onChanged={load} />

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#6E695F] dark:text-[#A7A093]">
                  <Clock size={11} /> Today's punches
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {(data?.today_punches || []).join(' · ') || 'No punch yet'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#6E695F] dark:text-[#A7A093]">
                  <UserRound size={11} /> This period
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {data?.summary?.working_days ?? 0} days · {data?.summary?.total_hours ?? 0}h
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DED2] bg-white p-3 dark:border-[#3A352E] dark:bg-[#1E1C19]">
              <p className="text-xs font-semibold">Recent attendance</p>
              <div className="mt-2 space-y-2">
                {(data?.daily_logs || []).slice(0, 7).map((log: any) => (
                  <div key={log.date_iso || log.date} className="flex items-center justify-between border-t border-[#E5DED2] pt-2 text-xs first:border-0 first:pt-0 dark:border-[#3A352E]">
                    <div>
                      <p className="font-medium">{log.date}</p>
                      <p className="text-[10px] text-[#6E695F] dark:text-[#A7A093]">{log.day_of_week}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[11px]">{log.check_in || '—'} → {log.check_out || '—'}</p>
                      <p className="text-[10px] text-[#6E695F] dark:text-[#A7A093]">
                        {log.hours}h{log.photo_mismatch ? ' · photo mismatch' : ''}
                      </p>
                    </div>
                  </div>
                ))}
                {(!data?.daily_logs || data.daily_logs.length === 0) && (
                  <p className="py-4 text-center text-[11px] text-[#6E695F] dark:text-[#A7A093]">
                    No attendance history yet.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
