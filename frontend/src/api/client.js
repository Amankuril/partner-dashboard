// One small fetch wrapper for the whole app. The session token and the outlet being worked on travel as headers.
export const API_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

const KEYS = { token: 'pd.token', outlet: 'pd.outlet' };
// Each tab works on its own outlet: localStorage only decides where a new tab starts. Reading it on every request would
// make this tab edit the outlet picked in another one.
let tabOutlet = localStorage.getItem(KEYS.outlet) || '';
export const session = {
  get token() { return localStorage.getItem(KEYS.token) || ''; },
  set token(v) { if (v) localStorage.setItem(KEYS.token, v); else localStorage.removeItem(KEYS.token); },
  get outlet() { return tabOutlet; },
  set outlet(v) { tabOutlet = v || ''; if (v) localStorage.setItem(KEYS.outlet, v); else localStorage.removeItem(KEYS.outlet); },
};

export class ApiError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.fields = details?.fields || {};
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = fn => { onUnauthorized = fn; };

/**
 * api('/outlets') / api('/outlets', { method: 'POST', body: {...} }) / api(path, { form: FormData }).
 * `headers` adds headers; `raw` returns the Response (for downloads).
 */
export async function api(path, { method = 'GET', body, form, headers = {}, raw = false, auth = true, signal } = {}) {
  const h = { ...headers };
  if (auth && session.token) h.Authorization = `Bearer ${session.token}`;
  if (auth && session.outlet) h['x-outlet-id'] = session.outlet;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(API_URL + path, { method, headers: h, body: payload, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.', 'NETWORK');
  }
  if (raw && res.ok) return res;
  const data = (res.headers.get('content-type') || '').includes('application/json') ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    if (res.status === 401 && auth && session.token) onUnauthorized();
    throw new ApiError(res.status, data.message || `Request failed (${res.status})`, data.code, data.details || (data.errors ? { errors: data.errors } : undefined));
  }
  return data;
}

/** Uploads one file for a signed-in partner and returns its public URL. */
export async function uploadFile(file) {
  const fd = new FormData();
  fd.append('file', file);
  return (await api('/uploads', { method: 'POST', form: fd })).url;
}

/** Downloads a file from the API with the session headers and saves it. */
export async function download(path, filename) {
  const res = await api(path, { raw: true });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
