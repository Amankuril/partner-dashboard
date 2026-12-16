import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import ErrorBoundary from './components/ErrorBoundary';
import { Button, PageLoader, Spinner } from './components/ui';
import Welcome from './pages/auth/Welcome';
import Login from './pages/auth/Login';

const page = name => lazy(() => import(`./pages/app/${name}.jsx`));
const Legal = lazy(() => import('./pages/auth/Legal.jsx'));
const Register = lazy(() => import('./pages/auth/Register.jsx'));

const ROUTES = [
  ['dashboard', 'Dashboard'], ['orders', 'Orders'], ['notifications', 'Notifications'],
  ['menu', 'Menu'], ['inventory', 'Inventory'], ['combos', 'Combos'], ['bulk-upload', 'BulkUpload'],
  ['outlets', 'Outlets'], ['outlets/:id', 'OutletEdit'], ['timings', 'Timings'], ['zones', 'Zones'], ['documents', 'Documents'], ['profile', 'Profile'],
  ['offers', 'Offers'], ['reviews', 'Reviews'], ['complaints', 'Complaints'], ['returns', 'Returns'], ['referral', 'Referral'],
  ['earnings', 'Earnings'], ['reports', 'Reports'], ['analytics', 'Analytics'], ['invoices', 'Invoices'], ['rules', 'Rules'],
  ['support', 'Support'], ['feedback', 'Feedback'], ['policies', 'Policies'], ['policies/:slug', 'Policies'], ['settings', 'Settings'],
].map(([path, name]) => ({ path, Component: page(name) }));

function FullScreen({ children }) {
  return <div className="flex h-full items-center justify-center">{children}</div>;
}

/** Signed-in pages; anyone else goes to the partner type picker. */
function Private() {
  const { status, error, refresh, signOut } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <FullScreen><Spinner className="size-7" /></FullScreen>;
  if (status === 'error') {
    return (
      <FullScreen>
        <div className="max-w-sm text-center">
          <p className="font-semibold text-ink">Cannot reach the server</p>
          <p className="mt-1 text-sm text-ink-3">{error}</p>
          <div className="mt-4 flex justify-center gap-2"><Button onClick={() => refresh().catch(() => {})}>Try again</Button><Button variant="secondary" onClick={signOut}>Sign out</Button></div>
        </div>
      </FullScreen>
    );
  }
  if (status !== 'authed') return <Navigate to="/" replace state={{ from: loc.pathname + loc.search }} />;
  return <AppLayout />;
}

/** The sign-in pages; a signed-in partner goes to the page they asked for, else the dashboard. */
function GuestOnly({ children }) {
  const { status } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <FullScreen><Spinner className="size-7" /></FullScreen>;
  if (status === 'authed') return <Navigate to={loc.state?.from || '/dashboard'} replace />;
  return children;
}

export default function App() {
  const loc = useLocation();
  return (
    <ErrorBoundary resetKey={loc.pathname}>
    <Suspense fallback={<FullScreen><Spinner className="size-7" /></FullScreen>}>
      <Routes>
        <Route path="/" element={<GuestOnly><Welcome /></GuestOnly>} />
        <Route path="/login/:type" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="/register/:type" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="/legal/:slug" element={<Legal />} />
        <Route element={<Private />}>
          {ROUTES.map(({ path, Component }) => (
            <Route key={path} path={`/${path}`} element={<Suspense fallback={<PageLoader />}><Component /></Suspense>} />
          ))}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}
