// The same rules the partner app uses on its forms (RestuarntApk/src/screens/auth/*RegisterForm.js), applied again on the server.
export const RX = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  mobile: /^[6-9]\d{9}$/,
  pin: /^\d{6}$/,
  pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
  gst: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
  fssai: /^\d{14}$/,
  ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/,
  acc: /^\d{9,18}$/,
  upi: /^[\w.-]{2,64}@[\w.-]{2,64}$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  hhmm: /^([01]\d|2[0-3]):[0-5]\d$/,
  referral: /^[A-Z0-9]{3,8}$/,
  coupon: /^[A-Z0-9]{3,20}$/,
};

export const str = v => (v === undefined || v === null ? '' : String(v).trim());
export const upper = v => str(v).toUpperCase();
export const digits = v => str(v).replace(/\D/g, '');
export const num = (v, d = 0) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? d : Number(v));
export const optNum = v => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
export const bool = v => v === true || v === 'true' || v === 1 || v === '1';
export const arr = v => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);

/** Copies only the listed keys that are present in `body`. */
export const pick = (body, keys) => Object.fromEntries(keys.filter(k => body[k] !== undefined).map(k => [k, body[k]]));

export const futureDate = v => RX.date.test(str(v)) && Date.parse(str(v)) > Date.now();

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MEAL_TIMES = ['breakfast', 'lunch', 'snacks', 'dinner', 'late_night'];
