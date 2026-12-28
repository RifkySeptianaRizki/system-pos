import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Minus,
  ShoppingBag,
  Lock,
  Clock
} from 'lucide-react';
import { Treatment, CartItem } from '../../types';
import { getServiceDummyImage, getServiceFallbackSvg } from '../../utils/serviceThumbnails';

interface ProductCatalogProps {
  filteredTreatments: Treatment[];
  cart: CartItem[];
  addToCart: (treatment: Treatment) => void;
  removeFromCart?: (treatmentId: string) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onOpenCloseShift: () => void;
}

export default function ProductCatalog({
  filteredTreatments,
  cart,
  addToCart,
  removeFromCart,
  searchTerm,
  setSearchTerm,
  onOpenCloseShift
}: ProductCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  const categorySummaries = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredTreatments.forEach((t) => {
      const cat = t.kategori || 'Layanan';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return [
      { name: 'Semua', count: filteredTreatments.length },
      ...Object.entries(counts).map(([name, count]) => ({ name, count })),
    ];
  }, [filteredTreatments]);

  const visibleTreatments = useMemo(() => {
    if (selectedCategory === 'Semua') return filteredTreatments;
    return filteredTreatments.filter((t) => (t.kategori || 'Layanan') === selectedCategory);
  }, [filteredTreatments, selectedCategory]);

  return (
    <div className="flex-1 flex flex-col min-w-0 font-sans pb-6">
      {/* Top Toolbar: Search Input + Tutup Shift */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Cari layanan atau kategori di sini..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[48px] bg-white border border-[#E5E5E5] rounded-2xl py-3 pl-11 pr-4 text-xs font-semibold text-[#000000] placeholder-zinc-400 focus:outline-none focus:border-[#000000] transition-all"
          />
        </div>

        <button
          type="button"
          onClick={onOpenCloseShift}
          className="min-h-[48px] bg-[#E6E2D3] text-[#000000] border border-[#D4D0C0] hover:bg-[#000000] hover:text-white hover:border-[#000000] font-bold px-5 py-2.5 rounded-2xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer flex-shrink-0"
        >
          <Lock className="w-4 h-4" />
          <span>Tutup Shift</span>
        </button>
      </div>

      {/* Compact Category Pills (No Icons, Simple) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-4 no-scrollbar">
        {categorySummaries.map((cat) => {
          const isActive = selectedCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => setSelectedCategory(cat.name)}
              className={`min-h-[42px] px-4 py-2 rounded-full border text-xs font-bold whitespace-nowrap inline-flex items-center gap-2 transition-all cursor-pointer flex-shrink-0 ${
                isActive
                  ? 'bg-[#000000] border-[#000000] text-white'
                  : 'bg-white border-[#E5E5E5] text-[#000000] hover:border-[#000000]'
              }`}
            >
              <span>{cat.name}</span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-[#E6E2D3] text-[#000000]' : 'bg-[#EEEEEE] text-zinc-600'
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Hidden accessibility / QA marker */}
      <span className="sr-only">Select Layanan Catalog</span>

      {/* Visual Service Cards Grid */}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {visibleTreatments.map((treatment) => {
            const inCart = cart.find((item) => item.treatment.id === treatment.id);
            const imgSrc = getServiceDummyImage(treatment.id, treatment.kategori, treatment.nama_layanan);
            const fallbackSrc = getServiceFallbackSvg(treatment.nama_layanan, treatment.kategori);

            return (
              <div
                key={treatment.id}
                onClick={() => {
                  if (treatment.availableOffline && !inCart) {
                    addToCart(treatment);
                  }
                }}
                className={`relative bg-white rounded-3xl p-3.5 flex flex-col justify-between transition-all duration-150 ${
                  !treatment.availableOffline
                    ? 'border border-[#E5E5E5]/60 select-none opacity-70'
                    : inCart
                    ? 'border-2 border-[#000000] shadow-sm'
                    : 'border border-[#E5E5E5] hover:border-[#000000] cursor-pointer'
                }`}
              >
                <div className={treatment.availableOffline ? '' : 'opacity-40'}>
                  {/* Dummy Barbershop Photo */}
                  <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#EEEEEE] mb-2.5">
                    <img
                      src={imgSrc}
                      alt={treatment.nama_layanan}
                      loading="lazy"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.dataset.fallbackApplied) return;
                        target.dataset.fallbackApplied = 'true';
                        target.src = fallbackSrc;
                      }}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 text-[10px] font-bold uppercase tracking-wider bg-[#000000]/80 backdrop-blur-xs text-[#E6E2D3] px-2.5 py-1 rounded-full">
                      {treatment.kategori}
                    </span>
                  </div>

                  {/* Service Name */}
                  <h3 className="text-sm font-extrabold text-[#000000] line-clamp-2 leading-snug min-h-[38px]">
                    {treatment.nama_layanan}
                  </h3>

                  {/* Price & Duration Row */}
                  <div className="flex items-center justify-between gap-2 mt-2 mb-3">
                    <span className="text-sm font-extrabold text-[#000000] font-mono">
                      Rp {treatment.harga_jual.toLocaleString('id-ID')}
                    </span>
                    <span className="text-[11px] font-semibold text-zinc-500 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {treatment.duration || 30} mnt
                    </span>
                  </div>
                </div>

                {/* Bottom Action: "Tambah Layanan" OR Inline Stepper [- 1 +] */}
                {treatment.availableOffline ? (
                  inCart ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-full min-h-[44px] bg-[#EEEEEE] rounded-xl px-2 py-1 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => removeFromCart && removeFromCart(treatment.id)}
                        aria-label={`Kurangi ${treatment.nama_layanan}`}
                        className="w-9 h-9 rounded-full bg-[#000000] text-white hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-extrabold font-mono text-[#000000]">
                        {inCart.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(treatment)}
                        aria-label={`Tambah ${treatment.nama_layanan}`}
                        className="w-9 h-9 rounded-full bg-[#000000] text-white hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(treatment);
                      }}
                      className="w-full min-h-[44px] bg-[#E6E2D3] hover:bg-[#000000] text-[#000000] hover:text-white font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Layanan</span>
                    </button>
                  )
                ) : (
                  <div className="min-h-[44px]" />
                )}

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
