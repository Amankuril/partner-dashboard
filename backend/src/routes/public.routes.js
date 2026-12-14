import { Router } from 'express';
import { ah, notFound } from '../lib/http.js';
import { CUISINES, STORE_TYPES } from '../data/defaults.js';
import { docsFor } from '../services/settings.js';
import { CmsPage } from '../models/Misc.js';

const r = Router();

/** What the sign-up screens need before anyone is signed in. */
r.get('/config', ah(async (_req, res) => {
  res.json({
    appName: 'Partner Dashboard',
    partnerTypes: [
      { type: 'restaurant', title: 'Restaurant Partner', points: ['Sell delicious food', 'Manage orders, menu and outlets'] },
      { type: 'grocery', title: 'Grocery Partner', points: ['Sell daily needs', 'Manage stock, products and returns'] },
    ],
    documents: { restaurant: await docsFor('restaurant'), grocery: await docsFor('grocery') },
    storeTypes: STORE_TYPES,
    cuisines: CUISINES,
    demoOtp: true,
  });
}));

r.get('/legal/:slug', ah(async (req, res) => {
  const page = await CmsPage.findOne({ slug: req.params.slug }).lean();
  if (!page) throw notFound('Page not found.');
  res.json({ page });
}));

export default r;
