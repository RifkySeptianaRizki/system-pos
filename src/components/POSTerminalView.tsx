import React, { useState, useEffect, useMemo, useRef } from 'react';
import { RefreshCw, Banknote, AlertCircle, ShoppingBag, ChevronRight } from 'lucide-react';
import { Treatment, CartItem, Customer, Discount, CashShift, OfflineTransaction, SystemUser, Therapist } from '../types';
import { safeAddToQueue, saveActiveShift, loadActiveShift, clearActiveShift, openSecureDB, updateQueuedTransactionCustomer, verifyOfflineCredential } from '../utils/storageEngine';
import { compressImage } from '../lib/imageCompressor';
import { getFlag } from '../utils/featureFlags';
import { canDeleteTransaction } from '../utils/accessControl';
import { hashPassword } from '../utils/crypto';
import { DEFAULT_CASHIER_DISCOUNT_LIMIT, DEFAULT_TENANT_BRANCHES, TenantBranch } from '../utils/tenantConfig';
import { FidelityAnnotation } from '../design-system/fidelity';

// Import newly refactored subcomponents
import ProductCatalog from './pos/ProductCatalog';
import CartPanel from './pos/CartPanel';
import CustomerSelector from './pos/CustomerSelector';
import ReceiptModal from './pos/ReceiptModal';

type PaymentMethod = 'Cash' | 'QRIS' | 'Bank Transfer';
type OfflineVerificationMode = 'sender' | 'photo';

interface POSTerminalViewProps {
  treatments: Treatment[];
  therapists?: Therapist[];
  onAddTransaction: (amount: number, updatedCustomersList: Customer[], appointmentId?: string, walkInTicketId?: string) => void;
  customers: Customer[];
  isOnline: boolean;
  onRefreshQueues: () => void;
  preFilledCart?: {
    customerId: string;
    treatmentId?: string;
    appointmentId?: string;
    therapistId?: string | null;
    therapistName?: string | null;
    walkInTicketId?: string;
  } | null;
  onClearPreFilledCart?: () => void;
  discounts: Discount[];
  currentUser?: SystemUser | {
    id: string;
    email: string;
    nama_lengkap: string;
    role?: SystemUser['role'];
  };
  isAuthReady: boolean;
  offlineQueue?: any[];
  isMobile?: boolean;
  activeBranch?: TenantBranch;
  cashierDiscountLimit?: number;
}

const MEANINGLESS_INPUTS = ['', '.', '-', 'test', 'xxx', 'asdf', '0', '00', 'n/a'];
function sanitizeCustomerInput(val: string): string | null {
  const trimmed = val.trim().toLowerCase();
  if (MEANINGLESS_INPUTS.includes(trimmed)) return null;
  if (trimmed.length < 2) return null;
  return val.trim();
}

export default function POSTerminalView({
  treatments,
  therapists = [],
  onAddTransaction,
  customers,
  isOnline,
  onRefreshQueues,
  preFilledCart,
  onClearPreFilledCart,
  discounts,
  currentUser,
  isAuthReady,
  offlineQueue = [],
  isMobile = false,
  activeBranch = DEFAULT_TENANT_BRANCHES[0],
  cashierDiscountLimit = DEFAULT_CASHIER_DISCOUNT_LIMIT,
}: POSTerminalViewProps) {
  const cleanCashierId = (currentUser?.id && currentUser.id !== 'undefined' && currentUser.id !== 'null' && currentUser.id.trim() !== '')
    ? currentUser.id
    : 'd0000000-0000-0000-0000-000000000001';

  const CHECKOUT_V2_ENABLED = getFlag('CHECKOUT_V2_ENABLED');
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [checkoutCustomerMode, setCheckoutCustomerMode] = useState<'fast' | 'customer'>('fast');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState('');

  // Checkout V2 Post-Checkout Capture Modal state
  const [isCustomerCaptureOpen, setIsCustomerCaptureOpen] = useState(false);
  const [captureName, setCaptureName] = useState('');
  const [captureWA, setCaptureWA] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [capturedCustomerName, setCapturedCustomerName] = useState('Walk-in Guest');

  // --- Catalog & Cart ---
  const [searchTerm, setSearchTerm] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const backup = sessionStorage.getItem('fsrms_emergency_cart_backup');
      if (backup) {
        const parsed = JSON.parse(backup);
        if (parsed.cart && parsed.cart.length > 0) return parsed.cart;
      }
    } catch (e) { }
    return [];
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(() => {
    try {
      const backup = sessionStorage.getItem('fsrms_emergency_cart_backup');
      if (backup) {
        const parsed = JSON.parse(backup);
        if (parsed.selectedCustomerId) {
          sessionStorage.removeItem('fsrms_emergency_cart_backup');
          return parsed.selectedCustomerId;
        }
      }
    } catch (e) { }
    return '00000000-0000-0000-0000-000000000000';
  });

  useEffect(() => {
    if (cart.length > 0) {
      sessionStorage.setItem('fsrms_emergency_cart_backup', JSON.stringify({
        cart,
        selectedCustomerId
      }));
    } else {
      sessionStorage.removeItem('fsrms_emergency_cart_backup');
    }
  }, [cart, selectedCustomerId]);

  const [activeAppointmentId, setActiveAppointmentId] = useState<string | undefined>(undefined);
  const [activeWalkInTicketId, setActiveWalkInTicketId] = useState<string | undefined>(undefined);

  // Double-submit guard & idempotent checkout session IDs
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const isSubmittingRef = useRef(false);
  const pendingCheckoutIdsRef = useRef<{ txId: string; sessionId: string } | null>(null);

  useEffect(() => {
    if (cart.length === 0) {
      pendingCheckoutIdsRef.current = null;
    }
  }, [cart.length]);

  // Void Flow States
  const [lastTransactionId, setLastTransactionId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);
  const [showVoidInput, setShowVoidInput] = useState(false);
  const [voidError, setVoidError] = useState('');
  const canDirectVoid = canDeleteTransaction(currentUser as SystemUser);

  // --- Shift / Cash Harian ---
  const [activeShift, setActiveShift] = useState<CashShift | null>(null);
  const [isShiftLoading, setIsShiftLoading] = useState(true);

  const [startingCashInput, setStartingCashInput] = useState('');
  const [operatorNameInput, setOperatorNameInput] = useState('');
  const [actualCashInput, setActualCashInput] = useState('');
  const [shiftExpensesTotal, setShiftExpensesTotal] = useState(0);
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);

  // Restore activeShift from IndexedDB
  useEffect(() => {
    const restoreShiftFromIDB = async () => {
      try {
        const restored = await loadActiveShift();
        if (restored) {
          setActiveShift(restored as CashShift);
        }
      } catch (err) {
        console.error('[ActiveShift] Failed to restore shift:', err);
      } finally {
        setIsShiftLoading(false);
      }
    };
    restoreShiftFromIDB();
  }, []);

  // Auto-fill operator name
  useEffect(() => {
    const name = currentUser?.nama_lengkap;
    if (name) {
      setOperatorNameInput((prev) => prev === '' ? name : prev);
    }
  }, [currentUser]);

  // Sync Shift state & recalculate expected_cash from shift transactions
  const fetchCashShifts = async () => {
    if (!isOnline || !activeShift?.id) return;
    try {
      const { supabase } = await import('../lib/supabaseClient');
      const { data, error } = await supabase
        .from('cash_shifts')
        .select('*')
        .eq('id', activeShift.id)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        const startingCash = Number(data.starting_cash) || 0;
        let onlineCashSum = 0;
        const { data: shiftTxs } = await supabase
          .from('transactions')
          .select('total_amount, payment_method, status')
          .eq('shift_id', activeShift.id)
          .eq('status', 'Done');

        if (Array.isArray(shiftTxs)) {
          onlineCashSum = shiftTxs
            .filter((t: any) => String(t.payment_method || '').toLowerCase() === 'cash')
            .reduce((sum: number, t: any) => sum + (Number(t.total_amount) || 0), 0);
        }

        const offlineCashSum = Array.isArray(offlineQueue)
          ? offlineQueue
              .filter(item =>
                item.type === 'CREATE_TRANSACTION' &&
                String(item.metadata?.payment_method || '').toLowerCase() === 'cash' &&
                (!item.metadata?.shift_id || item.metadata.shift_id === activeShift.id)
              )
              .reduce((sum, item) => sum + (Number(item.metadata?.total_amount) || 0), 0)
          : 0;

        // Fetch Petty Cash (cash_expenses) for this shift gracefully
        let expensesSum = 0;
        try {
          const { data: expRows, error: expErr } = await supabase
            .from('cash_expenses')
            .select('amount')
            .eq('shift_id', activeShift.id);
          if (!expErr && Array.isArray(expRows)) {
            expensesSum = expRows.reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
          }
        } catch {
          expensesSum = 0;
        }
        setShiftExpensesTotal(expensesSum);

        const mergedShift: CashShift = {
          ...(data as CashShift),
          expected_cash: Math.max(0, startingCash + onlineCashSum + offlineCashSum - expensesSum)
        };
        setActiveShift(mergedShift);
        await saveActiveShift(mergedShift);
      }
    } catch (err) {
      console.error('Failed to verify shift on server:', err);
    }
  };

  useEffect(() => {
    if (!isAuthReady) return;
    fetchCashShifts();
  }, [isAuthReady, activeShift?.id, isOnline]);

  useEffect(() => {
    const onShiftUpdated = () => {
      if (isAuthReady && activeShift?.id && isOnline) {
        fetchCashShifts();
      }
    };
    window.addEventListener('fenina-shift-updated', onShiftUpdated);
    return () => window.removeEventListener('fenina-shift-updated', onShiftUpdated);
  }, [isAuthReady, activeShift?.id, isOnline]);

  const isOperatorNameValid = operatorNameInput.trim().length >= 3;
  const isOpenShiftReady = startingCashInput !== '' && isOperatorNameValid && !!isAuthReady;

  const handleOpenShift = async () => {
    if (!isOpenShiftReady) return;
    const shiftId = crypto.randomUUID();
    const operatorName = operatorNameInput.trim();
    const startingCash = parseFloat(startingCashInput);

    const newShiftData: CashShift = {
      id: shiftId,
      cashier_id: cleanCashierId,
      operator_name: operatorName,
      starting_cash: isNaN(startingCash) ? 0 : startingCash,
      expected_cash: isNaN(startingCash) ? 0 : startingCash,
      status: 'Open',
      start_time: new Date().toISOString(),
    };

    setActiveShift(newShiftData);
    await saveActiveShift(newShiftData);

    const payload = {
      id: shiftId,
      cashier_id: cleanCashierId,
      operator_name: operatorName,
      starting_cash: newShiftData.starting_cash,
      expected_cash: newShiftData.expected_cash,
      status: 'Open',
      start_time: newShiftData.start_time
    };

    if (isOnline) {
      try {
        const { supabase } = await import('../lib/supabaseClient');
        const { error } = await supabase.from('cash_shifts').insert(payload);
        if (error) throw error;
      } catch (err: any) {
        console.error('Failed to open shift on server, queuing offline:', err);
        await safeAddToQueue({ type: 'CREATE_CASH_SHIFT', payload });
        onRefreshQueues();
      }
    } else {
      await safeAddToQueue({ type: 'CREATE_CASH_SHIFT', payload });
      onRefreshQueues();
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('shift-updated'));
    }
  };

  const handleCloseShift = async () => {
    if (!activeShift?.id || !actualCashInput || !isAuthReady) return;

    const actualCash = parseFloat(actualCashInput);
    const startingCash = Number(activeShift.starting_cash) || 0;
    let onlineCashSum = 0;
    let expensesSum = shiftExpensesTotal;

    if (isOnline) {
      try {
        const { supabase } = await import('../lib/supabaseClient');
        const { data: shiftTxs } = await supabase
          .from('transactions')
          .select('total_amount, payment_method, status')
          .eq('shift_id', activeShift.id)
          .eq('status', 'Done');

        if (Array.isArray(shiftTxs)) {
          onlineCashSum = shiftTxs
            .filter((t: any) => String(t.payment_method || '').toLowerCase() === 'cash')
            .reduce((sum: number, t: any) => sum + (Number(t.total_amount) || 0), 0);
        }

        const { data: expRows, error: expErr } = await supabase
          .from('cash_expenses')
          .select('amount')
          .eq('shift_id', activeShift.id);
        if (!expErr && Array.isArray(expRows)) {
          expensesSum = expRows.reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
        }
      } catch (err) {
        console.warn('Failed to fetch shift transactions for expected_cash:', err);
      }
    }

    const offlineCashSum = Array.isArray(offlineQueue)
      ? offlineQueue
          .filter(item =>
            item.type === 'CREATE_TRANSACTION' &&
            String(item.metadata?.payment_method || '').toLowerCase() === 'cash' &&
            (!item.metadata?.shift_id || item.metadata.shift_id === activeShift.id)
          )
          .reduce((sum, item) => sum + (Number(item.metadata?.total_amount) || 0), 0)
      : 0;

    const expectedCash = isOnline
      ? Math.max(0, startingCash + onlineCashSum + offlineCashSum - expensesSum)
      : Math.max(0, (Number(activeShift.expected_cash) || startingCash) - expensesSum);

    const payload = {
      id: activeShift.id,
      end_time: new Date().toISOString(),
      actual_cash: isNaN(actualCash) ? 0 : actualCash,
      expected_cash: isNaN(expectedCash) ? 0 : expectedCash,
      status: 'Closed'
    };

    if (isOnline) {
      try {
        const { supabase } = await import('../lib/supabaseClient');
        const { error } = await supabase
          .from('cash_shifts')
          .update({
            end_time: payload.end_time,
            actual_cash: payload.actual_cash,
            expected_cash: payload.expected_cash,
            status: 'Closed'
          })
          .eq('id', payload.id);

        if (error) throw error;
      } catch (err: any) {
        console.error('Failed to close shift, queuing offline:', err);
        await safeAddToQueue({ type: 'CLOSE_CASH_SHIFT', payload });
        onRefreshQueues();
      }
    } else {
      await safeAddToQueue({ type: 'CLOSE_CASH_SHIFT', payload });
      onRefreshQueues();
    }

    await clearActiveShift();
    setActiveShift(null);
    setOperatorNameInput('');
    setActualCashInput('');
    setShiftExpensesTotal(0);
    setIsCloseShiftModalOpen(false);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('shift-updated'));
    }
  };

  // Auto-fill draft transaction from appointment or walk-in queue
  useEffect(() => {
    if (preFilledCart) {
      const treatment = preFilledCart.treatmentId
        ? treatments.find((t) => t.id === preFilledCart.treatmentId)
        : undefined;
      if (treatment) {
        setCart([{
          treatment,
          quantity: 1,
          therapist_id: preFilledCart.therapistId || null,
          therapist_name: preFilledCart.therapistName || null
        }]);
      }
      if (preFilledCart.customerId) {
        setSelectedCustomerId(preFilledCart.customerId);
      }
      setActiveAppointmentId(preFilledCart.appointmentId);
      setActiveWalkInTicketId(preFilledCart.walkInTicketId);
      if (onClearPreFilledCart) {
        onClearPreFilledCart();
      }
    }
  }, [preFilledCart, treatments]);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [offlineVerificationMode, setOfflineVerificationMode] = useState<OfflineVerificationMode>('sender');
  const [senderName, setSenderName] = useState('');

  // Manual Discount (Rp / %) & Kapster Tip (separate from omset)
  const [manualDiscountType, setManualDiscountType] = useState<'fixed' | 'percentage'>('fixed');
  const [manualDiscountValue, setManualDiscountValue] = useState<string>('');
  const [discountNote, setDiscountNote] = useState<string>('');
  const [tipInput, setTipInput] = useState<string>('');

  // Image upload compression
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressedImageMeta, setCompressedImageMeta] = useState<{
    originalSizeKB: number;
    sizeKB: number;
    base64: string;
  } | null>(null);

  const [isCheckoutSuccessOpen, setIsCheckoutSuccessOpen] = useState(false);

  const fallbackCustomer: Customer = {
    id: '00000000-0000-0000-0000-000000000000',
    name: 'Walk-in Customer/Guest',
    phone: '000000000000',
    totalVisits: 0,
    joinDate: '',
    tier: 'Silver'
  };

  const activeCustomer = useMemo(() => {
    if (CHECKOUT_V2_ENABLED) {
      if (checkoutCustomerMode === 'fast') {
        return {
          id: '00000000-0000-0000-0000-000000000000',
          name: 'Tamu/Guest',
          phone: '',
          totalVisits: 0,
          joinDate: '',
          tier: 'Silver' as const
        };
      } else {
        const sanitizedPhone = sanitizeCustomerInput(customerPhoneInput);
        const matched = sanitizedPhone ? customers.find((c) => c.phone === sanitizedPhone) : null;
        if (matched) return matched;

        const sanitizedName = sanitizeCustomerInput(customerNameInput);
        return {
          id: '00000000-0000-0000-0000-000000000000',
          name: sanitizedName || 'Tamu/Guest',
          phone: sanitizedPhone || '',
          totalVisits: 0,
          joinDate: '',
          tier: 'Silver' as const
        };
      }
    }
    return customers.find((c) => c.id === selectedCustomerId) || customers[0] || fallbackCustomer;
  }, [CHECKOUT_V2_ENABLED, checkoutCustomerMode, customerPhoneInput, customerNameInput, customers, selectedCustomerId, fallbackCustomer]);

  const requiresOfflineVerification = !isOnline && paymentMethod !== 'Cash';

  const isOfflineVerificationSatisfied = useMemo(() => {
    if (!requiresOfflineVerification) return true;
    if (offlineVerificationMode === 'sender') return senderName.trim().length > 0;
    if (offlineVerificationMode === 'photo') return compressedImageMeta !== null;
    return false;
  }, [requiresOfflineVerification, offlineVerificationMode, senderName, compressedImageMeta]);

  const hasPendingClose = useMemo(() => {
    return Array.isArray(offlineQueue) && offlineQueue.some(item => item.type === 'CLOSE_CASH_SHIFT');
  }, [offlineQueue]);

  const hasMissingTherapist = useMemo(() => {
    return therapists.length > 0 && cart.some((item) => !item.therapist_id);
  }, [cart, therapists.length]);

  const isCheckoutDisabled = cart.length === 0 || hasMissingTherapist || !isOfflineVerificationSatisfied || hasPendingClose || isCheckingOut;

  // Cart operations
  const addToCart = (treatment: Treatment) => {
    if (!treatment.availableOffline) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.treatment.id === treatment.id);
      if (existing) {
        return prev.map((item) =>
          item.treatment.id === treatment.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { treatment, quantity: 1 }];
    });
  };

  const removeFromCart = (treatmentId: string) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.treatment.id === treatmentId);
      if (existing && existing.quantity > 1) {
        return prev.map((item) =>
          item.treatment.id === treatmentId ? { ...item, quantity: item.quantity - 1 } : item
        );
      }
      return prev.filter((item) => item.treatment.id !== treatmentId);
    });
  };

  const deleteFromCart = (treatmentId: string) => {
    setCart((prev) => prev.filter((item) => item.treatment.id !== treatmentId));
  };

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const updateItemTherapist = (treatmentId: string, therapistId: string) => {
    const matched = therapists.find((t) => t.id === therapistId);
    setCart((prev) =>
      prev.map((item) =>
        item.treatment.id === treatmentId
          ? {
              ...item,
              therapist_id: therapistId || null,
              therapist_name: matched?.nama || null
            }
          : item
      )
    );
  };

  // Totals calculations
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.treatment.harga_jual * item.quantity, 0),
    [cart]
  );

  const activeDiscount = useMemo(() => {
    if (!activeCustomer.discount_id) return null;
    return discounts.find(d => d.id === activeCustomer.discount_id) || null;
  }, [activeCustomer, discounts]);

  const parsedManualDiscount = useMemo(() => {
    const val = Number(manualDiscountValue);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [manualDiscountValue]);

  const isManualDiscountActive = parsedManualDiscount > 0;

  const discountAmount = useMemo(() => {
    if (isManualDiscountActive) {
      const rawManual = manualDiscountType === 'percentage'
        ? (subtotal * Math.min(100, parsedManualDiscount)) / 100
        : parsedManualDiscount;
      return Math.min(subtotal, Math.max(0, Math.round(rawManual)));
    }
    if (!activeDiscount) return 0;
    const rawDiscount = activeDiscount.tipe === 'percentage'
      ? (subtotal * activeDiscount.nilai) / 100
      : activeDiscount.nilai;
    return Math.min(subtotal, Math.max(0, Math.round(rawDiscount)));
  }, [subtotal, activeDiscount, isManualDiscountActive, manualDiscountType, parsedManualDiscount]);

  const discountLabel = useMemo(() => {
    if (isManualDiscountActive) {
      if (discountNote.trim()) return discountNote.trim();
      return manualDiscountType === 'percentage'
        ? `Manual ${Math.min(100, parsedManualDiscount)}%`
        : 'Manual';
    }
    return activeDiscount?.nama || null;
  }, [isManualDiscountActive, discountNote, manualDiscountType, parsedManualDiscount, activeDiscount]);

  const grandTotal = useMemo(() => {
    const rawGrandTotal = subtotal - discountAmount;
    return Math.max(0, Math.round(rawGrandTotal));
  }, [subtotal, discountAmount]);

  const tipAmount = useMemo(() => {
    const val = Number(tipInput);
    return Number.isFinite(val) && val > 0 ? Math.round(val) : 0;
  }, [tipInput]);

  const totalToPay = useMemo(() => grandTotal + tipAmount, [grandTotal, tipAmount]);

  const filteredTreatments = useMemo(
    () =>
      treatments.filter(
        (t) =>
          t.nama_layanan.toLowerCase().includes(searchTerm.toLowerCase()) ||
          t.kategori.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [treatments, searchTerm]
  );

  const triggerFileSelect = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    try {
      const result = await compressImage(file);
      setCompressedImageMeta({
        originalSizeKB: result.originalSizeKB,
        sizeKB: result.sizeKB,
        base64: result.base64,
      });
    } catch (err) {
      console.error('Compression failed:', err);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleCheckout = async (): Promise<boolean> => {
    if (isSubmittingRef.current || cart.length === 0 || hasMissingTherapist) return false;
    isSubmittingRef.current = true;
    setIsCheckingOut(true);

    try {
      // Reuse the same txId & sessionId across retries for the same cart session
      if (!pendingCheckoutIdsRef.current) {
        pendingCheckoutIdsRef.current = {
          txId: crypto.randomUUID(),
          sessionId: crypto.randomUUID(),
        };
      }
      const { txId, sessionId } = pendingCheckoutIdsRef.current;
      const nowIso = new Date().toISOString();

      const cartItems = cart.map((item) => ({
        service_id: item.treatment.id,
        nama_layanan: item.treatment.nama_layanan,
        harga_jual: item.treatment.harga_jual,
        quantity: item.quantity,
        therapist_id: item.therapist_id || null,
        therapist_name: item.therapist_name || null,
      }));

      const WALKIN_SENTINEL_ID = '00000000-0000-0000-0000-000000000000';
      const finalCustomerId = CHECKOUT_V2_ENABLED
        ? null
        : (selectedCustomerId && selectedCustomerId !== WALKIN_SENTINEL_ID ? selectedCustomerId : null);
      const finalCustomerName = CHECKOUT_V2_ENABLED ? null : activeCustomer.name;
      const finalCustomerPhone = CHECKOUT_V2_ENABLED
        ? null
        : (activeCustomer.phone && activeCustomer.phone !== '000000000000' ? activeCustomer.phone : null);

      const tx: OfflineTransaction = {
        id: txId,
        session_id: sessionId,
        customer_id: finalCustomerId,
        customer_name: finalCustomerName,
        customer_phone: finalCustomerPhone,
        processed_by: cleanCashierId,
        shift_id: activeShift?.id || null,
        operator_name: activeShift?.operator_name || undefined,
        appointment_id: activeAppointmentId,
        discount_id: isManualDiscountActive ? undefined : (activeCustomer.discount_id || undefined),
        discount_amount: discountAmount,
        manual_discount_type: isManualDiscountActive ? manualDiscountType : null,
        manual_discount_value: isManualDiscountActive ? (manualDiscountType === 'percentage' ? Math.min(100, parsedManualDiscount) : Math.round(parsedManualDiscount)) : 0,
        discount_note: isManualDiscountActive && discountNote.trim() ? discountNote.trim() : null,
        tip_amount: tipAmount,
        payment_method: paymentMethod,
        offline_sender: requiresOfflineVerification && offlineVerificationMode === 'sender' ? senderName.trim() : undefined,
        offline_media: requiresOfflineVerification && offlineVerificationMode === 'photo' && compressedImageMeta ? compressedImageMeta.base64 : undefined,
        status: 'Done',
        total_amount: grandTotal,
        created_at: nowIso,
        cart: cartItems,
        items: cartItems.map(item => ({
          service_id: item.service_id,
          therapist_id: item.therapist_id || null,
          price_at_sale: item.harga_jual,
          quantity: item.quantity
        }))
      };

      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('fsrms_last_tx_debug', JSON.stringify(tx));
      }

      let updatedCusts = [...customers];

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { error: txErr } = await supabase.from('transactions').insert({
            id: tx.id,
            session_id: tx.session_id,
            customer_id: tx.customer_id,
            customer_name: tx.customer_name,
            customer_phone: tx.customer_phone,
            processed_by: tx.processed_by,
            shift_id: tx.shift_id || null,
            appointment_id: tx.appointment_id || null,
            discount_id: tx.discount_id || null,
            discount_amount: tx.discount_amount,
            manual_discount_type: tx.manual_discount_type || null,
            manual_discount_value: tx.manual_discount_value || 0,
            discount_note: tx.discount_note || null,
            tip_amount: tx.tip_amount || 0,
            payment_method: tx.payment_method,
            offline_sender: tx.offline_sender || null,
            offline_media: tx.offline_media || null,
            status: 'Draft',
            total_amount: tx.total_amount,
            created_at: tx.created_at
          });

          // Ignore 23505 unique_violation (idempotent retry of same tx.id / session_id)
          if (txErr && txErr.code !== '23505') throw txErr;

          if (!txErr) {
            const itemsToInsert = tx.items.map(item => ({
              transaction_id: tx.id,
              service_id: item.service_id,
              therapist_id: item.therapist_id || null,
              price_at_sale: item.price_at_sale,
              quantity: item.quantity
            }));

            const { error: itemsErr } = await supabase.from('transaction_items').insert(itemsToInsert);
            if (itemsErr) throw itemsErr;
          }

          // Set operator ID so trg_audit_customers logs public.users.id instead of shared terminal auth.uid()
          await supabase.rpc('set_current_operator', { p_operator_id: tx.processed_by });

          const { error: statusErr } = await supabase
            .from('transactions')
            .update({ status: 'Done' })
            .eq('id', tx.id);
          if (statusErr) throw statusErr;

          if (tx.appointment_id) {
            const payload = { status: 'Done' };
            await supabase.from('appointments').update(payload).eq('id', tx.appointment_id);
          }

          if (finalCustomerId) {
            updatedCusts = updatedCusts.map((c) => {
              if (c.id === finalCustomerId) {
                const visits = c.totalVisits + 1;
                const currentOmset = (c.totalOmset || 0) + grandTotal;
                let nextTier: 'Silver' | 'Gold' | 'Platinum' = 'Silver';
                if (currentOmset >= 5000000 && visits >= 25) nextTier = 'Platinum';
                else if (currentOmset >= 2000000 && visits >= 10) nextTier = 'Gold';
                else nextTier = 'Silver';
                return { ...c, totalVisits: visits, totalOmset: currentOmset, tier: nextTier };
              }
              return c;
            });
          }

          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('global-sync-complete'));
          }

        } catch (err) {
          console.error('Online checkout failed, queuing offline:', err);
          await safeAddToQueue({ type: 'CREATE_TRANSACTION', payload: tx });
          onRefreshQueues();
        }
      } else {
        await safeAddToQueue({ type: 'CREATE_TRANSACTION', payload: tx });
        onRefreshQueues();
      }

      if (activeShift && paymentMethod === 'Cash') {
        const updatedShift: CashShift = {
          ...activeShift,
          expected_cash: (Number(activeShift.expected_cash) || 0) + grandTotal
        };
        setActiveShift(updatedShift);
        await saveActiveShift(updatedShift);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('shift-updated'));
        }
      }

      // Transaction committed (online or queued offline) — clear session idempotency token
      pendingCheckoutIdsRef.current = null;

      onAddTransaction(grandTotal, updatedCusts, activeAppointmentId, activeWalkInTicketId);
      setLastTransactionId(tx.id);
      if (CHECKOUT_V2_ENABLED) {
        setCapturedCustomerName('Walk-in Guest');
        setCaptureName('');
        setCaptureWA('');
        setCaptureError('');
        setIsCustomerCaptureOpen(true);
      } else {
        setIsCheckoutSuccessOpen(true);
      }
      return true;
    } catch (fatalErr) {
      console.error('Checkout failed unexpectedly:', fatalErr);
      alert('Pembayaran gagal diproses. Silakan coba klik bayar kembali.');
      return false;
    } finally {
      isSubmittingRef.current = false;
      setIsCheckingOut(false);
    }
  };

  const handleSkipCapture = () => {
    setIsCustomerCaptureOpen(false);
    setIsCheckoutSuccessOpen(true);
  };

  const handleSaveCapture = async () => {
    setCaptureError('');
    const sanitizedName = sanitizeCustomerInput(captureName);
    const sanitizedWA = sanitizeCustomerInput(captureWA);
    const nameVal = sanitizedName || '';
    const waVal = sanitizedWA ? sanitizedWA.trim().replace(/\D/g, '') : '';

    if (!nameVal && !waVal) {
      handleSkipCapture();
      return;
    }

    if (sanitizedWA && !/^08\d{8,12}$/.test(waVal)) {
      setCaptureError('Format WhatsApp tidak valid (Gunakan format 08xxxxxxxxxx, 10-14 digit).');
      return;
    }

    try {
      let finalCustId: string | null = null;
      let finalCustName: string = '';
      let finalCustPhone: string | null = null;

      if (waVal) {
        const matched = customers.find((c) => c.phone.replace(/\D/g, '') === waVal);
        if (matched) {
          finalCustId = matched.id;
          finalCustName = matched.name;
          finalCustPhone = matched.phone;
        }
      }

      if (!finalCustId) {
        finalCustId = crypto.randomUUID();
        finalCustPhone = waVal || null;
        finalCustName = nameVal || 'WhatsApp Customer';
        const isPartial = !waVal;

        const newCustomer: Customer = {
          id: finalCustId,
          name: finalCustName,
          phone: finalCustPhone || '',
          totalVisits: 1,
          totalOmset: grandTotal,
          tier: 'Silver' as const,
          customer_type: isPartial ? 'PARTIAL' : 'STANDARD'
        };

        const db = await openSecureDB();
        const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
        await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').put(newCustomer);
        await cacheTx.done;

        await safeAddToQueue({ type: 'CREATE_CUSTOMER', payload: newCustomer });
        window.dispatchEvent(new CustomEvent('customer-created'));
      }

      if (lastTransactionId) {
        await updateQueuedTransactionCustomer(lastTransactionId, finalCustId, finalCustName, finalCustPhone);

        if (typeof sessionStorage !== 'undefined') {
          const debugTxStr = sessionStorage.getItem('fsrms_last_tx_debug');
          if (debugTxStr) {
            const debugTx = JSON.parse(debugTxStr);
            if (debugTx.id === lastTransactionId) {
              debugTx.customer_id = finalCustId;
              debugTx.customer_name = finalCustName;
              debugTx.customer_phone = finalCustPhone;
              sessionStorage.setItem('fsrms_last_tx_debug', JSON.stringify(debugTx));
            }
          }
        }

        if (isOnline) {
          const { supabase } = await import('../lib/supabaseClient');
          await supabase
            .from('transactions')
            .update({
              customer_id: finalCustId,
              customer_name: finalCustName,
              customer_phone: finalCustPhone
            })
            .eq('id', lastTransactionId);
        }
      }

      setCapturedCustomerName(finalCustName);
      setIsCustomerCaptureOpen(false);
      setIsCheckoutSuccessOpen(true);

      if (isOnline) {
        window.dispatchEvent(new CustomEvent('global-sync-complete'));
      }
    } catch (err: any) {
      setCaptureError(err.message || 'Terjadi kesalahan saat menyimpan data pelanggan.');
    }
  };

  const handleCloseReceipt = () => {
    setIsCheckoutSuccessOpen(false);
    setCart([]);
    pendingCheckoutIdsRef.current = null;
    setSenderName('');
    setCompressedImageMeta(null);
    setManualDiscountValue('');
    setDiscountNote('');
    setTipInput('');
    setActiveAppointmentId(undefined);
    setActiveWalkInTicketId(undefined);
    setLastTransactionId(null);
    setVoidReason('');
    setVoidError('');
    setShowVoidInput(false);
  };

  const handleVoidTransaction = async (ownerAuth?: { identifier: string; password: string }) => {
    if (!lastTransactionId || !voidReason.trim()) return;
    setVoidError('');

    let authorizedVoidBy = currentUser?.id;

    if (!canDirectVoid) {
      const identifier = ownerAuth?.identifier?.trim() || '';
      const password = ownerAuth?.password || '';
      if (!identifier || !password) {
        setVoidError('Masukkan Email/Username dan Password/PIN Owner untuk otorisasi Void.');
        return;
      }

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { data: saltRows, error: saltError } = await supabase.rpc('get_user_salt', {
            p_identifier: identifier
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
            p_computed_hash: computedHash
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
      } else {
        const offlineVerify = await verifyOfflineCredential(identifier, password);
        if (!offlineVerify.success || !offlineVerify.profile) {
          setVoidError(offlineVerify.error || 'Password/PIN Owner offline tidak valid.');
          return;
        }
        if (offlineVerify.profile.role !== 'Owner/Manager') {
          setVoidError('Akses ditolak: hanya Owner/Manager yang dapat mengotorisasi Void.');
          return;
        }
        authorizedVoidBy = offlineVerify.profile.id;
      }
    }

    if (!authorizedVoidBy) {
      setVoidError('Akses ditolak: identitas pengotorisasi Void tidak valid.');
      return;
    }

    setIsVoiding(true);
    try {
      if (isOnline) {
        const { supabase } = await import('../lib/supabaseClient');
        const { error } = await supabase.from('transactions').update({
          status: 'Voided',
          voided_by: authorizedVoidBy,
          voided_at: new Date().toISOString(),
          void_reason: voidReason
        }).eq('id', lastTransactionId);

        if (error) throw error;

        if (activeShift && paymentMethod === 'Cash') {
          const updatedShift: CashShift = {
            ...activeShift,
            expected_cash: Math.max(
              Number(activeShift.starting_cash) || 0,
              (Number(activeShift.expected_cash) || 0) - grandTotal
            )
          };
          setActiveShift(updatedShift);
          await saveActiveShift(updatedShift);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('shift-updated'));
          }
        }

        alert('Transaksi berhasil di-void.');
        handleCloseReceipt();
      } else {
        setVoidError('Anda sedang offline. Void hanya dapat dilakukan secara online.');
      }
    } catch (err) {
      console.error('Failed to void transaction:', err);
      setVoidError('Gagal melakukan void transaksi. Periksa koneksi atau izin akses.');
    } finally {
      setIsVoiding(false);
    }
  };

  // Loading state
  if (isShiftLoading) {
    return (
      <div className="flex-1 flex items-center justify-center h-full bg-[#EEEEEE]">
        <div className="flex flex-col items-center gap-3 text-[#E6E2D3]">
          <RefreshCw className="w-7 h-7 animate-spin text-[#000000]" />
          <p className="text-xs font-bold text-[#000000]">Memuat sesi shift...</p>
        </div>
      </div>
    );
  }

  // Shift Gatekeeper
  if (!activeShift) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 h-full max-w-[1280px] mx-auto w-full font-sans bg-[#EEEEEE]">
        <div className="max-w-md w-full bg-white p-7 sm:p-8 rounded-3xl border border-[#E5E5E5] text-center space-y-6">
          <div className="w-16 h-16 bg-[#000000] rounded-2xl flex items-center justify-center mx-auto text-[#E6E2D3] mb-2">
            <Banknote className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#121212]">Buka Shift Kasir</h2>
            <p className="text-xs text-[#6F6A63] font-medium leading-relaxed mt-2">
              Deklarasikan identitas kasir bertugas dan saldo kas awal laci sebelum melayani transaksi penjualan.
            </p>
            <FidelityAnnotation
              epic="E6"
              screen="M-02"
              lowfiLabel="Gatekeeper Buka Shift -> starting_cash -> Mulai Transaksi"
              midfiNote="Kasir wajib mendeklarasikan operator dan saldo awal (starting_cash) sebelum layar kasir M-03 terbuka."
              className="mt-3 text-left"
            />
          </div>

          {/* Cashier Name Input */}
          <div className="space-y-2 text-left">
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-700">
              Nama Lengkap Kasir/Operator <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="operator-name-input"
              value={operatorNameInput}
              onChange={(e) => setOperatorNameInput(e.target.value)}
              placeholder="Masukkan nama operator..."
              className={`w-full min-h-[48px] bg-[#EEEEEE] border rounded-2xl py-3 px-4 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-[#000000] transition-all ${
                operatorNameInput.length > 0 && !isOperatorNameValid
                  ? 'border-red-400'
                  : 'border-[#E5E5E5]'
              }`}
            />
            {operatorNameInput.length > 0 && !isOperatorNameValid && (
              <p className="text-[10px] text-red-500 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Nama minimal 3 karakter.
              </p>
            )}
          </div>

          {/* Saldo Awal Kas Input */}
          <div className="space-y-2 text-left">
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-700">Saldo Awal Kas Laci</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#000000]">Rp</span>
              <input
                type="number"
                id="starting-cash-input"
                value={startingCashInput}
                onChange={(e) => setStartingCashInput(e.target.value)}
                placeholder="0"
                className="w-full min-h-[48px] bg-[#EEEEEE] border border-[#E5E5E5] rounded-2xl py-3 pl-10 pr-4 text-xs tabular-nums text-zinc-900 focus:outline-none focus:border-[#000000] transition-all"
              />
            </div>
          </div>

          <button
            onClick={handleOpenShift}
            disabled={!isOpenShiftReady}
            id="open-shift-btn"
            className="w-full min-h-[48px] bg-[#000000] text-white font-bold uppercase tracking-wider text-xs py-3.5 rounded-full hover:bg-zinc-800 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Buka Shift &amp; Jualan
          </button>

          {!isOpenShiftReady && (
            <p className="text-[9px] text-red-500 font-bold uppercase tracking-wider -mt-3">
              {!isOperatorNameValid ? 'Lengkapi nama operator kasir.' : 'Saldo laci wajib dideklarasikan.'}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 max-w-full mx-auto w-full overflow-x-clip bg-[#EEEEEE] font-sans relative pb-20 lg:pb-0" id="pos-terminal-view">
      
      {/* Hidden File Upload Capturer */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        capture="environment"
        className="hidden"
      />

      {/* LEFT COLUMN: Product / Service Catalog */}
      <div className="flex-1 min-w-0">
        <ProductCatalog
          filteredTreatments={filteredTreatments}
          cart={cart}
          addToCart={addToCart}
          removeFromCart={removeFromCart}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onOpenCloseShift={() => setIsCloseShiftModalOpen(true)}
        />
      </div>

      {/* RIGHT COLUMN: Cart Panel (Sticky di desktop, Full-Height Bottom Sheet z-[60] di tablet portrait / mobile) */}
      {!isMobile ? (
        <div className="w-[350px] xl:w-[390px] flex-shrink-0 lg:sticky lg:top-0 self-start">
          <CartPanel
            cart={cart}
            addToCart={addToCart}
            removeFromCart={removeFromCart}
            deleteFromCart={deleteFromCart}
            therapists={therapists}
            updateItemTherapist={updateItemTherapist}
            subtotal={subtotal}
            discountAmount={discountAmount}
            discountLabel={discountLabel}
            activeDiscount={activeDiscount}
            grandTotal={grandTotal}
            manualDiscountType={manualDiscountType}
            setManualDiscountType={setManualDiscountType}
            manualDiscountValue={manualDiscountValue}
            setManualDiscountValue={setManualDiscountValue}
            discountNote={discountNote}
            setDiscountNote={setDiscountNote}
            cashierDiscountLimit={cashierDiscountLimit}
            canDirectDiscountOverride={canDirectVoid}
            tipAmount={tipAmount}
            tipInput={tipInput}
            setTipInput={setTipInput}
            totalToPay={totalToPay}
            activeCustomer={activeCustomer}
            selectedCustomerId={selectedCustomerId}
            setSelectedCustomerId={setSelectedCustomerId}
            customers={customers}
            CHECKOUT_V2_ENABLED={CHECKOUT_V2_ENABLED}
            isCheckoutDisabled={isCheckoutDisabled}
            isCheckingOut={isCheckingOut}
            hasMissingTherapist={hasMissingTherapist}
            hasPendingClose={hasPendingClose}
            requiresOfflineVerification={requiresOfflineVerification}
            offlineVerificationMode={offlineVerificationMode}
            setOfflineVerificationMode={setOfflineVerificationMode}
            senderName={senderName}
            setSenderName={setSenderName}
            compressedImageMeta={compressedImageMeta}
            isCompressing={isCompressing}
            triggerFileSelect={triggerFileSelect}
            handleCheckout={handleCheckout}
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            isOnline={isOnline}
          />
        </div>
      ) : (
        isMobileCartOpen && (
          <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/60 backdrop-blur-xs animate-fade-in">
            <div className="absolute inset-0" onClick={() => setIsMobileCartOpen(false)} />
            <div className="relative bg-white rounded-t-3xl shadow-2xl flex flex-col h-[94dvh] max-h-[94dvh] w-full max-w-2xl mx-auto z-10 overflow-hidden">
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <CartPanel
                  cart={cart}
                  addToCart={addToCart}
                  removeFromCart={removeFromCart}
                  deleteFromCart={deleteFromCart}
                  therapists={therapists}
                  updateItemTherapist={updateItemTherapist}
                  subtotal={subtotal}
                  discountAmount={discountAmount}
                  discountLabel={discountLabel}
                  activeDiscount={activeDiscount}
                  grandTotal={grandTotal}
                  manualDiscountType={manualDiscountType}
                  setManualDiscountType={setManualDiscountType}
                  manualDiscountValue={manualDiscountValue}
                  setManualDiscountValue={setManualDiscountValue}
                  discountNote={discountNote}
                  setDiscountNote={setDiscountNote}
                  cashierDiscountLimit={cashierDiscountLimit}
                  canDirectDiscountOverride={canDirectVoid}
                  tipAmount={tipAmount}
                  tipInput={tipInput}
                  setTipInput={setTipInput}
                  totalToPay={totalToPay}
                  activeCustomer={activeCustomer}
                  selectedCustomerId={selectedCustomerId}
                  setSelectedCustomerId={setSelectedCustomerId}
                  customers={customers}
                  CHECKOUT_V2_ENABLED={CHECKOUT_V2_ENABLED}
                  isCheckoutDisabled={isCheckoutDisabled}
                  isCheckingOut={isCheckingOut}
                  hasMissingTherapist={hasMissingTherapist}
                  hasPendingClose={hasPendingClose}
                  requiresOfflineVerification={requiresOfflineVerification}
                  offlineVerificationMode={offlineVerificationMode}
                  setOfflineVerificationMode={setOfflineVerificationMode}
                  senderName={senderName}
                  setSenderName={setSenderName}
                  compressedImageMeta={compressedImageMeta}
                  isCompressing={isCompressing}
                  triggerFileSelect={triggerFileSelect}
                  handleCheckout={async () => {
                    const ok = await handleCheckout();
                    if (ok) setIsMobileCartOpen(false);
                  }}
                  paymentMethod={paymentMethod}
                  setPaymentMethod={setPaymentMethod}
                  isOnline={isOnline}
                  isMobileSheet
                  onCloseMobileSheet={() => setIsMobileCartOpen(false)}
                />
              </div>
            </div>
          </div>
        )
      )}

      {/* Clean High-Contrast Cart Checkout Pill above Bottom Bar */}
      {isMobile && cart.length > 0 && !isMobileCartOpen && (
        <div className="fixed bottom-[80px] inset-x-4 sm:inset-x-6 z-40 pointer-events-none">
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="pointer-events-auto w-full max-w-xl mx-auto min-h-[56px] bg-white text-[#121212] rounded-full p-1.5 pl-4 flex items-center justify-between gap-3 shadow-[0_12px_32px_rgba(18,18,18,0.18)] border-2 border-[#121212] hover:bg-[#F6F1EA] active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#F2C9B8] text-[#121212] font-extrabold text-xs flex items-center justify-center flex-shrink-0 tabular-nums">
                {totalCartItems}
              </span>
              <div className="text-left min-w-0">
                <span className="text-xs font-extrabold text-[#121212] block leading-tight">
                  Keranjang Belanja
                </span>
                <span className="text-[11px] font-bold tabular-nums text-[#6F6A63] block leading-tight mt-0.5">
                  Total Rp {totalToPay.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <span className="min-h-[44px] px-5 bg-[#121212] text-[#F6F1EA] font-extrabold text-xs uppercase tracking-wider rounded-full flex items-center gap-1.5 flex-shrink-0">
              <ShoppingBag aria-hidden="true" className="w-3.5 h-3.5 text-[#F2C9B8]" />
              <span>Bayar</span>
              <ChevronRight aria-hidden="true" className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      {/* Receipt success & thermal printer preview Modal */}
      <ReceiptModal
        isOpen={isCheckoutSuccessOpen}
        onClose={handleCloseReceipt}
        activeBranch={activeBranch}
        transactionId={lastTransactionId}
        activeShift={activeShift}
        capturedCustomerName={capturedCustomerName}
        activeCustomer={activeCustomer}
        CHECKOUT_V2_ENABLED={CHECKOUT_V2_ENABLED}
        paymentMethod={paymentMethod}
        isOnline={isOnline}
        offlineVerificationMode={offlineVerificationMode}
        senderName={senderName}
        cart={cart}
        subtotal={subtotal}
        discountAmount={discountAmount}
        discountLabel={discountLabel}
        activeDiscount={activeDiscount}
        tipAmount={tipAmount}
        grandTotal={grandTotal}
        showVoidInput={showVoidInput}
        setShowVoidInput={setShowVoidInput}
        voidReason={voidReason}
        setVoidReason={setVoidReason}
        handleVoidTransaction={handleVoidTransaction}
        isVoiding={isVoiding}
        canDirectVoid={canDirectVoid}
        voidError={voidError}
        setVoidError={setVoidError}
      />

      {/* Customer Post-Checkout Capture link (V2) */}
      <CustomerSelector
        isOpen={isCustomerCaptureOpen}
        onClose={handleSkipCapture}
        captureName={captureName}
        setCaptureName={setCaptureName}
        captureWA={captureWA}
        setCaptureWA={setCaptureWA}
        captureError={captureError}
        handleSkipCapture={handleSkipCapture}
        handleSaveCapture={handleSaveCapture}
      />

      {/* Close Shift Confirmation overlay */}
      {isCloseShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#000000]/40 backdrop-blur-md" onClick={() => setIsCloseShiftModalOpen(false)} />
          <div className="relative bg-white text-[#000000] max-w-sm w-full rounded-3xl p-6 shadow-premium-lg border border-[#E5E5E5] anim-zoom-in">
            <h3 className="text-base font-bold text-[#121212] mb-2 flex items-center gap-2">
              <Banknote className="w-5 h-5 text-[#121212]" />
              Tutup Shift Harian
            </h3>
            <FidelityAnnotation
              epic="E6"
              screen="M-07"
              lowfiLabel="Expected vs Actual Cash -> Variance + Slip Komisi + Backup .db"
              midfiNote="Tutup kasir (< 5 menit) menghitung variance = actual_cash - expected_cash, menyiapkan slip komisi individu & auto-backup .db SD Card."
              className="mb-3"
            />
            <p className="text-xs text-zinc-500 font-semibold mb-4">
              Masukkan jumlah uang tunai fisik riil di dalam laci kasir saat ini untuk mengakhiri sesi.
            </p>

            {activeShift && (
              <div className="bg-[#F7F7F7] border border-[#EEEEEE] rounded-2xl p-3.5 mb-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-zinc-500">
                  <span>Modal Awal</span>
                  <span className="font-semibold text-[#000000] tabular-nums">
                    Rp {(Number(activeShift.starting_cash) || 0).toLocaleString('id-ID')}
                  </span>
                </div>
                {shiftExpensesTotal > 0 && (
                  <div className="flex items-center justify-between text-red-600">
                    <span>Kas Keluar (Petty Cash)</span>
                    <span className="font-semibold tabular-nums">
                      -Rp {shiftExpensesTotal.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E5E5] font-bold text-[#000000]">
                  <span>Expected Cash</span>
                  <span className="tabular-nums">
                    Rp {(Number(activeShift.expected_cash) || 0).toLocaleString('id-ID')}
                  </span>
                </div>
                {actualCashInput !== '' && !Number.isNaN(Number(actualCashInput)) && (() => {
                  const diff = Number(actualCashInput) - (Number(activeShift.expected_cash) || 0);
                  return (
                    <div className="flex items-center justify-between text-[11px] font-bold pt-0.5">
                      <span className="text-zinc-500">Selisih (Variance)</span>
                      <span
                        className={`tabular-nums ${
                          Math.round(diff) === 0
                            ? 'text-emerald-700'
                            : diff < 0
                              ? 'text-red-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {Math.round(diff) === 0
                          ? 'Pas · Rp 0'
                          : diff < 0
                            ? `-Rp ${Math.abs(diff).toLocaleString('id-ID')}`
                            : `+Rp ${diff.toLocaleString('id-ID')}`}
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            <div className="space-y-2 text-left mb-6">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#000000]">Saldo Fisik Kas Riil</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#000000]/75">Rp</span>
                <input
                  type="number"
                  value={actualCashInput}
                  onChange={(e) => setActualCashInput(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[48px] bg-[#EEEEEE] border border-[#E5E5E5] rounded-2xl py-3 pl-10 pr-4 text-xs tabular-nums text-[#000000] focus:outline-none focus:border-[#000000] transition-all"
                />
              </div>
            </div>

            <div className="flex gap-3 font-sans">
              <button
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="flex-1 min-h-[48px] bg-white border border-[#E5E5E5] text-[#000000] font-bold uppercase tracking-wider text-xs py-3 rounded-full hover:bg-[#EEEEEE] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleCloseShift}
                disabled={!actualCashInput}
                className="flex-1 min-h-[48px] bg-[#DC2626] text-white font-bold uppercase tracking-wider text-xs py-3 rounded-full hover:bg-red-700 transition-all disabled:opacity-50 cursor-pointer"
              >
                Tutup Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}