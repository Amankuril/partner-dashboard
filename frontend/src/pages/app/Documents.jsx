import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Camera, CheckCircle2, CreditCard, ExternalLink, FileText, Receipt, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useVocab } from '../../lib/vocab';
import { date } from '../../lib/format';
import { KIND } from '../../lib/validate';
import { Alert, Badge, Button, Card, CardHeader, ErrorState, Field, PageHeader, PageLoader, Segmented } from '../../components/ui';
import { ImageUpload } from '../../components/ui/ImageUpload';

function DocView({ label, url }) {
  if (!url) return <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface-2 text-xs text-ink-3">No {label.toLowerCase()} on file</div>;
  const pdf = /\.pdf/i.test(url);
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group relative block aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface-2">
      {pdf ? <span className="flex h-full flex-col items-center justify-center gap-2 text-ink-3"><FileText className="size-8" />PDF</span> : <img src={url} alt={label} className="h-full w-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1.5 text-xs text-white reveal-on-hover opacity-0 transition-opacity group-hover:opacity-100"><ExternalLink className="size-3" />Open</span>
    </a>
  );
}

/** PAN, GST and FSSAI on file, with a way to replace them. */
export default function Documents() {
  const v = useVocab();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const load = async () => { try { const d = await api('/documents'); setData(d); setF(d.values); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const val = data.values;
  const set = (k, x) => { setF(p => ({ ...p, [k]: x })); setErrors(p => ({ ...p, [k]: undefined })); };
  const save = async () => {
    setBusy(true);
    try {
      const d = await api('/documents', { method: 'PUT', body: f });
      setData(d);
      setF(d.values);
      setEdit(false);
      toast.success('Documents updated');
    } catch (e) { if (e.fields) setErrors(e.fields); toast.error(e.message); } finally { setBusy(false); }
  };
  const fssaiDays = data.fssaiExpiresInDays;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Documents" subtitle={`The licences and tax documents of your business. Last updated ${date(data.updatedAt)}.`}
        actions={edit ? <><Button variant="secondary" onClick={() => { setEdit(false); setF(data.values); setErrors({}); }}>Cancel</Button><Button loading={busy} onClick={save}>Save documents</Button></> : <Button onClick={() => setEdit(true)}>Update documents</Button>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        {[
          ['PAN', val.panNumber, !!val.panNumber],
          ['GST', val.gstRegistered ? val.gstNumber : 'Not registered', val.gstRegistered],
          ['FSSAI', val.fssaiNumber || 'Not on file', !!val.fssaiNumber],
        ].map(([k, n, ok]) => (
          <Card key={k} className="flex items-center gap-3 p-4">
            <span className={`flex size-10 items-center justify-center rounded-xl ${ok ? 'bg-success-soft text-success' : 'bg-surface-3 text-ink-3'}`}>{ok ? <CheckCircle2 className="size-5" /> : <ShieldCheck className="size-5" />}</span>
            <div className="min-w-0"><p className="text-xs text-ink-3">{k}</p><p className="truncate font-mono text-sm font-semibold text-ink">{n}</p></div>
            {ok && <Badge tone="success" className="ml-auto">Verified</Badge>}
          </Card>
        ))}
      </div>
      {fssaiDays != null && fssaiDays <= 60 && (
        <Alert tone={fssaiDays <= 0 ? 'danger' : 'warning'} icon={AlertTriangle} className="mb-5" title={fssaiDays <= 0 ? 'Your FSSAI licence has expired' : `Your FSSAI licence expires in ${fssaiDays} days`}>Renew it and upload the new licence to keep selling food.</Alert>
      )}

      <div className="space-y-5">
        <Card>
          <CardHeader icon={CreditCard} title="PAN card" subtitle="Of the business or its owner." />
          {edit ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
              <div className="grid content-start gap-4"><Field label="PAN number" value={f.panNumber} filter={KIND.pan} onChange={x => set('panNumber', x)} error={errors.panNumber} /><Field label="Name on PAN" value={f.nameOnPan} onChange={x => set('nameOnPan', x)} /></div>
              <ImageUpload pdf label="PAN photo" value={f.panImage} onChange={x => set('panImage', x)} error={errors.panImage} />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]"><dl className="space-y-3 text-sm"><div><dt className="text-xs text-ink-3">PAN number</dt><dd className="font-mono font-semibold text-ink">{val.panNumber || '—'}</dd></div><div><dt className="text-xs text-ink-3">Name on PAN</dt><dd className="font-medium text-ink">{val.nameOnPan || '—'}</dd></div></dl><DocView label="PAN" url={val.panImage} /></div>
          )}
        </Card>
        <Card>
          <CardHeader icon={Receipt} title="GST certificate" subtitle="Only if the business is GST registered." action={edit && <Segmented size="sm" value={f.gstRegistered ? 'yes' : 'no'} onChange={x => set('gstRegistered', x === 'yes')} options={[{ value: 'yes', label: 'Registered' }, { value: 'no', label: 'Not registered' }]} />} />
          {edit ? (f.gstRegistered ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]"><Field label="GST number" value={f.gstNumber} filter={KIND.gst} onChange={x => set('gstNumber', x)} error={errors.gstNumber} placeholder="22ABCDE1234F1Z5" /><ImageUpload pdf label="GST certificate" value={f.gstImage} onChange={x => set('gstImage', x)} /></div>
          ) : <p className="text-sm text-ink-3">Not registered for GST.</p>) : val.gstRegistered ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]"><div><p className="text-xs text-ink-3">GSTIN</p><p className="font-mono font-semibold text-ink">{val.gstNumber}</p></div><DocView label="GST certificate" url={val.gstImage} /></div>
          ) : <p className="text-sm text-ink-3">Not registered for GST. Add your GSTIN here if you register later.</p>}
        </Card>
        <Card>
          <CardHeader icon={ShieldCheck} title="FSSAI licence" subtitle="The food licence of the business." />
          {edit ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
              <div className="grid content-start gap-4"><Field label="FSSAI number (14 digits)" value={f.fssaiNumber} filter={KIND.fssai} onChange={x => set('fssaiNumber', x)} error={errors.fssaiNumber} /><Field label="Expiry date" type="date" value={f.fssaiExpiry} onChange={x => set('fssaiExpiry', x)} error={errors.fssaiExpiry} /></div>
              <ImageUpload pdf label="FSSAI licence" value={f.fssaiImage} onChange={x => set('fssaiImage', x)} error={errors.fssaiImage} />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]"><dl className="space-y-3 text-sm"><div><dt className="text-xs text-ink-3">Licence number</dt><dd className="font-mono font-semibold text-ink">{val.fssaiNumber || '—'}</dd></div><div><dt className="text-xs text-ink-3">Valid until</dt><dd className="font-medium text-ink">{val.fssaiExpiry ? date(val.fssaiExpiry) : '—'}</dd></div></dl><DocView label="FSSAI" url={val.fssaiImage} /></div>
          )}
        </Card>
        {v.isQc && (
          <Card>
            <CardHeader icon={Camera} title="Shop photos" subtitle="Used by our team and delivery partners to recognise your shop." />
            <div className="grid gap-4 sm:grid-cols-3">
              {[['storeFrontImage', 'Shop front'], ['storeInsideImage', 'Inside the shop'], ['storeSignboardImage', 'Signboard']].map(([k, l]) => (edit ? <ImageUpload key={k} label={l} value={f[k]} onChange={x => set(k, x)} /> : <div key={k}><p className="mb-1.5 text-[13px] font-medium text-ink-2">{l}</p><DocView label={l} url={val[k]} /></div>))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
