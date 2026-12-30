import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  Phone,
  Mail,
  Calendar,
  User,
  Users,
  UserCheck,
  Award,
  MoreVertical,
  AlertCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Customer } from '../types';
import { FidelityAnnotation } from '../design-system/fidelity';

interface CustomerDBViewProps {
  customers: Customer[];
  onAddCustomer: (customer: Customer) => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer?: (customerId: string) => void;
  userRole?: string;
}

const PAGE_SIZE = 10;

export default function CustomerDBView({
  customers,
  onAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  userRole,
}: CustomerDBViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTier, setSelectedTier] = useState<'Semua' | 'Platinum' | 'Gold' | 'Silver'>('Semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editCustomerId, setEditCustomerId] = useState<string | null>(null);
  const [activeMenuCustomerId, setActiveMenuCustomerId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; right: number }>({ top: 0, right: 0 });

  const canEditCustomer = userRole === 'Owner/Manager' || userRole === 'Kasir/Front Desk';

  const [formData, setFormData] = useState<{
    name: string;
    phone: string;
    email: string;
    notes: string;
    tier: 'Silver' | 'Gold' | 'Platinum';
  }>({
    name: '',
    phone: '',
    email: '',
    notes: '',
    tier: 'Silver',
  });

  const [phoneTouched, setPhoneTouched] = useState(false);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTier]);

  // Analytics & Tier Distribution
  const stats = useMemo(() => {
    const total = customers.length;
    const activeCount = customers.filter((c) => (c.totalVisits || 0) > 0).length;
    const platinum = customers.filter((c) => c.tier === 'Platinum').length;
    const gold = customers.filter((c) => c.tier === 'Gold').length;
    const silver = customers.filter((c) => c.tier === 'Silver').length;
    const vipCount = platinum + gold;
    const totalVisits = customers.reduce((sum, c) => sum + (c.totalVisits || 0), 0);
    const avgVisits = total > 0 ? (totalVisits / total).toFixed(1) : '0.0';
    const totalOmset = customers.reduce((sum, c) => sum + (c.totalOmset || 0), 0);

    const tierBars = [
      {
        label: 'Platinum',
        count: platinum,
        pct: total > 0 ? Math.round((platinum / total) * 100) : 0,
        barColor: '#000000',
      },
      {
        label: 'Gold',
        count: gold,
        pct: total > 0 ? Math.round((gold / total) * 100) : 0,
        barColor: '#C5B58B',
      },
      {
        label: 'Silver',
        count: silver,
        pct: total > 0 ? Math.round((silver / total) * 100) : 0,
        barColor: '#A1A1AA',
      },
    ];

    const dominantTier = tierBars.reduce((best, cur) => (cur.count > best.count ? cur : best), tierBars[0]);

    const topCustomer = [...customers].sort((a, b) => {
      const visitDiff = (b.totalVisits || 0) - (a.totalVisits || 0);
      if (visitDiff !== 0) return visitDiff;
      return (b.totalOmset || 0) - (a.totalOmset || 0);
    })[0] || null;

    const topCustomerShare =
      topCustomer && totalVisits > 0
        ? Math.round(((topCustomer.totalVisits || 0) / totalVisits) * 100)
        : 0;

    return {
      total,
      activeCount,
      platinum,
      gold,
      silver,
      vipCount,
      totalVisits,
      avgVisits,
      totalOmset,
      tierBars,
      dominantTier,
      topCustomer,
      topCustomerShare,
    };
  }, [customers]);

  // Search & Filter
  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.email && c.email.toLowerCase().includes(q));

      const matchesTier = selectedTier === 'Semua' || c.tier === selectedTier;
      return matchesSearch && matchesTier;
    });
  }, [customers, searchTerm, selectedTier]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCustomers.slice(start, start + PAGE_SIZE);
  }, [filteredCustomers, safePage]);

  const startIdx = filteredCustomers.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(filteredCustomers.length, safePage * PAGE_SIZE);

  // Duplicate & Phone Validation
  const duplicateCustomer = useMemo(() => {
    if (!formData.phone.trim()) return null;
    const cleanPhone = formData.phone.trim().replace(/\D/g, '');
    return customers.find((c) => {
      if (editCustomerId && c.id === editCustomerId) return false;
      return c.phone.replace(/\D/g, '') === cleanPhone;
    });
  }, [formData.phone, customers, editCustomerId]);

  const duplicateNameCustomer = useMemo(() => {
    if (!formData.name.trim()) return null;
    return customers.find((c) => {
      if (editCustomerId && c.id === editCustomerId) return false;
      return c.name.toLowerCase().trim() === formData.name.toLowerCase().trim();
    });
  }, [formData.name, customers, editCustomerId]);

  const isPhoneValid = useMemo(() => {
    const cleanPhone = formData.phone.trim().replace(/\D/g, '');
    return /^08\d{8,12}$/.test(cleanPhone);
  }, [formData.phone]);

  const hasValidationError = !!duplicateCustomer || !isPhoneValid;
  const phoneShowError = phoneTouched && !isPhoneValid && formData.phone.trim().length > 0;

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasValidationError) return;

    if (editCustomerId) {
      const existing = customers.find((c) => c.id === editCustomerId);
      if (!existing) return;

      const updatedCustomer: Customer = {
        ...existing,
        id: editCustomerId,
        name: formData.name,
        phone: formData.phone.trim().replace(/\D/g, ''),
        tier: formData.tier,
        email: formData.email || undefined,
        notes: formData.notes || undefined,
        totalVisits: existing.totalVisits,
      };
      onEditCustomer(updatedCustomer);
    } else {
      const newCustomer: Customer = {
        id: crypto.randomUUID(),
        name: formData.name,
        phone: formData.phone.trim().replace(/\D/g, ''),
        totalVisits: 0,
        joinDate: new Date().toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }),
        tier: formData.tier,
        email: formData.email || undefined,
        notes: formData.notes || undefined,
      };
      onAddCustomer(newCustomer);
    }

    setIsDrawerOpen(false);
    setEditCustomerId(null);
    setPhoneTouched(false);
    setFormData({ name: '', phone: '', email: '', notes: '', tier: 'Silver' });
  };

  const openNewCustomerDrawer = () => {
    setEditCustomerId(null);
    setPhoneTouched(false);
    setFormData({ name: '', phone: '', email: '', notes: '', tier: 'Silver' });
    setIsDrawerOpen(true);
  };

  const openEditCustomerDrawer = (customer: Customer) => {
    setEditCustomerId(customer.id);
    setPhoneTouched(true);
    setFormData({
      name: customer.name,
      phone: customer.phone,
      email: customer.email || '',
      notes: customer.notes || '',
      tier: customer.tier,
    });
    setIsDrawerOpen(true);
  };

  const getTierBadgeClass = (tier: string) => {
    switch (tier) {
      case 'Platinum':
        return 'bg-[#000000] text-[#E6E2D3]';
      case 'Gold':
        return 'bg-[#E6E2D3] text-[#000000]';
      case 'Silver':
      default:
        return 'bg-[#EEEEEE] text-zinc-700';
    }
  };

  return (
    <div className="space-y-5 font-sans" id="customer-db-view">
      {/* ── Top Row: Title Left + 3 KPI Cards Right (matching Customer List reference) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left Header Block */}
        <div className="xl:col-span-3 flex flex-col justify-between gap-4 py-1">
          <div>
            <h2 className="text-2xl font-extrabold text-[#121212] tracking-tight leading-tight">
              Daftar Pelanggan
            </h2>
            <p className="text-xs text-[#6F6A63] mt-1.5 leading-relaxed">
              Ringkasan data pelanggan, riwayat kunjungan, dan persetujuan privasi UU PDP Cakepin Barbershop.
            </p>
            <FidelityAnnotation
              epic="E8"
              screen="M-06/W-04"
              lowfiLabel="Cari Nama/HP Offline · UU PDP Consent + Anonimisasi · Fase 2: F2-4"
              midfiNote="MVP mencakup profil pelanggan, kunjungan terakhir, persetujuan pdp_consent, & anonimisasi UU PDP (anonymized_at). Poin/membership lanjutan termasuk Fase 2 (F2-4)."
              className="mt-2.5"
            />
          </div>

          {canEditCustomer ? (
            <button
              type="button"
              onClick={openNewCustomerDrawer}
              className="w-fit min-h-[44px] px-5 bg-[#000000] hover:bg-zinc-800 text-white rounded-full text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E6E2D3]" />
              <span>Tambah Pelanggan</span>
            </button>
          ) : (
            <div className="w-fit min-h-[40px] px-4 bg-[#EEEEEE] text-zinc-500 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 select-none">
              <User className="w-3.5 h-3.5" />
              <span>Mode Lihat (Kapster)</span>
            </div>
          )}
        </div>

        {/* Right 3 KPI Cards */}
        <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* KPI 1: Total Pelanggan */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-500 block">Total Pelanggan</span>
                <span className="text-3xl font-extrabold text-[#000000] tabular-nums tabular-nums tracking-tight mt-2 block leading-none">
                  {stats.total}
                </span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#EEEEEE] flex items-center justify-center shrink-0">
                <Users className="w-4.5 h-4.5 text-[#000000]" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-xs">
              <span className="text-zinc-500 font-medium">Terdaftar di database</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E6E2D3] text-[#000000] text-[11px] font-bold tabular-nums">
                {stats.silver} Silver
              </span>
            </div>
          </div>

          {/* KPI 2: Pelanggan Aktif */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-500 block">Pelanggan Aktif</span>
                <span className="text-3xl font-extrabold text-[#000000] tabular-nums tabular-nums tracking-tight mt-2 block leading-none">
                  {stats.activeCount}
                </span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#EEEEEE] flex items-center justify-center shrink-0">
                <UserCheck className="w-4.5 h-4.5 text-[#000000]" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-xs">
              <span className="text-zinc-500 font-medium">Rata-rata kunjungan</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tabular-nums">
                {stats.avgVisits}× / orang
              </span>
            </div>
          </div>

          {/* KPI 3: Member VIP */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-500 block">Member VIP</span>
                <span className="text-3xl font-extrabold text-[#000000] tabular-nums tabular-nums tracking-tight mt-2 block leading-none">
                  {stats.vipCount}
                </span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#000000] flex items-center justify-center shrink-0">
                <Award className="w-4.5 h-4.5 text-[#E6E2D3]" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-xs">
              <span className="text-zinc-500 font-medium">Total omset member</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEEEEE] text-[#000000] text-[11px] font-bold tabular-nums">
                Rp {stats.totalOmset.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Customer List Table Card (Full Width) ── */}
      <section className="bg-white rounded-3xl border border-[#E5E5E5] overflow-hidden">
          {/* Card Header + Search & Tier Pills */}
          <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-[#EEEEEE] flex flex-col gap-3.5">
            <div>
              <h3 className="text-base font-bold text-[#000000] tracking-tight">
                Daftar Pelanggan
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Pantau kontak, tanggal bergabung, dan status loyalitas pelanggan
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Cari pelanggan berdasarkan nama, telepon, atau email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] text-xs font-medium text-[#000000] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-[#000000] transition-colors"
                />
              </div>

              {/* Tier Filter Pills */}
              <div className="inline-flex items-center bg-[#F7F7F7] border border-[#E5E5E5] p-1 rounded-xl gap-0.5 shrink-0">
                {(['Semua', 'Platinum', 'Gold', 'Silver'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setSelectedTier(tier)}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      selectedTier === tier
                        ? 'bg-[#000000] text-white'
                        : 'text-zinc-600 hover:text-[#000000]'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clean Borderless-Header Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#EEEEEE] text-xs font-medium text-zinc-500">
                  <th className="py-3.5 px-5 sm:px-6">Nama Pelanggan</th>
                  <th className="py-3.5 px-4">Bergabung</th>
                  <th className="py-3.5 px-4">Telepon</th>
                  <th className="py-3.5 px-4 text-center">Kunjungan</th>
                  <th className="py-3.5 px-4">Tier</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE] text-sm">
                {paginatedCustomers.length > 0 ? (
                  paginatedCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-[#FAFAFA] transition-colors">
                      {/* Nama Pelanggan */}
                      <td className="py-3.5 px-5 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                              customer.tier === 'Platinum'
                                ? 'bg-[#000000] text-[#E6E2D3]'
                                : customer.tier === 'Gold'
                                  ? 'bg-[#E6E2D3] text-[#000000]'
                                  : 'bg-[#EEEEEE] text-zinc-700'
                            }`}
                          >
                            {customer.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#000000] truncate max-w-[190px]">
                              {customer.name}
                            </p>
                            {customer.email && (
                              <p className="text-[11px] text-zinc-400 truncate max-w-[190px] flex items-center gap-1 mt-0.5">
                                <Mail className="w-3 h-3 shrink-0" />
                                <span>{customer.email}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Bergabung */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-zinc-600">
                          <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                          <span>{customer.joinDate || '-'}</span>
                        </span>
                      </td>

                      {/* Telepon */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs tabular-nums text-zinc-700">
                          <Phone className="w-3.5 h-3.5 text-zinc-400" />
                          <span>{customer.phone}</span>
                        </span>
                      </td>

                      {/* Kunjungan */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="text-xs font-bold tabular-nums tabular-nums text-[#000000]">
                          {customer.totalVisits}×
                        </span>
                      </td>

                      {/* Tier Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${getTierBadgeClass(
                            customer.tier
                          )}`}
                        >
                          {customer.tier}
                        </span>
                      </td>

                      {/* Aksi Dropdown */}
                      <td className="py-3.5 px-5 sm:px-6 text-right">
                        {canEditCustomer ? (
                          <button
                            type="button"
                            aria-label={`Aksi untuk ${customer.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (activeMenuCustomerId === customer.id) {
                                setActiveMenuCustomerId(null);
                                return;
                              }
                              const rect = e.currentTarget.getBoundingClientRect();
                              const menuHeight = 96;
                              const openUpward = rect.bottom + menuHeight > window.innerHeight - 16;
                              setMenuCoords({
                                top: openUpward ? rect.top - menuHeight - 6 : rect.bottom + 6,
                                right: Math.max(16, window.innerWidth - rect.right),
                              });
                              setActiveMenuCustomerId(customer.id);
                            }}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl text-zinc-500 hover:text-[#000000] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-400">Lihat saja</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-zinc-400">
                      Tidak ada pelanggan yang cocok dengan filter atau pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Clean Footer Pagination */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
            <span className="tabular-nums text-[11px]">
              Menampilkan {startIdx}–{endIdx} dari {filteredCustomers.length} pelanggan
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
        </section>

      {/* Floating Fixed Action Dropdown (never clipped by table overflow) */}
      {activeMenuCustomerId && (() => {
        const targetCustomer = customers.find((c) => c.id === activeMenuCustomerId);
        if (!targetCustomer) return null;
        return (
          <>
            <div
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setActiveMenuCustomerId(null)}
            />
            <div
              style={{ top: menuCoords.top, right: menuCoords.right }}
              className="fixed w-44 bg-white border border-[#E5E5E5] rounded-2xl shadow-xl py-1.5 z-50 text-left overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  openEditCustomerDrawer(targetCustomer);
                  setActiveMenuCustomerId(null);
                }}
                className="w-full px-3.5 min-h-[40px] text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                <span>Edit Pelanggan</span>
              </button>
              {onDeleteCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveMenuCustomerId(null);
                    if (
                      window.confirm(
                        `Apakah Anda yakin ingin menghapus pelanggan "${targetCustomer.name}"?`
                      )
                    ) {
                      onDeleteCustomer(targetCustomer.id);
                    }
                  }}
                  className="w-full px-3.5 min-h-[40px] text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2.5 cursor-pointer border-t border-[#EEEEEE]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Pelanggan</span>
                </button>
              )}
            </div>
          </>
        );
      })()}

      {/* ── Side-Drawer Form Overlay (Tambah / Edit Pelanggan) ── */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => {
              setIsDrawerOpen(false);
              setEditCustomerId(null);
            }}
          />

          <div className="relative w-full md:max-w-[460px] h-full bg-white shadow-2xl flex flex-col border-l border-[#E5E5E5] z-10 rounded-t-3xl md:rounded-t-none md:rounded-l-3xl overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 sm:px-8 py-5 border-b border-[#EEEEEE] flex justify-between items-center bg-white">
              <h3 className="text-base font-bold text-[#000000] flex items-center gap-2">
                <User className="w-5 h-5 text-[#000000]" />
                {editCustomerId ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setEditCustomerId(null);
                }}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#000000] rounded-full hover:bg-[#EEEEEE] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Form */}
            <form onSubmit={handleFormSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-6 sm:px-8 py-6 overflow-y-auto space-y-5 flex-1 text-xs">
                <p className="text-xs font-medium text-zinc-500">
                  Isi informasi lengkap pelanggan di bawah ini untuk didaftarkan ke database member.
                </p>

                {/* Nama Pelanggan */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Nama Pelanggan *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Masukkan nama lengkap"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  />
                  {duplicateNameCustomer && (
                    <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 p-3 rounded-xl mt-1.5 font-medium flex items-start gap-1.5 leading-snug">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-500" />
                      <span>
                        Nama "{formData.name}" sudah terdaftar sebagai Member ({duplicateNameCustomer.tier}). Disarankan cek nomor HP agar tidak ganda.
                      </span>
                    </p>
                  )}
                </div>

                {/* Nomor Telepon */}
                <div className="space-y-1.5">
                  <label
                    className={`block text-[11px] font-bold uppercase tracking-wider ${
                      phoneShowError || !!duplicateCustomer ? 'text-red-600' : 'text-[#000000]'
                    }`}
                  >
                    Nomor Telepon *
                  </label>
                  <div className="relative">
                    <span
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${
                        phoneShowError || !!duplicateCustomer ? 'text-red-500' : 'text-zinc-400'
                      }`}
                    >
                      <Phone className="w-4 h-4" />
                    </span>
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="08xxxxxxxxxx"
                      value={formData.phone}
                      onChange={handleInputChange}
                      onBlur={() => setPhoneTouched(true)}
                      className={`w-full min-h-[44px] pl-10 pr-10 py-2.5 text-xs font-semibold rounded-xl focus:outline-none transition-colors ${
                        phoneShowError || !!duplicateCustomer
                          ? 'bg-red-50 border border-red-500 text-red-900'
                          : 'bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] text-[#000000] focus:border-[#000000]'
                      }`}
                    />
                    {(phoneShowError || !!duplicateCustomer) && (
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-red-500">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  {phoneShowError && (
                    <p className="text-xs text-red-600 bg-red-50 border border-red-100 p-3 rounded-xl mt-1.5 flex items-start gap-1.5 font-medium leading-relaxed">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>Format HP salah: harus diawali "08" dan berisi 10–14 digit angka.</span>
                    </p>
                  )}

                  {duplicateCustomer && (
                    <p className="text-xs text-red-600 bg-red-50 border border-red-100 p-3 rounded-xl mt-1.5 flex items-start gap-1.5 font-medium leading-relaxed">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
                      <span>
                        Nomor sudah terdaftar atas nama {duplicateCustomer.name} ({duplicateCustomer.tier}).
                      </span>
                    </p>
                  )}
                </div>

                {/* Email Opsional */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Email (Opsional)
                  </label>
                  <input
                    type="email"
                    name="email"
                    placeholder="contoh@email.com"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors placeholder:text-zinc-400"
                  />
                </div>

                {/* Loyalty Tier */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Loyalty Tier
                  </label>
                  <select
                    name="tier"
                    value={formData.tier}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  >
                    <option value="Silver">Silver</option>
                    <option value="Gold">Gold</option>
                    <option value="Platinum">Platinum</option>
                  </select>
                </div>

                {/* Catatan Internal */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#121212] uppercase tracking-wider">
                    Catatan Internal
                  </label>
                  <textarea
                    name="notes"
                    rows={3}
                    value={formData.notes}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 bg-[#F6F1EA]/70 focus:bg-white border border-[#E4DDD3] rounded-xl text-xs font-semibold text-[#121212] focus:outline-none focus:border-[#121212] transition-colors resize-none placeholder:text-[#9C958D]"
                    placeholder="Catatan gaya rambut atau preferensi pelanggan..."
                  />
                </div>

                {/* Persetujuan Privasi UU PDP */}
                <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#F6F1EA] border border-[#E4DDD3] cursor-pointer">
                  <input
                    type="checkbox"
                    defaultChecked
                    required
                    className="mt-0.5 w-4 h-4 rounded accent-[#6E8874] cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] text-[#4A4640] leading-relaxed">
                    <strong className="text-[#121212] block">Persetujuan Privasi (UU PDP)</strong>
                    Pelanggan menyetujui pencatatan nama, nomor HP, dan riwayat kunjungan untuk layanan Cakepin Barbershop serta berhak meminta anonimisasi data kapan saja.
                  </span>
                </label>
              </div>

              {/* Drawer Footer */}
              <div className="px-6 sm:px-8 py-4 border-t border-[#EEEEEE] bg-white flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    setEditCustomerId(null);
                  }}
                  className="min-h-[44px] px-5 rounded-full font-bold text-xs text-zinc-600 border border-[#E5E5E5] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={hasValidationError}
                  className={`min-h-[44px] px-6 rounded-full font-bold text-xs text-white transition-colors ${
                    hasValidationError
                      ? 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                      : 'bg-[#000000] hover:bg-zinc-800 cursor-pointer'
                  }`}
                >
                  {editCustomerId ? 'Simpan Perubahan' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
