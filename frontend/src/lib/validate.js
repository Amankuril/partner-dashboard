// The partner app's field rules (RestuarntApk/src/screens/auth/*RegisterForm.js), shared by every form here.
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
};

/** Input filters: what a field lets the user type. */
export const KIND = {
  phone: v => v.replace(/\D/g, '').slice(0, 10),
  pin: v => v.replace(/\D/g, '').slice(0, 6),
  pan: v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
  gst: v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15),
  fssai: v => v.replace(/\D/g, '').slice(0, 14),
  ifsc: v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11),
  account: v => v.replace(/\D/g, '').slice(0, 18),
  int: v => v.replace(/\D/g, '').slice(0, 6),
  barcode: v => v.replace(/\D/g, '').slice(0, 14),
  decimal: v => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 9),
  code: v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20),
};

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MEAL_TIMES = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'late_night', label: 'Late night' },
];
