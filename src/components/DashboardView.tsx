import { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown,
  Wallet, 
  Receipt, 
  MoreHorizontal, 
  Info, 
  Activity,
  Award,
  CalendarDays,
  Users,
  ShieldAlert,
  ShieldCheck,
  Shield,
  Clock,
  Lock,
  Unlock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
  UserCheck,
  CheckCircle2,
  Building2
} from 'lucide-react';
import { safeAddToQueue, clearActiveShift } from '../utils/storageEngine';
import { Therapist } from '../types';
import { DEFAULT_TENANT_BRANCHES, TenantBranch } from '../utils/tenantConfig';
import { FidelityAnnotation } from '../design-system/fidelity';
import KapsterCommissionCard from './KapsterCommissionCard';
import ShiftHistoryPettyCashCard from './ShiftHistoryPettyCashCard';

interface DashboardViewProps {
  userRole: 'Owner/Manager' | 'Kasir/Front Desk' | 'Terapis';
  syncStatus?: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  queueCount?: number;
  totalSalesToday?: number;
  successTransactionsCount?: number;
  yesterdaySales?: number;
  yesterdayTransactionsCount?: number;
  guestRatio?: number;
  topServices?: Array<{
    name: string;
    percentage: number;
    count: number;
    color: string;
    textClass: string;
  }>;
  activityData?: Array<{
    label: string;
    value: number;
    raw: string;
    peak?: boolean;
  }>;
  averageTicketSize?: number;
  paymentMethodSplits?: { Cash: number; QRIS: number; BankTransfer: number };
  membershipTierCounts?: { Platinum: number; Gold: number; Silver: number };
  shiftSummary?: {
    id?: string;
    operatorName: string;
    shiftStatus: 'Open' | 'Closed';
    startingCash: number;
    expectedCash: number;
    shiftDuration: string;
  };
  bookingStats?: {
    total: number;
    done: number;
    inProgress: number;
    scheduled: number;
  };
  systemDiagnostics?: any | null;
  safeModeViewModel?: {
    isSafeModeActive: boolean;
    degradedBannerMessage: string;
  };
  isOnline?: boolean;
  isAuthReady?: boolean;
  currentUserId?: string;
  therapists?: Therapist[];
  hybridRevenue?: {
    finalRevenueSeries: Array<{ date: string; total: number }>;
    serverRevenueSeries: Array<{ date: string; total: number }>;
    offlineDeltaSeries: Array<{ date: string; total: number }>;
    conflictResolutionLog: Array<{ type: string; message: string; timestamp: string }>;
  };
  selectedTenantId?: string;
  onTenantChange?: (tenantId: string) => void;
  branches?: TenantBranch[];
  activeBranch?: TenantBranch;
}

function getISOWeekString(dateStr: string): string {
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  
  const target = new Date(year, month, day);
  const dayNum = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNum + 3);
  const firstThursday = target.getTime();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
  }
  const weekNum = 1 + Math.ceil((firstThursday - target.getTime()) / 604800000);
  const weekYear = new Date(firstThursday).getFullYear();
  return `${weekYear}-W${weekNum.toString().padStart(2, '0')}`;
}

export default function DashboardView({ 
  userRole,
  syncStatus = 'HEALTHY',
  queueCount = 0,
  totalSalesToday = 0,
  successTransactionsCount = 0,
  yesterdaySales = 0,
  yesterdayTransactionsCount = 0,
  guestRatio = 0,
  topServices = [],
  activityData = [],
  averageTicketSize = 0,
  paymentMethodSplits = { Cash: 0, QRIS: 0, BankTransfer: 0 },
  membershipTierCounts = { Platinum: 0, Gold: 0, Silver: 0 },
  shiftSummary = {
    id: undefined,
    operatorName: '',
    shiftStatus: 'Closed',
    startingCash: 0,
    expectedCash: 0,
    shiftDuration: '00:00'
  },
  bookingStats = {
    total: 0,
    done: 0,
    inProgress: 0,
    scheduled: 0
  },
  systemDiagnostics = null,
  safeModeViewModel = {
    isSafeModeActive: false,
    degradedBannerMessage: ''
  },
  isOnline = true,
  isAuthReady = true,
  currentUserId,
  therapists = [],
  hybridRevenue = {
    finalRevenueSeries: [],
    serverRevenueSeries: [],
    offlineDeltaSeries: [],
    conflictResolutionLog: []
  },
  selectedTenantId = 'all',
  onTenantChange,
  branches = DEFAULT_TENANT_BRANCHES,
  activeBranch = DEFAULT_TENANT_BRANCHES[0],
}: DashboardViewProps) {
  const {
    finalRevenueSeries = [],
    serverRevenueSeries = [],
    offlineDeltaSeries = [],
    conflictResolutionLog = []
  } = hybridRevenue;

  // Dynamic Growth Calculations
  const revenueGrowthPercentage = useMemo(() => {
    if (yesterdaySales === 0) {
      return totalSalesToday > 0 ? 100.0 : 0.0;
    }
    return ((totalSalesToday - yesterdaySales) / yesterdaySales) * 100;
  }, [totalSalesToday, yesterdaySales]);

  const transactionGrowthDiff = useMemo(() => {
    return successTransactionsCount - yesterdayTransactionsCount;
  }, [successTransactionsCount, yesterdayTransactionsCount]);


  const [hoveredSlice, setHoveredSlice] = useState<number | null>(null);
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);
  const [actualCashInput, setActualCashInput] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [isSystemDiagnosticsOpen, setIsSystemDiagnosticsOpen] = useState(false);
  const [timeScale, setTimeScale] = useState<'keseluruhan' | 'harian' | 'mingguan' | 'bulanan' | 'tahunan'>('keseluruhan');

  // 1. Generate scale dataset dynamically based on selected timeScale using actual transaction data
  const activeScaleData = useMemo(() => {
    if (timeScale === 'harian') {
      // Daily: Use hourly activityData representing time of day
      return activityData.map(item => ({
        label: item.label,
        value: item.value,
        raw: item.value >= 1000000 
          ? `Rp ${(item.value / 1000000).toFixed(1).replace('.0', '')} jt`
          : item.value >= 1000 
            ? `Rp ${(item.value / 1000).toFixed(0)}K` 
            : `Rp ${item.value}`
      }));
    }

    if (timeScale === 'mingguan') {
      // Weekly: Group the current week's dates (Monday to Sunday) in Asia/Jakarta timezone
      const weekDates = (() => {
        const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
        const parts = formatter.formatToParts(new Date());
        const m = parts.find(p => p.type === 'month')!.value;
        const d = parts.find(p => p.type === 'day')!.value;
        const y = parts.find(p => p.type === 'year')!.value;
        
        const today = new Date(`${y}-${m}-${d}T00:00:00`);
        const day = today.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(today);
        monday.setDate(diff);
        
        const dates: string[] = [];
        for (let i = 0; i < 7; i++) {
          const current = new Date(monday);
          current.setDate(monday.getDate() + i);
          const yr = current.getFullYear();
          const mo = (current.getMonth() + 1).toString().padStart(2, '0');
          const da = current.getDate().toString().padStart(2, '0');
          dates.push(`${yr}-${mo}-${da}`);
        }
        return dates;
      })();

      const revenueMap: Record<string, number> = {};
      finalRevenueSeries.forEach(item => {
        revenueMap[item.date] = item.total;
      });

      const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
      return weekDates.map((dateStr, idx) => {
        const total = revenueMap[dateStr] || 0;
        return {
          label: DAY_LABELS[idx],
          value: total,
          raw: total >= 1000000 
            ? `Rp ${(total / 1000000).toFixed(1).replace('.0', '')} jt`
            : total >= 1000 
              ? `Rp ${(total / 1000).toFixed(0)}K` 
              : `Rp ${total}`
        };
      });
    }

    if (timeScale === 'bulanan') {
      // Monthly: YYYY-MM
      const monthMap: Record<string, number> = {};
      finalRevenueSeries.forEach(item => {
        const monthStr = item.date.slice(0, 7); // YYYY-MM
        monthMap[monthStr] = (monthMap[monthStr] || 0) + item.total;
      });

      const sortedMonths = Object.entries(monthMap).sort((a, b) => a[0].localeCompare(b[0]));
      const last6Months = sortedMonths.slice(-6);

      const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
      return last6Months.map(([month, total]) => {
        const [yr, mo] = month.split('-');
        const monthLabel = `${MONTH_LABELS[parseInt(mo, 10) - 1]} '${yr.slice(2)}`;
        return {
          label: monthLabel,
          value: total,
          raw: total >= 1000000 
            ? `Rp ${(total / 1000000).toFixed(1).replace('.0', '')} jt`
            : total >= 1000 
              ? `Rp ${(total / 1000).toFixed(0)}K` 
              : `Rp ${total}`
        };
      });
    }

    if (timeScale === 'tahunan') {
      // Yearly: YYYY
      const yearMap: Record<string, number> = {};
      finalRevenueSeries.forEach(item => {
        const yearStr = item.date.slice(0, 4); // YYYY
        yearMap[yearStr] = (yearMap[yearStr] || 0) + item.total;
      });

      const sortedYears = Object.entries(yearMap).sort((a, b) => a[0].localeCompare(b[0]));

      return sortedYears.map(([yr, total]) => ({
        label: yr,
        value: total,
        raw: total >= 1000000 
          ? `Rp ${(total / 1000000).toFixed(1).replace('.0', '')} jt`
          : total >= 1000 
            ? `Rp ${(total / 1000).toFixed(0)}K` 
            : `Rp ${total}`
      }));
    }

    // timeScale === 'keseluruhan' (default)
    const yearMap: Record<string, number> = {};
    finalRevenueSeries.forEach(item => {
      const yearStr = item.date.slice(0, 4);
      yearMap[yearStr] = (yearMap[yearStr] || 0) + item.total;
    });

    const currentYear = new Date().getFullYear();
    const years = [
      (currentYear - 3).toString(),
      (currentYear - 2).toString(),
      (currentYear - 1).toString(),
      currentYear.toString()
    ];

    return years.map(yr => {
      const total = yearMap[yr] || 0;
      return {
        label: yr,
        value: total,
        raw: total >= 1000000 
          ? `Rp ${(total / 1000000).toFixed(1).replace('.0', '')} jt`
          : total >= 1000 
            ? `Rp ${(total / 1000).toFixed(0)}K` 
            : `Rp ${total}`
      };
    });
  }, [timeScale, finalRevenueSeries, activityData]);

  // 2. Check if there is data
  const hasRevenueData = useMemo(() => {
    return Array.isArray(activeScaleData) && activeScaleData.some(d => d.value > 0);
  }, [activeScaleData]);

  // 3. Calculate coordinates for combo bar + smooth curve chart
  const lineChartPoints = useMemo(() => {
    if (!hasRevenueData || !activeScaleData || activeScaleData.length === 0) {
      return { path: '', area: '', points: [], peakIndex: -1, baselineY: 146 };
    }

    const maxVal = Math.max(...activeScaleData.map(d => d.value), 1);
    const svgWidth = 520;
    const svgHeight = 172;
    const paddingLeft = 52;
    const paddingRight = 28;
    const paddingTop = 48;
    const paddingBottom = 26;

    const chartWidth = svgWidth - paddingLeft - paddingRight;
    const chartHeight = svgHeight - paddingTop - paddingBottom;
    const baselineY = paddingTop + chartHeight;
    const len = activeScaleData.length;

    let peakIndex = 0;
    let peakVal = -1;

    const points = activeScaleData.map((bar, i) => {
      const x = len > 1 ? paddingLeft + (i / (len - 1)) * chartWidth : paddingLeft + chartWidth / 2;
      const y = baselineY - (bar.value / maxVal) * chartHeight;
      if (bar.value > peakVal) {
        peakVal = bar.value;
        peakIndex = i;
      }
      return { x, y, raw: bar.raw, label: bar.label, value: bar.value };
    });

    // Smooth cubic bezier curve
    let pathD = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      pathD += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }

    const areaD = `${pathD} L ${points[len - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

    return { path: pathD, area: areaD, points, peakIndex, baselineY };
  }, [activeScaleData, hasRevenueData]);

  // 4. Trend Direction calculation
  const revenueTrend = useMemo(() => {
    if (!hasRevenueData || !activeScaleData || activeScaleData.length < 2) return 'Stable';
    const values = activeScaleData.map(d => d.value);
    const half = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, half);
    const secondHalf = values.slice(half);
    
    const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    if (avgSecond > avgFirst * 1.05) return 'Up';
    if (avgSecond < avgFirst * 0.95) return 'Down';
    return 'Stable';
  }, [activeScaleData, hasRevenueData]);

  const maxRevenueValue = useMemo(() => {
    if (!activeScaleData || activeScaleData.length === 0) return 0;
    return Math.max(...activeScaleData.map(d => d.value), 0);
  }, [activeScaleData]);

  const formatYLabel = (val: number) => {
    if (val >= 1000000) return `Rp ${(val / 1000000).toFixed(1).replace('.0', '')} jt`;
    if (val >= 1000) return `Rp ${(val / 1000).toFixed(0)}K`;
    return `Rp ${val}`;
  };

  const trendBadge = useMemo(() => {
    if (revenueTrend === 'Up') {
      return (
        <span className="bg-green-50 border border-green-200 text-green-700 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-0.5 tabular-nums uppercase tracking-wide">
          ▲ Tren: Meningkat
        </span>
      );
    }
    if (revenueTrend === 'Down') {
      return (
        <span className="bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-0.5 tabular-nums uppercase tracking-wide">
          ▼ Tren: Menurun
        </span>
      );
    }
    return (
      <span className="bg-zinc-50 border border-zinc-200 text-zinc-600 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-0.5 tabular-nums uppercase tracking-wide">
        ■ Tren: Stabil
      </span>
    );
  }, [revenueTrend]);

  // Payment Method Split & Semi-Circle Gauge Data
  const paymentBreakdown = useMemo(() => {
    const cash = Number(paymentMethodSplits?.Cash) || 0;
    const qris = Number(paymentMethodSplits?.QRIS) || 0;
    const transfer = Number(paymentMethodSplits?.BankTransfer) || 0;
    const total = cash + qris + transfer;

    const rows = [
      { key: 'Cash', label: 'Tunai (Cash)', amount: cash, pct: total > 0 ? Math.round((cash / total) * 100) : 0, color: '#000000' },
      { key: 'QRIS', label: 'QRIS', amount: qris, pct: total > 0 ? Math.round((qris / total) * 100) : 0, color: '#B5AC94' },
      { key: 'Transfer', label: 'Transfer Bank', amount: transfer, pct: total > 0 ? Math.round((transfer / total) * 100) : 0, color: '#D4D4D8' },
    ];

    const dominant = rows.reduce((best, cur) => (cur.amount > best.amount ? cur : best), rows[0]);
    return { rows, total, dominant };
  }, [paymentMethodSplits]);

  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat Pagi,';
    if (hour < 15) return 'Selamat Siang,';
    if (hour < 18) return 'Selamat Sore,';
    return 'Selamat Malam,';
  }, []);

  // Variance calculation for shift closure
  const calculatedVariance = useMemo(() => {
    const actual = parseFloat(actualCashInput) || 0;
    const expected = shiftSummary?.expectedCash || 0;
    return actual - expected;
  }, [actualCashInput, shiftSummary]);

  const handleConfirmCloseShift = async () => {
    if (!shiftSummary?.id) return;
    const actualCash = parseFloat(actualCashInput);
    if (isNaN(actualCash)) return;

    const payload = {
      id: shiftSummary.id,
      end_time: new Date().toISOString(),
      actual_cash: actualCash,
      expected_cash: shiftSummary.expectedCash,
      status: 'Closed'
    };

    try {
      // 1. Queue CLOSE_CASH_SHIFT mutation offline-safe
      await safeAddToQueue({ type: 'CLOSE_CASH_SHIFT', payload });
      
      // 2. Clear local active shift cache
      await clearActiveShift();

      // 3. Close modal and clean up inputs
      setIsCloseShiftModalOpen(false);
      setActualCashInput('');
      setConfirmChecked(false);

      // 4. Dispatch shift update signals for hooks revalidation
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shift-updated'));
        window.dispatchEvent(new CustomEvent('pos-queue-updated'));
      }
    } catch (err) {
      console.error('Failed to close shift from dashboard:', err);
      alert('Gagal menutup shift. Silakan coba lagi.');
    }
  };

  // Sync status configuration mapping
  const syncStatusConfig = {
    HEALTHY: {
      bg: 'bg-green-50 border-green-200 border-l-green-500 text-green-950',
      icon: <ShieldCheck className="w-5 h-5 text-green-600" />,
      title: 'Sistem Sinkronisasi Sehat',
      desc: 'Semua transaksi offline berhasil terunggah. Cloud database terintegrasi sempurna.'
    },
    WARNING: {
      bg: 'bg-amber-50 border-amber-200 border-l-amber-500 text-amber-950',
      icon: <Shield className="w-5 h-5 text-amber-600 animate-pulse" />,
      title: 'Menunggu Sinkronisasi',
      desc: `Sistem sedang offline atau terdapat ${queueCount} transaksi antrean lokal menunggu konektivitas pulih.`
    },
    CRITICAL: {
      bg: 'bg-red-50 border-red-200 border-l-red-500 text-red-950',
      icon: <ShieldAlert className="w-5 h-5 text-red-600 animate-bounce" />,
      title: 'Butuh Tindakan SRE',
      desc: 'Terdapat transaksi gagal (Quarantined / DLQ) yang membutuhkan perhatian Administrator sistem.'
    }
  }[syncStatus] || {
    bg: 'bg-zinc-50 border-zinc-200 border-l-zinc-500 text-zinc-950',
    icon: <Info className="w-5 h-5 text-zinc-600 font-semibold font-semibold" />,
    title: 'Status Sinkronisasi',
    desc: 'Memuat status sinkronisasi sistem...'
  };

  return (
    <div className="space-y-5 font-sans" id="dashboard-view">

      {/* Page Header: Greeting + Dynamic Branch Title + Sync Health & Date Pills */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-xs font-medium text-[#6F6A63]">{greetingText}</p>
          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#121212] tracking-tight leading-tight mt-0.5">
            {userRole === 'Owner/Manager' && selectedTenantId === 'all'
              ? 'Cakepin Barbershop'
              : activeBranch.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sync Health Pill */}
          <button
            type="button"
            onClick={() => {
              if (queueCount > 0 && isOnline && typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('pos-queue-updated'));
              }
            }}
            title={queueCount > 0 ? 'Klik untuk sinkronisasi antrean lokal sekarang' : 'Semua transaksi tersinkronisasi'}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 min-h-[40px] text-xs font-bold border transition-colors ${
              syncStatus === 'HEALTHY'
                ? 'bg-[#6E8874]/12 border-[#6E8874]/35 text-[#2F6F4E]'
                : syncStatus === 'WARNING'
                  ? 'bg-amber-50 border-amber-300 text-amber-800 cursor-pointer hover:bg-amber-100'
                  : 'bg-red-50 border-red-200 text-red-700 cursor-pointer'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                syncStatus === 'HEALTHY'
                  ? 'bg-[#6E8874]'
                  : syncStatus === 'WARNING'
                    ? 'bg-amber-500'
                    : 'bg-red-600'
              }`}
            />
            <span className="tabular-nums">
              {syncStatus === 'HEALTHY'
                ? `Sync Sehat · ${queueCount} Antrean`
                : syncStatus === 'WARNING'
                  ? `${queueCount} Antrean · Sync`
                  : `Perlu Tindakan (${queueCount})`}
            </span>
          </button>

          {/* Date Pill */}
          <div className="inline-flex items-center gap-2 bg-white border border-[#E4DDD3] rounded-full px-4 min-h-[40px] text-xs font-semibold text-[#121212]">
            <CalendarDays aria-hidden="true" className="w-3.5 h-3.5 text-[#6F6A63]" />
            <span>
              {new Date().toLocaleDateString('id-ID', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Multi-Cabang Owner & License Status Strip (PRD: 1 Owner -> Multi-Cabang, Lisensi Kasir Rp1.500.000 & Paket Owner Rp600.000/thn) */}
      {userRole === 'Owner/Manager' && (
        <section className="bg-white rounded-3xl p-4 sm:p-5 border border-[#E4DDD3] space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Building2 aria-hidden="true" className="w-4 h-4 text-[#6E8874]" />
              <h2 className="text-sm font-bold text-[#121212]">
                Kontrol Cabang &amp; Status Lisensi
              </h2>
              <FidelityAnnotation
                epic="E1/E7"
                screen="W-02"
                lowfiLabel="Filter ALL / tenant_id · Lisensi & Paket Owner · sync_queue"
                midfiNote="Hanya cabang dengan paket_owner aktif yang tersinkron ke Web Owner; SUBSCRIPTION_EXPIRED menahan sync dengan retensi cloud 90 hari."
              />
            </div>

            {onTenantChange && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onTenantChange('all')}
                  className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    selectedTenantId === 'all'
                      ? 'bg-[#121212] text-[#F6F1EA] border-[#121212]'
                      : 'bg-[#F6F1EA] text-[#121212] border-[#E4DDD3] hover:border-[#121212]'
                  }`}
                >
                  Semua Cabang ({branches.length})
                </button>
                {branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onTenantChange(b.id)}
                    className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      selectedTenantId === b.id
                        ? 'bg-[#121212] text-[#F6F1EA] border-[#121212]'
                        : 'bg-[#F6F1EA] text-[#121212] border-[#E4DDD3] hover:border-[#121212]'
                    }`}
                  >
                    {b.shortName}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(selectedTenantId === 'all' ? branches : [activeBranch]).map((branch) => (
              <div
                key={branch.id}
                className="bg-[#F6F1EA]/80 border border-[#E4DDD3] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-[#121212] truncate">{branch.name}</span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white border border-[#E4DDD3] text-[#4A4640]">
                      {branch.deviceId}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6F6A63] mt-1 truncate">{branch.address}</p>
                </div>

                <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#6E8874]/15 text-[#2F6F4E] tabular-nums">
                    Lisensi Kasir {branch.cashierLicense.priceLabel} · {branch.cashierLicense.status}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#F2C9B8]/65 text-[#121212] tabular-nums">
                    Paket Owner {branch.ownerPackage.priceLabel} · s.d. {branch.ownerPackage.expiresAt}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Safe Mode Banner ── */}
      {safeModeViewModel.isSafeModeActive && (
        <div className="bg-red-600 text-white font-semibold text-xs px-5 py-3.5 rounded-2xl flex items-center gap-3 select-none">
          <ShieldAlert className="w-5 h-5 text-white flex-shrink-0" />
          <div className="flex-1">
            <span className="uppercase tracking-widest block font-bold text-[10px]">SAFE MODE ACTIVE</span>
            <p className="font-normal text-xs mt-0.5">{safeModeViewModel.degradedBannerMessage}</p>
          </div>
        </div>
      )}

      {/* 1. KPI ROW (High-Contrast Cakepin Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

        {/* KPI 1: Pendapatan Hari Ini */}
        <div className="bg-white rounded-3xl p-5 border border-[#E4DDD3] flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-1 h-3.5 rounded-full bg-[#6E8874]" />
                <span className="text-xs font-semibold text-[#6F6A63]">Pendapatan Hari Ini</span>
              </div>
              <div className="text-2xl font-extrabold text-[#121212] tracking-tight tabular-nums mt-2 leading-none">
                Rp {totalSalesToday.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#F6F1EA] border border-[#E4DDD3] flex items-center justify-center shrink-0">
              <TrendingUp aria-hidden="true" className="w-4.5 h-4.5 text-[#121212]" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#6F6A63]">vs kemarin</span>
            {revenueGrowthPercentage > 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#6E8874]/15 text-[#2F6F4E] px-2.5 py-0.5 rounded-full tabular-nums">
                +{revenueGrowthPercentage.toFixed(1)}%
              </span>
            ) : revenueGrowthPercentage < 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-red-50 text-red-700 px-2.5 py-0.5 rounded-full tabular-nums">
                {revenueGrowthPercentage.toFixed(1)}%
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#F6F1EA] text-[#6F6A63] px-2.5 py-0.5 rounded-full tabular-nums">
                0%
              </span>
            )}
          </div>
        </div>

        {/* KPI 2: Total Transaksi (Highlighted Charcoal Card #121212) */}
        <div className="bg-[#121212] text-[#F6F1EA] rounded-3xl p-5 border border-[#121212] flex flex-col justify-between gap-4 relative overflow-hidden">
          <div className="flex items-start justify-between gap-3 relative z-10">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-1 h-3.5 rounded-full bg-[#F2C9B8]" />
                <span className="text-xs font-semibold text-[#C7BEB2]">Total Transaksi</span>
              </div>
              <div className="text-2xl font-extrabold text-white tracking-tight tabular-nums mt-2 leading-none">
                {successTransactionsCount}
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
              <Receipt aria-hidden="true" className="w-4.5 h-4.5 text-[#F2C9B8]" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 relative z-10">
            <span className="text-[11px] font-medium text-[#A8A29E]">nota lunas hari ini</span>
            {transactionGrowthDiff > 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#F2C9B8] text-[#121212] px-2.5 py-0.5 rounded-full tabular-nums">
                +{transactionGrowthDiff}
              </span>
            ) : transactionGrowthDiff < 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-red-500/20 text-red-300 px-2.5 py-0.5 rounded-full tabular-nums">
                {transactionGrowthDiff}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-white/10 text-[#C7BEB2] px-2.5 py-0.5 rounded-full tabular-nums">
                +0
              </span>
            )}
          </div>
        </div>

        {/* KPI 3: Rata-rata Nota */}
        <div className="bg-white rounded-3xl p-5 border border-[#E4DDD3] flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-1 h-3.5 rounded-full bg-[#121212]" />
                <span className="text-xs font-semibold text-[#6F6A63]">Rata-rata Nota</span>
              </div>
              <div className="text-2xl font-extrabold text-[#121212] tracking-tight tabular-nums mt-2 leading-none">
                Rp {averageTicketSize.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#F6F1EA] border border-[#E4DDD3] flex items-center justify-center shrink-0">
              <Wallet aria-hidden="true" className="w-4.5 h-4.5 text-[#121212]" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#6F6A63]">Per sesi checkout</span>
            <span className="inline-flex items-center text-[11px] font-bold bg-[#F6F1EA] text-[#121212] px-2.5 py-0.5 rounded-full tabular-nums">
              {Math.round(guestRatio)}% Walk-in
            </span>
          </div>
        </div>

        {/* KPI 4: Shift Aktif */}
        <div className="bg-white rounded-3xl p-5 border border-[#E4DDD3] flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-1 h-3.5 rounded-full bg-[#F2C9B8]" />
                <span className="text-xs font-semibold text-[#6F6A63]">Shift Aktif</span>
              </div>
              <div className="text-xl font-extrabold text-[#121212] tracking-tight truncate mt-2 leading-tight">
                {shiftSummary.shiftStatus === 'Open' ? shiftSummary.operatorName : 'Shift Tutup'}
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#F6F1EA] border border-[#E4DDD3] flex items-center justify-center shrink-0">
              <Clock aria-hidden="true" className="w-4.5 h-4.5 text-[#121212]" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#6F6A63] tabular-nums">
              {shiftSummary.shiftStatus === 'Open' ? `Durasi ${shiftSummary.shiftDuration}` : 'Belum dibuka'}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                shiftSummary.shiftStatus === 'Open'
                  ? 'bg-[#6E8874]/15 text-[#2F6F4E]'
                  : 'bg-[#F6F1EA] text-[#6F6A63]'
              }`}
            >
              {shiftSummary.shiftStatus === 'Open' ? 'Aktif' : 'Tutup'}
            </span>
          </div>
        </div>

      </div>

      {/* ────────────────── 2. MIDDLE ANALYTICS ROW (Gauge + Combo Activity Chart) ────────────────── */}
      {userRole === 'Owner/Manager' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

          {/* LEFT (5 cols): Semi-Circle Payment Gauge Card */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-[#E5E5E5] flex flex-col justify-between min-h-[320px]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#000000] tracking-tight">Metode Pembayaran</h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">Komposisi transaksi hari ini</p>
              </div>
              <span className="text-[11px] font-bold bg-[#EEEEEE] text-[#000000] px-3 py-1 rounded-full tabular-nums">
                {successTransactionsCount} Nota
              </span>
            </div>

            <div className="flex flex-col items-center gap-5 my-auto py-1 w-full">
              {/* Semi-Circular Arc Gauge */}
              <div className="relative w-44 h-24 flex items-end justify-center shrink-0">
                <svg viewBox="0 0 200 115" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="cakepinGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#121212" />
                      <stop offset="100%" stopColor="#6E8874" />
                    </linearGradient>
                  </defs>
                  {/* Background semi-circle track */}
                  <path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="#F6F1EA"
                    strokeWidth="18"
                    strokeLinecap="round"
                  />
                  {/* Active semi-circle arc */}
                  <path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="url(#cakepinGaugeGrad)"
                    strokeWidth="18"
                    strokeLinecap="round"
                    strokeDasharray={`${((paymentBreakdown.dominant.pct || 0) / 100) * 251.33} 251.33`}
                    className="transition-all duration-500"
                  />
                </svg>

                <div className="absolute bottom-0.5 inset-x-0 text-center pointer-events-none">
                  <div className="text-3xl font-extrabold text-[#000000] tracking-tight tabular-nums leading-none">
                    {paymentBreakdown.dominant.pct}%
                  </div>
                  <div className="text-[11px] font-semibold text-zinc-500 mt-1">
                    {paymentBreakdown.total > 0 ? paymentBreakdown.dominant.label : 'Belum ada data'}
                  </div>
                </div>
              </div>

              {/* Breakdown Legend */}
              <div className="w-full space-y-2.5">
                {paymentBreakdown.rows.map((row) => (
                  <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_88px_40px] items-center gap-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-semibold text-zinc-700 truncate">{row.label}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#EEEEEE] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                    <span className="font-bold tabular-nums text-[#000000] text-right">
                      {row.pct}%
                    </span>
                  </div>
                ))}

                {/* Membership mini strip */}
                <div className="pt-2.5 mt-1 border-t border-[#EEEEEE] flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span className="font-medium">Member Terdaftar</span>
                  <span className="font-bold text-[#000000] tabular-nums whitespace-nowrap">
                    {membershipTierCounts.Platinum + membershipTierCounts.Gold + membershipTierCounts.Silver} Pelanggan
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT (7 cols): Research Activity-Style Combo Bar + Smooth Curve Chart */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-[#E5E5E5] flex flex-col justify-between min-h-[320px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#000000] tracking-tight">Aktivitas Pendapatan</h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {timeScale === 'keseluruhan'
                    ? 'Tren pendapatan keseluruhan'
                    : timeScale === 'harian'
                      ? 'Tren pendapatan per jam hari ini'
                      : timeScale === 'mingguan'
                        ? 'Tren pendapatan harian minggu ini'
                        : timeScale === 'bulanan'
                          ? 'Tren pendapatan bulanan'
                          : 'Tren pendapatan tahunan'}
                </p>
              </div>

              <div className="inline-flex bg-[#EEEEEE] p-1 rounded-full border border-[#E5E5E5] self-start sm:self-auto">
                {(['keseluruhan', 'harian', 'mingguan', 'bulanan', 'tahunan'] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => setTimeScale(scale)}
                    className={`text-[11px] font-bold px-3 min-h-[34px] rounded-full transition-all cursor-pointer ${
                      timeScale === scale
                        ? 'bg-[#000000] text-white'
                        : 'text-zinc-500 hover:text-[#000000]'
                    }`}
                  >
                    {scale === 'keseluruhan'
                      ? 'Semua'
                      : scale === 'harian'
                        ? 'Hari'
                        : scale === 'mingguan'
                          ? 'Minggu'
                          : scale === 'bulanan'
                            ? 'Bulan'
                            : 'Tahun'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 w-full min-h-[205px] flex flex-col justify-center relative">
              {hasRevenueData ? (
                <svg viewBox="0 0 520 172" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="feninaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E6E2D3" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#E6E2D3" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Dashed Gridlines */}
                  {[0, 0.5, 1].map((ratio, idx) => {
                    const y = 48 + ratio * 98;
                    return (
                      <g key={idx}>
                        <line
                          x1="52"
                          y1={y}
                          x2="492"
                          y2={y}
                          stroke="#EEEEEE"
                          strokeWidth="1"
                          strokeDasharray="4,4"
                        />
                        <text
                          x="45"
                          y={y + 3}
                          textAnchor="end"
                          fill="#9CA3AF"
                          className="text-[9px] tabular-nums font-semibold"
                        >
                          {formatYLabel(maxRevenueValue * (1 - ratio))}
                        </text>
                      </g>
                    );
                  })}

                  {/* Soft Ivory Background Bars */}
                  {lineChartPoints.points.map((p, idx) => {
                    const barHeight = Math.max(4, lineChartPoints.baselineY - p.y);
                    return (
                      <rect
                        key={`bar-${idx}`}
                        x={p.x - 7}
                        y={p.y}
                        width="14"
                        height={barHeight}
                        rx="7"
                        fill="#E6E2D3"
                        opacity={idx === lineChartPoints.peakIndex ? 0.95 : 0.45}
                      />
                    );
                  })}

                  {/* Soft Area Fill */}
                  <path d={lineChartPoints.area} fill="url(#feninaAreaGrad)" />

                  {/* Smooth Black Trendline */}
                  <path
                    d={lineChartPoints.path}
                    fill="none"
                    stroke="#000000"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Points + Floating Peak Callout Pill */}
                  {lineChartPoints.points.map((p, idx) => {
                    const isPeak = idx === lineChartPoints.peakIndex && p.value > 0;
                    return (
                      <g key={idx} className="group/dot cursor-pointer">
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isPeak ? 4.5 : 3}
                          fill={isPeak ? '#000000' : '#FFFFFF'}
                          stroke="#000000"
                          strokeWidth="2"
                        />

                        {/* Always-visible Peak Callout OR Hover Callout */}
                        <foreignObject
                          x={Math.min(404, Math.max(48, p.x - 46))}
                          y={Math.max(2, p.y - 42)}
                          width="92"
                          height="34"
                          className={`pointer-events-none transition-opacity duration-150 overflow-visible ${
                            isPeak ? 'opacity-100' : 'opacity-0 group-hover/dot:opacity-100'
                          }`}
                        >
                          <div className="bg-white border border-[#E5E5E5] shadow-sm text-[#000000] text-[9px] px-2 py-1 rounded-xl text-center leading-tight">
                            <span className="block font-extrabold tabular-nums">{p.raw}</span>
                            <span className="block text-[8px] text-zinc-400 font-medium">{p.label}</span>
                          </div>
                        </foreignObject>
                      </g>
                    );
                  })}

                  {/* X Axis Labels */}
                  {lineChartPoints.points
                    .filter((_, idx) => lineChartPoints.points.length <= 8 || idx % 2 === 0)
                    .map((p, idx) => (
                      <text
                        key={idx}
                        x={p.x}
                        y="164"
                        textAnchor="middle"
                        fill="#71717A"
                        className="text-[9px] font-semibold"
                      >
                        {p.label}
                      </text>
                    ))}
                </svg>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 space-y-2 py-10">
                  <TrendingUp className="w-7 h-7 text-zinc-300" />
                  <span className="text-xs font-medium">
                    Belum ada data pendapatan pada periode ini.
                  </span>
                </div>
              )}
            </div>
          </div>

        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E5] rounded-3xl p-8 text-center space-y-3 max-w-lg mx-auto">
          <Lock className="w-10 h-10 text-[#000000] mx-auto" />
          <h3 className="text-base font-bold text-[#000000]">Akses Analitik Dibatasi</h3>
          <p className="text-sm text-zinc-500 leading-relaxed">
            Hanya pengguna dengan peran <strong className="text-[#000000]">Owner/Manager</strong> yang diizinkan melihat data analitik dan finansial.
          </p>
        </div>
      )}

      {/* ────────────────── 3. BOTTOM ROW (Top Services + Dark Operational Hero Card) ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* LEFT (5 cols): Layanan Terfavorit */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-[#E5E5E5] flex flex-col justify-between min-h-[260px]">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold text-[#000000] tracking-tight">Layanan Terfavorit</h3>
              <span className="text-[11px] font-semibold text-zinc-500 bg-[#EEEEEE] px-3 py-1 rounded-full">
                Top {Math.min(topServices.length, 4)}
              </span>
            </div>

            {topServices.length > 0 ? (
              <div className="space-y-3">
                {topServices.slice(0, 4).map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#EEEEEE]/50 hover:bg-[#EEEEEE] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${
                          idx === 0
                            ? 'bg-[#000000] text-[#E6E2D3]'
                            : 'bg-[#E6E2D3] text-[#000000]'
                        }`}
                      >
                        #{idx + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#000000] truncate">{item.name}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {idx === 0 ? 'Paling diminati' : 'Layanan populer'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] font-bold bg-white border border-[#E5E5E5] text-[#000000] px-2.5 py-0.5 rounded-full tabular-nums">
                        {item.percentage}%
                      </span>
                      <div className="text-right tabular-nums tabular-nums min-w-[54px]">
                        <div className="text-xs font-bold text-[#000000]">{item.count}</div>
                        <div className="text-[10px] text-zinc-400 font-sans">Sesi</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#EEEEEE]/60 border border-dashed border-[#D4D4D4] rounded-2xl p-8 text-center text-xs text-zinc-500">
                Belum ada transaksi layanan hari ini.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT (7 cols): Dark Operational Card (Shift Kasir + Reservasi + Sync Queue) */}
        <div className="lg:col-span-7 bg-[#121212] text-[#F6F1EA] rounded-3xl p-6 border border-[#121212] flex flex-col justify-between min-h-[260px] relative overflow-hidden">

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Operasional Hari Ini</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">Ringkasan laci kas, reservasi, dan sinkronisasi cloud</p>
                <FidelityAnnotation
                  epic="E5/E6"
                  screen="W-03"
                  lowfiLabel="variance = actual_cash - expected_cash · audit_logs append-only"
                  midfiNote="Tutup kasir (< 5 menit) menghitung variance otomatis, mengunci audit_logs append-only, dan memicu email_sent_at ke Owner."
                  className="mt-2"
                />
              </div>

              {shiftSummary.shiftStatus === 'Open' ? (
                <button
                  type="button"
                  onClick={() => {
                    setActualCashInput('');
                    setConfirmChecked(false);
                    setIsCloseShiftModalOpen(true);
                  }}
                  className="bg-[#E6E2D3] text-[#000000] hover:bg-white text-xs font-bold px-4 min-h-[40px] rounded-full transition-colors cursor-pointer"
                >
                  Tutup Shift
                </button>
              ) : (
                <span className="bg-white/10 text-zinc-300 text-xs font-semibold px-3.5 py-2 rounded-full">
                  Shift Ditutup
                </span>
              )}
            </div>

            <div className="space-y-3.5">
              {/* Milestone 1: Shift & Laci Kas */}
              <div className="flex items-center justify-between gap-3 bg-white/[0.06] border border-white/10 rounded-2xl p-3.5">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    {shiftSummary.shiftStatus === 'Open' ? (
                      <Unlock className="w-4 h-4 text-[#E6E2D3]" />
                    ) : (
                      <Lock className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {shiftSummary.shiftStatus === 'Open'
                        ? `Shift Kasir · ${shiftSummary.operatorName}`
                        : 'Shift Kasir Ditutup'}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {shiftSummary.shiftStatus === 'Open'
                        ? `Modal awal Rp ${shiftSummary.startingCash.toLocaleString('id-ID')} · Durasi ${shiftSummary.shiftDuration}`
                        : 'Buka shift di Terminal POS untuk mulai transaksi'}
                    </div>
                  </div>
                </div>
                {shiftSummary.shiftStatus === 'Open' && (
                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-zinc-400 block">Ekspektasi Kas</span>
                    <span className="text-sm font-extrabold tabular-nums text-[#E6E2D3]">
                      Rp {shiftSummary.expectedCash.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
              </div>

              {/* Milestone 2: Reservasi Hari Ini */}
              <div className="flex items-center justify-between gap-3 bg-white/[0.06] border border-white/10 rounded-2xl p-3.5">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4 text-[#E6E2D3]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">Reservasi &amp; Janji Temu</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {bookingStats.inProgress} sedang layanan · {bookingStats.scheduled} terjadwal · {bookingStats.done} selesai
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-zinc-400 block">Total Booking</span>
                  <span className="text-sm font-extrabold tabular-nums text-white">{bookingStats.total}</span>
                </div>
              </div>

              {/* Milestone 3: Queue Sync Health */}
              <div className="flex items-center justify-between gap-3 bg-white/[0.06] border border-white/10 rounded-2xl p-3.5">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <Database className="w-4 h-4 text-[#E6E2D3]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">Queue Sync Health</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {queueCount > 0
                        ? `${queueCount} transaksi lokal menunggu sinkronisasi otomatis`
                        : 'Semua transaksi tersinkronisasi 100% dengan cloud Supabase'}
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  {queueCount > 0 && isOnline ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          window.dispatchEvent(new CustomEvent('pos-queue-updated'));
                        }
                      }}
                      className="bg-white text-[#000000] hover:bg-[#E6E2D3] text-[11px] font-bold px-3.5 min-h-[38px] rounded-full transition-colors cursor-pointer"
                    >
                      Sync ({queueCount})
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      0 Antrean
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ────────────────── 4. KAPSTER COMMISSION REPORT & CSV (OWNER ONLY) ────────────────── */}
      {userRole === 'Owner/Manager' && (
        <KapsterCommissionCard
          therapists={therapists}
          isOnline={isOnline}
          isAuthReady={isAuthReady}
        />
      )}

      {/* ────────────────── 5. SHIFT CASH HISTORY & PETTY CASH (OWNER ONLY) ────────────────── */}
      {userRole === 'Owner/Manager' && (
        <ShiftHistoryPettyCashCard
          isOnline={isOnline}
          isAuthReady={isAuthReady}
          currentUserId={currentUserId}
        />
      )}

      {/* ────────────────── SRE TELEMETRY COLLAPSIBLE PANEL ────────────────── */}
      {userRole === 'Owner/Manager' && systemDiagnostics !== null && (
        <section className="bg-white border border-[#E5E5E5] rounded-2xl p-4 shadow-premium-sm">
          <button 
            onClick={() => setIsSystemDiagnosticsOpen(!isSystemDiagnosticsOpen)}
            className="w-full flex justify-between items-center text-xs font-bold text-[#000000] uppercase tracking-wider cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4.5 h-4.5 text-[#000000]" />
              <span>SRE Diagnostics &amp; Telemetry Panel</span>
            </div>
            <div className="flex items-center gap-2 bg-[#EEEEEE] border border-[#E5E5E5] px-2.5 py-1 rounded-xl text-[9px]">
              OWNER MODE
              {isSystemDiagnosticsOpen ? <ChevronUp className="w-3.5 h-3.5 text-[#000000]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#000000]" />}
            </div>
          </button>

          {isSystemDiagnosticsOpen && (
            <div className="mt-4 pt-4 border-t border-[#E5E5E5] grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-semibold text-zinc-700">
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-[#000000] uppercase tracking-widest border-b border-zinc-100 pb-1">Circuit Breaker &amp; Clock Sync</h4>
                
                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div className="bg-[#EEEEEE] p-3 rounded-xl border border-[#E5E5E5]">
                    <span className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Breaker Status</span>
                    <span className={`text-xs font-bold ${systemDiagnostics.circuitBreakerStatus === 'CLOSED' ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                      {systemDiagnostics.circuitBreakerStatus}
                    </span>
                  </div>
                  <div className="bg-[#EEEEEE] p-3 rounded-xl border border-[#E5E5E5]">
                    <span className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Sync Failures</span>
                    <span className="text-xs font-bold text-[#DC2626]">{systemDiagnostics.circuitBreakerFailures}</span>
                  </div>
                  <div className="bg-[#EEEEEE] p-3 rounded-xl border border-[#E5E5E5] col-span-2 flex justify-between items-center">
                    <div>
                      <span className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Clock Drift</span>
                      <span className="text-xs font-bold text-[#000000]">{systemDiagnostics.clockDriftMs} ms</span>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${Math.abs(systemDiagnostics.clockDriftMs) < 5000 ? 'bg-green-100 text-[#16A34A]' : 'bg-amber-100 text-[#D4A15A]'}`}>
                      {Math.abs(systemDiagnostics.clockDriftMs) < 5000 ? 'NORMAL' : 'DRIFTED'}
                    </span>
                  </div>
                </div>

                <div className="bg-[#EEEEEE] p-3 rounded-xl border border-[#E5E5E5] flex justify-between items-center tabular-nums">
                  <span className="text-xs text-zinc-600">Integrity Checker Status</span>
                  <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${systemDiagnostics.integrityStatus === 'CLEAN' ? 'bg-green-100 text-[#16A34A]' : 'bg-red-100 text-[#DC2626]'}`}>
                    {systemDiagnostics.integrityStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-[#000000] uppercase tracking-widest border-b border-zinc-100 pb-1">Dead Letter Queue (Quarantined)</h4>
                {systemDiagnostics.localIssues && systemDiagnostics.localIssues.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto space-y-2 border border-red-100 p-2 rounded-xl bg-red-50/50">
                    {systemDiagnostics.localIssues.map((issue: any, index: number) => (
                      <div key={index} className="p-2.5 bg-white rounded-lg border border-red-200/50 tabular-nums text-xs leading-tight space-y-1">
                        <div className="flex justify-between items-center text-red-800">
                          <span className="font-bold">{issue.type}</span>
                          <span className="text-zinc-400 text-[10px]">{issue.quarantinedAt?.split('T')[1]?.substring(0,8)}</span>
                        </div>
                        <p className="text-zinc-600 truncate">Err: {issue.errorLog}</p>
                        <span className="text-zinc-400 text-[10px] block select-all">Correlation: {issue.correlationId}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-green-50 border border-green-200 text-[#16A34A] p-4 rounded-xl text-center flex flex-col items-center justify-center gap-1 min-h-[120px]">
                    <Database className="w-6 h-6 text-[#16A34A] mb-1" />
                    <p className="text-xs font-bold">Dead Letter Queue Clean</p>
                    <p className="text-[10px] text-green-700/80">No quarantined sync mutations detected.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ────────────────── SHIFT CLOSE DOUBLE CONFIRMATION MODAL ────────────────── */}
      {isCloseShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#000000]/40 backdrop-blur-md" onClick={() => setIsCloseShiftModalOpen(false)} />
          
          <div className="relative bg-white border border-[#E5E5E5] max-w-md w-full rounded-3xl p-6 shadow-premium-lg overflow-hidden">
            <div className="flex justify-between items-center pb-3 border-b border-[#E5E5E5]">
              <h3 className="text-base font-bold text-[#000000] flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#000000]" />
                Konfirmasi Tutup Shift
              </h3>
              <button onClick={() => setIsCloseShiftModalOpen(false)} className="text-zinc-400 hover:text-zinc-600 font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="bg-[#EEEEEE] p-4 rounded-2xl border border-[#E5E5E5] space-y-3 text-xs font-semibold text-[#000000]">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500 font-normal">Operator Sesi:</span>
                  <span className="font-bold">{shiftSummary.operatorName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500 font-normal">Modal Awal:</span>
                  <span className="font-bold tabular-nums">Rp {shiftSummary.startingCash.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between items-center border-t border-[#E5E5E5] pt-2">
                  <span className="text-zinc-500 font-normal font-bold">Ekspektasi Uang di Laci:</span>
                  <span className="font-bold text-primary tabular-nums text-sm">Rp {shiftSummary.expectedCash.toLocaleString('id-ID')}</span>
                </div>
              </div>

              {/* Input Actual Cash */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Uang Tunai Fisik Aktual di Laci (Rupiah)
                </label>
                <div className="relative rounded-xl shadow-premium-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <span className="text-zinc-400 text-sm font-bold">Rp</span>
                  </div>
                  <input
                    type="number"
                    value={actualCashInput}
                    onChange={(e) => setActualCashInput(e.target.value)}
                    className="w-full bg-[#EEEEEE] border border-[#E5E5E5] rounded-xl pl-9 pr-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#000000] tabular-nums text-[#000000]"
                    placeholder="Masukkan jumlah fisik kas laci..."
                  />
                </div>
              </div>

              {/* Variance display */}
              {actualCashInput.trim() !== '' && (
                <div className="flex justify-between items-center p-3 rounded-xl border text-xs font-bold tabular-nums bg-[#EEEEEE] border-[#E5E5E5] text-[#000000]">
                  <span>Selisih (Variance):</span>
                  <span className={`${
                    calculatedVariance === 0 ? 'text-[#16A34A]' :
                    calculatedVariance > 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}>
                    {calculatedVariance === 0 ? 'Sesuai (Rp 0)' :
                     calculatedVariance > 0 ? `Surplus +Rp ${calculatedVariance.toLocaleString('id-ID')}` :
                     `Defisit -Rp ${Math.abs(calculatedVariance).toLocaleString('id-ID')}`}
                  </span>
                </div>
              )}

              {/* Checkbox Gate */}
              <div className="flex items-start gap-2.5 pt-2 select-none">
                <input
                  type="checkbox"
                  id="confirm-close-check"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="mt-0.5 rounded text-primary focus:ring-primary w-3.5 h-3.5 cursor-pointer"
                />
                <label htmlFor="confirm-close-check" className="text-xs font-semibold text-zinc-500 leading-tight cursor-pointer">
                  Saya mengonfirmasi bahwa penghitungan uang kas fisik aktual di laci kasir telah sesuai dengan isian di atas.
                </label>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="flex-1 bg-white border border-[#E5E5E5] text-zinc-500 hover:bg-[#EEEEEE]/50 text-xs font-bold uppercase tracking-wider py-3 rounded-xl transition-all cursor-pointer text-center"
              >
                Batalkan
              </button>
              <button
                onClick={handleConfirmCloseShift}
                disabled={!confirmChecked || actualCashInput.trim() === ''}
                className={`flex-1 text-xs font-bold uppercase tracking-wider py-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                  confirmChecked && actualCashInput.trim() !== ''
                    ? 'bg-primary text-white hover:bg-opacity-95 shadow-premium-sm'
                    : 'bg-[#EEEEEE] border border-[#E5E5E5] text-zinc-300 cursor-not-allowed'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Tutup Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
