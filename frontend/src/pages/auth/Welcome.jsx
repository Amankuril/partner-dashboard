import { useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ShoppingBasket, UtensilsCrossed } from 'lucide-react';
import { invite } from '../../api/onboarding';
import AuthLayout from '../../components/layout/AuthLayout';
import hero from '../../assets/partner/hero.webp';
import restaurantArt from '../../assets/partner/restaurant.webp';
import groceryArt from '../../assets/partner/grocery.webp';

const OPTIONS = [
  { type: 'restaurant', title: 'Restaurant Partner', points: ['Sell delicious food', 'Orders, menu & outlets'], art: restaurantArt, Icon: UtensilsCrossed },
  { type: 'grocery', title: 'Grocery Partner', points: ['Sell daily needs', 'Stock, products & returns'], art: groceryArt, Icon: ShoppingBasket },
];

/** First screen: what kind of partner are you? The answer picks the sign-up (or sign-in) flow. */
export default function Welcome() {
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  useEffect(() => { invite.save(params.get('ref')); }, [params]);
  return (
    <AuthLayout
      maxW="max-w-[540px]"
      image={hero}
      title="Grow your business with every order"
      subtitle="One dashboard for orders, menu, stock, offers and payouts. Built for the desktop at your counter."
      points={['Live order alerts', 'Weekly payouts', 'Sales reports', 'Zero setup cost']}
    >
      <div className="animate-in">
        <p className="text-sm font-medium text-brand-text">Join as a partner</p>
        <h1 className="mt-1.5 text-[28px] font-bold text-ink">What do you run?</h1>
        <p className="mt-2 text-[15px] text-ink-3">Already registered? Pick the same type and sign in with your number.</p>
        <div className="mt-8 grid gap-4">
          {OPTIONS.map(({ type, title, points, art, Icon }) => (
            <button key={type} type="button" onClick={() => nav(`/login/${type}`, { state: loc.state })}
              className="group flex items-stretch overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-card">
              <div className="relative w-28 shrink-0 overflow-hidden bg-brand-soft min-[420px]:w-36 sm:w-44">
                <img src={art} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute left-2.5 top-2.5 flex size-7 items-center justify-center rounded-full bg-brand text-on-brand shadow"><Icon className="size-3.5" /></span>
              </div>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-3 p-4 sm:p-5">
                <div>
                  <p className="font-display text-[17px] font-bold text-ink">{title}</p>
                  <ul className="mt-2 space-y-1">
                    {points.map(p => <li key={p} className="flex items-start gap-1.5 text-[13px] text-ink-3"><Check className="mt-0.5 size-3.5 shrink-0 text-brand" />{p}</li>)}
                  </ul>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-ink-3 transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand"><ArrowRight className="size-4" /></span>
              </div>
            </button>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-ink-3">By continuing you agree to the Partner Terms and Privacy Policy.</p>
      </div>
    </AuthLayout>
  );
}
