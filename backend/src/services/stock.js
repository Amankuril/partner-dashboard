import { Item } from '../models/Item.js';
import { StockMovement } from '../models/Misc.js';

/** How a stock count reads: untracked, out, low or in. */
export const stockStatus = (qty, low) => (qty == null ? 'untracked' : qty <= 0 ? 'out' : low != null && qty <= low ? 'low' : 'in');

/** The stock counts an item has: one per variant when it is sold in variants, else its own. */
export const stockUnits = it =>
  it.variantsEnabled && it.variants?.length
    ? it.variants.map(v => ({ variant: v, qty: v.stockQty, low: v.lowStockThreshold ?? it.lowStockThreshold }))
    : [{ variant: null, qty: it.stockQty, low: it.lowStockThreshold }];

/** Puts the items of a cancelled or returned order back on the shelf. Products whose stock is not tracked are left alone. */
export async function restock(outletId, lines, source, note) {
  for (const line of lines) {
    const n = Number(line.quantity) || 0;
    if (!line.itemId || line.isFree || n <= 0) continue;
    const it = await Item.findOne({ _id: line.itemId, outletId }).lean();
    if (!it) continue;
    const v = it.variantsEnabled ? it.variants.find(x => x.name === line.variantName) : null;
    if (it.variantsEnabled && !v) continue;
    if ((v || it).stockQty == null) continue;
    // $inc, so two changes at the same moment both count
    const after = v
      ? await Item.findOneAndUpdate({ _id: it._id, 'variants._id': v._id }, { $inc: { 'variants.$.stockQty': n } }, { new: true }).lean()
      : await Item.findOneAndUpdate({ _id: it._id }, { $inc: { stockQty: n } }, { new: true }).lean();
    if (!after) continue;
    const qty = v ? after.variants.find(x => String(x._id) === String(v._id)).stockQty : after.stockQty;
    await StockMovement.create({ outletId, itemId: it._id, variantId: v?._id || null, change: n, before: qty - n, after: qty, source, note });
  }
}
