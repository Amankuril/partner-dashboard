import { Router } from 'express';
import mongoose from 'mongoose';
import { ah } from '../lib/http.js';
import { Outlet } from '../models/Outlet.js';
import { Item } from '../models/Item.js';
import { periodOf, addDays, istDay } from '../lib/dates.js';
import { byHour, byOutlet, dailySeries, orderMatch, paymentMix, pctChange, performance, topItems, totals } from '../services/reports.js';

const r = Router();

/** Earnings and sales for any period, for one outlet or all of them (Daily Sales & Reports). */
r.get('/reports', ah(async (req, res) => {
  const { from, to, prevFrom, prevTo } = periodOf(req.query.range || 'week', req.query.from, req.query.to);
  const outlets = await Outlet.find({ partnerId: req.partner._id, deletedAt: null }).select('name').lean();
  const outletId = req.query.outlet && req.query.outlet !== 'all' && outlets.some(o => String(o._id) === req.query.outlet) ? req.query.outlet : null;
  const match = orderMatch(req.partner._id, outletId, from, to);
  const [now, prev, series, items, hours, pay, outletsRows] = await Promise.all([
    totals(match), totals(orderMatch(req.partner._id, outletId, prevFrom, prevTo)), dailySeries(match, from, to), topItems(match, 10), byHour(match), paymentMix(match), byOutlet(match),
  ]);
  res.json({
    period: { from, to, range: req.query.range || 'week' },
    outlet: outletId || 'all',
    outlets: outlets.map(o => ({ id: String(o._id), name: o.name })),
    totals: now,
    previous: prev,
    change: Object.fromEntries(['orders', 'sales', 'earnings', 'avgOrderValue', 'cancelled'].map(k => [k, pctChange(now[k], prev[k])])),
    series,
    topItems: items,
    peakHours: hours,
    paymentMix: pay,
    byOutlet: outletsRows.map(x => ({ ...x, name: outlets.find(o => String(o._id) === x.outletId)?.name || 'Removed outlet' })),
  });
}));

/** The dashboard's insight cards for the current outlet over the last `days` days. */
r.get('/insights', ah(async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 7));
  const today = istDay();
  const from = addDays(today, -(days - 1));
  const scope = req.query.outlet === 'all' ? null : req.outlet._id;
  const match = orderMatch(req.partner._id, scope, from, today);
  const prevMatch = orderMatch(req.partner._id, scope, addDays(from, -days), addDays(from, -1));
  const [perf, prevPerf, items, hours, series, t] = await Promise.all([performance(match), performance(prevMatch), topItems(match, 5), byHour(match), dailySeries(match, from, today), totals(match)]);
  const catalog = await Item.aggregate([
    { $match: { outletId: new mongoose.Types.ObjectId(String(req.outlet._id)) } },
    { $group: {
      _id: null,
      total: { $sum: 1 },
      off: { $sum: { $cond: ['$isAvailable', 0, 1] } },
      low: { $sum: { $cond: [{ $and: [{ $ne: ['$stockQty', null] }, { $ne: ['$lowStockThreshold', null] }, { $gt: ['$stockQty', 0] }, { $lte: ['$stockQty', '$lowStockThreshold'] }] }, 1, 0] } },
      out: { $sum: { $cond: [{ $and: [{ $ne: ['$stockQty', null] }, { $lte: ['$stockQty', 0] }] }, 1, 0] } },
      noImage: { $sum: { $cond: [{ $eq: [{ $size: { $ifNull: ['$images', []] } }, 0] }, 1, 0] } },
    } },
  ]);
  res.json({
    days,
    ...perf,
    previous: prevPerf,
    totals: t,
    topItems: items,
    byHour: hours,
    peakHour: hours.reduce((best, h) => (h.orders > best.orders ? h : best), { orders: 0, label: '' }),
    series,
    catalog: catalog[0] ? { total: catalog[0].total, unavailable: catalog[0].off, lowStock: catalog[0].low, outOfStock: catalog[0].out, withoutImage: catalog[0].noImage } : { total: 0, unavailable: 0, lowStock: 0, outOfStock: 0, withoutImage: 0 },
  });
}));

export default r;
