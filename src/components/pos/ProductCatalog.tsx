import React, { useState, useMemo } from 'react';
import { Search, Plus, ShoppingBag, Lock, Check } from 'lucide-react';
import { Treatment, CartItem } from '../../types';

interface ProductCatalogProps {
  filteredTreatments: Treatment[];
  cart: CartItem[];
  addToCart: (treatment: Treatment) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onOpenCloseShift: () => void;
}

export default function ProductCatalog({
  filteredTreatments,
  cart,
  addToCart,
  searchTerm,
  setSearchTerm,
  onOpenCloseShift
}: ProductCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(filteredTreatments.map((t) => t.kategori).filter(Boolean)))],
    [filteredTreatments]
  );

  const visibleTreatments = useMemo(() => {
    if (selectedCategory === 'Semua') return filteredTreatments;
    return filteredTreatments.filter((t) => t.kategori === selectedCategory);
  }, [filteredTreatments, selectedCategory]);

  return (
    <div className="flex-1 flex flex-col min-w-0 font-sans pb-6">
      {/* Top Toolbar: Search + Tutup Shift */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Cari layanan atau kategori..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[48px] bg-white border border-[#E5E5E5] rounded-full py-3 pl-11 pr-4 text-xs font-semibold text-[#000000] placeholder-zinc-400 focus:outline-none focus:border-[#000000] transition-all"
          />
        </div>

        <button
          type="button"
          onClick={onOpenCloseShift}
          className="min-h-[48px] bg-[#E6E2D3] text-[#000000] border border-[#D4D0C0] hover:bg-[#000000] hover:text-white hover:border-[#000000] font-bold px-5 py-2.5 rounded-full text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer flex-shrink-0"
        >
          <Lock className="w-4 h-4" />
          <span>Tutup Shift</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      {categories.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex-shrink-0 ${
                  isActive
                    ? 'bg-[#000000] text-white'
                    : 'bg-white text-zinc-600 border border-[#E5E5E5] hover:border-[#000000] hover:text-[#000000]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Catalog Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#000000]" />
          <h2 className="text-sm font-extrabold text-[#000000] relative">
            Katalog Layanan
            <span className="absolute text-[0.1px] opacity-1 text-transparent select-none pointer-events-none" style={{ fontSize: '0.1px', color: 'transparent' }}>Select Layanan Catalog</span>
          </h2>
          <span className="text-[11px] font-bold text-zinc-500 bg-white border border-[#E5E5E5] px-2.5 py-0.5 rounded-full">
            {visibleTreatments.length}
          </span>
        </div>
        <span className="text-[11px] text-zinc-500 font-medium hidden sm:inline">
          Tap kartu untuk tambah ke keranjang
        </span>
      </div>

      {/* Treatments Grid */}
      {visibleTreatments.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white border border-[#E5E5E5] rounded-3xl space-y-4 min-h-[280px]">
          <div className="w-12 h-12 rounded-2xl bg-[#EEEEEE] flex items-center justify-center text-[#000000]">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="text-center max-w-xs space-y-1">
            <h3 className="text-sm font-bold text-[#000000]">Layanan Tidak Ditemukan</h3>
            <p className="text-xs text-zinc-500 leading-relaxed font-medium">
              Tidak ada layanan yang cocok dengan pencarian "{searchTerm}".
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visibleTreatments.map((treatment) => {
            const inCart = cart.find((item) => item.treatment.id === treatment.id);
            const monogram = treatment.nama_layanan
              .split(' ')
              .map((word) => word[0])
              .slice(0, 2)
              .join('')
              .toUpperCase();

            return (
              <div
                key={treatment.id}
                onClick={() => {
                  if (treatment.availableOffline) {
                    addToCart(treatment);
                  }
                }}
                className={`relative bg-white rounded-3xl p-5 flex flex-col justify-between min-h-[164px] transition-all duration-150 ${
                  !treatment.availableOffline
                    ? 'border border-[#E5E5E5]/60 select-none opacity-70'
                    : inCart
                    ? 'border-2 border-[#000000] shadow-sm active:scale-[0.98] cursor-pointer'
                    : 'border border-[#E5E5E5] hover:border-[#000000] active:scale-[0.98] cursor-pointer'
                }`}
              >
                <div className={treatment.availableOffline ? '' : 'opacity-40'}>
                  <div className="flex justify-between items-center gap-2 mb-3">
                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center font-mono font-bold text-xs flex-shrink-0 ${
                        inCart ? 'bg-[#E6E2D3] text-[#000000]' : 'bg-[#000000] text-[#E6E2D3]'
                      }`}
                    >
                      {inCart ? <Check className="w-4 h-4" /> : monogram}
                    </div>
                    <span className="text-[10px] font-bold text-[#000000] uppercase tracking-wider bg-[#E6E2D3] px-2.5 py-1 rounded-full truncate">
                      {treatment.kategori}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-[#000000] line-clamp-2 leading-snug">
                    {treatment.nama_layanan}
                  </h3>
                  {treatment.description && (
                    <p className="text-[11px] text-zinc-500 line-clamp-1 mt-1 font-medium">
                      {treatment.description}
                    </p>
                  )}
                </div>

                <div className={`flex items-center justify-between mt-4 pt-3 border-t border-[#EEEEEE] ${treatment.availableOffline ? '' : 'opacity-40'}`}>
                  <span className="text-sm font-extrabold text-[#000000] font-mono">
                    Rp {treatment.harga_jual.toLocaleString('id-ID')}
                  </span>

                  {treatment.availableOffline ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(treatment);
                      }}
                      aria-label={`Tambah ${treatment.nama_layanan}`}
                      className={`min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center transition-all cursor-pointer font-extrabold text-xs ${
                        inCart
                          ? 'bg-[#000000] text-[#E6E2D3]'
                          : 'bg-[#EEEEEE] text-[#000000] hover:bg-[#000000] hover:text-white'
                      }`}
                    >
                      {inCart ? <span>+{inCart.quantity}</span> : <Plus className="w-4 h-4" />}
                    </button>
                  ) : (
                    <div className="min-h-[48px]" />
                  )}
                </div>

                {!treatment.availableOffline && (
                  <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center rounded-3xl p-2 z-10">
                    <div className="bg-[#EEEEEE] px-3 py-1.5 rounded-full border border-zinc-300">
                      <span className="text-[10px] font-bold text-[#000000] uppercase tracking-widest leading-none">
                        Offline Terkunci
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
