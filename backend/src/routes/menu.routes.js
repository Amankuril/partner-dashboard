import { Router } from 'express';
import mongoose from 'mongoose';
import { ah, assertValid, badRequest, conflict, notFound } from '../lib/http.js';
import { DAYS, MEAL_TIMES, arr, bool, num, optNum, str } from '../lib/validate.js';
import { Category } from '../models/Category.js';
import { Item } from '../models/Item.js';
import { Addon } from '../models/Addon.js';
import { Combo } from '../models/Combo.js';
import { ItemBrand, StockMovement } from '../models/Misc.js';
import { OutletOffer } from '../models/OutletOffer.js';
import { rulesFor } from '../services/settings.js';
import { stockStatus, stockUnits } from '../services/stock.js';
import { dayToDate } from '../lib/dates.js';

const r = Router();
const oid = v => /^[a-f\d]{24}$/i.test(String(v || ''));
const round = v => Math.round(Number(v) * 100) / 100;
const sellPrice = (base, pct) => round(num(base) * (1 - num(pct) / 100));

// ---------- categories ----------

const categoryScope = req => ({ $or: [{ isGlobal: true, vertical: req.partner.type }, { outletId: req.outlet._id }] });

r.get('/categories', ah(async (req, res) => {
  const cats = await Category.find(categoryScope(req)).sort({ isGlobal: -1, sortOrder: 1, name: 1 }).lean();
  const counts = await Item.aggregate([{ $match: { outletId: req.outlet._id } }, { $group: { _id: '$categoryId', n: { $sum: 1 }, live: { $sum: { $cond: ['$isAvailable', 1, 0] } } } }]);
  const by = Object.fromEntries(counts.map(c => [String(c._id), c]));
  res.json({
    categories: cats.map(c => ({ ...c, id: String(c._id), itemCount: by[c._id]?.n || 0, liveCount: by[c._id]?.live || 0, canEdit: !c.isGlobal, canDelete: !c.isGlobal && !(by[c._id]?.n) })),
  });
}));

async function checkCategoryName(req, name, exceptId) {
  if (name.length < 2) throw badRequest('Name the category.');
  const same = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (await Category.exists({ ...categoryScope(req), name: same, ...(exceptId ? { _id: { $ne: exceptId } } : {}) })) throw conflict('A category with this name already exists.');
}

r.post('/categories', ah(async (req, res) => {
  const name = str(req.body.name);
  await checkCategoryName(req, name);
  const c = await Category.create({ outletId: req.outlet._id, vertical: req.partner.type, name, image: str(req.body.image), foodTypeScope: ['Veg', 'Non-Veg', 'Both'].includes(req.body.foodTypeScope) ? req.body.foodTypeScope : 'Both', isActive: req.body.isActive === undefined ? true : bool(req.body.isActive) });
  res.status(201).json({ category: { ...c.toObject(), id: String(c._id), itemCount: 0 } });
}));

const ownCategory = async (req) => {
  const c = oid(req.params.id) && (await Category.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!c) throw notFound('Category not found (platform categories cannot be changed).');
  return c;
};

r.patch('/categories/:id', ah(async (req, res) => {
  const c = await ownCategory(req);
  if (req.body.name !== undefined) { await checkCategoryName(req, str(req.body.name), c._id); c.name = str(req.body.name); }
  if (req.body.image !== undefined) c.image = str(req.body.image);
  if (req.body.isActive !== undefined) c.isActive = bool(req.body.isActive);
  if (req.body.foodTypeScope !== undefined && ['Veg', 'Non-Veg', 'Both'].includes(req.body.foodTypeScope)) c.foodTypeScope = req.body.foodTypeScope;
  await c.save();
  res.json({ category: c });
}));

r.delete('/categories/:id', ah(async (req, res) => {
  const c = await ownCategory(req);
  const n = await Item.countDocuments({ categoryId: c._id, outletId: req.outlet._id });
  if (n) throw conflict(`Move or delete the ${n} item${n > 1 ? 's' : ''} in this category first.`, 'CATEGORY_NOT_EMPTY');
  await c.deleteOne();
  res.json({ removed: true });
}));

// ---------- items ----------

const slabs = (list, price, maxPct) => {
  const out = arr(list).map(s => ({ minQty: Math.floor(num(s.minQty)), unitPrice: round(num(s.unitPrice)) })).filter(s => s.minQty && s.unitPrice).sort((a, b) => a.minQty - b.minQty);
  out.forEach((s, i) => {
    if (s.minQty < 2) throw badRequest('A bulk price starts at 2 or more units.');
    if (s.unitPrice >= price) throw badRequest('A bulk price must be lower than the normal price.');
    if (maxPct != null && s.unitPrice < price * (1 - maxPct / 100)) throw badRequest(`A bulk price can be at most ${maxPct}% below the normal price.`);
    if (i && (s.minQty === out[i - 1].minQty || s.unitPrice >= out[i - 1].unitPrice)) throw badRequest('Each bulk step needs more units and a lower price than the one before.');
  });
  return out.slice(0, 5);
};

/** A stock count from a form: whole units, never below 0; empty = not tracked. */
const stockCount = v => { const n = optNum(v); return n == null ? null : Math.max(0, Math.floor(n)); };

/** The item form, checked and turned into what is stored. */
async function itemFromBody(req, b, existing) {
  const grocery = req.partner.type === 'grocery';
  const e = {};
  const name = str(b.name ?? existing?.name);
  if (name.length < 2) e.name = 'Enter the item name.';
  const categoryId = b.categoryId ?? existing?.categoryId;
  if (!oid(categoryId) || !(await Category.exists({ _id: categoryId, ...categoryScope(req) }))) e.categoryId = 'Pick a category.';
  const basePrice = num(b.basePrice ?? b.price ?? existing?.basePrice, -1);
  if (!(basePrice > 0)) e.basePrice = 'Enter the price.';
  const discountPercent = num(b.discountPercent ?? existing?.discountPercent ?? 0);
  if (discountPercent < 0 || discountPercent > 90) e.discountPercent = 'Discount is 0 to 90%.';
  assertValid(e);

  const maxPct = grocery ? (await rulesFor('grocery')).bulk?.maxDiscountPercent ?? null : null;
  const price = sellPrice(basePrice, discountPercent);
  const variantsEnabled = b.variantsEnabled !== undefined ? bool(b.variantsEnabled) : !!existing?.variantsEnabled;
  let variants = existing?.variants || [];
  if (b.variants !== undefined) {
    variants = arr(b.variants).map(v => {
      const vb = num(v.basePrice ?? v.price, -1);
      if (str(v.name).length < 1) throw badRequest('Name every variant (like Half / Full, 500 g / 1 kg).');
      if (!(vb > 0)) throw badRequest(`Enter the price of ${str(v.name)}.`);
      const vp = sellPrice(vb, discountPercent);
      return { ...(oid(v._id || v.id) ? { _id: v._id || v.id } : {}), name: str(v.name), basePrice: vb, price: vp, sku: str(v.sku), stockQty: stockCount(v.stockQty), lowStockThreshold: stockCount(v.lowStockThreshold), bulkSlabs: grocery ? slabs(v.bulkSlabs, vp, maxPct) : [] };
    });
  } else if (discountPercent !== existing?.discountPercent) {
    // the discount applies to every variant, so a new one reprices them too
    variants = variants.map(v => ({ ...v, price: sellPrice(v.basePrice || v.price, discountPercent) }));
  }
  if (variantsEnabled && !variants.length) throw badRequest('Add at least one variant, or turn variants off.');

  const addonIds = b.addonIds !== undefined ? arr(b.addonIds).filter(oid) : existing?.addonIds || [];
  if (addonIds.length && (await Addon.countDocuments({ _id: { $in: addonIds }, outletId: req.outlet._id })) !== addonIds.length) throw badRequest('Pick add-ons of this outlet.');

  const out = {
    name, categoryId, basePrice, discountPercent, price, variantsEnabled, variants: variantsEnabled ? variants : [], addonIds,
  };
  const textKeys = ['description', 'preparationTime', 'brand', 'unitLabel', 'sku', 'barcode'];
  for (const k of textKeys) if (b[k] !== undefined) out[k] = str(b[k]);
  if (b.images !== undefined) out.images = arr(b.images).filter(Boolean).slice(0, 6);
  if (b.foodType !== undefined) out.foodType = ['Veg', 'Non-Veg', 'Egg', 'NA'].includes(b.foodType) ? b.foodType : 'Veg';
  if (b.isAvailable !== undefined) out.isAvailable = bool(b.isAvailable);
  if (b.isRecommended !== undefined) out.isRecommended = bool(b.isRecommended);
  if (b.availableDays !== undefined) out.availableDays = arr(b.availableDays).filter(d => DAYS.includes(d));
  if (b.mealTimes !== undefined) out.mealTimes = arr(b.mealTimes).filter(m => MEAL_TIMES.includes(m));
  if (b.tags !== undefined) out.tags = arr(b.tags).map(str).filter(Boolean).slice(0, 8);
  if (grocery) {
    if (b.stockQty !== undefined) out.stockQty = stockCount(b.stockQty);
    if (b.lowStockThreshold !== undefined) out.lowStockThreshold = stockCount(b.lowStockThreshold);
    if (b.isReturnable !== undefined) out.isReturnable = bool(b.isReturnable);
    if (b.returnDays !== undefined) out.returnDays = Math.max(0, Math.min(30, num(b.returnDays)));
    if (b.minOrderQuantity !== undefined) out.minOrderQuantity = Math.max(1, num(b.minOrderQuantity, 1));
    if (b.maxOrderQuantity !== undefined) out.maxOrderQuantity = Math.max(0, num(b.maxOrderQuantity));
    if (out.maxOrderQuantity && out.minOrderQuantity && out.maxOrderQuantity < out.minOrderQuantity) throw badRequest('Maximum quantity cannot be below the minimum.');
    if (b.bulkSlabs !== undefined) out.bulkSlabs = slabs(b.bulkSlabs, price, maxPct);
  }
  return out;
}

r.get('/items', ah(async (req, res) => {
  const q = { outletId: req.outlet._id };
  if (oid(req.query.categoryId)) q.categoryId = req.query.categoryId;
  if (req.query.q) q.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.available === 'true') q.isAvailable = true;
  if (req.query.available === 'false') q.isAvailable = false;
  const items = await Item.find(q).sort({ createdAt: -1 }).lean();
  const rules = req.partner.type === 'grocery' ? await rulesFor('grocery') : null;
  res.json({ items: items.map(i => ({ ...i, id: String(i._id) })), bulk: rules?.bulk || { enabled: false } });
}));

r.get('/items/:id', ah(async (req, res) => {
  const it = oid(req.params.id) && (await Item.findOne({ _id: req.params.id, outletId: req.outlet._id }).lean());
  if (!it) throw notFound('Item not found.');
  res.json({ item: { ...it, id: String(it._id) } });
}));

r.post('/items', ah(async (req, res) => {
  const data = await itemFromBody(req, req.body || {});
  const it = await Item.create({ ...data, outletId: req.outlet._id });
  if (it.stockQty != null) await StockMovement.create({ outletId: req.outlet._id, itemId: it._id, change: it.stockQty, before: 0, after: it.stockQty, source: 'manual', note: 'Opening stock' });
  res.status(201).json({ item: { ...it.toObject(), id: String(it._id) } });
}));

r.patch('/items/:id', ah(async (req, res) => {
  const it = oid(req.params.id) && (await Item.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!it) throw notFound('Item not found.');
  const keys = Object.keys(req.body || {});
  // A quick on / off switch only touches availability.
  if (keys.length === 1 && keys[0] === 'isAvailable') {
    it.isAvailable = bool(req.body.isAvailable);
  } else {
    const before = it.stockQty;
    Object.assign(it, await itemFromBody(req, req.body || {}, it.toObject()));
    if (req.body.stockQty !== undefined && it.stockQty !== before) await StockMovement.create({ outletId: req.outlet._id, itemId: it._id, change: (it.stockQty ?? 0) - (before ?? 0), before: before ?? 0, after: it.stockQty ?? 0, source: 'manual', note: 'Edited on the product form' });
  }
  await it.save();
  res.json({ item: { ...it.toObject(), id: String(it._id) } });
}));

r.delete('/items/:id', ah(async (req, res) => {
  const it = oid(req.params.id) && (await Item.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!it) throw notFound('Item not found.');
  const inCombo = await Combo.exists({ outletId: req.outlet._id, 'components.itemId': it._id });
  if (inCombo) throw conflict('This dish is part of a combo. Remove it from the combo first.', 'IN_COMBO');
  await it.deleteOne();
  // an automatic offer must not point at a dish that is gone; one left with nothing in it switches off
  await OutletOffer.updateMany({ outletId: req.outlet._id }, { $pull: { offers: { itemId: it._id }, tiers: { itemId: it._id } } });
  await OutletOffer.updateMany({ outletId: req.outlet._id, offers: { $size: 0 }, tiers: { $size: 0 } }, { isActive: false });
  res.json({ removed: true });
}));

/** Many items on / off at once (Inventory: "mark sold out"). */
r.post('/items/availability', ah(async (req, res) => {
  const ids = arr(req.body.ids).filter(oid);
  const out = await Item.updateMany({ _id: { $in: ids }, outletId: req.outlet._id }, { isAvailable: bool(req.body.isAvailable) });
  res.json({ updated: out.modifiedCount });
}));

r.get('/item-brands', ah(async (req, res) => {
  const brands = await ItemBrand.find({ vertical: req.partner.type }).sort({ name: 1 }).lean();
  res.json({ brands: brands.map(b => ({ id: String(b._id), name: b.name, logo: b.logo })) });
}));

// ---------- add-ons ----------

r.get('/addons', ah(async (req, res) => {
  const addons = await Addon.find({ outletId: req.outlet._id }).sort({ createdAt: -1 }).lean();
  const used = await Item.aggregate([{ $match: { outletId: req.outlet._id } }, { $unwind: '$addonIds' }, { $group: { _id: '$addonIds', n: { $sum: 1 } } }]);
  const by = Object.fromEntries(used.map(u => [String(u._id), u.n]));
  res.json({ addons: addons.map(a => ({ ...a, id: String(a._id), usedBy: by[a._id] || 0 })) });
}));

const addonBody = b => {
  if (str(b.name).length < 2) throw badRequest('Name the add-on.');
  if (!(num(b.price, -1) >= 0)) throw badRequest('Enter the add-on price (0 for free).');
  return { name: str(b.name), price: round(num(b.price)), description: str(b.description), image: str(b.image), foodType: b.foodType === 'Non-Veg' ? 'Non-Veg' : 'Veg', ...(b.isAvailable !== undefined ? { isAvailable: bool(b.isAvailable) } : {}) };
};

r.post('/addons', ah(async (req, res) => {
  const a = await Addon.create({ ...addonBody(req.body || {}), outletId: req.outlet._id });
  res.status(201).json({ addon: a });
}));

r.patch('/addons/:id', ah(async (req, res) => {
  const a = oid(req.params.id) && (await Addon.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!a) throw notFound('Add-on not found.');
  Object.assign(a, Object.keys(req.body).length === 1 && req.body.isAvailable !== undefined ? { isAvailable: bool(req.body.isAvailable) } : addonBody({ ...a.toObject(), ...req.body }));
  await a.save();
  res.json({ addon: a });
}));

r.delete('/addons/:id', ah(async (req, res) => {
  const a = oid(req.params.id) && (await Addon.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!a) throw notFound('Add-on not found.');
  await Item.updateMany({ outletId: req.outlet._id }, { $pull: { addonIds: a._id } });
  await a.deleteOne();
  res.json({ removed: true });
}));

// ---------- combos (restaurants) ----------

const comboState = c => {
  const now = Date.now();
  if (!c.isActive) return 'off';
  if (c.startDate && new Date(c.startDate).getTime() > now) return 'scheduled';
  if (c.endDate && new Date(c.endDate).getTime() < now) return 'ended';
  if (c.stock != null && c.stock <= 0) return 'sold_out';
  return 'live';
};

r.get('/combos', ah(async (req, res) => {
  const combos = await Combo.find({ outletId: req.outlet._id }).sort({ createdAt: -1 }).lean();
  res.json({ combos: combos.map(c => ({ ...c, id: String(c._id), state: comboState(c) })) });
}));

async function comboBody(req, b, existing) {
  if (str(b.name).length < 2) throw badRequest('Name the combo.');
  const comps = arr(b.components).filter(c => oid(c.itemId));
  if (comps.length < 2 && !(comps.length === 1 && num(comps[0].quantity, 1) > 1)) throw badRequest('A combo needs at least two dishes.');
  const items = await Item.find({ _id: { $in: comps.map(c => c.itemId) }, outletId: req.outlet._id }).lean();
  const components = comps.map(c => {
    const it = items.find(i => String(i._id) === String(c.itemId));
    if (!it) throw badRequest('Pick dishes of this outlet.');
    const v = c.variantId ? it.variants.find(x => String(x._id) === String(c.variantId)) : null;
    return { itemId: it._id, variantId: v?._id || null, name: it.name, variantName: v?.name || '', unitPrice: v ? v.price : it.price, quantity: Math.max(1, Math.floor(num(c.quantity, 1))) };
  });
  const strikePrice = round(components.reduce((s, c) => s + c.unitPrice * c.quantity, 0));
  const price = round(num(b.price ?? b.comboPrice));
  if (!(price > 0)) throw badRequest('Enter the combo price.');
  if (price >= strikePrice) throw badRequest(`The combo price must be below ₹${strikePrice} (the dishes bought separately).`);
  const startDate = dayToDate(b.startDate);
  const endDate = dayToDate(b.endDate, true);
  if (startDate && endDate && endDate <= startDate) throw badRequest('The end date must be after the start date.');
  const stockTotal = stockCount(b.stockTotal ?? b.availableQuantity);
  // editing a combo keeps what has been sold of it
  const sold = existing?.stockTotal != null ? Math.max(0, existing.stockTotal - (existing.stock ?? existing.stockTotal)) : 0;
  return { name: str(b.name), description: str(b.description), image: str(b.image), price, strikePrice, components, startDate, endDate, stockTotal, stock: stockTotal == null ? null : Math.max(0, stockTotal - sold), ...(b.isActive !== undefined ? { isActive: bool(b.isActive) } : {}) };
}

r.post('/combos', ah(async (req, res) => {
  const c = await Combo.create({ ...(await comboBody(req, req.body || {})), outletId: req.outlet._id });
  res.status(201).json({ combo: { ...c.toObject(), id: String(c._id), state: comboState(c) } });
}));

r.put('/combos/:id', ah(async (req, res) => {
  const c = oid(req.params.id) && (await Combo.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!c) throw notFound('Combo not found.');
  Object.assign(c, await comboBody(req, req.body || {}, c));
  await c.save();
  res.json({ combo: { ...c.toObject(), id: String(c._id), state: comboState(c) } });
}));

r.patch('/combos/:id/status', ah(async (req, res) => {
  const c = oid(req.params.id) && (await Combo.findOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!c) throw notFound('Combo not found.');
  c.isActive = bool(req.body.isActive);
  await c.save();
  res.json({ combo: { ...c.toObject(), id: String(c._id), state: comboState(c) } });
}));

r.delete('/combos/:id', ah(async (req, res) => {
  const out = oid(req.params.id) && (await Combo.deleteOne({ _id: req.params.id, outletId: req.outlet._id }));
  if (!out?.deletedCount) throw notFound('Combo not found.');
  res.json({ removed: true });
}));

// ---------- stock (grocery) ----------

const stockRow = (it, v) => {
  const qty = v ? v.stockQty : it.stockQty;
  const low = v ? v.lowStockThreshold ?? it.lowStockThreshold : it.lowStockThreshold;
  return { itemId: String(it._id), variantId: v ? String(v._id) : '', name: it.name, variantName: v?.name || '', unitLabel: it.unitLabel, image: it.images?.[0] || '', categoryId: String(it.categoryId), sku: v?.sku || it.sku, price: v ? v.price : it.price, stockQty: qty, lowStockThreshold: low, status: stockStatus(qty, low), isAvailable: it.isAvailable };
};

r.get('/stock', ah(async (req, res) => {
  const q = { outletId: req.outlet._id };
  if (oid(req.query.categoryId)) q.categoryId = req.query.categoryId;
  if (req.query.q) q.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const items = await Item.find(q).sort({ name: 1 }).lean();
  let rows = items.flatMap(it => stockUnits(it).map(u => stockRow(it, u.variant)));
  const summary = rows.reduce((s, x) => ({ ...s, total: s.total + 1, [x.status]: (s[x.status] || 0) + 1, value: s.value + (x.stockQty > 0 ? x.stockQty * x.price : 0) }), { total: 0, in: 0, low: 0, out: 0, untracked: 0, value: 0 });
  if (['in', 'low', 'out', 'untracked'].includes(req.query.status)) rows = rows.filter(x => x.status === req.query.status);
  res.json({ rows, summary });
}));

/** Checks one stock change and works out the new count, without saving it. */
async function planAdjust(req, { itemId, variantId, mode, value, lowStockThreshold }, session) {
  if (!oid(itemId)) throw badRequest('Unknown product.');
  const it = await Item.findOne({ _id: itemId, outletId: req.outlet._id }).session(session || null);
  if (!it) throw notFound('Product not found.');
  const v = variantId ? it.variants.id(variantId) : null;
  if (variantId && !v) throw notFound('Variant not found.');
  const target = v || it;
  const before = target.stockQty ?? 0;
  if (optNum(value) == null) throw badRequest(`Enter the stock of ${it.name}.`);
  const n = Math.floor(num(value));
  const after = mode === 'add' ? before + n : n;
  if (after < 0) throw badRequest(`Stock of ${it.name} cannot go below 0.`);
  if (after > 1000000) throw badRequest('That is more stock than we can track.');
  target.stockQty = after;
  if (lowStockThreshold !== undefined) target.lowStockThreshold = stockCount(lowStockThreshold);
  // back on sale when it was out; a product switched off while in stock was switched off on purpose
  if (before <= 0 && after > 0) it.isAvailable = true;
  return { it, v, before, after };
}

async function adjust(req, row, source, session) {
  const { it, v, before, after } = await planAdjust(req, row, session);
  await it.save({ session });
  await StockMovement.create([{ outletId: req.outlet._id, itemId: it._id, variantId: v?._id || null, change: after - before, before, after, source, note: str(req.body?.note) }], { session });
  return stockRow(it, v);
}

r.patch('/stock', ah(async (req, res) => {
  if (req.partner.type !== 'grocery') throw badRequest('Stock is tracked for grocery stores.');
  res.json({ row: await adjust(req, req.body || {}, 'manual') });
}));

/** Many rows at once; all or nothing. */
r.post('/stock/bulk', ah(async (req, res) => {
  if (req.partner.type !== 'grocery') throw badRequest('Stock is tracked for grocery stores.');
  const rows = arr(req.body.rows).slice(0, 500);
  if (!rows.length) throw badRequest('Nothing to update.');
  const session = await mongoose.startSession();
  let out = [];
  try {
    await session.withTransaction(async () => {
      out = [];
      for (const row of rows) out.push(await adjust(req, row, 'bulk', session));
    });
  } catch (e) {
    if (/Transaction numbers|replica set/i.test(e.message)) {
      // A standalone MongoDB has no transactions: check every row first, then apply them one by one.
      for (const row of rows) await planAdjust(req, row);
      out = [];
      for (const row of rows) out.push(await adjust(req, row, 'bulk'));
    } else throw e;
  } finally {
    await session.endSession();
  }
  res.json({ updated: out.length, rows: out });
}));

r.get('/stock/history', ah(async (req, res) => {
  if (!oid(req.query.itemId)) throw badRequest('Unknown product.');
  const q = { outletId: req.outlet._id, itemId: req.query.itemId };
  if (oid(req.query.variantId)) q.variantId = req.query.variantId;
  const moves = await StockMovement.find(q).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ history: moves });
}));

export default r;
