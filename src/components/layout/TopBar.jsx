import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  HelpCircle,
  ChevronDown,
  Building2,
  Check,
  User,
  Settings,
  LogOut,
  ShieldCheck,
  Shield,
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import NotificationPanel from './NotificationPanel';
import { useAuth } from '../../context/AuthContext';
import { useOrganization } from '../../context/OrganizationContext';
import { useToast } from '../../context/ToastContext';
import { useClickOutside } from '../../hooks/useClickOutside';
import { ROLE_LIST, getDashboardPathForRole } from '../../config/roles';

export default function TopBar({
  onOpenMobileMenu,
  onOpenSearch,
  onOpenHelp,
  notifications,
  onMarkAllRead,
  onToggleRead,
}) {
  const { user, role, roleMeta, logout, isDemoSession, isBackendSession, loginDemo, switchPortal } = useAuth();
  const isSuperAdminSession = Boolean(isBackendSession && user?.isSuperAdmin);
  const { organizations, activeOrganization, setActiveOrgId } = useOrganization();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [orgOpen, setOrgOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const orgRef = useClickOutside(() => setOrgOpen(false), orgOpen);
  const notifRef = useClickOutside(() => setNotifOpen(false), notifOpen);
  const profileRef = useClickOutside(() => setProfileOpen(false), profileOpen);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOrgOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSignOut = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-border px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile toggle + Global Search */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border text-ink-secondary hover:bg-slate-50 hover:text-ink transition-colors shrink-0 cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2 h-9 px-2.5 sm:px-3 rounded-lg bg-surface-subtle hover:bg-slate-100 border border-border text-sm text-ink-muted transition-colors flex-1 min-w-0 max-w-[360px] focus-ring cursor-pointer overflow-hidden"
          aria-label="Open global search"
        >
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="truncate flex-1 text-left text-[13px] min-w-0">
            <span className="sm:hidden">Search...</span>
            <span className="hidden sm:inline">Search employees, assets, tickets...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-border text-[10px] font-mono text-slate-500 shrink-0">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Org Selector + Actions + Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Organization Display (Tenant-locked for real backend users; switchable in sandbox) */}
        {isBackendSession ? (
          <div className="hidden md:flex items-center gap-2 h-9 pl-2 pr-3 rounded-lg border border-border bg-white">
            <div className="w-6 h-6 rounded-md bg-navy-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
              {(user?.organizationName || 'AS').slice(0, 2).toUpperCase()}
            </div>
            <span className="text-[12.5px] font-semibold text-ink truncate max-w-[200px]">
              {isSuperAdminSession
                ? 'Platform View · Super Admin'
                : user?.organizationName || 'Individual Account'}
            </span>
          </div>
        ) : (
        <div ref={orgRef} className="relative hidden md:block">
          <button
            type="button"
            onClick={() => {
              setOrgOpen((v) => !v);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            className="flex items-center gap-2 h-9 pl-2 pr-2.5 rounded-lg border border-border bg-white hover:bg-slate-50 transition-colors focus-ring cursor-pointer"
            aria-expanded={orgOpen}
            aria-haspopup="listbox"
          >
            <div className="w-6 h-6 rounded-md bg-navy-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
              {activeOrganization.code}
            </div>
            <div className="text-left leading-none max-w-[216px]">
              <span className="block text-[12.5px] font-semibold text-ink truncate">
                {activeOrganization.name}
              </span>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                orgOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {orgOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] p-1.5 z-40 animate-fade-in">
              <div className="px-2.5 py-1.5 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Switch Organization (Tenant)
                </span>
                <Building2 className="w-3.5 h-3.5 text-slate-300" />
              </div>
              <div className="space-y-0.5 mt-0.5" role="listbox">
                {organizations.map((org) => {
                  const isActive = org.id === activeOrganization.id;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveOrgId(org.id);
                        setOrgOpen(false);
                        notify({
                          title: `Switched to ${org.name}`,
                          description: `Active workspace updated · ${org.plan} (${org.region}).`,
                          variant: 'info',
                        });
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-brand-50/80 text-brand-900' : 'hover:bg-slate-50 text-ink'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-brand-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {org.code}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold truncate">{org.name}</p>
                        <p className="text-[11px] text-ink-muted truncate">
                          {org.plan} · {org.employees} employees
                        </p>
                      </div>
                      {isActive && <Check className="w-4 h-4 text-brand-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        )}

        {/* Divider */}
        <span className="hidden md:block w-px h-5 bg-border mx-1" aria-hidden="true" />

        {/* Help Button */}
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-ink-secondary hover:text-ink hover:bg-slate-100 transition-colors focus-ring cursor-pointer"
          title="Help & shortcuts"
          aria-label="Help and shortcuts"
        >
          <HelpCircle className="w-[18px] h-[18px]" />
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setOrgOpen(false);
              setProfileOpen(false);
            }}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg text-ink-secondary hover:text-ink hover:bg-slate-100 transition-colors focus-ring cursor-pointer"
            title="Notifications"
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent-500 ring-2 ring-white" />
            )}
          </button>

          {notifOpen && (
            <NotificationPanel
              notifications={notifications}
              onMarkAllRead={onMarkAllRead}
              onToggleRead={onToggleRead}
              onClose={() => setNotifOpen(false)}
            />
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={profileRef} className="relative ml-0.5">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setOrgOpen(false);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 transition-colors focus-ring cursor-pointer"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
          >
            <Avatar initials={user?.avatarInitials || 'AM'} color="navy" size="sm" />
            <div className="hidden xl:block text-left leading-tight">
              <p className="text-[12.5px] font-semibold text-ink">{user?.name}</p>
              <p className="text-[11px] text-ink-muted">{user?.title}</p>
            </div>
            <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div
              className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-border shadow-[var(--shadow-popover)] p-1.5 z-40 animate-fade-in"
              role="menu"
            >
              <div className="px-3 py-2.5 border-b border-border/80 mb-1">
                <p className="text-sm font-semibold text-ink">{user?.name}</p>
                <p className="text-xs text-ink-muted truncate">{user?.email}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200">
                    {roleMeta?.label || 'Member'}
                  </span>
                  {isDemoSession && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-surface-subtle text-ink-muted ring-1 ring-inset ring-border">
                      <ShieldCheck className="w-3 h-3 text-success-600" /> Sandbox
                    </span>
                  )}
                </div>
              </div>

              {isDemoSession && (
                <div className="px-2.5 py-2 border-b border-border/80 mb-1">
                  <label
                    htmlFor="topbar-role-switch"
                    className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1"
                  >
                    Preview Role (Sandbox)
                  </label>
                  <select
                    id="topbar-role-switch"
                    value={role || ''}
                    onChange={async (e) => {
                      const nextRole = e.target.value;
                      setProfileOpen(false);
                      navigate(getDashboardPathForRole(nextRole), { replace: true });
                      await loginDemo({
                        email: user?.email,
                        name: user?.name,
                        role: nextRole,
                        organizationId: activeOrganization.id,
                        mode: 'role-switch',
                      });
                      notify({
                        title: `Switched view to ${ROLE_LIST.find((r) => r.id === nextRole)?.label}`,
                        description: 'Navigation and dashboard permissions updated.',
                        variant: 'info',
                      });
                    }}
                    className="w-full h-8 px-2 rounded-lg bg-surface-subtle border border-border text-[11.5px] font-medium text-ink focus:outline-none focus:border-brand-600"
                  >
                    {ROLE_LIST.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isSuperAdminSession && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setProfileOpen(false);
                    try {
                      const res = await switchPortal('super_admin');
                      navigate(res?.redirectPath || '/super-admin/dashboard');
                    } catch {
                      navigate('/super-admin/dashboard');
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold text-[#8F1D2C] hover:bg-[#8F1D2C]/10 transition-colors cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  Return to Super Admin
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/app/settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-ink-secondary hover:text-ink hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <User className="w-4 h-4 text-slate-400" />
                Account Profile
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/app/settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-ink-secondary hover:text-ink hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-400" />
                Workspace Settings
              </button>

              <div className="my-1 border-t border-border/80" />

              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-danger-600 hover:bg-danger-50 transition-colors cursor-pointer font-medium"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
