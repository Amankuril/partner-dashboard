import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, KeyRound, Pencil, Phone } from 'lucide-react';
import AuthLayout from '../../components/layout/AuthLayout';
import { Alert, Button, Checkbox, FieldError, cx } from '../../components/ui';
import { onboarding, requestOtp, verifyOtp } from '../../api/onboarding';
import { useAuth } from '../../context/AuthContext';
import { RX } from '../../lib/validate';
import loginRestaurant from '../../assets/partner/login_restaurant.webp';
import loginGrocery from '../../assets/partner/login_grocery.webp';
import otpArt from '../../assets/partner/otp_common.webp';

const COPY = {
  restaurant: { title: 'Run your kitchen from one screen', subtitle: 'Accept orders, update your menu and track every rupee, across all your outlets.', image: loginRestaurant, noun: 'Restaurant' },
  grocery: { title: 'Your store, always stocked and selling', subtitle: 'Manage products and stock, handle returns and get paid every week.', image: loginGrocery, noun: 'Grocery' },
};

function OtpBoxes({ value, onChange, onComplete, error }) {
  const refs = useRef([]);
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');
  const set = (i, ch) => {
    const next = (value.slice(0, i) + ch + value.slice(i + 1)).replace(/\s/g, '').slice(0, 6);
    onChange(next);
    if (ch && i < 5) refs.current[i + 1]?.focus();
    if (next.length === 6) onComplete?.(next);
  };
  return (
    <div className="flex gap-2.5" onPaste={e => {
      const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
      if (t) { e.preventDefault(); onChange(t); refs.current[Math.min(t.length, 5)]?.focus(); if (t.length === 6) onComplete?.(t); }
    }}>
      {digits.map((d, i) => (
        <input key={i} ref={el => { refs.current[i] = el; }} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1} value={d.trim()} autoFocus={i === 0}
          aria-label={`Digit ${i + 1}`}
          onChange={e => set(i, e.target.value.replace(/\D/g, '').slice(-1))}
          onKeyDown={e => { if (e.key === 'Backspace' && !digits[i].trim() && i > 0) { refs.current[i - 1]?.focus(); onChange(value.slice(0, i - 1)); } }}
          className={cx('font-display h-13 w-full min-w-0 rounded-xl border bg-surface text-center text-xl font-bold text-ink outline-none transition-colors focus:border-brand focus:ring-3 focus:ring-brand/15', error ? 'border-danger' : 'border-line-strong')} />
      ))}
    </div>
  );
}

/** Phone number, then the code. A known number signs straight in; a new one goes on to the sign-up form. */
export default function Login() {
  const { type } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const { signIn } = useAuth();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [terms, setTerms] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return undefined;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!COPY[type]) return <Navigate to="/" replace />;
  const copy = COPY[type];

  const send = async e => {
    e?.preventDefault();
    if (!RX.mobile.test(phone)) return setError('Enter a valid 10-digit mobile number.');
    if (!terms) return setError('Accept the partner terms to continue.');
    setBusy(true);
    setError('');
    try {
      const d = await requestOtp(phone, type);
      setInfo(d);
      setStep('otp');
      setOtp('');
      setWait(30);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const verify = async (code = otp) => {
    if (code.length !== 6) return setError('Enter the 6-digit code.');
    setBusy(true);
    setError('');
    try {
      const d = await verifyOtp(phone, type, code);
      if (d.status === 'registered') {
        await signIn(d.token);
        toast.success(`Welcome back, ${d.partner.ownerName.split(' ')[0]}!`);
        nav(loc.state?.from || '/dashboard', { replace: true });
      } else {
        onboarding.set({ token: d.onboardingToken, phone, type, at: Date.now() });
        nav(`/register/${type}`);
      }
    } catch (err) { setError(err.message); setOtp(''); } finally { setBusy(false); }
  };

  return (
    <AuthLayout image={step === 'otp' ? otpArt : copy.image} title={copy.title} subtitle={copy.subtitle} points={['Instant activation', 'No admin wait', 'Bank-grade security', 'Free to join']}>
      <div className="animate-in" key={step}>
        <Link to="/" className="mb-8 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-3 hover:text-ink"><ArrowLeft className="size-4" />Change partner type</Link>
        <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand-text">{step === 'phone' ? <Phone className="size-5" /> : <KeyRound className="size-5" />}</span>
        {step === 'phone' ? (
          <form onSubmit={send}>
            <p className="text-sm font-medium text-brand-text">{copy.noun} partner</p>
            <h1 className="mt-1 text-[26px] font-bold text-ink">Sign in or create an account</h1>
            <p className="mt-2 text-sm text-ink-3">We will send a one-time code to verify your mobile number.</p>
            <label htmlFor="phone" className="mb-1.5 mt-7 block text-[13px] font-medium text-ink-2">Mobile number</label>
            <div className={cx('flex h-12 items-center overflow-hidden rounded-xl border bg-surface transition-colors focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15', error ? 'border-danger' : 'border-line-strong')}>
              <span className="flex h-full items-center border-r border-line bg-surface-2 px-3.5 text-sm font-medium text-ink-2">+91</span>
              <input id="phone" autoFocus inputMode="numeric" autoComplete="tel-national" value={phone} placeholder="98765 43210"
                onChange={e => { setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }}
                className="h-full flex-1 bg-transparent px-3.5 text-[15px] font-medium tracking-wide text-ink outline-none placeholder:font-normal placeholder:text-ink-3" />
            </div>
            <FieldError>{error}</FieldError>
            <div className="mt-5"><Checkbox checked={terms} onChange={setTerms} label={<>I agree to the <Link to="/legal/partner-terms" target="_blank" className="font-medium text-brand-text hover:underline">Partner Terms</Link> and <Link to="/legal/privacy-policy" target="_blank" className="font-medium text-brand-text hover:underline">Privacy Policy</Link></>} /></div>
            <Button type="submit" size="lg" className="mt-6 w-full" loading={busy} iconRight={ArrowRight}>Send code</Button>
          </form>
        ) : (
          <div>
            <h1 className="text-[26px] font-bold text-ink">Enter the code</h1>
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-ink-3">
              Sent to <span className="font-semibold text-ink">+91 {phone.replace(/(\d{5})(\d{5})/, '$1 $2')}</span>
              <button type="button" onClick={() => { setStep('phone'); setError(''); }} className="inline-flex items-center gap-1 font-medium text-brand-text hover:underline"><Pencil className="size-3" />Edit</button>
            </p>
            {info?.demoOtp && (
              <Alert tone="info" className="mt-5" title="Demo mode">
                No SMS is sent. Use the code <span className="font-mono font-bold tracking-widest">{info.demoOtp}</span>. {info.registered ? 'This number has an account: you will be signed in.' : 'This number is new: you will set up your account next.'}
              </Alert>
            )}
            <div className="mt-6"><OtpBoxes value={otp} onChange={v => { setOtp(v); setError(''); }} onComplete={verify} error={!!error} /></div>
            <FieldError>{error}</FieldError>
            <Button size="lg" className="mt-6 w-full" loading={busy} onClick={() => verify()} iconRight={ArrowRight}>Verify &amp; continue</Button>
            <p className="mt-5 text-center text-[13px] text-ink-3">
              Didn&apos;t get it?{' '}
              {wait ? <span>Resend in <span className="tnum font-medium text-ink-2">0:{String(wait).padStart(2, '0')}</span></span> : <button type="button" onClick={send} className="font-medium text-brand-text hover:underline">Resend code</button>}
            </p>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
