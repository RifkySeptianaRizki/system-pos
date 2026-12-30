import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Receipt,
  Search,
  RefreshCw,
  FileText,
  CheckCircle,
  XCircle,
  CloudOff,
  Scissors,
  Clock,
  CreditCard,
  Banknote,
  QrCode,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { CartItem, Customer, Discount, SystemUser, Therapist, Treatment } from '../types';
import { canDeleteTransaction } from '../utils/accessControl';
import { hashPassword } from '../utils/crypto';
import ReceiptModal from './pos/ReceiptModal';
import { FidelityAnnotation } from '../design-system/fidelity';

interface TransactionHistoryViewProps {
  treatments: Treatment[];
  therapists: Therapist[];
  customers: Customer[];
  discounts: Discount[];
  currentUser: SystemUser;
  isOnline: boolean;
  isAuthReady: boolean;
}

interface HistoryItemRow {
  id: string;
  transaction_id: string;
  service_id: string;
  therapist_id?: string | null;
  price_at_sale: number;
  quantity: number;
}

interface HistoryTransactionRow {
  id: string;
  customer_id?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  processed_by?: string | null;
  shift_id?: string | null;
  discount_id?: string | null;
  discount_amount?: number | null;
  manual_discount_type?: 'fixed' | 'percentage' | null;
  manual_discount_value?: number | null;
  discount_note?: string | null;
  tip_amount?: number | null;
  payment_method: 'Cash' | 'QRIS' | 'Bank Transfer';
  offline_sender?: string | null;
  status: 'Draft' | 'Done' | 'Voided';
  void_reason?: string | null;
  voided_at?: string | null;
  total_amount: number;
  created_at: string;
  items: HistoryItemRow[];
}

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

export default function TransactionHistoryView({
  treatments,
  therapists,
  customers,
  discounts,
  currentUser,
  isOnline,
  isAuthReady,
}: TransactionHistoryViewProps) {
  const [transactions, setTransactions] = useState<HistoryTransactionRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  // Filters & Pagination
  const [dateFilter, setDateFilter] = useState<'today' | '7days' | 'all'>('today');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Done' | 'Voided'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [pageSize, setPageSize] = useState<10 | 25 | 50 | 'all'>(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Selected transaction for ReceiptModal & Void
  const [selectedTx, setSelectedTx] = useState<HistoryTransactionRow | null>(null);
  const [showVoidInput, setShowVoidInput] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const canDirectVoid = canDeleteTransaction(currentUser);

  // Lookup maps
  const treatmentMap = useMemo(() => {
    const map: Record<string, Treatment> = {};
    treatments.forEach((t) => { map[t.id] = t; });
    return map;
  }, [treatments]);

  const therapistMap = useMemo(() => {
    const map: Record<string, Therapist> = {};
    therapists.forEach((t) => { map[t.id] = t; });
    return map;
  }, [therapists]);

  const customerMap = useMemo(() => {
    const map: Record<string, Customer> = {};
    customers.forEach((c) => { map[c.id] = c; });
    return map;
  }, [customers]);

  const fetchHistory = useCallback(async () => {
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
        .select('id, customer_id, customer_name, customer_phone, processed_by, shift_id, discount_id, discount_amount, manual_discount_type, manual_discount_value, discount_note, tip_amount, payment_method, offline_sender, status, void_reason, voided_at, total_amount, created_at')
        .in('status', ['Done', 'Voided', 'Draft'])
        .order('created_at', { ascending: false })
        .limit(150);

      if (txErr) throw txErr;

      const rawRows = (txData || []) as Omit<HistoryTransactionRow, 'items'>[];
      // Keep Done, Voided, or rows that were Voided (void_reason / voided_at present) even if an older sync reset status to Draft
      const rows = rawRows
        .map((r) => ({
          ...r,
          status: (r.status === 'Voided' || r.void_reason || r.voided_at ? 'Voided' : r.status) as HistoryTransactionRow['status'],
        }))
        .filter((r) => r.status === 'Done' || r.status === 'Voided');
      const txIds = rows.map((r) => r.id);

      let itemsByTx: Record<string, HistoryItemRow[]> = {};
      if (txIds.length > 0) {
        const { data: itemData, error: itemErr } = await supabase
          .from('transaction_items')
          .select('id, transaction_id, service_id, therapist_id, price_at_sale, quantity')
          .in('transaction_id', txIds);

        if (!itemErr && Array.isArray(itemData)) {
          itemData.forEach((item: any) => {
            const row: HistoryItemRow = {
              id: item.id,
              transaction_id: item.transaction_id,
              service_id: item.service_id,
              therapist_id: item.therapist_id || null,
              price_at_sale: Number(item.price_at_sale) || 0,
              quantity: Number(item.quantity) || 1,
            };
            if (!itemsByTx[row.transaction_id]) itemsByTx[row.transaction_id] = [];
            itemsByTx[row.transaction_id].push(row);
          });
        }
      }

      setTransactions(
        rows.map((r) => ({
          ...r,
          total_amount: Number(r.total_amount) || 0,
          discount_amount: Number(r.discount_amount) || 0,
          manual_discount_value: Number(r.manual_discount_value) || 0,
          tip_amount: Number(r.tip_amount) || 0,
          items: itemsByTx[r.id] || [],
        }))
      );
    } catch (err: any) {
      console.error('Failed to fetch transaction history:', err);
      setFetchError(err?.message || 'Gagal memuat riwayat transaksi dari server.');
    } finally {
      setIsLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchHistory();
    };
    window.addEventListener('global-sync-complete', handleRefresh);
    return () => window.removeEventListener('global-sync-complete', handleRefresh);
  }, [fetchHistory]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    const todayWIB = getJakartaDateString(new Date());
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysStr = getJakartaDateString(sevenDaysAgo);
    const q = searchTerm.trim().toLowerCase();

    return transactions.filter((tx) => {
      const txDateWIB = getJakartaDateString(tx.created_at);
      if (dateFilter === 'today' && txDateWIB !== todayWIB) return false;
      if (dateFilter === '7days' && txDateWIB < sevenDaysStr) return false;

      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;

      if (q) {
        const inv = `inv-${tx.id.slice(0, 8)}`.toLowerCase();
        const cust = (tx.customer_name || customerMap[tx.customer_id || '']?.name || 'walk-in').toLowerCase();
        const method = (tx.payment_method || '').toLowerCase();
        const itemMatch = tx.items.some((it) => {
          const svcName = (treatmentMap[it.service_id]?.nama_layanan || '').toLowerCase();
          const kapsterName = (it.therapist_id ? therapistMap[it.therapist_id]?.nama || '' : '').toLowerCase();
          return svcName.includes(q) || kapsterName.includes(q);
        });
        if (!inv.includes(q) && !cust.includes(q) && !method.includes(q) && !itemMatch) {
          return false;
        }
      }

      return true;
    });
  }, [transactions, dateFilter, statusFilter, searchTerm, customerMap, treatmentMap, therapistMap]);

  // KPI metrics for active filter
  const summary = useMemo(() => {
    const doneTxs = filteredTransactions.filter((t) => t.status === 'Done');
    const voidTxs = filteredTransactions.filter((t) => t.status === 'Voided');
    const netRevenue = doneTxs.reduce((sum, t) => sum + t.total_amount, 0);
    return {
      doneCount: doneTxs.length,
      voidCount: voidTxs.length,
      netRevenue,
    };
  }, [filteredTransactions]);

  // Reset page when filters or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [dateFilter, statusFilter, searchTerm, pageSize]);

  const totalItems = filteredTransactions.length;
  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = pageSize === 'all' ? 0 : (safePage - 1) * pageSize;
  const displayedTransactions = useMemo(() => {
    if (pageSize === 'all') return filteredTransactions;
    return filteredTransactions.slice(startIdx, startIdx + pageSize);
  }, [filteredTransactions, pageSize, startIdx]);

  // Build ReceiptModal props from selectedTx
  const selectedReceiptData = useMemo(() => {
    if (!selectedTx) return null;

    const matchedCust = selectedTx.customer_id ? customerMap[selectedTx.customer_id] : undefined;
    const activeCustomer: Customer = matchedCust || {
      id: selectedTx.customer_id || '00000000-0000-0000-0000-000000000000',
      name: selectedTx.customer_name || 'Walk-in Customer/Guest',
      phone: selectedTx.customer_phone || '',
      totalVisits: 0,
      joinDate: '',
      tier: 'Silver',
    };

    const cart: CartItem[] = selectedTx.items.map((it) => {
      const svc = treatmentMap[it.service_id];
      const kapster = it.therapist_id ? therapistMap[it.therapist_id] : undefined;
      return {
        treatment: svc || {
          id: it.service_id,
          nama_layanan: 'Layanan Barbershop',
          harga_jual: it.price_at_sale,
          kategori: 'Layanan',
          duration_minutes: 30,
          description: '',
          availableOffline: true,
        },
        quantity: it.quantity,
        therapist_id: it.therapist_id || null,
        therapist_name: kapster?.nama || null,
      };
    });

    const discountAmount = selectedTx.discount_amount || 0;
    const tipAmount = selectedTx.tip_amount || 0;
    const subtotal = cart.length > 0
      ? cart.reduce((s, item) => s + item.treatment.harga_jual * item.quantity, 0)
      : selectedTx.total_amount + discountAmount;
    const activeDiscount = selectedTx.discount_id
      ? discounts.find((d) => d.id === selectedTx.discount_id) || null
      : null;
    const discountLabel = (selectedTx.manual_discount_value || 0) > 0
      ? (selectedTx.discount_note
          ? selectedTx.discount_note
          : selectedTx.manual_discount_type === 'percentage'
            ? `Manual ${selectedTx.manual_discount_value}%`
            : 'Manual')
      : activeDiscount?.nama || null;

    return {
      activeCustomer,
      cart,
      subtotal,
      discountAmount,
      discountLabel,
      activeDiscount,
      tipAmount,
      grandTotal: selectedTx.total_amount,
    };
  }, [selectedTx, customerMap, treatmentMap, therapistMap, discounts]);

  const handleOpenReceipt = (tx: HistoryTransactionRow) => {
    setSelectedTx(tx);
    setShowVoidInput(false);
    setVoidReason('');
    setVoidError('');
  };

  const handleCloseReceipt = () => {
    setSelectedTx(null);
    setShowVoidInput(false);
    setVoidReason('');
    setVoidError('');
  };

  const handleVoidFromHistory = async (ownerAuth?: { identifier: string; password: string }) => {
    if (!selectedTx || !voidReason.trim()) return;
    setVoidError('');

    if (!isOnline) {
      setVoidError('Anda sedang offline. Void transaksi hanya dapat dilakukan secara online.');
      return;
    }

    let authorizedVoidBy = currentUser?.id;

    if (!canDirectVoid) {
      const identifier = ownerAuth?.identifier?.trim() || '';
      const password = ownerAuth?.password || '';
      if (!identifier || !password) {
        setVoidError('Masukkan Email/Username dan Password/PIN Owner untuk otorisasi Void.');
        return;
      }

      try {
        const { supabase } = await import('../lib/supabaseClient');
        const { data: saltRows, error: saltError } = await supabase.rpc('get_user_salt', {
          p_identifier: identifier,
        });
        if (saltError || !saltRows?.length) {
          setVoidError('Akun Owner tidak ditemukan.');
          return;
        }
        const saltRow = saltRows[0];
        if (!saltRow.is_active) {
          setVoidError('Akun Owner tidak aktif.');
          return;
        }
        const computedHash = await hashPassword(password, saltRow.salt);
        const { data: profileRows, error: profileError } = await supabase.rpc('verify_user_credentials', {
          p_identifier: identifier,
          p_computed_hash: computedHash,
        });
        if (profileError || !profileRows?.length) {
          setVoidError('Password/PIN Owner salah.');
          return;
        }
        const ownerProfile = profileRows[0];
        if (ownerProfile.role !== 'Owner/Manager') {
          setVoidError('Akses ditolak: hanya Owner/Manager yang dapat mengotorisasi Void.');
          return;
        }
        authorizedVoidBy = ownerProfile.id;
      } catch (err) {
        console.error('Owner verification failed:', err);
        setVoidError('Gagal memverifikasi otorisasi Owner.');
        return;
      }
    }

    if (!authorizedVoidBy) {
      setVoidError('Akses ditolak: identitas pengotorisasi Void tidak valid.');
      return;
    }

    setIsVoiding(true);
    try {
      const { supabase } = await import('../lib/supabaseClient');
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('transactions')
        .update({
          status: 'Voided',
          voided_by: authorizedVoidBy,
          voided_at: nowIso,
          void_reason: voidReason.trim(),
        })
        .eq('id', selectedTx.id);

      if (error) throw error;

      // Update local list immediately
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === selectedTx.id
            ? { ...t, status: 'Voided', void_reason: voidReason.trim(), voided_at: nowIso }
            : t
        )
      );

      const invCode = `INV-${selectedTx.id.slice(0, 8).toUpperCase()}`;
      setSuccessBanner(`Transaksi ${invCode} berhasil di-void.`);
      setTimeout(() => setSuccessBanner(''), 5000);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('global-sync-complete'));
        window.dispatchEvent(new CustomEvent('shift-updated'));
      }

      handleCloseReceipt();
    } catch (err: any) {
      console.error('Failed to void transaction:', err);
      setVoidError(err?.message || 'Gagal melakukan void transaksi.');
    } finally {
      setIsVoiding(false);
    }
  };

  const getPaymentIcon = (method: string) => {
    if (method === 'QRIS') return <QrCode className="w-3.5 h-3.5" />;
    if (method === 'Bank Transfer') return <CreditCard className="w-3.5 h-3.5" />;
    return <Banknote className="w-3.5 h-3.5" />;
  };

  return (
    <div className="space-y-4 font-sans" id="transaction-history-view">
      {/* Inline Success / Offline / Error Banners */}
      {successBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {!isOnline && (
        <div className="bg-[#F2C9B8]/60 border border-[#E3B3A0] text-[#121212] rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CloudOff className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>Mode Offline aktif: riwayat transaksi cloud memerlukan koneksi internet untuk memuat data terbaru.</span>
        </div>
      )}

      {fetchError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Unified Clean Table Card (matching KapsterCommissionCard) */}
      <section className="bg-white border border-[#E5E5E5] rounded-3xl overflow-hidden">
        {/* ── Top Bar: Title & Subtitle, then Full-Width Toolbar Below ── */}
        <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-[#EEEEEE] flex flex-col gap-3.5">
          <div>
            <h2 className="text-lg font-bold text-[#121212] tracking-tight leading-tight">
              Riwayat Transaksi
            </h2>
            <p className="text-xs text-[#6F6A63] mt-0.5">
              Cari nota, cetak ulang struk 58/80mm, kirim ulang WhatsApp, atau batalkan (Void) transaksi
            </p>
            <FidelityAnnotation
              epic="E5"
              screen="M-05/W-03"
              lowfiLabel="Guard completed -> voided (PIN Owner + Alasan) · Komisi Rp 0 · audit_logs"
              midfiNote="Pembatalan (Void) hanya berlaku untuk nota lunas, wajib otorisasi Owner + alasan, mengubah komisi menjadi Rp 0, dan dicatat append-only di audit_logs."
              className="mt-2.5"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari No. Nota (INV-...), pelanggan, kapster, atau layanan..."
                className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] text-xs font-medium text-[#000000] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-[#000000] transition-colors"
              />
            </div>

            {/* Date Filter Segmented Control */}
            <div className="inline-flex items-center bg-[#F7F7F7] border border-[#E5E5E5] p-1 rounded-xl gap-0.5 shrink-0">
              {([
                { id: 'today', label: 'Hari Ini' },
                { id: '7days', label: '7 Hari' },
                { id: 'all', label: 'Semua' },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDateFilter(pill.id)}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    dateFilter === pill.id
                      ? 'bg-[#000000] text-white'
                      : 'text-zinc-600 hover:text-[#000000]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={fetchHistory}
              disabled={isLoading || !isOnline}
              className="min-h-[40px] px-4 rounded-xl bg-[#000000] hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#E6E2D3] ${isLoading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* ── Filter Status Pills with Counts + Compact Inline KPI Strip ── */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-[#EEEEEE] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'all', label: 'Semua', count: summary.doneCount + summary.voidCount },
              { id: 'Done', label: 'Selesai', count: summary.doneCount },
              { id: 'Voided', label: 'Dibatalkan (Void)', count: summary.voidCount },
            ] as const).map((pill) => {
              const active = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`inline-flex items-center gap-2 px-3.5 min-h-[36px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#000000] text-white'
                      : 'bg-[#F7F7F7] text-zinc-700 hover:bg-[#EEEEEE]'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`text-[11px] tabular-nums px-1.5 rounded-md ${
                      active ? 'bg-white/15 text-[#E6E2D3]' : 'bg-white text-zinc-500 border border-[#E5E5E5]'
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inline Compact Summary Metrics */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 bg-[#F7F7F7] border border-[#EEEEEE] rounded-xl px-3 py-1.5">
              <span className="text-zinc-500">Selesai</span>
              <span className="font-bold tabular-nums tabular-nums text-[#000000]">{summary.doneCount} Nota</span>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-[#F7F7F7] border border-[#EEEEEE] rounded-xl px-3 py-1.5">
              <span className="text-zinc-500">Void</span>
              <span className="font-bold tabular-nums tabular-nums text-red-600">{summary.voidCount} Nota</span>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-[#E6E2D3] rounded-xl px-3 py-1.5">
              <span className="text-[#000000]/75 font-medium">Omset Bersih</span>
              <span className="font-extrabold tabular-nums tabular-nums text-[#000000]">
                Rp {summary.netRevenue.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>

        {/* ── Ultra-Clean Borderless-Header Table ── */}
        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin text-[#000000] mx-auto" />
            <p className="text-xs font-medium text-zinc-400">Memuat riwayat transaksi...</p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Receipt className="w-8 h-8 text-zinc-300 mx-auto" />
            <p className="text-sm font-bold text-[#000000]">Tidak ada transaksi ditemukan</p>
            <p className="text-xs text-zinc-500">
              Coba ubah filter tanggal, status, atau kata kunci pencarian.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[740px]">
                <thead>
                  <tr className="border-b border-[#EEEEEE] text-xs font-medium text-zinc-500">
                    <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap">No. Nota &amp; Waktu</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Pelanggan &amp; Layanan</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Metode</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEEEE] text-sm">
                  {displayedTransactions.map((tx) => {
                    const invCode = `INV-${tx.id.slice(0, 8).toUpperCase()}`;
                    const isVoided = tx.status === 'Voided';
                    const custName = tx.customer_name || customerMap[tx.customer_id || '']?.name || 'Walk-in Customer/Guest';
                    const timeFormatted = new Date(tx.created_at).toLocaleString('id-ID', {
                      timeZone: 'Asia/Jakarta',
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors ${
                          isVoided ? 'bg-red-50/25 hover:bg-red-50/45' : 'hover:bg-[#FAFAFA]'
                        }`}
                      >
                        {/* No. Nota & Waktu */}
                        <td className="py-4 px-5 sm:px-6 align-middle whitespace-nowrap">
                          <div className="text-[13px] font-bold tabular-nums text-[#000000]">
                            {invCode}
                          </div>
                          <div className="text-[11px] text-zinc-500 tabular-nums flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-zinc-400" />
                            <span>{timeFormatted} WIB</span>
                          </div>
                        </td>

                        {/* Pelanggan & Layanan */}
                        <td className="py-4 px-4 align-middle min-w-[230px]">
                          <p className="text-[13px] font-semibold text-[#000000] truncate max-w-[270px]">
                            {custName}
                          </p>
                          {tx.items.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {tx.items.map((it) => {
                                const svcName = treatmentMap[it.service_id]?.nama_layanan || 'Layanan';
                                const kapsterName = it.therapist_id ? therapistMap[it.therapist_id]?.nama : null;
                                return (
                                  <span
                                    key={it.id}
                                    className="text-[11px] font-medium bg-[#F3F3F3] text-zinc-700 px-2 py-0.5 rounded-md inline-flex items-center gap-1"
                                  >
                                    <span>{it.quantity}× {svcName}</span>
                                    {kapsterName && (
                                      <span className="text-zinc-500 inline-flex items-center gap-0.5">
                                        · <Scissors className="w-2.5 h-2.5" /> {kapsterName}
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          {isVoided && tx.void_reason && (
                            <p className="text-[11px] font-medium text-red-600 mt-1">
                              Void: {tx.void_reason}
                            </p>
                          )}
                        </td>

                        {/* Metode */}
                        <td className="py-4 px-4 align-middle whitespace-nowrap">
                          <span className="text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5">
                            <span className="text-zinc-400">{getPaymentIcon(tx.payment_method)}</span>
                            <span>{tx.payment_method}</span>
                          </span>
                        </td>

                        {/* Status Dot Pill */}
                        <td className="py-4 px-4 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              isVoided
                                ? 'bg-red-50 text-red-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isVoided ? 'bg-red-500' : 'bg-emerald-500'
                              }`}
                            />
                            {isVoided ? 'Voided' : 'Selesai'}
                          </span>
                        </td>

                        {/* Total */}
                        <td className="py-4 px-4 align-middle text-right whitespace-nowrap">
                          <span
                            className={`text-[13px] font-bold tabular-nums block ${
                              isVoided ? 'line-through text-zinc-400' : 'text-[#000000]'
                            }`}
                          >
                            Rp {tx.total_amount.toLocaleString('id-ID')}
                          </span>
                          {((tx.discount_amount || 0) > 0 || (tx.tip_amount || 0) > 0) && (
                            <div className="flex items-center justify-end gap-1.5 mt-0.5 text-[10px] font-semibold tabular-nums">
                              {(tx.discount_amount || 0) > 0 && (
                                <span className="text-emerald-700">
                                  -Rp {(tx.discount_amount || 0).toLocaleString('id-ID')}
                                </span>
                              )}
                              {(tx.tip_amount || 0) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-[#E6E2D3] text-[#000000]">
                                  +Tip {(tx.tip_amount || 0).toLocaleString('id-ID')}
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Aksi */}
                        <td className="py-4 px-5 sm:px-6 align-middle text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(tx)}
                            className="min-h-[38px] px-3.5 bg-[#F3F3F3] hover:bg-[#000000] text-[#000000] hover:text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Struk</span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ── Clean Footer: Rows Per Page + Range + Pagination ── */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2">
                  <span>Baris per halaman</span>
                  <select
                    aria-label="Jumlah baris per halaman"
                    value={String(pageSize)}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPageSize(v === 'all' ? 'all' : (Number(v) as 10 | 25 | 50));
                    }}
                    className="bg-white border border-[#E5E5E5] rounded-lg px-2 py-1 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer"
                  >
                    <option value="10">10</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="all">Semua</option>
                  </select>
                </label>
                <span className="tabular-nums text-[11px] text-zinc-500">
                  {startIdx + 1}–{Math.min(startIdx + displayedTransactions.length, totalItems)} dari {totalItems} transaksi
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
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
                  className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Reprint / WhatsApp / Void Modal */}
      {selectedTx && selectedReceiptData && (
        <ReceiptModal
          isOpen={Boolean(selectedTx)}
          onClose={handleCloseReceipt}
          transactionId={selectedTx.id}
          transactionDate={selectedTx.created_at}
          isVoided={selectedTx.status === 'Voided'}
          voidReasonDisplay={selectedTx.void_reason}
          activeShift={null}
          capturedCustomerName={selectedReceiptData.activeCustomer.name}
          activeCustomer={selectedReceiptData.activeCustomer}
          CHECKOUT_V2_ENABLED={false}
          paymentMethod={selectedTx.payment_method}
          isOnline={isOnline}
          offlineVerificationMode="sender"
          senderName={selectedTx.offline_sender || ''}
          cart={selectedReceiptData.cart}
          subtotal={selectedReceiptData.subtotal}
          discountAmount={selectedReceiptData.discountAmount}
          discountLabel={selectedReceiptData.discountLabel}
          activeDiscount={selectedReceiptData.activeDiscount}
          tipAmount={selectedReceiptData.tipAmount}
          grandTotal={selectedReceiptData.grandTotal}
          showVoidInput={showVoidInput}
          setShowVoidInput={setShowVoidInput}
          voidReason={voidReason}
          setVoidReason={setVoidReason}
          handleVoidTransaction={handleVoidFromHistory}
          isVoiding={isVoiding}
          canDirectVoid={canDirectVoid}
          voidError={voidError}
          setVoidError={setVoidError}
        />
      )}
    </div>
  );
}
