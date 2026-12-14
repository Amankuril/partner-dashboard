import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Several of the outlet's own dishes sold together at one price, optionally for a date window and a limited quantity. */
const comboSchema = new mongoose.Schema(
  {
    outletId: { type: ObjectId, ref: 'Outlet', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    image: { type: String, default: '' },
    price: { type: Number, required: true, min: 1 },
    strikePrice: { type: Number, default: 0 }, // the dishes bought separately
    components: [{
      _id: false,
      itemId: { type: ObjectId, ref: 'Item', required: true },
      variantId: { type: ObjectId, default: null },
      name: String,
      variantName: String,
      unitPrice: Number,
      quantity: { type: Number, min: 1, default: 1 },
    }],
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    stockTotal: { type: Number, default: null },
    stock: { type: Number, default: null },
    isActive: { type: Boolean, default: true },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  },
  { timestamps: true },
);

export const Combo = mongoose.model('Combo', comboSchema);
