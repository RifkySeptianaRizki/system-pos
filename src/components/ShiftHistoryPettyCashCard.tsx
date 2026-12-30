import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Wallet,
  Plus,
  RefreshCw,
  AlertCircle,
  CloudOff,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Receipt,
} from 'lucide-react';
import { CashExpense, CashExpenseCategory, CashShift } from '../types';
import { FidelityAnnotation } from '../design-system/fidelity';

interface ShiftHistoryPettyCashCardProps {
  isOnline: boolean;
  isAuthReady: boolean;
  currentUserId?: string;
}

type StatusFilter = 'all' | 'Open' | 'Closed';

const EXPENSE_CATEGORIES: CashExpenseCategory[] = [
  'Operasional',
  'Perlengkapan',
  'Transport',
  'Konsumsi',
  'Lainnya',
];

function formatDateTimeWIB(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const datePart = d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d
    .toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace('.', ':');
  return `${datePart} · ${timePart}`;
}

export default function ShiftHistoryPettyCashCard({
  isOnline,
  isAuthReady,
  currentUserId,
}: ShiftHistoryPettyCashCardProps) {
  const [shifts, setShifts] = useState<CashShift[]>([]);
  const [expenses, setExpenses] = useState<CashExpense[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [expenseTableMissing, setExpenseTableMissing] = useState(false);

  // Filters & Pagination
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [pageSize, setPageSize] = useState<5 | 10 | 25>(5);
  const [currentPage, setCurrentPage] = useState(1);

  // Add Expense Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<CashExpenseCategory>('Operasional');
  const [noteInput, setNoteInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Inspect Shift Expenses Modal
  const [inspectShift, setInspectShift] = useState<CashShift | null>(null);
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!isOnline || !isAuthReady) return;
    setIsLoading(true);
    setFetchError('');
    try {
      const { supabase } = await import('../lib/supabaseClient');

      const { data: shiftData, error: shiftErr } = await supabase
        .from('cash_shifts')
        .select('*')
        .order('start_time', { ascending: false })
        .limit(100);

      if (shiftErr) throw shiftErr;

      const parsedShifts: CashShift[] = (shiftData || []).map((s: any) => ({
        ...s,
        starting_cash: Number(s.starting_cash) || 0,
        expected_cash: Number(s.expected_cash) || 0,
        actual_cash: s.actual_cash === null || s.actual_cash === undefined ? undefined : Number(s.actual_cash),
      }));
      setShifts(parsedShifts);

      // Default shift selector to active open shift if available
      const openShift = parsedShifts.find((s) => s.status === 'Open');
      setSelectedShiftId((prev) =>
        prev && parsedShifts.some((s) => s.id === prev)
          ? prev
          : openShift?.id || parsedShifts[0]?.id || ''
      );

      // Fetch cash_expenses gracefully in case migration isn't run yet
      const { data: expData, error: expErr } = await supabase
        .from('cash_expenses')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (expErr) {
        const msg = String(expErr.message || '');
        if (expErr.code === '42P01' || expErr.code === 'PGRST205' || msg.includes('cash_expenses')) {
          setExpenseTableMissing(true);
          setExpenses([]);
        } else {
          throw expErr;
        }
      } else {
        setExpenseTableMissing(false);
        setExpenses(
          (expData || []).map((e: any) => ({
            ...e,
            amount: Number(e.amount) || 0,
          }))
        );
      }
    } catch (err: any) {
      console.error('Failed to fetch shift history & petty cash:', err);
      setFetchError(err?.message || 'Gagal memuat riwayat kas shift.');
    } finally {
      setIsLoading(false);
    }
  }, [isOnline, isAuthReady]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchData();
    };
    window.addEventListener('global-sync-complete', handleRefresh);
    window.addEventListener('fenina-shift-updated', handleRefresh);
    window.addEventListener('shift-updated', handleRefresh);
    return () => {
      window.removeEventListener('global-sync-complete', handleRefresh);
      window.removeEventListener('fenina-shift-updated', handleRefresh);
      window.removeEventListener('shift-updated', handleRefresh);
    };
  }, [fetchData]);

  // Group expenses by shift_id
  const expensesByShift = useMemo(() => {
    const map: Record<string, CashExpense[]> = {};
    expenses.forEach((exp) => {
      if (!map[exp.shift_id]) map[exp.shift_id] = [];
      map[exp.shift_id].push(exp);
    });
    return map;
  }, [expenses]);

  const expenseSumByShift = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach((exp) => {
      map[exp.shift_id] = (map[exp.shift_id] || 0) + (Number(exp.amount) || 0);
    });
    return map;
  }, [expenses]);

  // Recalculate and update expected_cash on cash_shifts after petty cash insert/delete
  const syncShiftExpectedCash = async (shiftId: string) => {
    const { supabase } = await import('../lib/supabaseClient');
    const targetShift = shifts.find((s) => s.id === shiftId);
    if (!targetShift) return;

    const [{ data: shiftTxs }, { data: shiftExps }] = await Promise.all([
      supabase
        .from('transactions')
        .select('total_amount, payment_method, status')
        .eq('shift_id', shiftId)
        .eq('status', 'Done'),
      supabase.from('cash_expenses').select('amount').eq('shift_id', shiftId),
    ]);

    const cashSales = Array.isArray(shiftTxs)
      ? shiftTxs
          .filter((t: any) => String(t.payment_method || '').toLowerCase() === 'cash')
          .reduce((sum: number, t: any) => sum + (Number(t.total_amount) || 0), 0)
      : 0;

    const totalExpenses = Array.isArray(shiftExps)
      ? shiftExps.reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0)
      : 0;

    const newExpected = Math.max(0, (Number(targetShift.starting_cash) || 0) + cashSales - totalExpenses);

    await supabase
      .from('cash_shifts')
      .update({ expected_cash: newExpected })
      .eq('id', shiftId);
  };

  const handleOpenAddModal = (presetShiftId?: string) => {
    const openShift = shifts.find((s) => s.status === 'Open');
    setSelectedShiftId(presetShiftId || openShift?.id || shifts[0]?.id || '');
    setAmountInput('');
    setCategory('Operasional');
    setNoteInput('');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput);
    if (!selectedShiftId) {
      setFormError('Pilih shift terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Nominal kas keluar harus lebih besar dari Rp 0.');
      return;
    }
    if (!noteInput.trim()) {
      setFormError('Catatan keperluan kas keluar wajib diisi.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    try {
      const { supabase } = await import('../lib/supabaseClient');
      const { error } = await supabase.from('cash_expenses').insert({
        shift_id: selectedShiftId,
        amount: Math.round(numericAmount),
        category,
        note: noteInput.trim(),
        recorded_by: currentUserId || null,
      });

      if (error) throw error;

      await syncShiftExpectedCash(selectedShiftId);
      setIsAddModalOpen(false);
      await fetchData();
      window.dispatchEvent(new CustomEvent('fenina-shift-updated'));
    } catch (err: any) {
      console.error('Failed to save petty cash:', err);
      setFormError(err?.message || 'Gagal menyimpan kas keluar.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteExpense = async (exp: CashExpense) => {
    if (!window.confirm(`Hapus catatan kas keluar Rp ${exp.amount.toLocaleString('id-ID')} (${exp.note || exp.category})?`)) {
      return;
    }
    setDeletingExpenseId(exp.id);
    try {
      const { supabase } = await import('../lib/supabaseClient');
      const { error } = await supabase.from('cash_expenses').delete().eq('id', exp.id);
      if (error) throw error;

      await syncShiftExpectedCash(exp.shift_id);
      await fetchData();
      window.dispatchEvent(new CustomEvent('fenina-shift-updated'));
    } catch (err: any) {
      console.error('Failed to delete petty cash:', err);
      setFetchError(err?.message || 'Gagal menghapus catatan kas keluar.');
    } finally {
      setDeletingExpenseId(null);
    }
  };

  // Counts & summary metrics
  const statusCounts = useMemo(() => {
    const open = shifts.filter((s) => s.status === 'Open').length;
    const closed = shifts.filter((s) => s.status === 'Closed').length;
    return { all: shifts.length, Open: open, Closed: closed };
  }, [shifts]);

  const filteredShifts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return shifts.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(s.operator_name || '').toLowerCase().includes(q) ||
        String(s.id || '').toLowerCase().includes(q)
      );
    });
  }, [shifts, statusFilter, searchTerm]);

  const summary = useMemo(() => {
    const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const closedWithActual = shifts.filter(
      (s) => s.status === 'Closed' && s.actual_cash !== undefined
    );
    const totalVariance = closedWithActual.reduce(
      (sum, s) => sum + ((s.actual_cash ?? 0) - s.expected_cash),
      0
    );
    const mismatchedCount = closedWithActual.filter(
      (s) => Math.round((s.actual_cash ?? 0) - s.expected_cash) !== 0
    ).length;
    return { totalExpenses, totalVariance, mismatchedCount };
  }, [shifts, expenses]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchTerm, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredShifts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const displayedShifts = filteredShifts.slice(startIdx, startIdx + pageSize);

  const inspectedExpenses = inspectShift ? expensesByShift[inspectShift.id] || [] : [];

  return (
    <section
      className="bg-white rounded-3xl border border-[#E5E5E5] overflow-hidden font-sans"
      id="shift-history-petty-cash-card"
    >
      {/* Header & Actions */}
      <div className="p-5 sm:p-6 border-b border-[#EEEEEE] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#F6F1EA] border border-[#E4DDD3] text-[#121212] flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </span>
              <h3 className="text-base font-extrabold text-[#121212] tracking-tight">
                Riwayat Kas Shift &amp; Petty Cash
              </h3>
            </div>
            <p className="text-xs text-[#6F6A63] mt-1">
              Pantau modal awal, kas keluar operasional, dan selisih kas (<span className="italic">variance</span>) setiap shift.
            </p>
            <FidelityAnnotation
              epic="E6"
              screen="W-03"
              lowfiLabel="cash_expenses + variance = actual_cash - expected_cash + summary_json"
              midfiNote="Setiap pengeluaran laci dicatat ke cash_expenses dan langsung mengurangi expected_cash untuk rekonsiliasi variance saat tutup shift."
              className="mt-2.5"
            />
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama kasir / operator shift..."
              className="w-full min-h-[42px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-full pl-10 pr-4 text-xs font-medium text-[#000000] focus:outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchData}
              disabled={isLoading || !isOnline}
              aria-label="Muat ulang riwayat shift"
              className="min-h-[44px] min-w-[44px] rounded-full border border-[#E5E5E5] bg-white hover:bg-[#EEEEEE] text-[#000000] flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              disabled={!isOnline || shifts.length === 0 || expenseTableMissing}
              className="min-h-[44px] px-5 rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#E6E2D3]" />
              <span>Catat Kas Keluar</span>
            </button>
          </div>
        </div>

        {/* Status Tabs + Summary Pills */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['all', 'Open', 'Closed'] as StatusFilter[]).map((status) => {
              const active = statusFilter === status;
              const label = status === 'all' ? 'Semua' : status === 'Open' ? 'Aktif (Open)' : 'Selesai (Closed)';
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#000000] text-white'
                      : 'bg-[#F3F3F3] text-zinc-600 hover:text-[#000000] hover:bg-[#E5E5E5]'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-[#E6E2D3]' : 'text-zinc-400'
                    }`}
                  >
                    {statusCounts[status]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-[#F7F7F7] border border-[#EEEEEE] text-zinc-600 font-semibold tabular-nums">
              Kas Keluar:{' '}
              <strong className="text-[#000000]">
                Rp {summary.totalExpenses.toLocaleString('id-ID')}
              </strong>
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#E6E2D3] text-[#000000] font-bold tabular-nums">
              Shift Selisih: {summary.mismatchedCount}
            </span>
            <span
              className={`px-3 py-1.5 rounded-full font-bold tabular-nums ${
                summary.totalVariance === 0
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : summary.totalVariance < 0
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              Total Variance: {summary.totalVariance > 0 ? '+' : ''}Rp{' '}
              {summary.totalVariance.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Notices */}
      {!isOnline && (
        <div className="mx-5 sm:mx-6 mt-4 p-3 rounded-2xl bg-[#F7F7F7] border border-[#E5E5E5] text-xs font-semibold text-zinc-600 flex items-center gap-2">
          <CloudOff className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>Mode offline — riwayat kas shift &amp; pencatatan petty cash memerlukan koneksi cloud.</span>
        </div>
      )}

      {expenseTableMissing && (
        <div className="mx-5 sm:mx-6 mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Tabel <code className="font-mono">cash_expenses</code> belum ada di Supabase. Jalankan migrasi{' '}
            <code className="font-mono">supabase/migrations/20261229000003_create_cash_expenses.sql</code> di SQL Editor untuk mengaktifkan pencatatan Petty Cash.
          </span>
        </div>
      )}

      {fetchError && (
        <div className="mx-5 sm:mx-6 mt-4 p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-[#EEEEEE] bg-white text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <th className="py-3.5 px-5 sm:px-6">Kasir &amp; Waktu Shift</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Modal Awal</th>
              <th className="py-3.5 px-4 text-right">Kas Keluar</th>
              <th className="py-3.5 px-4 text-right">Expected Cash</th>
              <th className="py-3.5 px-4 text-right">Actual Cash</th>
              <th className="py-3.5 px-5 sm:px-6 text-right">Selisih (Variance)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEEEEE] text-xs">
            {displayedShifts.length > 0 ? (
              displayedShifts.map((shift) => {
                const expSum = expenseSumByShift[shift.id] || 0;
                const expList = expensesByShift[shift.id] || [];
                const isClosed = shift.status === 'Closed' && shift.actual_cash !== undefined;
                const variance = isClosed ? (shift.actual_cash ?? 0) - shift.expected_cash : null;

                return (
                  <tr key={shift.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3.5 px-5 sm:px-6 align-middle">
                      <p className="font-bold text-[#000000]">
                        {shift.operator_name || 'Kasir Shift'}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                        Buka: {formatDateTimeWIB(shift.start_time)}
                        {shift.end_time ? ` · Tutup: ${formatDateTimeWIB(shift.end_time)}` : ''}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          shift.status === 'Open'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[#F3F3F3] text-zinc-700'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            shift.status === 'Open' ? 'bg-emerald-500' : 'bg-zinc-400'
                          }`}
                        />
                        {shift.status === 'Open' ? 'Aktif' : 'Selesai'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 align-middle text-right font-semibold text-zinc-700 tabular-nums whitespace-nowrap">
                      Rp {shift.starting_cash.toLocaleString('id-ID')}
                    </td>

                    <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspectShift(shift)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F7F7] hover:bg-[#E6E2D3] border border-[#E5E5E5] text-xs font-bold text-[#000000] transition-colors cursor-pointer tabular-nums"
                      >
                        <Receipt className="w-3 h-3 text-zinc-500" />
                        <span>Rp {expSum.toLocaleString('id-ID')}</span>
                        {expList.length > 0 && (
                          <span className="text-[10px] text-zinc-500">({expList.length})</span>
                        )}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 align-middle text-right font-bold text-[#000000] tabular-nums whitespace-nowrap">
                      Rp {shift.expected_cash.toLocaleString('id-ID')}
                    </td>

                    <td className="py-3.5 px-4 align-middle text-right font-bold text-[#000000] tabular-nums whitespace-nowrap">
                      {isClosed ? `Rp ${(shift.actual_cash ?? 0).toLocaleString('id-ID')}` : '—'}
                    </td>

                    <td className="py-3.5 px-5 sm:px-6 align-middle text-right whitespace-nowrap">
                      {variance === null ? (
                        <span className="text-[11px] font-medium text-zinc-400">Belum ditutup</span>
                      ) : Math.round(variance) === 0 ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tabular-nums">
                          Pas · Rp 0
                        </span>
                      ) : variance < 0 ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-[11px] font-bold tabular-nums">
                          Kurang · -Rp {Math.abs(variance).toLocaleString('id-ID')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold tabular-nums">
                          Lebih · +Rp {variance.toLocaleString('id-ID')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="py-12 text-center text-xs text-zinc-400 font-medium">
                  {isLoading
                    ? 'Memuat riwayat kas shift...'
                    : 'Belum ada data kas shift yang cocok dengan filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-5 sm:px-6 py-3.5 border-t border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
        <div className="flex items-center gap-2.5">
          <span>Baris per halaman</span>
          <select
            aria-label="Baris per halaman riwayat shift"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value) as 5 | 10 | 25)}
            className="h-8 px-2.5 rounded-lg border border-[#E5E5E5] bg-white text-xs font-bold text-[#000000] focus:outline-none cursor-pointer"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
          </select>
          <span className="tabular-nums text-[11px]">
            {filteredShifts.length === 0
              ? '0–0'
              : `${startIdx + 1}–${Math.min(startIdx + pageSize, filteredShifts.length)}`}{' '}
            dari {filteredShifts.length} shift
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
          <span className="px-2 text-xs font-medium tabular-nums text-zinc-600">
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

      {/* Modal: Catat Kas Keluar (Petty Cash) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsAddModalOpen(false)}
          />
          <form
            onSubmit={handleSaveExpense}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl border border-[#E5E5E5] shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#000000]" />
                <h3 className="text-base font-extrabold text-[#000000]">Catat Kas Keluar</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Tutup"
                className="min-w-[36px] min-h-[36px] rounded-full bg-[#F7F7F7] hover:bg-[#EEEEEE] text-[#000000] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                Shift Tujuan *
              </label>
              <select
                value={selectedShiftId}
                onChange={(e) => setSelectedShiftId(e.target.value)}
                className="w-full min-h-[46px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-2xl px-3.5 text-xs font-semibold text-[#000000] focus:outline-none cursor-pointer"
              >
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.operator_name || 'Kasir'} · {s.status === 'Open' ? 'Aktif' : 'Selesai'} ({formatDateTimeWIB(s.start_time)})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                Nominal Keluar (Rp) *
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                  Rp
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="25000"
                  className="w-full min-h-[48px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-2xl pl-10 pr-4 text-sm font-bold text-[#000000] tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                Kategori
              </label>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-[#000000] border-[#000000] text-white'
                        : 'bg-[#F7F7F7] border-[#E5E5E5] text-zinc-700 hover:bg-[#E6E2D3]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                Keperluan / Catatan *
              </label>
              <input
                type="text"
                required
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Mis. Beli air galon, silet blade, token listrik"
                className="w-full min-h-[46px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-2xl px-4 text-xs font-medium text-[#000000] focus:outline-none"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="flex-1 min-h-[48px] rounded-full border border-[#E5E5E5] bg-white hover:bg-[#EEEEEE] text-[#000000] text-xs font-bold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 min-h-[48px] rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Kas Keluar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Rincian Kas Keluar per Shift */}
      {inspectShift && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setInspectShift(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl border border-[#E5E5E5] shadow-2xl p-5 sm:p-6 space-y-4 max-h-[85dvh] flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-[#000000]">Rincian Kas Keluar</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {inspectShift.operator_name || 'Kasir Shift'} · {formatDateTimeWIB(inspectShift.start_time)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectShift(null)}
                aria-label="Tutup"
                className="min-w-[36px] min-h-[36px] rounded-full bg-[#F7F7F7] hover:bg-[#EEEEEE] text-[#000000] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {inspectedExpenses.length > 0 ? (
                inspectedExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-3 rounded-2xl bg-[#F7F7F7] border border-[#EEEEEE] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E6E2D3] text-[#000000]">
                          {exp.category}
                        </span>
                        <span className="text-[10px] text-zinc-400 tabular-nums">
                          {formatDateTimeWIB(exp.created_at)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#000000] mt-1 break-words">
                        {exp.note || 'Tanpa catatan'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold text-red-600 tabular-nums whitespace-nowrap">
                        -Rp {exp.amount.toLocaleString('id-ID')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp)}
                        disabled={deletingExpenseId === exp.id}
                        aria-label="Hapus kas keluar"
                        className="w-7 h-7 rounded-full bg-white border border-[#E5E5E5] text-zinc-400 hover:text-red-600 hover:border-red-200 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Belum ada catatan kas keluar pada shift ini.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                  Total Kas Keluar
                </span>
                <span className="text-base font-extrabold text-[#000000] tabular-nums">
                  Rp {(expenseSumByShift[inspectShift.id] || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const sid = inspectShift.id;
                  setInspectShift(null);
                  handleOpenAddModal(sid);
                }}
                disabled={!isOnline || expenseTableMissing}
                className="min-h-[44px] px-4 rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Plus className="w-4 h-4 text-[#E6E2D3]" />
                <span>Tambah</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
