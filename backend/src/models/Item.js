import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const slabSchema = new mongoose.Schema({ minQty: { type: Number, min: 2 }, unitPrice: { type: Number, min: 0 } }, { _id: false });

const variantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  basePrice: { type: Number, min: 0, default: 0 }, // before the discount
  price: { type: Number, min: 0, required: true }, // what the customer pays
  sku: { type: String, trim: true, default: '' },
  stockQty: { type: Number, default: null },
  lowStockThreshold: { type: Number, default: null },
  bulkSlabs: { type: [slabSchema], default: [] },
});

/**
 * A dish (restaurant) or a product (grocery). Ported from Aodo's food_items: price is after `discountPercent` off `basePrice`.
 * Grocery products track stock (stockQty / lowStockThreshold, also per variant) and may be returnable.
 */
const itemSchema = new mongoose.Schema(
  {
    outletId: { type: ObjectId, ref: 'Outlet', required: true, index: true },
    categoryId: { type: ObjectId, ref: 'Category', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    images: { type: [String], default: [] },
    foodType: { type: String, enum: ['Veg', 'Non-Veg', 'Egg', 'NA'], default: 'Veg' },
    basePrice: { type: Number, min: 0, required: true },
    discountPercent: { type: Number, min: 0, max: 90, default: 0 },
    price: { type: Number, min: 0, required: true },
    variantsEnabled: { type: Boolean, default: false },
    variants: { type: [variantSchema], default: [] },
    addonIds: { type: [{ type: ObjectId, ref: 'Addon' }], default: [] },
    isAvailable: { type: Boolean, default: true },
    isRecommended: { type: Boolean, default: false },
    preparationTime: { type: String, default: '' },
    availableDays: { type: [String], default: [] },
    mealTimes: { type: [String], default: [] },
    tags: { type: [String], default: [] },

    // grocery
    brand: { type: String, trim: true, default: '' },
    unitLabel: { type: String, trim: true, default: '' }, // 500 g, 1 L, 6 pcs
    sku: { type: String, trim: true, default: '' },
    barcode: { type: String, trim: true, default: '' },
    stockQty: { type: Number, default: null },
    lowStockThreshold: { type: Number, default: null },
    isReturnable: { type: Boolean, default: false },
    returnDays: { type: Number, default: 0 },
    minOrderQuantity: { type: Number, default: 1 },
    maxOrderQuantity: { type: Number, default: 0 },
    bulkSlabs: { type: [slabSchema], default: [] },

    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    ordersCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

itemSchema.index({ outletId: 1, name: 1 });

export const Item = mongoose.model('Item', itemSchema);
