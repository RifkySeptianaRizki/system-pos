import React, { useState, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  Users, 
  Plus,
  Info,
  X,
  Sparkles,
  CheckCircle,
  HelpCircle
} from 'lucide-react';
import { Appointment, Customer, Treatment, Therapist } from '../types';
import { FidelityAnnotation } from '../design-system/fidelity';

interface AppointmentsViewProps {
  appointments: Appointment[];
  onAddAppointment?: (app: Appointment) => void;
  onSettleAppointment?: (app: Appointment) => void;
  onCancelAppointment?: (appId: string) => void;
  customers?: Customer[];
  treatments?: Treatment[];
  /** Kapster list sourced from `therapists` DB table — NOT users table */
  therapistList?: Therapist[];
  userRole?: string;
}

interface RenderedAppointment {
  id: string;
  customerName: string;
  therapistId: string;
  therapistName: string;
  treatmentName: string;
  timeSlot: string;
  duration: number;
  top: number;
  height: number;
  isConflict: boolean;
  isDashed?: boolean;
  category: string;
}

// Default seed therapists for offline/demo mode (replaced by DB data in production)
const DEFAULT_THERAPISTS: Therapist[] = [];

// Palette-aligned category card styles matching Cakepin Barbershop (#F6F1EA card, #121212 accent)
const getPastelColor = (category: string) => {
  const cat = category ? category.toLowerCase() : '';
  if (cat.includes('hair')) {
    return {
      bg: 'bg-[#E6E2D3]',
      border: 'border-[#D4CEBC]',
      borderLeft: 'border-l-[#000000]',
      text: 'text-[#000000]',
      badge: 'bg-[#E6E2D3] text-[#000000] border-[#D4CEBC]'
    };
  } else if (cat.includes('massage') || cat.includes('reflexology') || cat.includes('spa') || cat.includes('layanan')) {
    return {
      bg: 'bg-[#E6E2D3]/80',
      border: 'border-[#D4CEBC]',
      borderLeft: 'border-l-[#000000]',
      text: 'text-[#000000]',
      badge: 'bg-[#E6E2D3] text-[#000000] border-[#D4CEBC]'
    };
  } else if (cat.includes('face') || cat.includes('facial') || cat.includes('care')) {
    return {
      bg: 'bg-[#E6E2D3]/65',
      border: 'border-[#D4CEBC]',
      borderLeft: 'border-l-[#000000]',
      text: 'text-[#000000]',
      badge: 'bg-[#E6E2D3] text-[#000000] border-[#D4CEBC]'
    };
  } else {
    return {
      bg: 'bg-[#E6E2D3]',
      border: 'border-[#D4CEBC]',
      borderLeft: 'border-l-[#000000]',
      text: 'text-[#000000]',
      badge: 'bg-[#E6E2D3] text-[#000000] border-[#D4CEBC]'
    };
  }
};

export default function AppointmentsView({ 
  appointments, 
  onAddAppointment, 
  onSettleAppointment,
  onCancelAppointment,
  customers = [], 
  treatments = [],
  therapistList,
  userRole
}: AppointmentsViewProps) {
  const [selectedDateObj, setSelectedDateObj] = useState<Date>(() => new Date());
  const [viewMode, setViewMode] = useState<'matrix' | 'agenda'>('matrix');
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedAppIdForAction, setSelectedAppIdForAction] = useState<string | null>(null);

  const selectedDateLabel = useMemo(() => {
    const today = new Date();
    const isToday =
      selectedDateObj.getFullYear() === today.getFullYear() &&
      selectedDateObj.getMonth() === today.getMonth() &&
      selectedDateObj.getDate() === today.getDate();
    const formatted = selectedDateObj.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return isToday ? `Hari ini, ${formatted}` : formatted;
  }, [selectedDateObj]);

  const shiftDate = (days: number) => {
    setSelectedDateObj((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [selectedTherapistId, setSelectedTherapistId] = useState<string>('ALL');

  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedAppIdForAction) setSelectedAppIdForAction(null);
        else if (isDrawerOpen) setIsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, selectedAppIdForAction]);

  // Resolve active daftar kapster: prefer prop from DB, fall back to defaults
  const activeTherapists = useMemo(() => {
    const list = therapistList && therapistList.length > 0 ? therapistList : DEFAULT_THERAPISTS;
    return list.filter(t => t.is_active);
  }, [therapistList]);

  // Form Booking States
  const [formData, setFormData] = useState({
    customerId: '',
    customerName: '',
    therapistId: '',
    therapistName: '',
    timeSlot: '11:00',
    treatmentId: '',
    notes: ''
  });

  // Clean treatments without mock fallbacks
  const activeTreatments = useMemo(() => {
    return treatments || [];
  }, [treatments]);

  // Specialty lookup — derived from layanan categories per therapist
  const getTherapistDisplayName = (t: Therapist) => `${t.nama}`;

  const hours = [
    '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'
  ];

  const displayHours = useMemo(() => {
    let maxH = 17;
    for (const app of appointments) {
      if (app.startTime) {
        const h = parseInt(app.startTime.split(':')[0], 10);
        if (Number.isFinite(h) && h > maxH && h <= 23) maxH = h;
      }
    }
    const list = [...hours];
    for (let h = 18; h <= maxH; h++) {
      list.push(`${String(h).padStart(2, '0')}:00`);
    }
    return list;
  }, [appointments]);

  // Map app-wide state to local list
  const dynamicAppointments = useMemo(() => {
    // Map additional custom ones dynamically
    const customList = appointments.map((app, index) => {
      // Calculate duration in minutes if possible
      let durationInMins = 60;
      let startHours = 9;
      let startMins = 0;
      if (app.startTime) {
        const [sh, sm] = app.startTime.split(':').map(Number);
        if (!Number.isNaN(sh) && !Number.isNaN(sm)) {
          startHours = sh;
          startMins = sm;
        }
      }
      if (app.startTime && app.endTime) {
        const [sh, sm] = app.startTime.split(':').map(Number);
        const [eh, em] = app.endTime.split(':').map(Number);
        durationInMins = (eh * 60 + em) - (sh * 60 + sm);
        if (durationInMins <= 0) durationInMins = 60;
      }
      const calculatedTop = Math.max(8, ((startHours - 9) + startMins / 60) * 80 + 40);
      const calculatedHeight = Math.max(72, Math.round((durationInMins / 60) * 80) - 6);

      // Find layanan category
      const treatment = treatments.find(t => t.id === app.service_id);
      const category = treatment?.kategori || '';

      return {
        id: app.id || `custom-${index}`,
        customerName: app.patientName,
        therapistId: app.therapist_id,          // FK → therapists.id
        therapistName: app.therapistName,        // from therapists.nama
        treatmentName: app.label,
        timeSlot: app.startTime,
        duration: durationInMins,
        top: calculatedTop,
        height: calculatedHeight,
        isConflict: app.isConflict || false,
        isDashed: app.dashed || false,
        category: category
      };
    });

    return customList;
  }, [appointments, treatments]);

  // Real-time conflict engine
  const conflictDetection = useMemo(() => {
    const selectedSlot = formData.timeSlot;
    const selectedTherapist = formData.therapistId;

    if (!selectedSlot || !selectedTherapist) {
      return { isConflict: false, reason: '' };
    }

    // Convert time to numeric minutes for comparison
    const timeToMins = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };

    const targetStart = timeToMins(selectedSlot);
    const selectedTreatment = activeTreatments.find(t => t.id === formData.treatmentId) as (Treatment & { duration?: number }) | undefined;
    const duration = selectedTreatment?.duration || 60;
    const targetEnd = targetStart + duration;

    // Check collisions — compare therapist_id (UUID or seeded string)
    for (const app of dynamicAppointments) {
      if (app.therapistId === selectedTherapist) {
        const appStart = timeToMins(app.timeSlot);
        const appEnd = appStart + app.duration;

        // check standard range overlap: targetStart < appEnd && targetEnd > appStart
        if (targetStart < appEnd && targetEnd > appStart) {
          const tName = activeTherapists.find(t => t.id === selectedTherapist)?.nama ?? selectedTherapist;
          return { 
            isConflict: true, 
            reason: `Kapster ${tName} sudah memiliki agenda "${app.treatmentName}" untuk ${app.customerName} pada jam ${app.timeSlot} (${app.duration} menit).` 
          };
        }
      }
    }

    return { isConflict: false, reason: '' };
  }, [formData, dynamicAppointments, activeTherapists]);

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerName && !formData.customerId) return;

    // Find actual client name
    let clientName = formData.customerName;
    if (formData.customerId) {
      const found = customers.find(c => c.id === formData.customerId);
      if (found) clientName = found.name;
    }

    const selectedTreatment = activeTreatments.find(t => t.id === formData.treatmentId) as (Treatment & { duration?: number }) | undefined;
    const treatmentName = selectedTreatment ? selectedTreatment.nama_layanan : 'Signature Treatment';
    const duration = selectedTreatment?.duration || 60;
    const serviceId = selectedTreatment?.id || '00000000-0000-0000-0000-000000000000';
    const customerId = formData.customerId || '00000000-0000-0000-0000-000000000000';

    const [h, m] = formData.timeSlot.split(':').map(Number);
    const totalMinutes = h * 60 + m + duration;
    const endH = Math.floor(totalMinutes / 60);
    const endM = totalMinutes % 60;
    const endStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

    const newApp: Appointment = {
      id: crypto.randomUUID(),
      customer_id: customerId,
      therapist_id: formData.therapistId,
      therapistName: formData.therapistName,
      service_id: serviceId,
      patientName: clientName || 'Walk-In Guest',
      startTime: formData.timeSlot,
      endTime: endStr,
      label: treatmentName,
      status: 'Scheduled',
      notes: formData.notes
    };

    if (onAddAppointment) {
      onAddAppointment(newApp);
    }

    setIsDrawerOpen(false);
    // Reset — restore default therapist from active list
    const defaultTherapist = activeTherapists[1] ?? activeTherapists[0];
    setFormData({
      customerId: '',
      customerName: '',
      therapistId: defaultTherapist?.id ?? '',
      therapistName: defaultTherapist?.nama ?? '',
      timeSlot: '13:00',
      treatmentId: '',
      notes: ''
    });
  };

  const openNewBooking = (preset?: { timeSlot?: string; therapistId?: string }) => {
    const defaultTherapist =
      activeTherapists.find((t) => t.id === preset?.therapistId) ?? activeTherapists[0];
    setFormData((prev) => ({
      ...prev,
      timeSlot: preset?.timeSlot ?? prev.timeSlot,
      therapistId: defaultTherapist?.id ?? '',
      therapistName: defaultTherapist?.nama ?? '',
    }));
    setIsDrawerOpen(true);
  };

  return (
    <div className="space-y-5 font-sans" id="appointments-view">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pt-1">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#121212] tracking-tight leading-tight">
            Jadwal Kapster
          </h2>
          <p className="text-xs font-medium text-[#6F6A63] mt-0.5">
            Atur jadwal layanan dan cegah bentrok antar kapster.
          </p>
          <FidelityAnnotation
            epic="Fase 2 · F2-1"
            lowfiLabel="Slot Extensible Non-MVP (Booking Jadwal & Deteksi Bentrok Kapster)"
            midfiNote="Batas PRD: sistem booking/penjadwalan terstruktur masuk Roadmap Fase 2 (F2-1), terhubung ke checkout POS M-03."
            className="mt-2"
          />
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <div className="inline-flex items-center gap-1 bg-white px-2 min-h-[40px] rounded-full border border-[#E5E5E5]">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              aria-label="Hari sebelumnya"
              className="p-1.5 hover:bg-[#EEEEEE] rounded-full transition-colors cursor-pointer text-[#000000]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDateObj(new Date())}
              title="Kembali ke hari ini"
              className="font-bold text-xs text-[#000000] px-2 tabular-nums cursor-pointer hover:opacity-75 whitespace-nowrap"
            >
              {selectedDateLabel}
            </button>
            <button
              type="button"
              onClick={() => shiftDate(1)}
              aria-label="Hari berikutnya"
              className="p-1.5 hover:bg-[#EEEEEE] rounded-full transition-colors cursor-pointer text-[#000000]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="inline-flex gap-1 bg-white p-1 rounded-full border border-[#E5E5E5] min-h-[40px] items-center">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`px-3.5 py-1.5 text-xs rounded-full transition-colors cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-[#000000] text-white font-bold'
                  : 'text-zinc-600 font-semibold hover:text-[#000000]'
              }`}
            >
              Matriks
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-3.5 py-1.5 text-xs rounded-full transition-colors cursor-pointer ${
                viewMode === 'agenda'
                  ? 'bg-[#000000] text-white font-bold'
                  : 'text-zinc-600 font-semibold hover:text-[#000000]'
              }`}
            >
              Daftar Agenda
            </button>
          </div>

          <button
            type="button"
            onClick={() => openNewBooking()}
            disabled={activeTherapists.length === 0}
            className="bg-[#000000] text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity font-bold px-4 min-h-[40px] rounded-full flex items-center gap-1.5 text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Booking Baru</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      {activeTherapists.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white border border-[#E5E5E5] rounded-3xl space-y-4 min-h-[400px]">
          <div className="w-14 h-14 rounded-2xl bg-[#EEEEEE] flex items-center justify-center">
            <Users className="w-6 h-6 text-[#000000]" />
          </div>
          <div className="text-center max-w-sm space-y-1.5">
            <h3 className="text-sm font-bold text-[#000000]">Kapster Tidak Ditemukan</h3>
            <p className="text-xs text-zinc-500 leading-relaxed font-medium">
              Belum ada kapster aktif yang terdaftar. Pastikan data kapster sudah tersedia atau perangkat terhubung ke internet.
            </p>
          </div>
        </div>
      ) : viewMode === 'agenda' ? (
        <div className="bg-white border border-[#E5E5E5] rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEEEEE]">
            <div className="flex items-center gap-2">
              <span className="w-0.5 h-3.5 rounded-full bg-[#000000]" />
              <h3 className="text-sm font-bold text-[#000000]">Daftar Agenda ({dynamicAppointments.length})</h3>
            </div>
          </div>
          {dynamicAppointments.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-bold text-[#000000]">Belum ada jadwal booking</p>
              <p className="text-xs text-zinc-500">Klik tombol Booking Baru untuk menambahkan jadwal pelanggan.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEEEEE]">
              {[...dynamicAppointments]
                .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))
                .map((app) => {
                  const rawApp = appointments.find((r) => r.id === app.id);
                  const status = rawApp?.status || 'Scheduled';
                  return (
                    <button
                      type="button"
                      key={app.id}
                      onClick={() => setSelectedAppIdForAction(app.id)}
                      className="w-full py-3.5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[#FAFAFA] rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="px-3 py-1 rounded-full bg-[#EEEEEE] text-[#000000] text-xs font-extrabold tabular-nums shrink-0">
                          {app.timeSlot}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#000000] truncate">{app.treatmentName}</p>
                          <p className="text-[11px] font-medium text-zinc-500 truncate">
                            {app.customerName} · Kapster {app.therapistName} ({app.duration} mnt)
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-full self-start sm:self-center shrink-0 ${
                          app.isConflict
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : status === 'Done'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : status === 'Cancelled'
                                ? 'bg-zinc-100 text-zinc-500'
                                : 'bg-[#E6E2D3] text-[#000000]'
                        }`}
                      >
                        {app.isConflict ? 'Bentrok' : status}
                      </span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      ) : isMobile ? (
        <div className="space-y-4">
          {/* 1. Swiper Kapster Horizontal */}
          <div className="flex overflow-x-auto gap-2 p-3 bg-white border border-[#E5E5E5] rounded-3xl no-scrollbar scroll-smooth">
            <button
              type="button"
              onClick={() => setSelectedTherapistId('ALL')}
              className={`px-4 min-h-[44px] text-xs font-bold rounded-full transition-all flex-shrink-0 cursor-pointer ${
                selectedTherapistId === 'ALL'
                  ? 'bg-[#000000] text-white'
                  : 'bg-[#EEEEEE] text-[#000000]'
              }`}
            >
              Semua Kapster
            </button>
            {activeTherapists.map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => setSelectedTherapistId(t.id)}
                className={`px-4 min-h-[44px] text-xs font-bold rounded-full transition-all flex-shrink-0 cursor-pointer ${
                  selectedTherapistId === t.id
                    ? 'bg-[#000000] text-white'
                    : 'bg-[#EEEEEE] text-[#000000]'
                }`}
              >
                {t.nama}
              </button>
            ))}
          </div>

          {/* 2. Timeline Jam Kerja Vertikal */}
          <div className="bg-white border border-[#E5E5E5] rounded-3xl p-4 space-y-2 max-h-[600px] overflow-y-auto">
            {hours.map((hour) => {
              const hourPrefix = hour.slice(0, 2);
              const matchedApps = dynamicAppointments.filter((app) => {
                const matchesTime = app.timeSlot.startsWith(hourPrefix);
                const matchesTherapist = selectedTherapistId === 'ALL' || app.therapistId === selectedTherapistId;
                return matchesTime && matchesTherapist;
              });

              return (
                <div key={hour} className="flex gap-3 items-start py-2.5 border-b border-[#EEEEEE] last:border-0">
                  <span className="w-12 text-xs tabular-nums font-bold text-[#000000] pt-2 shrink-0">{hour}</span>
                  <div className="flex-1 space-y-2 min-w-0">
                    {matchedApps.length > 0 ? (
                      matchedApps.map((app) => {
                        const catStyle = getPastelColor(app.category);
                        return (
                          <button
                            type="button"
                            key={app.id}
                            onClick={() => setSelectedAppIdForAction(app.id)}
                            className={`w-full text-left p-3.5 rounded-2xl border-l-[3px] border ${catStyle.border} ${catStyle.borderLeft} ${catStyle.bg} cursor-pointer hover:opacity-95 transition-opacity`}
                          >
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-xs font-bold text-[#000000] truncate">{app.treatmentName}</span>
                              <span className="text-[10px] font-bold text-zinc-500 tabular-nums shrink-0">{app.therapistName}</span>
                            </div>
                            <p className="text-[11px] font-semibold text-zinc-600 mt-1 flex items-center gap-1.5 truncate">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#000000] shrink-0" />
                              <span className="truncate">{app.customerName} ({app.timeSlot})</span>
                            </p>
                          </button>
                        );
                      })
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          openNewBooking({
                            timeSlot: hour,
                            therapistId: selectedTherapistId !== 'ALL' ? selectedTherapistId : undefined,
                          })
                        }
                        className="w-full min-h-[44px] border border-dashed border-zinc-300 hover:border-[#000000] rounded-2xl flex items-center justify-center text-xs font-semibold text-zinc-500 hover:text-[#000000] transition-colors cursor-pointer"
                      >
                        + Tambah Slot {hour}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E5] rounded-3xl overflow-x-auto">
          <div style={{ minWidth: `${Math.max(640, 80 + activeTherapists.length * 180)}px` }}>
            {/* Matrix Header (X-Axis Resources) */}
            <div
              className="grid border-b border-[#E5E5E5] bg-[#FAFAFA]"
              style={{ gridTemplateColumns: `80px repeat(${activeTherapists.length}, minmax(160px, 1fr))` }}
            >
              <div className="p-4 text-right text-[10px] font-bold text-zinc-400 border-r border-[#EEEEEE] flex items-end justify-end tabular-nums">
                WIB +07
              </div>
              {activeTherapists.map((therapist) => (
                <div key={therapist.id} className="p-4 text-center border-r border-[#EEEEEE] last:border-r-0">
                  <span className="text-xs font-bold text-[#000000] block leading-tight truncate">{getTherapistDisplayName(therapist)}</span>
                  <span className="inline-block text-[10px] font-bold text-zinc-600 mt-1.5 bg-[#EEEEEE] px-2.5 py-0.5 rounded-full">
                    Aktif
                  </span>
                </div>
              ))}
            </div>

            {/* Matrix Body (Y-Axis Time & Resource Lanes) */}
            <div
              className="grid relative bg-white"
              style={{
                gridTemplateColumns: `80px repeat(${activeTherapists.length}, minmax(160px, 1fr))`,
                minHeight: `${displayHours.length * 80 + 40}px`,
              }}
            >
              {/* Horizontal Grid lines helper */}
              <div className="absolute inset-0 pointer-events-none flex flex-col z-0">
                {displayHours.map((_, i) => (
                  <div key={i} className="h-[80px] border-b border-[#EEEEEE] w-full last:border-b-0" />
                ))}
              </div>

              {/* Time Labels Column (Y-Axis) */}
              <div className="relative z-10 border-r border-[#EEEEEE] bg-[#FAFAFA]/60 pt-[40px]">
                <div className="flex flex-col space-y-[62px] text-right pr-3 text-zinc-500 font-bold text-xs tabular-nums">
                  {displayHours.map((hour, i) => (
                    <span key={i} className="block -translate-y-1/2">{hour}</span>
                  ))}
                </div>
              </div>

              {/* Dynamic Lanes — one per active therapist */}
              {activeTherapists.map((therapist, laneIndex) => {
                const isLastLane = laneIndex === activeTherapists.length - 1;

                return (
                  <div key={therapist.id} className={`relative z-10 ${isLastLane ? '' : 'border-r border-[#EEEEEE]'} p-2 min-h-full`}>
                    {dynamicAppointments
                      .filter((app) => app.therapistId === therapist.id)
                      .map((app) => {
                        const catStyle = getPastelColor(app.category);
                        return (
                          <button
                            type="button"
                            key={app.id}
                            onClick={() => {
                              if (app.isConflict) {
                                setActiveTooltip(activeTooltip === app.id ? null : app.id);
                              } else {
                                setSelectedAppIdForAction(app.id);
                              }
                            }}
                            style={{ top: `${app.top}px`, minHeight: `${app.height}px` }}
                            className={`absolute left-[8px] right-[8px] px-3 py-2 rounded-2xl text-left overflow-visible flex flex-col justify-center gap-0.5 cursor-pointer transition-all hover:shadow-sm ${
                              app.isConflict
                                ? 'bg-red-50 border-2 border-red-500 z-30 ring-4 ring-red-100'
                                : app.isDashed
                                ? 'bg-[#EEEEEE]/80 border border-dashed border-[#000000] opacity-75'
                                : `${catStyle.bg} border ${catStyle.border} border-l-[3px] ${catStyle.borderLeft}`
                            }`}
                          >
                            {/* Conflict Tooltip */}
                            {app.isConflict && activeTooltip === app.id && (
                              <div className="absolute -top-[64px] left-1/2 -translate-x-1/2 w-[240px] bg-red-600 text-white rounded-xl shadow-lg p-3 flex items-start gap-2 z-50 pointer-events-none text-left">
                                <AlertTriangle className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                                <span className="text-[10px] font-bold leading-snug">Bentrok: Kapster {therapist.nama} sudah memiliki jadwal di jam ini.</span>
                                <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-red-600 rotate-45" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className={`text-[10px] font-bold block leading-none mb-1 tabular-nums ${
                                app.isConflict ? 'text-red-700' : catStyle.text
                              }`}>
                                {app.timeSlot} {app.isConflict && '· Bentrok'}
                              </span>
                              <span className="text-xs font-bold text-[#000000] truncate block">{app.treatmentName}</span>
                            </div>
                            <span className="text-[11px] font-semibold text-zinc-600 truncate flex items-center gap-1">
                              <Users className={`w-3 h-3 shrink-0 ${app.isConflict ? 'text-red-500' : 'text-zinc-500'}`} />
                              <span className="truncate">{app.customerName}</span>
                            </span>
                          </button>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Side Drawer Booking Registration */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="absolute inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity" 
            onClick={() => setIsDrawerOpen(false)}
          />

          <div className="relative w-full md:max-w-[460px] h-full bg-white shadow-premium-lg flex flex-col border-l border-[#E5E5E5] z-10 rounded-t-3xl md:rounded-t-none md:rounded-l-3xl overflow-hidden">
            {/* Header */}
            <div className="px-8 py-6 border-b border-[#E5E5E5] flex justify-between items-center bg-[#EEEEEE]/20">
              <h3 className="text-base font-bold text-[#000000] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#000000]" />
                Reservasi Booking Terapis
              </h3>
              <button 
                onClick={() => setIsDrawerOpen(false)}
                className="text-zinc-400 hover:text-[#000000] p-1.5 rounded-full hover:bg-[#EEEEEE] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleBookingSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-8 py-6 overflow-y-auto space-y-5 flex-1 text-xs">
                {userRole === 'Terapis' && (
                  <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl text-amber-950 font-semibold mb-2 leading-relaxed">
                    Hanya Owner atau Manager yang dapat menyimpan booking baru.
                  </div>
                )}

                {/* Conflict banner warning */}
                {conflictDetection.isConflict && (
                  <div className="bg-red-50 border border-red-300 p-4 rounded-xl text-red-950 font-bold flex flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-red-700 text-[10px] uppercase tracking-widest font-bold">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      Tabrakan Overlap Terdeteksi!
                    </span>
                    <p className="text-xs font-semibold leading-relaxed">{conflictDetection.reason}</p>
                  </div>
                )}

                {/* Customer Picker */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-[#000000] tracking-wider">Nama Pelanggan / Nomor HP *</label>
                  {customers && customers.length > 0 ? (
                    <select 
                      value={formData.customerId}
                      onChange={(e) => setFormData(prev => ({ ...prev, customerId: e.target.value, customerName: '' }))}
                      className="w-full px-4 py-3 bg-[#FDF9FA] border border-[#E5E5E5] rounded-xl text-xs text-[#000000] focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000] shadow-premium-sm transition-all"
                    >
                      <option value="">-- Pilih dari Database Pelanggan --</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>{c.name} ({c.phone} - {c.tier})</option>
                      ))}
                    </select>
                  ) : (
                    <input 
                      type="text"
                      placeholder="Masukkan nama pelanggan baru..."
                      value={formData.customerName}
                      onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value, customerId: '' }))}
                      className="w-full px-4 py-3 bg-[#FDF9FA] border border-[#E5E5E5] rounded-xl text-xs text-[#000000] focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000] shadow-premium-sm transition-all"
                    />
                  )}
                  {formData.customerId === '' && (
                    <div className="pt-1.5">
                      <input 
                        type="text"
                        placeholder="Atau, ketik manual Walk-In Guest..."
                        value={formData.customerName}
                        onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value, customerId: '' }))}
                        className="w-full px-4 py-2.5 bg-[#FDF9FA] border border-[#E5E5E5]/70 rounded-xl text-xs text-[#000000] focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000] transition-all"
                      />
                    </div>
                  )}
                </div>

                {/* Kapster Picker */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-[#000000] tracking-wider">Pilih Kapster Melayani *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {activeTherapists.map(t => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setFormData(p => ({ ...p, therapistId: t.id, therapistName: t.nama }))}
                        className={`p-3.5 border rounded-xl text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                          formData.therapistId === t.id 
                            ? 'border-[#000000] bg-[#E6E2D3]/60 text-[#000000] font-bold ring-1 ring-[#000000]/30 shadow-premium-sm' 
                            : 'border-[#E5E5E5] text-[#000000] hover:bg-[#EEEEEE]/20 font-semibold'
                        }`}
                      >
                        <span className="block text-xs leading-none">{t.nama}</span>
                        <span className="text-[9px] opacity-75 font-semibold leading-none block mt-1">Terapis</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layanan / Service Picker */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-[#000000] tracking-wider">Pilih Jenis Layanan Barbershop *</label>
                  <select
                    value={formData.treatmentId}
                    required
                    onChange={(e) => setFormData(p => ({ ...p, treatmentId: e.target.value }))}
                    className="w-full px-4 py-3 bg-[#FDF9FA] border border-[#E5E5E5] rounded-xl text-xs text-[#000000] focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000] shadow-premium-sm transition-all"
                  >
                    <option value="">-- Pilih Layanan Barbershop --</option>
                    {activeTreatments.map(t => (
                      <option key={t.id} value={t.id}>{t.nama_layanan} (Rp {t.harga_jual.toLocaleString('id-ID')} - {t.duration} menit)</option>
                    ))}
                  </select>
                </div>

                {/* Time Slot Picker */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-[#000000] tracking-wider">Jam Layanan (Mulai) *</label>
                  <div className="grid grid-cols-4 gap-2 max-h-[140px] overflow-y-auto pr-1">
                    {hours.map(h => (
                      <button
                        type="button"
                        key={h}
                        onClick={() => setFormData(p => ({ ...p, timeSlot: h }))}
                        className={`py-2.5 text-xs font-bold border rounded-xl cursor-pointer transition-all flex items-center justify-center ${
                          formData.timeSlot === h 
                            ? 'bg-[#000000] border-[#000000] text-white shadow-premium-sm' 
                            : 'bg-white border-[#E5E5E5] text-[#000000] hover:bg-[#EEEEEE]/20 font-semibold'
                        }`}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Notes */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-[#000000] tracking-wider">Catatan Alergi / Preferensi Khusus</label>
                  <textarea
                    name="notes"
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => setFormData(p => ({ ...p, notes: e.target.value }))}
                    className="w-full px-4 py-3 bg-[#FDF9FA] border border-[#E5E5E5] rounded-xl text-xs text-[#000000] placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000] resize-none transition-all shadow-premium-sm"
                    placeholder="Contoh: Sensitif dengan shampoo mint, blow lurus saja..."
                  />
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="px-8 py-6 border-t border-[#E5E5E5] bg-[#EEEEEE]/20 flex justify-end gap-3.5">
                <button 
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider text-[10px] text-zinc-500 border border-[#E5E5E5] hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={conflictDetection.isConflict || (!formData.customerName && !formData.customerId) || !formData.treatmentId || !formData.therapistId}
                  className={`px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider text-[10px] text-white transition-all cursor-pointer ${
                    conflictDetection.isConflict || (!formData.customerName && !formData.customerId) || !formData.treatmentId || !formData.therapistId
                      ? 'bg-zinc-200 text-zinc-400 border border-[#E5E5E5] cursor-not-allowed opacity-50 shadow-none' 
                      : 'bg-[#000000] hover:bg-[#000000] shadow-premium-sm hover:shadow-premium-md'
                  }`}
                >
                  Simpan Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Action Modal for Appointments */}
      {selectedAppIdForAction && (() => {
        const app = dynamicAppointments.find(a => a.id === selectedAppIdForAction);
        const rawApp = appointments.find(a => a.id === selectedAppIdForAction);
        if (!app) return null;

        const currentStatus = rawApp?.status || 'Scheduled';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div 
              className="absolute inset-0 bg-stone-900/35 backdrop-blur-xs transition-opacity" 
              onClick={() => setSelectedAppIdForAction(null)}
            />

            <div className="relative bg-white text-[#000000] max-w-sm w-full rounded-2xl p-6 shadow-premium-lg border border-[#E5E5E5] z-10 text-xs space-y-4">
              <div className="flex justify-between items-center border-b border-[#E5E5E5] pb-3.5">
                <h3 className="text-sm font-bold text-[#000000] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#000000]" />
                  Detail Jadwal Reservasi
                </h3>
                <button 
                  onClick={() => setSelectedAppIdForAction(null)}
                  className="text-zinc-400 hover:text-[#000000] p-1 rounded-full hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5 pt-1.5">
                <div className="flex justify-between items-center border-b border-[#EEEEEE]/50 pb-2.5">
                  <span className="font-bold text-zinc-400 text-[9px] uppercase tracking-wider">Pelanggan</span>
                  <span className="font-bold text-[#000000] text-xs">{app.customerName}</span>
                </div>
                <div className="flex justify-between items-center border-b border-[#EEEEEE]/50 pb-2.5">
                  <span className="font-bold text-zinc-400 text-[9px] uppercase tracking-wider">Layanan Barbershop</span>
                  <span className="font-bold text-[#000000] text-xs">{app.treatmentName}</span>
                </div>
                <div className="flex justify-between items-center border-b border-[#EEEEEE]/50 pb-2.5">
                  <span className="font-bold text-zinc-400 text-[9px] uppercase tracking-wider">Kapster Melayani</span>
                  <span className="font-bold text-[#000000] text-xs">{app.therapistName}</span>
                </div>
                <div className="flex justify-between items-center border-b border-[#EEEEEE]/50 pb-2.5">
                  <span className="font-bold text-zinc-400 text-[9px] uppercase tracking-wider">Jam Booking</span>
                  <span className="font-bold text-[#000000] text-xs tabular-nums">{app.timeSlot} - {app.duration}m</span>
                </div>
                <div className="flex justify-between items-center border-b border-[#EEEEEE]/50 pb-2.5">
                  <span className="font-bold text-zinc-400 text-[9px] uppercase tracking-wider">Status Sekarang</span>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase border ${
                    currentStatus === 'Done' ? 'bg-emerald-50 text-[#244A3A] border-[#D2E3DB]' :
                    currentStatus === 'Cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                    currentStatus === 'In Progress' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                    'bg-[#E6E2D3] text-[#000000] border-[#D4CEBC]'
                  }`}>
                    {currentStatus}
                  </span>
                </div>
                {rawApp?.notes && (
                  <div className="bg-[#EEEEEE]/30 border border-[#E5E5E5]/50 rounded-xl p-3 space-y-1">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Catatan Khusus:</span>
                    <p className="font-semibold text-zinc-600 text-xs leading-relaxed italic">"{rawApp.notes}"</p>
                  </div>
                )}
              </div>

              {/* Actions Footer */}
              <div className="pt-3 border-t border-[#E5E5E5]/60 flex flex-col gap-2">
                {currentStatus !== 'Done' && currentStatus !== 'Cancelled' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onSettleAppointment && rawApp) {
                        onSettleAppointment(rawApp);
                      }
                      setSelectedAppIdForAction(null);
                    }}
                    className="w-full bg-[#000000] text-white hover:bg-[#000000] hover:shadow-premium-sm transition-all font-bold py-2.5 rounded-xl text-center cursor-pointer text-xs flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Selesaikan &amp; Bayar di POS
                  </button>
                )}

                {currentStatus !== 'Cancelled' && currentStatus !== 'Done' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onCancelAppointment && rawApp) {
                        onCancelAppointment(rawApp.id);
                      }
                      setSelectedAppIdForAction(null);
                    }}
                    className="w-full bg-white hover:bg-red-50 text-red-600 border border-red-200 transition-colors font-bold py-2 rounded-xl text-center cursor-pointer text-xs"
                  >
                    Batalkan Reservasi
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedAppIdForAction(null)}
                  className="w-full bg-white hover:bg-zinc-50 text-zinc-500 border border-[#E5E5E5] transition-colors font-bold py-2 rounded-xl text-center cursor-pointer text-xs"
                >
                  Kembali
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
