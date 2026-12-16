import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { inr } from '../../lib/format';
import { desktopNotify, playChime } from '../../lib/sound';
import { Button } from '../ui';

/**
 * Watches for new orders while the dashboard is open: rings (the chime set in Settings), shows a card and, when allowed,
 * a desktop notification. The partner app's full-screen OrderAlertOverlay, made for a desktop.
 */
export default function OrderAlerts() {
  const { partner } = useAuth();
  const nav = useNavigate();
  const seen = useRef(null);
  const [alert, setAlert] = useState(null);
  const settings = partner?.alertSettings || {};

  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const d = await api('/orders?status=new&limit=200');
        if (!alive) return;
        const first = !seen.current;
        const fresh = first ? [] : d.orders.filter(o => !seen.current.has(o._id));
        // remembered before ringing, so nothing below can make the same order ring again on the next round
        seen.current = new Set([...(seen.current || []), ...d.orders.map(o => o._id)]);
        // accepted or cancelled meanwhile (on another screen): stop ringing for it
        setAlert(a => (a && !d.orders.some(o => o._id === a.order._id) ? null : a));
        if (!first) {
          if (fresh.length) {
            setAlert({ count: fresh.length, order: fresh[0] });
            playChime(settings.sound, settings.volume ?? 80);
            if (settings.desktop !== false && 'Notification' in window && Notification.permission === 'granted') {
              desktopNotify('New order', `${fresh[0].orderId} · ${inr(fresh[0].pricing?.total)}`);
            }
          }
        }
      } catch { /* try again next round */ }
    };
    check();
    const t = setInterval(check, 15000);
    return () => { alive = false; clearInterval(t); };
  }, [settings.sound, settings.volume, settings.desktop]);

  // keep ringing until the partner looks at it, when "repeat" is on
  useEffect(() => {
    if (!alert || settings.repeat === false) return undefined;
    const t = setInterval(() => playChime(settings.sound, settings.volume ?? 80), 6000);
    return () => clearInterval(t);
  }, [alert, settings.repeat, settings.sound, settings.volume]);

  if (!alert) return null;
  const o = alert.order;
  return (
    <div className="animate-slide fixed inset-x-3 bottom-3 z-50 overflow-hidden sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96 rounded-2xl border border-brand/40 bg-surface shadow-pop">
      <div className="flex items-center gap-3 bg-brand px-5 py-3.5 text-on-brand">
        <BellRing className="animate-ring size-5" />
        <p className="flex-1 font-semibold">{alert.count > 1 ? `${alert.count} new orders` : 'New order'}</p>
        <button type="button" onClick={() => setAlert(null)} aria-label="Dismiss" className="rounded-md p-1 hover:bg-white/15"><X className="size-4" /></button>
      </div>
      <div className="p-5">
        <div className="flex items-baseline justify-between">
          <p className="font-mono text-sm font-semibold text-ink">{o.orderId}</p>
          <p className="font-display text-lg font-bold text-ink">{inr(o.pricing?.total)}</p>
        </div>
        <p className="mt-1 text-sm text-ink-3">{o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</p>
        <div className="mt-4 flex gap-2">
          <Button className="flex-1" onClick={() => { setAlert(null); nav(`/orders?status=new&open=${o._id}`); }}>View &amp; accept</Button>
          <Button variant="secondary" onClick={() => setAlert(null)}>Later</Button>
        </div>
      </div>
    </div>
  );
}
