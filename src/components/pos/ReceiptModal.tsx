import React from 'react';
import { CheckCircle, FileText, Lock, AlertCircle, MessageCircle } from 'lucide-react';
import { CartItem, Customer, Discount, CashShift } from '../../types';
import { CAKEPIN_TAGLINE, DEFAULT_TENANT_BRANCHES, TenantBranch } from '../../utils/tenantConfig';
import { FidelityAnnotation } from '../../design-system/fidelity';

function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits === '000000000000') return '';
  if (digits.startsWith('08')) return `62${digits.slice(1)}`;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeBranch?: TenantBranch;
  transactionId?: string | null;
  transactionDate?: string | null;
  isVoided?: boolean;
  voidReasonDisplay?: string | null;
  activeShift: CashShift | null;
  capturedCustomerName: string;
  activeCustomer: Customer;
  CHECKOUT_V2_ENABLED: boolean;
  paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
  isOnline: boolean;
  offlineVerificationMode: 'sender' | 'photo';
  senderName: string;
  cart: CartItem[];
  subtotal: number;
  discountAmount: number;
  discountLabel?: string | null;
  activeDiscount: Discount | null;
  tipAmount?: number;
  grandTotal: number;
  showVoidInput: boolean;
  setShowVoidInput: (show: boolean) => void;
  voidReason: string;
  setVoidReason: (reason: string) => void;
  handleVoidTransaction: (ownerAuth?: { identifier: string; password: string }) => void;
  isVoiding: boolean;
  canDirectVoid?: boolean;
  voidError?: string;
  setVoidError?: (err: string) => void;
}

export default function ReceiptModal({
  isOpen,
  onClose,
  activeBranch = DEFAULT_TENANT_BRANCHES[0],
  transactionId,
  transactionDate,
  isVoided = false,
  voidReasonDisplay = null,
  activeShift,
  capturedCustomerName,
  activeCustomer,
  CHECKOUT_V2_ENABLED,
  paymentMethod,
  isOnline,
  offlineVerificationMode,
  senderName,
  cart,
  subtotal,
  discountAmount,
  discountLabel = null,
  activeDiscount,
  tipAmount = 0,
  grandTotal,
  showVoidInput,
  setShowVoidInput,
  voidReason,
  setVoidReason,
  handleVoidTransaction,
  isVoiding,
  canDirectVoid = false,
  voidError = '',
  setVoidError,
}: ReceiptModalProps) {
  // State hooks MUST be called unconditionally before early return
  const [customCashPaid, setCustomCashPaid] = React.useState<string>('');
  const [ownerIdentifier, setOwnerIdentifier] = React.useState<string>('');
  const [ownerPassword, setOwnerPassword] = React.useState<string>('');
  const [waPhone, setWaPhone] = React.useState<string>('');
  const [paperSize, setPaperSize] = React.useState<'58mm' | '80mm'>(() => {
    try {
      const stored = localStorage.getItem('cakepin_receipt_paper_size') || localStorage.getItem('fenina_receipt_paper_size');
      return stored === '80mm' ? '80mm' : '58mm';
    } catch {
      return '58mm';
    }
  });

  const handlePaperSizeChange = (size: '58mm' | '80mm') => {
    setPaperSize(size);
    try {
      localStorage.setItem('cakepin_receipt_paper_size', size);
    } catch {
      // Ignore storage errors in private mode
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      const rawPhone = activeCustomer?.phone || '';
      setWaPhone(rawPhone && rawPhone !== '000000000000' ? rawPhone : '');
    }
  }, [isOpen, activeCustomer?.phone]);

  if (!isOpen) return null;

  const currentCustomerName = CHECKOUT_V2_ENABLED ? capturedCustomerName : activeCustomer.name;
  const kasirName = (activeShift?.operator_name || 'Front Desk').toUpperCase();
  const receiptNumber = transactionId
    ? `INV-${transactionId.slice(0, 8).toUpperCase()}`
    : `INV-${Date.now().toString(36).toUpperCase()}`;
  const receiptDateObj = transactionDate ? new Date(transactionDate) : new Date();
  const formattedDate = receiptDateObj.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric' });
  const formattedTime = receiptDateObj.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
  
  // Calculate cash & change dynamically based on total payable (omset + tip)
  const resolvedDiscountLabel = discountLabel || activeDiscount?.nama || 'Diskon';
  const amountToCollect = grandTotal + (tipAmount || 0);
  const cashPaidVal = customCashPaid ? parseFloat(customCashPaid) : amountToCollect;
  const cashPaid = paymentMethod === 'Cash' ? (isNaN(cashPaidVal) ? amountToCollect : cashPaidVal) : amountToCollect;
  const changeAmount = Math.max(0, cashPaid - amountToCollect);
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  const paymentMethodLabel = paymentMethod === 'Cash' ? 'Cash' : paymentMethod;

  const handleShareWhatsApp = () => {
    const itemsLines = cart.map((item) => {
      const lineTotal = (item.treatment.harga_jual * item.quantity).toLocaleString('id-ID');
      const unitPrice = item.treatment.harga_jual.toLocaleString('id-ID');
      const kapsterLine = item.therapist_name ? `\n  Kapster: ${item.therapist_name}` : '';
      return `• ${item.treatment.nama_layanan}\n  ${item.quantity} × Rp ${unitPrice} = Rp ${lineTotal}${kapsterLine}`;
    });

    const lines = [
      `*${activeBranch.name.toUpperCase()}*`,
      activeBranch.address,
      '--------------------------------',
      `No. Nota : ${receiptNumber}`,
      `Tanggal  : ${formattedDate} ${formattedTime}`,
      `Kasir    : ${kasirName}`,
      `Pelanggan: ${currentCustomerName}`,
      '--------------------------------',
      ...itemsLines,
      '--------------------------------',
      `Subtotal : Rp ${subtotal.toLocaleString('id-ID')}`,
      ...(discountAmount > 0
        ? [`Diskon (${resolvedDiscountLabel}): - Rp ${discountAmount.toLocaleString('id-ID')}`]
        : []),
      `*TOTAL   : Rp ${grandTotal.toLocaleString('id-ID')}*`,
      ...(tipAmount > 0
        ? [
            `Tip Kapster: Rp ${tipAmount.toLocaleString('id-ID')}`,
            `*TOTAL BAYAR: Rp ${amountToCollect.toLocaleString('id-ID')}*`,
          ]
        : []),
      `Metode   : ${paymentMethod}`,
      ...(paymentMethod === 'Cash'
        ? [
            `Tunai    : Rp ${cashPaid.toLocaleString('id-ID')}`,
            `Kembalian: Rp ${changeAmount.toLocaleString('id-ID')}`,
          ]
        : []),
      '--------------------------------',
      `Terima kasih! ${CAKEPIN_TAGLINE}`,
      `Instagram: ${activeBranch.instagram}`,
    ];

    const encodedMessage = encodeURIComponent(lines.join('\n'));
    const normalizedPhone = normalizeWhatsAppNumber(waPhone);
    const waUrl = normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encodedMessage}`
      : `https://wa.me/?text=${encodedMessage}`;

    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 font-sans">
      {/* Thermal 58mm / 80mm Print Stylesheet (works from POS & Transaction History) */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @media print {
          body * {
            visibility: hidden !important;
            background: none !important;
            box-shadow: none !important;
          }
          #thermal-receipt-area,
          #thermal-receipt-area * {
            visibility: visible !important;
          }
          #thermal-receipt-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: ${paperSize} !important;
            max-height: none !important;
            overflow: visible !important;
            padding: ${paperSize === '80mm' ? '3mm' : '2mm'} !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            font-family: Arial, Helvetica, sans-serif !important;
          }
          #thermal-receipt-area * {
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          #thermal-receipt-area .font-mono,
          #thermal-receipt-area .font-mono * {
            font-family: 'Courier New', Courier, monospace !important;
          }
          #thermal-receipt-area img.thermal-mono-logo {
            filter: grayscale(100%) contrast(1000%) !important;
          }
          @page {
            size: ${paperSize} auto;
            margin: 0;
          }
        }
      `}} />
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
      
      {/* Clean 2-Column Responsive Modal (Split on Tablet/Desktop, Stacked on Phone) */}
      <div className="relative bg-white text-[#000000] max-w-4xl w-full rounded-3xl shadow-2xl border border-[#E5E5E5] max-h-[94dvh] overflow-hidden flex flex-col anim-zoom-in">
        
        {/* Top Modal Header (Compact & Clear) */}
        <div className="px-5 py-4 border-b border-[#EEEEEE] flex items-center justify-between gap-3 flex-shrink-0 no-print bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-full border flex items-center justify-center flex-shrink-0 ${
              isVoided ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
            }`}>
              {isVoided ? (
                <AlertCircle className="text-red-600 w-5 h-5" />
              ) : (
                <CheckCircle className="text-green-600 w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-[#000000] leading-tight">
                  {isVoided ? 'Transaksi Dibatalkan (Void)' : 'Transaksi Sukses'}
                </h3>
                <span className="text-[10px] font-mono font-bold bg-[#E6E2D3] text-[#000000] px-2.5 py-0.5 rounded-full">
                  {receiptNumber}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 font-medium truncate mt-0.5">
                {isVoided && voidReasonDisplay
                  ? `Alasan: ${voidReasonDisplay}`
                  : `${isOnline ? 'Tersinkronisasi ke cloud' : 'Tersimpan di antrean lokal (offline)'} · ${paymentMethod}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#EEEEEE] hover:bg-[#E6E2D3] text-[#000000] font-bold flex items-center justify-center cursor-pointer transition-colors flex-shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Modal Body: Left Receipt Preview | Right Controls */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-12">
          
          {/* LEFT: Clean Modern Thermal Receipt Preview */}
          <div className="md:col-span-5 bg-[#EEEEEE]/70 p-5 flex justify-center items-start border-b md:border-b-0 md:border-r border-[#E5E5E5]">
            <div
              id="thermal-receipt-area"
              className={`${paperSize === '80mm' ? 'w-[285px]' : 'w-[240px]'} bg-white border border-zinc-200 rounded-2xl shadow-sm text-[#000000] px-4 py-5 select-all relative overflow-hidden transition-all duration-200 font-sans`}
            >
              {/* Header (Centered Solid Monochrome CKPN Logo & Dynamic Branch Info) */}
              <div className="flex flex-col items-center text-center">
                <div className="fidelity-media-slot w-12 h-12 rounded-xl mb-2 overflow-hidden flex items-center justify-center" data-slot-label="CKPN MONO">
                  <img
                    src="/white.png"
                    alt="Emblem Monokrom CKPN Cakepin"
                    width={48}
                    height={48}
                    className="thermal-mono-logo w-full h-full object-contain grayscale contrast-[300%]"
                  />
                </div>
                <h1 className="text-[13px] font-extrabold text-[#121212] tracking-tight leading-tight">
                  {activeBranch.name}
                </h1>
                <p className="text-[9px] text-zinc-700 leading-snug mt-1 px-1">
                  {activeBranch.address}
                </p>
                <p className="text-[9px] text-zinc-700 mt-0.5 tabular-nums">
                  Telp {activeBranch.phone}
                </p>
                <p className="text-[9px] text-zinc-700">
                  {activeBranch.instagram}
                </p>
              </div>

              <div className="border-t border-dashed border-zinc-300 my-3" />

              {/* 2-Column Metadata (Clean, No Heavy Borders) */}
              <div className="flex justify-between items-start gap-2 text-[9px] text-zinc-700 leading-relaxed">
                <div className="space-y-0.5 min-w-0">
                  <div className="tabular-nums font-medium text-[#000000]">{formattedDate}</div>
                  <div className="tabular-nums">{formattedTime}</div>
                  <div className="font-mono font-bold text-[#000000] pt-0.5">{receiptNumber}</div>
                </div>
                <div className="space-y-0.5 text-right min-w-0">
                  <div className="font-semibold text-[#000000] truncate">{kasirName}</div>
                  <div className="truncate max-w-[125px] ml-auto">{currentCustomerName}</div>
                  <div className="text-[8px] text-zinc-500">
                    {isOnline ? 'Cloud Synced' : 'Lokal (Offline)'}
                    {!isOnline && paymentMethod !== 'Cash'
                      ? ` · ${offlineVerificationMode === 'photo' ? 'JPEG' : senderName}`
                      : ''}
                  </div>
                </div>
              </div>

              <div className="border-t border-dashed border-zinc-300 my-3" />

              {/* Numbered Items List */}
              <div className="space-y-2.5 text-[10px]">
                {cart.map((item, idx) => (
                  <div key={item.treatment.id} className="space-y-0.5">
                    <div className="font-bold text-[#000000] leading-snug">
                      {idx + 1}. {item.treatment.nama_layanan}
                    </div>
                    <div className="flex items-baseline justify-between gap-2 pl-3 text-[9px] text-zinc-600">
                      <div className="min-w-0">
                        <span className="tabular-nums">
                          {item.quantity} × {item.treatment.harga_jual.toLocaleString('id-ID')}
                        </span>
                        {item.therapist_name && (
                          <span className="block text-[8.5px] text-zinc-500">
                            Kapster: {item.therapist_name}
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-[#000000] tabular-nums whitespace-nowrap">
                        Rp {(item.treatment.harga_jual * item.quantity).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-zinc-300 my-3" />

              {/* Summary & Payment Totals */}
              <div className="space-y-1 text-[9.5px] text-zinc-700">
                <div className="text-zinc-600 tabular-nums pb-1">
                  Total QTY : <span className="font-semibold text-[#000000]">{totalQty}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Sub Total</span>
                  <span className="tabular-nums text-[#000000]">
                    Rp {subtotal.toLocaleString('id-ID')}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between items-center">
                    <span>Diskon ({resolvedDiscountLabel})</span>
                    <span className="tabular-nums text-[#000000]">
                      - Rp {discountAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 text-[11px] font-extrabold text-[#000000]">
                  <span>{tipAmount > 0 ? 'Total Layanan' : 'Total'}</span>
                  <span className="tabular-nums">Rp {grandTotal.toLocaleString('id-ID')}</span>
                </div>
                {tipAmount > 0 && (
                  <>
                    <div className="flex justify-between items-center">
                      <span>Tip Kapster</span>
                      <span className="tabular-nums text-[#000000]">
                        Rp {tipAmount.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-0.5 text-[11px] font-extrabold text-[#000000]">
                      <span>Total Bayar</span>
                      <span className="tabular-nums">Rp {amountToCollect.toLocaleString('id-ID')}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between items-center pt-0.5">
                  <span>Bayar ({paymentMethodLabel})</span>
                  <span className="tabular-nums text-[#000000]">
                    Rp {cashPaid.toLocaleString('id-ID')}
                  </span>
                </div>
                {paymentMethod === 'Cash' && (
                  <div className="flex justify-between items-center">
                    <span>Kembali</span>
                    <span className="tabular-nums font-semibold text-[#000000]">
                      Rp {changeAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-zinc-300 my-3" />

              {/* Footer */}
              <div className="text-center space-y-1 text-[9px] text-zinc-700 pt-0.5">
                <p className="font-bold text-[#121212] text-[10px]">
                  {CAKEPIN_TAGLINE}
                </p>
                <p>Instagram: {activeBranch.instagram}</p>
                <p className="tabular-nums">WA: {activeBranch.phone}</p>
              </div>
            </div>
          </div>

          {/* RIGHT: Balanced Action Controls */}
          <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 no-print bg-white">
            <div className="space-y-4">
              {/* Total Highlight Strip */}
              <FidelityAnnotation
                epic="E3/E5"
                screen="M-04/M-05"
                lowfiLabel="ESC/POS 58/80mm Monokrom · Void -> PIN Owner + Komisi Rp 0"
                midfiNote="Guard transaksi completed -> voided hanya via PIN Owner + alasan; mengubah komisi snapshot menjadi Rp 0."
              />
              <div className="bg-[#000000] text-white rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6E2D3] block">Total Bayar</span>
                  <span className="text-xl font-extrabold tabular-nums">Rp {amountToCollect.toLocaleString('id-ID')}</span>
                  {tipAmount > 0 && (
                    <span className="text-[10px] font-medium text-zinc-400 block mt-0.5 tabular-nums">
                      Layanan Rp {grandTotal.toLocaleString('id-ID')} + Tip Rp {tipAmount.toLocaleString('id-ID')}
                    </span>
                  )}
                </div>
                {paymentMethod === 'Cash' && (
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">Kembalian</span>
                    <span className="text-base font-extrabold tabular-nums text-[#E6E2D3]">
                      Rp {changeAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
              </div>

              {/* Cash Received Card */}
              {paymentMethod === 'Cash' && (
                <div className="bg-[#F7F7F7] border border-[#EEEEEE] rounded-2xl p-4 space-y-2.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Uang Diterima (Tunai)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                    <input
                      type="number"
                      value={customCashPaid}
                      onChange={(e) => setCustomCashPaid(e.target.value)}
                      placeholder={amountToCollect.toString()}
                      className="w-full min-h-[46px] text-sm py-2 pl-10 pr-4 rounded-xl border border-[#E5E5E5] bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-bold tabular-nums"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[amountToCollect, Math.ceil(amountToCollect / 50000) * 50000, Math.ceil(amountToCollect / 100000) * 100000]
                      .filter((val, i, self) => self.indexOf(val) === i)
                      .map((suggestedVal) => (
                        <button
                          key={suggestedVal}
                          type="button"
                          onClick={() => setCustomCashPaid(suggestedVal.toString())}
                          className="min-h-[36px] px-3.5 text-xs font-bold bg-white border border-[#E5E5E5] text-[#000000] rounded-full hover:bg-[#E6E2D3] transition-colors cursor-pointer tabular-nums"
                        >
                          Rp {suggestedVal.toLocaleString('id-ID')}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Kirim WA & Cetak Struk Card */}
              <div className="bg-[#F7F7F7] border border-[#EEEEEE] rounded-2xl p-4 space-y-3.5">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Kirim Struk via WhatsApp
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="tel"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      placeholder="No. WA (opsional, mis. 0812...)"
                      className="flex-1 min-w-0 min-h-[46px] text-xs px-4 py-2 rounded-full border border-[#E5E5E5] bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-semibold"
                    />
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="min-h-[46px] px-5 bg-[#E6E2D3] text-[#000000] hover:bg-[#DCD7C5] font-extrabold text-xs uppercase tracking-wider rounded-full cursor-pointer flex items-center gap-2 transition-colors flex-shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Kirim WA</span>
                    </button>
                  </div>
                </div>

                <div className="border-t border-[#E5E5E5] pt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Ukuran Kertas Thermal
                    </span>
                    <div className="inline-flex items-center bg-white p-1 rounded-full border border-[#E5E5E5]">
                      {(['58mm', '80mm'] as const).map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => handlePaperSizeChange(size)}
                          className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            paperSize === size
                              ? 'bg-[#000000] text-white'
                              : 'text-zinc-600 hover:text-[#000000]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="w-full min-h-[48px] bg-[#000000] text-white font-bold uppercase tracking-wider text-xs px-4 rounded-full hover:bg-zinc-800 cursor-pointer flex justify-center items-center gap-2 transition-colors"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Cetak Struk ({paperSize})</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Completion & Void Actions */}
            <div className="pt-3 border-t border-[#EEEEEE] space-y-2.5">
              {!showVoidInput ? (
                <div className={`grid gap-2.5 ${!isVoided ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full min-h-[48px] bg-[#E6E2D3] text-[#000000] font-extrabold uppercase tracking-wider text-xs px-4 rounded-full hover:bg-[#DCD7C5] cursor-pointer transition-colors"
                  >
                    Selesai
                  </button>
                  {!isVoided && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoidError?.('');
                        setShowVoidInput(true);
                      }}
                      className="w-full min-h-[48px] bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white font-bold uppercase tracking-wider text-xs px-4 rounded-full transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {!canDirectVoid && <Lock className="w-3.5 h-3.5" />}
                      <span>{canDirectVoid ? 'Void Transaksi' : 'Void (Owner)'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-[#EEEEEE]/70 border border-[#E5E5E5] rounded-2xl p-3.5 space-y-2.5 text-left">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 flex items-center gap-1.5">
                    {!canDirectVoid && <Lock className="w-3.5 h-3.5" />}
                    {canDirectVoid ? 'Alasan Void Transaksi' : 'Otorisasi Owner & Alasan Void'}
                  </p>

                  {voidError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold flex items-start gap-2">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>{voidError}</span>
                    </div>
                  )}

                  {!canDirectVoid && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={ownerIdentifier}
                        onChange={(e) => { setOwnerIdentifier(e.target.value); setVoidError?.(''); }}
                        placeholder="Email / Username Owner"
                        className="w-full min-h-[44px] text-xs px-3.5 rounded-xl border border-zinc-300 bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-semibold"
                      />
                      <input
                        type="password"
                        value={ownerPassword}
                        onChange={(e) => { setOwnerPassword(e.target.value); setVoidError?.(''); }}
                        placeholder="Password / PIN Owner"
                        className="w-full min-h-[44px] text-xs px-3.5 rounded-xl border border-zinc-300 bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-semibold"
                      />
                    </div>
                  )}

                  <input
                    type="text"
                    value={voidReason}
                    onChange={(e) => { setVoidReason(e.target.value); setVoidError?.(''); }}
                    placeholder="Alasan Void (mis. Salah input item)..."
                    className="w-full min-h-[44px] text-xs px-3.5 rounded-xl border border-zinc-300 bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-semibold"
                  />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowVoidInput(false);
                        setVoidError?.('');
                        setOwnerPassword('');
                      }}
                      className="flex-1 min-h-[44px] bg-white border border-zinc-300 text-[#000000] font-bold text-xs rounded-full cursor-pointer hover:bg-[#EEEEEE]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (canDirectVoid) {
                          handleVoidTransaction();
                        } else {
                          handleVoidTransaction({ identifier: ownerIdentifier, password: ownerPassword });
                        }
                      }}
                      disabled={isVoiding || !voidReason.trim() || (!canDirectVoid && (!ownerIdentifier.trim() || !ownerPassword))}
                      className="flex-1 min-h-[44px] bg-red-600 text-white font-bold text-xs rounded-full cursor-pointer hover:bg-red-700 disabled:opacity-50"
                    >
                      {isVoiding ? 'Memproses...' : 'Konfirmasi Void'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
