import React from 'react';
import { Trash2, FileText, AlertCircle, CloudOff, Camera, CheckCircle, Info, ShoppingBag, Scissors } from 'lucide-react';
import { CartItem, Customer, Discount, Therapist } from '../../types';
import PaymentSelector from './PaymentSelector';

interface CartPanelProps {
  cart: CartItem[];
  removeFromCart: (treatmentId: string) => void;
  therapists?: Therapist[];
  updateItemTherapist?: (treatmentId: string, therapistId: string) => void;
  subtotal: number;
  discountAmount: number;
  activeDiscount: Discount | null;
  grandTotal: number;
  activeCustomer: Customer;
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  customers: Customer[];
  CHECKOUT_V2_ENABLED: boolean;
  isCheckoutDisabled: boolean;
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
}

export default function CartPanel({
  cart,
  removeFromCart,
  therapists = [],
  updateItemTherapist,
  subtotal,
  discountAmount,
  activeDiscount,
  grandTotal,
  activeCustomer,
  selectedCustomerId,
  setSelectedCustomerId,
  customers,
  CHECKOUT_V2_ENABLED,
  isCheckoutDisabled,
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
}: CartPanelProps) {
  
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
    <aside className="w-full flex-shrink-0 flex flex-col h-full lg:h-[calc(100vh-140px)] bg-white border border-zinc-200 rounded-2xl shadow-sm overflow-hidden font-sans">
      
      {/* Customer Header Selector */}
      <div className="p-4 border-b border-[#EEEEEE] bg-white space-y-3">
        {CHECKOUT_V2_ENABLED ? (
          <div className="p-3 bg-[#E6E2D3]/60 border border-[#D4D0C0] rounded-xl flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#000000] mt-0.5 flex-shrink-0" />
            <span className="text-[10px] font-semibold text-[#000000] leading-relaxed">
              Checkout Cepat Aktif — Data pelanggan dapat ditambahkan setelah transaksi selesai.
            </span>
          </div>
        ) : (
          <div className="flex justify-between items-center">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-[#000000] truncate">{activeCustomer.name}</h3>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="text-[10px] font-bold bg-[#EEEEEE] px-2 py-1 rounded-lg border border-zinc-300 text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <span className={`mt-1.5 inline-block text-[9px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider bg-gradient-to-r ${getTierGradient(activeCustomer.tier)}`}>
                💎 {activeCustomer.tier} MEMBER
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
        {cart.length > 0 ? (
          cart.map((item) => (
            <div key={item.treatment.id} className="border-b border-[#EEEEEE] pb-3 space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0 pr-2">
                  <h4 className="text-xs font-bold text-zinc-900 truncate leading-normal">{item.treatment.nama_layanan}</h4>
                  <p className="text-[10px] text-zinc-500 mt-1 font-semibold">
                    {item.quantity} x Rp {item.treatment.harga_jual.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="text-right flex flex-col items-end flex-shrink-0 ml-2">
                  <span className="text-xs font-bold text-[#000000] font-mono whitespace-nowrap">
                    Rp {(item.treatment.harga_jual * item.quantity).toLocaleString('id-ID')}
                  </span>
                  <button
                    onClick={() => removeFromCart(item.treatment.id)}
                    className="text-red-500 mt-1.5 opacity-75 hover:opacity-100 transition-opacity p-1.5 hover:bg-red-50 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {updateItemTherapist && (
                <div className="flex items-center gap-2">
                  <Scissors className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
                  <select
                    aria-label={`Pilih Kapster untuk ${item.treatment.nama_layanan}`}
                    value={item.therapist_id || ''}
                    onChange={(e) => updateItemTherapist(item.treatment.id, e.target.value)}
                    className="w-full min-h-[38px] text-xs font-semibold bg-[#EEEEEE] border border-zinc-300 rounded-xl px-2.5 py-1.5 text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer"
                  >
                    <option value="">-- Pilih Kapster --</option>
                    {therapists.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#EEEEEE] flex items-center justify-center text-[#000000] animate-pulse">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="max-w-[200px]">
              <span className="font-bold text-[#000000] block text-xs">Keranjang Kosong</span>
              <span className="text-[10px] text-zinc-500 font-medium block mt-1 leading-relaxed">
                Pilih layanan dari katalog di sebelah kiri untuk menambah ke keranjang.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Pricing Summary */}
      <div className="p-4 bg-[#EEEEEE]/50 border-t border-[#EEEEEE] space-y-2 text-xs font-semibold">
        <div className="flex justify-between items-center gap-2">
          <span className="text-zinc-500 font-normal truncate">Subtotal</span>
          <span className="font-bold font-mono text-zinc-800 whitespace-nowrap text-right flex-shrink-0">
            Rp {subtotal.toLocaleString('id-ID')}
          </span>
        </div>
        {discountAmount > 0 && activeDiscount && (
          <div className="flex justify-between items-center text-green-600 gap-2">
            <span className="font-normal truncate">
              Diskon ({activeDiscount.nama})
            </span>
            <span className="font-bold font-mono whitespace-nowrap text-right flex-shrink-0">
              - Rp {discountAmount.toLocaleString('id-ID')}
            </span>
          </div>
        )}
        <div className="pt-2.5 border-t border-zinc-300 flex justify-between items-center gap-2">
          <span className="text-sm font-extrabold text-[#000000] truncate">Grand Total</span>
          <span className="text-sm font-extrabold text-[#000000] font-mono whitespace-nowrap text-right flex-shrink-0">
            Rp {grandTotal.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* Payment Selection */}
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
              className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider text-center border-b-2 transition-all cursor-pointer ${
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
              className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider text-center border-b-2 transition-all cursor-pointer ${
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
                  className={`w-full bg-[#EEEEEE] border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#000000] transition-all text-[#000000] ${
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

      {/* Checkout Execution Button */}
      <div className="p-4 pt-3 bg-white">
        <button
          onClick={handleCheckout}
          disabled={isCheckoutDisabled}
          id="checkout-btn"
          className={`w-full py-3.5 rounded-full font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
            isCheckoutDisabled
              ? 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed opacity-50 shadow-none'
              : 'bg-[#000000] text-white hover:bg-zinc-800 shadow-md hover:-translate-y-0.5 active:translate-y-0'
          }`}
        >
          <FileText className="w-4 h-4 flex-shrink-0" />
          Checkout &amp; Print Struk
        </button>
        {hasPendingClose ? (
          <p className="text-center text-[10px] text-[#DC2626] font-bold uppercase tracking-wide mt-2 flex items-center justify-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />
            Shift closed pending offline flush.
          </p>
        ) : isCheckoutDisabled && cart.length > 0 ? (
          <p className="text-center text-[10px] text-[#DC2626] font-bold uppercase tracking-wide mt-2">
            Isi verifikasi pembayaran offline.
          </p>
        ) : null}
      </div>

    </aside>
  );
}
