import mongoose from 'mongoose';

/** An extra a customer can add to a dish (cheese, extra sauce). */
const addonSchema = new mongoose.Schema(
  {
    outletId: { type: mongoose.Schema.Types.ObjectId, ref: 'Outlet', required: true, index: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, default: '' },
    image: { type: String, default: '' },
    foodType: { type: String, enum: ['Veg', 'Non-Veg'], default: 'Veg' },
    isAvailable: { type: Boolean, default: true },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  },
  { timestamps: true },
);

export const Addon = mongoose.model('Addon', addonSchema);
