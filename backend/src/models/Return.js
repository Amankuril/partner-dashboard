import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** A customer's request to return items of a delivered grocery order. */
const returnSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    outletId: { type: ObjectId, ref: 'Outlet', required: true, index: true },
    orderId: { type: ObjectId, ref: 'Order', required: true },
    orderNumber: String,
    customerName: String,
    items: [{ _id: false, itemId: ObjectId, name: String, variantName: String, quantity: Number, price: Number }],
    reason: String,
    photos: [String],
    refundAmount: Number,
    status: { type: String, enum: ['requested', 'approved', 'rejected', 'received', 'refunded'], default: 'requested' },
    rejectReason: String,
    restocked: Boolean,
    history: [{ _id: false, status: String, at: Date, note: String }],
  },
  { timestamps: true },
);

export const Return = mongoose.model('Return', returnSchema);
