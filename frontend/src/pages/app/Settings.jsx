import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BellRing, Monitor, Moon, Palette, Play, Sun, Trash2, Volume2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { SOUNDS, desktopNotify, playChime } from '../../lib/sound';
import { Alert, Button, Card, CardHeader, ConfirmDialog, PageHeader, Select, Switch, cx } from '../../components/ui';

function Row({ title, sub, children, inline }) {
  return (
    <div className={cx('flex gap-3 border-t border-line py-4 first:border-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6', inline ? 'items-center justify-between' : 'flex-col')}>
      <div className="min-w-0"><p className="text-sm font-medium text-ink">{title}</p>{sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function Settings() {
  const { partner, setPartner, signOut } = useAuth();
  const { mode, setMode } = useTheme();
  const [del, setDel] = useState(false);
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const a = { sound: 'classic', volume: 80, repeat: true, desktop: true, autoAccept: false, ...(partner.alertSettings || {}) };

  const save = async body => {
    try { const d = await api('/me/preferences', { method: 'PATCH', body }); setPartner(d.partner); } catch (e) { toast.error(e.message); }
  };
  const setAlert = patch => save({ alertSettings: patch });
  // saved a moment after the slider stops, however it was moved (mouse, touch or keys)
  const [volume, setVolume] = useState(a.volume);
  useEffect(() => {
    if (volume === a.volume) return undefined;
    const t = setTimeout(() => setAlert({ volume }), 500);
    return () => clearTimeout(t);
  }, [volume]); // eslint-disable-line react-hooks/exhaustive-deps
  const setTheme = m => { setMode(m); save({ themeMode: m }); };
  const askPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === 'granted') desktopNotify('Partner Dashboard', 'Desktop alerts are on. You will see new orders here.');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Settings" subtitle="Appearance, order alerts and your account." />
      <div className="space-y-5">
        <Card>
          <CardHeader icon={Palette} title="Appearance" />
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'Same as device', Monitor]].map(([v, label, Icon]) => (
              <button key={v} type="button" onClick={() => setTheme(v)} className={cx('overflow-hidden rounded-xl border-2 text-left transition-colors', mode === v ? 'border-brand' : 'border-line hover:border-line-strong')}>
                <div className={cx('flex h-14 gap-1 p-1.5 sm:h-20 sm:gap-1.5 sm:p-2.5', v === 'dark' ? 'bg-[#0f1412]' : v === 'light' ? 'bg-[#f4f4f2]' : 'bg-gradient-to-r from-[#f4f4f2] from-50% to-[#0f1412] to-50%')}>
                  <div className={cx('w-1/4 rounded-md', v === 'dark' ? 'bg-[#1a201d]' : 'bg-white')} />
                  <div className="flex flex-1 flex-col gap-1.5"><div className={cx('h-3 rounded', v === 'dark' ? 'bg-[#1a201d]' : 'bg-white')} /><div className={cx('flex-1 rounded-md', v === 'light' ? 'bg-white' : 'bg-[#1a201d]')} /></div>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-ink sm:gap-2 sm:px-3 sm:py-2.5 sm:text-sm"><Icon className="hidden size-4 text-ink-3 min-[420px]:block" /><span className="truncate">{label}</span></div>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader icon={BellRing} title="New order alerts" subtitle="How the dashboard tells you about a new order while it is open." />
          <Row title="Alert sound" sub="Plays when a new order arrives.">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 sm:w-48 sm:flex-none"><Select value={a.sound} onChange={v => { setAlert({ sound: v }); playChime(v, volume); }} options={SOUNDS.map(s => ({ value: s.id, label: s.label }))} /></div>
              <Button variant="secondary" icon={Play} onClick={() => playChime(a.sound, volume)}>Test</Button>
            </div>
          </Row>
          <Row title="Volume" sub={`${volume}%`}>
            <div className="flex w-full items-center gap-3 sm:w-64"><Volume2 className="size-4 text-ink-3" />
              <input type="range" min="0" max="100" step="5" value={volume} aria-label="Alert volume" className="min-w-0 flex-1 accent-[var(--brand)]" onChange={e => setVolume(Number(e.target.value))} />
            </div>
          </Row>
          <Row inline title="Keep ringing" sub="Repeat the sound until you open the order."><Switch checked={!!a.repeat} onChange={v => setAlert({ repeat: v })} /></Row>
          <Row inline title="Desktop notifications" sub={perm === 'granted' ? 'Allowed in this browser.' : perm === 'denied' ? 'Blocked in this browser. Allow them in the site settings.' : 'Show a system notification even when this tab is in the background.'}>
            <div className="flex items-center gap-3">
              {perm !== 'granted' && perm !== 'denied' && perm !== 'unsupported' && <Button size="sm" variant="secondary" onClick={askPermission}>Allow</Button>}
              <Switch checked={!!a.desktop} onChange={v => { setAlert({ desktop: v }); if (v && perm === 'default') askPermission(); }} />
            </div>
          </Row>
        </Card>

        <Card className="border-danger/30">
          <CardHeader icon={Trash2} title="Delete account" subtitle="Close your partner account and take all your outlets offline." />
          <Alert tone="warning" className="mb-4">You need to finish open orders and withdraw your wallet balance first. You can register again later with the same phone number.</Alert>
          <Button variant="danger-soft" icon={Trash2} onClick={() => setDel(true)}>Delete my account</Button>
        </Card>
      </div>
      <ConfirmDialog open={del} onClose={() => setDel(false)} title="Delete your account?" message={`${partner.businessName} and all its outlets will be removed. This cannot be undone.`} confirmLabel="Delete account"
        onConfirm={async () => { await api('/me', { method: 'DELETE' }); toast.success('Your account was deleted'); signOut(); }} />
    </div>
  );
}
