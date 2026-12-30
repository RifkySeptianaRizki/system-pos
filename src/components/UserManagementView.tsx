import React, { useState, useEffect, useMemo } from 'react';
import { FidelityAnnotation } from '../design-system/fidelity';
import {
  Plus,
  Search,
  User,
  Users,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Shield,
  UserCheck,
  UserX,
  Scissors,
  Loader2,
  AlertCircle,
  CheckCircle,
  X,
  Edit2,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { generateSalt, hashPassword } from '../utils/crypto';
import { SystemUser, Therapist } from '../types';

interface UserManagementViewProps {
  therapists?: Therapist[];
  onAddTherapist: (therapist: Therapist) => Promise<void>;
  onUpdateTherapist: (id: string, updates: Partial<Therapist>) => Promise<void>;
  isOnline: boolean;
}

const PAGE_SIZE = 10;

export default function UserManagementView({
  therapists = [],
  onAddTherapist,
  onUpdateTherapist,
}: UserManagementViewProps) {
  const [activeTab, setActiveTab] = useState<'staff' | 'therapists'>('staff');
  const [roleFilter, setRoleFilter] = useState<'Semua' | 'Owner/Manager' | 'Kasir/Front Desk'>('Semua');
  const [currentPage, setCurrentPage] = useState(1);

  // Staff account states
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Fixed floating menu state (never clipped by table overflow)
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; right: number }>({ top: 0, right: 0 });

  // Staff Form states
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    nama_lengkap: '',
    role: 'Kasir/Front Desk' as SystemUser['role'],
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  // Kapster states
  const [therapistSearchTerm, setTherapistSearchTerm] = useState('');
  const [isTherapistDrawerOpen, setIsTherapistDrawerOpen] = useState(false);
  const [editingTherapist, setEditingTherapist] = useState<Therapist | null>(null);
  const [therapistNameInput, setTherapistNameInput] = useState('');

  const fetchUsers = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, email, username, nama_lengkap, role, is_active, created_at, updated_at')
        .order('role', { ascending: true })
        .order('nama_lengkap', { ascending: true });

      if (error) throw error;
      setUsers(data || []);
    } catch (err: any) {
      console.error('[UserManagement] Failed to fetch users:', err);
      setErrorMsg('Gagal memuat daftar pengguna dari server.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
    setActiveMenuId(null);
  }, [activeTab, searchTerm, therapistSearchTerm, roleFilter]);

  const stats = useMemo(() => {
    const totalStaff = users.length;
    const activeStaff = users.filter((u) => u.is_active).length;
    const ownerCount = users.filter((u) => u.role === 'Owner/Manager').length;
    const kasirCount = users.filter((u) => u.role === 'Kasir/Front Desk').length;
    const totalKapster = therapists.length;
    const activeKapster = therapists.filter((t) => t.is_active !== false).length;
    return { totalStaff, activeStaff, ownerCount, kasirCount, totalKapster, activeKapster };
  }, [users, therapists]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    if (actionLoading) return;
    setActionLoading(userId);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { error } = await supabase
        .from('users')
        .update({ is_active: !currentStatus })
        .eq('id', userId);

      if (error) throw error;

      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, is_active: !currentStatus } : u)));
      setSuccessMsg(`Status pengguna berhasil ${!currentStatus ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err: any) {
      console.error('[UserManagement] Failed to update status:', err);
      setErrorMsg('Gagal memperbarui status aktif pengguna.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUsername = formData.username.trim().toLowerCase();
    const cleanEmail = formData.email.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setErrorMsg('Username hanya boleh huruf kecil, angka, underscore, dan 3–20 karakter.');
      return;
    }

    if (formData.password.length < 6) {
      setErrorMsg('Password minimal harus 6 karakter.');
      return;
    }

    setActionLoading('submit');

    try {
      const salt = generateSalt();
      const hash = await hashPassword(formData.password, salt);

      const newUser = {
        id: crypto.randomUUID(),
        username: cleanUsername,
        email: cleanEmail,
        nama_lengkap: formData.nama_lengkap.trim(),
        role: formData.role,
        password_salt: salt,
        password_hash: hash,
        is_active: true,
      };

      const { error } = await supabase.from('users').insert(newUser);

      if (error) {
        if (error.message.includes('unique') || error.code === '23505') {
          throw new Error('Username atau Email sudah terdaftar di sistem.');
        }
        throw error;
      }

      setSuccessMsg(`Akun staf baru "${formData.nama_lengkap}" berhasil terdaftar.`);
      setIsDrawerOpen(false);
      setFormData({
        username: '',
        email: '',
        nama_lengkap: '',
        role: 'Kasir/Front Desk',
        password: '',
      });
      setShowPassword(false);
      fetchUsers();
    } catch (err: any) {
      console.error('[UserManagement] Registration failed:', err);
      setErrorMsg(err.message || 'Gagal mendaftarkan staf baru. Periksa koneksi internet Anda.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleTherapistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const name = therapistNameInput.trim();
    if (name.length < 2) {
      setErrorMsg('Nama kapster minimal 2 karakter.');
      return;
    }

    setActionLoading('therapist-submit');
    try {
      if (editingTherapist) {
        await onUpdateTherapist(editingTherapist.id, { nama: name });
        setSuccessMsg(`Nama kapster berhasil diperbarui menjadi "${name}".`);
      } else {
        const newTherapist: Therapist = {
          id: crypto.randomUUID(),
          nama: name,
          is_active: true,
        };
        await onAddTherapist(newTherapist);
        setSuccessMsg(`Kapster baru "${name}" berhasil didaftarkan.`);
      }
      setIsTherapistDrawerOpen(false);
      setTherapistNameInput('');
      setEditingTherapist(null);
    } catch (err: any) {
      console.error('[UserManagement] Kapster submit failed:', err);
      setErrorMsg(err.message || 'Gagal menyimpan data kapster.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleTherapistActive = async (therapist: Therapist) => {
    if (actionLoading) return;
    setActionLoading(therapist.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const nextStatus = !therapist.is_active;
      await onUpdateTherapist(therapist.id, { is_active: nextStatus });
      setSuccessMsg(`Status kapster "${therapist.nama}" berhasil ${nextStatus ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err: any) {
      console.error('[UserManagement] Failed to update therapist status:', err);
      setErrorMsg('Gagal memperbarui status aktif kapster.');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const searchLower = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !searchLower ||
        u.nama_lengkap.toLowerCase().includes(searchLower) ||
        (u.username && u.username.toLowerCase().includes(searchLower)) ||
        u.email.toLowerCase().includes(searchLower);
      const matchesRole = roleFilter === 'Semua' || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, searchTerm, roleFilter]);

  const filteredTherapists = useMemo(() => {
    const q = therapistSearchTerm.trim().toLowerCase();
    return therapists.filter((t) => !q || t.nama.toLowerCase().includes(q));
  }, [therapists, therapistSearchTerm]);

  const activeListLength = activeTab === 'staff' ? filteredUsers.length : filteredTherapists.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = activeListLength === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(activeListLength, safePage * PAGE_SIZE);

  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, safePage]);

  const paginatedTherapists = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTherapists.slice(start, start + PAGE_SIZE);
  }, [filteredTherapists, safePage]);

  const openMenu = (id: string, target: HTMLElement, menuHeight = 88) => {
    if (activeMenuId === id) {
      setActiveMenuId(null);
      return;
    }
    const rect = target.getBoundingClientRect();
    const openUpward = rect.bottom + menuHeight > window.innerHeight - 16;
    setMenuCoords({
      top: openUpward ? rect.top - menuHeight - 6 : rect.bottom + 6,
      right: Math.max(16, window.innerWidth - rect.right),
    });
    setActiveMenuId(id);
  };

  return (
    <div className="space-y-5 font-sans" id="user-management-view">
      {/* ── Top Row: Title Left + 3 KPI Cards Right (matching CustomerDBView) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left Header Block */}
        <div className="xl:col-span-3 flex flex-col justify-between gap-4 py-1">
          <div>
            <h2 className="text-2xl font-extrabold text-[#121212] tracking-tight leading-tight">
              Staf &amp; Kapster
            </h2>
            <p className="text-xs text-[#6F6A63] mt-1.5 leading-relaxed">
              Kelola akun operator sistem, hak akses RBAC, dan daftar kapster Cakepin Barbershop.
            </p>
            <FidelityAnnotation
              epic="E1/E2"
              screen="M-08/W-04"
              lowfiLabel="RBAC Owner vs Kasir · Master Kapster & Override Komisi · Fase 2: F2-3"
              midfiNote="Owner mengelola akun kasir (PIN offline), daftar kapster, dan tarif komisi default/override. Aplikasi mandiri kapster berada di Fase 2 (F2-3)."
              className="mt-2.5"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setSuccessMsg(null);
              if (activeTab === 'staff') {
                setIsDrawerOpen(true);
              } else {
                setEditingTherapist(null);
                setTherapistNameInput('');
                setIsTherapistDrawerOpen(true);
              }
            }}
            className="w-fit min-h-[44px] px-5 bg-[#000000] hover:bg-zinc-800 text-white rounded-full text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E6E2D3]" />
            <span>{activeTab === 'staff' ? 'Tambah Akun Staf' : 'Tambah Kapster'}</span>
          </button>
        </div>

        {/* Right 3 KPI Cards */}
        <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* KPI 1: Total Akun Staf */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-500 block">Total Akun Staf</span>
                <span className="text-3xl font-extrabold text-[#000000] tabular-nums tabular-nums tracking-tight mt-2 block leading-none">
                  {stats.totalStaff}
                </span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#EEEEEE] flex items-center justify-center shrink-0">
                <Users className="w-4.5 h-4.5 text-[#000000]" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-xs">
              <span className="text-zinc-500 font-medium">Status akun aktif</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tabular-nums">
                {stats.activeStaff} Aktif
              </span>
            </div>
          </div>

          {/* KPI 2: Distribusi Role */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-500 block">Owner &amp; Kasir</span>
                <span className="text-3xl font-extrabold text-[#000000] tabular-nums tabular-nums tracking-tight mt-2 block leading-none">
                  {stats.ownerCount} <span className="text-base font-bold text-zinc-400">/</span> {stats.kasirCount}
                </span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#EEEEEE] flex items-center justify-center shrink-0">
                <Shield className="w-4.5 h-4.5 text-[#000000]" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-xs">
              <span className="text-zinc-500 font-medium">Hak akses RBAC</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E6E2D3] text-[#000000] text-[11px] font-bold">
                {stats.ownerCount} Owner · {stats.kasirCount} Kasir
              </span>
            </div>
          </div>

          {/* KPI 3: Kapster Barbershop */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5E5E5] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-500 block">Kapster Terdaftar</span>
                <span className="text-3xl font-extrabold text-[#000000] tabular-nums tabular-nums tracking-tight mt-2 block leading-none">
                  {stats.totalKapster}
                </span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#000000] flex items-center justify-center shrink-0">
                <Scissors className="w-4.5 h-4.5 text-[#E6E2D3]" />
              </div>
            </div>
            <div className="pt-3 border-t border-[#EEEEEE] flex items-center justify-between text-xs">
              <span className="text-zinc-500 font-medium">Siap melayani kursi</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEEEEE] text-[#000000] text-[11px] font-bold tabular-nums">
                {stats.activeKapster} Aktif
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Success / Error Banners */}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-red-700">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── Main Table Card (Full Width) ── */}
      <section className="bg-white rounded-3xl border border-[#E5E5E5] overflow-hidden">
        {/* Card Header: Title + Tab Switcher + Search/Role Filters */}
        <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-[#EEEEEE] flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#000000] tracking-tight">
                {activeTab === 'staff' ? 'Daftar Akun Staf Sistem' : 'Daftar Kapster Barbershop'}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                {activeTab === 'staff'
                  ? 'Kelola akses login kasir, owner, dan status aktif operator POS'
                  : 'Kelola nama kapster yang tampil pada Terminal POS, Antrean Walk-in, dan struk'}
              </p>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="inline-flex items-center bg-[#F7F7F7] border border-[#E5E5E5] p-1 rounded-xl gap-0.5 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setActiveTab('staff');
                }}
                className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'staff'
                    ? 'bg-[#000000] text-white'
                    : 'text-zinc-600 hover:text-[#000000]'
                }`}
              >
                Akun Staf ({stats.totalStaff})
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setActiveTab('therapists');
                }}
                className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'therapists'
                    ? 'bg-[#000000] text-white'
                    : 'text-zinc-600 hover:text-[#000000]'
                }`}
              >
                Daftar Kapster ({stats.totalKapster})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder={
                  activeTab === 'staff'
                    ? 'Cari staf berdasarkan nama, username, atau email...'
                    : 'Cari kapster berdasarkan nama...'
                }
                value={activeTab === 'staff' ? searchTerm : therapistSearchTerm}
                onChange={(e) =>
                  activeTab === 'staff'
                    ? setSearchTerm(e.target.value)
                    : setTherapistSearchTerm(e.target.value)
                }
                className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] text-xs font-medium text-[#000000] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-[#000000] transition-colors"
              />
            </div>

            {/* Role Filter Pills (Staff tab only) */}
            {activeTab === 'staff' && (
              <div className="inline-flex items-center bg-[#F7F7F7] border border-[#E5E5E5] p-1 rounded-xl gap-0.5 shrink-0">
                {([
                  { id: 'Semua', label: 'Semua' },
                  { id: 'Owner/Manager', label: 'Owner' },
                  { id: 'Kasir/Front Desk', label: 'Kasir' },
                ] as const).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setRoleFilter(pill.id)}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      roleFilter === pill.id
                        ? 'bg-[#000000] text-white'
                        : 'text-zinc-600 hover:text-[#000000]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Table Content */}
        {activeTab === 'staff' ? (
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="py-16 flex flex-col items-center justify-center text-zinc-400 gap-3">
                <Loader2 className="w-6 h-6 text-[#000000] animate-spin" />
                <span className="text-xs font-medium">Memuat data staf...</span>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-[#EEEEEE] text-xs font-medium text-zinc-500">
                    <th className="py-3.5 px-5 sm:px-6">Nama Lengkap</th>
                    <th className="py-3.5 px-4">Username</th>
                    <th className="py-3.5 px-4">Email</th>
                    <th className="py-3.5 px-4">Role RBAC</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 sm:px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEEEE] text-sm">
                  {paginatedUsers.length > 0 ? (
                    paginatedUsers.map((user) => {
                      const isOwner = user.role === 'Owner/Manager';
                      const isLockedMain = user.id === 'e0000000-0000-0000-0000-000000000001';
                      return (
                        <tr key={user.id} className="hover:bg-[#FAFAFA] transition-colors">
                          <td className="py-3.5 px-5 sm:px-6">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                  isOwner
                                    ? 'bg-[#000000] text-[#E6E2D3]'
                                    : 'bg-[#E6E2D3] text-[#000000]'
                                }`}
                              >
                                {user.nama_lengkap.charAt(0).toUpperCase()}
                              </div>
                              <p className="text-[13px] font-semibold text-[#000000] truncate max-w-[180px]">
                                {user.nama_lengkap}
                              </p>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs tabular-nums text-zinc-600 whitespace-nowrap">
                            @{user.username || 'n/a'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-zinc-600 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-zinc-400" />
                              <span>{user.email}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                isOwner
                                  ? 'bg-[#000000] text-[#E6E2D3]'
                                  : 'bg-[#EEEEEE] text-[#000000]'
                              }`}
                            >
                              <Shield className="w-3 h-3" />
                              <span>{user.role}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                user.is_active
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  user.is_active ? 'bg-emerald-500' : 'bg-red-500'
                                }`}
                              />
                              {user.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                            {isLockedMain ? (
                              <span className="text-[11px] text-zinc-400 font-medium">
                                Akun Utama
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Aksi untuk ${user.nama_lengkap}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openMenu(`staff:${user.id}`, e.currentTarget, 48);
                                }}
                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl text-zinc-500 hover:text-[#000000] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                              >
                                {actionLoading === user.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <MoreVertical className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-zinc-400">
                        Tidak ditemukan akun staf yang cocok dengan pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-[#EEEEEE] text-xs font-medium text-zinc-500">
                  <th className="py-3.5 px-5 sm:px-6">Nama Kapster</th>
                  <th className="py-3.5 px-4">Status Layanan</th>
                  <th className="py-3.5 px-5 sm:px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE] text-sm">
                {paginatedTherapists.length > 0 ? (
                  paginatedTherapists.map((therapist) => (
                    <tr key={therapist.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3.5 px-5 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#E6E2D3] text-[#000000] flex items-center justify-center text-xs font-bold shrink-0">
                            {therapist.nama.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-[13px] font-semibold text-[#000000]">
                              {therapist.nama}
                            </p>
                            <p className="text-[11px] text-zinc-400 mt-0.5">Kapster Barbershop</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            therapist.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              therapist.is_active ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          {therapist.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Aksi untuk ${therapist.nama}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openMenu(`therapist:${therapist.id}`, e.currentTarget, 92);
                          }}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl text-zinc-500 hover:text-[#000000] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                        >
                          {actionLoading === therapist.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <MoreVertical className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-12 text-center text-xs text-zinc-400">
                      Tidak ditemukan kapster yang cocok dengan pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Clean Footer Pagination */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
          <span className="tabular-nums text-[11px]">
            Menampilkan {startIdx}–{endIdx} dari {activeListLength}{' '}
            {activeTab === 'staff' ? 'staf' : 'kapster'}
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
      {activeMenuId && (() => {
        const [kind, targetId] = activeMenuId.split(':');
        if (kind === 'staff') {
          const targetUser = users.find((u) => u.id === targetId);
          if (!targetUser) return null;
          return (
            <>
              <div
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setActiveMenuId(null)}
              />
              <div
                style={{ top: menuCoords.top, right: menuCoords.right }}
                className="fixed w-44 bg-white border border-[#E5E5E5] rounded-2xl shadow-xl py-1.5 z-50 text-left overflow-hidden"
              >
                <button
                  type="button"
                  disabled={actionLoading !== null}
                  onClick={() => {
                    setActiveMenuId(null);
                    handleToggleActive(targetUser.id, targetUser.is_active);
                  }}
                  className={`w-full px-3.5 min-h-[40px] text-xs font-semibold transition-colors flex items-center gap-2.5 cursor-pointer ${
                    targetUser.is_active
                      ? 'text-red-600 hover:bg-red-50'
                      : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {targetUser.is_active ? (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      <span>Nonaktifkan Akun</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Aktifkan Akun</span>
                    </>
                  )}
                </button>
              </div>
            </>
          );
        }

        const targetTherapist = therapists.find((t) => t.id === targetId);
        if (!targetTherapist) return null;
        return (
          <>
            <div
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setActiveMenuId(null)}
            />
            <div
              style={{ top: menuCoords.top, right: menuCoords.right }}
              className="fixed w-44 bg-white border border-[#E5E5E5] rounded-2xl shadow-xl py-1.5 z-50 text-left overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  setActiveMenuId(null);
                  setEditingTherapist(targetTherapist);
                  setTherapistNameInput(targetTherapist.nama);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setIsTherapistDrawerOpen(true);
                }}
                className="w-full px-3.5 min-h-[40px] text-xs font-semibold text-[#000000] hover:bg-[#F7F7F7] transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5 text-zinc-500" />
                <span>Edit Nama</span>
              </button>
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => {
                  setActiveMenuId(null);
                  handleToggleTherapistActive(targetTherapist);
                }}
                className={`w-full px-3.5 min-h-[40px] text-xs font-semibold transition-colors flex items-center gap-2.5 cursor-pointer border-t border-[#EEEEEE] ${
                  targetTherapist.is_active
                    ? 'text-red-600 hover:bg-red-50'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                {targetTherapist.is_active ? (
                  <>
                    <UserX className="w-3.5 h-3.5" />
                    <span>Nonaktifkan</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Aktifkan</span>
                  </>
                )}
              </button>
            </div>
          </>
        );
      })()}

      {/* ── Staff Register Side-Drawer Overlay ── */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsDrawerOpen(false)}
          />

          <div className="relative w-full max-w-[460px] h-full bg-white shadow-2xl flex flex-col border-l border-[#E5E5E5] z-10 rounded-t-3xl md:rounded-t-none md:rounded-l-3xl overflow-hidden">
            {/* Header */}
            <div className="px-6 sm:px-8 py-5 border-b border-[#EEEEEE] flex justify-between items-center bg-white">
              <h3 className="text-base font-bold text-[#000000] flex items-center gap-2">
                <User className="w-5 h-5 text-[#000000]" />
                Tambah Akun Staf
              </h3>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#000000] rounded-full hover:bg-[#EEEEEE] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-6 sm:px-8 py-6 overflow-y-auto space-y-5 flex-1 text-xs">
                <p className="text-xs font-medium text-zinc-500">
                  Daftarkan akun operator baru ke database POS. Password otomatis di-hash aman dengan PBKDF2.
                </p>

                {/* Nama Lengkap */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Nama Lengkap Staf *
                  </label>
                  <input
                    type="text"
                    name="nama_lengkap"
                    required
                    value={formData.nama_lengkap}
                    onChange={handleInputChange}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  />
                </div>

                {/* Username */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Username Login *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-bold">
                      @
                    </span>
                    <input
                      type="text"
                      name="username"
                      required
                      value={formData.username}
                      onChange={handleInputChange}
                      placeholder="budisantoso"
                      className="w-full min-h-[44px] pl-8 pr-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                    />
                  </div>
                  <span className="text-[11px] text-zinc-400 block mt-1">
                    Gunakan huruf kecil, angka, dan underscore saja (3–20 karakter).
                  </span>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Alamat Email *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                      <Mail className="w-4 h-4" />
                    </span>
                    <input
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="staf@cakepin.id"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                    />
                  </div>
                </div>

                {/* RBAC Role Selection */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Role Otorisasi (RBAC) *
                  </label>
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors cursor-pointer"
                  >
                    <option value="Kasir/Front Desk">Kasir/Front Desk (Operasional POS)</option>
                    <option value="Owner/Manager">Owner/Manager (Full Analytics &amp; Admin)</option>
                  </select>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Password Kredensial *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      required
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="Minimal 6 karakter..."
                      className="w-full min-h-[44px] pl-10 pr-10 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#000000] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 sm:px-8 py-4 border-t border-[#EEEEEE] bg-white flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="min-h-[44px] px-5 rounded-full font-bold text-xs text-zinc-600 border border-[#E5E5E5] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoading === 'submit'}
                  className="min-h-[44px] px-6 rounded-full font-bold text-xs text-white bg-[#000000] hover:bg-zinc-800 transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'submit' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Mendaftarkan...</span>
                    </>
                  ) : (
                    <span>Daftarkan Staf</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Kapster Side-Drawer Overlay ── */}
      {isTherapistDrawerOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsTherapistDrawerOpen(false)}
          />

          <div className="relative w-full max-w-[460px] h-full bg-white shadow-2xl flex flex-col border-l border-[#E5E5E5] z-10 rounded-t-3xl md:rounded-t-none md:rounded-l-3xl overflow-hidden">
            {/* Header */}
            <div className="px-6 sm:px-8 py-5 border-b border-[#EEEEEE] flex justify-between items-center bg-white">
              <h3 className="text-base font-bold text-[#000000] flex items-center gap-2">
                <Scissors className="w-5 h-5 text-[#000000]" />
                {editingTherapist ? 'Edit Nama Kapster' : 'Tambah Kapster'}
              </h3>
              <button
                type="button"
                onClick={() => setIsTherapistDrawerOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#000000] rounded-full hover:bg-[#EEEEEE] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleTherapistSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-6 sm:px-8 py-6 overflow-y-auto space-y-5 flex-1 text-xs">
                <p className="text-xs font-medium text-zinc-500">
                  {editingTherapist
                    ? 'Ubah nama kapster yang tampil pada Terminal POS, jadwal booking, dan struk.'
                    : 'Daftarkan kapster baru untuk penjadwalan layanan Cakepin Barbershop.'}
                </p>

                {/* Nama Lengkap */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#000000] uppercase tracking-wider">
                    Nama Kapster *
                  </label>
                  <input
                    type="text"
                    required
                    value={therapistNameInput}
                    onChange={(e) => setTherapistNameInput(e.target.value)}
                    placeholder="Contoh: Andi"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] transition-colors"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 sm:px-8 py-4 border-t border-[#EEEEEE] bg-white flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsTherapistDrawerOpen(false)}
                  className="min-h-[44px] px-5 rounded-full font-bold text-xs text-zinc-600 border border-[#E5E5E5] hover:bg-[#EEEEEE] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoading === 'therapist-submit'}
                  className="min-h-[44px] px-6 rounded-full font-bold text-xs text-white bg-[#000000] hover:bg-zinc-800 transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'therapist-submit' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Kapster</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
