'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';

interface LiveCameraCaptureProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void | Promise<void>;
  title?: string;
  overlayText?: string;
  busy?: boolean;
}

/**
 * Live camera capture only. There is intentionally no gallery/file input.
 * The browser's camera stream is drawn to a canvas and uploaded as JPEG.
 */
export default function LiveCameraCapture({
  open,
  onClose,
  onCapture,
  title = 'Take attendance photo',
  overlayText = '',
  busy = false,
}: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [capturing, setCapturing] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!open) {
      stopStream();
      setError('');
      return;
    }
    let cancelled = false;
    setStarting(true);
    setError('');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('This browser does not support live camera capture.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch (err: any) {
        setError(err?.message || 'Camera access was denied.');
      } finally {
        if (!cancelled) setStarting(false);
      }
    })();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, stopStream]);

  const capture = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError('The camera is not ready yet.');
      return;
    }
    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not create the camera image.');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (overlayText) {
        const pad = Math.round(canvas.width * 0.025);
        const fontSize = Math.round(canvas.width * 0.035);
        ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
        const textWidth = ctx.measureText(overlayText).width;
        ctx.fillStyle = 'rgba(0,0,0,0.62)';
        ctx.fillRect(pad, canvas.height - pad - fontSize * 2, textWidth + pad * 2, fontSize * 1.7);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(overlayText, pad * 2, canvas.height - pad - fontSize * 0.55);
      }
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.86)
      );
      if (!blob) throw new Error('Could not encode the camera photo.');
      const file = new File([blob], `attendance-${Date.now()}.jpg`, { type: 'image/jpeg' });
      await onCapture(file);
      stopStream();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not capture the photo.');
    } finally {
      setCapturing(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black/90 backdrop-blur-sm">
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-[10px] text-white/60">Live camera only · gallery is disabled</p>
        </div>
        <button onClick={onClose} className="rounded-xl p-2 text-white/70 hover:bg-white/10 hover:text-white">
          <X size={18} />
        </button>
      </div>
      <div className="relative flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover"
        />
        {overlayText && (
          <div className="absolute bottom-4 left-4 rounded-xl bg-black/65 px-3 py-2 font-mono text-xs font-semibold text-white shadow-lg">
            {overlayText}
          </div>
        )}
        {starting && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Starting camera...
          </div>
        )}
        {error && (
          <div className="absolute inset-x-4 top-4 rounded-xl bg-rose-600/90 p-3 text-xs text-white">
            {error}
          </div>
        )}
      </div>
      <div className="flex items-center justify-center gap-3 p-5">
        <button
          onClick={capture}
          disabled={starting || capturing || busy || !!error}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-8 py-3 text-sm font-bold text-slate-950 disabled:opacity-40"
        >
          {capturing || busy ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
          {busy ? 'Uploading...' : 'Capture photo'}
        </button>
      </div>
    </div>
  );
}
