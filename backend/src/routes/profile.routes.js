import { Router } from 'express';
import { ah, assertValid, badRequest, conflict } from '../lib/http.js';
import { RX, bool, digits, futureDate, str, upper } from '../lib/validate.js';
import { Outlet } from '../models/Outlet.js';
import { Order } from '../models/Order.js';
import { Withdrawal } from '../models/Finance.js';
import { fileUrl, uploadImage } from '../middleware/upload.js';
import { partnerView } from '../services/serialize.js';
import { commissionOf, docsFor } from '../services/settings.js';
import { notify } from '../services/notify.js';
import { sellsFood } from '../data/defaults.js';

const r = Router();

r.get('/me', ah(async (req, res) => {
  const outlets = await Outlet.find({ partnerId: req.partner._id, deletedAt: null }).sort({ createdAt: 1 }).select('name outletCode city area isAcceptingOrders pausedUntil status logo').lean();
  res.json({ partner: partnerView(req.partner), outlets, commissionPercent: await commissionOf(req.partner) });
}));

/** Look (light / dark / system), alert settings and the outlet the dashboard is on. */
r.patch('/me/preferences', ah(async (req, res) => {
  const p = req.partner;
  if (req.body.themeMode !== undefined) {
    if (!['light', 'dark', 'system'].includes(req.body.themeMode)) throw badRequest('Unknown theme.');
    p.themeMode = req.body.themeMode;
  }
  if (req.body.alertSettings && typeof req.body.alertSettings === 'object') {
    const a = req.body.alertSettings;
    p.alertSettings = {
      ...(p.alertSettings || {}),
      ...(a.sound !== undefined ? { sound: str(a.sound) } : {}),
      ...(a.volume !== undefined ? { volume: Math.max(0, Math.min(100, Number(a.volume) || 0)) } : {}),
      ...(a.repeat !== undefined ? { repeat: bool(a.repeat) } : {}),
      ...(a.desktop !== undefined ? { desktop: bool(a.desktop) } : {}),
      ...(a.autoAccept !== undefined ? { autoAccept: bool(a.autoAccept) } : {}),
    };
    p.markModified('alertSettings');
  }
  if (req.body.currentOutletId !== undefined) {
    const o = await Outlet.findOne({ _id: req.body.currentOutletId, partnerId: p._id, deletedAt: null });
    if (!o) throw badRequest('That outlet is not yours.');
    p.currentOutletId = o._id;
  }
  await p.save();
  res.json({ partner: partnerView(p) });
}));

/** Any photo the signed-in partner picks (menu items, outlet photos, ticket attachments). */
r.post('/uploads', uploadImage.single('file'), (req, res) => {
  if (!req.file) throw badRequest('Choose a file to upload.');
  res.json({ url: fileUrl(req, req.file.filename) });
});

/** Business and owner details. */
r.put('/profile', ah(async (req, res) => {
  const b = req.body || {};
  const e = {};
  if (b.businessName !== undefined && str(b.businessName).length < 2) e.businessName = 'Enter the name.';
  if (b.description !== undefined && str(b.description).length > 500) e.description = 'Keep the description under 500 characters.';
  if (b.ownerName !== undefined && str(b.ownerName).length < 2) e.ownerName = 'Enter the owner name.';
  if (b.ownerEmail !== undefined && !RX.email.test(str(b.ownerEmail))) e.ownerEmail = 'Enter a valid email.';
  if (b.primaryContactNumber !== undefined && !RX.mobile.test(str(b.primaryContactNumber))) e.primaryContactNumber = 'Enter a valid 10-digit contact number.';
  assertValid(e);
  for (const k of ['businessName', 'description', 'ownerName', 'ownerEmail', 'primaryContactNumber']) if (b[k] !== undefined) req.partner[k] = str(b[k]);
  for (const k of ['logo', 'ownerImage']) if (b[k] !== undefined) req.partner[k] = b[k];
  await req.partner.save();
  res.json({ partner: partnerView(req.partner) });
}));

/** The payout bank account. */
r.put('/profile/bank', ah(async (req, res) => {
  const b = req.body || {};
  const e = {};
  if (str(b.accountHolderName).length < 2) e.accountHolderName = 'Enter the account holder name.';
  if (str(b.bankName).length < 2) e.bankName = 'Enter the bank name.';
  if (!RX.acc.test(digits(b.accountNumber))) e.accountNumber = 'Account number is 9 to 18 digits.';
  if (digits(b.confirmAccountNumber) !== digits(b.accountNumber)) e.confirmAccountNumber = 'Account numbers do not match.';
  if (!RX.ifsc.test(upper(b.ifscCode))) e.ifscCode = 'IFSC looks wrong (like SBIN0001234).';
  if (str(b.upiId) && !RX.upi.test(str(b.upiId))) e.upiId = 'UPI ID looks wrong (like name@bank).';
  assertValid(e);
  const p = req.partner;
  Object.assign(p, { accountHolderName: str(b.accountHolderName), bankName: str(b.bankName), accountNumber: digits(b.accountNumber), ifscCode: upper(b.ifscCode), accountType: b.accountType === 'current' ? 'current' : 'savings', upiId: str(b.upiId), bankUpdatedAt: new Date() });
  await p.save();
  await notify(p._id, 'Bank account updated', `Payouts will now go to ${p.bankName} •••• ${p.accountNumber.slice(-4)}.`, 'payment', '/earnings');
  res.json({ partner: partnerView(p) });
}));

const docValues = p => ({
  panNumber: p.panNumber || '', nameOnPan: p.nameOnPan || '', panImage: p.panImage || '',
  gstRegistered: !!p.gstRegistered, gstNumber: p.gstNumber || '', gstImage: p.gstImage || '',
  fssaiNumber: p.fssaiNumber || '', fssaiExpiry: p.fssaiExpiry ? p.fssaiExpiry.toISOString().slice(0, 10) : '', fssaiImage: p.fssaiImage || '',
  storeFrontImage: p.storeFrontImage || '', storeInsideImage: p.storeInsideImage || '', storeSignboardImage: p.storeSignboardImage || '',
});

const daysLeft = d => (d ? Math.ceil((d.getTime() - Date.now()) / 86400000) : null);

/** PAN, GST and FSSAI on file. In Aodo a change waits for the admin; here it applies at once. */
r.get('/documents', ah(async (req, res) => {
  const p = req.partner;
  res.json({ fields: await docsFor(p.type), values: docValues(p), updatedAt: p.documentsUpdatedAt, review: { status: 'approved' }, fssaiExpiresInDays: daysLeft(p.fssaiExpiry) });
}));

r.put('/documents', ah(async (req, res) => {
  const p = req.partner;
  const old = docValues(p);
  const b = { ...old, ...req.body };
  const e = {};
  // a document the platform requires can be replaced but not removed
  const fields = await docsFor(p.type);
  const food = p.type === 'restaurant' || sellsFood(p.storeType);
  const required = key => fields.some(d => d.key === key && d.required && (food || !d.foodOnly));
  for (const [key, label, number, image] of [['pan', 'PAN', 'panNumber', 'panImage'], ['fssai', 'FSSAI', 'fssaiNumber', 'fssaiImage']]) {
    if (!required(key)) continue;
    if (old[number] && !str(b[number])) e[number] = `Your ${label} number is required.`;
    if (old[image] && !b[image]) e[image] = `Keep a photo of your ${label} on file.`;
  }
  if (b.panNumber && !RX.pan.test(upper(b.panNumber))) e.panNumber = 'PAN looks wrong (like ABCDE1234F).';
  if (bool(b.gstRegistered) && !RX.gst.test(upper(b.gstNumber))) e.gstNumber = 'GST number looks wrong.';
  if (b.fssaiNumber && !RX.fssai.test(str(b.fssaiNumber))) e.fssaiNumber = 'FSSAI number is 14 digits.';
  // an expiry date already on file may have passed: only a newly entered one must be in the future
  if (b.fssaiExpiry && b.fssaiExpiry !== old.fssaiExpiry && !futureDate(b.fssaiExpiry)) e.fssaiExpiry = 'Select the licence expiry date (a future date).';
  assertValid(e);
  Object.assign(p, {
    panNumber: upper(b.panNumber), nameOnPan: str(b.nameOnPan), panImage: b.panImage,
    gstRegistered: bool(b.gstRegistered), gstNumber: bool(b.gstRegistered) ? upper(b.gstNumber) : '', gstImage: bool(b.gstRegistered) ? b.gstImage : '',
    fssaiNumber: str(b.fssaiNumber), fssaiExpiry: b.fssaiExpiry ? new Date(b.fssaiExpiry) : null, fssaiImage: b.fssaiImage,
    storeFrontImage: b.storeFrontImage, storeInsideImage: b.storeInsideImage, storeSignboardImage: b.storeSignboardImage,
    documentsUpdatedAt: new Date(),
  });
  await p.save();
  await notify(p._id, 'Documents updated', 'Your new documents are on file.', 'account', '/documents');
  res.json({ fields, values: docValues(p), updatedAt: p.documentsUpdatedAt, review: { status: 'approved' }, fssaiExpiresInDays: daysLeft(p.fssaiExpiry) });
}));

/** Closes the account for good. Refused while orders are open or money is still owed either way. */
r.delete('/me', ah(async (req, res) => {
  const p = req.partner;
  const open = await Order.countDocuments({ partnerId: p._id, orderStatus: { $in: ['created', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up'] } });
  if (open) throw conflict(`You have ${open} open order${open > 1 ? 's' : ''}. Finish them first.`, 'OPEN_ORDERS');
  if (p.walletBalance > 0) throw conflict('Withdraw your wallet balance before closing the account.', 'BALANCE_LEFT');
  if (await Withdrawal.exists({ partnerId: p._id, status: { $in: ['pending', 'processing'] } })) throw conflict('A withdrawal is still being processed.', 'WITHDRAWAL_PENDING');
  p.deletedAt = new Date();
  await p.save();
  await Outlet.updateMany({ partnerId: p._id }, { deletedAt: new Date(), isAcceptingOrders: false });
  res.json({ deleted: true });
}));

export default r;
