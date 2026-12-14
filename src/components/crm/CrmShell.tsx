'use client';

import { useState, useEffect, useRef, useMemo, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { classifyDueDate } from '@/lib/due-date';
import {
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled,
  unlockNotificationAudio,
} from '@/lib/sound';
import type { Profile, CrmNotification, CustomEntity, RecordFavorite } from '@/types/crm';
import {
  LayoutDashboard,
  UserPlus,
  Building2,
  Users,
  Briefcase,
  CheckSquare,
  Phone,
  Calendar,
  CalendarDays,
  History,
  Loader2,
  Settings,
  Search,
  Plus,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  LifeBuoy,
  FileText,
  FolderOpen,
  Megaphone,
  FileSpreadsheet,
  Receipt,
  BookOpen,
  UsersRound,
  ExternalLink,
  Mail,
  Zap,
  Bell,
  Blocks,
  AlarmClock,
  CheckCheck,
  Volume2,
  VolumeX,
  Check,
  Lock,
  Star,
  Package,
  ListChecks,
  BarChart3,
} from 'lucide-react';
import { isPathAllowed } from '@/lib/auth/team-access';
import { useBranding } from '@/components/crm/BrandingThemeProvider';

interface CrmShellProps {
  profile: Profile | null;
  allowedModules?: string[] | null;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  dividerBefore?: boolean;
}

interface ReminderItem {
  id: string;
  title: string;
  module: 'Task' | 'Call' | 'Meeting' | 'Invoice';
  dueAt: string;
  href: string;
}

type ActivePopover = 'create' | 'reminders' | 'notifications' | 'recent' | 'favorites' | 'search' | null;

interface SearchResultItem {
  id: string;
  entity: 'Lead' | 'Account' | 'Contact' | 'Opportunity' | 'Custom';
  title: string;
  subtitle?: string;
  badge?: string;
  href: string;
}

interface RecentVisitItem {
  href: string;
  label: string;
  module: string;
  visitedAt: string;
}

const SIDEBAR_STORAGE_KEY = 'grawick_crm_sidebar_collapsed';
const RECENT_STORAGE_KEY = 'grawick_crm_last_viewed';
const PREFS_EVENT = 'grawick-crm-prefs-change';

function getRecentVisitsSnapshot(): string {
  try {
    return window.localStorage.getItem(RECENT_STORAGE_KEY) || '[]';
  } catch {
    return '[]';
  }
}

function recordRecentVisit(pathname: string): void {
  if (!pathname || pathname === '/') return;
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return;
  const modRaw = segments[0];
  const moduleLabel = modRaw
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ');
  const label =
    segments.length > 1
      ? `${moduleLabel} · ${segments[1].slice(0, 8)}`
      : moduleLabel;

  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    const list: RecentVisitItem[] = raw ? (JSON.parse(raw) as RecentVisitItem[]) : [];
    const next: RecentVisitItem[] = [
      { href: pathname, label, module: moduleLabel, visitedAt: new Date().toISOString() },
      ...list.filter((item) => item.href !== pathname),
    ].slice(0, 12);
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(PREFS_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

function subscribePrefs(callback: () => void) {
  window.addEventListener(PREFS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(PREFS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getSoundEnabledSnapshot(): boolean {
  return isNotificationSoundEnabled();
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Home', icon: LayoutDashboard, iconColor: 'text-[#5b9bd5]' },
  { href: '/leads', label: 'Leads', icon: UserPlus, iconColor: 'text-[#d98cb3]' },
  { href: '/accounts', label: 'Accounts / Companies', icon: Building2, iconColor: 'text-[#e5a93b]' },
  { href: '/contacts', label: 'Contacts', icon: Users, iconColor: 'text-[#5b9bd5]' },
  { href: '/opportunities', label: 'Opportunities', icon: Briefcase, iconColor: 'text-[#6fcf97]' },
  { href: '/quotes', label: 'Quotes', icon: FileSpreadsheet, dividerBefore: true },
  { href: '/invoices', label: 'Invoices', icon: Receipt },
  { href: '/products', label: 'Products', icon: Package },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/cases', label: 'Cases', icon: LifeBuoy },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays, iconColor: 'text-[#5b9bd5]', dividerBefore: true },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/calls', label: 'Calls', icon: Phone },
  { href: '/meetings', label: 'Meetings', icon: Calendar },
  { href: '/emails', label: 'Emails', icon: Mail },
  { href: '/documents', label: 'Documents', icon: FolderOpen, dividerBefore: true },
  { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { href: '/target-lists', label: 'Target Lists', icon: ListChecks },
  { href: '/email-templates', label: 'Email Templates', icon: FileText },
  { href: '/knowledge-base', label: 'Knowledge Base', icon: BookOpen },
  { href: '/workflows', label: 'Workflows', icon: Zap, dividerBefore: true },
  { href: '/teams', label: 'Teams', icon: UsersRound },
  { href: '/entity-manager', label: 'Entity Manager', icon: Blocks },
  { href: '/portal', label: 'Customer Portal', icon: ExternalLink },
  { href: '/settings', label: 'Administration', icon: Settings },
];

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

export default function CrmShell({
  profile,
  allowedModules = null,
  children,
}: CrmShellProps) {
  const { branding } = useBranding();
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const collapsed = useSyncExternalStore(subscribePrefs, getSidebarCollapsedSnapshot, () => false);
  const soundEnabled = useSyncExternalStore(subscribePrefs, getSoundEnabledSnapshot, () => true);
  const recentVisitsRaw = useSyncExternalStore(subscribePrefs, getRecentVisitsSnapshot, () => '[]');
  const recentVisits = useMemo<RecentVisitItem[]>(() => {
    try {
      return JSON.parse(recentVisitsRaw) as RecentVisitItem[];
    } catch {
      return [];
    }
  }, [recentVisitsRaw]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);
  const [notifications, setNotifications] = useState<CrmNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(true);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [liveToast, setLiveToast] = useState<CrmNotification | null>(null);
  const [navigatingFromPath, setNavigatingFromPath] = useState<string | null>(null);
  const [customEntities, setCustomEntities] = useState<CustomEntity[]>([]);
  const [favorites, setFavorites] = useState<RecordFavorite[]>([]);

  useEffect(() => {
    let active = true;
    const loadFavs = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) return;
        const { data, error } = await supabase
          .from('record_favorites')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20);
        if (!active || error) return;
        setFavorites((data as RecordFavorite[]) || []);
      } catch {
        // Non-fatal if migration 017 has not been applied yet
      }
    };
    void loadFavs();
    const onFavChange = () => {
      void loadFavs();
    };
    window.addEventListener('grawick-crm-favorites-change', onFavChange);
    return () => {
      active = false;
      window.removeEventListener('grawick-crm-favorites-change', onFavChange);
    };
  }, []);

  const isNavigating = navigatingFromPath !== null && navigatingFromPath === pathname;

  // Track recently visited CRM views/records in localStorage (external store)
  useEffect(() => {
    recordRecentVisit(pathname);
  }, [pathname]);

  // Unlock Web Audio on first user gesture so realtime chime plays cleanly
  useEffect(() => {
    const unlockOnce = () => unlockNotificationAudio();
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Global keyboard shortcuts: Escape closes popovers/drawer, Ctrl/Cmd+K focuses search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setActivePopover(null);
        setMobileOpen(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshReminders = useCallback(async () => {
    const supabase = createClient();
    const horizonIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const [tRes, mRes, cRes, iRes] = await Promise.all([
      supabase
        .from('tasks')
        .select('id, name, date_end, status')
        .neq('status', 'Completed')
        .not('date_end', 'is', null)
        .lte('date_end', horizonIso)
        .limit(10),
      supabase
        .from('meetings')
        .select('id, name, date_start, status')
        .eq('status', 'Planned')
        .lte('date_start', horizonIso)
        .limit(10),
      supabase
        .from('calls')
        .select('id, name, date_start, status')
        .eq('status', 'Planned')
        .lte('date_start', horizonIso)
        .limit(10),
      supabase
        .from('invoices')
        .select('id, name, due_date, status')
        .not('status', 'in', '("Paid","Canceled")')
        .not('due_date', 'is', null)
        .lte('due_date', horizonIso)
        .limit(10),
    ]);

    const items: ReminderItem[] = [
      ...((tRes.data as Array<{ id: string; name: string; date_end: string }>) || []).map(
        (t) => ({
          id: `task-${t.id}`,
          title: t.name,
          module: 'Task' as const,
          dueAt: t.date_end,
          href: '/tasks',
        })
      ),
      ...((mRes.data as Array<{ id: string; name: string; date_start: string }>) || []).map(
        (m) => ({
          id: `meeting-${m.id}`,
          title: m.name,
          module: 'Meeting' as const,
          dueAt: m.date_start,
          href: '/meetings',
        })
      ),
      ...((cRes.data as Array<{ id: string; name: string; date_start: string }>) || []).map(
        (c) => ({
          id: `call-${c.id}`,
          title: c.name,
          module: 'Call' as const,
          dueAt: c.date_start,
          href: '/calls',
        })
      ),
      ...((iRes.data as Array<{ id: string; name: string; due_date: string }>) || []).map(
        (i) => ({
          id: `inv-${i.id}`,
          title: i.name,
          module: 'Invoice' as const,
          dueAt: i.due_date,
          href: '/invoices',
        })
      ),
    ];
    items.sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
    setReminders(items.slice(0, 12));
  }, []);

  useRealtimeRefresh({
    tables: ['tasks', 'meetings', 'calls', 'invoices'],
    onRefresh: refreshReminders,
    debounceMs: 500,
    channelKey: 'shell-reminders',
  });

  const refreshCustomEntities = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('custom_entities')
      .select('id, name, label, plural_label, created_at')
      .order('created_at', { ascending: true });
    setCustomEntities((data as CustomEntity[]) || []);
  }, []);

  useRealtimeRefresh({
    tables: ['custom_entities'],
    onRefresh: refreshCustomEntities,
    debounceMs: 400,
    channelKey: 'shell-custom-entities',
  });

  // Load notifications, reminders, and subscribe to Supabase realtime
  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const horizonIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    Promise.all([
      supabase
        .from('notifications')
        .select('id, user_id, title, message, link, is_read, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('tasks')
        .select('id, name, date_end, status')
        .neq('status', 'Completed')
        .not('date_end', 'is', null)
        .lte('date_end', horizonIso)
        .limit(10),
      supabase
        .from('meetings')
        .select('id, name, date_start, status')
        .eq('status', 'Planned')
        .lte('date_start', horizonIso)
        .limit(10),
      supabase
        .from('calls')
        .select('id, name, date_start, status')
        .eq('status', 'Planned')
        .lte('date_start', horizonIso)
        .limit(10),
      supabase
        .from('invoices')
        .select('id, name, due_date, status')
        .not('status', 'in', '("Paid","Canceled")')
        .not('due_date', 'is', null)
        .lte('due_date', horizonIso)
        .limit(10),
      supabase
        .from('custom_entities')
        .select('id, name, label, plural_label, created_at')
        .order('created_at', { ascending: true }),
    ]).then(([nRes, tRes, mRes, cRes, iRes, ceRes]) => {
      if (!active) return;

      if (ceRes.data) {
        setCustomEntities(ceRes.data as CustomEntity[]);
      }

      if (nRes.data) {
        setNotifications(nRes.data as CrmNotification[]);
      }
      setNotifLoading(false);

      const items: ReminderItem[] = [
        ...((tRes.data as Array<{ id: string; name: string; date_end: string }>) || []).map(
          (t) => ({
            id: `task-${t.id}`,
            title: t.name,
            module: 'Task' as const,
            dueAt: t.date_end,
            href: '/tasks',
          })
        ),
        ...((mRes.data as Array<{ id: string; name: string; date_start: string }>) || []).map(
          (m) => ({
            id: `meeting-${m.id}`,
            title: m.name,
            module: 'Meeting' as const,
            dueAt: m.date_start,
            href: '/meetings',
          })
        ),
        ...((cRes.data as Array<{ id: string; name: string; date_start: string }>) || []).map(
          (c) => ({
            id: `call-${c.id}`,
            title: c.name,
            module: 'Call' as const,
            dueAt: c.date_start,
            href: '/calls',
          })
        ),
        ...((iRes.data as Array<{ id: string; name: string; due_date: string }>) || []).map(
          (i) => ({
            id: `inv-${i.id}`,
            title: i.name,
            module: 'Invoice' as const,
            dueAt: i.due_date,
            href: '/invoices',
          })
        ),
      ];
      items.sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
      setReminders(items.slice(0, 12));
    });

    const channel = supabase
      .channel('crm-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          const incoming = payload.new as CrmNotification;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 20);
          });
          playNotificationSound();
          setLiveToast(incoming);
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => {
            setLiveToast(null);
          }, 5500);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications' },
        (payload) => {
          const updated = payload.new as CrmNotification;
          setNotifications((prev) =>
            prev.map((n) => (n.id === updated.id ? { ...n, ...updated } : n))
          );
        }
      )
      .subscribe();

    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      supabase.removeChannel(channel);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, n) => acc + (n.is_read ? 0 : 1), 0),
    [notifications]
  );

  const hasUrgentReminder = useMemo(
    () => reminders.some((r) => classifyDueDate(r.dueAt).urgency === 'urgent'),
    [reminders]
  );

  const togglePopover = useCallback((target: Exclude<ActivePopover, null>) => {
    setActivePopover((prev) => (prev === target ? null : target));
  }, []);

  const toggleSidebar = useCallback(() => {
    const next = !getSidebarCollapsedSnapshot();
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage write errors.
    }
    window.dispatchEvent(new Event(PREFS_EVENT));
  }, []);

  const toggleSound = useCallback(() => {
    const next = !isNotificationSoundEnabled();
    setNotificationSoundEnabled(next);
    window.dispatchEvent(new Event(PREFS_EVENT));
    if (next) {
      playNotificationSound(true);
    }
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    const supabase = createClient();
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  }, []);

  const markAllRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const supabase = createClient();
    await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds);
  }, [notifications]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setActivePopover('search');
    setSearching(true);
    try {
      const supabase = createClient();
      const pattern = `%${q}%`;
      const [leadsRes, accRes, conRes, oppRes, customRes] = await Promise.all([
        supabase
          .from('leads')
          .select('id, first_name, last_name, company, status')
          .or(`first_name.ilike.${pattern},last_name.ilike.${pattern},company.ilike.${pattern},email.ilike.${pattern}`)
          .limit(5),
        supabase
          .from('accounts')
          .select('id, name, industry')
          .or(`name.ilike.${pattern},industry.ilike.${pattern}`)
          .limit(5),
        supabase
          .from('contacts')
          .select('id, first_name, last_name, email')
          .or(`first_name.ilike.${pattern},last_name.ilike.${pattern},email.ilike.${pattern}`)
          .limit(5),
        supabase
          .from('opportunities')
          .select('id, name, stage, amount')
          .ilike('name', pattern)
          .limit(5),
        supabase
          .from('custom_records')
          .select('id, entity_id, name')
          .ilike('name', pattern)
          .limit(5),
      ]);

      const entityLabelMap = new Map(customEntities.map((e) => [e.id, e.plural_label]));

      const combined: SearchResultItem[] = [
        ...((leadsRes.data as Array<{ id: string; first_name: string; last_name: string; company: string | null; status: string }>) || []).map(
          (l) => ({
            id: `lead-${l.id}`,
            entity: 'Lead' as const,
            title: `${l.first_name} ${l.last_name}`.trim(),
            subtitle: l.company || undefined,
            badge: l.status,
            href: `/leads/${l.id}`,
          })
        ),
        ...((accRes.data as Array<{ id: string; name: string; industry: string | null }>) || []).map(
          (a) => ({
            id: `acc-${a.id}`,
            entity: 'Account' as const,
            title: a.name,
            subtitle: a.industry || undefined,
            href: `/accounts/${a.id}`,
          })
        ),
        ...((conRes.data as Array<{ id: string; first_name: string; last_name: string; email: string | null }>) || []).map(
          (c) => ({
            id: `con-${c.id}`,
            entity: 'Contact' as const,
            title: `${c.first_name} ${c.last_name}`.trim(),
            subtitle: c.email || undefined,
            href: '/contacts',
          })
        ),
        ...((oppRes.data as Array<{ id: string; name: string; stage: string; amount: number }>) || []).map(
          (o) => ({
            id: `opp-${o.id}`,
            entity: 'Opportunity' as const,
            title: o.name,
            subtitle: `$${Number(o.amount || 0).toLocaleString()}`,
            badge: o.stage,
            href: `/opportunities/${o.id}`,
          })
        ),
        ...((customRes.data as Array<{ id: string; entity_id: string; name: string }>) || []).map(
          (r) => ({
            id: `custom-${r.id}`,
            entity: 'Custom' as const,
            title: r.name,
            subtitle: entityLabelMap.get(r.entity_id) || 'Custom Module',
            href: `/custom/${r.entity_id}`,
          })
        ),
      ];
      setSearchResults(combined);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <div className="min-h-screen flex bg-[#f2f4f7] text-[#2b303a]">
      {/* Slim Top Route Transition Indicator */}
      {isNavigating && (
        <div className="fixed top-0 inset-x-0 h-[2.5px] z-[60] overflow-hidden bg-[#286090]/15 pointer-events-none">
          <div className="h-full w-1/2 bg-[#286090] animate-route-progress" />
        </div>
      )}

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Global Popover Click-Outside Backdrop */}
      {activePopover && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setActivePopover(null)}
          aria-hidden="true"
        />
      )}

      {/* EspoCRM-style Left Side Navbar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#f8f9fb] border-r border-[#e2e6ea] transition-[width,transform] duration-200 ease-out lg:static ${
          collapsed ? 'w-[52px]' : 'w-[208px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Navbar Logo Header */}
        <div className="h-[46px] flex items-center justify-between px-2.5 bg-[var(--espo-navbar-bg)] border-b border-[var(--espo-border)] shrink-0">
          {!collapsed ? (
            <Link
              href="/"
              onClick={() => {
                setActivePopover(null);
                if (pathname !== '/') setNavigatingFromPath(pathname);
              }}
              className="flex items-center gap-2 min-w-0 flex-1 pr-1"
              title={`${branding.companyName} CRM`}
            >
              {branding.logoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={branding.logoUrl}
                  alt={branding.companyName}
                  className="h-8 w-auto max-w-[145px] object-contain"
                />
              ) : (
                <span className="flex items-center gap-2 truncate">
                  <span
                    style={{ backgroundColor: 'var(--espo-primary)' }}
                    className="h-7 w-7 rounded-md text-white text-xs font-bold flex items-center justify-center shrink-0"
                  >
                    {branding.companyName.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-sm font-semibold truncate">{branding.companyName}</span>
                </span>
              )}
            </Link>
          ) : (
            <Link
              href="/"
              onClick={() => {
                setActivePopover(null);
                if (pathname !== '/') setNavigatingFromPath(pathname);
              }}
              className="mx-auto flex items-center justify-center"
              title={`${branding.companyName} CRM`}
            >
              {branding.logoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={branding.logoUrl}
                  alt={branding.companyName}
                  className="h-6 w-6 object-contain rounded-[2px]"
                />
              ) : (
                <span
                  style={{ backgroundColor: 'var(--espo-primary)' }}
                  className="h-6 w-6 rounded text-white text-[10px] font-bold flex items-center justify-center"
                >
                  {branding.companyName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </Link>
          )}

          {/* EspoCRM Minimizer Toggle */}
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden lg:inline-flex items-center justify-center h-7 w-6 text-[#64748b] hover:text-[#286090] hover:bg-[#edf1f5] rounded transition-colors shrink-0"
            title={collapsed ? 'Expand menu' : 'Minimize menu'}
            aria-label={collapsed ? 'Expand menu' : 'Minimize menu'}
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-800 rounded"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex-1 py-1.5 overflow-y-auto crm-scroll" aria-label="Main navigation">
          {NAV_ITEMS.filter((item) => isPathAllowed(item.href, allowedModules)).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <div key={item.href}>
                {item.dividerBefore && (
                  <div className="my-1.5 mx-2.5 border-t border-[#e5e8ec]" />
                )}
                <Link
                  href={item.href}
                  onClick={() => {
                    setMobileOpen(false);
                    setActivePopover(null);
                    if (!active) setNavigatingFromPath(pathname);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-2.5 px-3 py-[7px] text-[13px] border-l-[3px] transition-colors ${
                    active
                      ? 'border-[#286090] bg-[#eef4fb] text-[#1f4e78] font-medium'
                      : 'border-transparent text-[#4a5568] hover:bg-[#edf1f5] hover:text-[#1e293b]'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#286090]' : item.iconColor || 'text-[#6c7a89]'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              </div>
            );
          })}

          {customEntities.length > 0 && isPathAllowed('/entity-manager', allowedModules) && (
            <>
              <div className="my-1.5 mx-2.5 border-t border-[#e5e8ec]" />
              {!collapsed && (
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Custom Modules
                </p>
              )}
              {customEntities.map((ent) => {
                const href = `/custom/${ent.id}`;
                const active = isActive(href);
                return (
                  <Link
                    key={ent.id}
                    href={href}
                    onClick={() => {
                      setMobileOpen(false);
                      setActivePopover(null);
                      if (!active) setNavigatingFromPath(pathname);
                    }}
                    title={collapsed ? ent.plural_label : undefined}
                    className={`flex items-center gap-2.5 px-3 py-[7px] text-[13px] border-l-[3px] transition-colors ${
                      active
                        ? 'border-[#286090] bg-[#eef4fb] text-[#1f4e78] font-medium'
                        : 'border-transparent text-[#4a5568] hover:bg-[#edf1f5] hover:text-[#1e293b]'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Blocks
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#286090]' : 'text-[#5b9bd5]'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{ent.plural_label}</span>}
                  </Link>
                );
              })}
            </>
          )}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* EspoCRM-style Top Navbar */}
        <header className="h-[46px] bg-white/95 backdrop-blur-xs border-b border-[#e2e6ea] px-3 sm:px-4 flex items-center justify-between gap-2.5 sticky top-0 z-40">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleGlobalSearch} className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-[#8a94a6] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search leads, accounts, contacts, deals..."
                aria-label="Global CRM search"
                className="w-full h-[32px] pl-8 pr-14 text-[13px] bg-[#f8f9fb] border border-[#d6dbe0] rounded-md focus:bg-white focus:border-[#286090] transition-colors"
              />
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-[#7a8699] bg-white border border-[#dce1e7] rounded absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                Ctrl K
              </kbd>

              {/* Multi-Entity Global Search Popover */}
              {activePopover === 'search' && (
                <div
                  role="dialog"
                  aria-label="Search results"
                  className="animate-popover-in fixed inset-x-3 top-[52px] sm:absolute sm:inset-x-auto sm:left-0 sm:right-0 sm:top-full sm:mt-1.5 bg-white border border-[#d6dbe0] rounded-lg shadow-xl ring-1 ring-black/5 z-50 overflow-hidden text-xs"
                >
                  <div className="flex items-center justify-between px-3.5 py-2 bg-[#f8f9fb] border-b border-[#e6e9ed]">
                    <span className="font-semibold text-[#2b303a]">
                      Search results for &ldquo;{searchQuery.trim()}&rdquo;
                    </span>
                    <Link
                      href={`/leads?q=${encodeURIComponent(searchQuery.trim())}`}
                      onClick={() => {
                        setActivePopover(null);
                        setNavigatingFromPath(pathname);
                      }}
                      className="text-[11px] font-medium text-[#286090] hover:underline"
                    >
                      View in Leads
                    </Link>
                  </div>

                  {searching ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin text-[#286090]" />
                      Searching CRM...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="py-6 px-4 text-center text-slate-400">
                      No matching leads, accounts, contacts, or opportunities found.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#eef0f3] max-h-80 overflow-y-auto crm-scroll">
                      {searchResults.map((res) => (
                        <Link
                          key={res.id}
                          href={res.href}
                          onClick={() => {
                            setActivePopover(null);
                            if (res.href !== pathname) setNavigatingFromPath(pathname);
                          }}
                          className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#f5f8fc] transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#eef4fb] text-[#286090] shrink-0">
                                {res.entity}
                              </span>
                              <p className="font-medium text-[#1e293b] truncate">{res.title}</p>
                            </div>
                            {res.subtitle && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {res.subtitle}
                              </p>
                            )}
                          </div>
                          {res.badge && (
                            <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                              {res.badge}
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </form>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Create Dropdown */}
            {(() => {
              const quickCreateItems = [
                { label: 'New Lead', href: '/leads?new=1' },
                { label: 'New Opportunity', href: '/opportunities?new=1' },
                { label: 'New Account', href: '/accounts?new=1' },
                { label: 'New Contact', href: '/contacts?new=1' },
                { label: 'New Task', href: '/tasks?new=1' },
              ].filter((opt) => isPathAllowed(opt.href.split('?')[0], allowedModules));

              if (quickCreateItems.length === 0) return null;

              return (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => togglePopover('create')}
                    aria-expanded={activePopover === 'create'}
                    aria-haspopup="menu"
                    className="h-[30px] flex items-center gap-1 bg-[#286090] hover:bg-[#204d74] active:scale-[0.98] text-white text-[12px] font-medium px-2.5 rounded-md shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Create</span>
                  </button>
                  {activePopover === 'create' && (
                    <div
                      role="menu"
                      className="animate-popover-in absolute right-0 top-full mt-1.5 w-48 bg-white border border-[#d6dbe0] rounded-lg shadow-xl ring-1 ring-black/5 py-1.5 z-50 text-[13px]"
                    >
                      {quickCreateItems.map((opt) => (
                        <Link
                          key={opt.href}
                          href={opt.href}
                          role="menuitem"
                          onClick={() => {
                            setActivePopover(null);
                            setNavigatingFromPath(pathname);
                          }}
                          className="flex items-center gap-2 px-3 py-1.5 text-[#2b303a] hover:bg-[#eef4fb] hover:text-[#1f4e78] transition-colors"
                        >
                          <Plus className="h-3 w-3 text-[#286090]" />
                          {opt.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="h-4 w-px bg-[#e2e6ea] mx-0.5" />

            {/* Starred / Favorites Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('favorites')}
                aria-expanded={activePopover === 'favorites'}
                aria-haspopup="dialog"
                className={`relative p-1.5 rounded-md transition-colors cursor-pointer ${
                  activePopover === 'favorites'
                    ? 'bg-[#eef4fb] text-amber-600'
                    : 'text-[#5f6c7b] hover:text-amber-600 hover:bg-[#f2f4f7]'
                }`}
                title="Starred Favorites"
                aria-label="Starred Favorites"
              >
                <Star className={`h-4 w-4 ${favorites.length > 0 ? 'fill-amber-400 text-amber-500' : ''}`} />
              </button>
              {activePopover === 'favorites' && (
                <div
                  role="dialog"
                  aria-label="Starred Favorites"
                  className="animate-popover-in fixed inset-x-3 top-[52px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-[300px] bg-white border border-[#d6dbe0] rounded-lg shadow-xl ring-1 ring-black/5 z-50 overflow-hidden text-xs"
                >
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#f8f9fb] border-b border-[#e6e9ed]">
                    <span className="font-semibold text-[#2b303a] text-[13px]">
                      Starred Favorites ({favorites.length})
                    </span>
                  </div>
                  {favorites.length === 0 ? (
                    <div className="py-7 px-4 text-center text-slate-400">
                      Click the Star button on any Lead, Account, Contact, or Deal to pin it here.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#eef0f3] max-h-72 overflow-y-auto crm-scroll">
                      {favorites.map((fav) => {
                        const href =
                          fav.entity_type === 'Lead'
                            ? `/leads/${fav.entity_id}`
                            : fav.entity_type === 'Account'
                            ? `/accounts/${fav.entity_id}`
                            : fav.entity_type === 'Contact'
                            ? `/contacts/${fav.entity_id}`
                            : `/opportunities/${fav.entity_id}`;
                        return (
                          <Link
                            key={fav.id}
                            href={href}
                            onClick={() => {
                              setActivePopover(null);
                              if (href !== pathname) setNavigatingFromPath(pathname);
                            }}
                            className="flex items-center justify-between gap-2 px-3.5 py-2 hover:bg-[#f5f8fc] transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#2b303a] truncate">
                                {fav.entity_label || fav.entity_type}
                              </p>
                              <p className="text-[10px] text-[#7a8699]">{fav.entity_type}</p>
                            </div>
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Last Viewed History Popover (EspoCRM Style) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('recent')}
                aria-expanded={activePopover === 'recent'}
                aria-haspopup="dialog"
                className={`relative p-1.5 rounded-md transition-colors cursor-pointer ${
                  activePopover === 'recent'
                    ? 'bg-[#eef4fb] text-[#286090]'
                    : 'text-[#5f6c7b] hover:text-[#286090] hover:bg-[#f2f4f7]'
                }`}
                title="Last Viewed"
                aria-label="Last Viewed"
              >
                <History className="h-4 w-4" />
              </button>
              {activePopover === 'recent' && (
                <div
                  role="dialog"
                  aria-label="Last Viewed"
                  className="animate-popover-in fixed inset-x-3 top-[52px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-[300px] bg-white border border-[#d6dbe0] rounded-lg shadow-xl ring-1 ring-black/5 z-50 overflow-hidden text-xs"
                >
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#f8f9fb] border-b border-[#e6e9ed]">
                    <span className="font-semibold text-[#2b303a] text-[13px]">Last Viewed</span>
                    {recentVisits.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            window.localStorage.removeItem(RECENT_STORAGE_KEY);
                            window.dispatchEvent(new Event(PREFS_EVENT));
                          } catch {
                            // Ignore storage errors.
                          }
                        }}
                        className="text-[11px] font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {recentVisits.length === 0 ? (
                    <div className="py-7 px-4 text-center text-slate-400">
                      Recently visited modules &amp; records will appear here.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#eef0f3] max-h-72 overflow-y-auto crm-scroll">
                      {recentVisits.map((v) => (
                        <Link
                          key={v.href}
                          href={v.href}
                          onClick={() => {
                            setActivePopover(null);
                            if (v.href !== pathname) setNavigatingFromPath(pathname);
                          }}
                          className="flex items-center justify-between gap-2 px-3.5 py-2 hover:bg-[#f5f8fc] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#2b303a] truncate">{v.label}</p>
                            <p className="text-[10px] text-[#7a8699]">{v.module}</p>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatRelativeTime(v.visitedAt)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Upcoming Reminders Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('reminders')}
                aria-expanded={activePopover === 'reminders'}
                aria-haspopup="dialog"
                className={`relative p-1.5 rounded-md transition-colors cursor-pointer ${
                  activePopover === 'reminders'
                    ? 'bg-[#eef4fb] text-[#286090]'
                    : 'text-[#5f6c7b] hover:text-[#286090] hover:bg-[#f2f4f7]'
                }`}
                title="Upcoming Reminders"
                aria-label="Upcoming Reminders"
              >
                <AlarmClock className="h-4 w-4" />
                {reminders.length > 0 && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-semibold text-white flex items-center justify-center ring-2 ring-white ${
                      hasUrgentReminder ? 'bg-rose-600' : 'bg-[#286090]'
                    }`}
                  >
                    {reminders.length > 9 ? '9+' : reminders.length}
                  </span>
                )}
              </button>
              {activePopover === 'reminders' && (
                <div
                  role="dialog"
                  aria-label="Upcoming Reminders"
                  className="animate-popover-in fixed inset-x-3 top-[52px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-[340px] bg-white border border-[#d6dbe0] rounded-lg shadow-xl ring-1 ring-black/5 z-50 overflow-hidden text-xs"
                >
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#f8f9fb] border-b border-[#e6e9ed]">
                    <span className="font-semibold text-[#2b303a] text-[13px]">
                      Due Soon &amp; Reminders
                    </span>
                    <span className="text-[11px] font-medium text-[#6c7a89] bg-white border border-[#e2e6ea] px-1.5 py-0.5 rounded">
                      Next 7 days
                    </span>
                  </div>
                  {reminders.length === 0 ? (
                    <div className="py-8 px-4 text-center">
                      <AlarmClock className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                      <p className="text-slate-500 font-medium">All caught up</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        No upcoming due items in the next 7 days.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#eef0f3] max-h-80 overflow-y-auto crm-scroll">
                      {reminders.map((r) => {
                        const cls = classifyDueDate(r.dueAt);
                        return (
                          <Link
                            key={r.id}
                            href={r.href}
                            onClick={() => {
                              setActivePopover(null);
                              if (r.href !== pathname) setNavigatingFromPath(pathname);
                            }}
                            className="flex items-start justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#f5f8fc] transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#2b303a] truncate">{r.title}</p>
                              <p className="text-[11px] text-[#6c7a89] mt-0.5">
                                {r.module} · {new Date(r.dueAt).toLocaleDateString()}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded border ${cls.badgeClass}`}
                            >
                              {cls.label} · {cls.relativeText}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Realtime Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('notifications')}
                aria-expanded={activePopover === 'notifications'}
                aria-haspopup="dialog"
                className={`relative p-1.5 rounded-md transition-colors cursor-pointer ${
                  activePopover === 'notifications'
                    ? 'bg-[#eef4fb] text-[#286090]'
                    : 'text-[#5f6c7b] hover:text-[#286090] hover:bg-[#f2f4f7]'
                }`}
                title="Notifications"
                aria-label={
                  unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
                }
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-semibold text-white flex items-center justify-center ring-2 ring-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {activePopover === 'notifications' && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="animate-popover-in fixed inset-x-3 top-[52px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-[368px] bg-white border border-[#d6dbe0] rounded-lg shadow-xl ring-1 ring-black/5 z-50 overflow-hidden text-xs"
                >
                  {/* Header with Unread Count, Sound Toggle & Mark All Read */}
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#f8f9fb] border-b border-[#e6e9ed]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#2b303a] text-[13px]">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#286090] text-white">
                          {unreadCount} new
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={toggleSound}
                        title={
                          soundEnabled
                            ? 'Mute notification sound'
                            : 'Enable notification sound (plays test chime)'
                        }
                        aria-label={
                          soundEnabled ? 'Mute notification sound' : 'Enable notification sound'
                        }
                        className={`p-1.5 rounded transition-colors cursor-pointer ${
                          soundEnabled
                            ? 'text-[#286090] hover:bg-[#e8f0f9]'
                            : 'text-slate-400 hover:bg-slate-200/70'
                        }`}
                      >
                        {soundEnabled ? (
                          <Volume2 className="h-3.5 w-3.5" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#286090] hover:bg-[#e8f0f9] rounded transition-colors cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  {notifLoading ? (
                    <div className="p-3.5 space-y-2.5 animate-pulse">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div key={idx} className="space-y-1.5">
                          <div className="h-3 w-40 rounded bg-slate-200/80" />
                          <div className="h-2.5 w-60 rounded bg-slate-200/50" />
                        </div>
                      ))}
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center">
                      <Bell className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                      <p className="text-slate-500 font-medium">No notifications yet</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        New lead alerts, mentions, and updates will appear here in real time.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#eef0f3] max-h-[340px] overflow-y-auto crm-scroll">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`group flex items-start gap-2.5 px-3.5 py-2.5 transition-colors ${
                            n.is_read
                              ? 'bg-white hover:bg-[#f8f9fb]'
                              : 'bg-[#f0f6fc]/80 hover:bg-[#e7f1fb]'
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                              n.is_read ? 'bg-slate-200' : 'bg-[#286090]'
                            }`}
                            aria-hidden="true"
                          />

                          <Link
                            href={n.link || '/'}
                            onClick={() => {
                              if (!n.is_read) {
                                void markNotificationRead(n.id);
                              }
                              setActivePopover(null);
                              if (n.link && n.link !== pathname) {
                                setNavigatingFromPath(pathname);
                              }
                            }}
                            className="flex-1 min-w-0"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <p
                                className={`truncate ${
                                  n.is_read
                                    ? 'font-medium text-[#4a5568]'
                                    : 'font-semibold text-[#1e293b]'
                                }`}
                              >
                                {n.title}
                              </p>
                              <span className="text-[10px] text-[#7a8699] shrink-0">
                                {formatRelativeTime(n.created_at)}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-slate-600 line-clamp-2 mt-0.5 leading-snug">
                              {n.message}
                            </p>
                          </Link>

                          {!n.is_read && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void markNotificationRead(n.id);
                              }}
                              title="Mark as read"
                              aria-label="Mark as read"
                              className="opacity-70 group-hover:opacity-100 p-1 text-[#286090] hover:bg-white rounded transition-all shrink-0 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              href="/profile"
              onClick={() => {
                setActivePopover(null);
                if (pathname !== '/profile') setNavigatingFromPath(pathname);
              }}
              title="My Profile & Email Signature"
              className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-[#edf1f5] transition-colors"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || 'Profile'}
                  className="h-7 w-7 rounded-full object-cover border border-[#d6dbe0] shrink-0"
                />
              ) : (
                <span className="h-7 w-7 rounded-full bg-[#286090] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {(profile?.full_name || profile?.email || 'G')
                    .trim()
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
              )}
              <div className="hidden sm:flex flex-col text-right leading-tight">
                <span className="text-[12px] font-medium text-[#2b303a]">
                  {profile?.full_name || `${branding.companyName} User`}
                </span>
                <span className="text-[11px] text-[#7a8699]">{profile?.email || ''}</span>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="p-1.5 text-[#5f6c7b] hover:text-[#2b303a] hover:bg-[#edf1f5] rounded-md transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-5 max-w-[1600px] w-full mx-auto">
          {isPathAllowed(pathname, allowedModules) ? (
            children
          ) : (
            <div className="max-w-md mx-auto mt-16 bg-white border border-slate-200 rounded-lg shadow-xs p-6 text-center space-y-3">
              <div className="h-10 w-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-slate-800">Access Restricted</h2>
              <p className="text-xs text-slate-500">
                This module is not enabled for your team. Contact your Super Admin if you need access.
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-4 py-2 rounded transition-colors"
              >
                Back to Home
              </Link>
            </div>
          )}
        </main>
      </div>

      {/* Realtime Live Notification Toast */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm bg-white border border-[#d6dbe0] border-l-4 border-l-[#286090] rounded-lg shadow-xl ring-1 ring-black/5 p-3.5 flex items-start gap-3"
        >
          <div className="h-8 w-8 rounded-full bg-[#eef4fb] text-[#286090] flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4" />
          </div>
          <Link
            href={liveToast.link || '/'}
            onClick={() => {
              void markNotificationRead(liveToast.id);
              setLiveToast(null);
              if (liveToast.link && liveToast.link !== pathname) {
                setNavigatingFromPath(pathname);
              }
            }}
            className="flex-1 min-w-0"
          >
            <p className="text-[13px] font-semibold text-[#1e293b] truncate">{liveToast.title}</p>
            <p className="text-[12px] text-slate-600 line-clamp-2 mt-0.5">{liveToast.message}</p>
          </Link>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label="Dismiss notification"
            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
