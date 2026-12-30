import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Scissors,
  Download,
  RefreshCw,
  Percent,
  AlertCircle,
  CloudOff,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Printer,
  Lock,
  X,
} from 'lucide-react';
import { Therapist } from '../types';
import { FidelityAnnotation } from '../design-system/fidelity';

interface KapsterCommissionCardProps {
  therapists: Therapist[];
  isOnline: boolean;
  isAuthReady: boolean;
}

type PeriodFilter = 'today' | '7days' | 'month' | 'all';
type SortDirection = 'desc' | 'asc';

interface TxRow {
  id: string;
  status: string;
  void_reason?: string | null;
  voided_at?: string | null;
  created_at: string;
}

interface TxItemRow {
  id: string;
  transaction_id: string;
  service_id: string;
  therapist_id?: string | null;
  price_at_sale: number;
  quantity: number;
}

interface KapsterSummaryRow {
  id: string;
  name: string;
  isUnassigned: boolean;
  isActive: boolean;
  transactionCount: number;
  serviceCount: number;
  totalRevenue: number;
  commissionAmount: number;
}

const STORAGE_KEY_RATE = 'fenina_kapster_commission_rate';

function getJakartaDateString(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function getJakartaCutoffDate(daysAgo: number): string {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  return getJakartaDateString(now);
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  today: 'Hari Ini',
  '7days': '7 Hari',
  month: 'Bulan Ini',
  all: 'Semua',
};

export default function KapsterCommissionCard({
  therapists,
  isOnline,
  isAuthReady,
}: KapsterCommissionCardProps) {
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [rowsPerPage, setRowsPerPage] = useState<number>(8);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedSlipRow, setSelectedSlipRow] = useState<KapsterSummaryRow | null>(null);

  const [commissionRateInput, setCommissionRateInput] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_RATE);
      if (saved !== null) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
          return String(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    return '40';
  });

  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [items, setItems] = useState<TxItemRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>('');

  const commissionRate = useMemo(() => {
    const num = Number(commissionRateInput);
    if (Number.isNaN(num) || num < 0) return 0;
    if (num > 100) return 100;
    return num;
  }, [commissionRateInput]);

  const handleRateChange = (val: string) => {
    if (val === '') {
      setCommissionRateInput('');
      return;
    }
    const cleaned = val.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (Number.isNaN(num)) return;
    const clamped = Math.min(100, Math.max(0, num));
    setCommissionRateInput(cleaned.endsWith('.') ? cleaned : String(clamped));
    try {
      localStorage.setItem(STORAGE_KEY_RATE, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleRateBlur = () => {
    const finalVal = String(commissionRate);
    setCommissionRateInput(finalVal);
    try {
      localStorage.setItem(STORAGE_KEY_RATE, finalVal);
    } catch {
      // ignore storage errors
    }
  };

  const fetchCommissionData = useCallback(async () => {
    if (!isOnline || !isAuthReady) {
      if (!isOnline) setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setFetchError('');
    try {
      const { supabase } = await import('../lib/supabaseClient');

      const { data: txData, error: txErr } = await supabase
        .from('transactions')
        .select('id, status, void_reason, voided_at, created_at')
        .eq('status', 'Done')
        .is('voided_at', null)
        .order('created_at', { ascending: false })
        .limit(500);

      if (txErr) throw txErr;

      const validTxs = ((txData || []) as TxRow[]).filter(
        (tx) => tx.status === 'Done' && !tx.void_reason && !tx.voided_at
      );

      setTransactions(validTxs);

      if (validTxs.length === 0) {
        setItems([]);
        setIsLoading(false);
        return;
      }

      const txIds = validTxs.map((t) => t.id);
      const chunkSize = 150;
      const allItems: TxItemRow[] = [];

      for (let i = 0; i < txIds.length; i += chunkSize) {
        const chunk = txIds.slice(i, i + chunkSize);
        const { data: itemData, error: itemErr } = await supabase
          .from('transaction_items')
          .select('id, transaction_id, service_id, therapist_id, price_at_sale, quantity')
          .in('transaction_id', chunk);

        if (itemErr) throw itemErr;

        if (Array.isArray(itemData)) {
          itemData.forEach((raw: any) => {
            allItems.push({
              id: raw.id,
              transaction_id: raw.transaction_id,
              service_id: raw.service_id,
              therapist_id: raw.therapist_id || null,
              price_at_sale: Number(raw.price_at_sale) || 0,
              quantity: Number(raw.quantity) || 1,
            });
          });
        }
      }

      setItems(allItems);
    } catch (err: any) {
      console.error('[KapsterCommissionCard] Fetch error:', err);
      setFetchError(err?.message || 'Gagal memuat data komisi kapster.');
    } finally {
      setIsLoading(false);
    }
  }, [isOnline, isAuthReady]);

  useEffect(() => {
    fetchCommissionData();
  }, [fetchCommissionData]);

  useEffect(() => {
    const onSyncComplete = () => {
      fetchCommissionData();
    };
    window.addEventListener('global-sync-complete', onSyncComplete);
    return () => window.removeEventListener('global-sync-complete', onSyncComplete);
  }, [fetchCommissionData]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [period, searchQuery, rowsPerPage]);

  const therapistMap = useMemo(() => {
    const map: Record<string, Therapist> = {};
    therapists.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [therapists]);

  // Pre-compute transaction counts per period for pill badges
  const periodTxCounts = useMemo<Record<PeriodFilter, number>>(() => {
    const todayWib = getJakartaDateString(new Date());
    const cutoff7Days = getJakartaCutoffDate(6);
    const currentMonthPrefix = todayWib.slice(0, 7);

    let today = 0;
    let sevenDays = 0;
    let month = 0;

    transactions.forEach((tx) => {
      const txDateWib = getJakartaDateString(tx.created_at);
      if (!txDateWib) return;
      if (txDateWib === todayWib) today += 1;
      if (txDateWib >= cutoff7Days) sevenDays += 1;
      if (txDateWib.slice(0, 7) === currentMonthPrefix) month += 1;
    });

    return {
      today,
      '7days': sevenDays,
      month,
      all: transactions.length,
    };
  }, [transactions]);

  const filteredTxIdSet = useMemo(() => {
    const todayWib = getJakartaDateString(new Date());
    const cutoff7Days = getJakartaCutoffDate(6);
    const currentMonthPrefix = todayWib.slice(0, 7);

    const ids = new Set<string>();
    transactions.forEach((tx) => {
      const txDateWib = getJakartaDateString(tx.created_at);
      if (!txDateWib) return;

      if (period === 'today' && txDateWib !== todayWib) return;
      if (period === '7days' && txDateWib < cutoff7Days) return;
      if (period === 'month' && txDateWib.slice(0, 7) !== currentMonthPrefix) return;

      ids.add(tx.id);
    });
    return ids;
  }, [transactions, period]);

  const summaryRows = useMemo<KapsterSummaryRow[]>(() => {
    const statsByTherapist: Record<
      string,
      { txIds: Set<string>; serviceCount: number; totalRevenue: number }
    > = {};

    const unassigned = {
      txIds: new Set<string>(),
      serviceCount: 0,
      totalRevenue: 0,
    };

    items.forEach((item) => {
      if (!filteredTxIdSet.has(item.transaction_id)) return;
      const lineTotal = item.price_at_sale * item.quantity;

      if (!item.therapist_id) {
        unassigned.txIds.add(item.transaction_id);
        unassigned.serviceCount += item.quantity;
        unassigned.totalRevenue += lineTotal;
        return;
      }

      if (!statsByTherapist[item.therapist_id]) {
        statsByTherapist[item.therapist_id] = {
          txIds: new Set<string>(),
          serviceCount: 0,
          totalRevenue: 0,
        };
      }
      statsByTherapist[item.therapist_id].txIds.add(item.transaction_id);
      statsByTherapist[item.therapist_id].serviceCount += item.quantity;
      statsByTherapist[item.therapist_id].totalRevenue += lineTotal;
    });

    const rows: KapsterSummaryRow[] = [];
    const seenIds = new Set<string>();

    therapists
      .filter((t) => t.is_active !== false)
      .forEach((t) => {
        seenIds.add(t.id);
        const stat = statsByTherapist[t.id];
        const revenue = stat?.totalRevenue || 0;
        rows.push({
          id: t.id,
          name: t.nama,
          isUnassigned: false,
          isActive: true,
          transactionCount: stat?.txIds.size || 0,
          serviceCount: stat?.serviceCount || 0,
          totalRevenue: revenue,
          commissionAmount: Math.round((revenue * commissionRate) / 100),
        });
      });

    Object.entries(statsByTherapist).forEach(([therapistId, stat]) => {
      if (seenIds.has(therapistId)) return;
      const tObj = therapistMap[therapistId];
      rows.push({
        id: therapistId,
        name: tObj?.nama || 'Kapster Tidak Dikenal',
        isUnassigned: false,
        isActive: tObj?.is_active ?? false,
        transactionCount: stat.txIds.size,
        serviceCount: stat.serviceCount,
        totalRevenue: stat.totalRevenue,
        commissionAmount: Math.round((stat.totalRevenue * commissionRate) / 100),
      });
    });

    rows.sort((a, b) => {
      const diff =
        sortDir === 'desc'
          ? b.totalRevenue - a.totalRevenue || b.serviceCount - a.serviceCount
          : a.totalRevenue - b.totalRevenue || a.serviceCount - b.serviceCount;
      return diff !== 0 ? diff : a.name.localeCompare(b.name, 'id');
    });

    if (unassigned.serviceCount > 0) {
      rows.push({
        id: '__unassigned__',
        name: 'Belum Ditentukan',
        isUnassigned: true,
        isActive: false,
        transactionCount: unassigned.txIds.size,
        serviceCount: unassigned.serviceCount,
        totalRevenue: unassigned.totalRevenue,
        commissionAmount: 0,
      });
    }

    return rows;
  }, [items, filteredTxIdSet, therapists, therapistMap, commissionRate, sortDir]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return summaryRows;
    return summaryRows.filter((row) => row.name.toLowerCase().includes(q));
  }, [summaryRows, searchQuery]);

  const totals = useMemo(() => {
    return summaryRows.reduce(
      (acc, row) => ({
        serviceCount: acc.serviceCount + row.serviceCount,
        totalRevenue: acc.totalRevenue + row.totalRevenue,
        commissionAmount: acc.commissionAmount + row.commissionAmount,
      }),
      { serviceCount: 0, totalRevenue: 0, commissionAmount: 0 }
    );
  }, [summaryRows]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredRows.slice(start, start + rowsPerPage);
  }, [filteredRows, safePage, rowsPerPage]);

  const startIdx = filteredRows.length === 0 ? 0 : (safePage - 1) * rowsPerPage + 1;
  const endIdx = Math.min(filteredRows.length, safePage * rowsPerPage);

  const handleExportCsv = () => {
    const todayWib = getJakartaDateString(new Date());
    const periodLabel = PERIOD_LABELS[period];

    const headers = [
      'Periode',
      'Nama Kapster',
      'Status',
      'Jumlah Transaksi',
      'Jumlah Layanan',
      'Total Omset (Rp)',
      'Persentase Komisi (%)',
      'Estimasi Komisi (Rp)',
    ];

    const dataLines = summaryRows.map((row) =>
      [
        periodLabel,
        row.name,
        row.isUnassigned ? 'Tanpa Kapster' : row.isActive ? 'Aktif' : 'Non-aktif',
        row.transactionCount,
        row.serviceCount,
        row.totalRevenue,
        row.isUnassigned ? 0 : commissionRate,
        row.commissionAmount,
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const totalLine = [
      periodLabel,
      'TOTAL',
      '-',
      filteredTxIdSet.size,
      totals.serviceCount,
      totals.totalRevenue,
      commissionRate,
      totals.commissionAmount,
    ]
      .map(escapeCsvCell)
      .join(',');

    const csvContent =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...dataLines, totalLine].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `komisi-kapster-cakepin-${period}-${todayWib}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white rounded-3xl border border-[#E4DDD3] overflow-hidden">
      {/* Top Bar */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-[#F0EAE1] flex flex-col gap-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-[#121212] tracking-tight leading-tight">
              Rekap Komisi Kapster
            </h3>
            <p className="text-xs text-[#6F6A63] mt-0.5">
              Omset jasa &amp; snapshot komisi terkunci dari transaksi lunas (Void = Rp 0)
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#6E8874]/12 border border-[#6E8874]/30 text-[#2F6F4E] text-[11px] font-bold self-start sm:self-auto">
            <Lock aria-hidden="true" className="w-3 h-3" />
            <span>Snapshot Terkunci · Void Rp 0</span>
          </span>
        </div>

        <FidelityAnnotation
          epic="E4"
          screen="W-02"
          lowfiLabel="Snapshot Komisi NUMERIC(12,2) · Void = Rp 0 · CSV UTF-8 BOM"
          midfiNote="Komisi dihitung dari transaksi status completed (pro-rata diskon), ekspor CSV memakai UTF-8 BOM (\\uFEFF), dan slip individu dapat dicetak."
        />

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Kapster */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama kapster..."
              className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] text-xs font-medium text-[#000000] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-[#000000] transition-colors"
            />
          </div>

          {/* Commission Rate Pill */}
          <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-white border border-[#E5E5E5] text-xs font-semibold text-zinc-600 shrink-0">
            <Percent className="w-3.5 h-3.5 text-zinc-400" />
            <span>Komisi</span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Persentase komisi kapster"
              value={commissionRateInput}
              onChange={(e) => handleRateChange(e.target.value)}
              onBlur={handleRateBlur}
              className="w-10 bg-[#F7F7F7] border border-[#E5E5E5] rounded-lg px-1.5 py-0.5 text-center text-xs font-bold tabular-nums text-[#000000] focus:outline-none focus:border-[#000000]"
            />
            <span className="text-zinc-400">%</span>
          </label>

          {/* Refresh */}
          <button
            type="button"
            onClick={fetchCommissionData}
            disabled={isLoading || !isOnline}
            title="Muat ulang data komisi"
            className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-white border border-[#E5E5E5] hover:bg-[#EEEEEE] text-[#000000] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Export CSV Primary CTA */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoading || summaryRows.length === 0}
            className="min-h-[40px] px-4 rounded-xl bg-[#000000] hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
          >
            <Download className="w-4 h-4 text-[#E6E2D3]" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* ── Filter Pills Row + Compact Totals Strip ── */}
      <div className="px-5 sm:px-6 py-3.5 border-b border-[#EEEEEE] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['today', '7days', 'month', 'all'] as PeriodFilter[]).map((key) => {
            const active = period === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`inline-flex items-center gap-2 px-3.5 min-h-[36px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#000000] text-white'
                    : 'bg-[#F7F7F7] text-zinc-700 hover:bg-[#EEEEEE] border border-transparent'
                }`}
              >
                <span>{PERIOD_LABELS[key]}</span>
                <span
                  className={`text-[11px] tabular-nums px-1.5 py-0.2 rounded-md ${
                    active ? 'bg-white/15 text-[#E6E2D3]' : 'bg-white text-zinc-500 border border-[#E5E5E5]'
                  }`}
                >
                  {periodTxCounts[key]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Inline Compact Summary Metrics */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 bg-[#F7F7F7] border border-[#EEEEEE] rounded-xl px-3 py-1.5">
            <span className="text-zinc-500">Layanan</span>
            <span className="font-bold tabular-nums tabular-nums text-[#000000]">{totals.serviceCount}</span>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-[#F7F7F7] border border-[#EEEEEE] rounded-xl px-3 py-1.5">
            <span className="text-zinc-500">Omset</span>
            <span className="font-bold tabular-nums tabular-nums text-[#000000]">
              Rp {totals.totalRevenue.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-[#E6E2D3] rounded-xl px-3 py-1.5">
            <span className="text-[#000000]/75 font-medium">Total Komisi</span>
            <span className="font-extrabold tabular-nums tabular-nums text-[#000000]">
              Rp {totals.commissionAmount.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Offline / Error Banners */}
      {!isOnline && (
        <div className="mx-5 sm:mx-6 mt-4 flex items-center gap-2.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl px-4 py-3 text-xs text-zinc-600">
          <CloudOff className="w-4 h-4 shrink-0 text-zinc-500" />
          <span>Mode offline aktif — rekap komisi kapster membutuhkan koneksi ke Supabase.</span>
        </div>
      )}

      {fetchError && (
        <div className="mx-5 sm:mx-6 mt-4 flex items-center gap-2.5 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700 font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* ── Ultra-Clean Table (White Header, Generous Row Spacing, Progress Bar) ── */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead>
            <tr className="border-b border-[#EEEEEE] text-xs font-medium text-zinc-500">
              <th className="py-3.5 px-5 sm:px-6">
                <button
                  type="button"
                  onClick={() => setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="inline-flex items-center gap-1.5 hover:text-[#000000] transition-colors cursor-pointer font-medium"
                >
                  <span>Kapster</span>
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400" />
                </button>
              </th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4">Kontribusi Omset</th>
              <th className="py-3.5 px-4">Total Omset · Rate</th>
              <th className="py-3.5 px-4 text-center">Layanan</th>
              <th className="py-3.5 px-5 sm:px-6 text-right">Estimasi Komisi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#EEEEEE] text-sm">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-xs text-zinc-400">
                  Memuat data komisi kapster...
                </td>
              </tr>
            ) : paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-xs text-zinc-400">
                  {searchQuery.trim()
                    ? `Tidak ada kapster yang cocok dengan "${searchQuery}".`
                    : `Belum ada data komisi pada periode ${PERIOD_LABELS[period].toLowerCase()}.`}
                </td>
              </tr>
            ) : (
              paginatedRows.map((row) => {
                const sharePct =
                  totals.totalRevenue > 0
                    ? Math.round((row.totalRevenue / totals.totalRevenue) * 100)
                    : 0;

                const statusBadge = row.isUnassigned
                  ? {
                      label: 'Tanpa Kapster',
                      wrapClass: 'bg-[#E6E2D3]/60 text-[#000000]',
                      dotClass: 'bg-amber-600',
                    }
                  : row.serviceCount > 0
                    ? {
                        label: 'Aktif · Ada Omset',
                        wrapClass: 'bg-emerald-50 text-emerald-700',
                        dotClass: 'bg-emerald-500',
                      }
                    : {
                        label: 'Belum Ada Layanan',
                        wrapClass: 'bg-[#F3F3F3] text-zinc-600',
                        dotClass: 'bg-zinc-400',
                      };

                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-[#FAFAFA]"
                  >
                    {/* 1. Kapster Avatar + Name + Subtext */}
                    <td className="py-4 px-5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            row.isUnassigned
                              ? 'bg-[#EEEEEE] text-zinc-500'
                              : 'bg-[#E6E2D3] text-[#000000]'
                          }`}
                        >
                          {row.isUnassigned ? '?' : row.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#000000] truncate">
                            {row.name}
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">
                            {row.transactionCount} transaksi · {PERIOD_LABELS[period]}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 2. Status Pill */}
                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${statusBadge.wrapClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                        {statusBadge.label}
                      </span>
                    </td>

                    {/* 3. Kontribusi Omset Progress Bar */}
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3 min-w-[130px]">
                        <div className="flex-1 h-1.5 rounded-full bg-[#EEEEEE] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              row.isUnassigned ? 'bg-zinc-400' : 'bg-[#000000]'
                            }`}
                            style={{ width: `${Math.max(sharePct > 0 ? 4 : 0, sharePct)}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold tabular-nums tabular-nums text-zinc-700 w-9 text-right">
                          {sharePct}%
                        </span>
                      </div>
                    </td>

                    {/* 4. Total Omset + Rate Subtext */}
                    <td className="py-4 px-4">
                      <div className="text-[13px] font-semibold tabular-nums tabular-nums text-[#000000]">
                        Rp {row.totalRevenue.toLocaleString('id-ID')}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {row.isUnassigned
                          ? 'Komisi tidak dihitung (0%)'
                          : `Rate komisi ${commissionRate}%`}
                      </div>
                    </td>

                    {/* 5. Jumlah Layanan */}
                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums tabular-nums text-zinc-700">
                        <Scissors className="w-3.5 h-3.5 text-zinc-400" />
                        {row.serviceCount}
                      </span>
                    </td>

                    {/* 6. Estimasi Komisi & Slip Individu */}
                    <td className="py-4 px-5 sm:px-6 text-right">
                      <div className="flex items-center justify-end gap-2.5">
                        <span
                          className={`text-[13px] font-bold tabular-nums ${
                            row.commissionAmount > 0 ? 'text-[#121212]' : 'text-zinc-400'
                          }`}
                        >
                          Rp {row.commissionAmount.toLocaleString('id-ID')}
                        </span>
                        {!row.isUnassigned && (
                          <button
                            type="button"
                            onClick={() => setSelectedSlipRow(row)}
                            title={`Lihat & cetak slip komisi ${row.name}`}
                            className="min-h-[34px] px-2.5 rounded-xl bg-[#F6F1EA] border border-[#E4DDD3] hover:border-[#121212] text-[#121212] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Printer aria-hidden="true" className="w-3 h-3" />
                            <span>Slip</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Clean Footer: Rows Per Page + Range + Pagination ── */}
      <div className="px-5 sm:px-6 py-3.5 border-t border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2">
            <span>Baris per halaman</span>
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="bg-white border border-[#E5E5E5] rounded-lg px-2 py-1 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer"
            >
              <option value={5}>5</option>
              <option value={8}>8</option>
              <option value={15}>15</option>
              <option value={50}>50</option>
            </select>
          </label>
          <span className="tabular-nums text-[11px] text-zinc-500">
            {startIdx}–{endIdx} dari {filteredRows.length} baris
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] disabled:opacity-40 cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="px-2 text-xs font-medium text-zinc-600 tabular-nums">
            Hal {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] disabled:opacity-40 cursor-pointer transition-colors"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Individual Kapster Commission Slip Modal */}
      {selectedSlipRow && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setSelectedSlipRow(null)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-3xl border border-[#E4DDD3] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F0EAE1]">
              <div className="flex items-center gap-2.5">
                <div className="fidelity-media-slot w-8.5 h-8.5 rounded-xl overflow-hidden border border-[#E4DDD3]" data-slot-label="CKPN">
                  <img
                    src="/white.png"
                    alt="Emblem CKPN Cakepin"
                    width={34}
                    height={34}
                    className="thermal-mono-logo w-full h-full object-contain grayscale contrast-200"
                  />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-[#121212] leading-tight">
                    Slip Komisi Kapster
                  </h4>
                  <p className="text-[11px] text-[#6F6A63]">
                    Cakepin Barbershop · {PERIOD_LABELS[period]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup slip komisi"
                onClick={() => setSelectedSlipRow(null)}
                className="min-w-[36px] min-h-[36px] rounded-full bg-[#F6F1EA] hover:bg-[#EFE8DE] text-[#121212] flex items-center justify-center cursor-pointer"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F6F1EA] border border-[#E4DDD3] rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#6F6A63]">Nama Kapster</span>
                <span className="font-extrabold text-[#121212]">{selectedSlipRow.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6F6A63]">Periode Rekap</span>
                <span className="font-bold text-[#121212]">{PERIOD_LABELS[period]}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6F6A63]">Transaksi Lunas</span>
                <span className="font-bold text-[#121212] tabular-nums">
                  {selectedSlipRow.transactionCount} nota ({selectedSlipRow.serviceCount} layanan)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6F6A63]">Total Omset Jasa</span>
                <span className="font-bold text-[#121212] tabular-nums">
                  Rp {selectedSlipRow.totalRevenue.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6F6A63]">Tarif Komisi</span>
                <span className="font-bold text-[#121212] tabular-nums">{commissionRate}%</span>
              </div>
              <div className="border-t border-dashed border-[#D2C7B8] pt-2.5 mt-1 flex justify-between items-center gap-2">
                <span className="font-extrabold text-[#121212]">Total Komisi Diterima</span>
                <span className="text-base font-extrabold text-[#2F6F4E] tabular-nums">
                  Rp {selectedSlipRow.commissionAmount.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#6F6A63] leading-relaxed">
              Snapshot komisi hanya menghitung transaksi lunas (status selesai). Transaksi Void otomatis bernilai Rp 0.
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedSlipRow(null)}
                className="flex-1 min-h-[44px] rounded-full bg-[#F6F1EA] border border-[#E4DDD3] text-[#121212] text-xs font-bold cursor-pointer hover:bg-[#EFE8DE]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[44px] rounded-full bg-[#121212] text-[#F6F1EA] text-xs font-bold cursor-pointer hover:bg-[#262626] inline-flex items-center justify-center gap-1.5"
              >
                <Printer aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Cetak Slip</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
