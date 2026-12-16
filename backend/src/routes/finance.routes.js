import { Router } from 'express';
import { ah, badRequest, conflict, notFound } from '../lib/http.js';
import { num } from '../lib/validate.js';
import { Partner } from '../models/Partner.js';
import { Order } from '../models/Order.js';
import { Withdrawal, WalletTxn } from '../models/Finance.js';
import { commissionOf, rulesFor } from '../services/settings.js';
import { dailySeries, orderMatch, totals } from '../services/reports.js';
import { addDays, istDay, istStart, monthKey } from '../lib/dates.js';
import { notify } from '../services/notify.js';
import { randomCode } from '../services/codes.js';
import { REFERRAL } from '../data/defaults.js';

const r = Router();

/** Wallet, earnings at a glance (today, yesterday, 7 days, month), the last 30 days and recent wallet entries. */
r.get('/finance', ah(async (req, res) => {
  const p = req.partner;
  const today = istDay();
  const m = (from, to) => orderMatch(p._id, null, from, to);
  const [t, y, w, mo, daily, txns, rules, pending] = await Promise.all([
    totals(m(today, today)),
    totals(m(addDays(today, -1), addDays(today, -1))),
    totals(m(addDays(today, -6), today)),
    totals(m(`${today.slice(0, 8)}01`, today)),
    dailySeries(m(addDays(today, -29), today), addDays(today, -29), today),
    WalletTxn.find({ partnerId: p._id }).sort({ createdAt: -1 }).limit(30).lean(),
    rulesFor(p.type),
    Withdrawal.aggregate([{ $match: { partnerId: p._id, status: { $in: ['pending', 'processing'] } } }, { $group: { _id: null, n: { $sum: '$amount' } } }]),
  ]);
  const lifetime = await totals({ partnerId: p._id });
  res.json({
    wallet: { balance: p.walletBalance, pendingWithdrawal: pending[0]?.n || 0, minimumWithdrawal: rules.payouts.minimumWithdrawal, lifetimeEarnings: lifetime.earnings },
    summary: { today: t, yesterday: y, last7Days: w, thisMonth: mo },
    daily,
    transactions: txns,
    commissionPercent: await commissionOf(p),
    payoutCycle: rules.payouts.cycle,
  });
}));

r.post('/withdraw', ah(async (req, res) => {
  const p = await Partner.findById(req.partner._id);
  const rules = await rulesFor(p.type);
  const amount = Math.round(num(req.body.amount) * 100) / 100;
  if (!(amount > 0)) throw badRequest('Enter the amount to withdraw.');
  if (amount < rules.payouts.minimumWithdrawal) throw badRequest(`The minimum withdrawal is ₹${rules.payouts.minimumWithdrawal}.`);
  if (!p.accountNumber || !p.ifscCode) throw badRequest('Add your bank account first.');
  if (await Withdrawal.exists({ partnerId: p._id, status: 'pending' })) throw conflict('A withdrawal is already waiting. Try again once it is paid.', 'WITHDRAWAL_PENDING');
  // the balance is taken in one step, so two requests at once cannot both spend it
  const updated = await Partner.findOneAndUpdate({ _id: p._id, walletBalance: { $gte: amount } }, { $inc: { walletBalance: -amount, pendingWithdrawal: amount } }, { new: true });
  if (!updated) throw badRequest(`Your wallet has ₹${p.walletBalance.toFixed(2)}. Enter that or less.`);
  let w;
  try {
    w = await Withdrawal.create({ partnerId: p._id, amount, reference: `WD${Date.now().toString().slice(-8)}${randomCode(3)}`, bank: { bankName: p.bankName, accountLast4: p.accountNumber.slice(-4), ifscCode: p.ifscCode } });
  } catch (err) {
    // no request was recorded, so the money goes back in the wallet
    await Partner.updateOne({ _id: p._id }, { $inc: { walletBalance: amount, pendingWithdrawal: -amount } });
    throw err;
  }
  await WalletTxn.create({ partnerId: p._id, type: 'debit', amount, reason: 'withdrawal', withdrawalId: w._id, note: `Withdrawal ${w.reference}`, balanceAfter: updated.walletBalance });
  await notify(p._id, 'Withdrawal requested', `₹${amount.toFixed(2)} will reach ${p.bankName} •••• ${p.accountNumber.slice(-4)} in 1 to 2 working days.`, 'payment', '/earnings');
  res.status(201).json({ withdrawal: w, walletBalance: updated.walletBalance });
}));

r.get('/withdrawals', ah(async (req, res) => {
  res.json({ withdrawals: await Withdrawal.find({ partnerId: req.partner._id }).sort({ requestedAt: -1 }).limit(100).lean() });
}));

/** One statement per month: orders, sales, commission, GST on commission, TDS and net earnings. */
r.get('/invoices', ah(async (req, res) => {
  const p = req.partner;
  const months = Math.min(24, Math.max(1, Number(req.query.months) || 6));
  const rules = await rulesFor(p.type);
  const now = monthKey();
  const joined = monthKey(p.createdAt);
  const list = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(Date.UTC(Number(now.slice(0, 4)), Number(now.slice(5, 7)) - 1 - i, 1));
    const key = d.toISOString().slice(0, 7);
    const from = `${key}-01`;
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    const t = await totals(orderMatch(p._id, null, from, last));
    if (key < joined && !t.orders) break; // nothing to state before the partner joined
    const gstOnCommission = Math.round(t.commission * rules.tax.gstOnCommissionPercent) / 100;
    const tds = Math.round(t.sales * rules.tax.tdsPercent) / 100;
    list.push({
      id: `INV-${key.replace('-', '')}-${String(p._id).slice(-5).toUpperCase()}`,
      month: key,
      label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      status: key === now ? 'open' : 'final',
      orders: t.delivered,
      sales: t.sales,
      commission: t.commission,
      gstOnCommission,
      tds,
      discounts: t.discounts,
      earnings: Math.round((t.earnings - gstOnCommission - tds) * 100) / 100,
    });
  }
  res.json({ invoices: list, gstNumber: p.gstNumber || '', panNumber: p.panNumber || '', businessName: p.businessName, tax: rules.tax });
}));

/** The orders behind one month's statement. */
r.get('/invoices/:month/orders', ah(async (req, res) => {
  if (!/^\d{4}-\d{2}$/.test(req.params.month)) throw notFound('Unknown month.');
  const from = istStart(`${req.params.month}-01`);
  const [y, m] = req.params.month.split('-').map(Number);
  const to = istStart(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10));
  const orders = await Order.find({ partnerId: req.partner._id, orderStatus: 'delivered', createdAt: { $gte: from, $lt: to } }).select('orderId createdAt pricing partnerEarning outletId').sort({ createdAt: 1 }).lean();
  res.json({ orders });
}));

r.get('/rules', ah(async (req, res) => {
  const rules = await rulesFor(req.partner.type);
  res.json({ ...rules, commission: { ...rules.commission, percent: await commissionOf(req.partner) }, referral: REFERRAL });
}));

export default r;
