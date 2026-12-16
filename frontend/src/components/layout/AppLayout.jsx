import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BadgePercent, BarChart3, Bell, Boxes, Building2, ChartNoAxesCombined, ChevronDown, ChevronsLeft, ChevronsRight, CircleHelp, ClipboardList, Clock,
  FileSpreadsheet, FileText, Gift, HandCoins, LayoutDashboard, LifeBuoy, LogOut, MapPinned, MessageSquareWarning, Moon, Package, ReceiptText, Scale,
  Settings, ShieldCheck, Star, Store, Sun, Undo2, UserRound, UtensilsCrossed, Wallet, Layers, Check, Pause, Play, Zap, Menu as MenuIcon, X,
} from 'lucide-react';
import { Avatar, Badge, IconButton, cx } from '../ui';
import { Logo } from './AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useVocab } from '../../lib/vocab';
import { api } from '../../api/client';
import { timeAgo } from '../../lib/format';
import OrderAlerts from './OrderAlerts';
import ErrorBoundary from '../ErrorBoundary';
import { outletState } from '../../lib/outletState';

/** True while the window matches `query` (e.g. desktop width). */
function useMedia(query) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = e => setOn(e.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}

/** The sidebar: grouped like the partner app's Hub, with each group's items for this partner type. */
function useNav(type, v) {
  return useMemo(() => {
    const qc = type === 'grocery';
    return [
      { group: 'Overview', items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/orders', label: 'Orders', icon: ClipboardList, badge: 'orders' },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'inbox' },
      ] },
      { group: qc ? 'Catalog' : 'Menu', items: [
        { to: '/menu', label: qc ? 'Products & Categories' : 'Menu & Categories', icon: qc ? Package : UtensilsCrossed },
        { to: '/inventory', label: qc ? 'Stock' : 'Item Availability', icon: Boxes },
        !qc && { to: '/combos', label: 'Combos', icon: Layers },
        { to: '/bulk-upload', label: 'Bulk Upload', icon: FileSpreadsheet },
      ].filter(Boolean) },
      { group: 'Business', items: [
        { to: '/outlets', label: qc ? 'My Store' : 'My Outlets', icon: Store },
        { to: '/timings', label: 'Operating Hours', icon: Clock },
        { to: '/zones', label: 'Delivery Zones', icon: MapPinned },
        { to: '/documents', label: 'Documents', icon: ShieldCheck },
        { to: '/profile', label: 'Business Profile', icon: Building2 },
      ] },
      { group: 'Growth', items: [
        { to: '/offers', label: 'Offers & Coupons', icon: BadgePercent },
        { to: '/reviews', label: 'Ratings & Reviews', icon: Star },
        { to: '/complaints', label: 'Complaints', icon: MessageSquareWarning },
        qc && { to: '/returns', label: 'Returns', icon: Undo2 },
        { to: '/referral', label: 'Refer & Earn', icon: Gift },
      ].filter(Boolean) },
      { group: 'Finance', items: [
        { to: '/earnings', label: 'Earnings & Wallet', icon: Wallet },
        { to: '/reports', label: 'Sales Reports', icon: BarChart3 },
        { to: '/analytics', label: 'Performance', icon: ChartNoAxesCombined },
        { to: '/invoices', label: 'Invoices & GST', icon: ReceiptText },
        { to: '/rules', label: 'Commission & Payouts', icon: Scale },
      ] },
      { group: 'Help', items: [
        { to: '/support', label: 'Support', icon: LifeBuoy },
        { to: '/feedback', label: 'App Feedback', icon: HandCoins },
        { to: '/policies', label: 'Terms & Policies', icon: FileText },
        { to: '/settings', label: 'Settings', icon: Settings },
      ] },
    ];
  }, [type, v]);
}

/**
 * Desktop: fixed on the left, collapsible to icons. Below 1024px: a drawer that slides in over the page
 * (opened from the menu button in the top bar), always full width, closed on navigation.
 */
function Sidebar({ collapsed: wantCollapsed, setCollapsed, counts, mobileOpen, onClose }) {
  const { partner } = useAuth();
  const v = useVocab();
  const nav = useNav(partner?.type, v);
  const desktop = useMedia('(min-width: 1024px)');
  const collapsed = desktop && wantCollapsed;
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] lg:hidden" onClick={onClose} />}
    <aside className={cx('theme-charcoal fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[86vw] flex-col border-r border-line bg-surface transition-[width,transform] duration-200 lg:z-30 lg:max-w-none lg:translate-x-0',
      mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
      collapsed ? 'lg:w-[68px]' : 'lg:w-[252px]')}>
      <div className={cx('flex h-16 shrink-0 items-center border-b border-line', collapsed ? 'justify-center' : 'justify-between px-5')}>
        <Logo compact={collapsed} />
        <button type="button" onClick={onClose} aria-label="Close menu" className="-mr-2 flex size-9 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-3 lg:hidden"><X className="size-5" /></button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {nav.map(sec => (
          <div key={sec.group} className="mb-5">
            {!collapsed && <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{sec.group}</p>}
            {collapsed && <div className="mx-auto mb-2 h-px w-6 bg-line" />}
            <ul className="space-y-0.5">
              {sec.items.map(it => {
                const n = it.badge ? counts[it.badge] : 0;
                return (
                  <li key={it.to}>
                    <NavLink to={it.to} title={collapsed ? it.label : undefined}
                      className={({ isActive }) => cx('group relative flex h-10 items-center lg:h-9 gap-2.5 rounded-lg text-[13.5px] font-medium transition-colors',
                        collapsed ? 'justify-center' : 'px-2.5',
                        isActive ? 'bg-brand-soft text-brand-text' : 'text-ink-2 hover:bg-surface-3 hover:text-ink')}>
                      {({ isActive }) => (
                        <>
                          {isActive && !collapsed && <span className="absolute -left-3 h-5 w-[3px] rounded-r-full bg-brand" />}
                          <it.icon className="size-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                          {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                          {n > 0 && (collapsed
                            ? <span className="absolute right-2 top-1.5 size-2 rounded-full bg-danger" />
                            : <span className="min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-white tnum">{n > 99 ? '99+' : n}</span>)}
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
      <button type="button" onClick={() => setCollapsed(!wantCollapsed)} className="hidden h-11 shrink-0 items-center justify-center gap-2 border-t border-line text-xs font-medium text-ink-3 hover:text-ink lg:flex">
        {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" />Collapse</>}
      </button>
    </aside>
    </>
  );
}

function useClickOutside(ref, onOut) {
  useEffect(() => {
    const on = e => { if (ref.current && !ref.current.contains(e.target)) onOut(); };
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, [ref, onOut]);
}

function Menu({ trigger, children, align = 'right', width = 'w-64' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen(o => !o) })}
      {open && (
        <div className={cx('animate-in absolute top-full z-40 mt-2 overflow-hidden rounded-xl border border-line bg-surface shadow-pop max-sm:fixed max-sm:inset-x-3 max-sm:top-[68px] max-sm:mt-0 max-sm:w-auto', width, align === 'right' ? 'right-0' : 'left-0')} onClick={e => { if (e.target.closest('[data-close]')) setOpen(false); }}>
          {children}
        </div>
      )}
    </div>
  );
}

/** Which outlet the whole dashboard is working on. */
function OutletSwitcher() {
  const { outlets, outlet, switchOutlet, partner } = useAuth();
  const v = useVocab();
  const nav = useNavigate();
  if (!outlet) return null;
  return (
    <Menu width="w-80" align="left" trigger={({ toggle, open }) => (
      <button type="button" onClick={toggle} className={cx('flex h-10 min-w-0 items-center gap-2 rounded-xl border px-2 text-left transition-colors sm:gap-2.5 sm:px-2.5', open ? 'border-brand bg-surface' : 'border-line bg-surface hover:border-line-strong')}>
        <Avatar src={outlet.logo || partner.logo} name={outlet.name} size={26} rounded="rounded-md" />
        <span className="min-w-0 max-w-[92px] sm:max-w-52">
          <span className="block truncate text-[13px] font-semibold leading-tight text-ink">{outlet.name}</span>
          <span className="hidden truncate text-[11px] leading-tight text-ink-3 sm:block">{[outlet.area, outlet.city].filter(Boolean).join(', ') || `${v.Outlet} ${outlet.outletCode || ''}`}</span>
        </span>
        {outlets.length > 1 && <ChevronDown className="size-4 shrink-0 text-ink-3" />}
      </button>
    )}>
      <p className="border-b border-line px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Switch {v.outlet}</p>
      <div className="max-h-72 overflow-y-auto p-1.5">
        {outlets.map(o => (
          <button key={o._id} type="button" data-close onClick={() => { if (o._id !== outlet._id) { switchOutlet(o._id); toast.success(`Now working on ${o.name}`); } }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-surface-3">
            <Avatar src={o.logo || partner.logo} name={o.name} size={30} rounded="rounded-md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-ink">{o.name}</span>
              <span className="block truncate text-[11px] text-ink-3">{o.city || 'Address not set'} · {o.isAcceptingOrders ? 'Online' : 'Offline'}</span>
            </span>
            {o._id === outlet._id && <Check className="size-4 text-brand" />}
          </button>
        ))}
      </div>
      <button type="button" data-close onClick={() => nav('/outlets')} className="w-full border-t border-line px-4 py-2.5 text-left text-[13px] font-medium text-brand-text hover:bg-surface-2">{partner.type === 'grocery' ? 'Manage store' : 'Manage outlets'}</button>
    </Menu>
  );
}

/** Online / paused / offline for the current outlet, with a timed pause and rush mode. */
function StatusControl() {
  const { outlet, refresh } = useAuth();
  const nav = useNavigate();
  const [o, setO] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = async () => { if (outlet) { try { setO((await api(`/outlets/${outlet._id}`)).outlet); } catch { /* shown elsewhere */ } } };
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [outlet?._id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = () => load();
    window.addEventListener('pd:outlet-changed', on);
    return () => window.removeEventListener('pd:outlet-changed', on);
  }, [outlet?._id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!o) return null;
  const state = o.state?.reason;
  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); await load(); refresh().catch(() => {}); window.dispatchEvent(new Event('pd:outlet-changed')); if (msg) toast.success(msg); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const setOnline = on => run(() => api(`/outlets/${o._id}/accepting`, { method: 'PATCH', body: { isAcceptingOrders: on } }), on ? 'You are online and taking orders' : 'You are offline');
  const pause = m => run(() => api(`/outlets/${o._id}/pause`, { method: 'PATCH', body: { minutes: m } }), m ? `Paused for ${m} minutes` : 'Back online');
  const rush = on => run(() => api(`/outlets/${o._id}/rush`, { method: 'PATCH', body: { active: on, extraMinutes: 15 } }), on ? 'Rush mode on: +15 min on delivery times' : 'Rush mode off');
  const label = state === 'paused' ? `Paused · until ${new Date(o.pausedUntil).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : outletState(o.state).label;
  const short = state === 'online' || state === 'rush' ? 'Online' : state === 'paused' ? 'Paused' : state === 'closed' ? 'Closed' : 'Offline';
  const tone = state === 'online' || state === 'rush' ? 'bg-success' : state === 'paused' ? 'bg-warning' : 'bg-ink-3';
  return (
    <Menu width="w-72" trigger={({ toggle }) => (
      <button type="button" onClick={toggle} disabled={busy} className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-line bg-surface px-2.5 text-[13px] font-semibold text-ink hover:border-line-strong sm:px-3">
        <span className="relative flex size-2.5">
          {o.state?.live && <span className={cx('absolute inline-flex size-full animate-ping rounded-full opacity-60', tone)} />}
          <span className={cx('relative inline-flex size-2.5 rounded-full', tone)} />
        </span>
        <span className="hidden sm:inline">{label}</span><span className="sm:hidden">{short}</span>
        <ChevronDown className="hidden size-4 text-ink-3 sm:block" />
      </button>
    )}>
      <div className="p-1.5">
        {!o.complete && <p className="mx-1 mb-1.5 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">Finish the {o.type === 'grocery' ? 'store' : 'outlet'} details to go online: {o.missing.join(', ')}.</p>}
        {state === 'closed' && <p className="mx-1 mb-1.5 rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-2">Outside your operating hours, so customers cannot order now. <button type="button" data-close onClick={() => nav('/timings')} className="font-medium text-brand-text hover:underline">Edit hours</button></p>}
        {o.isAcceptingOrders ? (
          <>
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Take a break</p>
            {[15, 30, 60].map(m => (
              <button key={m} type="button" data-close onClick={() => pause(m)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-2 hover:bg-surface-3"><Pause className="size-4" />Pause for {m} minutes</button>
            ))}
            {state === 'paused' && <button type="button" data-close onClick={() => pause(0)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-success hover:bg-surface-3"><Play className="size-4" />Resume now</button>}
            <button type="button" data-close onClick={() => rush(!o.rushMode?.active)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-2 hover:bg-surface-3"><Zap className="size-4" />{o.rushMode?.active ? 'Turn off rush mode' : 'Rush mode (+15 min)'}</button>
            <div className="my-1 h-px bg-line" />
            <button type="button" data-close onClick={() => setOnline(false)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-danger hover:bg-danger-soft">Go offline</button>
          </>
        ) : (
          <button type="button" data-close disabled={!o.complete} onClick={() => setOnline(true)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-success hover:bg-surface-3 disabled:opacity-40"><Play className="size-4" />Go online</button>
        )}
      </div>
    </Menu>
  );
}

function NotificationBell({ unread, reloadCounts }) {
  const nav = useNavigate();
  const [items, setItems] = useState([]);
  const load = () => api('/notifications?limit=6').then(d => setItems(d.items)).catch(() => {});
  return (
    <Menu width="w-96" trigger={({ toggle }) => (
      <button type="button" onClick={() => { toggle(); load(); }} aria-label="Notifications" className="relative flex size-10 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-3 hover:text-ink">
        <Bell className="size-[19px]" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-bold leading-4 text-white ring-2 ring-surface tnum">{unread > 9 ? '9+' : unread}</span>}
      </button>
    )}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="text-sm font-semibold text-ink">Notifications</p>
        {unread > 0 && <button type="button" onClick={async () => { try { await api('/notifications/read-all', { method: 'PATCH' }); load(); reloadCounts(); } catch (e) { toast.error(e.message); } }} className="text-xs font-medium text-brand-text hover:underline">Mark all read</button>}
      </div>
      <div className="max-h-96 overflow-y-auto">
        {items.length ? items.map(n => (
          <button key={n._id} type="button" data-close onClick={() => { if (!n.isRead) api(`/notifications/${n._id}/read`, { method: 'PATCH' }).then(reloadCounts).catch(() => {}); nav(n.link || '/notifications'); }}
            className="flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-surface-2">
            <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-brand')} />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-ink">{n.title}</span>
              {n.message && <span className="mt-0.5 line-clamp-2 block text-xs text-ink-3">{n.message}</span>}
              <span className="mt-1 block text-[11px] text-ink-3">{timeAgo(n.createdAt)}</span>
            </span>
          </button>
        )) : <p className="px-4 py-10 text-center text-sm text-ink-3">You are all caught up.</p>}
      </div>
      <button type="button" data-close onClick={() => nav('/notifications')} className="w-full border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-brand-text hover:bg-surface-2">View all</button>
    </Menu>
  );
}

function ProfileMenu({ isDark, onTheme }) {
  const { partner, signOut } = useAuth();
  const nav = useNavigate();
  return (
    <Menu width="w-64" trigger={({ toggle }) => (
      <button type="button" onClick={toggle} className="flex shrink-0 items-center gap-2 rounded-xl p-1 hover:bg-surface-3 sm:pr-2">
        <Avatar src={partner.logo} name={partner.businessName} size={32} />
        <ChevronDown className="hidden size-4 text-ink-3 sm:block" />
      </button>
    )}>
      <div className="border-b border-line px-4 py-3">
        <p className="truncate text-sm font-semibold text-ink">{partner.businessName}</p>
        <p className="truncate text-xs text-ink-3">{partner.ownerName} · +91 {partner.phone}</p>
        <Badge tone="success" dot className="mt-2">{partner.type === 'grocery' ? 'Grocery partner' : 'Restaurant partner'} · Approved</Badge>
      </div>
      <div className="p-1.5">
        {[['/profile', 'Business profile', UserRound], ['/settings', 'Settings', Settings], ['/support', 'Help & support', CircleHelp]].map(([to, l, I]) => (
          <button key={to} type="button" data-close onClick={() => nav(to)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-2 hover:bg-surface-3 hover:text-ink"><I className="size-4" />{l}</button>
        ))}
        <button type="button" data-close onClick={onTheme} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-2 hover:bg-surface-3 hover:text-ink sm:hidden">{isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}{isDark ? 'Light mode' : 'Dark mode'}</button>
        <div className="my-1 h-px bg-line" />
        <button type="button" data-close onClick={() => { signOut(); nav('/', { replace: true }); toast.success('Signed out'); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-danger hover:bg-danger-soft"><LogOut className="size-4" />Sign out</button>
      </div>
    </Menu>
  );
}

export default function AppLayout() {
  const { outletId, partner } = useAuth();
  const { isDark, toggle, setMode } = useTheme();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('pd.sidebar') === '1');
  const [counts, setCounts] = useState({ orders: 0, inbox: 0 });
  const [menuOpen, setMenuOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMenuOpen(false); }, [loc.pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [menuOpen]);

  useEffect(() => { localStorage.setItem('pd.sidebar', collapsed ? '1' : '0'); }, [collapsed]);
  // the account's saved look follows the partner to any computer
  useEffect(() => { if (partner?.themeMode) setMode(partner.themeMode); }, [partner?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCounts = async () => {
    try {
      const [o, n] = await Promise.all([api('/orders?status=new&limit=1'), api('/notifications?limit=1')]);
      setCounts({ orders: o.counts.new + o.counts.preparing + o.counts.ready, inbox: n.unreadCount });
    } catch { /* the pages show errors */ }
  };
  useEffect(() => { loadCounts(); const t = setInterval(loadCounts, 30000); return () => clearInterval(t); }, [outletId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadCounts(); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => loadCounts(); window.addEventListener('pd:counts', on); return () => window.removeEventListener('pd:counts', on); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const themeToggle = () => {
    const next = isDark ? 'light' : 'dark';
    toggle();
    api('/me/preferences', { method: 'PATCH', body: { themeMode: next } }).catch(() => {});
  };

  return (
    <div className="min-h-full">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} counts={counts} mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className={cx('transition-[padding] duration-200', collapsed ? 'lg:pl-[68px]' : 'lg:pl-[252px]')}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-line bg-surface/85 px-3 backdrop-blur sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="relative flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-3 lg:hidden">
              <MenuIcon className="size-5" />
              {counts.orders > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger ring-2 ring-surface" />}
            </button>
            <OutletSwitcher />
            <StatusControl key={outletId} />
          </div>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <span className="hidden sm:block"><IconButton icon={isDark ? Sun : Moon} label={isDark ? 'Light mode' : 'Dark mode'} onClick={themeToggle} /></span>
            <NotificationBell unread={counts.inbox} reloadCounts={loadCounts} />
            <div className="mx-2 hidden h-6 w-px bg-line sm:block" />
            <ProfileMenu isDark={isDark} onTheme={themeToggle} />
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
          <ErrorBoundary resetKey={loc.pathname}><Outlet key={outletId} /></ErrorBoundary>
        </main>
      </div>
      <OrderAlerts key={`alerts-${outletId}`} />
    </div>
  );
}
