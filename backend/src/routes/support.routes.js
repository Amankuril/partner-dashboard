import { Router } from 'express';
import { ah, badRequest, conflict, notFound } from '../lib/http.js';
import { arr, num, str } from '../lib/validate.js';
import { Feedback, Notification, Ticket, CmsPage } from '../models/Misc.js';
import { Partner } from '../models/Partner.js';
import { ticketId } from '../services/codes.js';
import { notify } from '../services/notify.js';
import { FAQS, REFERRAL } from '../data/defaults.js';

const r = Router();
const oid = v => /^[a-f\d]{24}$/i.test(String(v || ''));

// ---------- notifications (the bell) ----------

r.get('/notifications', ah(async (req, res) => {
  const q = { partnerId: req.partner._id };
  if (req.query.category && req.query.category !== 'all') q.category = req.query.category;
  if (req.query.unread === 'true') q.isRead = false;
  const [items, unreadCount] = await Promise.all([
    Notification.find(q).sort({ createdAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 50)).lean(),
    Notification.countDocuments({ partnerId: req.partner._id, isRead: false }),
  ]);
  res.json({ items, unreadCount });
}));

r.patch('/notifications/read-all', ah(async (req, res) => {
  await Notification.updateMany({ partnerId: req.partner._id, isRead: false }, { isRead: true });
  res.json({ ok: true });
}));

r.patch('/notifications/:id/read', ah(async (req, res) => {
  if (!oid(req.params.id)) throw notFound();
  await Notification.updateOne({ _id: req.params.id, partnerId: req.partner._id }, { isRead: true });
  res.json({ ok: true });
}));

r.delete('/notifications', ah(async (req, res) => {
  await Notification.deleteMany({ partnerId: req.partner._id });
  res.json({ ok: true });
}));

r.delete('/notifications/:id', ah(async (req, res) => {
  if (!oid(req.params.id)) throw notFound();
  await Notification.deleteOne({ _id: req.params.id, partnerId: req.partner._id });
  res.json({ ok: true });
}));

// ---------- help tickets ----------

const CATEGORIES = ['orders', 'payments', 'menu', 'account', 'technical', 'general'];

r.get('/support/faqs', (_req, res) => res.json({ faqs: FAQS, contact: { phone: '1800-000-0000', email: 'partners@example.com', hours: 'Every day, 8 am to 11 pm' } }));

r.get('/support/tickets', ah(async (req, res) => {
  const q = { partnerId: req.partner._id };
  if (req.query.status && req.query.status !== 'all') q.status = req.query.status === 'open' ? { $in: ['open', 'in-progress'] } : String(req.query.status);
  res.json({ tickets: await Ticket.find(q).sort({ updatedAt: -1 }).limit(100).lean() });
}));

r.post('/support/tickets', ah(async (req, res) => {
  const b = req.body || {};
  if (str(b.subject).length < 4) throw badRequest('Write a short subject.');
  if (str(b.description).length < 10) throw badRequest('Describe the problem in a sentence or two.');
  const t = await Ticket.create({
    partnerId: req.partner._id, ticketId: ticketId(), subject: str(b.subject), description: str(b.description),
    category: CATEGORIES.includes(b.category) ? b.category : 'general', priority: ['low', 'medium', 'high'].includes(b.priority) ? b.priority : 'medium',
    orderRef: str(b.orderRef), attachments: arr(b.attachments).slice(0, 4),
    messages: [{ from: 'partner', text: str(b.description) }, { from: 'support', text: 'Thanks for reaching out. Your ticket is with our partner support team and we will reply here within 24 hours.' }],
  });
  await notify(req.partner._id, `Ticket ${t.ticketId} created`, t.subject, 'support', `/support?ticket=${t._id}`);
  res.status(201).json({ ticket: t });
}));

r.get('/support/tickets/:id', ah(async (req, res) => {
  const t = oid(req.params.id) && (await Ticket.findOne({ _id: req.params.id, partnerId: req.partner._id }).lean());
  if (!t) throw notFound('Ticket not found.');
  res.json({ ticket: t });
}));

r.post('/support/tickets/:id/messages', ah(async (req, res) => {
  const t = oid(req.params.id) && (await Ticket.findOne({ _id: req.params.id, partnerId: req.partner._id }));
  if (!t) throw notFound('Ticket not found.');
  if (t.status === 'closed') throw conflict('This ticket is closed. Open a new one.');
  const text = str(req.body.text);
  if (!text) throw badRequest('Write a message.');
  t.messages.push({ from: 'partner', text: text.slice(0, 2000) });
  if (t.status === 'resolved') t.status = 'open';
  await t.save();
  res.json({ ticket: t });
}));

r.patch('/support/tickets/:id/close', ah(async (req, res) => {
  const t = oid(req.params.id) && (await Ticket.findOneAndUpdate({ _id: req.params.id, partnerId: req.partner._id }, { status: 'closed' }, { new: true }));
  if (!t) throw notFound('Ticket not found.');
  res.json({ ticket: t });
}));

// ---------- feedback, policies, referral ----------

r.post('/feedback', ah(async (req, res) => {
  const rating = Math.round(num(req.body.rating));
  if (rating < 1 || rating > 5) throw badRequest('Pick 1 to 5 stars.');
  const f = await Feedback.create({ partnerId: req.partner._id, rating, category: str(req.body.category) || 'general', comment: str(req.body.comment).slice(0, 1000) });
  res.status(201).json({ feedback: f });
}));

r.get('/feedback', ah(async (req, res) => {
  res.json({ feedback: await Feedback.find({ partnerId: req.partner._id }).sort({ createdAt: -1 }).limit(20).lean() });
}));

r.get('/cms', ah(async (_req, res) => {
  res.json({ pages: await CmsPage.find().select('slug title summary updatedAt').sort({ title: 1 }).lean() });
}));

r.get('/cms/:slug', ah(async (req, res) => {
  const page = await CmsPage.findOne({ slug: req.params.slug }).lean();
  if (!page) throw notFound('Page not found.');
  res.json({ page });
}));

r.get('/referral', ah(async (req, res) => {
  const list = await Partner.find({ referredBy: req.partner._id }).select('businessName type createdAt status').sort({ createdAt: -1 }).lean();
  res.json({
    code: req.partner.referralCode,
    reward: REFERRAL.rewardPerApproval,
    limit: REFERRAL.limit,
    note: REFERRAL.note,
    stats: { invited: list.length, approved: list.filter(x => x.status === 'approved').length, earned: 0 },
    referrals: list.map(x => ({ id: String(x._id), name: x.businessName, type: x.type, joinedAt: x.createdAt, status: x.status })),
  });
}));

export default r;
