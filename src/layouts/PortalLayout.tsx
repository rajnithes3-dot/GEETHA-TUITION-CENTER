import {Bell, Lock, LogOut, Menu, X} from 'lucide-react';
import React, {useState} from 'react';
import {GtcLogo} from '../components/GtcLogo';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useApp} from '../contexts/AppContext';
import {apiFetch} from '../services/api';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  moduleKey?: string;
  badgeCount?: number;
}

interface PortalLayoutProps {
  portalTitle: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  topExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  portalTitle,
  navItems,
  activeTab,
  onSelectTab,
  topExtra,
  children,
}) => {
  const {user, bootstrap, notifications, refreshNotifications, logout, isModuleEnabled} = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Filter out disabled modules for non-admin users (Admin retains full management visibility)
  const visibleNavItems = navItems.filter((item) => {
    if (!item.moduleKey) return true;
    if (user?.role === 'admin') return true;
    return isModuleEnabled(item.moduleKey);
  });

  const currentNav = navItems.find((i) => i.id === activeTab);
  const isCurrentBlocked =
    user?.role !== 'admin' && currentNav?.moduleKey && !isModuleEnabled(currentNav.moduleKey);

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read', {method: 'POST'});
      await refreshNotifications();
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#171717]">
      {/* Desktop Sidebar — Charcoal Black #171717 */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#171717] text-white border-r border-white/10 no-print">
        <div className="h-16 px-4 flex items-center gap-3 border-b border-white/10">
          <GtcLogo size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{bootstrap?.institution.shortName || 'GTC'}</p>
            <p className="text-[11px] text-[#39C95A] truncate font-medium">{portalTitle}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#39C95A] text-[#171717]'
                    : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badgeCount && item.badgeCount > 0 ? (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#171717]' : 'text-[#39C95A]'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2.5">
          <PWAInstallButton variant="dark" className="w-full justify-center" />
          <div className="px-2 py-1">
            <p className="text-xs font-semibold text-white truncate">{user?.fullName}</p>
            <p className="text-[11px] text-neutral-400 font-mono truncate">@{user?.username}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/15 py-2 text-xs font-semibold text-neutral-200 hover:bg-[#A31C1B] hover:border-[#A31C1B] hover:text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] bg-[#171717] text-white flex flex-col h-full shadow-2xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <GtcLogo size="sm" />
                <div>
                  <p className="text-sm font-bold text-white">{bootstrap?.institution.shortName || 'GTC'}</p>
                  <p className="text-[11px] text-[#39C95A]">{portalTitle}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1.5 text-neutral-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${
                    activeTab === item.id ? 'bg-[#39C95A] text-[#171717]' : 'text-neutral-300 hover:bg-white/10'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-3 border-t border-white/10 space-y-2">
              <PWAInstallButton variant="dark" className="w-full justify-center" />
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#A31C1B] py-2.5 text-xs font-semibold text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-neutral-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#171717] hover:bg-neutral-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span className="truncate">{portalTitle}</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-[#171717] truncate">{currentNav?.label || 'Overview'}</span>
              </div>
              <p className="text-[11px] text-neutral-400 font-mono hidden sm:block">
                {bootstrap?.institution.name} · AY {bootstrap?.institution.academicYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {topExtra}

            {/* Global Notification & Announcements Drawer Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg border border-neutral-200 text-[#171717] hover:bg-neutral-50 transition"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#A31C1B] text-[10px] font-mono font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white border border-neutral-200 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-[#171717] text-white flex items-center justify-between">
                    <span className="text-xs font-bold">Notifications & Alerts</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-semibold text-[#39C95A] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-neutral-200">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-neutral-500">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.link_module) onSelectTab(n.link_module);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left p-3.5 hover:bg-neutral-50 transition ${
                            n.is_read === 0 ? 'bg-[#39C95A]/5' : ''
                          }`}
                        >
                          <p className="text-xs font-bold text-[#171717]">{n.title}</p>
                          <p className="mt-0.5 text-xs text-neutral-600 leading-snug">{n.message}</p>
                          <p className="mt-1 text-[10px] font-mono text-neutral-400">
                            {new Date(n.created_at).toLocaleString()}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {isCurrentBlocked ? (
            <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center max-w-lg mx-auto mt-10">
              <div className="h-12 w-12 rounded-xl bg-[#A31C1B]/10 text-[#A31C1B] flex items-center justify-center mx-auto">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#171717]">Module Disabled by Administrator</h2>
              <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                This module is currently turned OFF in the GTC Master Control Panel. All records remain safely preserved and will become accessible again when re-enabled.
              </p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
};
