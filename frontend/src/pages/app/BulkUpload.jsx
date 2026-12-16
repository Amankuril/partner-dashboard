import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, FileUp, Loader2, UploadCloud, XCircle } from 'lucide-react';
import { api, download } from '../../api/client';
import { useVocab } from '../../lib/vocab';
import { Alert, Button, Card, CardHeader, PageHeader, Table, cx } from '../../components/ui';

/** Upload the whole menu / product list from a sheet: download the template, fill it, upload. All rows or none. */
export default function BulkUpload() {
  const v = useVocab();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState(null);

  const getTemplate = async format => {
    try { await download(`/catalog/bulk-upload/template?format=${format}`, `${v.isQc ? 'products' : 'menu'}-template.${format}`); } catch (e) { toast.error(e.message); }
  };
  const pick = f => {
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) return toast.error('Choose an .xlsx or .csv file.');
    setFile(f);
    setResult(null);
  };
  const upload = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const d = await api('/catalog/bulk-upload', { method: 'POST', form: fd });
      setResult(d);
      toast.success(`${d.created} added, ${d.updated} updated`);
      setFile(null);
    } catch (e) {
      if (e.status === 422) setResult({ applied: false, ...(e.details || {}), message: e.message });
      else toast.error(e.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`Upload ${v.isQc ? 'products' : 'menu'} from a sheet`} subtitle={`Add or update many ${v.items} at once. A row with the same name as an existing ${v.item} updates it; empty cells keep what is already there.`} />
      <div className="grid gap-5 lg:grid-cols-3">
        {[
          { n: 1, title: 'Download the template', body: `It has the right columns and two sample rows. Keep the header row.`, action: <div className="flex gap-2"><Button size="sm" icon={Download} onClick={() => getTemplate('xlsx')}>Excel (.xlsx)</Button><Button size="sm" variant="secondary" onClick={() => getTemplate('csv')}>CSV</Button></div> },
          { n: 2, title: 'Fill in your items', body: `One row per ${v.item}. New category names are created for you. Prices in rupees.` },
          { n: 3, title: 'Upload it here', body: 'Every row is checked first. If any row has a problem nothing is saved, and you see which rows to fix.' },
        ].map(s => (
          <Card key={s.n} className="relative overflow-hidden">
            <span className="font-display absolute -right-2 -top-6 text-[96px] font-extrabold leading-none text-surface-3">{s.n}</span>
            <div className="relative">
              <p className="font-semibold text-ink">{s.title}</p>
              <p className="mt-1 text-[13px] text-ink-3">{s.body}</p>
              {s.action && <div className="mt-4">{s.action}</div>}
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-5">
        <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
          className={cx('flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors', drag ? 'border-brand bg-brand-soft' : 'border-line-strong bg-surface-2')}>
          {file ? (
            <>
              <FileSpreadsheet className="size-10 text-brand" />
              <p className="mt-3 font-semibold text-ink">{file.name}</p>
              <p className="text-xs text-ink-3">{(file.size / 1024).toFixed(1)} KB</p>
              <div className="mt-5 flex gap-2">
                <Button icon={busy ? Loader2 : FileUp} loading={busy} onClick={upload}>Upload & apply</Button>
                <Button variant="secondary" onClick={() => setFile(null)}>Choose another</Button>
              </div>
            </>
          ) : (
            <>
              <span className="flex size-14 items-center justify-center rounded-2xl bg-surface text-ink-3 shadow-sm"><UploadCloud className="size-7" /></span>
              <p className="mt-4 font-semibold text-ink">Drop your filled sheet here</p>
              <p className="mt-1 text-[13px] text-ink-3">.xlsx or .csv, up to 5 MB and 1000 rows</p>
              <Button className="mt-5" variant="secondary" onClick={() => input.current?.click()}>Browse files</Button>
            </>
          )}
          <input ref={input} type="file" hidden accept=".xlsx,.csv" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </Card>

      {result && (
        <Card className="animate-in mt-5">
          {result.applied ? (
            <>
              <CardHeader icon={CheckCircle2} title="Sheet applied" subtitle="Your changes are live." action={<Link to="/menu"><Button size="sm" variant="secondary">View {v.menu}</Button></Link>} />
              <div className="grid grid-cols-3 gap-3">
                {[['Added', result.created, 'text-success'], ['Updated', result.updated, 'text-info'], ['New categories', result.categoriesCreated, 'text-ink']].map(([l, n, c]) => (
                  <div key={l} className="rounded-xl border border-line p-4"><p className={cx('font-display text-2xl font-bold', c)}>{n}</p><p className="text-xs text-ink-3">{l}</p></div>
                ))}
              </div>
              {result.warnings?.map(w => <Alert key={w} tone="warning" icon={AlertTriangle} className="mt-3">{w}</Alert>)}
            </>
          ) : (
            <>
              <CardHeader icon={XCircle} title="Nothing was saved" subtitle={result.message} />
              {result.errors?.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-line">
                  <Table dense rows={result.errors} rowKey={(r, i) => i} columns={[
                    { key: 'row', label: 'Row', render: r => <span className="font-mono">{r.row}</span> },
                    { key: 'name', label: 'Name' },
                    { key: 'error', label: 'Problem', render: r => <span className="text-danger">{r.error}</span> },
                  ]} />
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
