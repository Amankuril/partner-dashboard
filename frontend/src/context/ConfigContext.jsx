import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const FALLBACK = {
  appName: 'Partner Dashboard',
  documents: {
    restaurant: [
      { key: 'pan', label: 'PAN card', required: true, numberLabel: 'PAN number', askExpiry: false, foodOnly: false },
      { key: 'gst', label: 'GST certificate', required: false, numberLabel: 'GST number', askExpiry: false, foodOnly: false },
      { key: 'fssai', label: 'FSSAI licence', required: true, numberLabel: 'FSSAI number', askExpiry: true, foodOnly: true },
    ],
  },
  storeTypes: [],
  cuisines: [],
};
FALLBACK.documents.grocery = FALLBACK.documents.restaurant;

const ConfigContext = createContext(FALLBACK);

/** The public settings the sign-up forms need (documents asked for, store types, cuisines). */
export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(FALLBACK);
  useEffect(() => { api('/config', { auth: false }).then(setConfig).catch(() => {}); }, []);
  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export const useConfig = () => useContext(ConfigContext);
