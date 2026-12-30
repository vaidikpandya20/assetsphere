import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Shield,
  Database,
  Archive,
  BarChart3,
  ShieldAlert,
  ScrollText,
  Settings,
  LogOut,
  Box,
  ExternalLink,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  Bell,
  ChevronRight,
} from 'lucide-react';
import { SaLogo } from './saUi';
import { useAuth } from '../../context/AuthContext';
import { superAdminService } from '../../services/superAdminService';
import { useClickOutside } from '../../hooks/useClickOutside';
import '../../styles/superAdminTheme.css';

const PORTAL_NAV = [
  {
    section: 'Governance',
    items: [
      { to: '/super-admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/super-admin/organizations', label: 'Organizations', icon: Building2 },
      { to: '/super-admin/users', label: 'Users', icon: Users },
      { to: '/super-admin/roles', label: 'Roles & Permissions', icon: Shield },
    ],
  },
  {
    section: 'Infrastructure',
    items: [
      { to: '/super-admin/database', label: 'Database Center', icon: Database },
      { to: '/super-admin/backups', label: 'Backups & Restore', icon: Archive },
    ],
  },
  {
    section: 'Observability',
    items: [
      { to: '/super-admin/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/super-admin/digital-twin', label: 'Digital Twin (3D)', icon: Box },
      { to: '/super-admin/security', label: 'Security Center', icon: ShieldAlert },
      { to: '/super-admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
      { to: '/super-admin/settings', label: 'Platform Settings', icon: Settings },
    ],
  },
];

export default function SuperAdminShell() {
  const { user, logout, switchPortal } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [recentEvents, setRecentEvents] = useState([]);
  const [switchingPortal, setSwitchingPortal] = useState(false);

  const profileRef = useClickOutside(() => setProfileOpen(false), profileOpen);
  const notifRef = useClickOutside(() => setNotifOpen(false), notifOpen);

  useEffect(() => {
    const prevBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = '#111214';
    return () => {
      document.body.style.backgroundColor = prevBg;
    };
  }, []);

  useEffect(() => {
    const fetchHealth = () =>
      superAdminService
        .getHealth()
        .then(setHealth)
        .catch(() => setHealth({ status: 'offline', database: { connected: false } }));
    fetchHealth();
    superAdminService
      .getAuditLogs({ limit: 6 })
      .then((res) => setRecentEvents(res.logs || []))
      .catch(() => {});
    const timer = window.setInterval(fetchHealth, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const currentItem = PORTAL_NAV.flatMap((g) => g.items).find((i) =>
    location.pathname.startsWith(i.to)
  );
  const dbLive = Boolean(health?.database?.connected);

  const handleLogout = async () => {
    await logout();
    navigate('/super-admin/login', { replace: true });
  };

  const handleOpenUserPortal = async () => {
    setSwitchingPortal(true);
    try {
      const res = await switchPortal('user');
      setMobileOpen(false);
      navigate(res?.redirectPath || '/app/dashboard');
    } catch {
      navigate('/app/dashboard');
    } finally {
      setSwitchingPortal(false);
    }
  };

  const renderNav = (isMobile = false) => {
    const isCollapsed = isMobile ? false : collapsed;
    return (
      <div className="flex flex-col h-full bg-[#171719] border-r border-[#343438] text-[#A5A5AA]">
        {/* Brand */}
        <div
          className={`flex items-center h-16 shrink-0 border-b border-[#2B2B2F] ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <NavLink to="/super-admin/dashboard" className="focus:outline-none">
            <SaLogo collapsed={isCollapsed} subtitle="Platform Control Center" />
          </NavLink>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-[#A5A5AA] hover:text-[#F5F5F5] hover:bg-[#27272B] cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="p-1.5 rounded-lg text-[#76767D] hover:text-[#F5F5F5] hover:bg-[#27272B] cursor-pointer"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto sa-scroll py-4 px-2.5 space-y-5">
          {PORTAL_NAV.map((group) => (
            <div key={group.section}>
              {!isCollapsed && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#76767D]">
                  {group.section}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={() => isMobile && setMobileOpen(false)}
                        title={isCollapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `group relative flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 ${
                            isCollapsed ? 'justify-center py-2.5' : 'px-2.5 py-2'
                          } ${
                            isActive
                              ? 'bg-[#8F1D2C]/18 text-[#F5F5F5] ring-1 ring-inset ring-[#B3263A]/35'
                              : 'text-[#A5A5AA] hover:text-[#F5F5F5] hover:bg-[#27272B]'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <span
                                className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#B3263A]"
                                aria-hidden="true"
                              />
                            )}
                            <Icon
                              className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                                isActive
                                  ? 'text-[#E06C7A]'
                                  : 'text-[#76767D] group-hover:text-[#D4D4D8]'
                              }`}
                            />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer: Profile & Logout */}
        <div className="shrink-0 border-t border-[#2B2B2F] p-3 space-y-2">
          {!isCollapsed && (
            <div className="rounded-xl bg-[#202124] border border-[#343438] px-3 py-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#8F1D2C]/25 border border-[#B3263A]/40 text-[#F4B4BD] text-xs font-bold flex items-center justify-center shrink-0">
                {user?.avatarInitials || 'VP'}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-xs font-semibold text-[#F5F5F5] truncate">
                  {user?.fullName || user?.name}
                </p>
                <p className="text-[10.5px] font-mono text-[#A5A5AA] truncate">
                  @{user?.adminId || 'superadmin'}
                </p>
              </div>
            </div>
          )}

          {/* Seamless Password-Free Switch to Organization / User Portal */}
          {isCollapsed ? (
            <button
              type="button"
              onClick={handleOpenUserPortal}
              disabled={switchingPortal}
              title="Open User Portal"
              aria-label="Open User Portal"
              className="w-full h-9 flex items-center justify-center rounded-lg bg-[#8F1D2C]/18 border border-[#B3263A]/35 text-[#F4B4BD] hover:bg-[#8F1D2C]/30 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenUserPortal}
              disabled={switchingPortal}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#8F1D2C]/18 border border-[#B3263A]/40 text-xs font-semibold text-[#F5F5F5] hover:bg-[#8F1D2C]/32 transition-colors cursor-pointer disabled:opacity-60"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#F4B4BD]" />
              {switchingPortal ? 'Opening User Portal...' : 'Open User Portal'}
            </button>
          )}

          {isCollapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="w-full h-9 flex items-center justify-center rounded-lg text-[#A5A5AA] hover:text-[#F5F5F5] hover:bg-[#27272B] cursor-pointer"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#F29BA1] hover:bg-[#D94B55]/15 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out of Control Center
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="sa-theme min-h-screen flex bg-[#111214] text-[#F5F5F5]">
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 z-20 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        {renderNav(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full shadow-2xl animate-fade-in">
            {renderNav(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Dark Header */}
        <header className="sticky top-0 z-30 h-16 bg-[#171719]/95 backdrop-blur-md border-b border-[#343438] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#343438] bg-[#202124] text-[#A5A5AA] hover:text-[#F5F5F5] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#76767D] leading-none">
                <span className="hidden sm:inline">Control Center</span>
                <ChevronRight className="w-3 h-3 hidden sm:inline" />
                <span className="text-[#D4D4D8] font-medium truncate">
                  {currentItem?.label || 'Overview'}
                </span>
              </div>
              <h2 className="text-sm sm:text-[15px] font-semibold text-[#F5F5F5] truncate mt-1">
                {currentItem?.label || 'Platform Overview'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* MongoDB Live Status Pill */}
            <span
              className={`hidden md:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border ${
                dbLive
                  ? 'bg-[#36966B]/12 text-[#7FD3AD] border-[#36966B]/35'
                  : 'bg-[#D69B42]/12 text-[#EFC378] border-[#D69B42]/35'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dbLive ? 'bg-[#36966B]' : 'bg-[#D69B42]'
                }`}
              />
              {dbLive
                ? `MongoDB · ${health.database.name} (${health.database.latencyMs}ms)`
                : 'MongoDB Offline'}
            </span>

            {/* Notifications (Real Recent Audit Events) */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#343438] bg-[#202124] text-[#A5A5AA] hover:text-[#F5F5F5] hover:bg-[#27272B] cursor-pointer transition-colors"
                aria-label="Recent platform notifications"
              >
                <Bell className="w-4 h-4" />
                {recentEvents.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#D94B55]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-[#202124] border border-[#343438] shadow-2xl overflow-hidden z-40 animate-fade-in">
                  <div className="px-4 py-3 bg-[#171719] border-b border-[#343438] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5F5F5]">
                      Platform Activity
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/super-admin/audit-logs');
                      }}
                      className="text-[11px] text-[#E06C7A] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  <ul className="divide-y divide-[#2B2B2F] max-h-72 overflow-y-auto sa-scroll text-xs">
                    {recentEvents.length === 0 ? (
                      <li className="py-8 text-center text-[#76767D]">No recent events</li>
                    ) : (
                      recentEvents.map((ev) => (
                        <li key={ev.id} className="px-4 py-2.5 hover:bg-[#27272B]/70">
                          <p className="font-mono text-[10.5px] font-semibold text-[#F4B4BD]">
                            {ev.action}
                          </p>
                          <p className="text-[#D4D4D8] mt-0.5 line-clamp-2 leading-snug">
                            {ev.description}
                          </p>
                          <p className="text-[10px] text-[#76767D] mt-1 tabular-nums">
                            {new Date(ev.createdAt).toLocaleString()}
                          </p>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-lg border border-[#343438] bg-[#202124] hover:bg-[#27272B] cursor-pointer transition-colors"
              >
                <span className="w-6 h-6 rounded-md bg-[#8F1D2C] text-[#F5F5F5] text-[10px] font-bold flex items-center justify-center shrink-0">
                  {user?.avatarInitials || 'VP'}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-[#F5F5F5]">
                  {user?.fullName || user?.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#76767D]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#202124] border border-[#343438] shadow-2xl p-1.5 z-40 animate-fade-in text-xs">
                  <div className="px-3 py-2 border-b border-[#2B2B2F] mb-1">
                    <p className="font-semibold text-[#F5F5F5]">{user?.fullName}</p>
                    <p className="text-[#A5A5AA] truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/super-admin/security');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-[#D4D4D8] hover:bg-[#27272B] cursor-pointer"
                  >
                    Security &amp; Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/super-admin/settings');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-[#D4D4D8] hover:bg-[#27272B] cursor-pointer"
                  >
                    Platform Settings
                  </button>
                  <div className="my-1 border-t border-[#2B2B2F]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#F29BA1] hover:bg-[#D94B55]/15 font-medium cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
