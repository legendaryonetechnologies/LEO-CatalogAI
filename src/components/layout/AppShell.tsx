import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Upload,
  Tags,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Share2,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  UserCheck,
  MapPin,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { PRODUCT_BRAND, ROLE_META } from '@/constants/config';
import { useCatalogStore } from '@/store/useCatalogStore';
import type { UserRole } from '@/types/models';
import { cn, formatAppDateTime } from '@/utils/formatters';

interface NavGroup {
  id: string;
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }>;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/products': 'Product Import',
  '/attributes': 'Attributes & Categories',
  '/copy-studio': 'Assisted Copy Studio',
  '/collections': 'Catalogue Collections',
  '/quality': 'Quality & Approval',
  '/exports': 'Export & Publish Demo',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    activeRole,
    setActiveRole,
    activeBranchFilter,
    setActiveBranchFilter,
    branches,
    teamMembers,
    settings,
    setTheme,
    products,
    collections,
    qualityChecks,
    copyDrafts,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCatalogStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    core: true,
    publish: true,
    system: true,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const openQualityCount = useMemo(
    () =>
      qualityChecks.filter(
        (q) => q.status === 'open' || q.status === 'in_review' || q.status === 'changes_requested'
      ).length,
    [qualityChecks]
  );
  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const activeUser = useMemo(
    () => teamMembers.find((m) => m.role === activeRole) ?? teamMembers[0],
    [teamMembers, activeRole]
  );

  const navGroups: NavGroup[] = [
    {
      id: 'core',
      label: 'Catalogue Workspace',
      items: [
        { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
        { to: '/products', label: 'Product Import', icon: <Upload className="h-4 w-4 shrink-0" /> },
        { to: '/attributes', label: 'Attributes & Categories', icon: <Tags className="h-4 w-4 shrink-0" /> },
        { to: '/copy-studio', label: 'Assisted Copy Studio', icon: <Sparkles className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      id: 'publish',
      label: 'Compose & Publish',
      items: [
        { to: '/collections', label: 'Catalogue Collections', icon: <BookOpen className="h-4 w-4 shrink-0" /> },
        {
          to: '/quality',
          label: 'Quality & Approval',
          icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
          badge: openQualityCount > 0 ? openQualityCount : undefined,
        },
        { to: '/exports', label: 'Export & Publish Demo', icon: <Share2 className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      id: 'system',
      label: 'Insights & Admin',
      items: [
        { to: '/reports', label: 'Reports & Analytics', icon: <BarChart3 className="h-4 w-4 shrink-0" /> },
        { to: '/settings', label: 'Settings', icon: <Settings className="h-4 w-4 shrink-0" /> },
      ],
    },
  ];

  // Global actionable search results across records
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ type: string; title: string; subtitle: string; to: string }> = [];

    for (const p of products) {
      if (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.refId.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      ) {
        results.push({
          type: 'SKU',
          title: p.name,
          subtitle: `${p.sku} · ${p.refId}`,
          to: `/products?q=${encodeURIComponent(p.sku)}`,
        });
      }
    }
    for (const c of collections) {
      if (c.name.toLowerCase().includes(q) || c.refId.toLowerCase().includes(q) || c.audience.toLowerCase().includes(q)) {
        results.push({
          type: 'Collection',
          title: c.name,
          subtitle: `${c.refId} · ${c.audience}`,
          to: `/collections?q=${encodeURIComponent(c.refId)}`,
        });
      }
    }
    for (const d of copyDrafts) {
      if (d.titleDraft.toLowerCase().includes(q) || d.refId.toLowerCase().includes(q)) {
        results.push({
          type: 'Copy Draft',
          title: d.titleDraft,
          subtitle: d.refId,
          to: `/copy-studio?q=${encodeURIComponent(d.refId)}`,
        });
      }
    }
    for (const qc of qualityChecks) {
      if (qc.refId.toLowerCase().includes(q) || qc.issue.toLowerCase().includes(q)) {
        results.push({
          type: 'Quality',
          title: qc.issue,
          subtitle: qc.refId,
          to: `/quality?q=${encodeURIComponent(qc.refId)}`,
        });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, products, collections, copyDrafts, qualityChecks]);

  const currentRouteTitle = ROUTE_TITLES[location.pathname] ?? 'Workspace';

  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between gap-2 border-b border-[var(--sidebar-border)] px-3.5">
        <button
          type="button"
          onClick={() => {
            navigate('/');
            setMobileOpen(false);
          }}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <BrandLogo compact={collapsed && !isMobile} />
          {(!collapsed || isMobile) && (
            <div className="min-w-0 leading-tight">
              <div className="font-display text-sm font-extrabold tracking-tight text-white truncate">
                {PRODUCT_BRAND.name}
              </div>
              <div className="text-[10px] font-medium text-[var(--sidebar-muted)] truncate">
                {PRODUCT_BRAND.company}
              </div>
            </div>
          )}
        </button>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[var(--sidebar-muted)] hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-[var(--sidebar-muted)] hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Main navigation">
        {navGroups.map((group) => {
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id} className="space-y-1">
              {(!collapsed || isMobile) && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--sidebar-muted)] hover:text-white"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={cn('h-3 w-3 transition-transform', !isOpen && '-rotate-90')}
                  />
                </button>
              )}
              {(isOpen || (collapsed && !isMobile)) && (
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                          collapsed && !isMobile && 'justify-center px-0',
                          isActive
                            ? 'bg-magenta-500 text-white shadow-sm'
                            : 'text-[var(--sidebar-muted)] hover:bg-white/10 hover:text-white'
                        )
                      }
                    >
                      {item.icon}
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge !== undefined && (
                            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer Powered By */}
      <div className="border-t border-[var(--sidebar-border)] px-3.5 py-3">
        {!collapsed || isMobile ? (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-magenta-300">
              <span className="h-1.5 w-1.5 rounded-full bg-magenta-400" />
              Simulated / local demo
            </div>
            <p className="text-[10px] text-[var(--sidebar-muted)]">
              {PRODUCT_BRAND.poweredBy}
            </p>
          </div>
        ) : (
          <div className="flex justify-center" title="Simulated / local demo — Powered by Legendary One">
            <span className="h-2 w-2 rounded-full bg-magenta-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 border-r border-[var(--sidebar-border)] transition-all duration-200 no-print sticky top-0 h-screen',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-charcoal-950/60 no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="h-full w-64 max-w-[82vw] shadow-popover">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-canvas-card/95 px-4 backdrop-blur lg:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex lg:hidden rounded-lg border border-line p-2 text-ink-secondary hover:bg-canvas-subtle"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-ink-muted">
              <span className="font-medium text-ink-secondary">{PRODUCT_BRAND.name}</span>
              <span>/</span>
              <span className="font-semibold text-ink">{currentRouteTitle}</span>
            </div>
            <span className="sm:hidden font-display text-sm font-bold text-ink truncate">
              {currentRouteTitle}
            </span>
          </div>

          {/* Search bar */}
          <div className="relative hidden md:block flex-1 max-w-md mx-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search SKUs, products, collections, copy drafts..."
              aria-label="Global workspace search"
              className="h-9 w-full rounded-lg border border-line bg-canvas-subtle/70 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-magenta-500 focus:bg-canvas-card focus:outline-none focus:ring-2 focus:ring-magenta-500/20"
            />
            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-line bg-canvas-card p-1.5 shadow-popover">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-3 text-xs text-ink-muted">No matching records found locally.</p>
                ) : (
                  searchResults.map((r, i) => (
                    <button
                      key={`${r.type}-${r.to}-${i}`}
                      type="button"
                      onMouseDown={() => {
                        navigate(r.to);
                        setSearchQuery('');
                        setSearchFocused(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-canvas-subtle"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                        <p className="truncate text-[11px] text-ink-muted">{r.subtitle}</p>
                      </div>
                      <span className="shrink-0 rounded-md bg-magenta-50 px-1.5 py-0.5 text-[10px] font-semibold text-magenta-700 dark:bg-magenta-950/60 dark:text-magenta-300">
                        {r.type}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Branch filter */}
            <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-line bg-canvas-subtle/60 px-2.5 h-9">
              <MapPin className="h-3.5 w-3.5 text-ink-muted shrink-0" />
              <select
                aria-label="Filter active branch"
                value={activeBranchFilter}
                onChange={(e) => setActiveBranchFilter(e.target.value)}
                className="bg-transparent text-xs font-medium text-ink focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-canvas-card text-ink">All Branches (TN)</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id} className="bg-canvas-card text-ink">
                    {b.city} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-canvas-card text-ink-secondary hover:bg-canvas-subtle hover:text-ink"
              aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={settings.theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-canvas-card text-ink-secondary hover:bg-canvas-subtle hover:text-ink"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-magenta-500 px-1 text-[10px] font-bold text-white">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 rounded-xl border border-line bg-canvas-card shadow-popover">
                  <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
                    <span className="text-xs font-bold text-ink">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-magenta-600 hover:underline dark:text-magenta-400"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-line">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          navigate(n.linkTo);
                          setNotifOpen(false);
                        }}
                        className={cn(
                          'flex w-full flex-col gap-0.5 px-3.5 py-3 text-left hover:bg-canvas-subtle',
                          !n.read && 'bg-magenta-50/40 dark:bg-magenta-950/20'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{n.title}</span>
                          {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-magenta-500" />}
                        </div>
                        <p className="text-[11px] text-ink-muted leading-snug">{n.message}</p>
                        <span className="text-[10px] text-ink-muted/80 mt-0.5">
                          {formatAppDateTime(n.timestamp)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Role Switcher & Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex h-9 items-center gap-2 rounded-lg border border-line bg-canvas-card pl-1.5 pr-2.5 hover:bg-canvas-subtle"
                aria-label="Demo role switcher and profile"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-charcoal-900 text-[10px] font-bold text-white dark:bg-magenta-500">
                  {activeUser.avatarInitials}
                </span>
                <div className="hidden sm:flex flex-col items-start leading-tight">
                  <span className="text-[11px] font-semibold text-ink">{activeUser.name}</span>
                  <span className="text-[10px] text-ink-muted">{ROLE_META[activeRole].label}</span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted hidden sm:block" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-11 z-40 w-72 rounded-xl border border-line bg-canvas-card p-2 shadow-popover">
                  <div className="border-b border-line px-2.5 pb-2.5 pt-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-magenta-600 dark:text-magenta-400">
                      <UserCheck className="h-3.5 w-3.5" />
                      Demo Role Switcher
                    </div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">
                      Frontend-only demo controls — not production security.
                    </p>
                  </div>
                  <div className="mt-1.5 space-y-0.5">
                    {(Object.keys(ROLE_META) as UserRole[]).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => {
                          setActiveRole(role);
                          setProfileOpen(false);
                        }}
                        className={cn(
                          'flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors',
                          activeRole === role
                            ? 'bg-magenta-50 text-magenta-800 dark:bg-magenta-950/50 dark:text-magenta-200'
                            : 'hover:bg-canvas-subtle text-ink'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{ROLE_META[role].label}</span>
                          {activeRole === role && (
                            <span className="h-1.5 w-1.5 rounded-full bg-magenta-500" />
                          )}
                        </div>
                        <span className="text-[10px] text-ink-muted line-clamp-1">
                          {ROLE_META[role].description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
