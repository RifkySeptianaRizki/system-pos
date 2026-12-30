import React from 'react';
import { usePWAUpdate } from '../hooks/usePWAUpdate';
import { RefreshCw, X } from 'lucide-react';

export default function UpdateNotificationBanner() {
  const { needRefresh, triggerUpdate, closeUpdate } = usePWAUpdate();

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-[#121212] text-[#F6F1EA] px-6 py-4 rounded-2xl border border-white/15 shadow-2xl flex items-center gap-4 z-[9999] max-w-[90vw]">
      <div className="flex-1 text-sm font-medium">
        <span className="font-semibold flex items-center gap-2 mb-1">
          <RefreshCw className="w-4 h-4 animate-spin-slow text-[#F2C9B8]" />
          Versi aplikasi baru tersedia
        </span>
        Selesaikan transaksi Anda terlebih dahulu, lalu klik Perbarui Aplikasi untuk menerapkan.
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={triggerUpdate}
          className="bg-[#F2C9B8] hover:bg-[#EAB8A3] text-[#121212] px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
        >
          Perbarui Aplikasi
        </button>
        <button
          type="button"
          onClick={closeUpdate}
          className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
