import { Category } from '../models/Category.js';
import { CmsPage, ItemBrand } from '../models/Misc.js';
import { CMS_PAGES, GLOBAL_CATEGORIES, ITEM_BRANDS } from '../data/defaults.js';

/** Puts the platform's starting data in an empty database (platform categories, brands, policy pages). Safe to run again. */
export async function ensureDefaults() {
  let added = 0;
  for (const [vertical, names] of Object.entries(GLOBAL_CATEGORIES)) {
    for (const [i, name] of names.entries()) {
      const r = await Category.updateOne({ isGlobal: true, vertical, name }, { $setOnInsert: { isGlobal: true, vertical, name, sortOrder: i, outletId: null } }, { upsert: true });
      added += r.upsertedCount;
    }
  }
  for (const [vertical, names] of Object.entries(ITEM_BRANDS)) {
    for (const name of names) {
      const r = await ItemBrand.updateOne({ vertical, name }, { $setOnInsert: { vertical, name } }, { upsert: true });
      added += r.upsertedCount;
    }
  }
  for (const p of CMS_PAGES) {
    const r = await CmsPage.updateOne({ slug: p.slug }, { $setOnInsert: { ...p, updatedAt: new Date() } }, { upsert: true });
    added += r.upsertedCount;
  }
  if (added) console.log(`[seed] added ${added} default records`);
}
