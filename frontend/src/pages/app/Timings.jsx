import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarOff, Copy, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { date, hhmm, ymd } from '../../lib/format';
import { DAYS } from '../../lib/validate';
import { Button, Card, CardHeader, ErrorState, IconButton, PageHeader, PageLoader, Switch, cx } from '../../components/ui';

/** Hours for each day of the week and the days the outlet is closed (holidays). */
export default function Timings() {
  const v = useVocab();
  const { outlet } = useAuth();
  const [t, setT] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [newDay, setNewDay] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    api(`/outlets/${outlet._id}/timings`).then(d => { setT(d.outletTimings); setHolidays(d.holidays); }).catch(setError);
  }, [outlet._id]);

  if (error) return <ErrorState error={error} />;
  if (!t) return <PageLoader />;
  const setDay = (d, patch) => { setT(p => ({ ...p, [d]: { ...p[d], ...patch } })); setDirty(true); };
  const copyToAll = d => { setT(p => Object.fromEntries(DAYS.map(x => [x, { ...p[d] }]))); setDirty(true); toast.success(`${d}'s hours copied to every day`); };
  const save = async () => {
    setBusy(true);
    try {
      await api(`/outlets/${outlet._id}/timings`, { method: 'PUT', body: { outletTimings: t, holidays } });
      toast.success('Hours saved');
      setDirty(false);
      window.dispatchEvent(new Event('pd:outlet-changed'));
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const openDays = DAYS.filter(d => t[d].isOpen).length;
  const today = DAYS[(new Date().getDay() + 6) % 7];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Operating Hours" subtitle={`When ${outlet.name} takes orders. Customers cannot order outside these hours.`} actions={<Button loading={busy} disabled={!dirty} onClick={save}>Save hours</Button>} />
      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <Card padded={false}>
          <div className="border-b border-line px-5 py-4"><p className="font-semibold text-ink">Weekly schedule</p><p className="text-[13px] text-ink-3">Open {openDays} day{openDays === 1 ? '' : 's'} a week</p></div>
          <ul className="divide-y divide-line">
            {DAYS.map(d => (
              <li key={d} className={cx('flex flex-wrap items-center gap-4 px-5 py-3.5', !t[d].isOpen && 'bg-surface-2')}>
                <div className="flex w-36 items-center gap-3">
                  <Switch checked={t[d].isOpen} onChange={x => setDay(d, { isOpen: x })} />
                  <span className="text-sm font-medium text-ink">{d}{d === today && <span className="ml-1.5 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-text">TODAY</span>}</span>
                </div>
                {t[d].isOpen ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input type="time" value={t[d].openingTime} onChange={e => setDay(d, { openingTime: e.target.value })} className="h-9 rounded-lg border border-line bg-surface px-2.5 text-sm text-ink outline-none focus:border-brand" />
                    <span className="text-ink-3">to</span>
                    <input type="time" value={t[d].closingTime} onChange={e => setDay(d, { closingTime: e.target.value })} className="h-9 rounded-lg border border-line bg-surface px-2.5 text-sm text-ink outline-none focus:border-brand" />
                    {t[d].closingTime < t[d].openingTime && <span className="text-xs text-ink-3">(next day)</span>}
                    <IconButton icon={Copy} size="sm" label="Copy to all days" className="ml-auto" onClick={() => copyToAll(d)} />
                  </div>
                ) : <span className="flex-1 text-sm text-ink-3">Closed</span>}
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="This week" subtitle={`${v.Outlet} hours at a glance`} className="mb-3" />
            <div className="space-y-1.5">
              {DAYS.map(d => (
                <div key={d} className="flex items-center gap-2 text-xs">
                  <span className="w-8 text-ink-3">{d.slice(0, 3)}</span>
                  <div className="relative h-4 flex-1 rounded bg-surface-3">
                    {t[d].isOpen && (() => {
                      const m = s => { const [h, mm] = s.split(':').map(Number); return h * 60 + mm; };
                      const a = m(t[d].openingTime);
                      const b = m(t[d].closingTime) <= a ? 1440 : m(t[d].closingTime);
                      return <div className="absolute inset-y-0 rounded bg-brand/70" style={{ left: `${(a / 1440) * 100}%`, width: `${((b - a) / 1440) * 100}%` }} title={`${hhmm(t[d].openingTime)} – ${hhmm(t[d].closingTime)}`} />;
                    })()}
                  </div>
                </div>
              ))}
              <div className="flex justify-between pl-10 text-[10px] text-ink-3"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>12am</span></div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Holidays" subtitle="Closed for the whole day" icon={CalendarOff} className="mb-3" />
            <div className="flex gap-2">
              <input type="date" value={newDay} min={ymd()} onChange={e => setNewDay(e.target.value)} className="h-9 flex-1 rounded-lg border border-line bg-surface px-2.5 text-sm text-ink outline-none focus:border-brand" />
              <Button size="sm" icon={Plus} disabled={!newDay || holidays.includes(newDay)} onClick={() => { setHolidays(h => [...h, newDay].sort()); setNewDay(''); setDirty(true); }}>Add</Button>
            </div>
            <ul className="mt-3 space-y-1.5">
              {holidays.map(h => (
                <li key={h} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-1.5 text-sm text-ink-2">{date(h)}<IconButton size="sm" icon={Trash2} label="Remove" onClick={() => { setHolidays(x => x.filter(y => y !== h)); setDirty(true); }} /></li>
              ))}
              {!holidays.length && <li className="text-[13px] text-ink-3">No holidays planned.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
