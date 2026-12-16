import { api } from './client';

/** The sign-up flow: OTP, then the form with its photos uploaded under the short-lived onboarding token. */
const KEY = 'pd.onboarding';

export const onboarding = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch { return null; } },
  set(v) { sessionStorage.setItem(KEY, JSON.stringify(v)); },
  clear() { sessionStorage.removeItem(KEY); },
};

export const requestOtp = (phone, type) => api('/auth/request-otp', { method: 'POST', body: { phone, type }, auth: false });
export const verifyOtp = (phone, type, otp) => api('/auth/verify-otp', { method: 'POST', body: { phone, type, otp }, auth: false });
export const register = (token, body) => api('/auth/register', { method: 'POST', body, auth: false, headers: { 'x-onboarding-token': token } });

export const onboardingUploader = token => async file => {
  const fd = new FormData();
  fd.append('file', file);
  return (await api('/auth/upload', { method: 'POST', form: fd, auth: false, headers: { 'x-onboarding-token': token } })).url;
};

/** The code from an invite link (/?ref=CODE), kept until the sign-up form asks for it. */
const REF = 'pd.ref';
export const invite = {
  save(code) { const c = String(code || '').toUpperCase(); if (/^[A-Z0-9]{3,8}$/.test(c)) sessionStorage.setItem(REF, c); },
  get() { return sessionStorage.getItem(REF) || ''; },
  clear() { sessionStorage.removeItem(REF); },
};

/** The half-filled form, kept in this browser so a refresh or a return visit carries on where the partner stopped. */
const draftKey = (type, phone) => `pd.draft.${type}.${phone}`;
export const drafts = {
  load(type, phone) { try { return JSON.parse(localStorage.getItem(draftKey(type, phone))) || null; } catch { return null; } },
  save(type, phone, step, data) { localStorage.setItem(draftKey(type, phone), JSON.stringify({ step, data, savedAt: Date.now() })); },
  clear(type, phone) { localStorage.removeItem(draftKey(type, phone)); },
};
