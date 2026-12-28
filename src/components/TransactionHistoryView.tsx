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
  ChevronDown
} from 'lucide-react';
import { CartItem, Customer, Discount, SystemUser, Therapist, Treatment } from '../types';
import { canDeleteTransaction } from '../utils/accessControl';
import { hashPassword } from '../utils/crypto';
import ReceiptModal from './pos/ReceiptModal';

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
        .select('id, customer_id, customer_name, customer_phone, processed_by, shift_id, discount_id, discount_amount, payment_method, offline_sender, status, void_reason, voided_at, total_amount, created_at')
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
    const subtotal = cart.length > 0
      ? cart.reduce((s, item) => s + item.treatment.harga_jual * item.quantity, 0)
      : selectedTx.total_amount + discountAmount;
    const activeDiscount = selectedTx.discount_id
      ? discounts.find((d) => d.id === selectedTx.discount_id) || null
      : null;

    return {
      activeCustomer,
      cart,
      subtotal,
      discountAmount,
      activeDiscount,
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
    <div className="space-y-5 font-sans" id="transaction-history-view">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Riwayat Transaksi
          </h2>
          <p className="text-xs text-zinc-500 font-medium mt-0.5">
            Cari nota, cetak ulang struk, kirim ulang WhatsApp, atau batalkan (Void) transaksi.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchHistory}
          disabled={isLoading || !isOnline}
          className="min-h-[48px] px-5 bg-[#000000] text-white hover:bg-zinc-800 disabled:opacity-50 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Inline Success / Offline Banners */}
      {successBanner && (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-2xl px-4 py-3 text-xs font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {!isOnline && (
        <div className="bg-[#E6E2D3] border border-[#D4D0C0] text-[#000000] rounded-2xl px-4 py-3 text-xs font-bold flex items-center gap-2">
          <CloudOff className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>Mode Offline aktif — Riwayat transaksi cloud memerlukan koneksi internet untuk memuat data terbaru.</span>
        </div>
      )}

      {fetchError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl px-4 py-3 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* 3 Bento KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E5E5] rounded-3xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block">Omset Bersih</span>
            <span className="text-xl font-extrabold text-[#000000] font-mono mt-1 block">
              Rp {summary.netRevenue.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#E6E2D3] flex items-center justify-center flex-shrink-0">
            <Banknote className="w-5 h-5 text-[#000000]" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E5] rounded-3xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block">Transaksi Selesai</span>
            <span className="text-xl font-extrabold text-[#000000] font-mono mt-1 block">
              {summary.doneCount} Nota
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-green-50 border border-green-200 flex items-center justify-center flex-shrink-0">
            <CheckCircle className="w-5 h-5 text-green-600" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E5] rounded-3xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block">Dibatalkan (Void)</span>
            <span className="text-xl font-extrabold text-[#000000] font-mono mt-1 block">
              {summary.voidCount} Nota
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 flex items-center justify-center flex-shrink-0">
            <XCircle className="w-5 h-5 text-red-600" />
          </div>
        </div>
      </div>

      {/* Unified Filter + Transaction Table Card */}
      <div className="bg-white border border-[#E5E5E5] rounded-3xl overflow-hidden">
        {/* Compact 1-Row Toolbar */}
        <div className="p-4 border-b border-[#EEEEEE] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari No. Nota (INV-...), pelanggan, kapster, atau layanan..."
              className="w-full min-h-[42px] bg-[#EEEEEE] border border-transparent focus:border-[#000000] focus:bg-white rounded-full pl-11 pr-4 text-xs font-semibold text-[#000000] placeholder-zinc-400 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            {/* Date Segmented Control */}
            <div className="bg-[#EEEEEE] p-1 rounded-full flex items-center gap-0.5">
              {([
                { id: 'today', label: 'Hari Ini' },
                { id: '7days', label: '7 Hari' },
                { id: 'all', label: 'Semua' },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDateFilter(pill.id)}
                  className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    dateFilter === pill.id
                      ? 'bg-[#000000] text-white'
                      : 'text-zinc-600 hover:text-[#000000]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Status Segmented Control */}
            <div className="bg-[#EEEEEE] p-1 rounded-full flex items-center gap-0.5">
              {([
                { id: 'all', label: 'Semua' },
                { id: 'Done', label: 'Selesai' },
                { id: 'Voided', label: 'Void' },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-[#E6E2D3] text-[#000000]'
                      : 'text-zinc-600 hover:text-[#000000]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Max Rows Selector (Custom Chevron, Centered Vertically) */}
            <div className="relative inline-flex items-center">
              <select
                aria-label="Jumlah baris per halaman"
                value={String(pageSize)}
                onChange={(e) => {
                  const v = e.target.value;
                  setPageSize(v === 'all' ? 'all' : (Number(v) as 10 | 25 | 50));
                }}
                className="appearance-none h-[42px] bg-[#EEEEEE] hover:bg-[#E6E2D3] text-[#000000] text-[11px] font-bold rounded-full pl-4 pr-8 leading-none cursor-pointer focus:outline-none border border-transparent focus:border-[#000000] transition-colors"
              >
                <option value="10">Max 10</option>
                <option value="25">Max 25</option>
                <option value="50">Max 50</option>
                <option value="all">Semua</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#000000] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Table Content */}
        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin text-[#000000] mx-auto" />
            <p className="text-xs font-bold text-zinc-500">Memuat riwayat transaksi...</p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Receipt className="w-8 h-8 text-zinc-400 mx-auto" />
            <p className="text-sm font-bold text-[#000000]">Tidak ada transaksi ditemukan</p>
            <p className="text-xs text-zinc-500">
              Coba ubah filter tanggal, status, atau kata kunci pencarian.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEEEEE] bg-[#EEEEEE]/50 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  <th className="py-3.5 px-4 sm:px-5 whitespace-nowrap">No. Nota &amp; Waktu</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Pelanggan &amp; Layanan</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Metode</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE] text-xs">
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
                        isVoided ? 'bg-red-50/30 hover:bg-red-50/50' : 'hover:bg-[#EEEEEE]/40'
                      }`}
                    >
                      {/* No. Nota & Waktu */}
                      <td className="py-3.5 px-4 sm:px-5 align-middle whitespace-nowrap">
                        <span className="text-[11px] font-extrabold font-mono bg-[#000000] text-[#E6E2D3] px-2.5 py-1 rounded-full inline-block">
                          {invCode}
                        </span>
                        <div className="text-[11px] text-zinc-500 font-mono flex items-center gap-1 mt-1.5">
                          <Clock className="w-3 h-3" />
                          <span>{timeFormatted} WIB</span>
                        </div>
                      </td>

                      {/* Pelanggan & Layanan */}
                      <td className="py-3.5 px-4 align-middle min-w-[220px]">
                        <p className="text-xs font-extrabold text-[#000000] truncate max-w-[260px]">{custName}</p>
                        {tx.items.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {tx.items.map((it) => {
                              const svcName = treatmentMap[it.service_id]?.nama_layanan || 'Layanan';
                              const kapsterName = it.therapist_id ? therapistMap[it.therapist_id]?.nama : null;
                              return (
                                <span
                                  key={it.id}
                                  className="text-[11px] font-medium bg-[#EEEEEE] text-[#000000] px-2 py-0.5 rounded-full inline-flex items-center gap-1"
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
                          <p className="text-[11px] font-semibold text-red-600 mt-1">
                            Void: {tx.void_reason}
                          </p>
                        )}
                      </td>

                      {/* Metode */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <span className="text-[11px] font-bold text-zinc-700 bg-[#EEEEEE] px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
                          {getPaymentIcon(tx.payment_method)}
                          <span>{tx.payment_method}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full inline-block ${
                            isVoided
                              ? 'bg-red-100 text-red-700'
                              : 'bg-green-100 text-green-700'
                          }`}
                        >
                          {isVoided ? 'Voided' : 'Selesai'}
                        </span>
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                        <span
                          className={`text-xs sm:text-sm font-extrabold font-mono ${
                            isVoided ? 'line-through text-zinc-400' : 'text-[#000000]'
                          }`}
                        >
                          Rp {tx.total_amount.toLocaleString('id-ID')}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="py-3.5 px-4 sm:px-5 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenReceipt(tx)}
                          className="min-h-[42px] px-4 bg-[#E6E2D3] hover:bg-[#000000] text-[#000000] hover:text-white font-bold text-[11px] uppercase tracking-wider rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Struk</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Footer: Pagination */}
          <div className="px-4 sm:px-5 py-3.5 border-t border-[#EEEEEE] bg-[#EEEEEE]/30 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-semibold text-zinc-500">
              Menampilkan{' '}
              <strong className="text-[#000000]">
                {startIdx + 1}–{Math.min(startIdx + displayedTransactions.length, totalItems)}
              </strong>{' '}
              dari <strong className="text-[#000000]">{totalItems}</strong> transaksi
            </span>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="min-h-[36px] px-3.5 rounded-full bg-white border border-[#E5E5E5] text-xs font-bold text-[#000000] hover:bg-[#E6E2D3] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  ‹ Prev
                </button>
                <span className="text-xs font-extrabold font-mono text-[#000000] px-2">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="min-h-[36px] px-3.5 rounded-full bg-white border border-[#E5E5E5] text-xs font-bold text-[#000000] hover:bg-[#E6E2D3] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  Next ›
                </button>
              </div>
            )}
          </div>
          </>
        )}
      </div>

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
          activeDiscount={selectedReceiptData.activeDiscount}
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
