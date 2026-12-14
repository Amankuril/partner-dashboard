import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/**
 * The outlet's automatic offers (no code to type):
 *   bogo    buy one get one on chosen items          { isActive, offers: [{ itemId, name }] }
 *   freebie a free item above an order amount         { isActive, tiers: [{ minOrder, itemId, name }] }
 */
const outletOfferSchema = new mongoose.Schema(
  {
    outletId: { type: ObjectId, ref: 'Outlet', required: true },
    kind: { type: String, enum: ['bogo', 'freebie'], required: true },
    isActive: { type: Boolean, default: false },
    offers: [{ _id: false, itemId: { type: ObjectId, ref: 'Item' }, name: String }],
    tiers: [{ _id: false, minOrder: Number, itemId: { type: ObjectId, ref: 'Item' }, name: String }],
  },
  { timestamps: true },
);

outletOfferSchema.index({ outletId: 1, kind: 1 }, { unique: true });

export const OutletOffer = mongoose.model('OutletOffer', outletOfferSchema);
