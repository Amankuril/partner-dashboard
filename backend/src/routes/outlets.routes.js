import { Router } from 'express';
import { ah, assertValid, badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { DAYS, RX, arr, bool, num, optNum, str } from '../lib/validate.js';
import { Outlet } from '../models/Outlet.js';
import { Zone } from '../models/Zone.js';
import { Order } from '../models/Order.js';
import { zoneFor } from '../lib/geo.js';
import { outletCode } from '../services/codes.js';
import { notify } from '../services/notify.js';
import { istDay, istStart } from '../lib/dates.js';
import { hoursOn, isOpenAt } from '../services/hours.js';

const r = Router();
const OPEN = ['created', 'confirmed', 'preparing', 'ready_for_pickup'];

const own = async (req, id = req.params.id) => {
  if (!/^[a-f\d]{24}$/i.test(String(id))) throw notFound('Outlet not found.');
  const o = await Outlet.findOne({ _id: id, partnerId: req.partner._id, deletedAt: null });
  if (!o) throw notFound('Outlet not found.');
  return o;
};

/** Whether the outlet is taking orders right now, and why not. */
export function liveState(o) {
  if (o.missingFields().length) return { live: false, reason: 'offline' };
  const paused = o.pausedUntil && o.pausedUntil > new Date();
  if (!o.isAcceptingOrders) return { live: false, reason: 'offline' };
  if (paused) return { live: false, reason: 'paused', until: o.pausedUntil };
  if (!isOpenAt(o)) return { live: false, reason: 'closed' };
  return { live: true, reason: o.rushMode?.active ? 'rush' : 'online' };
}

const view = (o, zones = []) => {
  const obj = o.toObject();
  const zone = zones.find(z => String(z._id) === String(o.zoneId));
  return { ...obj, id: String(o._id), missing: o.missingFields(), complete: o.missingFields().length === 0, state: liveState(o), zone: zone ? { id: String(zone._id), name: zone.name } : null };
};

r.get('/', ah(async (req, res) => {
  const [outlets, zones] = await Promise.all([
    Outlet.find({ partnerId: req.partner._id, deletedAt: null }).sort({ createdAt: 1 }),
    Zone.find({ partnerId: req.partner._id }).lean(),
  ]);
  res.json({ current: req.partner.currentOutletId ? String(req.partner.currentOutletId) : null, outlets: outlets.map(o => view(o, zones)), canAdd: req.partner.type === 'restaurant' });
}));

/** Every outlet's day at a glance (the dashboard's outlet cards). */
r.get('/summary', ah(async (req, res) => {
  const outlets = await Outlet.find({ partnerId: req.partner._id, deletedAt: null }).sort({ createdAt: 1 });
  const since = istStart(istDay());
  const rows = await Order.aggregate([
    { $match: { partnerId: req.partner._id, createdAt: { $gte: since } } },
    { $group: {
      _id: '$outletId',
      ordersToday: { $sum: 1 },
      deliveredToday: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] } },
      revenueToday: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.subtotal', 0] } },
      earningToday: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$partnerEarning', 0] } },
      waiting: { $sum: { $cond: [{ $in: ['$orderStatus', OPEN] }, 1, 0] } },
    } },
  ]);
  const by = Object.fromEntries(rows.map(x => [String(x._id), x]));
  const list = outlets.map(o => ({ id: String(o._id), name: o.name, city: o.city, area: o.area, logo: o.logo, state: liveState(o), complete: o.missingFields().length === 0, ordersToday: by[o._id]?.ordersToday || 0, deliveredToday: by[o._id]?.deliveredToday || 0, revenueToday: by[o._id]?.revenueToday || 0, earningToday: by[o._id]?.earningToday || 0, waiting: by[o._id]?.waiting || 0 }));
  const totals = list.reduce((t, x) => ({ ordersToday: t.ordersToday + x.ordersToday, revenueToday: t.revenueToday + x.revenueToday, earningToday: t.earningToday + x.earningToday, waiting: t.waiting + x.waiting, live: t.live + (x.state.live ? 1 : 0) }), { ordersToday: 0, revenueToday: 0, earningToday: 0, waiting: 0, live: 0 });
  res.json({ outlets: list, totals });
}));

/** Field checks for the outlet form (OutletSetupScreen). */
function checkOutlet(b, type) {
  const e = {};
  if (b.name !== undefined && str(b.name).length < 2) e.name = 'Enter the outlet name.';
  if (b.pincode && !RX.pin.test(str(b.pincode))) e.pincode = 'Pincode is 6 digits.';
  if (b.openingTime && !RX.hhmm.test(b.openingTime)) e.openingTime = 'Use 24-hour time like 09:00.';
  if (b.closingTime && !RX.hhmm.test(b.closingTime)) e.closingTime = 'Use 24-hour time like 23:00.';
  if (b.openingTime && b.openingTime === b.closingTime) e.closingTime = 'Closing cannot equal opening time.';
  if (b.contactNumber && !RX.mobile.test(str(b.contactNumber))) e.contactNumber = 'Enter a valid 10-digit number.';
  if (b.email && !RX.email.test(str(b.email))) e.email = 'Enter a valid email.';
  if (b.estimatedDeliveryTimeMinutes !== undefined && !(num(b.estimatedDeliveryTimeMinutes) >= 5 && num(b.estimatedDeliveryTimeMinutes) <= 180)) e.estimatedDeliveryTimeMinutes = 'Enter minutes between 5 and 180.';
  if (b.preparationTimeMinutes !== undefined && b.preparationTimeMinutes !== '' && !(num(b.preparationTimeMinutes) >= 1 && num(b.preparationTimeMinutes) <= 120)) e.preparationTimeMinutes = 'Enter minutes between 1 and 120.';
  if (b.deliveryRadiusKm !== undefined && b.deliveryRadiusKm !== '' && !(num(b.deliveryRadiusKm) > 0 && num(b.deliveryRadiusKm) <= 30)) e.deliveryRadiusKm = 'Enter a radius up to 30 km.';
  for (const [k, label] of [['minOrderValue', 'minimum order'], ['packagingCharge', 'packaging charge']]) if (b[k] !== undefined && num(b[k]) < 0) e[k] = `The ${label} cannot be negative.`;
  const lat = optNum(b.latitude);
  const lng = optNum(b.longitude);
  if ((lat != null && Math.abs(lat) > 90) || (lng != null && Math.abs(lng) > 180)) e.location = 'Pin the outlet on the map.';
  if (b.delivery === false && b.pickup === false) e.delivery = 'Offer delivery, pickup or both.';
  if (type === 'restaurant' && b.cuisines !== undefined && !arr(b.cuisines).length) e.cuisines = 'Pick at least one cuisine.';
  if (b.openDays !== undefined && !arr(b.openDays).every(d => DAYS.includes(d))) e.openDays = 'Unknown day.';
  return e;
}

const FIELDS = ['name', 'logo', 'images', 'description', 'addressLine1', 'area', 'landmark', 'city', 'state', 'pincode', 'formattedAddress', 'latitude', 'longitude', 'openingTime', 'closingTime', 'openDays', 'isVeg', 'cuisines', 'menuImages', 'estimatedDeliveryTimeMinutes', 'preparationTimeMinutes', 'deliveryRadiusKm', 'delivery', 'pickup', 'contactNumber', 'email', 'minOrderValue', 'packagingCharge'];

const LIMITS = { images: 10, menuImages: 10, openDays: 7, cuisines: 30 };

/** Carries a change of the general hours into the per-day schedule; days with hours of their own keep them. */
function syncTimings(o, before) {
  if (!o.outletTimings) return;
  o.outletTimings = Object.fromEntries(DAYS.map(d => {
    const h = { ...before.days[d] };
    if (h.openingTime === before.openingTime && h.closingTime === before.closingTime) Object.assign(h, { openingTime: o.openingTime, closingTime: o.closingTime });
    if (o.openDays.includes(d) !== before.openDays.includes(d)) h.isOpen = o.openDays.includes(d);
    return [d, h];
  }));
  o.markModified('outletTimings');
}

async function apply(o, b, partnerId) {
  const before = { openingTime: o.openingTime, closingTime: o.closingTime, openDays: [...o.openDays], days: Object.fromEntries(DAYS.map(d => [d, hoursOn(o, d)])) };
  for (const k of FIELDS) {
    if (b[k] === undefined) continue;
    if (LIMITS[k]) o[k] = arr(b[k]).slice(0, LIMITS[k]);
    else if (['latitude', 'longitude'].includes(k)) o[k] = optNum(b[k]);
    else if (['estimatedDeliveryTimeMinutes', 'preparationTimeMinutes', 'deliveryRadiusKm', 'minOrderValue', 'packagingCharge'].includes(k)) o[k] = num(b[k], k === 'minOrderValue' || k === 'packagingCharge' ? 0 : o[k]); // an empty box keeps the value
    else if (['isVeg', 'delivery', 'pickup'].includes(k)) o[k] = bool(b[k]);
    else o[k] = typeof b[k] === 'string' ? b[k].trim() : b[k];
  }
  syncTimings(o, before);
  if (b.latitude !== undefined || b.longitude !== undefined || b.zoneId !== undefined) {
    const zones = await Zone.find({ partnerId, isActive: true }).lean();
    const wanted = b.zoneId ? zones.find(z => String(z._id) === String(b.zoneId)) : null;
    o.zoneId = (wanted || zoneFor(zones, o.latitude, o.longitude, o.zoneId))?._id || null;
  }
}

/** A new outlet (restaurants only: a grocery partner runs one store). */
r.post('/', ah(async (req, res) => {
  if (req.partner.type !== 'restaurant') throw forbidden('A grocery partner has one store.');
  const b = req.body || {};
  const e = checkOutlet({ ...b, name: b.name ?? '' }, req.partner.type);
  assertValid(e);
  const o = new Outlet({ partnerId: req.partner._id, type: req.partner.type, name: str(b.name), outletCode: outletCode(b.name), logo: req.partner.logo });
  await apply(o, b, req.partner._id);
  o.isAcceptingOrders = o.missingFields().length === 0;
  await o.save();
  await notify(req.partner._id, 'New outlet added', `${o.name} is live. Add its menu to start taking orders.`, 'system', '/outlets');
  res.status(201).json({ outlet: view(o) });
}));

r.get('/:id', ah(async (req, res) => {
  const o = await own(req);
  const zones = await Zone.find({ partnerId: req.partner._id }).lean();
  res.json({ outlet: view(o, zones) });
}));

r.put('/:id', ah(async (req, res) => {
  const o = await own(req);
  assertValid(checkOutlet(req.body || {}, o.type));
  await apply(o, req.body || {}, req.partner._id);
  await o.save();
  const zones = await Zone.find({ partnerId: req.partner._id }).lean();
  res.json({ outlet: view(o, zones) });
}));

r.delete('/:id', ah(async (req, res) => {
  const o = await own(req);
  const count = await Outlet.countDocuments({ partnerId: req.partner._id, deletedAt: null });
  if (count <= 1) throw conflict('You need at least one outlet.', 'LAST_OUTLET');
  if (await Order.exists({ outletId: o._id, orderStatus: { $in: [...OPEN, 'picked_up'] } })) throw conflict('This outlet has open orders. Finish them first.', 'OPEN_ORDERS');
  o.deletedAt = new Date();
  o.isAcceptingOrders = false;
  await o.save();
  if (String(req.partner.currentOutletId) === String(o._id)) {
    const next = await Outlet.findOne({ partnerId: req.partner._id, deletedAt: null }).sort({ createdAt: 1 });
    req.partner.currentOutletId = next?._id || null;
    await req.partner.save();
  }
  res.json({ removed: true, current: req.partner.currentOutletId });
}));

/** Online / offline. Going online also ends a pause. */
r.patch('/:id/accepting', ah(async (req, res) => {
  const o = await own(req);
  if (bool(req.body.isAcceptingOrders) && o.missingFields().length) throw badRequest(`Complete the outlet details first: ${o.missingFields().join(', ')}.`);
  o.isAcceptingOrders = bool(req.body.isAcceptingOrders);
  if (o.isAcceptingOrders) o.pausedUntil = null;
  await o.save();
  res.json({ id: String(o._id), isAcceptingOrders: o.isAcceptingOrders, state: liveState(o) });
}));

/** A timed break: { minutes } (0 ends it). */
r.patch('/:id/pause', ah(async (req, res) => {
  const o = await own(req);
  const minutes = num(req.body.minutes);
  if (minutes < 0 || minutes > 24 * 60) throw badRequest('Pause for up to 24 hours.');
  o.pausedUntil = minutes ? new Date(Date.now() + minutes * 60000) : null;
  await o.save();
  res.json({ id: String(o._id), pausedUntil: o.pausedUntil, state: liveState(o) });
}));

/** Rush mode: customers are told the kitchen needs `extraMinutes` more. */
r.patch('/:id/rush', ah(async (req, res) => {
  const o = await own(req);
  const active = bool(req.body.active);
  const extra = req.body.extraMinutes !== undefined ? num(req.body.extraMinutes) : o.rushMode?.extraMinutes || 15;
  if (extra < 5 || extra > 60) throw badRequest('Extra time is 5 to 60 minutes.');
  o.rushMode = { active, extraMinutes: extra, since: active ? new Date() : undefined };
  await o.save();
  res.json({ id: String(o._id), rushMode: o.rushMode, state: liveState(o) });
}));

/** Hours for each day of the week, and holidays. */
r.get('/:id/timings', ah(async (req, res) => {
  const o = await own(req);
  const timings = Object.fromEntries(DAYS.map(d => [d, hoursOn(o, d)]));
  res.json({ outletTimings: timings, holidays: o.holidays || [], isAcceptingOrders: o.isAcceptingOrders });
}));

r.put('/:id/timings', ah(async (req, res) => {
  const o = await own(req);
  const t = req.body.outletTimings || {};
  const out = {};
  for (const d of DAYS) {
    const day = t[d] || {};
    const isOpen = bool(day.isOpen);
    if (isOpen && (!RX.hhmm.test(day.openingTime) || !RX.hhmm.test(day.closingTime))) throw badRequest(`${d}: use 24-hour times like 09:00.`);
    if (isOpen && day.openingTime === day.closingTime) throw badRequest(`${d}: closing cannot equal opening time.`);
    out[d] = { isOpen, openingTime: day.openingTime || '09:00', closingTime: day.closingTime || '23:00' };
  }
  o.outletTimings = out;
  o.openDays = DAYS.filter(d => out[d].isOpen);
  const first = DAYS.find(d => out[d].isOpen);
  if (first) { o.openingTime = out[first].openingTime; o.closingTime = out[first].closingTime; }
  if (Array.isArray(req.body.holidays)) o.holidays = req.body.holidays.filter(h => /^\d{4}-\d{2}-\d{2}$/.test(h)).slice(0, 60);
  o.markModified('outletTimings');
  await o.save();
  res.json({ outletTimings: o.outletTimings, holidays: o.holidays, state: liveState(o) });
}));

export default r;
