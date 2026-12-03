'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Clock, Loader2, RefreshCw } from 'lucide-react';
import api from '../../api';
import LiveCameraCapture from './LiveCameraCapture';

type Direction = 'in' | 'out';

interface CaptureRow {
  id: number;
  direction: Direction;
  image_url: string;
  server_captured_at: string;
  detected_time_text?: string;
  status: string;
  rejection_reason?: string;
  zkt_match_status?: string;
  zkt_delta_seconds?: number | null;
}

interface SelfData {
  connected: boolean;
  employee?: {
    name: string;
    attendance_mode?: 'zkt' | 'photo';
  } | null;
  captures?: CaptureRow[];
  unverified_punches?: string[];
  today_punches?: string[];
}

export default function AttendancePhotoCard({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<SelfData | null>(null);
  const [loading, setLoading] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [direction, setDirection] = useState<Direction>('in');
  const [token, setToken] = useState('');
  const [serverTime, setServerTime] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/lead/attendance/me/');
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCamera = async (nextDirection: Direction) => {
    setError('');
    setMessage('');
    setDirection(nextDirection);
    try {
      const res = await api.get('/lead/attendance/capture-token/');
      setToken(res.data.token);
      setServerTime(res.data.server_time);
      setCameraOpen(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not open the camera session.');
    }
  };

  const upload = async (file: File) => {
    if (!token) {
      setError('Camera session expired. Please try again.');
      return;
    }
    setUploading(true);
    setError('');
    setMessage('');
    try {
      const form = new FormData();
      form.append('image', file);
      form.append('direction', direction);
      form.append('token', token);
      form.append('client_captured_at', new Date().toISOString());
      const res = await api.post('/lead/attendance/captures/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const detected = res.data?.capture?.detected_time_text;
      setMessage(
        detected
          ? `Photo verified at ${detected}.`
          : 'Photo verified and recorded.'
      );
      setCameraOpen(false);
      setToken('');
      await load();
      onChanged?.();
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.capture?.rejection_reason ||
        'The photo was not accepted.'
      );
      await load();
    } finally {
      setUploading(false);
    }
  };

  const mode = data?.employee?.attendance_mode || 'zkt';
  const isPhotoOnly = mode === 'photo';
  const captures = data?.captures || [];
  const unverified = data?.unverified_punches || [];
  const overlayText = serverTime
    ? `${new Date(serverTime).toLocaleString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      })}`
    : '';

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white p-4 text-xs text-gray-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading camera attendance...
      </div>
    );
  }

  if (!data?.connected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
        Your attendance account is not connected yet. Ask HR to connect it.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
            <Camera size={15} /> {isPhotoOnly ? 'Photo attendance' : 'Attendance camera'}
          </p>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            {isPhotoOnly
              ? 'Take a live photo to record your check-in or check-out.'
              : 'Verify your ZKT punch with a photo of the machine time.'}
          </p>
        </div>
        <button
          onClick={load}
          className="rounded-lg border border-gray-200 p-1.5 text-gray-400 hover:bg-gray-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          title="Refresh"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle size={13} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}
      {message && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> {message}
        </div>
      )}

      {!isPhotoOnly && unverified.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
          <Clock size={13} className="mt-0.5 shrink-0" />
          <span>
            ZKT punch{unverified.length === 1 ? '' : 'es'} at {unverified.join(', ')} not photographed yet.
            Take a photo of the machine display.
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => openCamera('in')}
          disabled={uploading}
          className="rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {isPhotoOnly ? 'Check in' : 'Verify check-in'}
        </button>
        <button
          onClick={() => openCamera('out')}
          disabled={uploading}
          className="rounded-xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
        >
          {isPhotoOnly ? 'Check out' : 'Verify check-out'}
        </button>
      </div>

      {captures.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
            Today's photos
          </p>
          <div className="grid grid-cols-2 gap-2">
            {captures.slice(0, 6).map((capture) => (
              <div
                key={capture.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <img src={capture.image_url} alt="Attendance capture" className="h-20 w-full object-cover" />
                <div className="p-1.5 text-[9px] text-gray-500 dark:text-zinc-400">
                  <span className="font-semibold text-gray-700 dark:text-zinc-200">
                    {capture.direction === 'in' ? 'In' : 'Out'}
                  </span>
                  {capture.detected_time_text ? ` · ${capture.detected_time_text}` : ''}
                  {capture.zkt_match_status === 'mismatch' ? ' · ZKT mismatch' : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <LiveCameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={upload}
        busy={uploading}
        title={isPhotoOnly ? `${direction === 'in' ? 'Check in' : 'Check out'} photo` : 'Photograph ZKT time'}
        overlayText={isPhotoOnly ? overlayText : ''}
      />
    </div>
  );
}
