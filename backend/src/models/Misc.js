import mongoose from 'mongoose';

const { ObjectId, Mixed } = mongoose.Schema.Types;

/** A one-time code sent to a phone (fixed in this project: see OTP_FIXED_CODE). */
const otpSchema = new mongoose.Schema({
  phone: { type: String, required: true, index: true },
  type: { type: String, required: true },
  code: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** The bell inbox. */
const notificationSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    category: { type: String, enum: ['order', 'payment', 'review', 'system', 'menu', 'offer', 'support', 'account'], default: 'system' },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

/** A help ticket with its conversation. */
const ticketSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    ticketId: { type: String, required: true, unique: true },
    subject: { type: String, required: true, trim: true },
    category: { type: String, default: 'general' },
    description: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['open', 'in-progress', 'resolved', 'closed'], default: 'open' },
    orderRef: { type: String, default: '' },
    attachments: { type: [String], default: [] },
    messages: [{ from: { type: String, enum: ['partner', 'support'] }, text: String, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true },
);

/** How the partner rates this dashboard. */
const feedbackSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    category: { type: String, default: 'general' },
    comment: { type: String, default: '' },
  },
  { timestamps: true },
);

/** Every change to a grocery product's stock. */
const stockMovementSchema = new mongoose.Schema(
  {
    outletId: { type: ObjectId, ref: 'Outlet', required: true, index: true },
    itemId: { type: ObjectId, ref: 'Item', required: true, index: true },
    variantId: { type: ObjectId, default: null },
    change: Number,
    before: Number,
    after: Number,
    source: { type: String, enum: ['manual', 'bulk', 'order', 'return', 'sheet'], default: 'manual' },
    note: String,
  },
  { timestamps: true },
);

/** A brand a dish / product can be tagged with (platform list, read-only for partners). */
const itemBrandSchema = new mongoose.Schema({ name: { type: String, required: true }, logo: { type: String, default: '' }, vertical: String }, { timestamps: true });

/** Terms, privacy and other pages the partner can read. */
const cmsPageSchema = new mongoose.Schema({ slug: { type: String, unique: true }, title: String, summary: String, body: String, updatedAt: Date });

/** Platform settings the partner side reads (commission, payouts, documents asked for). */
const settingSchema = new mongoose.Schema({ key: { type: String, unique: true }, value: Mixed });

export const Otp = mongoose.model('Otp', otpSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const Ticket = mongoose.model('Ticket', ticketSchema);
export const Feedback = mongoose.model('Feedback', feedbackSchema);
export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
export const ItemBrand = mongoose.model('ItemBrand', itemBrandSchema);
export const CmsPage = mongoose.model('CmsPage', cmsPageSchema);
export const Setting = mongoose.model('Setting', settingSchema);
