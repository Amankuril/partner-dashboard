import { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { AlertCircle, Check, ChevronDown, Inbox, Loader2, X } from 'lucide-react';

export const cx = clsx;

// ---------- Button ----------

const BTN = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover shadow-sm',
  secondary: 'bg-surface text-ink border border-line-input hover:bg-surface-2 hover:border-line-strong shadow-sm',
  ghost: 'text-ink-2 hover:bg-surface-3 hover:text-ink',
  soft: 'bg-brand-soft text-brand-text hover:brightness-95',
  danger: 'bg-danger text-white hover:brightness-110 shadow-sm',
  'danger-soft': 'bg-danger-soft text-danger hover:brightness-95',
};
const SIZE = { xs: 'h-7 px-2.5 text-xs gap-1', sm: 'h-8 px-3 text-[13px] gap-1.5', md: 'h-9.5 px-4 text-sm gap-2', lg: 'h-11 px-5 text-[15px] gap-2' };

export const Button = forwardRef(function Button({ variant = 'primary', size = 'md', loading, icon: Icon, iconRight: IconRight, className, children, disabled, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cx('inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none select-none', BTN[variant], SIZE[size], className)}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon ? <Icon className={size === 'xs' ? 'size-3.5' : 'size-4'} strokeWidth={2} /> : null}
      {children}
      {IconRight && !loading ? <IconRight className="size-4" /> : null}
    </button>
  );
});

export function IconButton({ icon: Icon, label, className, size = 'md', active, ...rest }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cx('inline-flex items-center justify-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-ink transition-colors disabled:opacity-40', size === 'sm' ? 'size-7' : 'size-9', active && 'bg-surface-3 text-ink', className)}
      {...rest}
    >
      <Icon className={size === 'sm' ? 'size-4' : 'size-[18px]'} />
    </button>
  );
}

// ---------- form fields ----------

export function Label({ children, required, htmlFor, hint }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-medium text-ink-2">
      <span>{children}{required && <span className="ml-0.5 text-danger">*</span>}</span>
      {hint && <span className="text-xs font-normal text-ink-3">{hint}</span>}
    </label>
  );
}

export function FieldError({ children }) {
  if (!children) return null;
  return <p className="mt-1.5 flex items-center gap-1 text-xs text-danger"><AlertCircle className="size-3.5 shrink-0" />{children}</p>;
}

const inputCls = (error, extra) =>
  cx('w-full rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-ink-3 transition-colors outline-none',
    'focus:border-brand focus:ring-3 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-ink-3',
    error ? 'border-danger' : 'border-line-input hover:border-line-strong', extra);

/** A labelled input. `filter` cleans what is typed (see lib/validate KIND). */
export function Field({ label, required, error, hint, help, filter, onChange, className, prefix, suffix, multiline, rows = 3, ...rest }) {
  const id = useId();
  const change = e => onChange?.(filter ? filter(e.target.value) : e.target.value);
  return (
    <div className={className}>
      {label && <Label htmlFor={id} required={required} hint={hint}>{label}</Label>}
      {multiline ? (
        <textarea id={id} rows={rows} className={inputCls(error, 'py-2.5 resize-y min-h-20')} onChange={change} {...rest} />
      ) : (
        <div className="relative flex items-center">
          {prefix && <span className="pointer-events-none absolute left-3 text-sm text-ink-3">{prefix}</span>}
          <input id={id} className={inputCls(error, cx('h-9.5', prefix && 'pl-11', suffix && 'pr-12'))} onChange={change} {...rest} />
          {suffix && <span className="pointer-events-none absolute right-3 text-sm text-ink-3">{suffix}</span>}
        </div>
      )}
      {help && !error && <p className="mt-1.5 text-xs text-ink-3">{help}</p>}
      <FieldError>{error}</FieldError>
    </div>
  );
}

export function Select({ label, required, error, options, value, onChange, placeholder, className, help, ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <Label htmlFor={id} required={required}>{label}</Label>}
      <div className="relative">
        <select id={id} value={value ?? ''} onChange={e => onChange?.(e.target.value)} className={inputCls(error, 'h-9.5 appearance-none pr-9 cursor-pointer')} {...rest}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map(o => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      </div>
      {help && !error && <p className="mt-1.5 text-xs text-ink-3">{help}</p>}
      <FieldError>{error}</FieldError>
    </div>
  );
}

export function Switch({ checked, onChange, disabled, size = 'md', label }) {
  const big = size === 'md';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cx('relative inline-flex shrink-0 items-center rounded-full transition-colors disabled:opacity-50', big ? 'h-6 w-11' : 'h-5 w-9', checked ? 'bg-brand' : 'bg-line-strong')}
    >
      <span className={cx('inline-block rounded-full bg-white shadow transition-transform', big ? 'size-5' : 'size-4', checked ? (big ? 'translate-x-5.5' : 'translate-x-4.5') : 'translate-x-0.5')} />
    </button>
  );
}

export function Checkbox({ checked, onChange, label, description, disabled }) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-2.5 text-sm', disabled && 'opacity-50 pointer-events-none')}>
      <span className={cx('mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded border transition-colors', checked ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface')}>
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <input type="checkbox" className="sr-only" checked={!!checked} onChange={e => onChange?.(e.target.checked)} />
      <span>
        <span className="text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-ink-3">{description}</span>}
      </span>
    </label>
  );
}

/** A selectable pill (cuisines, days, store types). */
export function Chip({ on, onClick, children, icon: Icon, size = 'md' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!on}
      className={cx('inline-flex items-center gap-1.5 rounded-full border font-medium transition-colors',
        size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8.5 px-3.5 text-[13px]',
        on ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink')}
    >
      {on ? <Check className="size-3.5" strokeWidth={2.5} /> : Icon ? <Icon className="size-3.5" /> : null}
      {children}
    </button>
  );
}

/** Two to five options side by side (Savings / Current, Veg / Non-veg). */
export function Segmented({ value, onChange, options, size = 'md', className }) {
  return (
    <div className={cx('no-scrollbar inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-surface-2 p-0.5', className)}>
      {options.map(o => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return (
          <button key={v} type="button" onClick={() => onChange(v)}
            className={cx('shrink-0 whitespace-nowrap rounded-md font-medium transition-all', size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3.5 text-[13px]', value === v ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink')}>
            {l}
          </button>
        );
      })}
    </div>
  );
}

// ---------- surfaces ----------

export function Card({ className, children, padded = true, ...rest }) {
  return <div className={cx('rounded-xl border border-line bg-surface shadow-[var(--shadow-sm)]', padded && 'p-5', className)} {...rest}>{children}</div>;
}

export function CardHeader({ title, subtitle, icon: Icon, action, className }) {
  return (
    <div className={cx('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
        {Icon && <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text"><Icon className="size-4" /></span>}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="max-w-full shrink-0">{action}</div>}
    </div>
  );
}

/** A titled block of a long form, with the fields in a 2-column grid. */
export function FormSection({ title, subtitle, icon, children, className, cols = 2 }) {
  return (
    <Card className={className}>
      <CardHeader title={title} subtitle={subtitle} icon={icon} />
      <div className={cx('grid gap-4', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-3')}>{children}</div>
    </Card>
  );
}

export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6 sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-ink sm:text-[22px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-3">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const BADGE = {
  neutral: 'bg-surface-3 text-ink-2',
  brand: 'bg-brand-soft text-brand-text',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
};

export function Badge({ tone = 'neutral', children, dot, className }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', BADGE[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Veg / non-veg mark, as on Indian menus. */
export function VegMark({ type }) {
  const veg = type !== 'Non-Veg' && type !== 'Egg';
  const color = veg ? 'border-green-600 text-green-600' : type === 'Egg' ? 'border-amber-500 text-amber-500' : 'border-red-600 text-red-600';
  return (
    <span title={type} className={cx('inline-flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]', color)}>
      <span className="size-1.5 rounded-full bg-current" />
    </span>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('no-scrollbar flex gap-1 overflow-x-auto border-b border-line', className)}>
      {tabs.map(t => (
        <button key={t.value} type="button" onClick={() => onChange(t.value)}
          className={cx('relative -mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1 text-sm font-medium transition-colors',
            value === t.value ? 'border-brand text-ink' : 'border-transparent text-ink-3 hover:text-ink')}>
          {t.icon && <t.icon className="size-4" />}
          {t.label}
          {t.count !== undefined && (
            <span className={cx('min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold tnum', value === t.value ? 'bg-brand text-on-brand' : 'bg-surface-3 text-ink-3')}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon = Inbox, title, children, action, className }) {
  return (
    <div className={cx('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <div className="relative mb-4">
        <div className="bg-grid absolute -inset-6 rounded-full opacity-80 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
        <span className="relative flex size-12 items-center justify-center rounded-xl border border-line bg-surface text-ink-3 shadow-sm"><Icon className="size-5.5" /></span>
      </div>
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-3">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-md bg-surface-3', className)} />;
}

export function Spinner({ className }) {
  return <Loader2 className={cx('size-5 animate-spin text-ink-3', className)} />;
}

export function PageLoader() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <Card className="border-danger/30">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" />
        <div className="flex-1">
          <p className="font-medium text-ink">Could not load this page</p>
          <p className="mt-1 text-sm text-ink-3">{error?.message}</p>
        </div>
        {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
      </div>
    </Card>
  );
}

export function Alert({ tone = 'info', icon: Icon = AlertCircle, title, children, action, className }) {
  return (
    <div className={cx('flex items-start gap-3 rounded-xl border px-4 py-3', BADGE[tone], 'border-current/15', className)}>
      <Icon className="mt-0.5 size-4.5 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="mt-0.5 text-[13px] opacity-90">{children}</div>}
      </div>
      {action}
    </div>
  );
}

// ---------- overlays ----------

const overlays = []; // open modals and drawers, the top one last
let pageOverflow = '';

/** Escape closes the top overlay only, and the page behind scrolls again once the last one is gone. */
function useOverlay(open, onClose) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return undefined;
    const me = {};
    if (!overlays.length) {
      pageOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    overlays.push(me);
    const on = e => { if (e.key === 'Escape' && overlays.at(-1) === me) close.current?.(); };
    window.addEventListener('keydown', on);
    return () => {
      window.removeEventListener('keydown', on);
      overlays.splice(overlays.indexOf(me), 1);
      if (!overlays.length) document.body.style.overflow = pageOverflow;
    };
  }, [open]);
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useOverlay(open, onClose);
  if (!open) return null;
  const w = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={cx('animate-in relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-line bg-surface shadow-pop sm:max-h-[90vh] sm:rounded-2xl', w)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** A panel that slides in from the right: the desktop home for item and order forms. */
export function Drawer({ open, onClose, title, subtitle, children, footer, width = 'max-w-xl' }) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="print-sheet fixed inset-0 z-50 flex justify-end">
      <div className="print-hide absolute inset-0 bg-black/35 backdrop-blur-[1px]" onClick={onClose} />
      <aside role="dialog" aria-modal="true" className={cx('animate-slide relative flex h-full max-h-dvh w-full flex-col border-l border-line bg-surface shadow-pop', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
        {footer && <div className="print-hide flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}

/**
 * "Are you sure?" with an optional reason box (`suggestions` fill it with one click). Calls onConfirm(reason) and closes;
 * if that throws, the error is shown here and the dialog stays open.
 */
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', tone = 'danger', reason, reasonLabel = 'Reason', reasonPlaceholder, suggestions = [] }) {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  useEffect(() => { if (open) setText(''); }, [open]);
  const go = async () => {
    setBusy(true);
    try { await onConfirm(text); onClose(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={busy} disabled={reason && text.trim().length < 3} onClick={go}>{confirmLabel}</Button></>}>
      {message && <p className="text-sm leading-relaxed text-ink-2">{message}</p>}
      {reason && suggestions.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{suggestions.map(s => <Chip key={s} size="sm" on={text === s} onClick={() => setText(s)}>{s}</Chip>)}</div>}
      {reason && <Field className="mt-4" label={reasonLabel} multiline value={text} onChange={setText} placeholder={reasonPlaceholder} />}
    </Modal>
  );
}

// ---------- data display ----------

/** A KPI tile. `delta` is a % change (shown green up / red down); `invert` flips which direction is good. */
export function Stat({ label, value, sub, icon: Icon, delta, invert, tone = 'brand', className }) {
  const up = Number(delta) > 0;
  const good = invert ? !up : up;
  return (
    <Card className={cx('relative overflow-hidden', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-3">{label}</p>
        {Icon && <span className={cx('flex size-8 items-center justify-center rounded-lg', BADGE[tone])}><Icon className="size-4" /></span>}
      </div>
      <p className="font-display mt-2 text-[22px] font-bold leading-none text-ink tnum sm:text-[26px]">{value}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {delta !== undefined && delta !== null && Number(delta) !== 0 && (
          <span className={cx('rounded-md px-1.5 py-0.5 font-semibold tnum', good ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{up ? '▲' : '▼'} {Math.abs(Number(delta))}%</span>
        )}
        {sub && <span className="text-ink-3">{sub}</span>}
      </div>
    </Card>
  );
}

export function Table({ columns, rows, rowKey = r => r.id || r._id, onRowClick, empty, className, dense }) {
  return (
    <div className={cx('overflow-x-auto overscroll-x-contain', className)}>
      <table className="w-full min-w-[600px] text-left text-sm md:min-w-0">
        <thead>
          <tr className="border-b border-line bg-surface-2">
            {columns.map(c => (
              <th key={c.key} className={cx('px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-3 whitespace-nowrap', c.align === 'right' && 'text-right', c.className)}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)} onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={cx('border-b border-line last:border-0 transition-colors', onRowClick && 'cursor-pointer hover:bg-surface-2')}>
              {columns.map(c => (
                <td key={c.key} className={cx('px-4 text-ink-2', dense ? 'py-2' : 'py-3', c.align === 'right' && 'text-right tnum', c.className)}>{c.render ? c.render(r, i) : r[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && empty}
    </div>
  );
}

export function Avatar({ src, name, size = 36, className, rounded = 'rounded-lg' }) {
  const initials = String(name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return src ? (
    <img src={src} alt="" style={{ width: size, height: size }} className={cx('shrink-0 object-cover', rounded, className)} />
  ) : (
    <span style={{ width: size, height: size, fontSize: size * 0.38 }} className={cx('flex shrink-0 items-center justify-center bg-brand-soft font-semibold text-brand-text', rounded, className)}>{initials}</span>
  );
}

export function Progress({ value, tone = 'brand', className }) {
  const bg = { brand: 'bg-brand', warning: 'bg-warning', danger: 'bg-danger', success: 'bg-success' }[tone];
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}>
      <div className={cx('h-full rounded-full transition-all', bg)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function KeyValue({ items, className }) {
  return (
    <dl className={cx('grid gap-x-6 gap-y-3 sm:grid-cols-2', className)}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-ink-3">{k}</dt>
          <dd className="mt-0.5 truncate text-sm font-medium text-ink">{v || <span className="text-ink-3">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
