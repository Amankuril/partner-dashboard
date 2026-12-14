import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** A promo code the partner funds, for some or all of its outlets. */
const couponSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    title: { type: String, trim: true, default: '' },
    discountType: { type: String, enum: ['percentage', 'flat'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    minOrderValue: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: null },
    usageLimit: { type: Number, default: null },
    perUserLimit: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    outletIds: { type: [{ type: ObjectId, ref: 'Outlet' }], default: [] }, // empty = every outlet
    customerScope: { type: String, enum: ['all', 'new', 'returning'], default: 'all' },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },
    status: { type: String, enum: ['active', 'paused'], default: 'active' },
  },
  { timestamps: true },
);

couponSchema.index({ partnerId: 1, code: 1 }, { unique: true });

export const Coupon = mongoose.model('Coupon', couponSchema);
