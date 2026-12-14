import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { TZ, daysBetween, istStart, addDays } from '../lib/dates.js';

const r2 = v => Math.round((Number(v) || 0) * 100) / 100;

/** The match for orders of a partner (one outlet or all) created between two India days. */
export const orderMatch = (partnerId, outletId, from, to) => ({
  partnerId: new mongoose.Types.ObjectId(String(partnerId)),
  ...(outletId ? { outletId: new mongoose.Types.ObjectId(String(outletId)) } : {}),
  createdAt: { $gte: istStart(from), $lt: istStart(addDays(to, 1)) },
});

const totalsStage = {
  $group: {
    _id: null,
    orders: { $sum: 1 },
    delivered: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] } },
    cancelled: { $sum: { $cond: [{ $regexMatch: { input: '$orderStatus', regex: /^cancelled/ } }, 1, 0] } },
    sales: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.subtotal', 0] } },
    commission: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.commission', 0] } },
    earnings: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$partnerEarning', 0] } },
    discounts: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.discount', 0] } },
    tax: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.tax', 0] } },
  },
};

const EMPTY = { orders: 0, delivered: 0, cancelled: 0, sales: 0, commission: 0, earnings: 0, discounts: 0, tax: 0 };

export async function totals(match) {
  const [t] = await Order.aggregate([{ $match: match }, totalsStage]);
  const out = { ...EMPTY, ...(t || {}) };
  delete out._id;
  for (const k of Object.keys(out)) out[k] = r2(out[k]);
  out.avgOrderValue = out.delivered ? r2(out.sales / out.delivered) : 0;
  return out;
}

/** One row per India day between `from` and `to`, zero-filled. */
export async function dailySeries(match, from, to) {
  const rows = await Order.aggregate([
    { $match: match },
    { $group: {
      _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } },
      orders: { $sum: 1 },
      sales: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.subtotal', 0] } },
      earnings: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$partnerEarning', 0] } },
      cancelled: { $sum: { $cond: [{ $regexMatch: { input: '$orderStatus', regex: /^cancelled/ } }, 1, 0] } },
    } },
  ]);
  const by = Object.fromEntries(rows.map(x => [x._id, x]));
  return daysBetween(from, to).map(d => ({ date: d, orders: by[d]?.orders || 0, sales: r2(by[d]?.sales), earnings: r2(by[d]?.earnings), cancelled: by[d]?.cancelled || 0 }));
}

export async function topItems(match, limit = 5) {
  const rows = await Order.aggregate([
    { $match: { ...match, orderStatus: 'delivered' } },
    { $unwind: '$items' },
    { $match: { 'items.isFree': { $ne: true } } },
    { $group: { _id: '$items.name', quantity: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.quantity', '$items.price'] } } } },
    { $sort: { quantity: -1 } },
    { $limit: limit },
  ]);
  return rows.map(x => ({ name: x._id, quantity: x.quantity, revenue: r2(x.revenue) }));
}

export async function byHour(match) {
  const rows = await Order.aggregate([
    { $match: match },
    { $group: { _id: { $hour: { date: '$createdAt', timezone: TZ } }, orders: { $sum: 1 } } },
  ]);
  const by = Object.fromEntries(rows.map(x => [x._id, x.orders]));
  return Array.from({ length: 24 }, (_, h) => ({ hour: h, label: `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`, orders: by[h] || 0 }));
}

export async function paymentMix(match) {
  const rows = await Order.aggregate([{ $match: { ...match, orderStatus: 'delivered' } }, { $group: { _id: '$payment.method', orders: { $sum: 1 }, amount: { $sum: '$pricing.total' } } }]);
  return rows.map(x => ({ method: x._id === 'COD' || x._id === 'CASH' ? 'Cash' : 'Online', orders: x.orders, amount: r2(x.amount) }));
}

export async function byOutlet(match) {
  const rows = await Order.aggregate([{ $match: match }, { $group: { _id: '$outletId', orders: { $sum: 1 }, sales: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$pricing.subtotal', 0] } }, earnings: { $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$partnerEarning', 0] } } } }]);
  return rows.map(x => ({ outletId: String(x._id), orders: x.orders, sales: r2(x.sales), earnings: r2(x.earnings) }));
}

/** Kitchen performance: acceptance, average prep minutes, cancellations by reason. */
export async function performance(match) {
  const [p] = await Order.aggregate([
    { $match: match },
    { $group: {
      _id: null,
      total: { $sum: 1 },
      accepted: { $sum: { $cond: [{ $ifNull: ['$acceptedAt', false] }, 1, 0] } },
      rejected: { $sum: { $cond: [{ $eq: ['$orderStatus', 'cancelled_by_restaurant'] }, 1, 0] } },
      byCustomer: { $sum: { $cond: [{ $eq: ['$orderStatus', 'cancelled_by_customer'] }, 1, 0] } },
      prepMs: { $sum: { $cond: [{ $and: ['$acceptedAt', '$readyAt'] }, { $subtract: ['$readyAt', '$acceptedAt'] }, 0] } },
      prepN: { $sum: { $cond: [{ $and: ['$acceptedAt', '$readyAt'] }, 1, 0] } },
      ratingSum: { $sum: { $ifNull: ['$rating.value', 0] } },
      ratingN: { $sum: { $cond: [{ $ifNull: ['$rating.value', false] }, 1, 0] } },
    } },
  ]);
  const x = p || { total: 0, accepted: 0, rejected: 0, byCustomer: 0, prepMs: 0, prepN: 0, ratingSum: 0, ratingN: 0 };
  return {
    orders: x.total,
    acceptanceRate: x.total ? Math.round((x.accepted / x.total) * 100) : 0,
    avgPrepMinutes: x.prepN ? Math.round(x.prepMs / x.prepN / 60000) : 0,
    cancellations: { byYou: x.rejected, byCustomer: x.byCustomer, rate: x.total ? Math.round(((x.rejected + x.byCustomer) / x.total) * 100) : 0 },
    rating: x.ratingN ? Math.round((x.ratingSum / x.ratingN) * 10) / 10 : 0,
    ratings: x.ratingN,
  };
}

export const pctChange = (now, before) => (before ? Math.round(((now - before) / before) * 1000) / 10 : now ? 100 : 0);
