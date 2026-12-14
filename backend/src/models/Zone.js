import mongoose from 'mongoose';

/** A delivery zone: a circle on the map (centre + radius). Outlets are placed in a zone. */
const zoneSchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    serviceLocation: { type: String, trim: true, default: '' },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    radiusKm: { type: Number, required: true, min: 0.5, max: 50 },
    isActive: { type: Boolean, default: true },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  },
  { timestamps: true },
);

export const Zone = mongoose.model('Zone', zoneSchema);
