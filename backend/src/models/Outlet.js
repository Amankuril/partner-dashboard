import mongoose from 'mongoose';

const { ObjectId, Mixed } = mongoose.Schema.Types;

/**
 * Where a partner cooks / packs: address and map pin, zone, timings, delivery settings and the on / off switch.
 * A restaurant may have several; a grocery partner has one store. (Aodo: one food_restaurants record per outlet.)
 */
const outletSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    type: { type: String, enum: ['restaurant', 'grocery'], required: true },
    name: { type: String, required: true, trim: true },
    outletCode: { type: String, uppercase: true, trim: true },
    logo: { type: String, default: '' },
    images: { type: [String], default: [] },
    description: { type: String, trim: true, default: '', maxlength: 500 },
    storeType: { type: String, default: '' },

    addressLine1: { type: String, default: '' },
    area: { type: String, default: '' },
    landmark: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    formattedAddress: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    zoneId: { type: ObjectId, ref: 'Zone', default: null },

    openingTime: { type: String, default: '09:00' },
    closingTime: { type: String, default: '23:00' },
    openDays: { type: [String], default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
    // Per-day hours: { Monday: { isOpen, openingTime, closingTime }, ... }
    outletTimings: { type: Mixed, default: undefined },
    holidays: { type: [String], default: [] },

    isVeg: { type: Boolean, default: false },
    cuisines: { type: [String], default: [] },
    menuImages: { type: [String], default: [] },

    estimatedDeliveryTimeMinutes: { type: Number, default: 30 },
    preparationTimeMinutes: { type: Number, default: 20 },
    deliveryRadiusKm: { type: Number, default: 5 },
    delivery: { type: Boolean, default: true },
    pickup: { type: Boolean, default: false },
    minOrderValue: { type: Number, default: 0 },
    packagingCharge: { type: Number, default: 0 },

    contactNumber: { type: String, default: '' },
    email: { type: String, default: '' },

    isAcceptingOrders: { type: Boolean, default: true },
    pausedUntil: { type: Date, default: null },
    rushMode: {
      active: { type: Boolean, default: false },
      extraMinutes: { type: Number, default: 15, min: 5, max: 60 },
      since: Date,
    },

    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    rating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

/** The fields an outlet needs before customers can order from it. */
outletSchema.methods.missingFields = function missingFields() {
  const miss = [];
  if (!this.addressLine1) miss.push('address');
  if (!this.city) miss.push('city');
  if (this.latitude == null || this.longitude == null) miss.push('map location');
  if (!this.openingTime || !this.closingTime) miss.push('timings');
  if (this.type === 'restaurant' && !this.cuisines?.length) miss.push('cuisines');
  if (!this.contactNumber) miss.push('contact number');
  return miss;
};

export const Outlet = mongoose.model('Outlet', outletSchema);
