import { verifyToken } from '../lib/tokens.js';
import { ApiError, ah, notFound } from '../lib/http.js';
import { Partner } from '../models/Partner.js';
import { Outlet } from '../models/Outlet.js';

const bearer = req => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
};

const decode = token => {
  try { return verifyToken(token); } catch { return null; }
};

/** A signed-in partner: sets req.partner. */
export const requireAuth = ah(async (req, _res, next) => {
  const t = decode(bearer(req));
  if (!t || t.kind !== 'session') throw new ApiError(401, 'Please sign in again.', 'UNAUTHORIZED');
  const partner = await Partner.findById(t.sub);
  if (!partner || partner.deletedAt) throw new ApiError(401, 'This account no longer exists.', 'UNAUTHORIZED');
  req.partner = partner;
  next();
});

/** The short-lived token from the OTP step of a new number: sets req.onboarding = { phone, type }. */
export const requireOnboarding = (req, _res, next) => {
  const t = decode(req.headers['x-onboarding-token'] || bearer(req));
  if (!t || t.kind !== 'onboarding') return next(new ApiError(401, 'Your verification expired. Verify your number again.', 'ONBOARDING_EXPIRED'));
  req.onboarding = { phone: t.phone, type: t.type };
  next();
};

/**
 * The outlet a request works on (menu, orders, stock...): the `x-outlet-id` header, else the partner's current one, else the first.
 * It must belong to the signed-in partner. Sets req.outlet.
 */
export const withOutlet = ah(async (req, _res, next) => {
  const wanted = req.headers['x-outlet-id'] || req.query.outletId || req.partner.currentOutletId;
  let outlet = null;
  if (wanted && /^[a-f\d]{24}$/i.test(String(wanted))) outlet = await Outlet.findOne({ _id: wanted, partnerId: req.partner._id, deletedAt: null });
  if (!outlet) outlet = await Outlet.findOne({ partnerId: req.partner._id, deletedAt: null }).sort({ createdAt: 1 });
  if (!outlet) throw notFound('Add an outlet first.');
  req.outlet = outlet;
  next();
});

export const onlyType = type => (req, _res, next) =>
  req.partner.type === type ? next() : next(new ApiError(403, `This is only for ${type} partners.`, 'WRONG_PARTNER_TYPE'));
