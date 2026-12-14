import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, ImagePlus, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { uploadFile } from '../../api/client';
import { FieldError, Label, cx } from './index';

const ACCEPT = 'image/jpeg,image/png,image/webp';
const isPdf = url => /\.pdf($|\?)/i.test(url || '');

async function send(file, uploader, pdf) {
  const ok = file.type.startsWith('image/') || (pdf && file.type === 'application/pdf');
  if (!ok) throw new Error(pdf ? 'Choose a JPG, PNG, WEBP or PDF file.' : 'Choose a JPG, PNG or WEBP image.');
  if (file.size > 8 * 1024 * 1024) throw new Error('The file is larger than 8 MB.');
  return (uploader || uploadFile)(file);
}

/** One photo: drop or pick a file; it is uploaded at once and `onChange(url)` receives the stored link. */
export function ImageUpload({ label, required, value, onChange, error, uploader, hint, pdf = false, className, aspect = 'aspect-[4/3]' }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const pick = async file => {
    if (!file) return;
    setBusy(true);
    try { onChange(await send(file, uploader, pdf)); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className={className}>
      {label && <Label required={required} hint={hint}>{label}</Label>}
      <div
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        className={cx('group relative overflow-hidden rounded-xl border border-dashed transition-colors', aspect, aspect === 'aspect-square' && 'max-w-[168px] sm:max-w-none',
          error ? 'border-danger bg-danger-soft/40' : drag ? 'border-brand bg-brand-soft' : 'border-line-strong bg-surface-2 hover:border-brand/60')}
      >
        {value ? (
          <>
            {isPdf(value) ? (
              <a href={value} target="_blank" rel="noreferrer" className="flex h-full flex-col items-center justify-center gap-2 text-ink-2"><FileText className="size-8" /><span className="text-xs">PDF document</span></a>
            ) : (
              <img src={value} alt="" className="h-full w-full object-cover" />
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2 reveal-on-hover opacity-0 transition-opacity group-hover:opacity-100">
              <button type="button" onClick={() => input.current?.click()} className="flex items-center gap-1 rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-gray-900"><RefreshCw className="size-3" />Replace</button>
              {!required && <button type="button" onClick={() => onChange('')} className="flex items-center gap-1 rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-red-700"><Trash2 className="size-3" />Remove</button>}
            </div>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-center">
            <span className="flex size-9 items-center justify-center rounded-full bg-surface text-ink-3 shadow-sm"><ImagePlus className="size-4.5" /></span>
            <span className="text-xs font-medium text-ink-2">Click or drop {pdf ? 'a photo or PDF' : 'a photo'}</span>
            <span className="text-[11px] text-ink-3">{pdf ? 'JPG, PNG, PDF' : 'JPG, PNG, WEBP'} · up to 8 MB</span>
          </button>
        )}
        {busy && <div className="absolute inset-0 flex items-center justify-center bg-surface/70"><Loader2 className="size-6 animate-spin text-brand" /></div>}
      </div>
      <input ref={input} type="file" hidden accept={pdf ? `${ACCEPT},application/pdf` : ACCEPT} onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** Several photos in a row of squares (outlet photos, gallery). The first is the cover. */
export function MultiImageUpload({ label, values = [], onChange, max = 6, uploader, hint, error }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const add = async files => {
    const list = Array.from(files || []).slice(0, max - values.length);
    if (!list.length) return;
    setBusy(true);
    try {
      const urls = [];
      for (const f of list) urls.push(await send(f, uploader));
      onChange([...values, ...urls]);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div>
      {label && <Label hint={hint || `${values.length}/${max}`}>{label}</Label>}
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
        {values.map((url, i) => (
          <div key={url + i} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
            <img src={url} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-[10px] font-medium text-white">Cover</span>}
            <button type="button" onClick={() => onChange(values.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-md bg-white/90 p-1 text-red-700 reveal-on-hover opacity-0 transition-opacity group-hover:opacity-100" aria-label="Remove photo">
              <Trash2 className="size-3" />
            </button>
          </div>
        ))}
        {values.length < max && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong bg-surface-2 text-ink-3 hover:border-brand/60 hover:text-brand-text">
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
            <span className="text-[11px]">Add</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" hidden multiple accept={ACCEPT} onChange={e => { add(e.target.files); e.target.value = ''; }} />
      <FieldError>{error}</FieldError>
    </div>
  );
}
