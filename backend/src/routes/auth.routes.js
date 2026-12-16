import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ah, ApiError, assertValid, badRequest } from '../lib/http.js';
import { RX, bool, digits, futureDate, num, str, upper } from '../lib/validate.js';
import { env } from '../config/env.js';
import { Otp } from '../models/Misc.js';
import { Partner } from '../models/Partner.js';
import { Outlet } from '../models/Outlet.js';
import { signOnboarding, signSession } from '../lib/tokens.js';
import { requireOnboarding } from '../middleware/auth.js';
import { fileUrl, uploadImage } from '../middleware/upload.js';
import { docsFor } from '../services/settings.js';
import { sellsFood, STORE_TYPES } from '../data/defaults.js';
import { newReferralCode, outletCode } from '../services/codes.js';
import { notify } from '../services/notify.js';
import { partnerView } from '../services/serialize.js';

const r = Router();
const TYPES = ['restaurant', 'grocery'];
const otpLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many attempts. Try again in a few minutes.' } });

const phoneOf = v => digits(v).slice(-10);

/** Step 1: send a code. In this project the code is always OTP_FIXED_CODE (no SMS). */
r.post('/request-otp', otpLimiter, ah(async (req, res) => {
  const phone = phoneOf(req.body.phone);
  const type = str(req.body.type);
  if (!RX.mobile.test(phone)) throw badRequest('Enter a valid 10-digit mobile number.');
  if (!TYPES.includes(type)) throw badRequest('Choose Restaurant or Grocery.');
  await Otp.deleteMany({ phone, type });
  await Otp.create({ phone, type, code: env.otpCode, expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
  const registered = await Partner.exists({ phone, type, deletedAt: null });
  res.json({ sent: true, expiresInSeconds: 300, registered: !!registered, demoOtp: env.otpCode });
}));

/** Step 2: check the code. A known number gets a session; a new one gets an onboarding token for the sign-up form. */
r.post('/verify-otp', otpLimiter, ah(async (req, res) => {
  const phone = phoneOf(req.body.phone);
  const type = str(req.body.type);
  const otp = digits(req.body.otp);
  if (!TYPES.includes(type)) throw badRequest('Choose Restaurant or Grocery.');
  const challenge = await Otp.findOne({ phone, type }).sort({ expiresAt: -1 });
  if (!challenge || challenge.expiresAt < new Date()) throw new ApiError(400, 'The code expired. Ask for a new one.', 'OTP_EXPIRED');
  if (challenge.attempts >= 5) throw new ApiError(429, 'Too many wrong codes. Ask for a new one.', 'OTP_LOCKED');
  if (otp !== challenge.code) {
    challenge.attempts += 1;
    await challenge.save();
    throw new ApiError(400, 'That code is not right. Check and try again.', 'OTP_INVALID');
  }
  await challenge.deleteOne();

  const partner = await Partner.findOne({ phone, type, deletedAt: null });
  if (partner) {
    partner.lastLoginAt = new Date();
    await partner.save();
    return res.json({ status: 'registered', token: signSession(partner), partner: partnerView(partner) });
  }
  res.json({ status: 'new', onboardingToken: signOnboarding(phone, type), phone, type });
}));

/** A photo or document picked on the sign-up form, stored before the form is sent. */
r.post('/upload', requireOnboarding, uploadImage.single('file'), (req, res) => {
  if (!req.file) throw badRequest('Choose a file to upload.');
  res.json({ url: fileUrl(req, req.file.filename), name: req.file.originalname, size: req.file.size });
});

const docRule = (docs, key) => docs.find(d => d.key === key) || null;

/** Field checks shared by both forms (the partner app's `check()` for the documents and bank steps). */
function checkDocuments(b, docs, food, e) {
  const pan = docRule(docs, 'pan');
  const gst = docRule(docs, 'gst');
  const fssai = docRule(docs, 'fssai');
  if (pan && (pan.required || str(b.panNumber) || b.panImage)) {
    if (!RX.pan.test(upper(b.panNumber))) e.panNumber = 'PAN looks wrong (like ABCDE1234F).';
    if (str(b.nameOnPan).length < 2) e.nameOnPan = 'Enter the name on the PAN card.';
    if (!b.panImage) e.panImage = `Add a photo of the ${pan.label}.`;
  }
  if (gst && (gst.required || bool(b.gstRegistered))) {
    if (!RX.gst.test(upper(b.gstNumber))) e.gstNumber = 'GST number looks wrong.';
    if (!b.gstImage) e.gstImage = `Add a photo of the ${gst.label}.`;
  }
  if (fssai && (food || !fssai.foodOnly) && (fssai.required || str(b.fssaiNumber) || b.fssaiImage)) {
    if (!RX.fssai.test(str(b.fssaiNumber))) e.fssaiNumber = 'FSSAI number is 14 digits.';
    if (fssai.askExpiry !== false && !futureDate(b.fssaiExpiry)) e.fssaiExpiry = 'Select the licence expiry date (a future date).';
    if (!b.fssaiImage) e.fssaiImage = `Add a photo of the ${fssai.label}.`;
  }
}

function checkBank(b, e, needHolder) {
  if (needHolder && str(b.accountHolderName).length < 2) e.accountHolderName = 'Enter the account holder name.';
  if (str(b.bankName).length < 2) e.bankName = 'Enter the bank name.';
  if (!RX.acc.test(digits(b.accountNumber))) e.accountNumber = 'Account number is 9 to 18 digits.';
  if (!RX.ifsc.test(upper(b.ifscCode))) e.ifscCode = 'IFSC looks wrong (like SBIN0001234).';
  if (str(b.upiId) && !RX.upi.test(str(b.upiId))) e.upiId = 'UPI ID looks wrong (like name@bank).';
}

function checkCommon(b, e) {
  if (str(b.businessName).length < 2) e.businessName = 'Enter the name.';
  if (!b.logo) e.logo = 'Add the logo.';
  if (!str(b.description)) e.description = 'Write a line or two about the business.';
  else if (str(b.description).length > 500) e.description = 'Keep the description under 500 characters.';
  if (str(b.ownerName).length < 2) e.ownerName = 'Enter the owner name.';
  if (!RX.email.test(str(b.ownerEmail))) e.ownerEmail = 'Enter a valid email.';
  if (!RX.mobile.test(str(b.primaryContactNumber))) e.primaryContactNumber = 'Enter a valid 10-digit contact number.';
  if (str(b.referralCode) && !RX.referral.test(upper(b.referralCode))) e.referralCode = 'Letters and numbers only.';
}

function checkGroceryShop(b, e) {
  if (!STORE_TYPES.some(t => t.id === b.storeType)) e.storeType = 'Choose the kind of shop.';
  if (!b.ownerImage) e.ownerImage = 'Add your own photo.';
  if (!RX.hhmm.test(str(b.openingTime))) e.openingTime = 'Use 24-hour time like 09:00.';
  if (!RX.hhmm.test(str(b.closingTime))) e.closingTime = 'Use 24-hour time like 22:00.';
  else if (b.openingTime === b.closingTime) e.closingTime = 'Closing cannot equal opening time.';
  const mins = num(b.deliveryMinutes, -1);
  if (!(mins >= 5 && mins <= 180)) e.deliveryMinutes = 'Enter minutes between 5 and 180.';
  if (!Number.isFinite(Number(b.latitude)) || !Number.isFinite(Number(b.longitude)) || b.latitude === null || b.latitude === '') e.location = 'Pin your pickup location on the map.';
  if (str(b.addressLine1).length < 3) e.addressLine1 = 'Enter the shop or godown address.';
  if (str(b.city).length < 2) e.city = 'Enter the city.';
  if (!RX.pin.test(str(b.pincode))) e.pincode = 'Pincode is 6 digits.';
  if (!b.storeFrontImage) e.storeFrontImage = 'Add a photo of the shop front.';
}

/**
 * Step 3: the sign-up form. In Aodo the application waits for the admin; here it is approved at once and the partner
 * is signed straight in to the dashboard. A restaurant gets its first outlet (details filled in later); a grocery
 * partner's store is made from the address on the form.
 */
r.post('/register', requireOnboarding, ah(async (req, res) => {
  const { phone, type } = req.onboarding;
  const b = req.body || {};
  if (await Partner.exists({ phone, type, deletedAt: null })) throw new ApiError(409, 'This number already has an account. Sign in instead.', 'ALREADY_REGISTERED');

  const docs = await docsFor(type);
  const food = type === 'restaurant' || sellsFood(b.storeType);
  const e = {};
  checkCommon(b, e);
  if (type === 'grocery') checkGroceryShop(b, e);
  checkDocuments(b, docs, food, e);
  checkBank(b, e, type === 'grocery');
  if (!bool(b.termsAccepted)) e.termsAccepted = 'Accept the partner terms to continue.';
  assertValid(e);

  let referredBy = null;
  if (str(b.referralCode)) {
    const ref = await Partner.findOne({ referralCode: upper(b.referralCode), deletedAt: null });
    if (!ref) throw new ApiError(400, 'That referral code does not exist.', 'INVALID_REFERRAL', { fields: { referralCode: 'That referral code does not exist.' } });
    referredBy = ref._id;
  }

  const gstOn = !!docRule(docs, 'gst') && (docRule(docs, 'gst').required || bool(b.gstRegistered));
  const fssaiOn = !!docRule(docs, 'fssai') && (food || !docRule(docs, 'fssai').foodOnly) && !!str(b.fssaiNumber);
  const partner = await Partner.create({
    type,
    phone,
    businessName: str(b.businessName),
    description: str(b.description),
    logo: b.logo,
    storeType: type === 'grocery' ? b.storeType : '',
    ownerName: str(b.ownerName),
    ownerEmail: str(b.ownerEmail),
    ownerImage: b.ownerImage || '',
    primaryContactNumber: str(b.primaryContactNumber),
    panNumber: upper(b.panNumber) || undefined,
    nameOnPan: str(b.nameOnPan) || undefined,
    panImage: b.panImage || undefined,
    gstRegistered: gstOn,
    gstNumber: gstOn ? upper(b.gstNumber) : undefined,
    gstLegalName: gstOn ? str(b.businessName) : undefined,
    gstImage: gstOn ? b.gstImage : undefined,
    fssaiNumber: fssaiOn ? str(b.fssaiNumber) : undefined,
    fssaiExpiry: fssaiOn && str(b.fssaiExpiry) ? new Date(b.fssaiExpiry) : undefined,
    fssaiImage: fssaiOn ? b.fssaiImage : undefined,
    storeFrontImage: b.storeFrontImage || undefined,
    storeInsideImage: b.storeInsideImage || undefined,
    storeSignboardImage: b.storeSignboardImage || undefined,
    documentsUpdatedAt: new Date(),
    bankName: str(b.bankName),
    accountHolderName: str(b.accountHolderName) || str(b.ownerName),
    accountNumber: digits(b.accountNumber),
    ifscCode: upper(b.ifscCode),
    accountType: b.accountType === 'current' ? 'current' : 'savings',
    upiId: str(b.upiId) || undefined,
    bankUpdatedAt: new Date(),
    referralCode: await newReferralCode(b.businessName),
    referredBy,
    termsAcceptedAt: new Date(),
    lastLoginAt: new Date(),
  });

  const outletBase = { partnerId: partner._id, type, name: str(b.businessName), outletCode: outletCode(b.businessName), logo: b.logo, description: str(b.description), contactNumber: str(b.primaryContactNumber), email: str(b.ownerEmail), isAcceptingOrders: false };
  let outlet;
  try {
    outlet = await Outlet.create(type === 'grocery'
    ? {
        ...outletBase,
        storeType: b.storeType,
        images: [b.coverImage, ...(Array.isArray(b.galleryImages) ? b.galleryImages : [])].filter(Boolean).slice(0, 10),
        addressLine1: str(b.addressLine1), area: str(b.area), landmark: str(b.landmark), city: str(b.city), state: str(b.state), pincode: str(b.pincode),
        formattedAddress: str(b.formattedAddress), latitude: Number(b.latitude), longitude: Number(b.longitude),
        openingTime: b.openingTime, closingTime: b.closingTime, estimatedDeliveryTimeMinutes: num(b.deliveryMinutes, 30), preparationTimeMinutes: 10,
        isVeg: food ? bool(b.pureVegRestaurant) : false,
        isAcceptingOrders: true,
      }
    : outletBase);
  } catch (err) {
    // never leave an account without an outlet: the number would be taken and the dashboard unusable
    await partner.deleteOne();
    throw err;
  }
  partner.currentOutletId = outlet._id;
  await partner.save();

  await notify(partner._id, 'Welcome aboard!', `${partner.businessName} is approved and live on the Partner Dashboard.`, 'account');
  if (type === 'restaurant') await notify(partner._id, 'Finish your outlet setup', 'Add the address, map pin, cuisines and timings so customers can order from you.', 'system', '/outlets');
  if (referredBy) await notify(referredBy, 'A partner joined with your code', `${partner.businessName} signed up using your referral code.`, 'account', '/referral');

  res.status(201).json({ status: 'registered', token: signSession(partner), partner: partnerView(partner) });
}));

export default r;
