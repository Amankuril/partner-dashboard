import { Link } from 'react-router-dom';
import { Moon, ShieldCheck, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { IconButton } from '../ui';

export function Logo({ className = '', compact = false }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-on-brand shadow-sm">
        <svg viewBox="0 0 32 32" className="size-5"><path d="M10 23V9h6.5a5 5 0 0 1 0 10H13" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="font-display block text-[15px] font-bold text-ink">Partner Dashboard</span>
          <span className="block text-[11px] text-ink-3">Restaurant &amp; Grocery</span>
        </span>
      )}
    </span>
  );
}

/**
 * The sign-in / sign-up frame: a photo panel with the promise on the left, the form on a grid background on the right.
 * `aside` replaces the default panel content.
 */
export default function AuthLayout({ image, title, subtitle, points = [], children, wide = false, maxW = 'max-w-[440px]' }) {
  const { isDark, toggle } = useTheme();
  return (
    <div className="flex min-h-full">
      <aside className="relative hidden w-[42%] max-w-[620px] shrink-0 overflow-hidden lg:block">
        <img src={image} alt="" className="absolute inset-0 h-[108%] w-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur"><svg viewBox="0 0 32 32" className="size-5"><path d="M10 23V9h6.5a5 5 0 0 1 0 10H13" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            <span className="font-display text-[15px] font-bold">Partner Dashboard</span>
          </Link>
          <div>
            <h2 className="font-display max-w-md text-[34px] font-bold leading-[1.15]">{title}</h2>
            {subtitle && <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/80">{subtitle}</p>}
            {points.length > 0 && (
              <ul className="mt-7 grid max-w-md grid-cols-2 gap-3">
                {points.map(p => (
                  <li key={p} className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-[13px] backdrop-blur">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-300" />{p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
      <main className="relative flex min-w-0 flex-1 flex-col">
        <div className="bg-grid bg-grid-fade pointer-events-none absolute inset-0" />
        <header className="relative flex items-center justify-between px-6 py-5 lg:px-10">
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <span className="hidden lg:block" />
          <IconButton icon={isDark ? Sun : Moon} label="Switch theme" onClick={toggle} />
        </header>
        <div className={`relative mx-auto flex w-full flex-1 flex-col px-6 pb-12 lg:px-10 ${wide ? 'max-w-3xl' : `${maxW} justify-center`}`}>{children}</div>
      </main>
    </div>
  );
}
