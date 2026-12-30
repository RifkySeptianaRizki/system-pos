import React from 'react';
import { AlertCircle } from 'lucide-react';
import { FidelityAnnotation } from '../../design-system/fidelity';

interface CustomerSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  captureName: string;
  setCaptureName: (name: string) => void;
  captureWA: string;
  setCaptureWA: (wa: string) => void;
  captureError: string;
  handleSkipCapture: () => void;
  handleSaveCapture: () => void;
}

export default function CustomerSelector({
  isOpen,
  onClose,
  captureName,
  setCaptureName,
  captureWA,
  setCaptureWA,
  captureError,
  handleSkipCapture,
  handleSaveCapture,
}: CustomerSelectorProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-md" onClick={handleSkipCapture} />
      
      {/* Modal Container */}
      <div className="relative bg-white text-[#121212] max-w-sm w-full rounded-3xl p-6 shadow-premium-lg border border-[#E4DDD3] anim-zoom-in space-y-4">
        
        {/* Title */}
        <div className="text-center">
          <h3 className="text-sm font-bold text-[#121212]">Tautkan Pelanggan</h3>
          <p className="text-[10px] text-[#6F6A63] font-semibold mt-1">
            Simpan nama &amp; nomor HP pelanggan untuk riwayat kunjungan (sesuai persetujuan UU PDP).
          </p>
        </div>

        <FidelityAnnotation
          epic="E8"
          screen="M-06"
          lowfiLabel="Tautkan Pelanggan Opsional · Privasi UU PDP"
          midfiNote="Pencatatan data pelanggan pasca-checkout bersifat opsional dan tunduk pada persetujuan privasi UU PDP."
        />
        
        {/* Error Alert */}
        {captureError && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[10px] font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{captureError}</span>
          </div>
        )}

        {/* Form Inputs */}
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#000000] block">Nama Pelanggan</label>
            <input
              type="text"
              id="capture-customer-name"
              value={captureName}
              onChange={(e) => setCaptureName(e.target.value)}
              placeholder="Masukkan nama pelanggan (opsional)"
              className="w-full bg-[#EEEEEE] border border-zinc-300 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#000000] block">Nomor WhatsApp</label>
            <input
              type="tel"
              id="capture-customer-wa"
              value={captureWA}
              onChange={(e) => setCaptureWA(e.target.value)}
              placeholder="Contoh: 081234567890 (opsional)"
              className="w-full bg-[#EEEEEE] border border-zinc-300 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000]"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            id="capture-skip-btn"
            onClick={handleSkipCapture}
            className="flex-1 py-3 text-xs font-bold uppercase tracking-wider text-[#000000] hover:bg-[#EEEEEE] border border-zinc-300 rounded-xl transition-all cursor-pointer"
          >
            Lewati
          </button>
          <button
            type="button"
            id="capture-save-btn"
            onClick={handleSaveCapture}
            className="flex-1 py-3 text-xs font-bold uppercase tracking-wider text-white bg-[#000000] hover:bg-zinc-800 rounded-xl shadow-premium-sm transition-all cursor-pointer"
          >
            Simpan
          </button>
        </div>

      </div>
    </div>
  );
}