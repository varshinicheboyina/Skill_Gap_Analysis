import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  CheckCheck,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareText,
  Search,
  Settings,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { NotificationItem } from '../types';
import { Badge, BrandLogo } from './ui/Primitives';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/resume', label: 'Resume Analysis', icon: FileText },
  { to: '/app/jobs', label: 'Job Explorer', icon: Briefcase },
  { to: '/app/skill-gap', label: 'Skill Gap Analysis', icon: GitCompareArrows },
  { to: '/app/learning', label: 'Learning Hub', icon: BookOpen },
  { to: '/app/roadmap', label: 'My Roadmap', icon: Map },
  { to: '/app/analytics', label: 'Progress Analytics', icon: BarChart3 },
  { to: '/app/assistant', label: 'AI Career Assistant', icon: MessageSquareText },
  { to: '/app/profile', label: 'Profile', icon: UserCircle2 },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Overview',
  '/app/resume': 'Resume Analysis',
  '/app/jobs': 'Job Explorer',
  '/app/skill-gap': 'Skill Gap Analysis',
  '/app/learning': 'Learning Hub',
  '/app/roadmap': 'My Roadmap',
  '/app/analytics': 'Progress Analytics',
  '/app/assistant': 'AI Career Assistant',
  '/app/profile': 'Profile & Portfolio',
  '/app/settings': 'Settings',
};

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Dashboard';
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    api
      .get<NotificationItem[]>('/users/notifications')
      .then(setNotifications)
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/app/jobs?q=${encodeURIComponent(q)}`);
    setSearchQuery('');
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/users/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Leave current state untouched if request fails
    }
  };

  const handleMarkOneRead = async (id: number) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.is_read) return;
    try {
      await api.post(`/users/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // Keep unread badge accurate on failure
    }
  };

  const initials = (user?.full_name || 'SB')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#111B2E] px-3 py-5">
      <div className="flex items-center justify-between px-2.5 pb-6">
        <button
          onClick={() => navigate('/')}
          className="rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/45"
          title="Back to SkillBridge AI Home"
        >
          <BrandLogo />
        </button>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-[#94A3B8] transition-colors hover:bg-[#152238] hover:text-[#F4F7FB] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Dashboard navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/45 ${
                isActive
                  ? 'bg-[#16C7B7]/12 text-[#16C7B7] shadow-[inset_2px_0_0_#16C7B7]'
                  : 'text-[#94A3B8] hover:bg-[#152238] hover:text-[#F4F7FB]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors duration-150 ${
                    isActive ? 'text-[#16C7B7]' : 'text-[#64748B] group-hover:text-[#16C7B7]'
                  }`}
                />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-4 border-t border-slate-400/15 pt-4">
        <div className="rounded-xl border border-slate-400/10 bg-[#0B1120]/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#CBD5E1]">Weekly Goal</span>
            <span className="font-mono text-xs font-semibold text-[#16C7B7]">
              {user?.weekly_goal_hours ?? 10}h / wk
            </span>
          </div>
          {user?.is_demo && (
            <Badge variant="warn" className="mt-2 w-full justify-center">
              Demo Sample Workspace
            </Badge>
          )}
        </div>
        <button
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="mt-2 flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#94A3B8] transition-all duration-150 hover:bg-rose-500/10 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40"
        >
          <LogOut className="h-[18px] w-[18px]" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B1120] text-[#F4F7FB]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-400/12 lg:fixed lg:inset-y-0 lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-slate-400/15">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-400/12 bg-[#0B1120]/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#152238] hover:text-[#F4F7FB] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="truncate text-base font-semibold text-[#F4F7FB] sm:text-lg">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <form onSubmit={handleGlobalSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roles, companies, skills..."
                className="w-64 rounded-[10px] border border-slate-400/15 bg-[#111B2E] py-1.5 pl-9 pr-3 text-sm text-[#F4F7FB] placeholder:text-[#64748B] focus:border-[#16C7B7]/50 focus:outline-none lg:w-72"
              />
            </form>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-[10px] border border-slate-400/15 bg-[#111B2E] p-2 text-[#94A3B8] transition-all duration-150 hover:border-slate-400/30 hover:text-[#F4F7FB] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/45"
                aria-label="Notifications"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#16C7B7] px-1 font-mono text-[10px] font-bold text-[#06201E]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="sb-surface sb-dropdown absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden shadow-elevated">
                  <div className="flex items-center justify-between border-b border-slate-400/15 px-4 py-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#CBD5E1]">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#16C7B7] transition-colors hover:text-[#3AE0D1] hover:underline"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-400/10">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-[#94A3B8]">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void handleMarkOneRead(n.id)}
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#152238]/70 ${
                            n.is_read ? 'opacity-65' : 'bg-[#16C7B7]/[0.05]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#F4F7FB]">{n.title}</p>
                            {!n.is_read && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#16C7B7]" />}
                          </div>
                          <p className="mt-0.5 text-xs text-[#94A3B8]">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div ref={menuRef} className="relative">
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-[10px] border border-slate-400/15 bg-[#111B2E] p-1 pr-2.5 transition-all duration-150 hover:border-slate-400/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/45"
                title="Account menu"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8B7CFF]/20 font-mono text-xs font-semibold text-[#C4BCFF]">
                  {initials}
                </div>
                <span className="hidden max-w-[120px] truncate text-xs font-medium text-[#F4F7FB] sm:inline">
                  {user?.full_name.split(' ')[0]}
                </span>
              </button>
              {menuOpen && (
                <div className="sb-surface sb-dropdown absolute right-0 mt-2 w-56 overflow-hidden py-1 shadow-elevated">
                  <div className="border-b border-slate-400/15 px-3.5 py-2.5">
                    <p className="truncate text-xs font-semibold text-[#F4F7FB]">{user?.full_name}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/app/profile');
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-xs text-[#CBD5E1] transition-colors hover:bg-[#0B1120] hover:text-[#F4F7FB]"
                  >
                    <UserCircle2 className="h-4 w-4 text-[#94A3B8]" /> Profile &amp; Portfolio
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/app/settings');
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-xs text-[#CBD5E1] transition-colors hover:bg-[#0B1120] hover:text-[#F4F7FB]"
                  >
                    <Settings className="h-4 w-4 text-[#94A3B8]" /> Settings
                  </button>
                  <button
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-xs text-rose-300 transition-colors hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
