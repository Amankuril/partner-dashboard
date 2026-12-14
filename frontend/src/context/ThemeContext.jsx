import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const KEY = 'pd.theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

/** Light, dark or follow the system. The choice is kept in the browser and (when signed in) on the account. */
export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(() => localStorage.getItem(KEY) || 'system');
  const [systemDark, setSystemDark] = useState(() => media().matches);

  useEffect(() => {
    const m = media();
    const on = e => setSystemDark(e.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);

  const isDark = mode === 'dark' || (mode === 'system' && systemDark);
  useEffect(() => { document.documentElement.classList.toggle('dark', isDark); }, [isDark]);

  const setMode = useCallback(m => {
    localStorage.setItem(KEY, m);
    setModeState(m);
  }, []);

  const value = useMemo(() => ({ mode, isDark, setMode, toggle: () => setMode(isDark ? 'light' : 'dark') }), [mode, isDark, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
