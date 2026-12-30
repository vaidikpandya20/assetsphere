import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import HelpModal from './HelpModal';
import QuickSearchModal from '../dashboard/QuickSearchModal';
import DbStatusBanner from '../ui/DbStatusBanner';
import { getNotifications as getDemoNotifications } from '../../services/dashboardService';
import { opsService } from '../../services/opsService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDbHealth } from '../../hooks/useDbHealth';

export default function AppShell() {
  const { isBackendSession, isDemoSession } = useAuth();
  const { notify } = useToast();
  const { health: dbHealth, retry: retryDbHealth } = useDbHealth(20000);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifications, setNotifications] = useState(() =>
    isDemoSession ? getDemoNotifications() : []
  );

  const fetchNotifications = useCallback(async () => {
    if (!isBackendSession) return;
    try {
      const res = await opsService.listNotifications();
      setNotifications(
        (res.notifications || []).map((n) => ({
          id: n.id,
          title: n.title,
          description: n.message,
          type: n.type || 'info',
          read: Boolean(n.read),
          linkPath: n.linkPath || null,
          time: n.createdAt
            ? new Date(n.createdAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '',
        }))
      );
    } catch {
      // Keep previous notifications on transient network/DB issues
    }
  }, [isBackendSession]);

  useEffect(() => {
    if (isBackendSession) {
      fetchNotifications();
      const timer = setInterval(fetchNotifications, 20000);
      return () => clearInterval(timer);
    }
    setNotifications(getDemoNotifications());
    return undefined;
  }, [isBackendSession, fetchNotifications]);

  // Global keyboard shortcut: Ctrl/Cmd + K for quick search
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setHelpOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    if (isBackendSession) {
      try {
        await opsService.markAllNotificationsRead();
        setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
        notify({ title: 'All notifications marked as read', variant: 'success' });
      } catch (err) {
        notify({ title: 'Unable to update notifications', description: err.message, variant: 'error' });
      }
      return;
    }
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    notify({ title: 'All notifications marked as read', variant: 'success' });
  };

  const handleToggleRead = async (id) => {
    if (isBackendSession) {
      try {
        await opsService.markNotificationRead(id);
        setNotifications((prev) =>
          prev.map((item) => (item.id === id ? { ...item, read: true } : item))
        );
      } catch {
        // Ignore silent failure
      }
      return;
    }
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: !item.read } : item))
    );
  };

  return (
    <div className="min-h-screen flex bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        unreadNotifications={unreadCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <DbStatusBanner health={dbHealth} onRetry={retryDbHealth} />
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          notifications={notifications}
          onMarkAllRead={handleMarkAllRead}
          onToggleRead={handleToggleRead}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          <Outlet context={{ dbHealth, retryDbHealth, refreshNotifications: fetchNotifications }} />
        </main>
      </div>

      <QuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
