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
  Scissors,
  Receipt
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
  walkInCount?: number;
  pendingSyncCount?: number;
  isCollapsed?: boolean;
}

interface NavItem {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export default function Sidebar({ 
  currentTab, 
  onTabChange, 
  onLogout, 
  userRole = 'Kasir/Front Desk',
  currentUser,
  walkInCount = 0,
  pendingSyncCount = 0,
  isCollapsed = false
}: SidebarProps) {

  const sections: NavSection[] = [
    {
      title: 'OPERASIONAL',
      items: [
        ...(userRole === 'Owner/Manager' ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 0 }] : []),
        ...(userRole !== 'Terapis' ? [{ id: 'pos', label: 'Terminal POS', icon: ShoppingBag, badge: 0 }] : []),
        ...(userRole !== 'Terapis' ? [{ id: 'walkin', label: 'Antrean Walk-in', icon: Scissors, badge: walkInCount }] : []),
        ...(userRole !== 'Terapis' ? [{ id: 'history', label: 'Riwayat Transaksi', icon: Receipt, badge: 0 }] : []),
        { id: 'appointments', label: 'Janji Temu', icon: Calendar, badge: 0 },
      ],
    },
    {
      title: 'MANAJEMEN',
      items: [
        { id: 'customers', label: 'Pelanggan', icon: Users, badge: 0 },
        { id: 'catalog', label: 'Katalog Layanan', icon: Bookmark, badge: 0 },
        ...(userRole === 'Owner/Manager' ? [{ id: 'users', label: 'Staf & Kapster', icon: Users, badge: 0 }] : []),
      ],
    },
    {
      title: 'SISTEM',
      items: [
        { id: 'settings', label: 'Pengaturan', icon: Settings, badge: pendingSyncCount },
      ],
    },
  ].filter((sec) => sec.items.length > 0);

  const roleLabel = userRole === 'Owner/Manager' 
    ? 'OWNER / MANAGER'
    : userRole === 'Kasir/Front Desk'
    ? 'KASIR / FRONT DESK'
    : 'KAPSTER';

  return (
    <aside
      className={`hidden lg:flex flex-col bg-[#000000] text-white h-full flex-shrink-0 font-sans select-none transition-all duration-200 ${
        isCollapsed ? 'w-[80px]' : 'w-[248px]'
      }`}
    >
      {/* ── BRAND HEADER ── */}
      <div className={`pt-5 pb-4 flex items-center ${isCollapsed ? 'justify-center px-3' : 'px-4'}`}>
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/fenina-logo.webp"
            alt="Fenina Barbershop"
            className="w-10 h-10 rounded-2xl object-cover flex-shrink-0 border border-[#E6E2D3]/30"
          />
          {!isCollapsed && (
            <div className="min-w-0">
              <h1 className="text-[15px] font-extrabold text-white tracking-tight leading-none truncate">
                Fenina
              </h1>
              <p className="text-[10px] font-bold text-[#E6E2D3] uppercase tracking-[0.18em] leading-tight mt-1">
                Barbershop POS
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── QUICK POS CTA ── */}
      <div className={`${isCollapsed ? 'px-3' : 'px-4'} pb-4`}>
        {userRole !== 'Terapis' ? (
          <button 
            type="button"
            onClick={() => onTabChange('pos')}
            title="POS Cepat"
            className={`w-full min-h-[48px] bg-[#E6E2D3] text-[#000000] hover:bg-white transition-all duration-150 rounded-2xl flex justify-center items-center gap-2 font-extrabold cursor-pointer text-xs uppercase tracking-wider ${
              isCollapsed ? 'px-0' : 'px-4'
            }`}
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            {!isCollapsed && <span>POS Cepat</span>}
          </button>
        ) : (
          <div
            title="Menu POS Terkunci"
            className={`w-full min-h-[48px] bg-zinc-900 text-zinc-500 border border-zinc-800 rounded-2xl flex justify-center items-center gap-2 font-semibold text-xs select-none opacity-70 cursor-not-allowed ${
              isCollapsed ? 'px-0' : 'px-4'
            }`}
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            {!isCollapsed && <span>POS Terkunci</span>}
          </div>
        )}
      </div>

      {/* ── GROUPED NAVIGATION (Collapsible Icon Rail / Expanded List) ── */}
      <nav className={`flex-1 flex flex-col gap-4 overflow-y-auto py-1 ${isCollapsed ? 'px-3' : 'px-3.5'}`}>
        {sections.map((section, secIdx) => (
          <div key={section.title} className="space-y-1">
            {!isCollapsed ? (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                {section.title}
              </p>
            ) : (
              secIdx > 0 && <div className="mx-2 my-2 border-t border-zinc-800" />
            )}

            {section.items.map((item) => {
              const IconComponent = item.icon;
              const isActive = currentTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  title={item.label}
                  className={`
                    group relative flex items-center min-h-[48px] rounded-2xl text-[13px]
                    transition-all duration-150 cursor-pointer w-full
                    ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5 text-left'}
                    ${isActive 
                      ? 'bg-[#FFFFFF] text-[#000000] font-bold shadow-sm' 
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-white font-medium'
                    }
                  `}
                >
                  <IconComponent 
                    className={`w-[18px] h-[18px] flex-shrink-0 transition-colors ${
                      isActive ? 'text-[#000000]' : 'text-zinc-400 group-hover:text-[#E6E2D3]'
                    }`} 
                  />
                  {!isCollapsed && (
                    <span className="flex-1 leading-none truncate">{item.label}</span>
                  )}
                  {item.badge > 0 && (
                    isCollapsed ? (
                      <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 bg-[#E6E2D3] text-[#000000] text-[9px] font-extrabold rounded-full flex items-center justify-center">
                        {item.badge}
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#E6E2D3] text-[#000000]">
                        {item.badge}
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* ── FOOTER / USER SECTION ── */}
      <div className={`pt-3 pb-4 border-t border-zinc-900 space-y-2.5 ${isCollapsed ? 'px-3' : 'px-4'}`}>
        {!isCollapsed ? (
          <div className="bg-zinc-900/90 rounded-2xl px-3.5 py-3 border border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#E6E2D3] flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-[#000000]" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-white block truncate leading-tight">
                  {currentUser?.nama_lengkap || currentUser?.email || 'Pengguna'}
                </span>
                <span className="text-[9px] font-bold text-[#E6E2D3] uppercase tracking-wider block mt-0.5 truncate">
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div
            title={`${currentUser?.nama_lengkap || currentUser?.email || 'Pengguna'} (${roleLabel})`}
            className="w-12 h-12 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center"
          >
            <div className="w-8 h-8 rounded-full bg-[#E6E2D3] flex items-center justify-center">
              <User className="w-4 h-4 text-[#000000]" />
            </div>
          </div>
        )}

        <button 
          type="button"
          onClick={onLogout}
          title="Sistem Keluar"
          className={`w-full min-h-[48px] text-xs font-bold tracking-wide text-zinc-400 flex items-center justify-center gap-2 hover:text-white hover:bg-zinc-900 rounded-2xl cursor-pointer transition-colors ${
            isCollapsed ? 'px-0' : 'px-4'
          }`}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!isCollapsed && <span>Sistem Keluar</span>}
        </button>
      </div>
    </aside>
  );
}