import { Router } from 'express';
import { ah, badRequest, conflict, notFound } from '../lib/http.js';
import { str } from '../lib/validate.js';
import { Order } from '../models/Order.js';
import { Return } from '../models/Return.js';
import { Item } from '../models/Item.js';
import { Partner } from '../models/Partner.js';
import { StockMovement } from '../models/Misc.js';
import { WalletTxn } from '../models/Finance.js';
import { notify } from '../services/notify.js';

const r = Router();
const oid = v => /^[a-f\d]{24}$/i.test(String(v || ''));

/** Which tab of the Orders screen a stored status falls in. */
export const TAB_STATUSES = {
  new: ['created'],
  preparing: ['confirmed', 'preparing'],
  ready: ['ready_for_pickup', 'picked_up'],
  delivered: ['delivered'],
  cancelled: ['cancelled_by_restaurant', 'cancelled_by_customer'],
};

/** The moves a partner may make on an order. Delivery itself is confirmed by the delivery partner. */
const NEXT = {
  created: ['confirmed', 'cancelled_by_restaurant'],
  confirmed: ['preparing', 'ready_for_pickup', 'cancelled_by_restaurant'],
  preparing: ['ready_for_pickup', 'cancelled_by_restaurant'],
  ready_for_pickup: ['picked_up'],
  picked_up: ['delivered'],
};

/** Orders of the current outlet, or of every outlet (`outlet=all`). */
r.get('/orders', ah(async (req, res) => {
  const q = { partnerId: req.partner._id };
  if (req.query.outlet !== 'all') q.outletId = req.outlet._id;
  if (TAB_STATUSES[req.query.status]) q.orderStatus = { $in: TAB_STATUSES[req.query.status] };
  if (req.query.q) q.$or = [{ orderId: new RegExp(String(req.query.q).replace(/[^\w-]/g, ''), 'i') }, { customerName: new RegExp(String(req.query.q).replace(/[^\w\s]/g, ''), 'i') }];
  if (req.query.from) q.createdAt = { ...(q.createdAt || {}), $gte: new Date(req.query.from) };
  if (req.query.to) q.createdAt = { ...(q.createdAt || {}), $lte: new Date(req.query.to) };
  const limit = Math.min(200, Number(req.query.limit) || 100);
  const base = { ...q };
  delete base.orderStatus;
  const [orders, counts] = await Promise.all([
    Order.find(q).sort({ createdAt: -1 }).limit(limit).lean(),
    Order.aggregate([{ $match: base }, { $group: { _id: '$orderStatus', n: { $sum: 1 } } }]),
  ]);
  const byStatus = Object.fromEntries(counts.map(c => [c._id, c.n]));
  const tabCounts = Object.fromEntries(Object.entries(TAB_STATUSES).map(([tab, list]) => [tab, list.reduce((s, st) => s + (byStatus[st] || 0), 0)]));
  res.json({ orders, counts: tabCounts });
}));

r.get('/orders/:id', ah(async (req, res) => {
  const o = oid(req.params.id) && (await Order.findOne({ _id: req.params.id, partnerId: req.partner._id }).lean());
  if (!o) throw notFound('Order not found.');
  res.json({ order: o });
}));

r.patch('/orders/:id/status', ah(async (req, res) => {
  const o = oid(req.params.id) && (await Order.findOne({ _id: req.params.id, partnerId: req.partner._id }));
  if (!o) throw notFound('Order not found.');
  const to = str(req.body.orderStatus);
  if (!(NEXT[o.orderStatus] || []).includes(to)) throw conflict(`An order that is ${o.orderStatus.replace(/_/g, ' ')} cannot be moved to ${to.replace(/_/g, ' ')}.`, 'BAD_TRANSITION');
  if (to === 'cancelled_by_restaurant' && str(req.body.note).length < 3) throw badRequest('Tell the customer why the order is cancelled.');
  o.orderStatus = to;
  o.timeline.push({ status: to, at: new Date(), note: str(req.body.note) });
  if (to === 'confirmed') o.acceptedAt = new Date();
  if (to === 'ready_for_pickup') o.readyAt = new Date();
  if (to === 'cancelled_by_restaurant') {
    o.cancellationReason = str(req.body.note);
    // grocery: what was taken from stock for this order goes back on the shelf
    if (req.partner.type === 'grocery') {
      for (const line of o.items) {
        if (!line.itemId || line.isFree) continue;
        const it = await Item.findById(line.itemId);
        if (it?.stockQty != null) {
          const before = it.stockQty;
          it.stockQty += line.quantity;
          await it.save();
          await StockMovement.create({ outletId: o.outletId, itemId: it._id, change: line.quantity, before, after: it.stockQty, source: 'order', note: `Order ${o.orderId} cancelled` });
        }
      }
    }
  }
  if (to === 'delivered') {
    o.deliveredAt = new Date();
    const p = await Partner.findByIdAndUpdate(req.partner._id, { $inc: { walletBalance: o.partnerEarning } }, { new: true });
    await WalletTxn.create({ partnerId: p._id, type: 'credit', amount: o.partnerEarning, reason: 'order', orderId: o._id, note: `Order ${o.orderId}`, balanceAfter: p.walletBalance });
    await Item.updateMany({ _id: { $in: o.items.map(i => i.itemId).filter(Boolean) } }, { $inc: { ordersCount: 1 } });
    await notify(p._id, 'Payment received', `₹${o.partnerEarning.toFixed(2)} for order ${o.orderId} is in your wallet.`, 'payment', '/earnings');
  }
  await o.save();
  res.json({ order: o });
}));

// ---------- reviews & complaints (ratings customers leave on delivered orders) ----------

r.get('/reviews', ah(async (req, res) => {
  const q = { partnerId: req.partner._id, 'rating.value': { $exists: true } };
  if (req.query.outlet !== 'all') q.outletId = req.outlet._id;
  if (req.query.stars) q['rating.value'] = Number(req.query.stars);
  if (req.query.replied === 'no') q['rating.reply'] = { $in: [null, ''] };
  const limit = Math.min(200, Number(req.query.limit) || 50);
  const [rows, agg] = await Promise.all([
    Order.find(q).sort({ 'rating.createdAt': -1 }).limit(limit).select('orderId customerName items rating outletId createdAt').lean(),
    Order.aggregate([{ $match: { partnerId: req.partner._id, 'rating.value': { $exists: true }, ...(req.query.outlet !== 'all' ? { outletId: req.outlet._id } : {}) } }, { $group: { _id: '$rating.value', n: { $sum: 1 } } }]),
  ]);
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  agg.forEach(a => { breakdown[a._id] = a.n; });
  const total = Object.values(breakdown).reduce((s, n) => s + n, 0);
  const rating = total ? Object.entries(breakdown).reduce((s, [k, n]) => s + Number(k) * n, 0) / total : 0;
  const replied = rows.filter(x => x.rating?.reply).length;
  res.json({
    reviews: rows.map(o => ({ id: String(o._id), orderId: o.orderId, customerName: o.customerName, rating: o.rating.value, comment: o.rating.comment || '', createdAt: o.rating.createdAt || o.createdAt, items: o.items.map(i => i.name), reply: o.rating.reply || '', repliedAt: o.rating.repliedAt || null })),
    summary: { rating: Math.round(rating * 10) / 10, totalRatings: total, breakdown, replyRate: rows.length ? Math.round((replied / rows.length) * 100) : 0 },
  });
}));

r.post('/reviews/:id/reply', ah(async (req, res) => {
  const reply = str(req.body.reply);
  if (reply.length < 2) throw badRequest('Write a reply.');
  if (reply.length > 500) throw badRequest('Keep the reply under 500 characters.');
  const o = oid(req.params.id) && (await Order.findOne({ _id: req.params.id, partnerId: req.partner._id, 'rating.value': { $exists: true } }));
  if (!o) throw notFound('Review not found.');
  o.rating.reply = reply;
  o.rating.repliedAt = new Date();
  await o.save();
  res.json({ reply: o.rating.reply, repliedAt: o.rating.repliedAt });
}));

/** A complaint is a 1 or 2 star rating. */
r.get('/complaints', ah(async (req, res) => {
  const q = { partnerId: req.partner._id, 'rating.value': { $lte: 2 } };
  if (req.query.outlet !== 'all') q.outletId = req.outlet._id;
  const rows = await Order.find(q).sort({ 'rating.createdAt': -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).lean();
  res.json({ complaints: rows.map(o => ({ id: String(o._id), orderId: o.orderId, rating: o.rating.value, issue: o.rating.comment || `${o.rating.value}-star rating with no comment`, items: o.items.map(i => i.name), customerName: o.customerName, createdAt: o.rating.createdAt || o.createdAt, total: o.pricing.total, reply: o.rating.reply || '', status: o.rating.reply ? 'responded' : 'open' })) });
}));

// ---------- returns (grocery) ----------

const RETURN_TABS = { open: ['requested', 'approved'], closed: ['rejected', 'received', 'refunded'], all: ['requested', 'approved', 'rejected', 'received', 'refunded'] };

r.get('/returns', ah(async (req, res) => {
  const list = RETURN_TABS[req.query.status] || RETURN_TABS.open;
  const q = { partnerId: req.partner._id, status: { $in: list } };
  const [returns, actionNeeded] = await Promise.all([
    Return.find(q).sort({ createdAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).lean(),
    Return.countDocuments({ partnerId: req.partner._id, status: 'requested' }),
  ]);
  res.json({ returns, actionNeeded });
}));

const ownReturn = async req => {
  const x = oid(req.params.id) && (await Return.findOne({ _id: req.params.id, partnerId: req.partner._id }));
  if (!x) throw notFound('Return not found.');
  return x;
};

r.patch('/returns/:id/approve', ah(async (req, res) => {
  const x = await ownReturn(req);
  if (x.status !== 'requested') throw conflict('Only a new request can be approved.');
  x.status = 'approved';
  x.history.push({ status: 'approved', at: new Date() });
  await x.save();
  res.json({ return: x });
}));

r.patch('/returns/:id/reject', ah(async (req, res) => {
  const x = await ownReturn(req);
  if (x.status !== 'requested') throw conflict('Only a new request can be rejected.');
  if (str(req.body.reason).length < 3) throw badRequest('Tell the customer why.');
  x.status = 'rejected';
  x.rejectReason = str(req.body.reason);
  x.history.push({ status: 'rejected', at: new Date(), note: x.rejectReason });
  await x.save();
  res.json({ return: x });
}));

/** The items came back. `restock` puts them back in stock. */
r.patch('/returns/:id/received', ah(async (req, res) => {
  const x = await ownReturn(req);
  if (x.status !== 'approved') throw conflict('Approve the return first.');
  x.status = 'received';
  x.restocked = !!req.body.restock;
  x.history.push({ status: 'received', at: new Date(), note: x.restocked ? 'Restocked' : 'Not restocked' });
  if (x.restocked) {
    for (const line of x.items) {
      const it = line.itemId && (await Item.findById(line.itemId));
      if (it && it.stockQty != null) {
        const before = it.stockQty;
        it.stockQty += line.quantity;
        await it.save();
        await StockMovement.create({ outletId: x.outletId, itemId: it._id, change: line.quantity, before, after: it.stockQty, source: 'return', note: `Return for ${x.orderNumber}` });
      }
    }
  }
  await x.save();
  res.json({ return: x });
}));

export default r;
