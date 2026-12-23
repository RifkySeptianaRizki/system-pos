import React, { useState, useMemo } from 'react';
import {
  Scissors,
  Plus,
  Clock,
  CheckCircle,
  ShoppingBag,
  Trash2,
  UserCheck,
  Sparkles
} from 'lucide-react';
import { Therapist, Treatment, WalkInTicket } from '../types';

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

  const activeTherapists = useMemo(
    () => therapists.filter((t) => t.is_active !== false),
    [therapists]
  );

  // Determine which therapists are currently serving someone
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

    // Auto-pick first available kapster if "auto" selected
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
  };

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'Semua') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const counts = useMemo(() => ({
    Menunggu: tickets.filter((t) => t.status === 'Menunggu').length,
    'Sedang Dilayani': tickets.filter((t) => t.status === 'Sedang Dilayani').length,
    Selesai: tickets.filter((t) => t.status === 'Selesai').length,
  }), [tickets]);

  const getStatusBadge = (status: WalkInTicket['status']) => {
    switch (status) {
      case 'Menunggu':
        return 'bg-[#E6E2D3] text-[#000000] border border-[#D4D0C0]';
      case 'Sedang Dilayani':
        return 'bg-[#000000] text-[#E6E2D3] border border-[#000000]';
      case 'Selesai':
        return 'bg-green-50 text-green-700 border border-green-200';
    }
  };

  return (
    <div className="space-y-6 font-sans" id="walkin-queue-view">
      {/* Header */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#000000] flex items-center gap-2">
            <Scissors className="w-5 h-5 text-[#000000]" />
            Antrean Walk-in &amp; Kursi Kapster
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Catat antrean pelanggan datang langsung, pantau kursi kapster, lalu 1 klik masuk ke kasir.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#E6E2D3] text-[#000000]">
            Menunggu: {counts.Menunggu}
          </span>
          <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#000000] text-white">
            Dilayani: {counts['Sedang Dilayani']}
          </span>
          {counts.Selesai > 0 && (
            <button
              type="button"
              onClick={onClearDone}
              className="text-xs font-bold px-3.5 py-2 rounded-full bg-[#EEEEEE] text-zinc-700 hover:bg-zinc-300 border border-zinc-300 cursor-pointer min-h-[40px]"
            >
              Bersihkan Selesai ({counts.Selesai})
            </button>
          )}
        </div>
      </div>

      {/* Status Kursi Kapster */}
      {activeTherapists.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {activeTherapists.map((kapster) => {
            const activeTicket = busyTherapistMap[kapster.id];
            const isBusy = Boolean(activeTicket);
            return (
              <div
                key={kapster.id}
                className={`rounded-2xl p-4 border transition-all ${
                  isBusy
                    ? 'bg-[#000000] text-white border-[#000000] shadow-md'
                    : 'bg-white text-[#000000] border-zinc-200 shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold truncate">{kapster.nama}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      isBusy ? 'bg-[#E6E2D3] text-[#000000]' : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {isBusy ? 'Sibuk' : 'Tersedia'}
                  </span>
                </div>
                <p className={`text-[11px] mt-1.5 truncate ${isBusy ? 'text-[#E6E2D3]' : 'text-zinc-500'}`}>
                  {isBusy
                    ? `${activeTicket.queue_number} · ${activeTicket.customer_name}`
                    : 'Kursi siap melayani'}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Form Tambah Antrean Cepat */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 block">
            Nama Pelanggan
          </label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Walk-in"
            className="w-full min-h-[44px] bg-[#EEEEEE] border border-zinc-300 rounded-xl px-3.5 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 block">
            Layanan (Opsional)
          </label>
          <select
            value={selectedServiceId}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="w-full min-h-[44px] bg-[#EEEEEE] border border-zinc-300 rounded-xl px-3 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer"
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
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 block">
            Kapster (Opsional)
          </label>
          <select
            value={selectedTherapistId}
            onChange={(e) => setSelectedTherapistId(e.target.value)}
            className="w-full min-h-[44px] bg-[#EEEEEE] border border-zinc-300 rounded-xl px-3 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] cursor-pointer"
          >
            <option value="">-- Bebas / Pilih Nanti --</option>
            <option value="__AUTO__">⚡ Otomatis (Kapster Tersedia)</option>
            {activeTherapists.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama} {busyTherapistMap[k.id] ? '(Sibuk)' : '(Tersedia)'}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="w-full min-h-[44px] bg-[#000000] text-white font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-zinc-800 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Tambah Antrean
        </button>
      </form>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['Semua', 'Menunggu', 'Sedang Dilayani', 'Selesai'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === tab
                ? 'bg-[#000000] text-white shadow-sm'
                : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-[#E6E2D3] hover:text-[#000000]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Daftar Kartu Antrean */}
      {filteredTickets.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2 shadow-sm">
          <Sparkles className="w-8 h-8 text-zinc-400 mx-auto" />
          <p className="text-sm font-bold text-[#000000]">Belum ada antrean pada filter ini</p>
          <p className="text-xs text-zinc-500">
            Tambahkan pelanggan walk-in di form atas untuk mulai mengatur antrean kursi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTickets.map((ticket) => {
            const timeLabel = new Date(ticket.created_at).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={ticket.id}
                className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold font-mono bg-[#E6E2D3] text-[#000000] px-2.5 py-1 rounded-lg">
                      {ticket.queue_number}
                    </span>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${getStatusBadge(ticket.status)}`}>
                      {ticket.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#000000] truncate">{ticket.customer_name}</h3>
                    <p className="text-xs text-zinc-600 mt-0.5 truncate">
                      {ticket.service_name || 'Layanan dipilih di kasir'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 border-t border-[#EEEEEE]">
                    <span className="font-semibold text-[#000000] flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      {ticket.therapist_name || 'Kapster belum dipilih'}
                    </span>
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {timeLabel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {ticket.status === 'Menunggu' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(ticket.id, 'Sedang Dilayani')}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#E6E2D3] text-[#000000] font-bold text-xs hover:bg-[#DCD7C5] cursor-pointer transition-colors"
                    >
                      Mulai Layani
                    </button>
                  )}

                  {ticket.status === 'Sedang Dilayani' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(ticket.id, 'Selesai')}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-green-600 text-white font-bold text-xs hover:bg-green-700 cursor-pointer flex items-center justify-center gap-1 transition-colors"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Selesai
                    </button>
                  )}

                  {ticket.status !== 'Selesai' && (
                    <button
                      type="button"
                      onClick={() => onSettleWalkIn(ticket)}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#000000] text-white font-bold text-xs hover:bg-zinc-800 cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Masuk Kasir
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveTicket(ticket.id)}
                    aria-label="Hapus antrean"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#EEEEEE] text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
