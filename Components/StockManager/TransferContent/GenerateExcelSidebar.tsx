'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X, FileSpreadsheet, Package, ChevronRight, Loader2,
  Download, AlertCircle, CheckCircle2, Calendar, Boxes,
} from 'lucide-react';
import api from '@/api';
import { formatQuantity } from '@/utils/quantity';

// ── Types ────────────────────────────────────────────────────────────────────
interface Material {
  id: number;
  name: string;
  type: 'L' | 'A' | 'P';
  code_name: string | null;
  available: string;
}

interface InventoryOption {
  id: number;
  name: string;
  type: string;
}

interface LandPRecord {
  id: number;
  first_amount: number;
  current_amount: number;
  price: number;
  created_at: string;
  created_by: string | null;
  source: 'purchased' | 'default' | 'transfer';
  purchase_id: number | null;
  inventory_id: number;
  inventory_name: string;
}

interface TimelineEvent {
  type: 'record' | 'transfer' | 'release';
  source?: string;
  date: string;
  amount: number;
  current_amount?: number;
  inventory_id?: number;
  inventory_name?: string;
  created_by?: string | null;
  purchase_id?: number | null;
  record_id?: number;
}

interface ReasonBreakdownItem {
  reason: string;
  reason_label: string;
  quantity: number;
  count: number;
}

interface ReportRow {
  date: string;
  last_date?: string | null;
  type: string;
  type_label: string;
  direction: 'in' | 'out';
  reference: string;
  label: string;
  order_code: number | null;
  order_name: string | null;
  inventory_id: number;
  inventory_name: string;
  quantity: number;
  available_after: number;
  release_id: number | null;
  purchase_id: number | null;
  notes: string;
  reason?: string | null;
  reason_label?: string | null;
  reason_breakdown?: ReasonBreakdownItem[];
  order_quantity?: number;
  additional_quantity?: number;
  release_count?: number;
}

interface ReportSummary {
  opening: number;
  purchases: number;
  manual_additions: number;
  releases: number;
  adjustments: number;
  transfer_in: number;
  transfer_out: number;
  closing: number;
  difference: number;
  balanced: boolean;
}

interface ReportData {
  material: {
    id: number;
    name: string;
    type: string;
    unit: string;
  };
  scope: {
    mode: 'record' | 'date';
    record_id: number | null;
    record_created_at: string | null;
    date_from: string;
    date_to: string;
    inventory_id: number | null;
    inventory_ids: number[];
    inventory_names: { id: number; name: string }[];
  };
  summary: ReportSummary;
  hidden_transfers: {
    count: number;
    transfer_in: number;
    transfer_out: number;
    note: string;
  };
  live_check?: {
    live_total: number;
    difference: number;
    matches_live: boolean;
  };
  current_availability: {
    total: number;
    inventories: {
      inventory_id: number;
      inventory_name: string;
      inventory_type: string;
      inventory_type_label: string;
      available: number;
    }[];
  };
  rows: ReportRow[];
}

type ReportBasis = 'record' | 'date';

// ── Helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}
function fmtAmt(n: number, type: string) {
  return type === 'P'
    ? `${Math.round(n).toLocaleString('en-US')} pcs`
    : `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} m`;
}

function fmtCell(n: number, type: string) {
  return type === 'P'
    ? Math.round(n).toLocaleString('en-US')
    : n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function rowTone(type: string) {
  switch (type) {
    case 'purchase':
      return 'bg-emerald-50/90 dark:bg-emerald-900/20 border-l-4 border-emerald-500';
    case 'manual_addition':
      return 'bg-sky-50/90 dark:bg-sky-900/20 border-l-4 border-sky-500';
    case 'adjustment':
      return 'bg-amber-50/90 dark:bg-amber-900/20 border-l-4 border-amber-500';
    case 'correction':
      return 'bg-slate-100/90 dark:bg-slate-800/60 border-l-4 border-slate-400';
    default:
      return 'bg-white dark:bg-slate-900 border-l-4 border-transparent';
  }
}

function typeBadge(type: string) {
  switch (type) {
    case 'purchase':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300';
    case 'manual_addition':
      return 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300';
    case 'adjustment':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
    case 'correction':
      return 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
    default:
      return 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300';
  }
}

function reasonBadgeClass(reason: string) {
  switch (reason) {
    case 'ORDER':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300';
    case 'ADD':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300';
    case 'SALE':
      return 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300';
    case 'MAINTENANCE':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
    case 'WAST':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300';
    case 'ADJ':
    case 'ADJUSTMENT':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
    case 'PURCHASE':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300';
    default:
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  }
}

// ── Step indicator ───────────────────────────────────────────────────────────
const Step = ({ n, label, active, done }: { n: number; label: string; active: boolean; done: boolean }) => (
  <div className="flex items-center gap-2">
    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold shrink-0 transition-colors ${
      done ? 'bg-green-600 text-white' : active ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-slate-700 text-gray-500 dark:text-slate-400'
    }`}>
      {done ? <CheckCircle2 size={16} /> : n}
    </div>
    <span className={`text-sm font-medium ${active ? 'text-gray-900 dark:text-slate-100' : done ? 'text-green-600 dark:text-green-500' : 'text-gray-500 dark:text-slate-400'}`}>
      {label}
    </span>
  </div>
);

// ── Main component ───────────────────────────────────────────────────────────
interface Props {
  isOpen: boolean;
  onClose: () => void;
  telegramUsername?: string | null;
}

export const GenerateExcelSidebar = ({ isOpen, onClose, telegramUsername }: Props) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const STOCK_KEEPER_INVENTORY_ID = 2;

  // Step 1
  const [materials, setMaterials] = useState<Material[]>([]);
  const [matsLoading, setMatsLoading] = useState(false);
  const [selectedMat, setSelectedMat] = useState<Material | null>(null);

  // Step 2
  const [basis, setBasis] = useState<ReportBasis>('record');
  const [records, setRecords] = useState<LandPRecord[]>([]);
  const [recLoading, setRecLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<LandPRecord | null>(null);
  const [inventories, setInventories] = useState<InventoryOption[]>([]);
  const [inventoryFilter, setInventoryFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [toNow, setToNow] = useState(true);

  // Step 3
  const [report, setReport] = useState<ReportData | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(200);

  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .slice(0, 10);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setSelectedMat(null);
    setSelectedRecord(null);
    setRecords([]);
    setReport(null);
    setError(null);
    setBasis('record');
    setDateFrom(firstOfMonth);
    setDateTo(today);
    setToNow(true);
    setInventoryFilter('all');
    loadMaterials();
    loadInventories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (error) {
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [error]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);

  const loadMaterials = async () => {
    try {
      setMatsLoading(true);
      const [lRes, pRes] = await Promise.all([
        api.get('/materials/', { params: { type: 'L', page_size: 500 } }),
        api.get('/materials/', { params: { type: 'P', page_size: 500 } }),
      ]);
      const lMats = (lRes.data.results || lRes.data) as Material[];
      const pMats = (pRes.data.results || pRes.data) as Material[];
      setMaterials([...lMats, ...pMats]);
    } catch {
      setError('Failed to load materials');
    } finally {
      setMatsLoading(false);
    }
  };

  const loadInventories = async () => {
    try {
      const res = await api.get('/inventories/');
      setInventories(res.data.results || res.data);
    } catch {
      // The date-range mode still works with "All inventories".
      setInventories([]);
    }
  };

  const selectMaterial = async (mat: Material) => {
    setSelectedMat(mat);
    setSelectedRecord(null);
    setRecords([]);
    setReport(null);
    setError(null);
    setStep(2);
    setBasis('record');
    if (mat.type === 'P' || mat.type === 'L') {
      setRecLoading(true);
      try {
        // Only Stock Keeper (inventory 2) records, purchases/manual additions.
        const res = await api.get(`/material-usage-progress/${mat.id}/`, {
          params: { inventory: STOCK_KEEPER_INVENTORY_ID, event_type: 'record' },
        });
        const recs: LandPRecord[] = ((res.data.timeline || []) as TimelineEvent[])
          .filter((e: TimelineEvent) =>
            e.type === 'record' &&
            e.inventory_id === STOCK_KEEPER_INVENTORY_ID &&
            (e.source === 'purchased' || e.source === 'default')
          )
          .map((e: TimelineEvent) => ({
            id: e.record_id!,
            first_amount: e.amount,
            current_amount: e.current_amount ?? 0,
            price: 0,
            created_at: e.date,
            created_by: e.created_by ?? null,
            source: e.source as 'purchased' | 'default',
            purchase_id: e.purchase_id ?? null,
            inventory_id: e.inventory_id ?? STOCK_KEEPER_INVENTORY_ID,
            inventory_name: e.inventory_name ?? '',
          }))
          .sort((a: LandPRecord, b: LandPRecord) => {
            const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            return diff !== 0 ? diff : b.id - a.id;
          });
        setRecords(recs);
      } catch (err: any) {
        setError(err?.response?.data?.error || 'Failed to load stock records');
      } finally {
        setRecLoading(false);
      }
    }
  };

  const fetchReport = useCallback(async (opts?: { record?: LandPRecord; nextBasis?: ReportBasis }) => {
    if (!selectedMat) return;
    const nextBasis = opts?.nextBasis ?? basis;
    const record = opts?.record ?? selectedRecord;

    if (nextBasis === 'record' && !record) {
      setError('Select a purchase or manual addition first.');
      return;
    }
    if (nextBasis === 'date') {
      if (!dateFrom) {
        setError('Choose a from date.');
        return;
      }
      if (!toNow && !dateTo) {
        setError('Choose a to date or select “To now”.');
        return;
      }
      if (!toNow && dateTo < dateFrom) {
        setError('The to date cannot be before the from date.');
        return;
      }
    }

    setReportLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { mode: nextBasis };
      if (nextBasis === 'record') {
        params.record_id = String(record!.id);
      } else {
        params.date_from = dateFrom;
        if (!toNow && dateTo) params.date_to = dateTo;
        if (inventoryFilter !== 'all') params.inventory = inventoryFilter;
      }
      const res = await api.get(`/material-usage-report/${selectedMat.id}/`, { params });
      setReport(res.data);
      setVisibleCount(200);
      setStep(3);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to build report');
    } finally {
      setReportLoading(false);
    }
  }, [selectedMat, basis, selectedRecord, dateFrom, dateTo, toNow, inventoryFilter]);

  const selectRecord = async (rec: LandPRecord) => {
    setSelectedRecord(rec);
    setBasis('record');
    await fetchReport({ record: rec, nextBasis: 'record' });
  };

  const handleDownload = async () => {
    if (!selectedMat || !report) return;
    try {
      setDownloading(true);
      setError(null);
      const response = await api.post('/generate-material-usage-excel/', {
        material_id: selectedMat.id,
        mode: report.scope.mode,
        record_id: report.scope.record_id,
        date_from: report.scope.date_from.slice(0, 10),
        date_to: report.scope.mode === 'date' && !toNow ? report.scope.date_to.slice(0, 10) : '',
        inventory: inventoryFilter === 'all' ? '' : inventoryFilter,
      });

      if (response.data.success && response.data.file_url) {
        const baseUrl = api.defaults.baseURL || '';
        const fileUrl = response.data.file_url.startsWith('http')
          ? response.data.file_url
          : `${baseUrl}${response.data.file_url}`;
        if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
          window.Telegram.WebApp.openLink(fileUrl);
        } else {
          const link = document.createElement('a');
          link.href = fileUrl;
          link.download = response.data.filename;
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else {
        setError('Failed to generate Excel file');
      }
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to generate Excel file');
    } finally {
      setDownloading(false);
    }
  };

  const visibleRows = report?.rows.slice(0, visibleCount) ?? [];
  const unit = selectedMat?.type === 'P' ? 'pcs' : 'm';

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-40 transition-opacity" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-full max-w-3xl bg-white dark:bg-slate-900 z-50 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">Generate Usage Report</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Releases and inbound additions, with hidden transfer calculations
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5 text-gray-500 dark:text-slate-400" />
          </button>
        </div>

        {/* Steps */}
        <div className="px-5 py-3 border-b border-gray-100 dark:border-slate-800 flex items-center gap-4 overflow-x-auto">
          <Step n={1} label="Material" active={step === 1} done={step > 1} />
          <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
          <Step n={2} label="Report basis" active={step === 2} done={step > 2} />
          <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
          <Step n={3} label="Report" active={step === 3} done={false} />
        </div>

        <div className="flex-1 overflow-y-auto p-5" ref={scrollRef}>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1 — material */}
          {step === 1 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100 mb-3">Choose a material</h3>
              {matsLoading ? (
                <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400 py-8">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading materials...
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {materials.map((mat) => (
                    <button
                      key={mat.id}
                      onClick={() => selectMaterial(mat)}
                      className="text-left rounded-xl border border-gray-200 dark:border-slate-700 p-4 hover:border-green-500 dark:hover:border-green-500 hover:bg-green-50/50 dark:hover:bg-green-900/10 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-gray-900 dark:text-slate-100">{mat.name}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300">
                          {mat.type === 'L' ? 'Length' : 'Piece'}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                        {mat.code_name || '—'} · Available: {formatQuantity(mat.available, mat.type)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2 — basis */}
          {step === 2 && selectedMat && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">{selectedMat.name}</div>
                  <div className="text-xs text-gray-500 dark:text-slate-400">
                    Available: {formatQuantity(selectedMat.available, selectedMat.type)}
                  </div>
                </div>
                <button
                  onClick={() => { setStep(1); setSelectedMat(null); setReport(null); }}
                  className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Change material
                </button>
              </div>

              <div className="inline-flex rounded-xl border border-gray-200 dark:border-slate-700 p-1 mb-5">
                <button
                  onClick={() => setBasis('record')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${basis === 'record' ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-slate-300'}`}
                >
                  From stock record
                </button>
                <button
                  onClick={() => setBasis('date')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${basis === 'date' ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-slate-300'}`}
                >
                  Date range
                </button>
              </div>

              {basis === 'record' && (
                <div>
                  <div className="text-xs text-gray-500 dark:text-slate-400 mb-3">
                    Stock Keeper purchases and manual additions only, newest first. Transfers and personal stock are excluded from this list.
                  </div>
                  {recLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400 py-6">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading stock records...
                    </div>
                  ) : records.length === 0 ? (
                    <div className="rounded-xl border border-gray-200 dark:border-slate-700 p-6 text-sm text-gray-500 dark:text-slate-400">
                      No purchase or manual-addition records found in Stock Keeper. Use the Date range tab instead.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {records.map((rec) => {
                        const isOpening = reportLoading && selectedRecord?.id === rec.id;
                        return (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => selectRecord(rec)}
                          disabled={reportLoading}
                          className="w-full text-left rounded-xl border border-gray-200 dark:border-slate-700 p-3 hover:border-blue-500 dark:hover:border-blue-500 transition-colors disabled:opacity-60 disabled:cursor-wait"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-gray-900 dark:text-slate-100 inline-flex items-center gap-2">
                              {fmtAmt(rec.first_amount, selectedMat.type)} · {fmtDate(rec.created_at)}
                              {isOpening && <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />}
                            </span>
                            <span className="text-xs text-gray-500 dark:text-slate-400">{rec.inventory_name}</span>
                          </div>
                          <div className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                            {isOpening
                              ? 'Building report...'
                              : `${rec.source === 'purchased' ? 'Purchase' : 'Manual addition'}${rec.created_by ? ` · @${rec.created_by}` : ''} · Remaining: ${fmtAmt(rec.current_amount, selectedMat.type)}`}
                          </div>
                        </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {basis === 'date' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">From date</label>
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">To date</label>
                      <input
                        type="date"
                        value={dateTo}
                        disabled={toNow}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 disabled:opacity-50"
                      />
                      <label className="mt-2 inline-flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
                        <input type="checkbox" checked={toNow} onChange={(e) => setToNow(e.target.checked)} />
                        To now
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Inventory</label>
                    <select
                      value={inventoryFilter}
                      onChange={(e) => setInventoryFilter(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                    >
                      <option value="all">All inventories</option>
                      {inventories.map((inv) => (
                        <option key={inv.id} value={String(inv.id)}>{inv.name}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={() => fetchReport({ nextBasis: 'date' })}
                    disabled={reportLoading}
                    className="w-full h-11 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {reportLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                    Build report
                  </button>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    Purchases and manual additions inside the period are included. Transfers are applied to available stock but are not shown as rows.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Step 3 — report */}
          {step === 3 && report && selectedMat && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">{report.material.name}</div>
                  <div className="text-xs text-gray-500 dark:text-slate-400">
                    {report.scope.mode === 'record'
                      ? `From stock record · ${fmtDate(report.scope.date_from)}`
                      : `Date range · ${fmtDate(report.scope.date_from)} → ${fmtDate(report.scope.date_to)}`}
                  </div>
                </div>
                <button
                  onClick={() => { setStep(2); setReport(null); }}
                  className="text-sm text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                >
                  Change basis
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  ['Opening', report.summary.opening],
                  ['Purchases', report.summary.purchases],
                  ['Manual adds', report.summary.manual_additions],
                  ['Releases', report.summary.releases],
                  ['Adjustments', report.summary.adjustments],
                  ['Closing', report.summary.closing],
                ].map(([label, value]) => (
                  <div key={label as string} className="rounded-xl bg-gray-50 dark:bg-slate-800 p-3">
                    <div className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-slate-400">{label}</div>
                    <div className="text-sm font-semibold text-gray-900 dark:text-slate-100 mt-1">
                      {fmtAmt(Number(value), selectedMat.type)}
                    </div>
                  </div>
                ))}
              </div>

              <div className={`rounded-xl p-3 flex items-center justify-between gap-3 ${
                report.summary.balanced
                  ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                  : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
              }`}>
                <span className="text-sm font-medium">
                  {report.summary.balanced ? 'Ledger arithmetic OK' : 'Ledger arithmetic mismatch'}
                </span>
                <span className="text-sm font-bold">
                  Difference: {fmtAmt(report.summary.difference, selectedMat.type)}
                </span>
              </div>

              {report.live_check && !report.live_check.matches_live && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
                  <AlertCircle className="inline w-3.5 h-3.5 mr-1" />
                  Ledger is out of sync with live stock: report closing {fmtAmt(report.summary.closing, selectedMat.type)} vs live stock {fmtAmt(report.live_check.live_total, selectedMat.type)} (difference {fmtAmt(report.live_check.difference, selectedMat.type)}).
                </div>
              )}

              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
                <Boxes className="inline w-3.5 h-3.5 mr-1" />
                {report.hidden_transfers.count} internal transfer moves
                ({formatQuantity(report.hidden_transfers.transfer_out, selectedMat.type)} out / {formatQuantity(report.hidden_transfers.transfer_in, selectedMat.type)} in) are included in available balances but hidden from the list.
              </div>

              {report.rows.length === 0 ? (
                <div className="text-center py-10 text-sm text-gray-500 dark:text-slate-400">
                  No releases, purchases or manual additions in this period.
                </div>
              ) : (
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] text-gray-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Purchase</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-sky-500" /> Manual addition</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-400" /> Release</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Adjustment</span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-slate-800">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Date</th>
                        <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Type</th>
                        <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Reference</th>
                        <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Name / Client</th>
                        <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Reason</th>
                        <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">In ({unit})</th>
                        <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">Out ({unit})</th>
                        <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">Available After</th>
                        <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row, idx) => {
                        const startDate = fmtDate(row.date);
                        const endDate = row.last_date && row.last_date.slice(0, 10) !== row.date.slice(0, 10)
                          ? fmtDate(row.last_date)
                          : '';
                        const breakdown = row.reason_breakdown || [];
                        return (
                        <tr key={`${row.date}-${row.reference}-${idx}`} className={rowTone(row.type)}>
                          <td className="px-3 py-2 whitespace-nowrap text-gray-600 dark:text-slate-300">
                            {startDate}
                            {endDate && (
                              <div className="text-[10px] text-gray-400 dark:text-slate-500">→ {endDate}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${typeBadge(row.type)}`}>
                              {row.type_label}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-gray-600 dark:text-slate-300">{row.reference || '—'}</td>
                          <td className="px-3 py-2 max-w-[200px] truncate text-gray-600 dark:text-slate-300">{row.order_name || row.label || '—'}</td>
                          <td className="px-3 py-2">
                            {breakdown.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {breakdown.map((item) => (
                                  <span
                                    key={`${row.reference}-${item.reason}`}
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${reasonBadgeClass(item.reason)}`}
                                  >
                                    {item.reason_label}
                                    <span className="opacity-80">{fmtCell(item.quantity, selectedMat.type)}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-500 dark:text-slate-400">{row.reason_label || '—'}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-green-700 dark:text-green-400">{row.direction === 'in' ? fmtCell(row.quantity, selectedMat.type) : '—'}</td>
                          <td className="px-3 py-2 text-right font-semibold text-red-700 dark:text-red-400">{row.direction === 'out' ? fmtCell(row.quantity, selectedMat.type) : '—'}</td>
                          <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-slate-100">{fmtCell(row.available_after, selectedMat.type)}</td>
                          <td className="px-3 py-2 max-w-[180px] text-xs text-gray-500 dark:text-slate-400">{row.notes || '—'}</td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </div>
              )}

              {report.rows.length > visibleCount && (
                <button
                  onClick={() => setVisibleCount((count) => count + 200)}
                  className="w-full h-10 rounded-xl border border-gray-200 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                >
                  Load more ({report.rows.length - visibleCount} remaining)
                </button>
              )}

              <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-4 dark:border-blue-900/50 dark:from-blue-900/20 dark:to-indigo-900/20">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">Current availability</h3>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">Live stock across all inventories — not only the report scope.</p>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-slate-400">Total available</div>
                    <div className="text-lg font-bold text-blue-700 dark:text-blue-300">
                      {fmtAmt(report.current_availability.total, selectedMat.type)}
                    </div>
                  </div>
                </div>
                {report.current_availability.inventories.length === 0 ? (
                  <div className="text-sm text-gray-500 dark:text-slate-400">No stock currently available.</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {report.current_availability.inventories.map((inv) => (
                      <div
                        key={inv.inventory_id}
                        className="rounded-xl border border-white/70 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 px-3 py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">{inv.inventory_name}</div>
                          <div className="text-[11px] text-gray-500 dark:text-slate-400">{inv.inventory_type_label}</div>
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-slate-100 whitespace-nowrap">
                          {fmtAmt(inv.available, selectedMat.type)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {step === 3 && report && (
          <div className="p-4 border-t border-gray-200 dark:border-slate-700">
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="w-full h-12 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {downloading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              {downloading ? 'Generating...' : 'Download Excel Report'}
            </button>
          </div>
        )}
      </div>
    </>
  );
};

export default GenerateExcelSidebar;
