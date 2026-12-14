import mongoose from 'mongoose';

const { Mixed, ObjectId } = mongoose.Schema.Types;

/**
 * A partner account: the business behind one or more outlets. `type` is restaurant or grocery.
 * Ported from Aodo's food_restaurants / qc seller records, split into the business (here) and its outlets (Outlet).
 * There is no admin step in this project: a completed sign-up is approved at once.
 */
const extraDocSchema = new mongoose.Schema({ key: String, label: String, number: String, expiry: Date, image: String }, { _id: false });

const partnerSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['restaurant', 'grocery'], required: true, index: true },
    phone: { type: String, required: true, trim: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    approvedAt: { type: Date, default: Date.now },

    // business
    businessName: { type: String, required: true, trim: true },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    logo: { type: String, default: '' },
    storeType: { type: String, default: '' }, // grocery only: grocery | kirana | supermarket | pet | electronics | stationery | general

    // owner
    ownerName: { type: String, required: true, trim: true },
    ownerEmail: { type: String, trim: true, lowercase: true },
    ownerImage: { type: String, default: '' },
    primaryContactNumber: { type: String, trim: true },

    // documents
    panNumber: String,
    nameOnPan: String,
    panImage: String,
    gstRegistered: { type: Boolean, default: false },
    gstNumber: String,
    gstLegalName: String,
    gstImage: String,
    fssaiNumber: String,
    fssaiExpiry: Date,
    fssaiImage: String,
    extraDocuments: { type: [extraDocSchema], default: [] },
    storeFrontImage: String,
    storeInsideImage: String,
    storeSignboardImage: String,
    documentsUpdatedAt: Date,

    // bank
    bankName: String,
    accountHolderName: String,
    accountNumber: String,
    ifscCode: String,
    accountType: { type: String, enum: ['savings', 'current'], default: 'savings' },
    upiId: String,
    bankUpdatedAt: Date,

    // referral
    referralCode: { type: String, uppercase: true, trim: true },
    referredBy: { type: ObjectId, ref: 'Partner', default: null },

    // money (rupees; the wallet is credited when an order is delivered)
    walletBalance: { type: Number, default: 0 },
    pendingWithdrawal: { type: Number, default: 0 },
    commissionPercent: { type: Number, default: null },

    // preferences
    currentOutletId: { type: ObjectId, ref: 'Outlet', default: null },
    themeMode: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    alertSettings: { type: Mixed, default: () => ({ sound: 'classic', volume: 80, repeat: true, desktop: true, autoAccept: false }) },

    termsAcceptedAt: Date,
    lastLoginAt: Date,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

partnerSchema.index({ phone: 1, type: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
partnerSchema.index({ referralCode: 1 }, { unique: true, sparse: true });

export const Partner = mongoose.model('Partner', partnerSchema);
