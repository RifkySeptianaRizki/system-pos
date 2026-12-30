import {
  ShoppingBag,
  Users,
  Bookmark,
  Calendar,
  Settings,
  User,
  LogOut,
  LayoutDashboard,
  Scissors,
  Receipt,
} from 'lucide-react';
import { CAKEPIN_TAGLINE } from '../utils/tenantConfig';
import { FidelityAnnotation } from '../design-system/fidelity';

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  userRole?: string;
  currentUser?: {
    email: string;
    nama_lengkap: string;
  };
  activeBranchLabel?: string;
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
  activeBranchLabel = 'Bandung Pusat',
  walkInCount = 0,
  pendingSyncCount = 0,
  isCollapsed = false,
}: SidebarProps) {
  const sections: NavSection[] = [
    {
      title: 'Operasional',
      items: [
        ...(userRole === 'Owner/Manager'
          ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 0 }]
          : []),
        ...(userRole !== 'Terapis'
          ? [{ id: 'pos', label: 'Terminal POS', icon: ShoppingBag, badge: 0 }]
          : []),
        ...(userRole !== 'Terapis'
          ? [{ id: 'walkin', label: 'Antrean Walk-in', icon: Scissors, badge: walkInCount }]
          : []),
        ...(userRole !== 'Terapis'
          ? [{ id: 'history', label: 'Riwayat Transaksi', icon: Receipt, badge: 0 }]
          : []),
        { id: 'appointments', label: 'Janji Temu', icon: Calendar, badge: 0 },
      ],
    },
    {
      title: 'Manajemen',
      items: [
        { id: 'customers', label: 'Pelanggan', icon: Users, badge: 0 },
        { id: 'catalog', label: 'Katalog Layanan', icon: Bookmark, badge: 0 },
        ...(userRole === 'Owner/Manager'
          ? [{ id: 'users', label: 'Staf & Kapster', icon: Users, badge: 0 }]
          : []),
      ],
    },
    {
      title: 'Sistem',
      items: [
        { id: 'settings', label: 'Pengaturan', icon: Settings, badge: pendingSyncCount },
      ],
    },
  ].filter((sec) => sec.items.length > 0);

  const roleLabel =
    userRole === 'Owner/Manager'
      ? 'OWNER MULTI-CABANG'
      : userRole === 'Kasir/Front Desk'
      ? 'KASIR / FRONT DESK'
      : 'KAPSTER';

  return (
    <aside
      aria-label="Navigasi Utama Cakepin"
      className={`hidden lg:flex flex-col bg-[#121212] text-[#F6F1EA] h-full flex-shrink-0 font-sans select-none transition-all duration-200 ${
        isCollapsed ? 'w-[74px]' : 'w-[228px]'
      }`}
    >
      {/* Brand Header (Dark Sidebar uses /black.png CKPN white emblem + blue-red barber stripes) */}
      <div className={`pt-5 pb-4 flex items-center ${isCollapsed ? 'justify-center px-3' : 'px-4'}`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="fidelity-media-slot w-10 h-10 rounded-2xl flex-shrink-0 border border-white/15 bg-[#121212] overflow-hidden" data-slot-label="CKPN">
            <img
              src="/black.png"
              alt="Logo Emblem CKPN Cakepin"
              width={40}
              height={40}
              className="w-full h-full object-cover"
            />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-[16px] font-extrabold text-white tracking-tight leading-none truncate">
                  Cakepin
                </h1>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#6E8874]/25 text-[#F2C9B8] leading-none">
                  POS
                </span>
              </div>
              <p className="text-[10px] font-medium text-[#A8A29E] leading-tight mt-1 truncate" title={CAKEPIN_TAGLINE}>
                {activeBranchLabel}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav className={`flex-1 flex flex-col gap-4 overflow-y-auto py-1 ${isCollapsed ? 'px-3' : 'px-3.5'}`}>
        {!isCollapsed && (
          <FidelityAnnotation
            epic="E1"
            lowfiLabel="RBAC Menu: Owner vs Kasir"
            midfiNote="Menu Dashboard & Staf hanya tampil untuk Owner; Fase 2 (F2-1 s.d. F2-7) non-aktif."
          />
        )}
        {sections.map((section, secIdx) => (
          <div key={section.title} className="space-y-1">
            {!isCollapsed ? (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#78716C]">
                {section.title}
              </p>
            ) : (
              secIdx > 0 && <div className="mx-2 my-2 border-t border-white/10" />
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
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`
                    group relative flex items-center min-h-[46px] rounded-2xl text-[13px]
                    transition-colors duration-150 cursor-pointer w-full
                    ${isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5 text-left'}
                    ${
                      isActive
                        ? 'bg-[#F6F1EA] text-[#121212] font-bold shadow-xs'
                        : 'text-[#B5AEA6] hover:bg-white/[0.07] hover:text-white font-medium'
                    }
                  `}
                >
                  <IconComponent
                    aria-hidden="true"
                    className={`w-[18px] h-[18px] flex-shrink-0 transition-colors ${
                      isActive ? 'text-[#121212]' : 'text-[#9C958D] group-hover:text-[#F2C9B8]'
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="flex-1 leading-none truncate">{item.label}</span>
                  )}
                  {item.badge > 0 &&
                    (isCollapsed ? (
                      <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 bg-[#F2C9B8] text-[#121212] text-[9px] font-extrabold rounded-full flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#F2C9B8] text-[#121212] tabular-nums">
                        {item.badge}
                      </span>
                    ))}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer / User Section */}
      <div className={`pt-3 pb-4 border-t border-white/10 space-y-2.5 ${isCollapsed ? 'px-3' : 'px-4'}`}>
        {!isCollapsed ? (
          <div className="bg-white/[0.06] rounded-2xl px-3.5 py-3 border border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F2C9B8] flex items-center justify-center flex-shrink-0">
                <User aria-hidden="true" className="w-4 h-4 text-[#121212]" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-white block truncate leading-tight">
                  {currentUser?.nama_lengkap || currentUser?.email || 'Pengguna'}
                </span>
                <span className="text-[9px] font-bold text-[#F2C9B8] uppercase tracking-wider block mt-0.5 truncate">
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div
            title={`${currentUser?.nama_lengkap || currentUser?.email || 'Pengguna'} (${roleLabel})`}
            className="w-12 h-12 mx-auto rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center"
          >
            <div className="w-8 h-8 rounded-full bg-[#F2C9B8] flex items-center justify-center">
              <User aria-hidden="true" className="w-4 h-4 text-[#121212]" />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onLogout}
          title="Sistem Keluar"
          aria-label="Sistem Keluar"
          className={`w-full min-h-[46px] text-xs font-bold tracking-wide bg-red-950/60 text-red-300 border border-red-900/60 hover:bg-red-900/80 hover:text-white flex items-center justify-center gap-2 rounded-2xl cursor-pointer transition-colors ${
            isCollapsed ? 'px-0' : 'px-4'
          }`}
        >
          <LogOut aria-hidden="true" className="w-4 h-4 flex-shrink-0" />
          {!isCollapsed && <span>Sistem Keluar</span>}
        </button>
      </div>
    </aside>
  );
}
