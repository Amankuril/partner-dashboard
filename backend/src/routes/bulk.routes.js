import { Router } from 'express';
import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { ah, badRequest } from '../lib/http.js';
import { num, str } from '../lib/validate.js';
import { uploadSheet } from '../middleware/upload.js';
import { Category } from '../models/Category.js';
import { Item } from '../models/Item.js';
import { StockMovement } from '../models/Misc.js';
import { notify } from '../services/notify.js';

const r = Router();

/** The sheet's columns, per partner type. `key` is the item field; `sample` fills the example rows. */
const COLUMNS = {
  restaurant: [
    { header: 'Category', key: 'category', required: true, width: 18 },
    { header: 'Item name', key: 'name', required: true, width: 26 },
    { header: 'Description', key: 'description', width: 36 },
    { header: 'Price', key: 'basePrice', required: true, width: 10 },
    { header: 'Discount %', key: 'discountPercent', width: 12 },
    { header: 'Food type (Veg / Non-Veg / Egg)', key: 'foodType', width: 30 },
    { header: 'Preparation time (min)', key: 'preparationTime', width: 22 },
    { header: 'Available (Yes / No)', key: 'isAvailable', width: 20 },
    { header: 'Image URL', key: 'image', width: 30 },
  ],
  grocery: [
    { header: 'Category', key: 'category', required: true, width: 22 },
    { header: 'Product name', key: 'name', required: true, width: 28 },
    { header: 'Description', key: 'description', width: 30 },
    { header: 'MRP', key: 'basePrice', required: true, width: 10 },
    { header: 'Discount %', key: 'discountPercent', width: 12 },
    { header: 'Brand', key: 'brand', width: 14 },
    { header: 'Unit (e.g. 500 g)', key: 'unitLabel', width: 16 },
    { header: 'SKU', key: 'sku', width: 14 },
    { header: 'Barcode', key: 'barcode', width: 16 },
    { header: 'Stock', key: 'stockQty', width: 10 },
    { header: 'Low stock alert at', key: 'lowStockThreshold', width: 18 },
    { header: 'Returnable (Yes / No)', key: 'isReturnable', width: 20 },
    { header: 'Return days', key: 'returnDays', width: 12 },
    { header: 'Available (Yes / No)', key: 'isAvailable', width: 20 },
    { header: 'Image URL', key: 'image', width: 30 },
  ],
};

const SAMPLES = {
  restaurant: [
    { category: 'Starters', name: 'Paneer Tikka', description: 'Char-grilled cottage cheese with spices', basePrice: 260, discountPercent: 10, foodType: 'Veg', preparationTime: 15, isAvailable: 'Yes', image: '' },
    { category: 'Main Course', name: 'Butter Chicken', description: 'Creamy tomato gravy, boneless chicken', basePrice: 340, discountPercent: 0, foodType: 'Non-Veg', preparationTime: 20, isAvailable: 'Yes', image: '' },
  ],
  grocery: [
    { category: 'Dairy & Bakery', name: 'Toned Milk', description: 'Pasteurised toned milk', basePrice: 28, discountPercent: 0, brand: 'Amul', unitLabel: '500 ml', sku: 'MLK-500', barcode: '8901262010016', stockQty: 120, lowStockThreshold: 20, isReturnable: 'No', returnDays: 0, isAvailable: 'Yes', image: '' },
    { category: 'Staples & Atta', name: 'Whole Wheat Atta', description: '100% whole wheat', basePrice: 320, discountPercent: 8, brand: 'Aashirvaad', unitLabel: '5 kg', sku: 'ATA-5K', barcode: '8901725181107', stockQty: 40, lowStockThreshold: 8, isReturnable: 'Yes', returnDays: 2, isAvailable: 'Yes', image: '' },
  ],
};

/** The sample sheet, as .xlsx or .csv. */
r.get('/template', ah(async (req, res) => {
  const type = req.partner.type;
  const cols = COLUMNS[type];
  const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(type === 'grocery' ? 'Products' : 'Menu');
  ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width }));
  SAMPLES[type].forEach(s => ws.addRow(s));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  const name = `${type === 'grocery' ? 'products' : 'menu'}-template.${format}`;
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    await wb.csv.write(res);
  } else {
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    await wb.xlsx.write(res);
  }
  res.end();
}));

const cellText = v => {
  if (v == null) return '';
  if (typeof v === 'object') return str(v.text ?? v.result ?? v.hyperlink ?? (v.richText ? v.richText.map(t => t.text).join('') : ''));
  return str(v);
};
const yes = v => /^(y|yes|true|1)$/i.test(str(v));

/**
 * Upload the filled sheet. All or nothing: every row is checked first; if any row is wrong nothing is saved and the
 * errors come back by row. A row whose name already exists in the outlet updates that item; new categories are created.
 */
r.post('/', uploadSheet.single('file'), ah(async (req, res) => {
  if (!req.file) throw badRequest('Choose the filled sheet to upload.');
  const type = req.partner.type;
  const cols = COLUMNS[type];
  const wb = new ExcelJS.Workbook();
  const isCsv = /\.csv$/i.test(req.file.originalname) || /csv/.test(req.file.mimetype);
  try {
    // `map` keeps every CSV cell as typed: a barcode or SKU must not lose its leading zeros to a number
    if (isCsv) await wb.csv.read(Readable.from(req.file.buffer), { map: v => v });
    else await wb.xlsx.load(req.file.buffer);
  } catch {
    throw badRequest('Could not read the file. Use the template and save it as .xlsx or .csv.');
  }
  const ws = wb.worksheets[0];
  if (!ws) throw badRequest('The sheet is empty.');

  const header = Array.from(ws.getRow(1).values || [], cellText);
  const colIndex = Object.fromEntries(cols.map(c => [c.key, header.findIndex(h => h.toLowerCase() === c.header.toLowerCase())]));
  const missingCols = cols.filter(c => c.required && colIndex[c.key] < 0).map(c => c.header);
  if (missingCols.length) throw badRequest(`The sheet is missing the column${missingCols.length > 1 ? 's' : ''}: ${missingCols.join(', ')}. Download the template again.`);

  const rows = [];
  const errors = [];
  const warnings = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const get = k => (colIndex[k] >= 0 ? cellText(row.getCell(colIndex[k]).value) : '');
    const rec = Object.fromEntries(cols.map(c => [c.key, get(c.key)]));
    if (!Object.values(rec).some(Boolean)) return; // blank line
    const problems = [];
    if (rec.category.length < 2) problems.push('category is missing');
    if (rec.name.length < 2) problems.push('name is missing');
    const price = num(rec.basePrice, -1);
    if (!(price > 0)) problems.push('price must be a number above 0');
    const pct = rec.discountPercent ? num(rec.discountPercent, -1) : 0;
    if (pct < 0 || pct > 90) problems.push('discount must be 0 to 90');
    if (type === 'restaurant' && rec.foodType && !/^(veg|non-veg|egg)$/i.test(rec.foodType)) problems.push('food type must be Veg, Non-Veg or Egg');
    if (type === 'grocery' && rec.stockQty && !(num(rec.stockQty, -1) >= 0)) problems.push('stock must be 0 or more');
    if (problems.length) errors.push({ row: n, name: rec.name || '(no name)', error: problems.join('; ') });
    else rows.push({ n, rec, price, pct });
  });
  if (!rows.length && !errors.length) throw badRequest('The sheet has no rows to upload.');
  if (rows.length > 1000) throw badRequest('Upload up to 1000 rows at a time.');
  const seen = new Set();
  for (const { n, rec } of rows) {
    const k = rec.name.toLowerCase();
    if (seen.has(k)) errors.push({ row: n, name: rec.name, error: 'the same name appears twice in the sheet' });
    seen.add(k);
  }
  if (errors.length) return res.status(422).json({ applied: false, created: 0, updated: 0, categoriesCreated: 0, failed: errors.length, errors, warnings, message: `${errors.length} row${errors.length > 1 ? 's have' : ' has'} problems. Nothing was saved.` });

  // categories: match by name (platform ones too), create the rest
  const cats = await Category.find({ $or: [{ isGlobal: true, vertical: type }, { outletId: req.outlet._id }] }).lean();
  const catByName = new Map(cats.map(c => [c.name.toLowerCase(), c._id]));
  let categoriesCreated = 0;
  for (const { rec } of rows) {
    const k = rec.category.toLowerCase();
    if (!catByName.has(k)) {
      const c = await Category.create({ outletId: req.outlet._id, vertical: type, name: rec.category });
      catByName.set(k, c._id);
      categoriesCreated += 1;
    }
  }

  const existing = await Item.find({ outletId: req.outlet._id }).select('name stockQty discountPercent variants');
  const byName = new Map(existing.map(i => [i.name.toLowerCase(), i]));
  let created = 0;
  let updated = 0;
  for (const { rec, price, pct } of rows) {
    const hit = byName.get(rec.name.toLowerCase());
    // On an update an empty cell means "leave it as it is", so a sheet with only names and prices changes only prices.
    const given = k => !hit || rec[k] !== '';
    const discountPercent = given('discountPercent') ? pct : hit.discountPercent || 0;
    const off = base => Math.round(base * (1 - discountPercent / 100) * 100) / 100;
    const doc = {
      categoryId: catByName.get(rec.category.toLowerCase()),
      name: rec.name,
      basePrice: price,
      discountPercent,
      price: off(price),
      ...(given('description') ? { description: rec.description } : {}),
      ...(given('isAvailable') ? { isAvailable: rec.isAvailable ? yes(rec.isAvailable) : true } : {}),
      ...(rec.image ? { images: [rec.image] } : {}),
    };
    if (hit?.variants?.length) doc.variants = hit.variants.map(v => ({ ...v.toObject(), price: off(v.basePrice || v.price) }));
    if (type === 'restaurant') {
      if (given('foodType')) doc.foodType = /^non/i.test(rec.foodType) ? 'Non-Veg' : /^egg/i.test(rec.foodType) ? 'Egg' : 'Veg';
      if (given('preparationTime')) doc.preparationTime = rec.preparationTime ? `${num(rec.preparationTime)} min` : '';
    } else {
      doc.foodType = 'NA';
      for (const k of ['brand', 'unitLabel', 'sku', 'barcode']) if (given(k)) doc[k] = rec[k];
      if (given('isReturnable')) doc.isReturnable = yes(rec.isReturnable);
      if (given('returnDays')) doc.returnDays = Math.max(0, Math.min(30, num(rec.returnDays)));
      if (rec.stockQty !== '') doc.stockQty = Math.floor(num(rec.stockQty));
      if (rec.lowStockThreshold !== '') doc.lowStockThreshold = Math.max(0, Math.floor(num(rec.lowStockThreshold)));
    }
    if (hit) {
      const before = hit.stockQty;
      await Item.updateOne({ _id: hit._id }, doc);
      if (doc.stockQty !== undefined && doc.stockQty !== before) await StockMovement.create({ outletId: req.outlet._id, itemId: hit._id, change: doc.stockQty - (before ?? 0), before: before ?? 0, after: doc.stockQty, source: 'sheet' });
      updated += 1;
    } else {
      const it = await Item.create({ ...doc, outletId: req.outlet._id });
      if (it.stockQty != null) await StockMovement.create({ outletId: req.outlet._id, itemId: it._id, change: it.stockQty, before: 0, after: it.stockQty, source: 'sheet', note: 'Opening stock' });
      created += 1;
    }
  }
  if (!rows.some(x => x.rec.image)) warnings.push('No image links were given. Add photos from the item form to sell better.');
  await notify(req.partner._id, 'Sheet uploaded', `${created} added, ${updated} updated${categoriesCreated ? `, ${categoriesCreated} new categories` : ''}.`, 'menu', '/menu');
  res.json({ applied: true, created, updated, categoriesCreated, failed: 0, errors: [], warnings });
}));

export default r;
