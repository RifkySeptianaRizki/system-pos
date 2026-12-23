import { 
  ShoppingBag, 
  Users, 
  Bookmark, 
  Calendar, 
  Settings, 
  Plus, 
  User, 
  LogOut,
  LayoutDashboard,
  ChevronRight,
  Scissors
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  userRole?: string;
  currentUser?: {
    email: string;
    nama_lengkap: string;
  };
}

export default function Sidebar({ 
  currentTab, 
  onTabChange, 
  onLogout, 
  userRole = 'Kasir/Front Desk',
  currentUser
}: SidebarProps) {
  // Navigation tabs - filtered based on RBAC rules!
  const navItems = [
    ...(userRole === 'Owner/Manager' ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    ...(userRole !== 'Terapis' ? [{ id: 'pos', label: 'Terminal POS', icon: ShoppingBag }] : []),
    ...(userRole !== 'Terapis' ? [{ id: 'walkin', label: 'Antrean Walk-in', icon: Scissors }] : []),
    { id: 'customers', label: 'Basis Data Pelanggan', icon: Users },
    { id: 'catalog', label: 'Katalog Layanan', icon: Bookmark },
    { id: 'appointments', label: 'Matriks Janji Temu', icon: Calendar },
    ...(userRole === 'Owner/Manager' ? [{ id: 'users', label: 'Manajemen Pengguna', icon: Users }] : []),
    { id: 'settings', label: 'Pengaturan & Sinkronisasi', icon: Settings },
  ];

  // Role display label mapping
  const roleLabel = userRole === 'Owner/Manager' 
    ? 'PEMILIK/MANAJER'
    : userRole === 'Kasir/Front Desk'
    ? 'KASIR/RESEPSIONIS'
    : 'KAPSTER';

  const roleColor = userRole === 'Owner/Manager'
    ? 'bg-[#E6E2D3] text-[#000000] border border-[#E6E2D3]'
    : userRole === 'Kasir/Front Desk'
    ? 'bg-zinc-800 text-[#E6E2D3] border border-zinc-700'
    : 'bg-zinc-800 text-zinc-300 border border-zinc-700';

  return (
    <aside className="hidden md:flex flex-col bg-[#000000] text-white border-r border-zinc-800 shadow-premium-sm h-screen w-[260px] fixed left-0 top-0 z-40 font-sans">
      
      {/* ── HEADER ── */}
      <div className="px-5 pt-6 pb-4 border-b border-zinc-800">
        <div className="flex items-center gap-3 mb-0.5">
          {/* Brand Logo */}
          <img
            src="/fenina-logo.webp"
            alt="Fenina Barbershop"
            className="w-9 h-9 rounded-xl object-cover flex-shrink-0 border border-[#E6E2D3]/30"
          />
          <div>
            <h1 className="text-base font-extrabold text-white tracking-tight leading-none">Fenina Barbershop</h1>
            <p className="text-[9px] font-bold text-[#E6E2D3] uppercase tracking-widest leading-tight mt-1">
              Barbershop POS
            </p>
          </div>
        </div>
      </div>

      {/* ── CTA BUTTON ── */}
      <div className="px-4 pt-4 pb-2">
        {userRole !== 'Terapis' ? (
          <button 
            onClick={() => onTabChange('pos')}
            className="w-full bg-[#E6E2D3] text-[#000000] hover:bg-white transition-all duration-200 rounded-full py-2.5 px-4 flex justify-center items-center gap-2 font-bold cursor-pointer text-xs shadow-sm hover:-translate-y-0.5 active:translate-y-0 uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" />
            Pemesanan POS Cepat
          </button>
        ) : (
          <div className="w-full bg-zinc-900 text-zinc-500 border border-zinc-800 rounded-full py-2.5 px-4 flex justify-center items-center gap-2 font-semibold text-xs select-none opacity-70 cursor-not-allowed">
            <Plus className="w-3.5 h-3.5" />
            Menu POS Terkunci
          </div>
        )}
      </div>

      {/* ── NAVIGATION ── */}
      <nav className="flex-1 flex flex-col gap-0.5 overflow-y-auto px-3 py-2">
        {navItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`
                group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-[13px] 
                transition-all duration-200 cursor-pointer w-full text-left
                ${isActive 
                  ? 'bg-[#E6E2D3] text-[#000000] font-semibold shadow-sm' 
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                }
              `}
            >
              <IconComponent 
                className={`w-[17px] h-[17px] flex-shrink-0 transition-colors ${
                  isActive ? 'text-[#000000]' : 'text-zinc-400 group-hover:text-[#E6E2D3]'
                }`} 
              />
              <span className="flex-1 leading-none">{item.label}</span>
              {isActive && (
                <ChevronRight className="w-3.5 h-3.5 text-[#000000] ml-auto flex-shrink-0" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ── FOOTER / USER SECTION ── */}
      <div className="px-4 pt-3 pb-4 border-t border-zinc-800">
        {/* User Info Card */}
        <div className="bg-zinc-900 rounded-2xl px-3 py-3 mb-3 border border-zinc-800">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div className="w-9 h-9 rounded-xl bg-[#E6E2D3] flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4 text-[#000000]" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-xs font-bold text-white block truncate max-w-[140px] leading-tight">
                {currentUser?.nama_lengkap || currentUser?.email || 'Pengguna'}
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-wider mt-0.5 inline-block px-1.5 py-0.5 rounded-md ${roleColor}`}>
                {roleLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Logout */}
        <button 
          onClick={onLogout}
          className="w-full text-[11px] font-semibold tracking-wide text-zinc-400 flex items-center gap-2 hover:text-[#E6E2D3] px-1.5 cursor-pointer transition-colors group"
        >
          <LogOut className="w-3.5 h-3.5 group-hover:text-[#E6E2D3] transition-colors" />
          Sistem Keluar
        </button>
      </div>
    </aside>
  );
}