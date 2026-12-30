import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Shield,
  KeyRound,
  MapPin,
  Network,
  UserPlus,
  BarChart3,
  ScrollText,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Database,
} from 'lucide-react';
import Logo from '../../components/ui/Logo';
import Avatar from '../../components/ui/Avatar';
import { useAuth } from '../../context/AuthContext';
import { superAdminService } from '../../services/superAdminService';

export const SUPER_ADMIN_NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, section: 'overview' },
  { id: 'organizations', label: 'Organizations', icon: Building2, section: 'organizations' },
  { id: 'users', label: 'Users', icon: Users, section: 'users' },
  { id: 'roles', label: 'Role Management', icon: Shield, section: 'roles' },
  { id: 'permissions', label: 'Permission Management', icon: KeyRound, section: 'permissions' },
  { id: 'locations', label: 'Branches & Locations', icon: MapPin, section: 'locations' },
  { id: 'departments', label: 'Departments', icon: Network, section: 'departments' },
  { id: 'invitations', label: 'Invitations', icon: UserPlus, section: 'invitations' },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, section: 'reports' },
  { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText, section: 'audit-logs' },
  { id: 'settings', label: 'Platform Settings', icon: Settings, section: 'settings' },
  { id: 'profile', label: 'My Profile', icon: UserCircle, section: 'profile' },
];

export default function SuperAdminLayout({ activeSection, onSelectSection, children, dbHealth }) {
  const { user, logout, isBackendSession } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState(dbHealth || null);

  useEffect(() => {
    superAdminService
      .getHealth()
      .then((res) => setHealth(res))
      .catch(() => setHealth({ status: 'offline', database: { connected: false } }));
  }, []);

  const dbConnected = Boolean(health?.database?.connected);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = isMobile ? false : collapsed;
    return (
      <div className="flex flex-col h-full bg-navy-950 text-[#DCE5D5] border-r border-white/[0.08]">
        {/* Brand */}
        <div
          className={`flex items-center h-16 shrink-0 border-b border-white/[0.08] ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <NavLink to="/super-admin/dashboard" className="focus-ring rounded-lg">
            <Logo theme="dark" collapsed={isCollapsed} size="md" />
          </NavLink>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-[#DCE5D5]/70 hover:text-[#F5F3E9] hover:bg-white/10 cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="p-1.5 rounded-lg text-[#DCE5D5]/70 hover:text-[#F5F3E9] hover:bg-white/10 cursor-pointer"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* All 12 navigation items + item 13 Logout */}
        <nav
          className="flex-1 overflow-y-auto sidebar-scroll py-3 px-2.5 space-y-0.5"
          aria-label="Super Admin navigation"
        >
          {!isCollapsed && (
            <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#C6D5B9]/55">
              Platform Administration
            </p>
          )}
          {SUPER_ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  if (isMobile) setMobileOpen(false);
                }}
                title={isCollapsed ? item.label : undefined}
                className={`w-full relative flex items-center gap-2.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                  isCollapsed ? 'justify-center py-2.5 px-0' : 'px-2.5 py-2'
                } ${
                  active
                    ? 'bg-brand-600/50 text-[#F5F3E9] shadow-[inset_0_0_0_1px_rgba(220,229,213,0.25)]'
                    : 'text-[#DCE5D5]/75 hover:text-[#F5F3E9] hover:bg-white/[0.06]'
                }`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#D4AC82]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="w-[17px] h-[17px] shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}

          <div className="pt-2 mt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={handleLogout}
              title={isCollapsed ? 'Logout' : undefined}
              className={`w-full flex items-center gap-2.5 rounded-xl text-[13px] font-medium text-[#F2D8D4] hover:bg-danger-600/25 transition-colors cursor-pointer ${
                isCollapsed ? 'justify-center py-2.5 px-0' : 'px-2.5 py-2'
              }`}
            >
              <LogOut className="w-[17px] h-[17px] shrink-0" />
              {!isCollapsed && <span>Logout</span>}
            </button>
          </div>
        </nav>

        {/* Bottom DB indicator / expand button */}
        <div className="shrink-0 border-t border-white/[0.08] p-3">
          {isCollapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="w-full h-9 flex items-center justify-center rounded-lg text-[#DCE5D5]/70 hover:text-[#F5F3E9] hover:bg-white/10 cursor-pointer"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] px-3 py-2.5 text-[11px]">
              <div className="flex items-center gap-2 font-medium text-[#F5F3E9]">
                <Database className="w-3.5 h-3.5 text-[#D4AC82] shrink-0" />
                <span className="truncate">
                  {dbConnected
                    ? `PostgreSQL · ${health.database.name}`
                    : 'PostgreSQL Offline'}
                </span>
              </div>
              <p className="text-[#DCE5D5]/65 mt-0.5 flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    dbConnected ? 'bg-[#8CB89C]' : 'bg-[#C18B45]'
                  }`}
                />
                {isBackendSession ? 'Verified Backend Session' : 'Sandbox Preview Mode'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const activeItem = SUPER_ADMIN_NAV.find((i) => i.id === activeSection) || SUPER_ADMIN_NAV[0];

  return (
    <div className="min-h-screen flex bg-canvas">
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 z-20 ${
          collapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full shadow-2xl animate-fade-in">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-border px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border text-ink-secondary hover:bg-surface-subtle cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 leading-none">
                Super Admin Console
              </p>
              <h2 className="text-sm sm:text-base font-semibold text-ink truncate mt-0.5">
                {activeItem.label}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full ring-1 ring-inset ${
                dbConnected
                  ? 'bg-success-50 text-success-700 ring-success-100'
                  : 'bg-warning-50 text-warning-700 ring-warning-100'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dbConnected ? 'bg-success-600' : 'bg-warning-600'
                }`}
              />
              {dbConnected ? 'API & DB Live' : 'DB Disconnected'}
            </span>

            <button
              type="button"
              onClick={() => onSelectSection('profile')}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              <Avatar initials={user?.avatarInitials || 'VP'} color="navy" size="sm" />
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-semibold text-ink">{user?.fullName || user?.name}</p>
                <p className="text-[10.5px] text-ink-muted">
                  {user?.adminId ? `@${user.adminId}` : 'Super Admin'}
                </p>
              </div>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
