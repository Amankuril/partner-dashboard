import { Router } from 'express';
import { ah, assertValid, badRequest, conflict, notFound } from '../lib/http.js';
import { RX, arr, bool, num, optNum, str, upper } from '../lib/validate.js';
import { Coupon } from '../models/Coupon.js';
import { OutletOffer } from '../models/OutletOffer.js';
import { Outlet } from '../models/Outlet.js';
import { Item } from '../models/Item.js';
import { dayToDate } from '../lib/dates.js';

const r = Router();
const oid = v => /^[a-f\d]{24}$/i.test(String(v || ''));

const couponView = (c, outlets) => {
  const expired = !!c.endDate && new Date(c.endDate).getTime() <= Date.now();
  const scheduled = c.startDate && new Date(c.startDate).getTime() > Date.now();
  return {
    ...c,
    id: String(c._id),
    expired,
    state: expired ? 'expired' : c.status === 'paused' ? 'paused' : scheduled ? 'scheduled' : c.usageLimit != null && c.usedCount >= c.usageLimit ? 'used_up' : 'active',
    outletNames: c.outletIds.length ? outlets.filter(o => c.outletIds.some(id => String(id) === String(o._id))).map(o => o.name) : ['All outlets'],
  };
};

r.get('/coupons', ah(async (req, res) => {
  const [coupons, outlets] = await Promise.all([Coupon.find({ partnerId: req.partner._id }).sort({ createdAt: -1 }).lean(), Outlet.find({ partnerId: req.partner._id, deletedAt: null }).select('name').lean()]);
  res.json({ coupons: coupons.map(c => couponView(c, outlets)) });
}));

async function couponBody(req, b) {
  const e = {};
  const code = upper(b.code);
  if (!RX.coupon.test(code)) e.code = 'Code is 3 to 20 letters or numbers.';
  if (!['percentage', 'flat'].includes(b.discountType)) e.discountType = 'Pick percentage or flat.';
  const value = num(b.discountValue, -1);
  if (b.discountType === 'percentage' && !(value >= 1 && value <= 90)) e.discountValue = 'A percentage is 1 to 90.';
  if (b.discountType === 'flat' && !(value >= 1 && value <= 5000)) e.discountValue = 'A flat discount is ₹1 to ₹5000.';
  const minOrder = num(b.minOrderValue);
  if (minOrder < 0) e.minOrderValue = 'Minimum order cannot be negative.';
  if (b.discountType === 'flat' && minOrder && value >= minOrder) e.discountValue = 'The discount must be smaller than the minimum order.';
  const start = dayToDate(b.startDate) || new Date();
  const end = dayToDate(b.endDate, true);
  if (end && end <= start) e.endDate = 'The end date must be after the start date.';
  assertValid(e);
  const outletIds = arr(b.outletIds).filter(oid);
  if (outletIds.length && (await Outlet.countDocuments({ _id: { $in: outletIds }, partnerId: req.partner._id, deletedAt: null })) !== outletIds.length) throw badRequest('Pick your own outlets.');
  return {
    code, title: str(b.title), discountType: b.discountType, discountValue: value, minOrderValue: minOrder,
    maxDiscount: b.discountType === 'percentage' ? optNum(b.maxDiscount) : null, usageLimit: optNum(b.usageLimit), perUserLimit: Math.max(1, num(b.perUserLimit, 1)),
    outletIds, customerScope: ['all', 'new', 'returning'].includes(b.customerScope) ? b.customerScope : 'all', startDate: start, endDate: end,
  };
}

r.post('/coupons', ah(async (req, res) => {
  const data = await couponBody(req, req.body || {});
  if (await Coupon.exists({ partnerId: req.partner._id, code: data.code })) throw conflict('You already have a coupon with this code.');
  const c = await Coupon.create({ ...data, partnerId: req.partner._id });
  const outlets = await Outlet.find({ partnerId: req.partner._id }).select('name').lean();
  res.status(201).json({ coupon: couponView(c.toObject(), outlets) });
}));

r.put('/coupons/:id', ah(async (req, res) => {
  const c = oid(req.params.id) && (await Coupon.findOne({ _id: req.params.id, partnerId: req.partner._id }));
  if (!c) throw notFound('Coupon not found.');
  const data = await couponBody(req, { ...c.toObject(), ...req.body });
  if (data.code !== c.code && (await Coupon.exists({ partnerId: req.partner._id, code: data.code }))) throw conflict('You already have a coupon with this code.');
  Object.assign(c, data);
  await c.save();
  const outlets = await Outlet.find({ partnerId: req.partner._id }).select('name').lean();
  res.json({ coupon: couponView(c.toObject(), outlets) });
}));

r.patch('/coupons/:id/status', ah(async (req, res) => {
  if (!['active', 'paused'].includes(req.body.status)) throw badRequest('Status is active or paused.');
  const c = oid(req.params.id) && (await Coupon.findOneAndUpdate({ _id: req.params.id, partnerId: req.partner._id }, { status: req.body.status }, { new: true }).lean());
  if (!c) throw notFound('Coupon not found.');
  const outlets = await Outlet.find({ partnerId: req.partner._id }).select('name').lean();
  res.json({ coupon: couponView(c, outlets) });
}));

r.delete('/coupons/:id', ah(async (req, res) => {
  const out = oid(req.params.id) && (await Coupon.deleteOne({ _id: req.params.id, partnerId: req.partner._id }));
  if (!out?.deletedCount) throw notFound('Coupon not found.');
  res.json({ removed: true });
}));

// ---------- automatic offers of the current outlet ----------

/** The stored offer, without items deleted since it was saved. */
async function getOffer(outletId, kind) {
  const o = (await OutletOffer.findOne({ outletId, kind }).lean()) || { kind, isActive: false, offers: [], tiers: [] };
  const live = new Set((await Item.find({ _id: { $in: [...o.offers, ...o.tiers].map(x => x.itemId) }, outletId }).select('_id').lean()).map(i => String(i._id)));
  const keep = x => live.has(String(x.itemId));
  return { ...o, offers: o.offers.filter(keep), tiers: o.tiers.filter(keep) };
}

r.get('/outlet-offers', ah(async (req, res) => {
  res.json({ bogo: await getOffer(req.outlet._id, 'bogo'), freebie: await getOffer(req.outlet._id, 'freebie') });
}));

r.put('/outlet-offers/bogo', ah(async (req, res) => {
  const ids = arr(req.body.offers).map(o => o.itemId || o).filter(oid);
  const items = await Item.find({ _id: { $in: ids }, outletId: req.outlet._id }).select('name').lean();
  if (items.length !== ids.length) throw badRequest('Pick items of this outlet.');
  if (bool(req.body.isActive) && !items.length) throw badRequest('Pick at least one item for buy one get one.');
  const offer = await OutletOffer.findOneAndUpdate({ outletId: req.outlet._id, kind: 'bogo' }, { isActive: bool(req.body.isActive), offers: items.map(i => ({ itemId: i._id, name: i.name })) }, { upsert: true, new: true });
  res.json({ offer });
}));

r.put('/outlet-offers/freebie', ah(async (req, res) => {
  const tiers = arr(req.body.tiers).slice(0, 3);
  const items = await Item.find({ _id: { $in: tiers.map(t => t.itemId).filter(oid) }, outletId: req.outlet._id }).select('name').lean();
  const out = tiers.map(t => {
    const it = items.find(i => String(i._id) === String(t.itemId));
    if (!it) throw badRequest('Pick a free item of this outlet for every step.');
    if (!(num(t.minOrder) >= 99)) throw badRequest('A free gift starts at an order of ₹99 or more.');
    return { minOrder: num(t.minOrder), itemId: it._id, name: it.name };
  }).sort((a, b) => a.minOrder - b.minOrder);
  if (new Set(out.map(t => t.minOrder)).size !== out.length) throw badRequest('Each step needs a different order amount.');
  if (bool(req.body.isActive) && !out.length) throw badRequest('Add at least one step.');
  const offer = await OutletOffer.findOneAndUpdate({ outletId: req.outlet._id, kind: 'freebie' }, { isActive: bool(req.body.isActive), tiers: out }, { upsert: true, new: true });
  res.json({ offer });
}));

export default r;
