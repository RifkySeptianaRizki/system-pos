import React, { useState, useMemo } from 'react';
import {
  Scissors,
  Plus,
  Clock,
  CheckCircle,
  ShoppingBag,
  Trash2,
  UserCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Play,
  X,
} from 'lucide-react';
import { Therapist, Treatment, WalkInTicket } from '../types';
import { FidelityAnnotation } from '../design-system/fidelity';

interface WalkInQueueViewProps {
  tickets: WalkInTicket[];
  therapists: Therapist[];
  treatments: Treatment[];
  onAddTicket: (ticket: {
    customer_name: string;
    service_id?: string | null;
    service_name?: string | null;
    therapist_id?: string | null;
    therapist_name?: string | null;
  }) => void;
  onUpdateStatus: (ticketId: string, status: WalkInTicket['status']) => void;
  onRemoveTicket: (ticketId: string) => void;
  onClearDone: () => void;
  onSettleWalkIn: (ticket: WalkInTicket) => void;
}

const KAPSTER_PORTRAITS = [
  'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=640&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=640&q=80',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=640&q=80',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=80',
];

function getKapsterFallbackSvg(name: string, index: number): string {
  const initial = (name || 'K').charAt(0).toUpperCase();
  const palettes = [
    ['#18181B', '#E6E2D3'],
    ['#27272A', '#E6E2D3'],
    ['#0F172A', '#E6E2D3'],
  ];
  const [bg, fg] = palettes[index % palettes.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500"><rect width="500" height="500" fill="${bg}"/><circle cx="250" cy="200" r="90" fill="${fg}" fill-opacity="0.14"/><text x="250" y="232" text-anchor="middle" font-family="sans-serif" font-size="96" font-weight="800" fill="${fg}">${initial}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export default function WalkInQueueView({
  tickets,
  therapists,
  treatments,
  onAddTicket,
  onUpdateStatus,
  onRemoveTicket,
  onClearDone,
  onSettleWalkIn,
}: WalkInQueueViewProps) {
  const [customerName, setCustomerName] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedTherapistId, setSelectedTherapistId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | WalkInTicket['status']>('Semua');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(1);

  const activeTherapists = useMemo(
    () => therapists.filter((t) => t.is_active !== false),
    [therapists]
  );

  const safeFocusedIndex =
    activeTherapists.length === 0
      ? 0
      : Math.min(Math.max(0, focusedIndex), activeTherapists.length - 1);

  const busyTherapistMap = useMemo(() => {
    const map: Record<string, WalkInTicket> = {};
    tickets
      .filter((t) => t.status === 'Sedang Dilayani' && t.therapist_id)
      .forEach((t) => {
        if (t.therapist_id) map[t.therapist_id] = t;
      });
    return map;
  }, [tickets]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const svc = treatments.find((t) => t.id === selectedServiceId);

    let resolvedTherapist: Therapist | undefined;
    if (selectedTherapistId === '__AUTO__') {
      resolvedTherapist =
        activeTherapists.find((t) => !busyTherapistMap[t.id]) || activeTherapists[0];
    } else if (selectedTherapistId) {
      resolvedTherapist = activeTherapists.find((t) => t.id === selectedTherapistId);
    }

    onAddTicket({
      customer_name: customerName.trim() || 'Walk-in',
      service_id: svc?.id || null,
      service_name: svc?.nama_layanan || null,
      therapist_id: resolvedTherapist?.id || null,
      therapist_name: resolvedTherapist?.nama || null,
    });

    setCustomerName('');
    setSelectedServiceId('');
    setSelectedTherapistId('');
    setIsAddModalOpen(false);
  };

  const openAddModalForKapster = (kapsterId?: string) => {
    setSelectedTherapistId(kapsterId || '');
    setIsAddModalOpen(true);
  };

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'Semua') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const counts = useMemo(
    () => ({
      Menunggu: tickets.filter((t) => t.status === 'Menunggu').length,
      'Sedang Dilayani': tickets.filter((t) => t.status === 'Sedang Dilayani').length,
      Selesai: tickets.filter((t) => t.status === 'Selesai').length,
    }),
    [tickets]
  );

  const availableChairsCount = useMemo(
    () => activeTherapists.filter((t) => !busyTherapistMap[t.id]).length,
    [activeTherapists, busyTherapistMap]
  );

  const getStatusPill = (status: WalkInTicket['status']) => {
    switch (status) {
      case 'Menunggu':
        return { wrap: 'bg-[#E6E2D3]/75 text-[#000000]', dot: 'bg-amber-600' };
      case 'Sedang Dilayani':
        return { wrap: 'bg-[#000000] text-[#E6E2D3]', dot: 'bg-[#E6E2D3]' };
      case 'Selesai':
        return { wrap: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' };
    }
  };

  // Compute signed circular offset [-2..2] for smooth GPU-composited coverflow transitions
  const getCircularOffset = (index: number, center: number, total: number): number => {
    if (total <= 1) return 0;
    let diff = index - center;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  };

  return (
    <div className="space-y-6 font-sans" id="walkin-queue-view">
      {/* ── Top Bar: Title & Description, then Status Pill & CTA Below ── */}
      <div className="flex flex-col gap-3.5">
        <div>
          <h2 className="text-2xl font-extrabold text-[#121212] tracking-tight">
            Antrean Walk-in &amp; Kursi
          </h2>
          <p className="text-xs text-[#6F6A63] mt-0.5">
            Pantau ketersediaan kursi kapster dan kelola antrean pelanggan datang langsung.
          </p>
          <FidelityAnnotation
            epic="Fase 2 · F2-1"
            lowfiLabel="Slot Extensible Non-MVP (Antrean Walk-in -> Pre-fill ke Terminal POS M-03)"
            midfiNote="Batas PRD: manajemen antrean/kursi terstruktur masuk Roadmap Fase 2 (F2-1) dan tetap tersedia di web referensi ini."
            className="mt-2"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex flex-wrap items-center gap-3 bg-white border border-[#E5E5E5] rounded-full px-4 min-h-[42px] text-xs">
            <span className="text-zinc-500">
              Menunggu <strong className="text-[#000000] tabular-nums ml-0.5">{counts.Menunggu}</strong>
            </span>
            <span className="w-px h-3.5 bg-[#E5E5E5]" />
            <span className="text-zinc-500">
              Dilayani{' '}
              <strong className="text-[#000000] tabular-nums ml-0.5">{counts['Sedang Dilayani']}</strong>
            </span>
            <span className="w-px h-3.5 bg-[#E5E5E5]" />
            <span className="text-zinc-500">
              Kursi Kosong{' '}
              <strong className="text-emerald-600 tabular-nums ml-0.5">
                {availableChairsCount}/{activeTherapists.length}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {counts.Selesai > 0 && (
              <button
                type="button"
                onClick={onClearDone}
                className="min-h-[42px] px-4 bg-white border border-[#E5E5E5] hover:bg-[#EEEEEE] text-zinc-700 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Bersihkan ({counts.Selesai})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openAddModalForKapster()}
              className="min-h-[42px] px-5 bg-[#000000] hover:bg-zinc-800 text-white rounded-full text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E6E2D3]" />
              <span>Tambah Antrean</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Section 1: Smooth GPU-Composited Spotlight Kapster Carousel (max 5 visible) ── */}
      {activeTherapists.length > 0 && (
        <section className="py-1 overflow-hidden relative isolate z-0">
          <div className="relative flex items-center justify-center h-[285px] sm:h-[305px] select-none">
            {/* Left Nav Arrow */}
            {activeTherapists.length > 1 && (
              <button
                type="button"
                aria-label="Kapster sebelumnya"
                onClick={() =>
                  setFocusedIndex((prev) => (prev - 1 + activeTherapists.length) % activeTherapists.length)
                }
                className="absolute left-1 sm:left-3 z-40 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-[#E5E5E5] shadow-md flex items-center justify-center text-[#000000] cursor-pointer transition-transform active:scale-95"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Stable-Key Cards Stage — animates transform & opacity only */}
            <div className="relative w-full h-full max-w-5xl mx-auto">
              {activeTherapists.map((kapster, idx) => {
                const offset = getCircularOffset(idx, safeFocusedIndex, activeTherapists.length);
                const absOffset = Math.abs(offset);
                const isVisible = absOffset <= 2;
                const isCenter = offset === 0;
                const isFar = absOffset === 2;

                const activeTicket = busyTherapistMap[kapster.id];
                const isBusy = Boolean(activeTicket);
                const portraitSrc = KAPSTER_PORTRAITS[idx % KAPSTER_PORTRAITS.length];
                const fallbackSvg = getKapsterFallbackSvg(kapster.nama, idx);

                const translateX =
                  offset === 0
                    ? 0
                    : absOffset === 1
                      ? offset * 212
                      : absOffset === 2
                        ? (offset > 0 ? 1 : -1) * 380
                        : (offset > 0 ? 1 : -1) * 460;

                const scale = isCenter ? 1 : absOffset === 1 ? 0.78 : isFar ? 0.62 : 0.5;
                const opacity = isCenter ? 1 : absOffset === 1 ? 0.9 : isFar ? 0.72 : 0;
                const zIndex = isCenter ? 30 : absOffset === 1 ? 20 : isFar ? 10 : 0;

                return (
                  <div
                    key={kapster.id}
                    onClick={() => {
                      if (!isVisible) return;
                      if (!isCenter) {
                        setFocusedIndex(idx);
                      } else if (isBusy && activeTicket) {
                        onSettleWalkIn(activeTicket);
                      } else {
                        openAddModalForKapster(kapster.id);
                      }
                    }}
                    style={{
                      transform: `translate3d(calc(-50% + ${translateX}px), -50%, 0) scale(${scale})`,
                      opacity,
                      zIndex,
                      transition:
                        'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 400ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className={`absolute left-1/2 top-1/2 w-[224px] h-[256px] sm:w-[242px] sm:h-[276px] rounded-[32px] overflow-hidden will-change-transform ${
                      isVisible ? 'cursor-pointer' : 'pointer-events-none'
                    } ${
                      isCenter
                        ? 'shadow-[0_22px_50px_rgba(0,0,0,0.22)] ring-4 ring-white'
                        : 'shadow-lg'
                    }`}
                  >
                    <div className="fidelity-media-slot w-full h-full" data-slot-label="AVATAR KAPSTER">
                      <img
                        src={portraitSrc}
                        alt={kapster.nama}
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (target.dataset.fallbackApplied !== '1') {
                            target.dataset.fallbackApplied = '1';
                            target.src = fallbackSvg;
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Soft Bottom Gradient Overlay */}
                    <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

                    {/* Top-Right Status Pill */}
                    <div
                      className={`absolute top-3.5 right-3.5 z-10 transition-opacity duration-300 ${
                        isFar ? 'opacity-0' : 'opacity-100'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-md ${
                          isBusy
                            ? 'bg-[#000000]/80 text-[#E6E2D3]'
                            : 'bg-white/90 text-emerald-700'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isBusy ? 'bg-[#E6E2D3]' : 'bg-emerald-500'
                          }`}
                        />
                        {isBusy ? 'Melayani' : 'Kosong'}
                      </span>
                    </div>

                    {/* Bottom Centered Name & Role / Status */}
                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-center text-white z-10">
                      <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight truncate drop-shadow-sm">
                        {kapster.nama}
                      </h3>
                      <p className="text-xs sm:text-sm text-white/85 font-medium truncate mt-0.5">
                        {isBusy && activeTicket
                          ? `${activeTicket.queue_number} · ${activeTicket.customer_name}`
                          : `Kursi #${idx + 1} · Kapster`}
                      </p>
                      <span
                        className={`inline-block mt-2.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-[10px] font-bold text-white border border-white/25 transition-opacity duration-300 ${
                          isCenter ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        {isBusy ? 'Ketuk untuk Masuk Kasir' : 'Ketuk untuk Antrekan'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Nav Arrow */}
            {activeTherapists.length > 1 && (
              <button
                type="button"
                aria-label="Kapster berikutnya"
                onClick={() =>
                  setFocusedIndex((prev) => (prev + 1) % activeTherapists.length)
                }
                className="absolute right-1 sm:right-3 z-40 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-[#E5E5E5] shadow-md flex items-center justify-center text-[#000000] cursor-pointer transition-transform active:scale-95"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* ── Section 2: Clean Queue Table Card ── */}
      <section className="bg-white border border-[#E5E5E5] rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#EEEEEE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#000000] tracking-tight">
              Daftar Antrean Walk-in
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Kelola status antrean atau klik Masuk Kasir untuk langsung checkout
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center bg-[#F7F7F7] border border-[#E5E5E5] p-1 rounded-xl gap-0.5 self-start sm:self-auto">
            {([
              { id: 'Semua', label: 'Semua', count: tickets.length },
              { id: 'Menunggu', label: 'Menunggu', count: counts.Menunggu },
              { id: 'Sedang Dilayani', label: 'Dilayani', count: counts['Sedang Dilayani'] },
              { id: 'Selesai', label: 'Selesai', count: counts.Selesai },
            ] as const).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'bg-[#000000] text-white' : 'text-zinc-600 hover:text-[#000000]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-[#E6E2D3]' : 'text-zinc-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#EEEEEE] text-xs font-medium text-zinc-500">
                <th className="py-3.5 px-5 sm:px-6">No. Antrean</th>
                <th className="py-3.5 px-4">Pelanggan &amp; Layanan</th>
                <th className="py-3.5 px-4">Kapster</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 sm:px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE] text-sm">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-6 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Scissors className="w-6 h-6 text-zinc-300" />
                      <p className="text-xs font-semibold text-zinc-600">
                        Belum ada antrean pada filter ini
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Klik <strong>+ Tambah Antrean</strong> atau ketuk kartu kapster di atas.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTickets.map((ticket) => {
                  const timeLabel = new Date(ticket.created_at).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const pill = getStatusPill(ticket.status);

                  return (
                    <tr key={ticket.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap">
                        <span className="inline-block text-xs font-extrabold tabular-nums bg-[#E6E2D3] text-[#000000] px-2.5 py-1 rounded-lg">
                          {ticket.queue_number}
                        </span>
                        <div className="text-[11px] text-zinc-400 tabular-nums flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3" />
                          <span>{timeLabel}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <p className="text-[13px] font-semibold text-[#000000] truncate max-w-[240px]">
                          {ticket.customer_name}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate max-w-[240px]">
                          {ticket.service_name || 'Layanan dipilih di kasir'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                          <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
                          <span>{ticket.therapist_name || 'Bebas'}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${pill.wrap}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />
                          {ticket.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {ticket.status === 'Menunggu' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(ticket.id, 'Sedang Dilayani')}
                              className="min-h-[38px] px-3 rounded-xl bg-[#E6E2D3] hover:bg-[#DDD7C3] text-[#000000] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Play className="w-3 h-3" />
                              <span>Layani</span>
                            </button>
                          )}

                          {ticket.status === 'Sedang Dilayani' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(ticket.id, 'Selesai')}
                              className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Selesai</span>
                            </button>
                          )}

                          {ticket.status !== 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => onSettleWalkIn(ticket)}
                              className="min-h-[38px] px-3.5 rounded-xl bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <ShoppingBag className="w-3.5 h-3.5 text-[#E6E2D3]" />
                              <span>Masuk Kasir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onRemoveTicket(ticket.id)}
                            aria-label="Hapus antrean"
                            className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F7F7F7] hover:bg-red-50 text-zinc-400 hover:text-red-600 inline-flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Focused Modal Tambah Antrean ── */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsAddModalOpen(false)}
          />
          <div className="relative z-10 bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E5E5E5] shadow-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#EEEEEE] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#000000]">Tambah Antrean Walk-in</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Catat pelanggan baru ke daftar tunggu kursi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-full bg-[#F7F7F7] hover:bg-[#EEEEEE] flex items-center justify-center text-[#000000] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 block">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  autoFocus
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in"
                  className="w-full min-h-[44px] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl px-4 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 block">
                  Layanan (Opsional)
                </label>
                <div className="relative">
                  <select
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="w-full min-h-[44px] appearance-none [-webkit-appearance:none] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl pl-4 pr-9 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer transition-colors"
                  >
                    <option value="">-- Pilih di Kasir --</option>
                    {treatments
                      .filter((t) => t.is_active !== false)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nama_layanan} (Rp {t.harga_jual.toLocaleString('id-ID')})
                        </option>
                      ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 block">
                  Kapster (Opsional)
                </label>
                <div className="relative">
                  <select
                    value={selectedTherapistId}
                    onChange={(e) => setSelectedTherapistId(e.target.value)}
                    className="w-full min-h-[44px] appearance-none [-webkit-appearance:none] bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl pl-4 pr-9 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer transition-colors"
                  >
                    <option value="">-- Bebas / Pilih Nanti --</option>
                    <option value="__AUTO__">Otomatis (Kapster Tersedia)</option>
                    {activeTherapists.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama} {busyTherapistMap[k.id] ? '(Sibuk)' : '(Tersedia)'}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 min-h-[46px] rounded-full border border-[#E5E5E5] text-xs font-bold text-zinc-600 hover:bg-[#EEEEEE] cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-full bg-[#000000] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4 text-[#E6E2D3]" />
                  <span>Simpan Antrean</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
