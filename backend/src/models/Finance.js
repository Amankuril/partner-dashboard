import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** A payout the partner asked for from its wallet. */
const withdrawalSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['pending', 'processing', 'completed', 'rejected'], default: 'pending' },
    reference: { type: String, default: '' },
    bank: { bankName: String, accountLast4: String, ifscCode: String },
    requestedAt: { type: Date, default: Date.now },
    processedAt: Date,
  },
  { timestamps: true },
);

/** Every rupee in and out of the partner wallet. */
const txnSchema = new mongoose.Schema(
  {
    partnerId: { type: ObjectId, ref: 'Partner', required: true, index: true },
    type: { type: String, enum: ['credit', 'debit'], required: true },
    amount: { type: Number, required: true },
    reason: { type: String, enum: ['order', 'withdrawal', 'withdrawal_reversal', 'referral', 'adjustment'], required: true },
    note: String,
    orderId: { type: ObjectId, ref: 'Order' },
    withdrawalId: { type: ObjectId, ref: 'Withdrawal' },
    balanceAfter: Number,
  },
  { timestamps: true },
);

export const Withdrawal = mongoose.model('Withdrawal', withdrawalSchema);
export const WalletTxn = mongoose.model('WalletTxn', txnSchema);
