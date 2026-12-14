import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const ORDER_STATUSES = ['created', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'delivered', 'cancelled_by_restaurant', 'cancelled_by_customer'];

/**
 * A customer order for one outlet. Orders come from the customer app, which is not part of this project, so the
 * collection starts empty; every partner-side action on an order (accept, reject, ready, hand over) works on it.
 */
const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    outletId: { type: ObjectId, ref: 'Outlet', required: true, index: true },
    customerName: { type: String, default: 'Customer' },
    customerPhone: { type: String, default: '' },
    deliveryAddress: { type: String, default: '' },
    items: [{
      _id: false,
      itemId: { type: ObjectId, ref: 'Item' },
      name: String,
      variantName: String,
      quantity: Number,
      price: Number,
      isVeg: Boolean,
      image: String,
      isFree: { type: Boolean, default: false },
    }],
    note: { type: String, default: '' },
    pricing: {
      subtotal: { type: Number, default: 0 },
      tax: { type: Number, default: 0 },
      packaging: { type: Number, default: 0 },
      deliveryFee: { type: Number, default: 0 },
      discount: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
      commission: { type: Number, default: 0 },
    },
    partnerEarning: { type: Number, default: 0 },
    payment: { method: { type: String, default: 'ONLINE' }, status: { type: String, default: 'paid' } },
    orderStatus: { type: String, enum: ORDER_STATUSES, default: 'created', index: true },
    timeline: [{ _id: false, status: String, at: Date, note: String }],
    cancellationReason: { type: String, default: '' },
    acceptedAt: Date,
    readyAt: Date,
    deliveredAt: Date,
    rider: { name: String, phone: String, vehicle: String },
    rating: {
      value: { type: Number, min: 1, max: 5 },
      comment: String,
      createdAt: Date,
      reply: String,
      repliedAt: Date,
    },
  },
  { timestamps: true },
);

orderSchema.index({ outletId: 1, createdAt: -1 });
orderSchema.index({ partnerId: 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
