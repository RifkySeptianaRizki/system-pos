import { useState, useEffect, useMemo } from 'react';
import { 
  CloudOff, 
  RefreshCw, 
  Bell, 
  User, 
  Info, 
  HelpCircle,
  Database,
  Trash2,
  Lock,
  ChevronRight,
  Sparkles,
  Wifi,
  Sliders,
  AlertCircle,
  CheckCircle,
  Users,
  ShoppingBag,
  Calendar,
  Menu,
  LayoutDashboard,
  Bookmark,
  LogOut,
  Settings,
  Download,
  Smartphone,
  Scissors,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Building2,
  HardDrive,
  ShieldCheck,
  Upload
} from 'lucide-react';
import {
  DEFAULT_TENANT_BRANCHES,
  getStoredTenantId,
  setStoredTenantId,
  resolveActiveBranch,
  getCashierDiscountLimit,
  setCashierDiscountLimit,
  buildLocalBackupPayload,
  CAKEPIN_MAKER,
} from './utils/tenantConfig';
import { FidelityAnnotation, FidelityModeBanner, FidelitySwitcher } from './design-system/fidelity';

import Sidebar from './components/Sidebar';
import POSTerminalView from './components/POSTerminalView';
import LoginView from './components/LoginView';
import UpdateNotificationBanner from './components/UpdateNotificationBanner';

import { lazy, Suspense } from 'react';
import { DashboardSkeleton, CustomerDBSkeleton } from './components/Skeletons';

const DashboardView = lazy(() => import('./components/DashboardView'));
const CustomerDBView = lazy(() => import('./components/CustomerDBView'));
const ServiceCatalogView = lazy(() => import('./components/ServiceCatalogView'));
const AppointmentsView = lazy(() => import('./components/AppointmentsView'));
const UserManagementView = lazy(() => import('./components/UserManagementView'));
const QueueInspector = lazy(() => import('./components/QueueInspector'));
const WalkInQueueView = lazy(() => import('./components/WalkInQueueView'));
const TransactionHistoryView = lazy(() => import('./components/TransactionHistoryView'));

import { useAuth } from './hooks/useAuth';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDashboardData } from './hooks/useDashboardData';
import {
  selectRevenue,
  selectTransactionCount,
  selectYesterdayRevenue,
  selectYesterdayTransactionCount,
  selectGuestRatio,
  selectSyncStatus,
  selectTopServices,
  selectAverageTicketSize,
  selectPaymentMethodSplits,
  selectMembershipTierCounts,
  selectShiftSummary,
  selectBookingStatistics,
  selectSystemDiagnostics,
  selectHybridRevenueSeries,
  HybridRevenueResult
} from './utils/dashboardSelectors';

import { Treatment, Customer, Appointment, Discount, SystemUser, Therapist, WalkInTicket } from './types';
import { getQueueCount, safeAddToQueue, getOfflineSalesAggregate, bootstrapPublicCredentials, openSecureDB } from './utils/storageEngine';
import { runCustomerIdRecovery, hasInvalidCustomerIds } from './utils/recoveryMigration';
import { runIntegrityCheck } from './utils/integrityChecker';
import { runAllAnomalyChecks, startOfflineTracking } from './utils/anomalyDetector';

// Strict Transformer: Mencegah undefined/null dari tabel services DB ke UI
const mapServiceToTreatment = (service: any): Treatment => ({
  id: service?.id || '',
  nama_layanan: service?.nama_layanan || 'Unknown Service',
  kategori: service?.kategori || 'Uncategorized',
  harga_jual: Number(service?.harga_jual) || 0,
  duration: Number(service?.duration_minutes) || 60,
  description: service?.description || '',
  availableOffline: Boolean(service?.available_offline ?? true),
  is_active: Boolean(service?.is_active ?? true),
  icon: service?.kategori?.toLowerCase().includes('hair') ? 'content_cut' :
        service?.kategori?.toLowerCase().includes('reflexology') ? 'spa' : 'face'
});

const getAsiaJakartaStartOfDay = () => {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
  const parts = formatter.formatToParts(new Date());
  const m = parts.find(p => p.type === 'month')!.value;
  const d = parts.find(p => p.type === 'day')!.value;
  const y = parts.find(p => p.type === 'year')!.value;
  return `${y}-${m}-${d}T00:00:00+07:00`;
};

const getAsiaJakartaYesterdayStart = (todayStartStr: string) => {
  const todayDate = new Date(todayStartStr);
  const yesterdayDate = new Date(todayDate.getTime() - 24 * 60 * 60 * 1000);
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
  const parts = formatter.formatToParts(yesterdayDate);
  const m = parts.find(p => p.type === 'month')!.value;
  const d = parts.find(p => p.type === 'day')!.value;
  const y = parts.find(p => p.type === 'year')!.value;
  return `${y}-${m}-${d}T00:00:00+07:00`;
};



export default function App() {
  // Connectivity Detection: Gunakan navigator.onLine + browser events.
  // Ping HTTP ke /rest/v1/ dihapus karena menyebabkan 'Fetch failed' akibat
  // CORS/HEAD blocking. navigator.onLine adalah Web API standar tanpa
  // network request tambahan dan tidak memblokir catalog fetch.
  const checkActualConnectivity = (): boolean => navigator.onLine;

  const { isLoggedIn, isCheckingAuth, currentUser: authUser, handleLogin, handleLogout: authLogout } = useAuth(checkActualConnectivity);
  const { isInstallable, installed, showIOSPrompt, installApp } = usePWAInstall();
  const queryClient = useQueryClient();
  const [currentTab, setCurrentTab] = useState('pos');
  const [settingsSubTab, setSettingsSubTab] = useState<'umum' | 'antrean'>('umum');
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 1024 : false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  // Derived quarantinedCount from useDashboardData hook

  // =========================================================================
  // currentUser: derivasi dinamis dari Supabase Auth session (authUser)
  // Nama kasir pada struk thermal, header, dan sidebar kini ditarik otomatis
  // dari user_metadata yang terdaftar di Supabase Dashboard.
  // =========================================================================
  const currentUser: SystemUser = authUser ? {
    id: authUser.id,
    email: authUser.email || '',
    username: authUser.username || authUser.user_metadata?.username || '',
    nama_lengkap: authUser.user_metadata?.nama_lengkap
      || authUser.user_metadata?.full_name
      || authUser.email
      || 'Kasir',
    role: (authUser.user_metadata?.role as SystemUser['role']) || 'Kasir/Front Desk',
    is_active: true,
    created_at: authUser.created_at
  } : {
    id: '',
    email: '',
    username: '',
    nama_lengkap: '',
    role: 'Kasir/Front Desk',
    is_active: false
  };

  // userRole derivasi dari currentUser.role — tidak lagi hardcoded / dropdown manual
  const userRole = currentUser.role as 'Owner/Manager' | 'Kasir/Front Desk' | 'Terapis';
  const [activeReceiptUrl, setActiveReceiptUrl] = useState<string | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cakepin_sidebar_collapsed') === 'true' || localStorage.getItem('fenina_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [selectedTenantId, setSelectedTenantId] = useState<string>(() => getStoredTenantId());
  const activeBranch = useMemo(() => resolveActiveBranch(selectedTenantId), [selectedTenantId]);
  const handleTenantChange = (nextTenantId: string) => {
    setSelectedTenantId(nextTenantId);
    setStoredTenantId(nextTenantId);
  };

  const [cashierDiscountLimit, setCashierDiscountLimitState] = useState<number>(() => getCashierDiscountLimit());
  const [discountLimitInput, setDiscountLimitInput] = useState<string>(() => String(getCashierDiscountLimit()));
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSaveDiscountLimit = () => {
    const parsed = Number(discountLimitInput);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setCashierDiscountLimit(parsed);
    setCashierDiscountLimitState(Math.round(parsed));
    setBackupFeedback({
      type: 'success',
      message: `Plafon diskon kasir disimpan: Rp ${Math.round(parsed).toLocaleString('id-ID')}. Diskon di atas batas ini wajib PIN Owner.`,
    });
  };

  const handleExportLocalBackup = () => {
    try {
      const payload = buildLocalBackupPayload(activeBranch, pendingSyncCount);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cakepin-backup-${activeBranch.id}-${dateStamp}.db.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupFeedback({
        type: 'success',
        message: `Backup lokal ${activeBranch.shortName} berhasil diunduh (.db.json). Simpan file ini di SD Card atau penyimpanan cadangan.`,
      });
    } catch {
      setBackupFeedback({
        type: 'error',
        message: 'Gagal membuat file backup lokal. Coba ulangi.',
      });
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.format !== 'cakepin-local-db-backup-v1' || typeof parsed.storage_snapshot !== 'object') {
        setBackupFeedback({
          type: 'error',
          message: 'Format file backup tidak dikenali. Pilih file hasil ekspor Cakepin (.db.json).',
        });
        return;
      }
      const entries = Object.entries(parsed.storage_snapshot as Record<string, string | null>);
      entries.forEach(([k, v]) => {
        if (v !== null && (k.startsWith('cakepin_') || k.startsWith('fenina_') || k.startsWith('fsrms_'))) {
          localStorage.setItem(k, v);
        }
      });
      setBackupFeedback({
        type: 'success',
        message: `Restore metadata lokal dari ${parsed.branch_name || file.name} berhasil (${entries.length} kunci konfigurasi).`,
      });
    } catch {
      setBackupFeedback({
        type: 'error',
        message: 'File backup rusak atau tidak dapat dibaca.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cakepin_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [softAlert, setSoftAlert] = useState<any | null>(null);
  const [hardFailure, setHardFailure] = useState<any | null>(null);
  const [syncEngineState, setSyncEngineState] = useState<{ frozen: boolean; reason?: string } | null>(null);

  const handleViewReceipt = async (mediaPath: string) => {
    if (!mediaPath) return;
    if (mediaPath.startsWith('data:image')) {
      setActiveReceiptUrl(mediaPath);
      setIsReceiptModalOpen(true);
      return;
    }

    try {
      const { supabase } = await import('./lib/supabaseClient');
      const { data, error } = await supabase.storage
        .from('transaction-receipts')
        .createSignedUrl(mediaPath, 1800); // 30 minutes signed URL

      if (error) throw error;
      if (data?.signedUrl) {
        setActiveReceiptUrl(data.signedUrl);
        setIsReceiptModalOpen(true);
      }
    } catch (err) {
      console.error("Failed to generate signed URL for receipt:", err);
      // Fallback: if error or offline, try directly
      setActiveReceiptUrl(mediaPath);
      setIsReceiptModalOpen(true);
    }
  };

  const [notificationsCount, setNotificationsCount] = useState(1);
  const [notifications, setNotifications] = useState<string[]>([
    'Selamat datang di Cakepin Barbershop POS. Sistem offline-first siap digunakan.'
  ]);

  // Network connection state reading from native browser API
  const [isOnline, setIsOnline] = useState(typeof window !== 'undefined' ? navigator.onLine : true);
  const { offlineQueue, quarantinedCount: hookQuarantinedCount, activeShift, systemSnapshot, clockDrift, integrityReport, onlineSalesData, refetch: refetchDashboard } = useDashboardData(isOnline, userRole, isLoggedIn);
  const pendingSyncCount = offlineQueue.length;
  const quarantinedCount = hookQuarantinedCount;
  const syncStatus = selectSyncStatus(isOnline, pendingSyncCount, quarantinedCount);
  const [offlineTxs, setOfflineTxs] = useState<any[]>([]);
  const [offlineCusts, setOfflineCusts] = useState<Customer[]>([]);

  const [posDraft, setPosDraft] = useState<{
    customerId: string;
    treatmentId?: string;
    appointmentId?: string;
    therapistId?: string | null;
    therapistName?: string | null;
    walkInTicketId?: string;
  } | null>(null);

  const WALKIN_STORAGE_KEY = 'fenina_walkin_queue_v1';
  const [walkInTickets, setWalkInTickets] = useState<WalkInTicket[]>(() => {
    try {
      const raw = localStorage.getItem(WALKIN_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(WALKIN_STORAGE_KEY, JSON.stringify(walkInTickets));
    } catch {}
  }, [walkInTickets]);

  // Decoupled states using IndexedDB caches
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [services, setServices] = useState<any[]>([]);

  const treatments: Treatment[] = useMemo(() => services.map(mapServiceToTreatment), [services]);

  const runIntegrityAndAnomalyChecks = async () => {
    try {
      const { supabase } = await import('./lib/supabaseClient');
      await runIntegrityCheck(supabase, { runDbChecks: isOnline, silent: false });
      await runAllAnomalyChecks(supabase, null);
    } catch (err) {
      console.error('[App] Error running integrity/anomaly checks:', err);
    }
  };

  useEffect(() => {
    const handleSoftAlert = (e: any) => {
      setSoftAlert(e.detail);
    };
    const handleHardFailure = (e: any) => {
      setHardFailure(e.detail);
    };
    const handleSyncEngineFrozen = (e: any) => {
      setSyncEngineState({ frozen: true, reason: e.detail?.reason });
    };

    window.addEventListener('fsrms-soft-alert' as any, handleSoftAlert);
    window.addEventListener('fsrms-hard-failure' as any, handleHardFailure);
    window.addEventListener('sync-engine-frozen' as any, handleSyncEngineFrozen);

    return () => {
      window.removeEventListener('fsrms-soft-alert' as any, handleSoftAlert);
      window.removeEventListener('fsrms-hard-failure' as any, handleHardFailure);
      window.removeEventListener('sync-engine-frozen' as any, handleSyncEngineFrozen);
    };
  }, []);

  useEffect(() => {
    let monitorId: any = null;
    if (!isOnline) {
      monitorId = startOfflineTracking();
    }
    return () => {
      if (monitorId) clearInterval(monitorId);
    };
  }, [isOnline]);

  const fetchServices = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('services')
          .select('*')
          .eq('is_active', true);
        if (error) throw error;
        if (data) {
          // Clear and save to IndexedDB cache
          const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
          const store = tx.objectStore('LOCAL_SERVICE_CACHE');
          await store.clear();
          for (const svc of data) {
            await store.put(svc);
          }
          await tx.done;
          
          setServices(data);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch services from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_SERVICE_CACHE');
      if (allCached && allCached.length > 0) {
        setServices(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline services from IndexedDB:", err);
    }
  };

  const fetchCustomers = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('customers')
          .select('*');
        if (error) throw error;
        if (data) {
          const mappedFromSupabase: Customer[] = data.map((c: any) => ({
            id: c.id,
            name: c.nama_lengkap,
            phone: c.nomor_telepon,
            totalVisits: Number(c.total_kunjungan) || 0,
            joinDate: c.created_at ? new Date(c.created_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : 'Unknown',
            tier: c.membership_tier || 'Silver',
            email: c.email || undefined,
            notes: c.catatan_khusus || undefined
          }));

          // FIX: Merge strategy — read existing local cache first, keep local-only customers
          // (those pending sync and not yet in Supabase), then overwrite with fresh Supabase data.
          const localTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readonly');
          const existingLocal: Customer[] = await localTx.objectStore('LOCAL_CUSTOMER_CACHE').getAll();
          
          const supabaseIds = new Set(mappedFromSupabase.map(c => c.id));
          const pendingLocalOnly = existingLocal.filter(c => !supabaseIds.has(c.id));
          const merged = [...mappedFromSupabase, ...pendingLocalOnly];

          // Write merged result back to cache
          const writeTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
          const store = writeTx.objectStore('LOCAL_CUSTOMER_CACHE');
          await store.clear();
          for (const cust of merged) {
            await store.put(cust);
          }
          await writeTx.done;

          setCustomers(merged);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch customers from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_CUSTOMER_CACHE');
      if (allCached && allCached.length > 0) {
        setCustomers(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline customers from IndexedDB:", err);
    }
  };



  const fetchAppointments = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('appointments')
          .select(`
            *,
            customers ( nama_lengkap ),
            therapists ( nama ),
            services:service_id ( id, nama_layanan, harga_jual, duration_minutes )
          `);
        if (error) throw error;
        if (data) {
          const mappedApps: Appointment[] = data.map((a: any) => {
            const startTs = new Date(a.appointment_ts);
            // Format start and end times in WIB (HH:MM)
            const startTime = startTs.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\./g, ':');
            
            // Safely retrieve the service object (could be an array or object, or undefined)
            const serviceData = Array.isArray(a.services) ? a.services[0] : a.services;
            const duration = serviceData?.duration_minutes || 60;
            const endTs = new Date(startTs.getTime() + duration * 60 * 1000);
            const endTime = endTs.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\./g, ':');

            // Safely retrieve therapist and customer objects
            const therapistData = Array.isArray(a.therapists) ? a.therapists[0] : a.therapists;
            const customerData = Array.isArray(a.customers) ? a.customers[0] : a.customers;

            return {
              id: a.id,
              customer_id: a.customer_id,
              therapist_id: a.therapist_id,
              therapistName: therapistData?.nama || 'Unknown',
              service_id: serviceData?.id || '00000000-0000-0000-0000-000000000000',
              patientName: customerData?.nama_lengkap || 'Walk-In Guest',
              startTime,
              endTime,
              label: serviceData?.nama_layanan || 'Layanan Barbershop',
              status: a.status || 'Scheduled'
            };
          });

          // Save to IndexedDB
          const tx = db.transaction('LOCAL_APPOINTMENT_CACHE', 'readwrite');
          const store = tx.objectStore('LOCAL_APPOINTMENT_CACHE');
          await store.clear();
          for (const app of mappedApps) {
            await store.put(app);
          }
          await tx.done;

          setAppointments(mappedApps);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch appointments from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_APPOINTMENT_CACHE');
      if (allCached && allCached.length > 0) {
        setAppointments(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline appointments from IndexedDB:", err);
    }
  };

  const fetchTherapists = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('therapists')
          .select('*')
          .eq('is_active', true);
        if (error) throw error;
        if (data) {
          // Save to IndexedDB
          const tx = db.transaction('LOCAL_THERAPIST_CACHE', 'readwrite');
          const store = tx.objectStore('LOCAL_THERAPIST_CACHE');
          await store.clear();
          for (const t of data) {
            await store.put(t);
          }
          await tx.done;

          setTherapists(data);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch therapists from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_THERAPIST_CACHE');
      if (allCached && allCached.length > 0) {
        setTherapists(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline therapists from IndexedDB:", err);
    }
  };

  // Derived state from useDashboardData and selectors
  const startOfDay = useMemo(() => getAsiaJakartaStartOfDay(), []);
  const startOfYesterday = useMemo(() => getAsiaJakartaYesterdayStart(startOfDay), [startOfDay]);

  const totalSalesToday = useMemo(() => selectRevenue(onlineSalesData.sum, offlineQueue, startOfDay), [onlineSalesData.sum, offlineQueue, startOfDay]);
  const successTransactionsCount = useMemo(() => selectTransactionCount(onlineSalesData.count, offlineQueue, startOfDay), [onlineSalesData.count, offlineQueue, startOfDay]);

  const yesterdaySales = useMemo(() => selectYesterdayRevenue(onlineSalesData.yesterdaySum || 0, offlineQueue, startOfYesterday, startOfDay), [onlineSalesData.yesterdaySum, offlineQueue, startOfYesterday, startOfDay]);
  const yesterdayTransactionsCount = useMemo(() => selectYesterdayTransactionCount(onlineSalesData.yesterdayCount || 0, offlineQueue, startOfYesterday, startOfDay), [onlineSalesData.yesterdayCount, offlineQueue, startOfYesterday, startOfDay]);

  const guestRatio = useMemo(() => selectGuestRatio(onlineSalesData.rawTxs, offlineQueue), [onlineSalesData.rawTxs, offlineQueue]);
  const topServices = useMemo(() => selectTopServices(onlineSalesData.serviceCounts, offlineQueue, treatments), [onlineSalesData.serviceCounts, offlineQueue, treatments]);

  const averageTicketSize = useMemo(() => selectAverageTicketSize(totalSalesToday, successTransactionsCount), [totalSalesToday, successTransactionsCount]);
  const paymentMethodSplits = useMemo(() => selectPaymentMethodSplits(onlineSalesData.rawTxs, offlineQueue), [onlineSalesData.rawTxs, offlineQueue]);
  const membershipTierCounts = useMemo(() => selectMembershipTierCounts(customers), [customers]);
  const shiftSummary = useMemo(() => selectShiftSummary(activeShift, onlineSalesData.rawTxs, offlineQueue), [activeShift, onlineSalesData.rawTxs, offlineQueue]);
  const bookingStats = useMemo(() => selectBookingStatistics(appointments), [appointments]);
  const systemDiagnostics = useMemo(() => selectSystemDiagnostics(userRole, systemSnapshot, clockDrift, integrityReport), [userRole, systemSnapshot, clockDrift, integrityReport]);
  const safeModeViewModel = useMemo(() => ({
    isSafeModeActive: integrityReport?.overallStatus === 'CRITICAL',
    degradedBannerMessage: integrityReport?.overallStatus === 'CRITICAL' ? 'WARNING: Critical database integrity issues detected. Shift sync disabled.' : ''
  }), [integrityReport]);

  const hybridRevenue = useMemo(() => selectHybridRevenueSeries(onlineSalesData.serverRevenue, offlineQueue), [onlineSalesData.serverRevenue, offlineQueue]);

  // Combine hourly activity
  const activityData = useMemo(() => {
    const combinedHourly: Record<string, { value: number, amount: number }> = {};
    for (let i = 9; i <= 20; i++) {
      const label = `${i.toString().padStart(2, '0')}:00`;
      combinedHourly[label] = { value: 0, amount: 0 };
    }

    const mergeHourly = (source: Record<string, { value: number, amount: number }>) => {
      Object.entries(source || {}).forEach(([hour, data]) => {
         if (combinedHourly[hour]) {
           combinedHourly[hour].value += data.value;
           combinedHourly[hour].amount += data.amount;
         }
       });
    };

    mergeHourly(onlineSalesData.hourlyActivity || {});

    // Merge offline hourly from metadata
    offlineQueue
      .filter(item => item.type === 'CREATE_TRANSACTION' && item.metadata)
      .forEach(item => {
         const dateStr = item.created_at;
         if (dateStr) {
            const hour = new Date(dateStr).getHours();
            const label = `${hour.toString().padStart(2, '0')}:00`;
            if (combinedHourly[label]) {
               combinedHourly[label].value += 1;
               combinedHourly[label].amount += Number(item.metadata?.total_amount) || 0;
            }
         }
      });

    let maxHourlyAmount = 0;
    const activity = Object.entries(combinedHourly)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, data]) => {
        if (data.amount > maxHourlyAmount) maxHourlyAmount = data.amount;
        const rpFormatted = data.amount > 0 ? `Rp ${(data.amount / 1000).toFixed(0)}K` : 'Rp 0';
        return {
          label,
          value: data.amount,
          raw: rpFormatted,
          peak: false
        };
      });
      
    if (maxHourlyAmount > 0) {
      const peakIndex = activity.findIndex(d => d.value === maxHourlyAmount);
      if (peakIndex !== -1) activity[peakIndex].peak = true;
    }

    return activity;
  }, [onlineSalesData.hourlyActivity, offlineQueue]);

  const loadQueueCounts = async () => {
    refetchDashboard();
  };

  // Atomic Invalidation & CustomEvent Listener
  useEffect(() => {
    const handleQueueUpdated = () => {
      loadQueueCounts();
    };

    const handleSyncComplete = () => {
      loadQueueCounts();
      if (isOnline) {
        queryClient.invalidateQueries({ queryKey: ['dashboard-sales', getAsiaJakartaStartOfDay()] });
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        fetchServices();
        fetchCustomers(); // FIX: Refresh customers after sync so newly-synced records appear in the UI
        runIntegrityAndAnomalyChecks();
      }
    };

    const handleCustomerCreated = () => {
      fetchCustomers();
    };

    window.addEventListener('pos-queue-updated', handleQueueUpdated);
    window.addEventListener('global-sync-complete', handleSyncComplete);
    window.addEventListener('customer-created', handleCustomerCreated);
    return () => {
      window.removeEventListener('pos-queue-updated', handleQueueUpdated);
      window.removeEventListener('global-sync-complete', handleSyncComplete);
      window.removeEventListener('customer-created', handleCustomerCreated);
    };
  }, [isOnline, queryClient]);

  useEffect(() => {
    loadQueueCounts();
    runIntegrityAndAnomalyChecks();
  }, [isOnline]);

  useEffect(() => {
    const activeMigrationAndDestruction = async () => {
      try {
        const legacyDbName = 'fsrms_offline_db';
        const request = indexedDB.open(legacyDbName);
        request.onsuccess = async (event: any) => {
          const db = event.target.result;
          let hasPending = false;
          const stores = ['transactions', 'customers'];
          
          for (const storeName of stores) {
            if (db.objectStoreNames.contains(storeName)) {
              hasPending = true;
            }
          }

          if (hasPending) {
            console.log('Active Migration: Found legacy database, migrating data...');
            const readLegacyData = (storeName: string): Promise<any[]> => {
              return new Promise((resolve) => {
                if (!db.objectStoreNames.contains(storeName)) return resolve([]);
                const tx = db.transaction(storeName, 'readonly');
                const store = tx.objectStore(storeName);
                const getReq = store.getAll();
                getReq.onsuccess = () => resolve(getReq.result || []);
                getReq.onerror = () => resolve([]);
              });
            };

            const oldTxs = await readLegacyData('transactions');
            for (const tx of oldTxs) {
              await safeAddToQueue({ type: 'CREATE_TRANSACTION', payload: tx }, true);
            }

            const oldCusts = await readLegacyData('customers');
            for (const cust of oldCusts) {
              await safeAddToQueue({ type: 'CREATE_CUSTOMER', payload: cust }, true);
            }
          }
          
          db.close();
          // Absolut Destruction
          indexedDB.deleteDatabase(legacyDbName);
          console.log('Active Migration: Legacy fsrms_offline_db destroyed permanently.');
          loadQueueCounts();
        };
        request.onerror = () => {
          console.warn('Active Migration: Failed to open legacy db or not exists.');
        };
      } catch (e) {
        console.error('Active Migration Error:', e);
      }
    };
    activeMigrationAndDestruction();

    // Customer ID Recovery Migration
    // Repairs any customer whose id was generated with Math.random (short string)
    // instead of crypto.randomUUID(). Runs once on startup; skipped on clean systems.
    const runIdRecovery = async () => {
      try {
        const needsRepair = await hasInvalidCustomerIds();
        if (needsRepair) {
          console.warn('[App] Invalid customer IDs detected. Running recovery migration...');
          const stats = await runCustomerIdRecovery();
          console.log('[App] Recovery migration complete:', stats);
          // Refresh customer list so repaired customers appear immediately
          await fetchCustomers();
        }
      } catch (err) {
        console.error('[App] Recovery migration failed:', err);
      }
    };
    runIdRecovery();
  }, []);

  // Bootstrap: Simpan supabaseUrl & supabaseAnonKey ke IndexedDB saat mount.
  // WAJIB dilakukan dari main thread sebelum SW membutuhkan credentials.
  // import.meta.env tidak tersedia di Service Worker context, sehingga nilai ini
  // harus di-relay melalui IndexedDB oleh main thread.
  useEffect(() => {
    const bootstrapSWCredentials = async () => {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey) {
        console.error('Bootstrap: VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY tidak terbaca. Service Worker tidak akan bisa sync!');
        return;
      }

      try {
        await bootstrapPublicCredentials(supabaseUrl, supabaseAnonKey);
        setIsAuthReady(true);
      } catch (err) {
        console.error('Bootstrap: Gagal menyimpan public credentials ke IndexedDB.', err);
      }
    };
    bootstrapSWCredentials();
  }, []);


  const fetchDiscounts = async () => {
    try {
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('discounts')
          .select('*')
          .eq('is_active', true);
        if (error) throw error;
        if (data && data.length > 0) {
          localStorage.setItem('fsrms_discounts', JSON.stringify(data));
          setDiscounts(data);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch discounts from Supabase, loading from LocalStorage:", err);
    }

    try {
      const stored = localStorage.getItem('fsrms_discounts');
      if (stored) {
        setDiscounts(JSON.parse(stored));
      }
    } catch (err) {
      console.error("Failed to load offline discounts:", err);
    }
  };

  // Connectivity Detection via navigator.onLine + browser events
  // Menggantikan ping HTTP yang menyebabkan Fetch failed / CORS error.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Picu sinkronisasi otomatis saat internet kembali tersambung
      import('./utils/syncEngine')
        .then(({ flushMutationQueue }) => {
          if (typeof flushMutationQueue === 'function') flushMutationQueue();
        })
        .catch((err) => {
          console.error('Failed to dynamic import syncEngine in online event handler:', err);
        });
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (isOnline) {
      Promise.all([fetchCustomers(), fetchAppointments(), fetchTherapists(), fetchDiscounts(), fetchServices()])
        .then(() => { if (!isMounted) return; })
        .catch((err) => console.error("Batch fetch failed", err));
    } else {
      Promise.all([fetchCustomers(), fetchAppointments(), fetchTherapists(), fetchDiscounts(), fetchServices()])
        .then(() => { if (!isMounted) return; })
        .catch((err) => console.error("Batch offline load failed", err));
    }
    return () => { isMounted = false; };
  }, [isOnline]);

  // Sync Engine Trigger
  useEffect(() => {
    if (isOnline) {
      triggerManualSync();
    }
  }, [isOnline]);

  // Intelligent Idle-Time Prefetching of secondary views
  useEffect(() => {
    if (isLoggedIn) {
      const prefetchRoutes = () => {
        console.log('[Prefetch] App is idle, prefetching secondary views...');
        import('./components/DashboardView');
        import('./components/CustomerDBView');
        import('./components/AppointmentsView');
      };
      
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(() => prefetchRoutes());
      } else {
        setTimeout(prefetchRoutes, 3000); // 3s fallback
      }
    }
  }, [isLoggedIn]);

  const triggerManualSync = async () => {
    console.log('[SYNC-TRACE][6] triggerManualSync called.');
    try {
      const queueLength = await getQueueCount();
      console.log('[SYNC-TRACE][6a] Queue depth =', queueLength);
      if (queueLength > 0) {
        // Run syncEngine on main thread so all mutation types, shift_id, qty, and UI alerts work consistently
        console.log('[SYNC-TRACE][6b] Running flushMutationQueue() on main thread...');
        const { flushMutationQueue } = await import('./utils/syncEngine');
        await flushMutationQueue();
      } else {
        console.log('[SYNC-TRACE][6f] Queue is empty — sync skipped.');
      }
    } catch (err: any) {
      console.error("Critical failure executing FIFO sync:", err);
      setSoftAlert({ reason: `Sinkronisasi gagal: ${err?.message || 'Kesalahan jaringan'}` });
    }
  };



  // State modification callbacks
  const handleAddTreatment = async (treatment: Treatment) => {
    const payload = {
      id: treatment.id,
      nama_layanan: treatment.nama_layanan,
      kategori: treatment.kategori,
      harga_jual: treatment.harga_jual,
      duration_minutes: Math.max(1, Number(treatment.duration) || 30),
      description: treatment.description || null,
      available_offline: Boolean(treatment.availableOffline ?? true),
      is_active: Boolean(treatment.is_active ?? true)
    };

    if (isOnline) {
      try {
        const { supabase } = await import('./lib/supabaseClient');
        const { data: newSvc, error } = await supabase
          .from('services')
          .insert([payload])
          .select();

        if (error) {
          console.error("Supabase Insert Failed:", error.message);
          throw new Error(error.message);
        }

        if (newSvc && newSvc[0]) {
          const db = await openSecureDB();
          const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
          await tx.objectStore('LOCAL_SERVICE_CACHE').put(newSvc[0]);
          await tx.done;

          setServices(prev => [...prev, newSvc[0]]);
          setNotifications(prev => [`Layanan baru "${treatment.nama_layanan}" disinkronkan ke Supabase.`, ...prev]);
          setNotificationsCount(n => n + 1);
          return;
        }
      } catch (err: any) {
        console.error("Failed to insert service on Supabase:", err);
        throw err;
      }
    } else {
      // 2. Jalur Offline Murni (Hanya dipicu jika jaringan benar-benar timeout/putus)
      console.log("Aplikasi offline, memasukkan ke antrean IndexedDB...");
      try {
        await safeAddToQueue({ type: 'CREATE_SERVICE', payload });

        const db = await openSecureDB();
        const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
        await tx.objectStore('LOCAL_SERVICE_CACHE').put(payload);
        await tx.done;

        // Masukkan data lokal temporer dengan flag pending ke UI
        setServices(prev => [...prev, { ...payload, isPending: true }]);
        
        setNotifications(prev => [`Layanan baru "${treatment.nama_layanan}" disimpan secara lokal (offline queue).`, ...prev]);
        setNotificationsCount(n => n + 1);
      } catch (err: any) {
        console.error("Failed to save offline service:", err);
        throw err;
      }
    }
  };

  const handleUpdateTreatment = async (treatment: Treatment) => {
    const payload = {
      id: treatment.id,
      nama_layanan: treatment.nama_layanan,
      kategori: treatment.kategori,
      harga_jual: treatment.harga_jual,
      duration_minutes: Math.max(1, Number(treatment.duration) || 30),
      description: treatment.description || null,
      available_offline: Boolean(treatment.availableOffline ?? true),
      is_active: Boolean(treatment.is_active ?? true)
    };

    if (isOnline) {
      try {
        const { supabase } = await import('./lib/supabaseClient');
        const { data: updatedSvc, error } = await supabase
          .from('services')
          .update({
            nama_layanan: payload.nama_layanan,
            kategori: payload.kategori,
            harga_jual: payload.harga_jual,
            duration_minutes: payload.duration_minutes,
            description: payload.description,
            available_offline: payload.available_offline,
          })
          .eq('id', treatment.id)
          .select()
          .single();

        if (error) {
          console.error("Supabase Update Failed:", error.message);
          throw new Error(error.message);
        }

        const finalRecord = updatedSvc || payload;
        const db = await openSecureDB();
        const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
        await tx.objectStore('LOCAL_SERVICE_CACHE').put(finalRecord);
        await tx.done;

        setServices(prev => prev.map(s => s.id === treatment.id ? finalRecord : s));
        setNotifications(prev => [`Layanan "${treatment.nama_layanan}" berhasil diperbarui.`, ...prev]);
        setNotificationsCount(n => n + 1);
        return;
      } catch (err: any) {
        console.error("Failed to update service on Supabase:", err);
        throw err;
      }
    } else {
      try {
        await safeAddToQueue({ type: 'UPDATE_SERVICE', payload });

        const db = await openSecureDB();
        const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
        await tx.objectStore('LOCAL_SERVICE_CACHE').put(payload);
        await tx.done;

        setServices(prev => prev.map(s => s.id === treatment.id ? { ...payload, isPending: true } : s));
        setNotifications(prev => [`Perubahan layanan "${treatment.nama_layanan}" disimpan secara lokal (offline queue).`, ...prev]);
        setNotificationsCount(n => n + 1);
      } catch (err: any) {
        console.error("Failed to update offline service:", err);
        throw err;
      }
    }
  };

  const handleDeleteTreatment = async (id: string) => {
    if (isOnline) {
      try {
        const { supabase } = await import('./lib/supabaseClient');
        const { error } = await supabase.from('services').update({ is_active: false }).eq('id', id);
        if (error) {
          console.error("Failed to delete service on Supabase:", error);
        } else {
          const db = await openSecureDB();
          const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
          await tx.objectStore('LOCAL_SERVICE_CACHE').delete(id);
          await tx.done;

          setServices(prev => prev.filter(s => s.id !== id));
          setNotifications(prev => [`Layanan berhasil dinonaktifkan di Supabase.`, ...prev]);
          setNotificationsCount(n => n + 1);
          return;
        }
      } catch (err) {
        console.error("Failed to delete service:", err);
      }
    }

    // Offline fallback / direct local update
    try {
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
      await tx.objectStore('LOCAL_SERVICE_CACHE').delete(id);
      await tx.done;

      setServices(prev => prev.filter(s => s.id !== id));
      setNotifications(prev => [`Layanan dinonaktifkan secara lokal.`, ...prev]);
      setNotificationsCount(n => n + 1);
    } catch (err) {
      console.error("Failed to delete local service:", err);
    }
  };

  const handleAddCustomer = async (customer: Customer) => {
    setCustomers(prev => [...prev, customer]);
    setNotifications(prev => [`Pelanggan baru "${customer.name}" terdaftar secara lokal.`, ...prev]);
    setNotificationsCount(n => n + 1);

    console.log('[SYNC-TRACE][1] handleAddCustomer fired.', {
      id: customer.id,
      name: customer.name,
      isOnline,
      hasSW: 'serviceWorker' in navigator,
      SWController: !!(navigator.serviceWorker?.controller)
    });

    try {
      // FIX: Persist customer to LOCAL_CUSTOMER_CACHE immediately so it survives page reload.
      // Without this, fetchCustomers() replaces the whole cache from Supabase on next load,
      // and since the customer hasn't synced yet it disappears from the UI.
      const db = await openSecureDB();
      const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
      await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').put(customer);
      await cacheTx.done;
      console.log('[SYNC-TRACE][2] Wrote customer to LOCAL_CUSTOMER_CACHE.');

      console.log('[SYNC-TRACE][3] Calling safeAddToQueue...');
      await safeAddToQueue({ type: 'CREATE_CUSTOMER', payload: customer });
      console.log('[SYNC-TRACE][4] safeAddToQueue returned (mutation encrypted and written to OFFLINE_MUTATION_QUEUE).');

      await loadQueueCounts();
      console.log('[SYNC-TRACE][5] isOnline =', isOnline, '— will triggerManualSync:', isOnline);
      if (isOnline) {
        triggerManualSync();
      } else {
        console.warn('[SYNC-TRACE][5] OFFLINE — triggerManualSync SKIPPED. Mutation will wait for online/heartbeat event.');
      }
    } catch (err) {
      console.error("Failed to queue customer creation:", err);
    }
  };

  const handleEditCustomer = async (customer: Customer) => {
    setCustomers(prev =>
      prev.map(c => (c.id === customer.id ? customer : c))
    );
    setNotifications(prev => [`Perubahan data pelanggan "${customer.name}" disimpan secara lokal.`, ...prev]);
    setNotificationsCount(n => n + 1);

    console.log('[SYNC-TRACE] handleEditCustomer fired.', {
      id: customer.id,
      name: customer.name,
      isOnline
    });

    try {
      const db = await openSecureDB();
      const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
      await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').put(customer);
      await cacheTx.done;
      console.log('[SYNC-TRACE] Wrote updated customer to LOCAL_CUSTOMER_CACHE.');

      await safeAddToQueue({ type: 'UPDATE_CUSTOMER', payload: customer });
      await loadQueueCounts();

      if (isOnline) {
        triggerManualSync();
      }
    } catch (err) {
      console.error("Failed to queue customer update:", err);
    }
  };


  const handleDeleteCustomer = async (id: string) => {
    // Check if there are any appointments in local cache for this customer
    const hasLocalAppointments = appointments.some(app => app.customer_id === id);
    if (hasLocalAppointments) {
      alert("Gagal menghapus pelanggan: Pelanggan ini memiliki reservasi/janji temu aktif.");
      return;
    }

    try {
      const db = await openSecureDB();

      // 1. Remove any pending CREATE_CUSTOMER or UPDATE_CUSTOMER mutations from OFFLINE_MUTATION_QUEUE
      // since the customer is being deleted, we cancel any unsynced creation/update.
      const queueTx = db.transaction('OFFLINE_MUTATION_QUEUE', 'readwrite');
      const queueStore = queueTx.objectStore('OFFLINE_MUTATION_QUEUE');
      const pendingMutation = await queueStore.get(id);
      if (pendingMutation && (pendingMutation.type === 'CREATE_CUSTOMER' || pendingMutation.type === 'UPDATE_CUSTOMER')) {
        await queueStore.delete(id);
        console.log(`Cancelled pending customer mutation in queue for ID: ${id}`);
      }
      await queueTx.done;

      // 2. Delete customer from local cache
      const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
      await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').delete(id);
      await cacheTx.done;

      // Update state
      setCustomers(prev => prev.filter(c => c.id !== id));
      setNotifications(prev => [`Pelanggan berhasil dihapus.`, ...prev]);
      setNotificationsCount(n => n + 1);

      // 3. Process remote deletion or queue it
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { error } = await supabase.from('customers').delete().eq('id', id);
        if (error) {
          console.error("Failed to delete customer on Supabase:", error);
          if (error.code === '23503') {
            alert("Gagal menghapus pelanggan: Pelanggan ini memiliki riwayat transaksi atau reservasi.");
          } else {
            alert(`Gagal menghapus pelanggan: ${error.message || 'Terjadi kesalahan sistem.'}`);
          }
          // Restore customer to local cache and state since server rejected the delete
          await fetchCustomers();
          return;
        }
      } else {
        // If offline, we queue the DELETE_CUSTOMER mutation
        await safeAddToQueue({ type: 'DELETE_CUSTOMER', payload: { id } });
      }

      await loadQueueCounts();
    } catch (err) {
      console.error("Failed to delete customer:", err);
    }
  };



  const updateAppointmentStatus = async (app: Appointment, newStatus: 'Scheduled' | 'In Progress' | 'Done' | 'Cancelled') => {
    const updatedApp = { ...app, status: newStatus };
    const dbPayload = {
      id: app.id,
      status: newStatus
    };

    try {
      // 1. Update local IndexedDB cache LOCAL_APPOINTMENT_CACHE
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_APPOINTMENT_CACHE', 'readwrite');
      const store = tx.objectStore('LOCAL_APPOINTMENT_CACHE');
      const cached = await store.get(app.id);
      if (cached) {
        cached.status = newStatus;
        await store.put(cached);
      } else {
        await store.put(updatedApp);
      }
      await tx.done;

      // 2. Update React memory state
      setAppointments(prev => prev.map(a => a.id === app.id ? updatedApp : a));

      // 3. Queue the UPDATE_APPOINTMENT status mutation
      await safeAddToQueue({ type: 'UPDATE_APPOINTMENT', payload: dbPayload });
      await loadQueueCounts();

      // 4. If online, trigger sync
      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error(`Failed to update appointment status to ${newStatus}:`, err);
    }
  };

  const handleAddAppointment = async (app: Appointment) => {
    // Build UTC ISO timestamp from local WIB date & time (avoid +7h shift from hardcoded 'Z')
    const now = new Date();
    const [h, m] = app.startTime.split(':').map(Number);
    const localStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Number.isFinite(h) ? h : 9,
      Number.isFinite(m) ? m : 0,
      0,
      0
    );
    const appointmentTs = localStart.toISOString();

    const dbPayload = {
      id: app.id,
      customer_id: app.customer_id || '00000000-0000-0000-0000-000000000000',
      therapist_id: app.therapist_id,
      service_id: app.service_id,
      appointment_ts: appointmentTs,
      status: app.status || 'Scheduled'
    };

    try {
      // 1. Save to local IndexedDB cache LOCAL_APPOINTMENT_CACHE
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_APPOINTMENT_CACHE', 'readwrite');
      await tx.objectStore('LOCAL_APPOINTMENT_CACHE').put(app);
      await tx.done;

      // 2. Add to React memory state
      setAppointments(prev => [...prev, app]);

      // 3. Queue the CREATE_APPOINTMENT mutation
      await safeAddToQueue({ type: 'CREATE_APPOINTMENT', payload: dbPayload });
      await loadQueueCounts();

      // 4. Notify system
      setNotifications(prev => [`Jadwal booking baru untuk "${app.patientName}" berhasil disimpan secara lokal (offline queue).`, ...prev]);
      setNotificationsCount(n => n + 1);

      // 5. If online, trigger sync
      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error("Failed to process appointment creation:", err);
    }
  };

  const handleNewTransaction = async (grandTotal: number, updatedCustomersList?: Customer[], appointmentId?: string, walkInTicketId?: string) => {
    // Fire event instantly for < 1ms dashboard update reactivity
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pos-queue-updated'));
    }

    if (isOnline) {
      if (updatedCustomersList) {
        setCustomers(updatedCustomersList);
      }
      setNotifications(prev => [`Transaksi senilai Rp ${grandTotal.toLocaleString('id-ID')} disinkronkan ke Supabase.`, ...prev]);
      setNotificationsCount(n => n + 1);
    } else {
      setNotifications(prev => [`Transaksi baru tersimpan offline di antrean lokal (AES-GCM terenkripsi).`, ...prev]);
      setNotificationsCount(n => n + 1);
    }

    // If checkout is linked to an appointment, mark appointment as Done
    if (appointmentId) {
      const app = appointments.find(a => a.id === appointmentId);
      if (app) {
        await updateAppointmentStatus(app, 'Done');
      } else {
        setAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status: 'Done' } : a));
      }
      setNotifications(prev => [`Booking #${appointmentId.substring(0, 8)} lunas & diset 'Done'!`, ...prev]);
      setNotificationsCount(n => n + 1);
    }

    // If checkout is linked to a walk-in queue ticket, mark it Selesai
    if (walkInTicketId) {
      setWalkInTickets(prev => prev.map(t => t.id === walkInTicketId ? { ...t, status: 'Selesai' } : t));
      setNotifications(prev => [`Antrean walk-in selesai & lunas!`, ...prev]);
      setNotificationsCount(n => n + 1);
    }
  };

  const handleAddWalkInTicket = (input: {
    customer_name: string;
    service_id?: string | null;
    service_name?: string | null;
    therapist_id?: string | null;
    therapist_name?: string | null;
  }) => {
    const nextNum = walkInTickets.length + 1;
    const queueNumber = `A-${nextNum.toString().padStart(2, '0')}`;
    const ticket: WalkInTicket = {
      id: crypto.randomUUID(),
      queue_number: queueNumber,
      customer_name: input.customer_name || 'Walk-in',
      service_id: input.service_id || null,
      service_name: input.service_name || null,
      therapist_id: input.therapist_id || null,
      therapist_name: input.therapist_name || null,
      status: 'Menunggu',
      created_at: new Date().toISOString(),
    };
    setWalkInTickets(prev => [...prev, ticket]);
  };

  const handleUpdateWalkInStatus = (ticketId: string, status: WalkInTicket['status']) => {
    setWalkInTickets(prev => prev.map(t => t.id === ticketId ? { ...t, status } : t));
  };

  const handleRemoveWalkInTicket = (ticketId: string) => {
    setWalkInTickets(prev => prev.filter(t => t.id !== ticketId));
  };

  const handleClearDoneWalkIn = () => {
    setWalkInTickets(prev => prev.filter(t => t.status !== 'Selesai'));
  };

  const handleSettleWalkIn = (ticket: WalkInTicket) => {
    setWalkInTickets(prev => prev.map(t => t.id === ticket.id ? { ...t, status: 'Sedang Dilayani' } : t));
    setPosDraft({
      customerId: '00000000-0000-0000-0000-000000000000',
      treatmentId: ticket.service_id || undefined,
      therapistId: ticket.therapist_id || null,
      therapistName: ticket.therapist_name || null,
      walkInTicketId: ticket.id,
    });
    setCurrentTab('pos');
    setNotifications(prev => [
      `Antrean ${ticket.queue_number} (${ticket.customer_name}) masuk ke Terminal POS.`,
      ...prev
    ]);
    setNotificationsCount(n => n + 1);
  };

  const handleAddTherapist = async (therapist: Therapist) => {
    const payload = {
      id: therapist.id,
      nama: therapist.nama,
      is_active: Boolean(therapist.is_active ?? true),
      created_at: therapist.created_at || new Date().toISOString()
    };

    try {
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_THERAPIST_CACHE', 'readwrite');
      await tx.objectStore('LOCAL_THERAPIST_CACHE').put(payload);
      await tx.done;

      setTherapists(prev => [...prev, payload]);

      await safeAddToQueue({ type: 'CREATE_THERAPIST', payload });
      await loadQueueCounts();

      setNotifications(prev => [`Kapster baru "${therapist.nama}" didaftarkan secara lokal.`, ...prev]);
      setNotificationsCount(n => n + 1);

      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error("Failed to process therapist creation:", err);
    }
  };

  const handleUpdateTherapist = async (id: string, updates: Partial<Therapist>) => {
    try {
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_THERAPIST_CACHE', 'readwrite');
      const store = tx.objectStore('LOCAL_THERAPIST_CACHE');
      const cached = await store.get(id);

      if (!cached) {
        throw new Error(`Kapster with ID ${id} not found in cache.`);
      }

      const updated = { ...cached, ...updates };
      await store.put(updated);
      await tx.done;

      setTherapists(prev => prev.map(t => t.id === id ? updated : t));

      await safeAddToQueue({ type: 'UPDATE_THERAPIST', payload: { id, ...updates } });
      await loadQueueCounts();

      setNotifications(prev => [`Data kapster "${updated.nama}" diperbarui secara lokal.`, ...prev]);
      setNotificationsCount(n => n + 1);

      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error("Failed to update therapist:", err);
    }
  };

  const handleSettleAppointment = async (app: Appointment) => {
    // Move status to 'In Progress' via unified helper
    await updateAppointmentStatus(app, 'In Progress');

    // Centralize preFilledCart draft details (align Guest Customer ID)
    setPosDraft({
      customerId: app.customer_id || '00000000-0000-0000-0000-000000000000',
      treatmentId: app.service_id,
      appointmentId: app.id
    });

    // Redirect to POS tab
    setCurrentTab('pos');

    // Notify kasir
    setNotifications(prev => [
      `Booking ${app.patientName} dipindahkan ke POS Terminal (Status: In Progress). Silakan selesaikan pembayaran.`,
      ...prev
    ]);
    setNotificationsCount(n => n + 1);
  };

  const handleCancelAppointment = async (appId: string) => {
    const app = appointments.find(a => a.id === appId);
    if (!app) return;
    await updateAppointmentStatus(app, 'Cancelled');
    setNotifications(prev => [`Reservasi booking berhasil dibatalkan.`, ...prev]);
    setNotificationsCount(n => n + 1);
  };

  const handleLogout = () => {
    authLogout();
  };

  const handleTabChange = (tab: string) => {
    setCurrentTab(tab);
  };

  useEffect(() => {
    if (currentTab === 'dashboard' && isLoggedIn) {
      refetchDashboard();
    }
  }, [currentTab, isLoggedIn]);

  // Helper title strings
  const getTabTitle = () => {
    switch(currentTab) {
      case 'dashboard': return 'Dashboard';
      case 'pos': return 'Terminal POS';
      case 'walkin': return 'Antrean Walk-in';
      case 'history': return 'Riwayat Transaksi';
      case 'customers': return 'Pelanggan';
      case 'catalog': return 'Katalog Layanan';
      case 'appointments': return 'Janji Temu';
      case 'users': return 'Staf & Kapster';
      case 'settings': return 'Pengaturan';
      default: return 'Cakepin Barbershop';
    }
  };

  const activeWalkInCount = useMemo(
    () => walkInTickets.filter(t => t.status !== 'Selesai').length,
    [walkInTickets]
  );

  if (isCheckingAuth) {
    return <div className="min-h-screen flex items-center justify-center bg-background text-primary font-bold">Verifikasi Sesi Login...</div>;
  }

  if (!isLoggedIn) {
    return (
      <LoginView
        onLogin={async (email, password) => {
          const result = await handleLogin(email, password);
          if (result.success) {
            setHardFailure(null);
            setSoftAlert(null);
            setCurrentTab('pos');
          }
          return result;
        }}
      />
    );
  }

  return (
    <div className="bg-[#121212] text-[#121212] font-sans antialiased overflow-hidden flex h-screen w-screen leading-relaxed lg:p-2.5 lg:gap-2.5">
      
      {/* SideNavBar Menu (Desktop > 1024px) */}
      {!isMobile && (
        <Sidebar 
          currentTab={currentTab} 
          onTabChange={handleTabChange} 
          onLogout={handleLogout} 
          userRole={userRole}
          currentUser={currentUser}
          activeBranchLabel={userRole === 'Owner/Manager' && selectedTenantId === 'all' ? 'Semua Cabang' : activeBranch.shortName}
          walkInCount={activeWalkInCount}
          pendingSyncCount={pendingSyncCount}
          isCollapsed={isSidebarCollapsed}
        />
      )}

      {/* Main Content Workspace viewport */}
      <main className={`${isMobile ? 'rounded-none' : 'rounded-3xl'} flex-1 flex flex-col h-full bg-[#F6F1EA] relative overflow-hidden min-w-0`}>
        
        {hardFailure && (
          <div className="bg-red-700 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none z-20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-white flex-shrink-0 animate-bounce" />
              <span>
                CRITICAL SYSTEM HARD FAILURE: {hardFailure.reason || hardFailure.message || 'System corruption or queue overflow detected. Operations frozen.'}
              </span>
            </div>
            <button
              onClick={() => setHardFailure(null)}
              className="bg-white text-red-800 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-red-50 uppercase tracking-widest cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {softAlert && (
          <div className="bg-amber-600 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none z-20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-white flex-shrink-0" />
              <span>
                SYSTEM WARNING: {softAlert.reason || softAlert.message || 'Minor transaction mismatch or queue limit warning.'}
              </span>
            </div>
            <button
              onClick={() => setSoftAlert(null)}
              className="bg-white text-amber-800 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-amber-50 uppercase tracking-widest cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {syncEngineState?.frozen && (
          <div className="bg-red-900 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none z-20">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-white flex-shrink-0" />
              <span>
                SYNC ENGINE FROZEN: {syncEngineState.reason || 'Sync engine has been locked due to safety anomaly check.'}
              </span>
            </div>
            {userRole === 'Owner/Manager' ? (
              <button
                onClick={async () => {
                  const { resumeSyncEngine } = await import('./utils/controlPlane');
                  try {
                    await resumeSyncEngine(currentUser);
                    setSyncEngineState(null);
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
                className="bg-white text-red-950 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-red-50 uppercase tracking-widest cursor-pointer"
              >
                Resume Engine
              </button>
            ) : (
              <span className="text-[10px] opacity-75 italic">Only Owner/Manager can resume</span>
            )}
          </div>
        )}

        {quarantinedCount > 0 && (
          <div className="bg-red-600 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none anim-pulse z-20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-white flex-shrink-0 animate-bounce" />
              <span>⚠ PERINGATAN: Terdapat {quarantinedCount} transaksi terisolasi (Quarantine) yang gagal disinkronkan ke server. Hubungi Tim IT segera!</span>
            </div>
            <button
              onClick={() => setCurrentTab('settings')}
              className="bg-white text-red-700 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-red-50 uppercase tracking-widest cursor-pointer"
            >
              Buka Pengaturan IT
            </button>
          </div>
        )}

        {/* Floating Pill Navbar */}
        <header className="absolute top-0 inset-x-0 px-4 sm:px-5 pt-2.5 pointer-events-none z-20">
          <div className="pointer-events-auto relative max-w-[1600px] mx-auto w-full bg-white/95 backdrop-blur-md border border-[#E4DDD3] rounded-full p-1 shadow-xs flex items-center justify-between gap-2 sm:gap-3">
            
            {/* Left: Sidebar Toggle (Desktop) OR Brand Logo (Mobile/Tablet Portrait) + Page Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              {!isMobile ? (
                <button
                  type="button"
                  onClick={toggleSidebarCollapse}
                  aria-label={isSidebarCollapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
                  aria-expanded={!isSidebarCollapsed}
                  title={isSidebarCollapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
                  className="w-9 h-9 rounded-full bg-[#121212] text-[#F6F1EA] flex items-center justify-center flex-shrink-0 cursor-pointer hover:bg-[#262626] transition-colors"
                >
                  {isSidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                </button>
              ) : (
                <div className="fidelity-media-slot w-9 h-9 rounded-full flex-shrink-0 border border-[#E4DDD3] bg-[#F6F1EA] overflow-hidden" data-slot-label="CKPN">
                  <img
                    src="/white.png"
                    alt="Logo Cakepin"
                    width={36}
                    height={36}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="min-w-0 flex items-baseline gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-[#121212] truncate">
                  {getTabTitle()}
                </span>
                <span className="text-[11px] font-semibold text-[#6F6A63] hidden md:inline truncate">
                  · {userRole === 'Owner/Manager' && selectedTenantId === 'all' ? 'Cakepin (Semua Cabang)' : activeBranch.name}
                </span>
              </div>
            </div>

            {/* Right: Fidelity Switcher + Owner Branch Switcher + Search + Notification Bell + Profile Icon */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <FidelitySwitcher />

              {userRole === 'Owner/Manager' && (
                <div className="hidden sm:flex items-center bg-[#F6F1EA] border border-[#E4DDD3] rounded-full pl-3 pr-2 h-9 gap-1.5">
                  <Building2 aria-hidden="true" className="w-3.5 h-3.5 text-[#6E8874] shrink-0" />
                  <select
                    aria-label="Filter Cabang Owner"
                    value={selectedTenantId}
                    onChange={(e) => handleTenantChange(e.target.value)}
                    className="bg-transparent text-xs font-bold text-[#121212] focus:outline-none cursor-pointer pr-1 max-w-[165px] truncate"
                  >
                    <option value="all">Semua Cabang ({DEFAULT_TENANT_BRANCHES.length})</option>
                    {DEFAULT_TENANT_BRANCHES.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Quick POS Search Shortcut */}
              {userRole !== 'Terapis' && (
                <button
                  type="button"
                  onClick={() => setCurrentTab('pos')}
                  className="hidden xl:flex items-center gap-2 bg-[#F6F1EA] hover:bg-[#EFE8DE] text-[#6F6A63] hover:text-[#121212] rounded-full px-3.5 h-9 w-48 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Search aria-hidden="true" className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">Cari layanan di POS...</span>
                </button>
              )}

              {/* Notification Bell Pill */}
              <button 
                type="button"
                onClick={() => {
                  const nextOpen = !isNotificationOpen;
                  setIsNotificationOpen(nextOpen);
                  if (nextOpen) {
                    setIsProfileOpen(false);
                    if (notificationsCount > 0) setNotificationsCount(0);
                  }
                }}
                className={`w-9 h-9 border transition-colors rounded-full relative cursor-pointer flex items-center justify-center ${
                  isNotificationOpen
                    ? 'bg-[#121212] text-[#F6F1EA] border-[#121212]'
                    : 'bg-[#F6F1EA] border-[#E4DDD3] text-[#121212] hover:bg-[#F2C9B8]/60'
                }`}
                title="Notifikasi Sistem"
                aria-expanded={isNotificationOpen}
                aria-label="Notifikasi Sistem"
              >
                <Bell aria-hidden="true" className="w-4 h-4" />
                {notificationsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 bg-[#F2C9B8] text-[#121212] border border-[#121212] text-[9px] font-extrabold rounded-full flex items-center justify-center tabular-nums">
                    {notificationsCount}
                  </span>
                )}
              </button>

              {/* Circular Profile Icon */}
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !isProfileOpen;
                  setIsProfileOpen(nextOpen);
                  if (nextOpen) setIsNotificationOpen(false);
                }}
                title={`${currentUser.nama_lengkap || currentUser.email} (${isOnline ? 'Sync Sehat / Online' : `Offline, ${pendingSyncCount} antrean`})`}
                aria-label="Menu Profil"
                aria-expanded={isProfileOpen}
                className="w-9 h-9 bg-[#121212] text-[#F6F1EA] hover:bg-[#262626] rounded-full flex items-center justify-center relative transition-colors cursor-pointer"
              >
                <User aria-hidden="true" className="w-4 h-4 text-[#F2C9B8]" />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                    isOnline ? 'bg-[#6E8874]' : 'bg-amber-500'
                  }`}
                />
              </button>
            </div>

            {/* Notification Dropdown — Flush Right with Navbar */}
            {isNotificationOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsNotificationOpen(false)}
                />
                <div className="absolute right-0 top-full mt-2.5 w-80 max-w-full bg-white border border-[#E5E5E5] rounded-3xl shadow-2xl z-50 overflow-hidden anim-fade-in">
                  <div className="px-5 py-3.5 border-b border-[#EEEEEE] flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#000000] flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5" />
                      Notifikasi
                    </span>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifications([]);
                          setNotificationsCount(0);
                        }}
                        className="text-[11px] font-bold text-zinc-500 hover:text-[#000000] cursor-pointer"
                      >
                        Bersihkan
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-[#EEEEEE]">
                    {notifications.length > 0 ? (
                      notifications.slice(0, 6).map((notif, index) => (
                        <div key={index} className="px-5 py-3.5 hover:bg-[#EEEEEE]/50 transition-colors">
                          <p className="text-xs font-medium text-[#000000] leading-relaxed">{notif}</p>
                        </div>
                      ))
                    ) : (
                      <div className="px-5 py-8 text-center">
                        <p className="text-xs font-bold text-zinc-500">Belum ada notifikasi baru</p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Profile Dropdown — Flush Right with Navbar */}
            {isProfileOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsProfileOpen(false)}
                />
                <div className="absolute right-0 top-full mt-2.5 w-64 max-w-full bg-white border border-[#E5E5E5] rounded-3xl shadow-2xl z-50 overflow-hidden anim-fade-in">
                  {/* User Info Header */}
                  <div className="px-5 py-4 border-b border-[#EEEEEE] bg-[#EEEEEE]/40">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#000000] text-[#E6E2D3] flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-[#000000] truncate">
                          {currentUser.nama_lengkap || currentUser.email}
                        </p>
                        <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider truncate">
                          {currentUser.role}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold">
                      {isOnline ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                          <span className="text-green-700">Supabase Connected</span>
                        </>
                      ) : (
                        <>
                          <CloudOff className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                          <span className="text-red-600">Offline ({pendingSyncCount} antrean)</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentTab('settings');
                        setIsProfileOpen(false);
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-2xl text-xs font-bold text-[#000000] hover:bg-[#EEEEEE] flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <Settings className="w-4 h-4 text-zinc-600" />
                      <span>Pengaturan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        handleLogout();
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-2xl text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sistem Keluar</span>
                    </button>
                  </div>
                </div>
              </>
            )}

          </div>
        </header>

        {/* Dynamic Inner Tab Viewport Router block */}
        <div className="flex-grow px-4 sm:px-5 pt-[66px] sm:pt-[68px] overflow-y-auto overflow-x-hidden max-w-[1600px] mx-auto w-full pb-24 lg:pb-8">
          <FidelityModeBanner className="mb-3" />

          {currentTab === 'dashboard' && (
            userRole !== 'Terapis' ? (
              <Suspense fallback={<DashboardSkeleton />}>
                <DashboardView 
                  userRole={userRole}
                  syncStatus={syncStatus} 
                  queueCount={pendingSyncCount} 
                  totalSalesToday={totalSalesToday}
                  successTransactionsCount={successTransactionsCount}
                  yesterdaySales={yesterdaySales}
                  yesterdayTransactionsCount={yesterdayTransactionsCount}
                  guestRatio={guestRatio}
                  topServices={topServices}
                  activityData={activityData}
                  averageTicketSize={averageTicketSize}
                  paymentMethodSplits={paymentMethodSplits}
                  membershipTierCounts={membershipTierCounts}
                  shiftSummary={shiftSummary}
                  bookingStats={bookingStats}
                  systemDiagnostics={systemDiagnostics}
                  safeModeViewModel={safeModeViewModel}
                  isOnline={isOnline}
                  isAuthReady={isAuthReady}
                  currentUserId={currentUser?.id}
                  therapists={therapists}
                  hybridRevenue={hybridRevenue}
                  selectedTenantId={selectedTenantId}
                  onTenantChange={handleTenantChange}
                  branches={DEFAULT_TENANT_BRANCHES}
                  activeBranch={activeBranch}
                />
              </Suspense>
            ) : (
              <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <Lock className="w-12 h-12 text-[#000000] mx-auto" />
                <h3 className="text-base font-semibold text-[#000000]">Akses Dashboard Dibatasi</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed font-normal">
                  Sesuai kebijakan keamanan Row-Level Security (RLS) di database Supabase cloud, staf berstatus <strong className="font-semibold">Terapis</strong> tidak diizinkan membaca data finansial atau analitik transaksi bulanan.
                </p>
                <p className="text-xs text-primary font-mono bg-secondary-container py-1.5 px-3 rounded-lg inline-block">
                  POLICY "get_current_user_role() = 'Owner/Manager'"
                </p>
              </div>
            )
          )}
          
          {currentTab === 'pos' && (
            userRole !== 'Terapis' ? (
              <POSTerminalView 
                treatments={treatments.filter(t => t.is_active !== false)} 
                therapists={therapists}
                onAddTransaction={handleNewTransaction}
                customers={customers}
                isOnline={isOnline}
                onRefreshQueues={loadQueueCounts}
                preFilledCart={posDraft}
                onClearPreFilledCart={() => setPosDraft(null)}
                discounts={discounts}
                currentUser={currentUser}
                isAuthReady={isAuthReady}
                offlineQueue={offlineQueue}
                isMobile={isMobile}
                activeBranch={activeBranch}
                cashierDiscountLimit={cashierDiscountLimit}
              />
            ) : (
              <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <Lock className="w-12 h-12 text-[#000000] mx-auto" />
                <h3 className="text-base font-semibold text-[#000000]">Terminal Kasir (POS) Terkunci</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed font-normal">
                  Hanya staf dengan peran <strong className="font-semibold">Owner/Manager</strong> atau <strong className="font-semibold">Kasir/Front Desk</strong> yang diijinkan untuk mengoperasikan kasir dan memisahkan transaksi.
                </p>
                <div className="border border-outline-variant rounded-lg p-3 bg-surface-container text-left text-xs space-y-1">
                  <span className="font-semibold text-on-surface">Tips untuk Penguji (QA):</span>
                  <p className="font-normal text-on-surface-variant">Silakan ubah pilihan <strong className="font-semibold">"Role: Terapis"</strong> di header atas menjadi <strong className="font-semibold">"Kasir/Front Desk"</strong> untuk membuka akses terminal ini.</p>
                </div>
              </div>
            )
          )}
 
          {currentTab === 'walkin' && (
            <Suspense fallback={
              <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <div className="w-8 h-8 border-4 border-[#000000] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-on-surface-variant font-semibold">Memuat Antrean Walk-in...</p>
              </div>
            }>
              <WalkInQueueView
                tickets={walkInTickets}
                therapists={therapists}
                treatments={treatments}
                onAddTicket={handleAddWalkInTicket}
                onUpdateStatus={handleUpdateWalkInStatus}
                onRemoveTicket={handleRemoveWalkInTicket}
                onClearDone={handleClearDoneWalkIn}
                onSettleWalkIn={handleSettleWalkIn}
              />
            </Suspense>
          )}

          {currentTab === 'history' && userRole !== 'Terapis' && (
            <Suspense fallback={
              <div className="bg-white border border-[#E5E5E5] rounded-3xl p-8 text-center space-y-4 max-w-lg mx-auto">
                <div className="w-8 h-8 border-4 border-[#000000] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-zinc-500 font-semibold">Memuat Riwayat Transaksi...</p>
              </div>
            }>
              <TransactionHistoryView
                treatments={treatments}
                therapists={therapists}
                customers={customers}
                discounts={discounts}
                currentUser={currentUser}
                isOnline={isOnline}
                isAuthReady={isAuthReady}
              />
            </Suspense>
          )}

          {currentTab === 'customers' && (
            <Suspense fallback={<CustomerDBSkeleton />}>
              <CustomerDBView 
                customers={customers} 
                onAddCustomer={handleAddCustomer} 
                onEditCustomer={handleEditCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                userRole={userRole}
              />
            </Suspense>
          )}
 
          {currentTab === 'catalog' && (
            <Suspense fallback={
              <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <div className="w-8 h-8 border-4 border-[#000000] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-on-surface-variant font-semibold">Memuat Layanan...</p>
              </div>
            }>
              <ServiceCatalogView 
                treatments={treatments} 
                onAddTreatment={handleAddTreatment} 
                onUpdateTreatment={handleUpdateTreatment}
                onDeleteTreatment={handleDeleteTreatment} 
                userRole={userRole}
              />
            </Suspense>
          )}
 
          {currentTab === 'appointments' && (
            <Suspense fallback={
              <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <div className="w-8 h-8 border-4 border-[#000000] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-on-surface-variant font-semibold">Memuat Jadwal Booking...</p>
              </div>
            }>
              <AppointmentsView 
                appointments={appointments} 
                customers={customers}
                treatments={treatments}
                therapistList={therapists}
                onAddAppointment={handleAddAppointment}
                onSettleAppointment={handleSettleAppointment}
                onCancelAppointment={handleCancelAppointment}
                userRole={userRole}
              />
            </Suspense>
          )}
 
          {currentTab === 'users' && (
            userRole === 'Owner/Manager' ? (
              <Suspense fallback={
                <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                  <div className="w-8 h-8 border-4 border-[#000000] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-on-surface-variant font-semibold">Memuat Manajemen Staf...</p>
                </div>
              }>
                <UserManagementView 
                  therapists={therapists}
                  onAddTherapist={handleAddTherapist}
                  onUpdateTherapist={handleUpdateTherapist}
                  isOnline={isOnline}
                />
              </Suspense>
            ) : (
              <div className="bg-white border border-[#D4D4D4] rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <Lock className="w-12 h-12 text-[#000000] mx-auto" />
                <h3 className="text-base font-semibold text-[#000000]">Akses Dibatasi</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed font-normal">
                  Hanya pengguna dengan peran <strong className="font-semibold">Owner/Manager</strong> yang diizinkan untuk mengelola akun staff.
                </p>
              </div>
            )
          )}

          {currentTab === 'settings' && (
            <div className="space-y-5 font-sans anim-fade-in" id="settings-tab">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                <div>
                  <p className="text-xs font-medium text-zinc-500">Konfigurasi &amp; Preferensi</p>
                  <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#000000] tracking-tight leading-tight mt-0.5">
                    Pengaturan
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full px-3.5 min-h-[40px] text-xs font-bold border bg-white border-[#E5E5E5] text-[#000000]">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500' : 'bg-red-500 animate-pulse'}`} />
                    <span>{isOnline ? `Online · ${pendingSyncCount} Antrean` : `Offline · ${pendingSyncCount} Antrean`}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6 border-b border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('umum')}
                  className={`pb-2.5 text-xs transition-colors cursor-pointer border-b-2 -mb-px ${
                    settingsSubTab === 'umum'
                      ? 'border-[#000000] text-[#000000] font-bold'
                      : 'border-transparent text-zinc-500 font-semibold hover:text-[#000000]'
                  }`}
                >
                  Umum
                </button>
                {userRole === 'Owner/Manager' && (
                  <button
                    type="button"
                    onClick={() => setSettingsSubTab('antrean')}
                    className={`pb-2.5 text-xs transition-colors cursor-pointer border-b-2 -mb-px flex items-center gap-1.5 ${
                      settingsSubTab === 'antrean'
                        ? 'border-[#000000] text-[#000000] font-bold'
                        : 'border-transparent text-zinc-500 font-semibold hover:text-[#000000]'
                    }`}
                  >
                    <span>Antrean &amp; Sinkronisasi</span>
                    {pendingSyncCount > 0 && (
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#E6E2D3] text-[#000000]">
                        {pendingSyncCount}
                      </span>
                    )}
                  </button>
                )}
              </div>

              {settingsSubTab === 'umum' || userRole !== 'Owner/Manager' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-7 space-y-4">
                    <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] space-y-4">
                      <div className="flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full bg-[#6E8874]" />
                        <h3 className="text-sm font-bold text-[#121212]">Profil Outlet &amp; Lisensi Cabang</h3>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <span className="block text-xs font-semibold text-[#6F6A63] mb-1.5">Nama Cabang Aktif</span>
                          <div className="bg-[#F6F1EA] border border-[#E4DDD3] rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[#121212]">
                            {activeBranch.name}
                          </div>
                        </div>
                        <div>
                          <span className="block text-xs font-semibold text-[#6F6A63] mb-1.5">ID Perangkat Kasir</span>
                          <div className="bg-[#F6F1EA] border border-[#E4DDD3] rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[#121212] font-mono">
                            {activeBranch.deviceId}
                          </div>
                        </div>
                        <div>
                          <span className="block text-xs font-semibold text-[#6F6A63] mb-1.5">Lisensi Kasir (Sekali Bayar)</span>
                          <div className="bg-[#F6F1EA] border border-[#E4DDD3] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#121212] tabular-nums">{activeBranch.cashierLicense.priceLabel}</span>
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#6E8874]/15 text-[#2F6F4E]">
                              {activeBranch.cashierLicense.status}
                            </span>
                          </div>
                        </div>
                        <div>
                          <span className="block text-xs font-semibold text-[#6F6A63] mb-1.5">Paket Owner (Cloud Sync)</span>
                          <div className="bg-[#F6F1EA] border border-[#E4DDD3] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#121212] tabular-nums">{activeBranch.ownerPackage.priceLabel}</span>
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F2C9B8]/60 text-[#121212] tabular-nums">
                              s.d. {activeBranch.ownerPackage.expiresAt}
                            </span>
                          </div>
                        </div>
                      </div>

                      {userRole === 'Owner/Manager' && (
                        <div className="pt-2 border-t border-[#F0EAE1] space-y-2">
                          <label htmlFor="cashier-discount-limit" className="block text-xs font-bold text-[#121212]">
                            Plafon Diskon Kasir Tanpa PIN Owner (Rp)
                          </label>
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              id="cashier-discount-limit"
                              type="number"
                              min={0}
                              step={5000}
                              value={discountLimitInput}
                              onChange={(e) => setDiscountLimitInput(e.target.value)}
                              className="flex-1 min-h-[44px] bg-[#F6F1EA] border border-[#E4DDD3] rounded-xl px-3.5 text-xs font-bold text-[#121212] tabular-nums focus:outline-none focus:border-[#121212] focus:bg-white"
                            />
                            <button
                              type="button"
                              onClick={handleSaveDiscountLimit}
                              className="min-h-[44px] px-4 rounded-xl bg-[#121212] text-[#F6F1EA] hover:bg-[#262626] text-xs font-bold cursor-pointer transition-colors"
                            >
                              Simpan Plafon
                            </button>
                          </div>
                          <p className="text-[11px] text-[#6F6A63]">
                            Saat ini: <strong className="text-[#121212] tabular-nums">Rp {cashierDiscountLimit.toLocaleString('id-ID')}</strong>. Diskon di atas batas ini wajib otorisasi PIN Owner dan alasan.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="bg-white rounded-3xl p-5 border border-[#E4DDD3] space-y-3">
                      <div className="flex items-center gap-2">
                        <HardDrive aria-hidden="true" className="w-4 h-4 text-[#6E8874]" />
                        <h3 className="text-sm font-bold text-[#121212]">Backup &amp; Restore Lokal (.db) &amp; Privasi UU PDP</h3>
                      </div>

                      <FidelityAnnotation
                        epic="E6/E7/E8"
                        screen="W-04"
                        lowfiLabel="Backup .db SD Card + unbind-device + Retensi 90h + UU PDP"
                        midfiNote="Jika Paket Owner kedaluwarsa (SUBSCRIPTION_EXPIRED), kasir tetap offline-first & data cloud dipertahankan 90 hari; pindah tablet via unbind-device."
                      />

                      {backupFeedback && (
                        <div
                          className={`p-3 rounded-2xl text-xs font-semibold border ${
                            backupFeedback.type === 'success'
                              ? 'bg-[#6E8874]/10 border-[#6E8874]/30 text-[#2F6F4E]'
                              : 'bg-red-50 border-red-200 text-red-700'
                          }`}
                        >
                          {backupFeedback.message}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleExportLocalBackup}
                          className="min-h-[46px] px-4 rounded-2xl bg-[#121212] text-[#F6F1EA] hover:bg-[#262626] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Download aria-hidden="true" className="w-4 h-4" />
                          <span>Unduh Backup Lokal (.db.json)</span>
                        </button>
                        <label className="min-h-[46px] px-4 rounded-2xl bg-[#F6F1EA] border border-[#E4DDD3] hover:border-[#121212] text-[#121212] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                          <Upload aria-hidden="true" className="w-4 h-4" />
                          <span>Restore File Backup</span>
                          <input
                            type="file"
                            accept=".json,.db.json"
                            onChange={handleRestoreBackupFile}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      <div className="bg-[#F6F1EA] border border-[#E4DDD3] rounded-2xl p-3.5 flex items-start gap-2.5">
                        <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#6E8874] shrink-0 mt-0.5" />
                        <div className="text-[11px] text-[#4A4640] leading-relaxed">
                          <p className="font-bold text-[#121212]">Kepatuhan Privasi UU PDP &amp; Retensi 90 Hari</p>
                          <p className="mt-0.5">
                            Data pelanggan dilengkapi persetujuan privasi (UU PDP) dan hak anonimisasi. Data cloud tetap disimpan hingga {activeBranch.ownerPackage.cloudRetentionDays} hari jika Paket Owner berhenti. Karya {CAKEPIN_MAKER}.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="w-0.5 h-3.5 rounded-full bg-[#000000]" />
                        <h3 className="text-sm font-bold text-[#000000]">Preferensi Operasional</h3>
                      </div>

                      <div className="divide-y divide-[#EEEEEE]">
                        <div className="py-3.5 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-bold text-[#000000]">Mode Koneksi Langsung (Online)</p>
                            <p className="text-[11px] font-medium text-zinc-500 mt-0.5">Kirim transaksi langsung ke cloud tanpa antrean offline.</p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isOnline}
                            aria-label="Mode koneksi langsung"
                            onClick={() => setIsOnline(!isOnline)}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                              isOnline ? 'bg-emerald-500' : 'bg-zinc-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                                isOnline ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="py-3.5 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-bold text-[#000000]">Sinkronisasi Antrean Lokal</p>
                            <p className="text-[11px] font-medium text-zinc-500 mt-0.5">
                              {pendingSyncCount > 0 ? `${pendingSyncCount} transaksi siap dikirim ke server.` : 'Semua data sudah tersinkron.'}
                            </p>
                          </div>
                          {!isOnline ? (
                            <button
                              type="button"
                              onClick={() => setIsOnline(true)}
                              className="min-h-[40px] px-4 py-2 rounded-full border border-[#E5E5E5] bg-white hover:bg-[#EEEEEE] text-xs font-bold text-[#000000] flex items-center gap-1.5 cursor-pointer flex-shrink-0 transition-colors"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              Sinkronkan
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#E6E2D3] text-[#000000] flex-shrink-0">
                              Otomatis
                            </span>
                          )}
                        </div>

                        <div className="py-3.5 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-bold text-[#000000]">Aplikasi Desktop &amp; Mobile (PWA)</p>
                            <p className="text-[11px] font-medium text-zinc-500 mt-0.5">
                              {installed
                                ? 'Berjalan dalam mode aplikasi standalone.'
                                : showIOSPrompt
                                  ? 'Safari iOS: Bagikan lalu Tambahkan ke Layar Utama.'
                                  : 'Pasang di perangkat untuk akses lebih cepat.'}
                            </p>
                          </div>
                          {installed ? (
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                              Terpasang
                            </span>
                          ) : isInstallable ? (
                            <button
                              type="button"
                              onClick={installApp}
                              className="min-h-[40px] px-4 py-2 rounded-full bg-[#000000] text-white hover:opacity-90 text-xs font-bold flex items-center gap-1.5 cursor-pointer flex-shrink-0 transition-opacity"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Pasang
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#EEEEEE] text-zinc-600 flex-shrink-0">
                              Didukung
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-4">
                    <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="w-0.5 h-3.5 rounded-full bg-[#000000]" />
                        <h3 className="text-sm font-bold text-[#000000]">Layanan &amp; Integrasi</h3>
                      </div>

                      <div className="divide-y divide-[#EEEEEE]">
                        <div className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#EEEEEE] flex items-center justify-center shrink-0">
                              {isOnline ? <Wifi className="w-4 h-4 text-[#000000]" /> : <CloudOff className="w-4 h-4 text-zinc-500" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#000000] truncate">Supabase Cloud</p>
                              <p className="text-[11px] font-medium text-zinc-500 truncate">Sinkronisasi data &amp; transaksi</p>
                            </div>
                          </div>
                          <span className={`text-[11px] font-bold px-3 py-1 rounded-full flex-shrink-0 ${
                            isOnline
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}>
                            {isOnline ? 'Terhubung' : 'Offline'}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#EEEEEE] flex items-center justify-center shrink-0">
                              <Database className="w-4 h-4 text-[#000000]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#000000] truncate">IndexedDB Lokal</p>
                              <p className="text-[11px] font-medium text-zinc-500 truncate">Penyimpanan aman saat offline</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                            Aktif
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#EEEEEE] flex items-center justify-center shrink-0">
                              <Smartphone className="w-4 h-4 text-[#000000]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#000000] truncate">Mode Aplikasi (PWA)</p>
                              <p className="text-[11px] font-medium text-zinc-500 truncate">Akses cepat di desktop &amp; HP</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#EEEEEE] text-zinc-600 flex-shrink-0">
                            {installed ? 'Terpasang' : 'Siap'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="w-0.5 h-3.5 rounded-full bg-[#000000]" />
                        <h3 className="text-sm font-bold text-[#000000]">Kategori Keanggotaan</h3>
                      </div>

                      <div className="divide-y divide-[#EEEEEE]">
                        <div className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#EEEEEE] flex items-center justify-center text-xs font-extrabold text-[#000000] shrink-0">
                              S
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#000000]">Silver</p>
                              <p className="text-[11px] font-medium text-zinc-500 truncate">Pelanggan baru (tanpa minimal)</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#EEEEEE] text-zinc-600 flex-shrink-0">
                            Dasar
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#E6E2D3] flex items-center justify-center text-xs font-extrabold text-[#000000] shrink-0">
                              G
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#000000]">Gold</p>
                              <p className="text-[11px] font-medium text-zinc-500 truncate">Belanja &gt; Rp 2 jt atau &gt; 10x</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#E6E2D3] text-[#000000] flex-shrink-0">
                            Menengah
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#000000] flex items-center justify-center text-xs font-extrabold text-white shrink-0">
                              P
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#000000]">Platinum</p>
                              <p className="text-[11px] font-medium text-zinc-500 truncate">Belanja &gt; Rp 5 jt atau &gt; 25x</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#000000] text-white flex-shrink-0">
                            VIP
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <Suspense fallback={
                  <div className="bg-white rounded-3xl p-6 border border-[#E5E5E5] text-center space-y-3">
                    <div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-zinc-500 font-semibold">Memuat antrean...</p>
                  </div>
                }>
                  <QueueInspector userRole={userRole} />
                </Suspense>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Receipts Secure Viewer Modal */}
      {isReceiptModalOpen && activeReceiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#000000]/60 backdrop-blur-sm" onClick={() => setIsReceiptModalOpen(false)} />
          <div className="relative bg-white border border-[#D4D4D4] max-w-lg w-full rounded-2xl p-6 shadow-2xl overflow-hidden anim-zoom-in">
            <div className="flex justify-between items-center pb-3 border-b border-[#D4D4D4]/60">
              <h3 className="text-sm font-semibold text-[#000000] uppercase tracking-wider font-display">Bukti Pembayaran Terverifikasi</h3>
              <button onClick={() => setIsReceiptModalOpen(false)} className="text-zinc-400 hover:text-zinc-600 font-bold">
                ✕
              </button>
            </div>
            <div className="fidelity-media-slot mt-4 border border-outline-variant bg-slate-50 rounded-xl overflow-hidden max-h-[60vh] flex items-center justify-center" data-slot-label="BUKTI BAYAR">
              <img src={activeReceiptUrl} alt="Secure Receipt" className="object-contain w-full h-full max-h-[50vh]" referrerPolicy="no-referrer" />
            </div>
            <div className="mt-4 flex justify-between items-center text-xs text-on-surface-variant font-medium">
              <span>🔒 Signed URL Aktif (Kedaluwarsa 30 Menit)</span>
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="bg-[#000000] text-white font-bold px-4 py-2 rounded-lg text-xs hover:opacity-90 cursor-pointer"
              >
                Tutup Viewer
              </button>
            </div>
          </div>
        </div>
      )}
      {isMobile && (
        <nav aria-label="Navigasi Mobile" className="fixed bottom-0 left-0 right-0 min-h-[68px] bg-[#121212] text-[#F6F1EA] border-t border-white/10 flex justify-around items-center z-40 shadow-2xl px-2 py-1.5">
          <button 
            type="button"
            onClick={() => { setCurrentTab('pos'); setIsMobileMenuOpen(false); }}
            className={`flex flex-col items-center justify-center flex-1 min-h-[48px] rounded-2xl transition-colors cursor-pointer ${currentTab === 'pos' && !isMobileMenuOpen ? 'bg-[#F6F1EA] text-[#121212] font-bold' : 'text-[#A8A29E] hover:text-white'}`}
          >
            <ShoppingBag aria-hidden="true" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">POS</span>
          </button>
          <button 
            type="button"
            onClick={() => { setCurrentTab('walkin'); setIsMobileMenuOpen(false); }}
            className={`flex flex-col items-center justify-center flex-1 min-h-[48px] rounded-2xl transition-colors cursor-pointer relative ${currentTab === 'walkin' && !isMobileMenuOpen ? 'bg-[#F6F1EA] text-[#121212] font-bold' : 'text-[#A8A29E] hover:text-white'}`}
          >
            <Scissors aria-hidden="true" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Antrean</span>
            {activeWalkInCount > 0 && (
              <span className="absolute top-1 right-3 min-w-[16px] h-4 px-1 bg-[#F2C9B8] text-[#121212] text-[9px] font-extrabold rounded-full flex items-center justify-center tabular-nums">
                {activeWalkInCount}
              </span>
            )}
          </button>
          <button 
            type="button"
            onClick={() => { setCurrentTab('customers'); setIsMobileMenuOpen(false); }}
            className={`flex flex-col items-center justify-center flex-1 min-h-[48px] rounded-2xl transition-colors cursor-pointer ${currentTab === 'customers' && !isMobileMenuOpen ? 'bg-[#F6F1EA] text-[#121212] font-bold' : 'text-[#A8A29E] hover:text-white'}`}
          >
            <Users aria-hidden="true" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Pelanggan</span>
          </button>
          <button 
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center flex-1 min-h-[48px] rounded-2xl transition-colors cursor-pointer ${isMobileMenuOpen ? 'bg-[#F6F1EA] text-[#121212] font-bold' : 'text-[#A8A29E] hover:text-white'}`}
          >
            <Menu aria-hidden="true" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Lainnya</span>
          </button>
        </nav>
      )}

      {/* Slide-over / Bottom Drawer Menu Lainnya */}
      {isMobile && isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="relative bg-white rounded-t-3xl p-6 shadow-2xl max-h-[80vh] overflow-y-auto space-y-5">
            <div className="flex justify-between items-center pb-3 border-b border-[#E4DDD3]">
              <div className="flex items-center gap-2.5">
                <div className="fidelity-media-slot w-9 h-9 rounded-xl overflow-hidden border border-[#E4DDD3]" data-slot-label="CKPN">
                  <img src="/white.png" alt="Logo Cakepin" width={36} height={36} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#121212] leading-tight">Cakepin</h3>
                  <p className="text-[11px] font-medium text-[#6F6A63]">{activeBranch.shortName}</p>
                </div>
              </div>
              <button type="button" aria-label="Tutup menu" onClick={() => setIsMobileMenuOpen(false)} className="min-w-[44px] min-h-[44px] rounded-full bg-[#F6F1EA] text-[#121212] font-bold flex items-center justify-center cursor-pointer">✕</button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6F6A63] block">Mode Tampilan Desain</span>
              <FidelitySwitcher variant="expanded" />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {userRole === 'Owner/Manager' && (
                <button 
                  onClick={() => { setCurrentTab('dashboard'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'dashboard' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
                >
                  <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
                  <span>Dashboard</span>
                </button>
              )}
              <button 
                onClick={() => { setCurrentTab('walkin'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'walkin' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
              >
                <Scissors className="w-4 h-4 flex-shrink-0" />
                <span>Antrean Walk-in</span>
              </button>
              {userRole !== 'Terapis' && (
                <button 
                  onClick={() => { setCurrentTab('history'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'history' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
                >
                  <Receipt className="w-4 h-4 flex-shrink-0" />
                  <span>Riwayat Transaksi</span>
                </button>
              )}
              <button 
                onClick={() => { setCurrentTab('appointments'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'appointments' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
              >
                <Calendar className="w-4 h-4 flex-shrink-0" />
                <span>Janji Temu</span>
              </button>
              <button 
                onClick={() => { setCurrentTab('catalog'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'catalog' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
              >
                <Bookmark className="w-4 h-4 flex-shrink-0" />
                <span>Katalog Layanan</span>
              </button>
              {userRole === 'Owner/Manager' && (
                <button 
                  onClick={() => { setCurrentTab('users'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'users' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
                >
                  <Users className="w-4 h-4 flex-shrink-0" />
                  <span>Staf &amp; Kapster</span>
                </button>
              )}
              <button 
                onClick={() => { setCurrentTab('settings'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 px-4 min-h-[52px] border rounded-2xl cursor-pointer ${currentTab === 'settings' ? 'bg-[#000000] border-[#000000] text-white font-bold' : 'border-zinc-200 text-[#000000] hover:bg-[#EEEEEE]'}`}
              >
                <Settings className="w-4 h-4 flex-shrink-0" />
                <span>Pengaturan</span>
              </button>
            </div>

            <div className="border-t border-[#EEEEEE] pt-4 flex flex-col gap-3">
              <button 
                onClick={() => { handleLogout(); setIsMobileMenuOpen(false); }}
                className="w-full min-h-[48px] bg-red-50 text-red-600 hover:bg-red-100 font-bold rounded-full text-xs flex justify-center items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sistem Keluar
              </button>
            </div>
          </div>
        </div>
      )}
      <UpdateNotificationBanner />
    </div>
  );
}
