import { Router } from 'express';
import { ah, badRequest, conflict, notFound } from '../lib/http.js';
import { str } from '../lib/validate.js';
import { Order } from '../models/Order.js';
import { Return } from '../models/Return.js';
import { Item } from '../models/Item.js';
import { Partner } from '../models/Partner.js';
import { WalletTxn } from '../models/Finance.js';
import { notify } from '../services/notify.js';
import { restock } from '../services/stock.js';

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
  let o = oid(req.params.id) && (await Order.findOne({ _id: req.params.id, partnerId: req.partner._id }));
  if (!o) throw notFound('Order not found.');
  const to = str(req.body.orderStatus);
  if (!(NEXT[o.orderStatus] || []).includes(to)) throw conflict(`An order that is ${o.orderStatus.replace(/_/g, ' ')} cannot be moved to ${to.replace(/_/g, ' ')}.`, 'BAD_TRANSITION');
  if (to === 'cancelled_by_restaurant' && str(req.body.note).length < 3) throw badRequest('Tell the customer why the order is cancelled.');
  const now = new Date();
  const note = str(req.body.note);
  // The move is claimed in one step: of two clicks (or two open tabs) only one gets through, so the wallet is
  // credited and the stock put back once.
  const from = o.orderStatus;
  const stamp = { confirmed: 'acceptedAt', ready_for_pickup: 'readyAt', delivered: 'deliveredAt' }[to];
  o = await Order.findOneAndUpdate(
    { _id: o._id, orderStatus: from },
    { $set: { orderStatus: to, ...(stamp ? { [stamp]: now } : {}), ...(to === 'cancelled_by_restaurant' ? { cancellationReason: note } : {}) }, $push: { timeline: { status: to, at: now, note } } },
    { new: true },
  );
  if (!o) throw conflict('This order was just updated somewhere else. Refresh to see it.', 'BAD_TRANSITION');
  // grocery: what was taken from stock for this order goes back on the shelf
  if (to === 'cancelled_by_restaurant' && req.partner.type === 'grocery') await restock(o.outletId, o.items, 'order', `Order ${o.orderId} cancelled`);
  if (to === 'delivered') {
    let p;
    try {
      p = await Partner.findByIdAndUpdate(req.partner._id, { $inc: { walletBalance: o.partnerEarning } }, { new: true });
    } catch (err) {
      // not credited: put the order back so it can be marked delivered again
      await Order.updateOne({ _id: o._id }, { $set: { orderStatus: from }, $unset: { deliveredAt: 1 }, $pop: { timeline: 1 } });
      throw err;
    }
    await WalletTxn.create({ partnerId: p._id, type: 'credit', amount: o.partnerEarning, reason: 'order', orderId: o._id, note: `Order ${o.orderId}`, balanceAfter: p.walletBalance });
    await Item.updateMany({ _id: { $in: o.items.map(i => i.itemId).filter(Boolean) } }, { $inc: { ordersCount: 1 } });
    await notify(p._id, 'Payment received', `₹${o.partnerEarning.toFixed(2)} for order ${o.orderId} is in your wallet.`, 'payment', '/earnings');
  }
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
    Order.aggregate([{ $match: { partnerId: req.partner._id, 'rating.value': { $exists: true }, ...(req.query.outlet !== 'all' ? { outletId: req.outlet._id } : {}) } }, { $group: { _id: '$rating.value', n: { $sum: 1 }, replied: { $sum: { $cond: [{ $gt: ['$rating.reply', ''] }, 1, 0] } } } }]),
  ]);
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  agg.forEach(a => { breakdown[a._id] = a.n; });
  const total = Object.values(breakdown).reduce((s, n) => s + n, 0);
  const rating = total ? Object.entries(breakdown).reduce((s, [k, n]) => s + Number(k) * n, 0) / total : 0;
  const replied = agg.reduce((s, a) => s + a.replied, 0); // of every rating, whatever filter the list has
  res.json({
    reviews: rows.map(o => ({ id: String(o._id), orderId: o.orderId, customerName: o.customerName, rating: o.rating.value, comment: o.rating.comment || '', createdAt: o.rating.createdAt || o.createdAt, items: o.items.map(i => i.name), reply: o.rating.reply || '', repliedAt: o.rating.repliedAt || null })),
    summary: { rating: Math.round(rating * 10) / 10, totalRatings: total, breakdown, replyRate: total ? Math.round((replied / total) * 100) : 0 },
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
  const restocked = !!req.body.restock;
  const own = await ownReturn(req);
  // claimed in one step, so a double click does not restock twice
  const x = await Return.findOneAndUpdate(
    { _id: own._id, status: 'approved' },
    { $set: { status: 'received', restocked }, $push: { history: { status: 'received', at: new Date(), note: restocked ? 'Restocked' : 'Not restocked' } } },
    { new: true },
  );
  if (!x) throw conflict(own.status === 'requested' ? 'Approve the return first.' : 'This return is already closed.');
  if (restocked) {
    // the return lists the product; the order says which variant of it was sold
    const order = await Order.findById(x.orderId).select('items').lean();
    const lines = x.items.map(l => {
      const sold = (order?.items || []).filter(i => String(i.itemId) === String(l.itemId));
      return { itemId: l.itemId, quantity: l.quantity, variantName: l.variantName || (sold.length === 1 ? sold[0].variantName : undefined) };
    });
    await restock(x.outletId, lines, 'return', `Return for ${x.orderNumber}`);
  }
  res.json({ return: x });
}));

export default r;
