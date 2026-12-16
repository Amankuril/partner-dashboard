import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, session, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

/**
 * Who is signed in, their outlets and the outlet the dashboard is working on.
 * Switching outlet changes the `x-outlet-id` header every request carries, and remounts the pages so they read again.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: session.token ? 'loading' : 'guest', partner: null, outlets: [], commissionPercent: 0 });
  const [outletId, setOutletId] = useState(session.outlet);

  const load = useCallback(async () => {
    const d = await api('/me');
    const ids = d.outlets.map(o => o._id);
    const pick = ids.includes(session.outlet) ? session.outlet : ids.includes(d.partner.currentOutletId) ? d.partner.currentOutletId : ids[0] || '';
    session.outlet = pick;
    setOutletId(pick);
    setState({ status: 'authed', partner: d.partner, outlets: d.outlets, commissionPercent: d.commissionPercent });
    return d;
  }, []);

  const signOut = useCallback(() => {
    session.token = '';
    session.outlet = '';
    setOutletId('');
    setState({ status: 'guest', partner: null, outlets: [], commissionPercent: 0 });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signOut);
    if (session.token) load().catch(e => (e.status === 401 ? signOut() : setState(s => ({ ...s, status: 'error', error: e.message }))));
  }, [load, signOut]);

  // signing out or in to another account in one tab applies to the others
  useEffect(() => {
    const on = e => {
      if (e.key !== 'pd.token') return;
      if (e.newValue) load().catch(() => {}); else signOut();
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, [load, signOut]);

  const signIn = useCallback(async token => {
    session.token = token;
    session.outlet = '';
    await load();
  }, [load]);

  const switchOutlet = useCallback(id => {
    session.outlet = id;
    setOutletId(id);
    api('/me/preferences', { method: 'PATCH', body: { currentOutletId: id } }).catch(() => {});
  }, []);

  const value = useMemo(() => ({
    ...state,
    outletId,
    outlet: state.outlets.find(o => o._id === outletId) || null,
    signIn,
    signOut,
    refresh: load,
    switchOutlet,
    setPartner: partner => setState(s => ({ ...s, partner })),
  }), [state, outletId, signIn, signOut, load, switchOutlet]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
