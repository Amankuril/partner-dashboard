import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronDown, Clock, LifeBuoy, Mail, MessageSquarePlus, Phone, Send, X } from 'lucide-react';
import { api } from '../../api/client';
import { dateTime, timeAgo, titleCase } from '../../lib/format';
import { Badge, Button, Card, CardHeader, Drawer, Empty, ErrorState, Field, PageHeader, PageLoader, Segmented, Select, Spinner, Table, cx } from '../../components/ui';

const STATUS = { open: ['Open', 'info'], 'in-progress': ['In progress', 'warning'], resolved: ['Resolved', 'success'], closed: ['Closed', 'neutral'] };
const CATEGORIES = ['orders', 'payments', 'menu', 'account', 'technical', 'general'].map(c => ({ value: c, label: titleCase(c) }));

function NewTicket({ onClose, onCreated }) {
  const [f, setF] = useState({ subject: '', category: 'orders', priority: 'medium', orderRef: '', description: '' });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));
  const submit = async () => {
    setBusy(true);
    try { const d = await api('/support/tickets', { method: 'POST', body: f }); toast.success(`Ticket ${d.ticket.ticketId} created`); onCreated(d.ticket); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Drawer open onClose={onClose} title="Raise a ticket" subtitle="Our partner team replies within 24 hours."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} icon={Send} onClick={submit}>Submit</Button></>}>
      <div className="space-y-4">
        <Field label="Subject" required value={f.subject} onChange={v => set('subject', v)} placeholder="e.g. Payment for 12 Dec not received" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Topic" value={f.category} onChange={v => set('category', v)} options={CATEGORIES} />
          <div><p className="mb-1.5 text-[13px] font-medium text-ink">Priority</p><Segmented value={f.priority} onChange={v => set('priority', v)} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} /></div>
        </div>
        <Field label="Order number" hint="Optional" value={f.orderRef} onChange={v => set('orderRef', v)} placeholder="e.g. ORD-1A2B3C" />
        <Field label="What happened?" required multiline rows={6} value={f.description} onChange={v => set('description', v)} placeholder="Tell us what went wrong and what you expected." />
      </div>
    </Drawer>
  );
}

function Thread({ id, onClose, onChanged }) {
  const [t, setT] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { api(`/support/tickets/${id}`).then(d => setT(d.ticket)).catch(e => { toast.error(e.message); onClose(); }); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [t?.messages?.length]);
  const send = async () => {
    setBusy(true);
    try { const d = await api(`/support/tickets/${id}/messages`, { method: 'POST', body: { text } }); setT(d.ticket); setText(''); onChanged(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const close = async () => { try { const d = await api(`/support/tickets/${id}/close`, { method: 'PATCH' }); setT(d.ticket); onChanged(); toast.success('Ticket closed'); } catch (e) { toast.error(e.message); } };
  return (
    <Drawer open onClose={onClose} width="max-w-2xl" title={t ? t.subject : 'Ticket'} subtitle={t ? `${t.ticketId} · ${titleCase(t.category)}${t.orderRef ? ` · ${t.orderRef}` : ''}` : ''}
      footer={t && t.status !== 'closed' ? (
        <div className="flex w-full items-end gap-2">
          <Field className="flex-1" multiline rows={2} value={text} onChange={setText} placeholder="Write a reply…" />
          <Button loading={busy} disabled={!text.trim()} icon={Send} onClick={send}>Send</Button>
        </div>
      ) : null}>
      {!t ? <div className="flex justify-center py-16"><Spinner /></div> : (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <Badge tone={STATUS[t.status][1]} dot>{STATUS[t.status][0]}</Badge>
            {t.status !== 'closed' && <Button size="sm" variant="ghost" icon={X} onClick={close}>Close ticket</Button>}
          </div>
          <div className="space-y-3">
            {t.messages.map((m, i) => (
              <div key={i} className={cx('flex', m.from === 'partner' ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[80%] rounded-2xl px-4 py-2.5 text-sm', m.from === 'partner' ? 'rounded-br-md bg-brand text-on-brand' : 'rounded-bl-md bg-surface-2 text-ink')}>
                  {m.from === 'support' && <p className="mb-0.5 text-xs font-semibold text-brand-text">Partner support</p>}
                  <p className="whitespace-pre-line">{m.text}</p>
                  <p className={cx('mt-1 text-[11px]', m.from === 'partner' ? 'text-on-brand/70' : 'text-ink-3')}>{dateTime(m.at)}</p>
                </div>
              </div>
            ))}
            {t.status === 'closed' && <p className="pt-2 text-center text-xs text-ink-3">This ticket is closed. Raise a new one if you still need help.</p>}
            <div ref={end} />
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default function Support() {
  const [params, setParams] = useSearchParams();
  const [faq, setFaq] = useState(null);
  const [tickets, setTickets] = useState(null);
  const [status, setStatus] = useState('all');
  const [openFaq, setOpenFaq] = useState(0);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const thread = params.get('ticket');
  const load = async () => {
    try { const [f, t] = await Promise.all([faq ? null : api('/support/faqs'), api(`/support/tickets?status=${status}`)]); if (f) setFaq(f); setTickets(t.tickets); setError(null); } catch (e) { setError(e); }
  };
  useEffect(() => { load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!faq || !tickets) return <PageLoader />;
  return (
    <div>
      <PageHeader title="Help & Support" subtitle="Answers to common questions, or talk to our partner team." actions={<Button icon={MessageSquarePlus} onClick={() => setCreating(true)}>Raise a ticket</Button>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 pb-3 sm:p-5 sm:pb-3">
              <CardHeader className="mb-0" title="Your tickets" icon={LifeBuoy} />
              <Segmented size="sm" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} />
            </div>
            <Table rows={tickets} onRowClick={t => setParams({ ticket: t._id })}
              empty={<Empty icon={LifeBuoy} title="No tickets" action={<Button size="sm" variant="secondary" onClick={() => setCreating(true)}>Raise a ticket</Button>}>Stuck with something? Raise a ticket and we will help.</Empty>}
              columns={[
                { key: 'id', label: 'Ticket', render: t => <div><p className="font-medium text-ink">{t.subject}</p><p className="font-mono text-[11px] text-ink-3">{t.ticketId}</p></div> },
                { key: 'c', label: 'Topic', render: t => titleCase(t.category) },
                { key: 'p', label: 'Priority', render: t => <Badge tone={t.priority === 'high' ? 'danger' : t.priority === 'medium' ? 'warning' : 'neutral'}>{titleCase(t.priority)}</Badge> },
                { key: 'u', label: 'Updated', render: t => timeAgo(t.updatedAt) },
                { key: 's', label: 'Status', align: 'right', render: t => <Badge tone={STATUS[t.status][1]} dot>{STATUS[t.status][0]}</Badge> },
              ]} />
          </Card>
          <Card>
            <CardHeader title="Frequently asked questions" />
            <div className="divide-y divide-line rounded-xl border border-line">
              {faq.faqs.map((x, i) => (
                <div key={x.q}>
                  <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-medium text-ink hover:bg-surface-2">
                    {x.q}<ChevronDown className={cx('size-4 shrink-0 text-ink-3 transition-transform', openFaq === i && 'rotate-180')} />
                  </button>
                  {openFaq === i && <p className="px-4 pb-4 text-sm leading-relaxed text-ink-2">{x.a}</p>}
                </div>
              ))}
            </div>
          </Card>
        </div>
        <Card className="self-start">
          <CardHeader title="Contact us" subtitle="Partner support team" />
          <ul className="space-y-3 text-sm">
            <li><a href={`tel:${faq.contact.phone}`} className="flex items-center gap-3 rounded-xl border border-line p-3.5 hover:bg-surface-2"><span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-text"><Phone className="size-4" /></span><span><span className="block font-medium text-ink">{faq.contact.phone}</span><span className="text-xs text-ink-3">Toll free</span></span></a></li>
            <li><a href={`mailto:${faq.contact.email}`} className="flex items-center gap-3 rounded-xl border border-line p-3.5 hover:bg-surface-2"><span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-text"><Mail className="size-4" /></span><span><span className="block font-medium text-ink">{faq.contact.email}</span><span className="text-xs text-ink-3">Email</span></span></a></li>
            <li className="flex items-center gap-3 p-3.5 text-ink-2"><Clock className="size-4 text-ink-3" />{faq.contact.hours}</li>
          </ul>
        </Card>
      </div>
      {creating && <NewTicket onClose={() => setCreating(false)} onCreated={t => { setCreating(false); load(); setParams({ ticket: t._id }); }} />}
      {thread && <Thread id={thread} onClose={() => setParams({})} onChanged={load} />}
    </div>
  );
}
