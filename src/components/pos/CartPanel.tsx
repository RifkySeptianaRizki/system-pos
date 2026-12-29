import React from 'react';
import { Trash2, FileText, AlertCircle, CloudOff, Camera, CheckCircle, Info, ShoppingBag, Scissors, Plus, Minus, ChevronDown, User, Loader2, Tag, Heart, X } from 'lucide-react';
import { CartItem, Customer, Discount, Therapist, Treatment } from '../../types';
import { getServiceDummyImage, getServiceFallbackSvg } from '../../utils/serviceThumbnails';
import PaymentSelector from './PaymentSelector';

interface CartPanelProps {
  cart: CartItem[];
  addToCart?: (treatment: Treatment) => void;
  removeFromCart: (treatmentId: string) => void;
  deleteFromCart?: (treatmentId: string) => void;
  therapists?: Therapist[];
  updateItemTherapist?: (treatmentId: string, therapistId: string) => void;
  subtotal: number;
  discountAmount: number;
  discountLabel?: string | null;
  activeDiscount: Discount | null;
  grandTotal: number;
  manualDiscountType?: 'fixed' | 'percentage';
  setManualDiscountType?: (t: 'fixed' | 'percentage') => void;
  manualDiscountValue?: string;
  setManualDiscountValue?: (v: string) => void;
  discountNote?: string;
  setDiscountNote?: (n: string) => void;
  tipAmount?: number;
  tipInput?: string;
  setTipInput?: (v: string) => void;
  totalToPay?: number;
  activeCustomer: Customer;
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  customers: Customer[];
  CHECKOUT_V2_ENABLED: boolean;
  isCheckoutDisabled: boolean;
  isCheckingOut?: boolean;
  hasMissingTherapist?: boolean;
  hasPendingClose: boolean;
  requiresOfflineVerification: boolean;
  offlineVerificationMode: 'sender' | 'photo';
  setOfflineVerificationMode: (mode: 'sender' | 'photo') => void;
  senderName: string;
  setSenderName: (name: string) => void;
  compressedImageMeta: { originalSizeKB: number; sizeKB: number; base64: string } | null;
  isCompressing: boolean;
  triggerFileSelect: () => void;
  handleCheckout: () => void;
  paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
  setPaymentMethod: (method: 'Cash' | 'QRIS' | 'Bank Transfer') => void;
  isOnline: boolean;
  isMobileSheet?: boolean;
  onCloseMobileSheet?: () => void;
}

export default function CartPanel({
  cart,
  addToCart,
  removeFromCart,
  deleteFromCart,
  therapists = [],
  updateItemTherapist,
  subtotal,
  discountAmount,
  discountLabel,
  activeDiscount,
  grandTotal,
  manualDiscountType = 'fixed',
  setManualDiscountType,
  manualDiscountValue = '',
  setManualDiscountValue,
  discountNote = '',
  setDiscountNote,
  tipAmount = 0,
  tipInput = '',
  setTipInput,
  totalToPay,
  activeCustomer,
  selectedCustomerId,
  setSelectedCustomerId,
  customers,
  CHECKOUT_V2_ENABLED,
  isCheckoutDisabled,
  isCheckingOut = false,
  hasMissingTherapist = false,
  hasPendingClose,
  requiresOfflineVerification,
  offlineVerificationMode,
  setOfflineVerificationMode,
  senderName,
  setSenderName,
  compressedImageMeta,
  isCompressing,
  triggerFileSelect,
  handleCheckout,
  paymentMethod,
  setPaymentMethod,
  isOnline,
  isMobileSheet = false,
  onCloseMobileSheet,
}: CartPanelProps) {
  const [activeExtraTab, setActiveExtraTab] = React.useState<'discount' | 'tip' | null>(null);
  const payableTotal = typeof totalToPay === 'number' ? totalToPay : grandTotal + tipAmount;
  const effectiveDiscountLabel = discountLabel || activeDiscount?.nama || 'Diskon';
  const hasExtrasControl = Boolean(setManualDiscountValue && setTipInput);
  
  // Get dynamic loyalty tier badge classes
  const getTierGradient = (tier: string) => {
    switch (tier) {
      case 'Platinum':
        return 'from-slate-200 to-zinc-400 text-zinc-900 border border-zinc-300';
      case 'Gold':
        return 'from-amber-200 to-yellow-400 text-amber-950 border border-amber-300';
      case 'Silver':
      default:
        return 'from-[#EEEEEE] to-zinc-300 text-[#000000] border border-zinc-300';
    }
  };

  return (
    <aside
      className={`w-full flex-shrink-0 flex flex-col bg-white overflow-hidden font-sans ${
        isMobileSheet
          ? 'h-full rounded-none border-0'
          : 'h-[calc(100vh-96px)] border border-[#E5E5E5] rounded-3xl'
      }`}
    >
      {/* Unified Top Bar: Customer Dropdown + Tier Badge (+ Close X on Mobile/Tablet Sheet) */}
      <div className="px-4 py-3.5 border-b border-[#EEEEEE] bg-white flex-shrink-0 flex items-center gap-2.5">
        {CHECKOUT_V2_ENABLED ? (
          <div className="flex-1 p-3 bg-[#E6E2D3]/60 border border-[#D4D0C0] rounded-2xl flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#000000] mt-0.5 flex-shrink-0" />
            <span className="text-[11px] font-semibold text-[#000000] leading-relaxed">
              Checkout Cepat Aktif — Data pelanggan dapat ditambahkan setelah transaksi selesai.
            </span>
          </div>
        ) : (
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Pilih Pelanggan"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                style={{ appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none' }}
                className="w-full appearance-none bg-none min-h-[44px] text-xs font-bold bg-[#EEEEEE] pl-9 pr-9 py-2 rounded-full border border-transparent hover:border-zinc-300 focus:border-[#000000] focus:bg-white text-[#000000] focus:outline-none cursor-pointer transition-colors truncate"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <span className={`flex-shrink-0 inline-flex items-center text-[10px] font-bold px-3 min-h-[34px] rounded-full uppercase tracking-wider bg-gradient-to-r ${getTierGradient(activeCustomer.tier)}`}>
              {activeCustomer.tier}
            </span>
          </div>
        )}

        {onCloseMobileSheet && (
          <button
            type="button"
            onClick={onCloseMobileSheet}
            aria-label="Tutup keranjang"
            className="text-[#000000] hover:bg-[#E6E2D3] font-bold bg-[#EEEEEE] rounded-full min-w-[46px] min-h-[46px] flex items-center justify-center cursor-pointer transition-colors flex-shrink-0"
          >
            ✕
          </button>
        )}
      </div>

      {/* Scrollable Cart Items List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2">
        {cart.length > 0 ? (
          cart.map((item) => (
            <div
              key={item.treatment.id}
              className="bg-[#F7F7F7] border border-[#E5E5E5] rounded-2xl p-2.5 space-y-2"
            >
              {/* Row 1: Compact Thumbnail + Title + Subtotal + Delete */}
              <div className="flex items-center gap-2.5">
                <img
                  src={getServiceDummyImage(item.treatment.id, item.treatment.kategori, item.treatment.nama_layanan)}
                  alt={item.treatment.nama_layanan}
                  loading="lazy"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.dataset.fallbackApplied) return;
                    target.dataset.fallbackApplied = 'true';
                    target.src = getServiceFallbackSvg(item.treatment.nama_layanan, item.treatment.kategori);
                  }}
                  className="w-10 h-10 rounded-xl object-cover flex-shrink-0 bg-[#EEEEEE] border border-[#E5E5E5]"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-[#000000] leading-tight line-clamp-1">
                    {item.treatment.nama_layanan}
                  </h4>
                  <p className="text-[10px] text-zinc-500 mt-0.5 font-medium tabular-nums">
                    {item.quantity} × Rp {item.treatment.harga_jual.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-xs font-extrabold text-[#000000] tabular-nums whitespace-nowrap">
                    Rp {(item.treatment.harga_jual * item.quantity).toLocaleString('id-ID')}
                  </span>
                  <button
                    type="button"
                    onClick={() => (deleteFromCart ? deleteFromCart(item.treatment.id) : removeFromCart(item.treatment.id))}
                    aria-label={`Hapus ${item.treatment.nama_layanan}`}
                    className="w-7 h-7 rounded-full bg-white border border-[#E5E5E5] text-red-500 hover:bg-red-50 hover:text-red-600 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Row 2: Sleek Qty Stepper + Kapster Dropdown */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-white border border-[#E5E5E5] rounded-full p-0.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.treatment.id)}
                    aria-label={`Kurangi ${item.treatment.nama_layanan}`}
                    className="w-7 h-7 rounded-full bg-[#EEEEEE] text-[#000000] hover:bg-[#E6E2D3] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="min-w-[20px] text-center text-xs font-extrabold tabular-nums text-[#000000]">
                    {item.quantity}
                  </span>
                  {addToCart && (
                    <button
                      type="button"
                      onClick={() => addToCart(item.treatment)}
                      aria-label={`Tambah ${item.treatment.nama_layanan}`}
                      className="w-7 h-7 rounded-full bg-[#000000] text-white hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {updateItemTherapist && (
                  <div className="flex-1 min-w-0 relative">
                    <Scissors className="w-3 h-3 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      aria-label={`Pilih Kapster untuk ${item.treatment.nama_layanan}`}
                      value={item.therapist_id || ''}
                      onChange={(e) => updateItemTherapist(item.treatment.id, e.target.value)}
                      className={`w-full h-[34px] text-[11px] font-semibold rounded-full pl-7 pr-3 text-[#000000] focus:outline-none cursor-pointer transition-colors truncate border ${
                        !item.therapist_id
                          ? 'bg-amber-50 border-amber-400 hover:border-amber-500 focus:border-[#000000]'
                          : 'bg-white border-[#E5E5E5] hover:border-zinc-400 focus:border-[#000000]'
                      }`}
                    >
                      <option value="">Pilih Kapster *</option>
                      {therapists.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nama}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EEEEEE] flex items-center justify-center text-[#000000]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="max-w-[210px]">
              <span className="font-bold text-[#000000] block text-xs">Keranjang Kosong</span>
              <span className="text-[11px] text-zinc-500 font-medium block mt-1 leading-relaxed">
                Tap kartu layanan di katalog untuk menambahkan ke keranjang.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Footer: Diskon & Tip + Totals + Payment Selector + Offline Verification + Checkout */}
      <div className="flex-shrink-0 border-t border-[#EEEEEE] bg-white">
        {/* Ultra-compact Diskon & Tip Pills (Opens airy modal instead of squeezing cart) */}
        {hasExtrasControl && cart.length > 0 && (
          <div className="border-b border-[#EEEEEE] bg-white px-4 py-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActiveExtraTab('discount')}
                className={`min-h-[38px] px-3 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer border ${
                  discountAmount > 0
                    ? 'bg-[#E6E2D3] border-[#D4D0C0] text-[#000000]'
                    : 'bg-[#F7F7F7] border-[#E5E5E5] text-[#000000] hover:bg-[#EEEEEE]'
                }`}
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate tabular-nums">
                  {discountAmount > 0 ? `-Rp ${discountAmount.toLocaleString('id-ID')}` : 'Diskon'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveExtraTab('tip')}
                className={`min-h-[38px] px-3 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer border ${
                  tipAmount > 0
                    ? 'bg-[#E6E2D3] border-[#D4D0C0] text-[#000000]'
                    : 'bg-[#F7F7F7] border-[#E5E5E5] text-[#000000] hover:bg-[#EEEEEE]'
                }`}
              >
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate tabular-nums">
                  {tipAmount > 0 ? `Tip ${tipAmount.toLocaleString('id-ID')}` : 'Tip Kapster'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Clean Pricing Summary */}
        <div className="px-4 py-2.5 bg-[#F7F7F7] space-y-1 text-xs">
          {(discountAmount > 0 || tipAmount > 0) && (
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="font-medium text-zinc-500 tabular-nums whitespace-nowrap">
                Omset Rp {grandTotal.toLocaleString('id-ID')}
              </span>
              <div className="flex items-center gap-1 min-w-0">
                {discountAmount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold tabular-nums whitespace-nowrap">
                    -Rp {discountAmount.toLocaleString('id-ID')}
                  </span>
                )}
                {tipAmount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#E6E2D3] text-[#000000] font-bold tabular-nums whitespace-nowrap">
                    +Tip {tipAmount.toLocaleString('id-ID')}
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="flex justify-between items-center gap-2">
            <span className="text-sm font-extrabold text-[#000000]">
              {tipAmount > 0 ? 'Total Bayar' : 'Grand Total'}
            </span>
            <span className="text-base font-extrabold text-[#000000] tabular-nums whitespace-nowrap">
              Rp {payableTotal.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Payment Selection (Always Sticky) */}
        <PaymentSelector
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
        />

      {/* Offline Verification */}
      {requiresOfflineVerification && (
        <div className="border-t border-[#E5E5E5] bg-white">
          <div className="flex items-center gap-2 px-4 py-2 bg-[#EEEEEE] border-b border-[#E5E5E5]">
            <CloudOff className="w-3.5 h-3.5 text-[#DC2626] flex-shrink-0" />
            <p className="text-[10px] font-bold text-[#DC2626] leading-tight">
              Mode Offline Aktif — Verifikasi pembayaran diperlukan.
            </p>
          </div>

          {/* Verification Option Toggles */}
          <div className="flex border-b border-[#E5E5E5] bg-[#EEEEEE]">
            <button
              type="button"
              onClick={() => setOfflineVerificationMode('sender')}
              className={`flex-1 min-h-[48px] py-2 text-[10px] font-bold uppercase tracking-wider text-center border-b-2 transition-all cursor-pointer ${
                offlineVerificationMode === 'sender'
                  ? 'border-[#000000] text-[#000000] bg-white'
                  : 'border-transparent text-zinc-500 hover:bg-white/40'
              }`}
            >
              Opsi A: Nama Pengirim
            </button>
            <button
              type="button"
              onClick={() => setOfflineVerificationMode('photo')}
              className={`flex-1 min-h-[48px] py-2 text-[10px] font-bold uppercase tracking-wider text-center border-b-2 transition-all cursor-pointer ${
                offlineVerificationMode === 'photo'
                  ? 'border-[#000000] text-[#000000] bg-white'
                  : 'border-transparent text-zinc-500 hover:bg-white/40'
              }`}
            >
              Opsi B: Bukti Transfer
            </button>
          </div>

          <div className="p-4">
            {offlineVerificationMode === 'sender' ? (
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#000000]">
                  Nama Pengirim Rekening
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className={`w-full min-h-[48px] bg-[#EEEEEE] border rounded-2xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#000000] transition-all text-[#000000] ${
                    senderName.trim().length === 0 ? 'border-[#DC2626]/50' : 'border-[#E5E5E5]'
                  }`}
                  placeholder="Contoh: BCA Dian / Atas Nama Budi..."
                />
                {senderName.trim().length === 0 && (
                  <p className="text-[10px] text-[#DC2626] font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Wajib diisi untuk verifikasi offline.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  onClick={triggerFileSelect}
                  className="border-2 border-dashed border-[#E5E5E5] rounded-xl p-4 text-center cursor-pointer hover:bg-[#EEEEEE]/50 transition-all flex flex-col items-center justify-center gap-1.5 h-24"
                >
                  {isCompressing ? (
                    <div className="space-y-1 text-center animate-pulse">
                      <span className="text-[10px] font-bold text-[#000000]">OPTIMIZING IMAGE...</span>
                    </div>
                  ) : compressedImageMeta ? (
                    <div className="flex items-center gap-2 text-left w-full">
                      <div className="w-10 h-10 rounded border border-[#E5E5E5] bg-slate-100 flex-shrink-0 overflow-hidden">
                        <img src={compressedImageMeta.base64} alt="Compressed preview" className="object-cover w-full h-full" referrerPolicy="no-referrer" />
                      </div>
                      <div className="flex-1 min-w-0 text-[10px]">
                        <span className="font-bold text-[#000000] truncate block">receipt_800x600.jpg</span>
                        <div className="flex gap-2 text-[9px] text-zinc-400 mt-0.5">
                          <span className="line-through">{(compressedImageMeta.originalSizeKB / 1024).toFixed(1)}MB</span>
                          <span className="text-[#16A34A] font-bold">{compressedImageMeta.sizeKB}KB</span>
                        </div>
                      </div>
                      <div className="bg-[#EEEEEE] text-[#16A34A] border border-[#E5E5E5] px-2 py-0.5 rounded text-[8px] font-bold">
                        &lt;150KB
                      </div>
                    </div>
                  ) : (
                    <>
                      <Camera className="w-5 h-5 text-[#000000]" />
                      <span className="text-xs font-semibold text-[#000000]">Ambil / Unggah Foto Struk</span>
                      <span className="text-[9px] text-zinc-400">Max 800x600px, Auto-kompresi</span>
                    </>
                  )}
                </div>

                {!compressedImageMeta && !isCompressing && (
                  <p className="text-[10px] text-[#DC2626] font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Foto bukti transfer wajib diunggah.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cash Offline Notice */}
      {!isOnline && paymentMethod === 'Cash' && (
        <div className="border-t border-[#E5E5E5] px-4 py-2.5 bg-emerald-50/50 flex items-center gap-2">
          <CheckCircle className="w-3.5 h-3.5 text-[#16A34A] flex-shrink-0" />
          <p className="text-[10px] font-semibold text-[#16A34A]">
            Tunai (Cash) offline tidak membutuhkan verifikasi. Transaksi disimpan ke antrean lokal.
          </p>
        </div>
      )}

        {/* Checkout Execution Button (Sleek & Self-explanatory) */}
        <div className="px-4 pt-1.5 pb-3 bg-white">
          <button
            type="button"
            onClick={handleCheckout}
            disabled={isCheckoutDisabled || isCheckingOut}
            aria-busy={isCheckingOut}
            id="checkout-btn"
            className={`w-full min-h-[46px] px-4 rounded-full font-bold text-xs tracking-wide transition-all flex items-center justify-center gap-2 ${
              isCheckoutDisabled || isCheckingOut
                ? hasMissingTherapist && cart.length > 0 && !hasPendingClose
                  ? 'bg-amber-50 text-amber-700 border border-amber-300 cursor-not-allowed'
                  : 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed'
                : 'bg-[#000000] text-white hover:bg-zinc-800 active:scale-[0.99] cursor-pointer uppercase tracking-wider'
            }`}
          >
            {isCheckingOut ? (
              <>
                <Loader2 className="w-4 h-4 flex-shrink-0 animate-spin" />
                <span>Memproses...</span>
              </>
            ) : hasPendingClose ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 text-[#DC2626]" />
                <span>Shift Closed (Pending Sync)</span>
              </>
            ) : hasMissingTherapist && cart.length > 0 ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Pilih Kapster Dulu</span>
              </>
            ) : isCheckoutDisabled && cart.length > 0 ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Lengkapi Verifikasi Offline</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 flex-shrink-0" />
                <span>Bayar Sekarang</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Airy Centered Modal for Diskon Manual / Tip Kapster */}
      {activeExtraTab && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setActiveExtraTab(null)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-3xl border border-[#E5E5E5] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeExtraTab === 'discount' ? (
                  <Tag className="w-4 h-4 text-[#000000]" />
                ) : (
                  <Heart className="w-4 h-4 text-[#000000]" />
                )}
                <h3 className="text-sm font-extrabold text-[#000000]">
                  {activeExtraTab === 'discount' ? 'Diskon Manual' : 'Tip Kapster'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveExtraTab(null)}
                aria-label="Tutup"
                className="min-w-[36px] min-h-[36px] rounded-full bg-[#F7F7F7] hover:bg-[#EEEEEE] text-[#000000] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeExtraTab === 'discount' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 bg-[#EEEEEE] p-1 rounded-full border border-[#E5E5E5]">
                  {(['fixed', 'percentage'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setManualDiscountType?.(t)}
                      className={`min-h-[38px] rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        manualDiscountType === t
                          ? 'bg-[#000000] text-white'
                          : 'text-zinc-600 hover:text-[#000000]'
                      }`}
                    >
                      {t === 'fixed' ? 'Nominal (Rp)' : 'Persen (%)'}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Nilai Diskon
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                      {manualDiscountType === 'fixed' ? 'Rp' : '%'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={manualDiscountType === 'percentage' ? 100 : undefined}
                      value={manualDiscountValue}
                      onChange={(e) => setManualDiscountValue?.(e.target.value)}
                      placeholder={manualDiscountType === 'fixed' ? '0' : '0 – 100'}
                      autoFocus
                      className="w-full min-h-[48px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-2xl pl-10 pr-4 text-sm font-bold text-[#000000] tabular-nums focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={discountNote}
                    onChange={(e) => setDiscountNote?.(e.target.value)}
                    placeholder="Mis. Pelanggan setia, promo buka cabang"
                    className="w-full min-h-[46px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-2xl px-4 text-xs font-medium text-[#000000] focus:outline-none"
                  />
                </div>

                <div className="bg-[#F7F7F7] border border-[#EEEEEE] rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Potongan Diskon</span>
                  <span className="font-extrabold text-emerald-700 tabular-nums">
                    - Rp {discountAmount.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Tip dicatat <strong className="text-[#000000]">terpisah dari omset</strong> sehingga tidak memengaruhi laporan pendapatan &amp; komisi.
                </p>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Nominal Tip (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                      Rp
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={tipInput}
                      onChange={(e) => setTipInput?.(e.target.value)}
                      placeholder="0"
                      autoFocus
                      className="w-full min-h-[48px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] focus:border-[#000000] rounded-2xl pl-10 pr-4 text-sm font-bold text-[#000000] tabular-nums focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[10000, 20000, 50000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTipInput?.(String(val))}
                      className={`min-h-[42px] rounded-full text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                        tipAmount === val
                          ? 'bg-[#000000] border-[#000000] text-white'
                          : 'bg-[#F7F7F7] border-[#E5E5E5] text-[#000000] hover:bg-[#E6E2D3]'
                      }`}
                    >
                      Rp {(val / 1000)}rb
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (activeExtraTab === 'discount') {
                    setManualDiscountValue?.('');
                    setDiscountNote?.('');
                  } else {
                    setTipInput?.('');
                  }
                  setActiveExtraTab(null);
                }}
                className="min-h-[48px] px-5 rounded-full border border-red-200 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Hapus
              </button>
              <button
                type="button"
                onClick={() => setActiveExtraTab(null)}
                className="flex-1 min-h-[48px] px-5 rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

    </aside>
  );
}
