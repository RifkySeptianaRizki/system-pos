import React from 'react';
import { CheckCircle, FileText, Phone, Instagram, MapPin, Sparkle, Heart, Wallet, RotateCcw, Lock, AlertCircle, MessageCircle } from 'lucide-react';
import { CartItem, Customer, Discount, CashShift } from '../../types';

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
  activeDiscount: Discount | null;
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
  activeDiscount,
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
  
  // Calculate cash & change dynamically based on input, default to grandTotal if empty or non-cash
  const cashPaidVal = customCashPaid ? parseFloat(customCashPaid) : grandTotal;
  const cashPaid = paymentMethod === 'Cash' ? (isNaN(cashPaidVal) ? grandTotal : cashPaidVal) : grandTotal;
  const changeAmount = Math.max(0, cashPaid - grandTotal);

  const handleShareWhatsApp = () => {
    const itemsLines = cart.map((item) => {
      const lineTotal = (item.treatment.harga_jual * item.quantity).toLocaleString('id-ID');
      const unitPrice = item.treatment.harga_jual.toLocaleString('id-ID');
      const kapsterLine = item.therapist_name ? `\n  Kapster: ${item.therapist_name}` : '';
      return `• ${item.treatment.nama_layanan}\n  ${item.quantity} × Rp ${unitPrice} = Rp ${lineTotal}${kapsterLine}`;
    });

    const lines = [
      '*FENINA BARBERSHOP*',
      'Jl. Rodeo Drive No.27 Blok B6, Mekarmukti, Cikarang Utara',
      '--------------------------------',
      `No. Nota : ${receiptNumber}`,
      `Tanggal  : ${formattedDate} ${formattedTime}`,
      `Kasir    : ${kasirName}`,
      `Pelanggan: ${currentCustomerName}`,
      '--------------------------------',
      ...itemsLines,
      '--------------------------------',
      `Subtotal : Rp ${subtotal.toLocaleString('id-ID')}`,
      ...(discountAmount > 0 && activeDiscount
        ? [`Diskon (${activeDiscount.nama}): - Rp ${discountAmount.toLocaleString('id-ID')}`]
        : []),
      `*TOTAL   : Rp ${grandTotal.toLocaleString('id-ID')}*`,
      `Metode   : ${paymentMethod}`,
      ...(paymentMethod === 'Cash'
        ? [
            `Tunai    : Rp ${cashPaid.toLocaleString('id-ID')}`,
            `Kembalian: Rp ${changeAmount.toLocaleString('id-ID')}`,
          ]
        : []),
      '--------------------------------',
      'Terima kasih atas kunjungan Anda di Fenina Barbershop!',
      'Instagram: @feninabarbershop',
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
      {/* Thermal 58mm Print Stylesheet (works from POS & Transaction History) */}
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
            width: 58mm !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            font-family: Georgia, serif !important;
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
          @page {
            size: 58mm auto;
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
          
          {/* LEFT: Thermal Receipt Preview Tray */}
          <div className="md:col-span-5 bg-[#EEEEEE]/70 p-5 flex justify-center items-start border-b md:border-b-0 md:border-r border-[#E5E5E5]">
            <div
              id="thermal-receipt-area"
              className="w-[240px] bg-white border border-zinc-200 rounded-2xl shadow-sm text-zinc-950 p-3.5 select-all relative overflow-hidden"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              {/* Header */}
              <div className="flex flex-col items-center mb-2">
                <img
                  src="/fenina-logo.webp"
                  alt="Fenina Barbershop"
                  className="w-10 h-10 rounded-lg object-contain mb-1 grayscale contrast-200"
                />
                <h1 className="text-[12px] font-bold text-center uppercase tracking-[0.08em] text-black font-serif leading-tight mt-1">
                  FENINA BARBERSHOP
                </h1>
                
                <div className="w-full flex items-center justify-center my-1.5 opacity-80">
                  <div className="h-[0.5px] bg-black flex-1" />
                  <div className="mx-1 text-[8px] text-black">✦</div>
                  <div className="h-[0.5px] bg-black flex-1" />
                </div>

                <div className="w-full text-[7.5px] text-black leading-relaxed text-center space-y-0.5">
                  <div className="flex items-center justify-center gap-1">
                    <Phone className="w-2.5 h-2.5 shrink-0 text-black" />
                    <span>+62 812 8114 7726</span>
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    <Instagram className="w-2.5 h-2.5 shrink-0 text-black" />
                    <span>@FENINABARBERSHOP</span>
                  </div>
                  <div className="flex items-center justify-center gap-0.5 px-1 mt-0.5">
                    <MapPin className="w-2.5 h-2.5 shrink-0 text-black mt-0.5 self-start" />
                    <span className="leading-tight text-black">
                      Jalan Hollywood Boulevard Ruko, Jl. Rodeo Drive No.27 Blok B6, Mekarmukti, Cikarang Utara, Bekasi 17530
                    </span>
                  </div>
                </div>

                <div className="w-full h-[0.5px] bg-black my-2 opacity-60" />
                <p className="text-[9px] font-bold tracking-[0.2em] text-black font-serif my-0.5">
                  NOTA KASIR
                </p>
              </div>

              {/* Metadata Section */}
              <div className="w-full border-t border-b border-zinc-900 py-1.5 my-2 space-y-0.5 text-[8.5px] font-mono text-zinc-900">
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>No. Nota</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span className="font-bold whitespace-nowrap">{receiptNumber}</span>
                </div>
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Tanggal</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span>{formattedDate}</span>
                </div>
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Jam</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span>{formattedTime}</span>
                </div>
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Kasir</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span className="font-bold">{kasirName}</span>
                </div>
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Pelanggan</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span className="font-bold break-all" style={{ maxWidth: '138px' }}>{currentCustomerName}</span>
                </div>
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Status</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span className="font-bold">{isOnline ? 'CLOUD SYNCED' : 'TERCATAT LOKAL'}</span>
                </div>
                <div className="flex w-full">
                  <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Metode</span>
                  <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                  <span className="font-bold">{paymentMethod}</span>
                </div>
                {!isOnline && paymentMethod !== 'Cash' && (
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '72px', flexShrink: 0 }}>Verif.</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span className="font-medium">
                      {offlineVerificationMode === 'photo' ? 'JPEG OK' : senderName}
                    </span>
                  </div>
                )}
              </div>

              {/* Items Table */}
              <table className="w-full border-collapse font-mono text-[8px] text-zinc-900 mt-2">
                <thead>
                  <tr className="border-t border-b border-zinc-900 font-bold">
                    <th className="text-left py-1 font-bold" style={{ width: '105px', paddingLeft: '1px' }}>LAYANAN</th>
                    <th className="border-l border-zinc-300 border-dotted text-center py-1 font-bold" style={{ width: '25px' }}>QTY</th>
                    <th className="border-l border-zinc-300 border-dotted text-center py-1 font-bold" style={{ width: '40px' }}>HARGA</th>
                    <th className="border-l border-zinc-300 border-dotted text-right py-1 pr-1 font-bold" style={{ width: '50px' }}>SUBTOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {cart.map((item, idx) => (
                    <tr key={item.treatment.id} className={idx % 2 === 1 ? 'bg-zinc-50' : ''}>
                      <td className="py-1 text-left align-top" style={{ width: '105px', paddingLeft: '1px' }}>
                        <div className="flex items-start gap-1 pr-0.5">
                          <Sparkle className="w-2 h-2 text-zinc-700 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="leading-tight break-words font-medium block">{item.treatment.nama_layanan}</span>
                            {item.therapist_name && (
                              <span className="text-[7px] text-zinc-600 block leading-tight">
                                Kapster: {item.therapist_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="border-l border-zinc-300 border-dotted text-center align-middle font-bold" style={{ width: '25px' }}>
                        {item.quantity}
                      </td>
                      <td className="border-l border-zinc-300 border-dotted text-center align-middle text-zinc-700" style={{ width: '40px' }}>
                        {(item.treatment.harga_jual / 1000).toFixed(0)}.000
                      </td>
                      <td className="border-l border-zinc-300 border-dotted text-right pr-1 align-middle font-bold" style={{ width: '50px' }}>
                        {((item.treatment.harga_jual * item.quantity) / 1000).toFixed(0)}.000
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals */}
              <div className="border-t border-zinc-900 mt-1 pt-1.5 space-y-1 text-[8.5px] font-mono">
                <div className="flex justify-between items-center text-zinc-700">
                  <span>SUBTOTAL</span>
                  <span className="font-medium text-zinc-900">Rp {subtotal.toLocaleString('id-ID')}</span>
                </div>
                {discountAmount > 0 && activeDiscount && (
                  <div className="flex justify-between items-center text-zinc-700">
                    <span>DISKON ({activeDiscount.nama})</span>
                    <span className="font-bold text-zinc-950">- Rp {discountAmount.toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div className="border-t border-zinc-900 border-double pt-1.5 mt-1 text-[10px] font-bold flex justify-between items-center text-zinc-950 font-serif">
                  <span>TOTAL</span>
                  <span>Rp {grandTotal.toLocaleString('id-ID')}</span>
                </div>
              </div>

              {/* Payment Info */}
              <div className="border-t border-zinc-900 border-dotted mt-2 pt-1.5 space-y-1 text-[8.5px] font-mono text-zinc-700">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1">
                    <Wallet className="w-2.5 h-2.5 text-zinc-800" />
                    <span>{paymentMethod === 'Cash' ? 'Tunai (Cash)' : paymentMethod}</span>
                  </div>
                  <span className="font-medium text-zinc-900">Rp {cashPaid.toLocaleString('id-ID')}</span>
                </div>
                {paymentMethod === 'Cash' && (
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1">
                      <RotateCcw className="w-2.5 h-2.5 text-zinc-800" />
                      <span>Kembalian</span>
                    </div>
                    <span className="font-bold text-zinc-950">Rp {changeAmount.toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="border-t border-zinc-900 border-dotted mt-3 pt-2 text-center text-[7.5px] text-zinc-650 space-y-1.5">
                <div className="flex flex-col items-center">
                  <p className="font-serif italic text-[10px] font-bold text-zinc-900 leading-none">Terima Kasih</p>
                  <p className="text-[8px] font-semibold text-zinc-700 leading-tight">Atas Kunjungan Anda!</p>
                  <Heart className="w-2 h-2 text-zinc-900 fill-zinc-900 mt-0.5" />
                </div>
                <div className="text-[7.5px] leading-tight space-y-0.5 pt-0.5 border-t border-zinc-200 border-dotted font-serif">
                  <p className="font-medium text-black">Follow Instagram: @feninabarbershop</p>
                  <p className="font-medium text-black">WA: +62 812 8114 7726</p>
                </div>
                <div className="flex justify-center text-[10px] text-black font-serif pt-0.5">✦</div>
              </div>
            </div>
          </div>

          {/* RIGHT: Clean Action Controls (No-scroll on Tablet/Desktop) */}
          <div className="md:col-span-7 p-6 flex flex-col justify-between gap-5 no-print bg-white">
            <div className="space-y-4">
              {/* Total Highlight Strip */}
              <div className="bg-[#000000] text-white rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6E2D3] block">Total Bayar</span>
                  <span className="text-xl font-extrabold font-mono">Rp {grandTotal.toLocaleString('id-ID')}</span>
                </div>
                {paymentMethod === 'Cash' && (
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">Kembalian</span>
                    <span className="text-base font-extrabold font-mono text-[#E6E2D3]">
                      Rp {changeAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                )}
              </div>

              {/* Cash Received Input */}
              {paymentMethod === 'Cash' && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                    Uang Diterima (Tunai)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                    <input
                      type="number"
                      value={customCashPaid}
                      onChange={(e) => setCustomCashPaid(e.target.value)}
                      placeholder={grandTotal.toString()}
                      className="w-full min-h-[48px] text-sm py-2.5 pl-10 pr-4 rounded-2xl border border-[#E5E5E5] bg-[#EEEEEE]/60 focus:bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-bold font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[grandTotal, Math.ceil(grandTotal / 50000) * 50000, Math.ceil(grandTotal / 100000) * 100000]
                      .filter((val, i, self) => self.indexOf(val) === i)
                      .map((suggestedVal) => (
                        <button
                          key={suggestedVal}
                          type="button"
                          onClick={() => setCustomCashPaid(suggestedVal.toString())}
                          className="min-h-[38px] px-3.5 text-xs font-bold bg-[#EEEEEE] text-[#000000] rounded-full hover:bg-[#E6E2D3] transition-colors cursor-pointer font-mono"
                        >
                          Rp {suggestedVal.toLocaleString('id-ID')}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* WhatsApp Share (Compact 1-Row Input + Button) */}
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
                    className="flex-1 min-w-0 min-h-[48px] text-xs px-4 py-2.5 rounded-full border border-[#E5E5E5] bg-[#EEEEEE]/60 focus:bg-white focus:outline-none focus:border-[#000000] text-[#000000] font-semibold"
                  />
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="min-h-[48px] px-5 bg-[#E6E2D3] text-[#000000] hover:bg-[#DCD7C5] font-extrabold text-xs uppercase tracking-wider rounded-full cursor-pointer flex items-center gap-2 transition-colors flex-shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Kirim WA</span>
                  </button>
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full min-h-[50px] bg-[#000000] text-white font-bold uppercase tracking-wider text-xs px-4 rounded-full hover:bg-zinc-800 cursor-pointer flex justify-center items-center gap-2 transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>Cetak Struk</span>
                </button>
              </div>
            </div>

            {/* Bottom Completion & Void Actions */}
            <div className="pt-3 border-t border-[#EEEEEE] space-y-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] bg-[#E6E2D3] text-[#000000] font-extrabold uppercase tracking-wider text-xs px-4 rounded-full hover:bg-[#DCD7C5] cursor-pointer transition-colors"
              >
                Selesai
              </button>

              {!isVoided && (
              <div>
              {!showVoidInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setVoidError?.('');
                    setShowVoidInput(true);
                  }}
                  className="w-full min-h-[46px] bg-red-600 text-white hover:bg-red-700 font-bold uppercase tracking-wider text-xs rounded-full transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {!canDirectVoid && <Lock className="w-3.5 h-3.5" />}
                  <span>{canDirectVoid ? 'Void / Batalkan Transaksi' : 'Void Transaksi (Otorisasi Owner)'}</span>
                </button>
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
            )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
