import mongoose from 'mongoose';

/** A menu / product category. Global ones (isGlobal) are the platform's and read-only; the rest belong to one outlet. */
const categorySchema = new mongoose.Schema(
  {
    outletId: { type: mongoose.Schema.Types.ObjectId, ref: 'Outlet', index: true, default: null },
    vertical: { type: String, enum: ['restaurant', 'grocery'], required: true, index: true },
    isGlobal: { type: Boolean, default: false, index: true },
    name: { type: String, required: true, trim: true },
    image: { type: String, default: '' },
    foodTypeScope: { type: String, enum: ['Veg', 'Non-Veg', 'Both'], default: 'Both' },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  },
  { timestamps: true },
);

export const Category = mongoose.model('Category', categorySchema);
