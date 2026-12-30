import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  Trash2,
  X,
  AlertCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowUpDown,
  Clock,
  Pencil
} from 'lucide-react';
import { Treatment } from '../types';
import { getServiceDummyImage, getServiceFallbackSvg } from '../utils/serviceThumbnails';
import { FidelityAnnotation } from '../design-system/fidelity';

interface ServiceCatalogViewProps {
  treatments: Treatment[];
  onAddTreatment: (treatment: Treatment) => Promise<void> | void;
  onUpdateTreatment?: (treatment: Treatment) => Promise<void> | void;
  onDeleteTreatment: (id: string) => void;
  userRole?: string;
}

type SortOption = 'name-asc' | 'price-asc' | 'price-desc';
const PAGE_SIZE = 9;

export default function ServiceCatalogView({
  treatments,
  onAddTreatment,
  onUpdateTreatment,
  onDeleteTreatment,
  userRole,
}: ServiceCatalogViewProps) {
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingTreatment, setEditingTreatment] = useState<Treatment | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [formData, setFormData] = useState<{
    nama_layanan: string;
    kategori: string;
    harga_jual: number | '';
    duration: number;
    description: string;
  }>({
    nama_layanan: '',
    kategori: 'Hair Cutting',
    harga_jual: '',
    duration: 30,
    description: '',
  });

  // Dynamic categories with counts from actual treatments
  const categoriesWithCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    treatments.forEach((t) => {
      const cat = t.kategori || 'Lainnya';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const sortedCats = Object.keys(counts).sort((a, b) => a.localeCompare(b, 'id'));
    return [
      { name: 'Semua', count: treatments.length },
      ...sortedCats.map((name) => ({ name, count: counts[name] })),
    ];
  }, [treatments]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === 'harga_jual' || name === 'duration'
          ? value === ''
            ? ''
            : Number(value)
          : value,
    }));
  };

  const isPriceInvalid = formData.harga_jual === '' || Number(formData.harga_jual) <= 0;
  const showPriceError = formData.harga_jual !== '' && Number(formData.harga_jual) <= 0;

  const filteredTreatments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = treatments.filter((t) => {
      const matchesSearch =
        !q ||
        t.nama_layanan.toLowerCase().includes(q) ||
        t.kategori.toLowerCase().includes(q);
      const matchesCategory = activeCategory === 'Semua' || t.kategori === activeCategory;
      return matchesSearch && matchesCategory;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.harga_jual - b.harga_jual;
      if (sortBy === 'price-desc') return b.harga_jual - a.harga_jual;
      return a.nama_layanan.localeCompare(b.nama_layanan, 'id');
    });
  }, [treatments, activeCategory, searchTerm, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredTreatments.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTreatments = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTreatments.slice(start, start + PAGE_SIZE);
  }, [filteredTreatments, safePage]);

  // Keep selected item synced with visible list
  const selectedTreatment = useMemo(() => {
    if (selectedId) {
      const found = filteredTreatments.find((t) => t.id === selectedId);
      if (found) return found;
    }
    return paginatedTreatments[0] || filteredTreatments[0] || null;
  }, [selectedId, filteredTreatments, paginatedTreatments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPriceInvalid) return;

    const treatmentPayload: Treatment = {
      id: editingTreatment ? editingTreatment.id : crypto.randomUUID(),
      nama_layanan: formData.nama_layanan || 'Signature Layanan',
      kategori: formData.kategori,
      harga_jual: Number(formData.harga_jual),
      duration: Number(formData.duration) || 30,
      description: formData.description || 'Layanan barbershop profesional.',
      availableOffline: editingTreatment?.availableOffline ?? true,
      is_active: editingTreatment?.is_active ?? true,
      icon:
        formData.kategori === 'Hair Cutting' || formData.kategori === 'Hair Care'
          ? 'content_cut'
          : formData.kategori === 'Grooming'
            ? 'spa'
            : 'face',
    };

    try {
      setIsSaving(true);
      setSubmitError(null);
      if (editingTreatment && onUpdateTreatment) {
        await onUpdateTreatment(treatmentPayload);
      } else {
        await onAddTreatment(treatmentPayload);
      }
      setIsDrawerOpen(false);
      setEditingTreatment(null);
      setSelectedId(treatmentPayload.id);
      setFormData({
        nama_layanan: '',
        kategori: 'Hair Cutting',
        harga_jual: '',
        duration: 30,
        description: '',
      });
    } catch (err: any) {
      console.error('Gagal menyimpan layanan ke Supabase:', err);
      setSubmitError(err.message || 'Gagal menyimpan layanan ke server cloud.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDrawer = () => {
    setSubmitError(null);
    setIsSaving(false);
    setEditingTreatment(null);
    setFormData({
      nama_layanan: '',
      kategori: activeCategory !== 'Semua' ? activeCategory : 'Hair Cutting',
      harga_jual: '',
      duration: 30,
      description: '',
    });
    setIsDrawerOpen(true);
  };

  const handleOpenEditDrawer = (treatment: Treatment) => {
    setSubmitError(null);
    setIsSaving(false);
    setEditingTreatment(treatment);
    setFormData({
      nama_layanan: treatment.nama_layanan,
      kategori: treatment.kategori,
      harga_jual: treatment.harga_jual,
      duration: treatment.duration || 30,
      description: treatment.description || '',
    });
    setIsDetailModalOpen(false);
    setIsDrawerOpen(true);
  };

  const activeCount = useMemo(
    () => treatments.filter((t) => t.is_active !== false).length,
    [treatments]
  );

  return (
    <div className="space-y-5 font-sans" id="service-catalog-view">
      {/* ── Top Header (matching Plinth Product Library) ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#121212] tracking-tight">
            Katalog Layanan
          </h2>
          <p className="text-xs text-[#6F6A63] mt-0.5">
            {treatments.length} layanan terdaftar, {activeCount} aktif &amp; siap digunakan di Terminal POS.
          </p>
          <FidelityAnnotation
            epic="E2"
            screen="M-08/W-04"
            lowfiLabel="Master treatments (Nama, Kategori, Harga, Durasi) · Fase 2: F2-2 Stok Ritel"
            midfiNote="Perubahan master layanan di Web Owner otomatis disinkronkan ke perangkat kasir. Pengelolaan stok ritel/pomade berada di Fase 2 (F2-2)."
            className="mt-2"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 sm:flex-initial min-w-[210px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari layanan atau kategori..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-full bg-white border border-[#E5E5E5] text-xs font-medium text-[#000000] placeholder:text-zinc-400 focus:outline-none focus:border-[#000000] transition-colors"
            />
          </div>

          {userRole !== 'Terapis' && (
            <button
              type="button"
              onClick={handleOpenDrawer}
              className="min-h-[42px] px-5 bg-[#000000] hover:bg-zinc-800 text-white rounded-full text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 text-[#E6E2D3]" />
              <span>Tambah Layanan</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Category Pills Row + Sort Dropdown ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categoriesWithCounts.map((cat) => {
            const active = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => setActiveCategory(cat.name)}
                className={`inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#000000] text-white'
                    : 'bg-white border border-[#E5E5E5] text-zinc-600 hover:text-[#000000] hover:bg-[#EEEEEE]'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-[#E6E2D3]' : 'text-zinc-400'
                  }`}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sort Control */}
        <label className="inline-flex items-center gap-1.5 bg-white border border-[#E5E5E5] rounded-full px-3.5 min-h-[36px] text-xs font-semibold text-zinc-600 self-start md:self-auto shrink-0">
          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400" />
          <select
            aria-label="Urutkan layanan"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="bg-transparent text-xs font-semibold text-[#000000] focus:outline-none cursor-pointer"
          >
            <option value="name-asc">Nama A–Z</option>
            <option value="price-asc">Harga Termurah</option>
            <option value="price-desc">Harga Termahal</option>
          </select>
        </label>
      </div>

      {/* ── Main Split Layout: 3x3 Grid Left (8 cols) + Sticky Detail Inspector Right (4 cols) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: 3x3 Service Library Grid + Pagination */}
        <div className="xl:col-span-8 space-y-5">
          {paginatedTreatments.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {paginatedTreatments.map((treatment) => {
                const isSelected = selectedTreatment?.id === treatment.id;
                const imgSrc = getServiceDummyImage(
                  treatment.id,
                  treatment.kategori,
                  treatment.nama_layanan
                );
                const fallbackSvg = getServiceFallbackSvg(treatment.nama_layanan, treatment.kategori);

                return (
                  <button
                    key={treatment.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(treatment.id);
                      if (typeof window !== 'undefined' && window.innerWidth < 1280) {
                        setIsDetailModalOpen(true);
                      }
                    }}
                    className={`text-left bg-white rounded-[24px] p-2.5 transition-all duration-150 cursor-pointer flex flex-col justify-between group ${
                      isSelected
                        ? 'ring-2 ring-[#242329] shadow-[0_12px_32px_rgba(0,0,0,0.08)]'
                        : 'border border-[#EFEFEF] shadow-[0_10px_28px_rgba(0,0,0,0.06)] hover:shadow-[0_14px_34px_rgba(0,0,0,0.10)]'
                    }`}
                  >
                    <div>
                      <div className="fidelity-media-slot relative aspect-[4/3] w-full rounded-[18px] overflow-hidden bg-[#F6F1EA] mb-3" data-slot-label="FOTO LAYANAN">
                        <img
                          src={imgSrc}
                          alt={treatment.nama_layanan}
                          loading="lazy"
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (target.dataset.fallbackApplied !== '1') {
                              target.dataset.fallbackApplied = '1';
                              target.src = fallbackSvg;
                            }
                          }}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 text-[11px] font-semibold bg-black/30 backdrop-blur-md text-white px-2.5 py-1 rounded-full tabular-nums">
                          <Clock className="w-3 h-3" />
                          {treatment.duration || 30} mnt
                        </span>
                      </div>

                      <div className="px-1">
                        <h3 className="text-sm font-bold text-[#000000] line-clamp-1 leading-snug tracking-tight">
                          {treatment.nama_layanan}
                        </h3>
                        <p className="text-xs font-medium text-zinc-500 mt-0.5 line-clamp-1">
                          {treatment.kategori}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3 px-1">
                      <span className="text-[15px] font-extrabold tabular-nums text-[#000000] whitespace-nowrap">
                        Rp {treatment.harga_jual.toLocaleString('id-ID')}
                      </span>
                      <span
                        className={`min-h-[34px] px-4 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#242329] text-white shadow-[0_6px_16px_rgba(0,0,0,0.18)]'
                            : 'bg-[#EEEEEE] text-[#000000] group-hover:bg-[#242329] group-hover:text-white'
                        }`}
                      >
                        {isSelected ? 'Dipilih' : 'Detail'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E5] rounded-3xl py-16 text-center text-xs text-zinc-400">
              Tidak ada layanan yang ditemukan untuk kategori "{activeCategory}".
            </div>
          )}

          {/* Grid Pagination */}
          {filteredTreatments.length > PAGE_SIZE && (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
              <span className="tabular-nums text-[11px]">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredTreatments.length)} dari{' '}
                {filteredTreatments.length} layanan
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="px-2 text-xs font-medium tabular-nums text-zinc-600">
                  Hal {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Sticky Service Detail Inspector Card (Desktop xl+ only) */}
        <aside className="hidden xl:block xl:col-span-4 xl:sticky xl:top-20">
          {selectedTreatment ? (
            <div className="bg-white border border-[#E5E5E5] rounded-3xl p-5 space-y-5">
              {/* Preview Image */}
              <div className="fidelity-media-slot aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#F6F1EA]" data-slot-label="PREVIEW LAYANAN">
                <img
                  src={getServiceDummyImage(
                    selectedTreatment.id,
                    selectedTreatment.kategori,
                    selectedTreatment.nama_layanan
                  )}
                  alt={selectedTreatment.nama_layanan}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.dataset.fallbackApplied !== '1') {
                      target.dataset.fallbackApplied = '1';
                      target.src = getServiceFallbackSvg(
                        selectedTreatment.nama_layanan,
                        selectedTreatment.kategori
                      );
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Title & Category */}
              <div>
                <h3 className="text-base font-extrabold text-[#000000] leading-snug">
                  {selectedTreatment.nama_layanan}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">{selectedTreatment.kategori}</p>
              </div>

              {/* Key-Value Specification List */}
              <div className="space-y-2.5 text-xs border-y border-[#EEEEEE] py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Harga Jual</span>
                  <span className="font-bold tabular-nums text-[#000000]">
                    Rp {selectedTreatment.harga_jual.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Kategori</span>
                  <span className="font-semibold text-[#000000]">{selectedTreatment.kategori}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Estimasi Durasi</span>
                  <span className="font-semibold tabular-nums text-[#000000]">
                    {selectedTreatment.duration || 30} menit
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Ketersediaan</span>
                  <span className="font-semibold text-[#000000]">POS &amp; Antrean Walk-in</span>
                </div>
                {selectedTreatment.description && (
                  <div className="pt-2 border-t border-[#EEEEEE]">
                    <span className="text-zinc-500 block mb-1">Deskripsi</span>
                    <p className="text-zinc-700 leading-relaxed">{selectedTreatment.description}</p>
                  </div>
                )}
              </div>

              {/* Status & Action */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 bg-[#F7F7F7] border border-[#EEEEEE] rounded-2xl px-3.5 py-2.5">
                  <div>
                    <span className="text-xs font-bold text-[#000000] block">Status Katalog</span>
                    <span className="text-[11px] text-zinc-500">Sinkronisasi lokal &amp; cloud</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Offline Ok
                  </span>
                </div>

                {userRole !== 'Terapis' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEditDrawer(selectedTreatment)}
                      className="w-full min-h-[48px] px-4 rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#E6E2D3]" />
                      <span>Edit Layanan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Hapus layanan "${selectedTreatment.nama_layanan}" dari katalog?`
                          )
                        ) {
                          onDeleteTreatment(selectedTreatment.id);
                          setSelectedId(null);
                        }
                      }}
                      className="w-full min-h-[48px] px-4 rounded-full border border-red-200 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E5] rounded-3xl p-8 text-center text-xs text-zinc-400">
              Pilih salah satu kartu layanan untuk melihat detailnya.
            </div>
          )}
        </aside>
      </div>

      {/* ── Mobile / Tablet Detail Modal (< xl) ── */}
      {isDetailModalOpen && selectedTreatment && (
        <div className="fixed inset-0 z-[60] xl:hidden flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsDetailModalOpen(false)}
          />
          <div className="relative z-10 bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E5E5E5] shadow-2xl max-h-[90dvh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Detail Layanan
              </span>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-full bg-[#F7F7F7] hover:bg-[#EEEEEE] flex items-center justify-center text-[#000000] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="fidelity-media-slot aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#F6F1EA]" data-slot-label="PREVIEW LAYANAN">
              <img
                src={getServiceDummyImage(
                  selectedTreatment.id,
                  selectedTreatment.kategori,
                  selectedTreatment.nama_layanan
                )}
                alt={selectedTreatment.nama_layanan}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.dataset.fallbackApplied !== '1') {
                    target.dataset.fallbackApplied = '1';
                    target.src = getServiceFallbackSvg(
                      selectedTreatment.nama_layanan,
                      selectedTreatment.kategori
                    );
                  }
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-[#000000] leading-snug">
                {selectedTreatment.nama_layanan}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">{selectedTreatment.kategori}</p>
            </div>

            <div className="space-y-2.5 text-xs border-y border-[#EEEEEE] py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">Harga Jual</span>
                <span className="font-bold tabular-nums text-[#000000]">
                  Rp {selectedTreatment.harga_jual.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">Estimasi Durasi</span>
                <span className="font-semibold tabular-nums text-[#000000]">
                  {selectedTreatment.duration || 30} menit
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">Status Katalog</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  Offline Ok
                </span>
              </div>
              {selectedTreatment.description && (
                <div className="pt-2 border-t border-[#EEEEEE]">
                  <span className="text-zinc-500 block mb-1">Deskripsi</span>
                  <p className="text-zinc-700 leading-relaxed">{selectedTreatment.description}</p>
                </div>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              {userRole !== 'Terapis' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenEditDrawer(selectedTreatment)}
                    className="flex-1 min-h-[48px] px-4 rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#E6E2D3]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Hapus layanan "${selectedTreatment.nama_layanan}" dari katalog?`
                        )
                      ) {
                        onDeleteTreatment(selectedTreatment.id);
                        setSelectedId(null);
                        setIsDetailModalOpen(false);
                      }
                    }}
                    className="flex-1 min-h-[48px] px-4 rounded-full border border-red-200 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="min-h-[48px] px-5 rounded-full bg-[#EEEEEE] text-[#000000] text-xs font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Drawer Overlay Modal (Tambah Layanan Baru) ── */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsDrawerOpen(false)}
          />

          <div className="relative w-full max-w-[460px] h-full bg-white shadow-2xl flex flex-col border-l border-[#E5E5E5] z-10 rounded-t-3xl md:rounded-t-none md:rounded-l-3xl overflow-hidden">
            {/* Header */}
            <div className="flex justify-between items-center px-6 sm:px-8 py-5 border-b border-[#EEEEEE] bg-white">
              <h2 className="text-base font-bold text-[#000000] flex items-center gap-2">
                {editingTreatment ? (
                  <Pencil className="w-4 h-4 text-[#000000]" />
                ) : (
                  <Sparkles className="w-5 h-5 text-[#000000]" />
                )}
                {editingTreatment ? 'Edit Layanan' : 'Tambah Layanan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#000000] transition-colors rounded-full hover:bg-[#EEEEEE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-5 text-xs">
                {submitError && (
                  <div className="bg-red-50 border border-red-200 p-3.5 rounded-2xl text-red-700 font-semibold flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-bold">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                      Gagal Menyimpan
                    </span>
                    <p className="text-xs font-medium leading-relaxed">{submitError}</p>
                  </div>
                )}

                {/* Nama Layanan */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Nama Layanan *
                  </label>
                  <input
                    type="text"
                    required
                    name="nama_layanan"
                    value={formData.nama_layanan}
                    onChange={handleInputChange}
                    placeholder="Contoh: Gentleman Haircut & Wash"
                    className="w-full min-h-[44px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl px-4 py-2.5 font-semibold text-xs text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  />
                </div>

                {/* Kategori */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Kategori *
                  </label>
                  <input
                    type="text"
                    required
                    name="kategori"
                    list="fenina-service-categories"
                    value={formData.kategori}
                    onChange={handleInputChange}
                    placeholder="Hair Cutting"
                    className="w-full min-h-[44px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl px-4 py-2.5 font-semibold text-xs text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  />
                  <datalist id="fenina-service-categories">
                    {categoriesWithCounts
                      .filter((c) => c.name !== 'Semua')
                      .map((c) => (
                        <option key={c.name} value={c.name} />
                      ))}
                  </datalist>
                </div>

                {/* Harga Jual */}
                <div className="space-y-1.5 relative">
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider ${
                      showPriceError ? 'text-red-600' : 'text-[#000000]'
                    }`}
                  >
                    Harga Jual (IDR) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#000000] font-bold text-xs">
                      Rp
                    </span>
                    <input
                      type="number"
                      name="harga_jual"
                      required
                      placeholder="0"
                      value={formData.harga_jual}
                      onChange={handleInputChange}
                      className={`w-full min-h-[44px] rounded-xl pl-10 pr-10 py-2.5 text-xs font-semibold focus:outline-none transition-colors ${
                        showPriceError
                          ? 'bg-red-50 border border-red-500 text-red-900'
                          : 'bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] text-[#000000] focus:border-[#000000]'
                      }`}
                    />
                    {showPriceError && (
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-red-500">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                  {showPriceError && (
                    <p className="text-xs text-red-600 bg-red-50 border border-red-100 p-3 rounded-xl mt-1.5 font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                      Harga harus lebih besar dari Rp 0.
                    </p>
                  )}
                </div>

                {/* Durasi */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#000000]">
                    Durasi Pengerjaan (Menit)
                  </label>
                  <input
                    type="number"
                    name="duration"
                    value={formData.duration}
                    onChange={handleInputChange}
                    placeholder="30"
                    className="w-full min-h-[44px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl px-4 py-2.5 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  />
                </div>

                {/* Deskripsi */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#000000]">
                    Deskripsi Layanan
                  </label>
                  <textarea
                    name="description"
                    rows={3}
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Masukkan deskripsi singkat layanan..."
                    className="w-full bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl px-4 py-3 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] resize-none transition-colors"
                  />
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="px-6 sm:px-8 py-4 border-t border-[#EEEEEE] flex justify-end gap-3 bg-white">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="min-h-[44px] px-5 rounded-full font-bold text-xs text-zinc-600 border border-[#E5E5E5] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPriceInvalid || isSaving}
                  className={`min-h-[48px] px-6 rounded-full font-bold text-xs text-white transition-colors ${
                    isPriceInvalid || isSaving
                      ? 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                      : 'bg-[#000000] hover:bg-zinc-800 cursor-pointer'
                  }`}
                >
                  {isSaving ? 'Menyimpan...' : editingTreatment ? 'Simpan Perubahan' : 'Simpan Layanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
