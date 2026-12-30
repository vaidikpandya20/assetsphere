import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Laptop,
  Building2,
  Sparkles,
  Workflow,
  BarChart3,
  Bell,
  Settings,
  Box,
  GitFork,
  Shield,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import Logo from '../ui/Logo';
import { NAV_ITEMS, NAV_SECTIONS } from '../../routes/navConfig';
import { ROLE_LIST, ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';

const ICONS = {
  LayoutDashboard,
  UserPlus,
  Users,
  Laptop,
  Building2,
  Sparkles,
  Workflow,
  BarChart3,
  Bell,
  Settings,
  Box,
  GitFork,
};

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  unreadNotifications = 0,
}) {
  const { can, dashboardPath, roleMeta, user, isBackendSession, switchPortal } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isSuperAdminSession = Boolean(isBackendSession && user?.isSuperAdmin);
  const userPortalHome = isSuperAdminSession
    ? '/app/dashboard'
    : !user?.organizationId
    ? '/individual/dashboard'
    : dashboardPath;
  const orgRoleViews = ROLE_LIST.filter((r) => r.id !== ROLES.SUPER_ADMIN);

  const handleReturnToSuperAdmin = async () => {
    try {
      const res = await switchPortal('super_admin');
      onCloseMobile?.();
      navigate(res?.redirectPath || '/super-admin/dashboard');
    } catch {
      navigate('/super-admin/dashboard');
    }
  };

  const renderNavContent = (isMobile = false) => {
    const isCollapsed = isMobile ? false : collapsed;

    return (
      <div className="flex flex-col h-full bg-navy-950 text-[#DCE5D5] border-r border-white/[0.08]">
        {/* Brand Header */}
        <div
          className={`flex items-center h-16 shrink-0 border-b border-white/[0.08] ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <NavLink
            to={userPortalHome}
            onClick={isMobile ? onCloseMobile : undefined}
            className="focus-ring rounded-lg"
            title="AssetSphere User Portal Overview"
          >
            <Logo theme="dark" collapsed={isCollapsed} size="md" />
          </NavLink>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-[#DCE5D5]/70 hover:text-[#F5F3E9] hover:bg-white/[0.08] transition-colors cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg text-[#DCE5D5]/70 hover:text-[#F5F3E9] hover:bg-white/[0.08] transition-colors cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation Links (filtered by RBAC permissions) */}
        <nav
          className="flex-1 overflow-y-auto sidebar-scroll py-4 px-2.5 space-y-5"
          aria-label="Main navigation"
        >
          {NAV_SECTIONS.map((section) => {
            const items = NAV_ITEMS.filter(
              (item) =>
                item.section === section && (!item.permission || can(item.permission))
            );
            if (!items.length) return null;

            return (
              <div key={section}>
                {!isCollapsed ? (
                  <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#C6D5B9]/55">
                    {section}
                  </p>
                ) : (
                  <div className="mx-3 mb-2 border-t border-white/[0.08]" />
                )}

                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = ICONS[item.icon] || LayoutDashboard;
                    const showNotifBadge =
                      item.id === 'notifications' && unreadNotifications > 0;
                    const targetPath = item.dynamicRoleDashboard ? userPortalHome : item.path;

                    return (
                      <li key={item.id}>
                        <NavLink
                          to={targetPath}
                          onClick={isMobile ? onCloseMobile : undefined}
                          title={isCollapsed ? item.label : undefined}
                          className={({ isActive }) =>
                            `group relative flex items-center gap-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 focus-ring ${
                              isCollapsed ? 'justify-center px-0 py-2.5' : 'px-2.5 py-2'
                            } ${
                              isActive
                                ? 'bg-brand-600/45 text-[#F5F3E9] shadow-[inset_0_0_0_1px_rgba(220,229,213,0.25)]'
                                : 'text-[#DCE5D5]/75 hover:text-[#F5F3E9] hover:bg-white/[0.06]'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && (
                                <span
                                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#D4AC82]"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="relative shrink-0">
                                <Icon
                                  className={`w-[18px] h-[18px] transition-colors ${
                                    isActive
                                      ? 'text-[#F5F3E9]'
                                      : 'text-[#C6D5B9]/75 group-hover:text-[#F5F3E9]'
                                  }`}
                                />
                                {isCollapsed && showNotifBadge && (
                                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#D4AC82] ring-2 ring-navy-950" />
                                )}
                              </div>

                              {!isCollapsed && (
                                <>
                                  <span className="truncate flex-1">{item.label}</span>
                                  {showNotifBadge && (
                                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-accent-500/30 text-[#F1E5D6] text-[10px] font-semibold tabular-nums">
                                      {unreadNotifications}
                                    </span>
                                  )}
                                </>
                              )}
                            </>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/[0.08] p-3 space-y-2">
          {/* Strictly visible ONLY to authenticated SUPER_ADMIN sessions */}
          {isSuperAdminSession && !isCollapsed && (
            <div className="space-y-1.5">
              <label
                htmlFor={isMobile ? 'sa-role-jump-mobile' : 'sa-role-jump-desktop'}
                className="block text-[10px] font-semibold uppercase tracking-wider text-[#DCE5D5]/55 px-1"
              >
                Inspect Role View
              </label>
              <select
                id={isMobile ? 'sa-role-jump-mobile' : 'sa-role-jump-desktop'}
                value={
                  orgRoleViews.find((r) => location.pathname.startsWith(r.dashboardPath))
                    ?.dashboardPath || '/app/dashboard'
                }
                onChange={(e) => {
                  onCloseMobile?.();
                  navigate(e.target.value);
                }}
                className="w-full h-8 px-2 rounded-lg bg-white/[0.08] border border-white/[0.12] text-[11.5px] font-medium text-[#F5F3E9] focus:outline-none focus:border-[#8CB89C] cursor-pointer"
              >
                <option value="/app/dashboard" className="text-ink bg-white">
                  User Portal Home (/app/dashboard)
                </option>
                {orgRoleViews.map((r) => (
                  <option key={r.id} value={r.dashboardPath} className="text-ink bg-white">
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isSuperAdminSession && (
            <button
              type="button"
              onClick={handleReturnToSuperAdmin}
              title="Return to Super Admin"
              aria-label="Return to Super Admin"
              className={`w-full flex items-center justify-center gap-2 rounded-lg text-xs font-semibold bg-[#8F1D2C]/85 hover:bg-[#B3263A] text-white transition-colors cursor-pointer ${
                isCollapsed ? 'h-9' : 'px-3 py-2'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              {!isCollapsed && <span>Return to Super Admin</span>}
            </button>
          )}

          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-full h-9 flex items-center justify-center rounded-lg text-[#DCE5D5]/70 hover:text-[#F5F3E9] hover:bg-white/[0.08] transition-colors cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F5F3E9]">
                <span className="w-2 h-2 rounded-full bg-[#8CB89C] shrink-0" />
                <span className="truncate">{roleMeta?.label || 'Workspace'}</span>
              </div>
              <p className="text-[11px] text-[#DCE5D5]/65 mt-1">
                All systems operational
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ease-out z-20 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[2px] transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full shadow-2xl animate-fade-in">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
