import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Camera, Check, Clock, CloudCheck, CreditCard, Landmark, MapPin, Moon, Receipt, ShieldCheck, Store, Sun, User } from 'lucide-react';
import { Logo } from '../../components/layout/AuthLayout';
import { Alert, Button, Card, CardHeader, Checkbox, Chip, Field, IconButton, Label, Segmented, cx } from '../../components/ui';
import { ImageUpload, MultiImageUpload } from '../../components/ui/ImageUpload';
import MapPicker from '../../components/MapPicker';
import { drafts, invite, onboarding, onboardingUploader, register } from '../../api/onboarding';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { useTheme } from '../../context/ThemeContext';
import { KIND, RX } from '../../lib/validate';

const STORE_TYPES = [
  { id: 'grocery', label: 'Grocery', food: true },
  { id: 'kirana', label: 'Kirana', food: true },
  { id: 'supermarket', label: 'Supermarket', food: true },
  { id: 'pet', label: 'Pet supplies', food: false },
  { id: 'electronics', label: 'Electronics', food: false },
  { id: 'stationery', label: 'Stationery', food: false },
  { id: 'general', label: 'General store', food: false },
];
const sellsFood = id => !!STORE_TYPES.find(t => t.id === id)?.food;

const STEPS = {
  restaurant: [
    { title: 'Restaurant & Owner', sub: 'Business identity and contact', icon: Store },
    { title: 'Documents', sub: 'PAN, GST and FSSAI', icon: ShieldCheck },
    { title: 'Bank & Review', sub: 'Where we pay you', icon: Landmark },
  ],
  grocery: [
    { title: 'You & your shop', sub: 'Owner, shop, timings, address', icon: Store },
    { title: 'Documents', sub: 'PAN, GST, FSSAI, shop photos', icon: ShieldCheck },
    { title: 'Bank & Review', sub: 'Where we pay you', icon: Landmark },
  ],
};

const EMPTY = {
  businessName: '', description: '', logo: '', ownerName: '', ownerEmail: '', primaryContactNumber: '', referralCode: '',
  panNumber: '', nameOnPan: '', panImage: '', gstRegistered: false, gstNumber: '', gstImage: '', fssaiNumber: '', fssaiExpiry: '', fssaiImage: '',
  bankName: '', accountHolderName: '', accountNumber: '', confirmAccount: '', ifscCode: '', accountType: 'savings', upiId: '', termsAccepted: false,
  // grocery
  storeType: 'grocery', ownerImage: '', pureVegRestaurant: false, openingTime: '08:00', closingTime: '22:00', deliveryMinutes: '', coverImage: '', galleryImages: [],
  addressLine1: '', area: '', landmark: '', city: '', state: '', pincode: '', latitude: null, longitude: null, formattedAddress: '',
  storeFrontImage: '', storeInsideImage: '', storeSignboardImage: '',
};

// Which step holds each field, so a server-side error opens the right step.
const STEP_FIELDS = [
  ['businessName', 'logo', 'description', 'ownerName', 'ownerEmail', 'primaryContactNumber', 'referralCode', 'ownerImage', 'storeType', 'openingTime', 'closingTime', 'deliveryMinutes', 'location', 'addressLine1', 'city', 'pincode'],
  ['panNumber', 'nameOnPan', 'panImage', 'gstNumber', 'gstImage', 'fssaiNumber', 'fssaiExpiry', 'fssaiImage', 'storeFrontImage'],
  ['accountHolderName', 'bankName', 'accountNumber', 'ifscCode', 'upiId', 'termsAccepted'],
];

const docRule = (docs, key) => docs.find(d => d.key === key) || null;

/** Returns { field: message } for one step; empty means the step is fine. (Aodo PartnerRegisterForm / SellerRegisterForm `check`.) */
function check(step, f, type, docs) {
  const e = {};
  const grocery = type === 'grocery';
  if (step === 0) {
    if (f.businessName.trim().length < 2) e.businessName = grocery ? 'Enter your shop name.' : 'Enter the restaurant name.';
    if (!f.logo) e.logo = grocery ? 'Add your shop logo.' : 'Add the restaurant logo.';
    if (!f.description.trim()) e.description = grocery ? 'Write a line or two about what you sell.' : 'Write a line or two about your restaurant.';
    else if (f.description.length > 500) e.description = 'Keep it under 500 characters.';
    if (f.ownerName.trim().length < 2) e.ownerName = 'Enter the owner name.';
    if (!RX.email.test(f.ownerEmail.trim())) e.ownerEmail = 'Enter a valid email.';
    if (!RX.mobile.test(f.primaryContactNumber.trim())) e.primaryContactNumber = 'Enter a valid 10-digit contact number.';
    if (f.referralCode && !RX.referral.test(f.referralCode.trim().toUpperCase())) e.referralCode = 'Letters and numbers only (3 to 8).';
    if (grocery) {
      if (!f.ownerImage) e.ownerImage = 'Add your own photo.';
      if (!RX.hhmm.test(f.openingTime)) e.openingTime = 'Pick the opening time.';
      if (!RX.hhmm.test(f.closingTime)) e.closingTime = 'Pick the closing time.';
      else if (f.openingTime === f.closingTime) e.closingTime = 'Closing cannot equal opening time.';
      if (!/^\d{1,3}$/.test(f.deliveryMinutes) || Number(f.deliveryMinutes) < 5 || Number(f.deliveryMinutes) > 180) e.deliveryMinutes = 'Enter minutes between 5 and 180.';
      if (f.latitude === null) e.location = 'Pin your pickup location on the map.';
      if (f.addressLine1.trim().length < 3) e.addressLine1 = 'Enter the shop or godown address.';
      if (f.city.trim().length < 2) e.city = 'Enter the city.';
      if (!RX.pin.test(f.pincode.trim())) e.pincode = 'Pincode is 6 digits.';
    }
  } else if (step === 1) {
    const food = !grocery || sellsFood(f.storeType);
    const pan = docRule(docs, 'pan');
    const gst = docRule(docs, 'gst');
    const fssai = docRule(docs, 'fssai');
    if (pan && (pan.required || f.panNumber.trim() || f.nameOnPan.trim() || f.panImage)) {
      if (!RX.pan.test(f.panNumber.trim().toUpperCase())) e.panNumber = 'PAN looks wrong (like ABCDE1234F).';
      if (f.nameOnPan.trim().length < 2) e.nameOnPan = 'Enter the name on the PAN card.';
      if (!f.panImage) e.panImage = `Add a photo of the ${pan.label}.`;
    }
    if (gst && (gst.required || f.gstRegistered)) {
      if (!RX.gst.test(f.gstNumber.trim().toUpperCase())) e.gstNumber = 'GST number looks wrong (like 22ABCDE1234F1Z5).';
      if (!f.gstImage) e.gstImage = `Add a photo of the ${gst.label}.`;
    }
    if (fssai && (food || !fssai.foodOnly) && (fssai.required || f.fssaiNumber.trim() || f.fssaiExpiry || f.fssaiImage)) {
      if (!RX.fssai.test(f.fssaiNumber.trim())) e.fssaiNumber = 'FSSAI number is 14 digits.';
      if (fssai.askExpiry !== false && (!RX.date.test(f.fssaiExpiry) || !(Date.parse(f.fssaiExpiry) > Date.now()))) e.fssaiExpiry = 'Select the licence expiry date (a future date).';
      if (!f.fssaiImage) e.fssaiImage = `Add a photo of the ${fssai.label}.`;
    }
    if (grocery && !f.storeFrontImage) e.storeFrontImage = 'Add a photo of the shop front.';
  } else if (step === 2) {
    if (f.accountHolderName.trim().length < 2) e.accountHolderName = 'Enter the account holder name.';
    if (f.bankName.trim().length < 2) e.bankName = 'Enter the bank name.';
    if (!RX.ifsc.test(f.ifscCode.trim().toUpperCase())) e.ifscCode = 'IFSC looks wrong (like SBIN0001234).';
    if (!RX.acc.test(f.accountNumber)) e.accountNumber = 'Account number is 9 to 18 digits.';
    if (f.confirmAccount !== f.accountNumber) e.confirmAccount = 'Account numbers do not match.';
    if (f.upiId.trim() && !RX.upi.test(f.upiId.trim())) e.upiId = 'UPI ID looks wrong (like name@bank).';
    if (!f.termsAccepted) e.termsAccepted = 'Accept the partner terms to continue.';
  }
  return e;
}

/** The fields the server takes (the confirm box and empty values stay here). */
function payload(f, type) {
  const out = { ...f };
  delete out.confirmAccount;
  if (type !== 'grocery') {
    ['storeType', 'ownerImage', 'pureVegRestaurant', 'openingTime', 'closingTime', 'deliveryMinutes', 'coverImage', 'galleryImages', 'addressLine1', 'area', 'landmark', 'city', 'state', 'pincode', 'latitude', 'longitude', 'formattedAddress', 'storeFrontImage', 'storeInsideImage', 'storeSignboardImage'].forEach(k => delete out[k]);
  }
  for (const k of ['panNumber', 'gstNumber', 'ifscCode', 'referralCode']) out[k] = String(out[k] || '').trim().toUpperCase();
  return out;
}

function Review({ f, type }) {
  const rows = [
    ['Business', f.businessName],
    ['Owner', `${f.ownerName} · ${f.ownerEmail}`],
    ['Contact', `+91 ${f.primaryContactNumber}`],
    type === 'grocery' && ['Store type', STORE_TYPES.find(t => t.id === f.storeType)?.label],
    type === 'grocery' && ['Address', [f.addressLine1, f.area, f.city, f.pincode].filter(Boolean).join(', ')],
    ['PAN', f.panNumber || '—'],
    ['GST', f.gstRegistered ? f.gstNumber : 'Not registered'],
    ['FSSAI', f.fssaiNumber || '—'],
  ].filter(Boolean);
  return (
    <Card className="bg-surface-2">
      <CardHeader title="Review your details" subtitle="You can change all of this later from the dashboard." icon={Check} />
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-ink-3">{k}</dt><dd className="mt-0.5 truncate text-sm font-medium text-ink">{v}</dd></div>)}
      </dl>
    </Card>
  );
}

export default function Register() {
  const { type } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const { signIn } = useAuth();
  const { isDark, toggle } = useTheme();
  const config = useConfig();
  const session = onboarding.get();
  const valid = session && session.type === type && Date.now() - session.at < 55 * 60 * 1000;
  const docs = config.documents?.[type] || [];
  const steps = STEPS[type] || STEPS.restaurant;
  const grocery = type === 'grocery';
  const Noun = grocery ? 'Shop' : 'Restaurant';

  const saved = useMemo(() => (valid ? drafts.load(type, session.phone) : null), [valid, type, session?.phone]);
  const [step, setStep] = useState(saved?.step || 0);
  const [f, setF] = useState(() => ({ ...EMPTY, primaryContactNumber: session?.phone || '', ...(saved?.data || {}), referralCode: saved?.data?.referralCode || invite.get(), confirmAccount: saved?.data?.accountNumber || '' }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(saved?.savedAt || null);
  const top = useRef(null);
  const uploader = useMemo(() => (valid ? onboardingUploader(session.token) : null), [valid, session?.token]);

  // keep the form in this browser a moment after each change, so a refresh carries on from here
  useEffect(() => {
    if (!valid) return undefined;
    const t = setTimeout(() => { drafts.save(type, session.phone, step, { ...f, confirmAccount: '' }); setSavedAt(Date.now()); }, 800);
    return () => clearTimeout(t);
  }, [f, step, valid, type, session?.phone]);

  const set = useCallback((k, v) => {
    setF(p => ({ ...p, [k]: v }));
    setErrors(p => (p[k] ? { ...p, [k]: undefined } : p));
  }, []);

  if (!['restaurant', 'grocery'].includes(type)) return <Navigate to="/" replace />;
  if (!valid) return <Navigate to={`/login/${type}`} replace />;

  const go = n => { setStep(n); top.current?.scrollIntoView({ behavior: 'smooth' }); };
  const next = () => {
    const e = check(step, f, type, docs);
    setErrors(e);
    if (Object.keys(e).length) return toast.error(Object.values(e)[0]);
    go(step + 1);
  };

  const submit = async () => {
    const bad = [0, 1, 2].find(i => Object.keys(check(i, f, type, docs)).length);
    if (bad !== undefined) {
      const e = check(bad, f, type, docs);
      setErrors(e);
      if (bad !== step) go(bad);
      return toast.error(Object.values(e)[0]);
    }
    setBusy(true);
    // signing in redirects off this page at once (GuestOnly), so say beforehand where to
    nav(loc.pathname, { replace: true, state: { from: '/dashboard?welcome=1' } });
    try {
      const d = await register(session.token, payload(f, type));
      drafts.clear(type, session.phone);
      onboarding.clear();
      invite.clear();
      await signIn(d.token);
      toast.success('Your account is approved and live!');
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length) {
        setErrors(err.fields);
        const keys = Object.keys(err.fields);
        const s = STEP_FIELDS.findIndex(list => keys.some(k => list.includes(k)));
        if (s >= 0) go(s);
      }
      if (err.code === 'ONBOARDING_EXPIRED') { onboarding.clear(); nav(`/login/${type}`); }
      toast.error(err.message);
    } finally { setBusy(false); }
  };

  const pan = docRule(docs, 'pan');
  const gst = docRule(docs, 'gst');
  const fssai = docRule(docs, 'fssai');
  const showFssai = fssai && (!grocery || sellsFood(f.storeType) || !fssai.foodOnly);
  const last = step === steps.length - 1;
  const up = { uploader };

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <Link to="/"><Logo /></Link>
          <div className="flex items-center gap-3">
            {savedAt && <span className="hidden items-center gap-1.5 text-xs text-ink-3 sm:flex"><CloudCheck className="size-4" />Progress saved</span>}
            <span className="hidden text-sm text-ink-3 md:inline">Verified <span className="font-medium text-ink">+91 {session.phone}</span></span>
            <IconButton icon={isDark ? Sun : Moon} label="Switch theme" onClick={toggle} />
          </div>
        </div>
      </header>

      <div ref={top} className="relative">
        <div className="bg-grid bg-grid-fade pointer-events-none absolute inset-x-0 top-0 h-80" />
        <div className="relative mx-auto grid max-w-6xl gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-[300px_1fr] lg:gap-12 xl:gap-16">
          {/* stepper: a charcoal panel, so it reads as navigation and stays clear of the form */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="theme-charcoal relative overflow-hidden rounded-2xl p-5 shadow-[var(--shadow-lg)] ring-1 ring-white/[0.06] lg:p-6">
              <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_55%)]" />
              <div className="pointer-events-none absolute -right-16 -top-16 size-44 rounded-full bg-brand/20 blur-3xl" />
              <div className="relative">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-text">{grocery ? 'Grocery' : 'Restaurant'} partner sign-up</p>
                <h1 className="mt-3 text-xl font-bold leading-tight text-ink lg:text-[22px]">Set up your account</h1>
                <p className="mt-1.5 hidden text-[13px] leading-relaxed text-ink-2 lg:block">About 5 minutes. Your account goes live the moment you finish.</p>

                <div className="mt-4 lg:mt-5">
                  <div className="mb-1.5 flex justify-between gap-3 text-[11px] font-medium text-ink-3"><span className="truncate">Step {step + 1} of {steps.length}<span className="text-ink-2 lg:hidden"> · {steps[step].title}</span></span><span className="tnum">{Math.round((step / steps.length) * 100)}% done</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.max(4, (step / steps.length) * 100)}%` }} /></div>
                </div>

                <ol className="mt-6 hidden lg:block">
                  {steps.map((s, i) => {
                    const done = i < step;
                    const on = i === step;
                    return (
                      <li key={s.title} className="relative pb-2 last:pb-0">
                        {i < steps.length - 1 && <span className={cx('absolute left-[27px] top-[46px] bottom-0 w-0.5 rounded-full', done ? 'bg-brand' : 'bg-line-strong')} />}
                        <button type="button" disabled={i > step} onClick={() => go(i)}
                          className={cx('relative flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-left transition-colors', on ? 'bg-surface-3 ring-1 ring-brand/40' : 'hover:bg-surface-2 disabled:cursor-not-allowed disabled:hover:bg-transparent')}>
                          <span className={cx('flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                            done ? 'bg-brand text-on-brand' : on ? 'bg-brand text-on-brand ring-4 ring-brand/25' : 'border border-line-strong bg-surface text-ink-3')}>
                            {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                          </span>
                          <span className="min-w-0">
                            <span className={cx('block text-sm font-semibold', on ? 'text-ink' : done ? 'text-ink-2' : 'text-ink-3')}>{s.title}</span>
                            <span className="block truncate text-xs text-ink-3">{s.sub}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
            <Alert tone="brand" icon={ShieldCheck} className="mt-4 hidden lg:flex" title="Instant approval">No waiting for a review. Finish the form and your dashboard opens right away.</Alert>
          </aside>

          {/* form */}
          <div key={step} className="animate-in min-w-0 space-y-5">
            {step === 0 && (
              <>
                {grocery && (
                  <Card>
                    <CardHeader icon={User} title="About you" subtitle="The person who runs the shop. We contact this person." />
                    <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                      <ImageUpload {...up} label="Your photo" required value={f.ownerImage} onChange={v => set('ownerImage', v)} error={errors.ownerImage} aspect="aspect-square" />
                      <div className="grid content-start gap-4 sm:grid-cols-2">
                        <Field className="sm:col-span-2" label="Your full name" required value={f.ownerName} onChange={v => set('ownerName', v)} error={errors.ownerName} placeholder="e.g. Asha Patel" />
                        <Field label="Email" required type="email" value={f.ownerEmail} onChange={v => set('ownerEmail', v)} error={errors.ownerEmail} placeholder="name@example.com" />
                        <Field label="Mobile (verified)" value={`+91 ${session.phone}`} disabled />
                      </div>
                    </div>
                  </Card>
                )}
                <Card>
                  <CardHeader icon={Store} title={`Your ${Noun.toLowerCase()}`} subtitle="The name and logo customers will see." />
                  <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                    <ImageUpload {...up} label="Logo" required value={f.logo} onChange={v => set('logo', v)} error={errors.logo} aspect="aspect-square" />
                    <div className="grid content-start gap-4">
                      <Field label={`${Noun} name`} required value={f.businessName} onChange={v => set('businessName', v)} error={errors.businessName} placeholder={grocery ? 'e.g. Fresh Mart' : 'e.g. Sharma Family Restaurant'} />
                      <Field label={grocery ? 'About your shop' : 'Description'} required multiline value={f.description} onChange={v => set('description', v.slice(0, 500))} error={errors.description} hint={`${f.description.length}/500`} placeholder={grocery ? 'What do you sell? e.g. Fresh vegetables, staples and daily needs' : 'e.g. Home-style North Indian food since 1998'} />
                    </div>
                  </div>
                  {grocery && (
                    <div className="mt-5">
                      <Label required>Store type</Label>
                      <div className="flex flex-wrap gap-2">{STORE_TYPES.map(t => <Chip key={t.id} on={f.storeType === t.id} onClick={() => set('storeType', t.id)}>{t.label}</Chip>)}</div>
                      {sellsFood(f.storeType) && <div className="mt-4"><Checkbox checked={f.pureVegRestaurant} onChange={v => set('pureVegRestaurant', v)} label="Pure veg store" description="You do not sell meat, fish or eggs." /></div>}
                      <div className="mt-5"><MultiImageUpload {...up} label="Shop images (optional)" values={[f.coverImage, ...f.galleryImages].filter(Boolean)} max={5} onChange={list => { set('coverImage', list[0] || ''); set('galleryImages', list.slice(1)); }} /></div>
                    </div>
                  )}
                </Card>
                {!grocery && (
                  <Card>
                    <CardHeader icon={User} title="Owner" subtitle="Who runs the business. We contact this person." />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Owner name" required value={f.ownerName} onChange={v => set('ownerName', v)} error={errors.ownerName} placeholder="Full name of the owner" />
                      <Field label="Owner email" required type="email" value={f.ownerEmail} onChange={v => set('ownerEmail', v)} error={errors.ownerEmail} placeholder="name@example.com" />
                      <Field label="Owner mobile (verified)" value={`+91 ${session.phone}`} disabled />
                      <Field label="Restaurant contact number" required prefix="+91" value={f.primaryContactNumber} filter={KIND.phone} onChange={v => set('primaryContactNumber', v)} error={errors.primaryContactNumber} />
                      <Field label="Referral code" hint="Optional" value={f.referralCode} filter={v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)} onChange={v => set('referralCode', v)} error={errors.referralCode} placeholder="Code from the partner who invited you" />
                    </div>
                  </Card>
                )}
                {grocery && (
                  <>
                    <Card>
                      <CardHeader icon={Clock} title="Timings & contact" subtitle="When you take orders and how customers reach the shop." />
                      <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Opening time" required type="time" value={f.openingTime} onChange={v => set('openingTime', v)} error={errors.openingTime} />
                        <Field label="Closing time" required type="time" value={f.closingTime} onChange={v => set('closingTime', v)} error={errors.closingTime} />
                        <Field label="Delivery time" required suffix="min" value={f.deliveryMinutes} filter={v => v.replace(/\D/g, '').slice(0, 3)} onChange={v => set('deliveryMinutes', v)} error={errors.deliveryMinutes} placeholder="30" />
                        <Field label="Shop contact number" required prefix="+91" value={f.primaryContactNumber} filter={KIND.phone} onChange={v => set('primaryContactNumber', v)} error={errors.primaryContactNumber} />
                        <Field label="Referral code" hint="Optional" value={f.referralCode} filter={v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)} onChange={v => set('referralCode', v)} error={errors.referralCode} />
                      </div>
                    </Card>
                    <Card>
                      <CardHeader icon={MapPin} title="Pickup address" subtitle="Where our delivery partner collects the orders. Drop the pin on the exact spot." />
                      <MapPicker latitude={f.latitude} longitude={f.longitude} height={300}
                        onChange={({ latitude, longitude, address }) => {
                          setF(p => ({ ...p, latitude, longitude, ...(address ? { formattedAddress: address.formattedAddress, addressLine1: p.addressLine1 || address.addressLine1, area: address.area || p.area, city: address.city || p.city, state: address.state || p.state, pincode: (address.pincode || '').replace(/\D/g, '').slice(0, 6) || p.pincode } : {}) }));
                          setErrors(p => ({ ...p, location: undefined }));
                        }} />
                      {errors.location && <p className="mt-2 text-xs text-danger">{errors.location}</p>}
                      {f.formattedAddress && <p className="mt-2 text-xs text-ink-3"><MapPin className="mr-1 inline size-3" />{f.formattedAddress}</p>}
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <Field className="sm:col-span-2" label="Shop / godown address" required value={f.addressLine1} onChange={v => set('addressLine1', v)} error={errors.addressLine1} placeholder="Shop no., building, street" />
                        <Field label="Area" hint="Optional" value={f.area} onChange={v => set('area', v)} />
                        <Field label="Landmark" hint="Optional" value={f.landmark} onChange={v => set('landmark', v)} />
                        <Field label="City" required value={f.city} onChange={v => set('city', v)} error={errors.city} />
                        <Field label="Pincode" required value={f.pincode} filter={KIND.pin} onChange={v => set('pincode', v)} error={errors.pincode} />
                      </div>
                    </Card>
                  </>
                )}
              </>
            )}

            {step === 1 && (
              <>
                <Alert tone="info" icon={ShieldCheck} title="Stored privately">Document photos are only used to verify your business and are never shown to customers.</Alert>
                {pan && (
                  <Card>
                    <CardHeader icon={CreditCard} title={pan.label} subtitle={pan.required ? 'Of the business or its owner.' : 'Optional. Of the business or its owner.'} />
                    <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                      <div className="grid content-start gap-4">
                        <Field label={pan.numberLabel || 'PAN number'} required={pan.required} value={f.panNumber} filter={KIND.pan} onChange={v => set('panNumber', v)} error={errors.panNumber} placeholder="ABCDE1234F" />
                        <Field label="Name on PAN" required={pan.required} value={f.nameOnPan} onChange={v => set('nameOnPan', v)} error={errors.nameOnPan} placeholder="As printed on the card" />
                      </div>
                      <ImageUpload {...up} pdf label={`${pan.label} photo`} required={pan.required} value={f.panImage} onChange={v => set('panImage', v)} error={errors.panImage} />
                    </div>
                  </Card>
                )}
                {gst && (
                  <Card>
                    <CardHeader icon={Receipt} title={gst.label} subtitle={gst.required ? 'Required for every business.' : 'Only if the business is GST registered.'}
                      action={!gst.required && <Segmented size="sm" value={f.gstRegistered ? 'yes' : 'no'} onChange={v => set('gstRegistered', v === 'yes')} options={[{ value: 'yes', label: 'Registered' }, { value: 'no', label: 'Not registered' }]} />} />
                    {(gst.required || f.gstRegistered) ? (
                      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                        <Field label={gst.numberLabel || 'GST number'} required value={f.gstNumber} filter={KIND.gst} onChange={v => set('gstNumber', v)} error={errors.gstNumber} placeholder="22ABCDE1234F1Z5" />
                        <ImageUpload {...up} pdf label={`${gst.label} photo`} required value={f.gstImage} onChange={v => set('gstImage', v)} error={errors.gstImage} />
                      </div>
                    ) : <p className="text-sm text-ink-3">You can add GST details later from Documents.</p>}
                  </Card>
                )}
                {showFssai && (
                  <Card>
                    <CardHeader icon={ShieldCheck} title={fssai.label} subtitle={fssai.required ? (grocery ? 'Required because you sell food items.' : 'The food licence of the business.') : 'Optional.'} />
                    <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                      <div className="grid content-start gap-4">
                        <Field label={`${fssai.numberLabel || 'FSSAI number'} (14 digits)`} required={fssai.required} value={f.fssaiNumber} filter={KIND.fssai} onChange={v => set('fssaiNumber', v)} error={errors.fssaiNumber} placeholder="Licence number" />
                        {fssai.askExpiry !== false && <Field label="Licence expiry date" required={fssai.required} type="date" min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} value={f.fssaiExpiry} onChange={v => set('fssaiExpiry', v)} error={errors.fssaiExpiry} />}
                      </div>
                      <ImageUpload {...up} pdf label={`${fssai.label} photo`} required={fssai.required} value={f.fssaiImage} onChange={v => set('fssaiImage', v)} error={errors.fssaiImage} />
                    </div>
                  </Card>
                )}
                {grocery && (
                  <Card>
                    <CardHeader icon={Camera} title="Shop photos" subtitle="Helps us and the delivery partner recognise your shop." />
                    <div className="grid gap-4 sm:grid-cols-3">
                      <ImageUpload {...up} label="Shop front" required value={f.storeFrontImage} onChange={v => set('storeFrontImage', v)} error={errors.storeFrontImage} />
                      <ImageUpload {...up} label="Inside the shop" hint="Optional" value={f.storeInsideImage} onChange={v => set('storeInsideImage', v)} />
                      <ImageUpload {...up} label="Signboard" hint="Optional" value={f.storeSignboardImage} onChange={v => set('storeSignboardImage', v)} />
                    </div>
                  </Card>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <Card>
                  <CardHeader icon={Landmark} title="Where to send your earnings" subtitle="Payouts go to this account. Double-check the numbers." />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Account holder name" required value={f.accountHolderName} onChange={v => set('accountHolderName', v)} error={errors.accountHolderName} placeholder="As per bank records" />
                    <Field label="Bank name" required value={f.bankName} onChange={v => set('bankName', v)} error={errors.bankName} placeholder="e.g. HDFC Bank" />
                    <Field label="Account number" required value={f.accountNumber} filter={KIND.account} onChange={v => set('accountNumber', v)} error={errors.accountNumber} placeholder="9 to 18 digits" />
                    <Field label="Confirm account number" required value={f.confirmAccount} filter={KIND.account} onChange={v => set('confirmAccount', v)} error={errors.confirmAccount} onPaste={e => e.preventDefault()} placeholder="Type it again" />
                    <Field label="IFSC code" required value={f.ifscCode} filter={KIND.ifsc} onChange={v => set('ifscCode', v)} error={errors.ifscCode} placeholder="SBIN0001234" />
                    <div>
                      <Label required>Account type</Label>
                      <Segmented value={f.accountType} onChange={v => set('accountType', v)} options={[{ value: 'savings', label: 'Savings' }, { value: 'current', label: 'Current' }]} />
                    </div>
                    <Field label="UPI ID" hint="Optional" value={f.upiId} onChange={v => set('upiId', v.trim())} error={errors.upiId} placeholder="name@bank" />
                  </div>
                </Card>
                <Review f={f} type={type} />
                <Card>
                  <Checkbox checked={f.termsAccepted} onChange={v => set('termsAccepted', v)}
                    label={<>I confirm these details are correct and I accept the <Link to="/legal/partner-terms" target="_blank" className="font-medium text-brand-text hover:underline">Partner Terms</Link> and <Link to="/legal/commission-policy" target="_blank" className="font-medium text-brand-text hover:underline">Commission Policy</Link>.</>} />
                  {errors.termsAccepted && <p className="mt-2 text-xs text-danger">{errors.termsAccepted}</p>}
                </Card>
              </>
            )}

            <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-2 border-t border-line bg-bg/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-1 sm:gap-3 sm:px-1 sm:py-4">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => (step ? go(step - 1) : nav(`/login/${type}`))}>{step ? 'Back' : 'Change number'}</Button>
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-ink-3 sm:inline">Step {step + 1} of {steps.length}</span>
                {last ? <Button size="lg" loading={busy} icon={Check} onClick={submit}><span className="sm:hidden">Create account</span><span className="hidden sm:inline">Create account &amp; open dashboard</span></Button> : <Button size="lg" iconRight={ArrowRight} onClick={next}>Continue</Button>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
