import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { requireAuth, withOutlet } from './middleware/auth.js';
import publicRoutes from './routes/public.routes.js';
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import outletRoutes from './routes/outlets.routes.js';
import zoneRoutes from './routes/zones.routes.js';
import menuRoutes from './routes/menu.routes.js';
import bulkRoutes from './routes/bulk.routes.js';
import orderRoutes from './routes/orders.routes.js';
import offerRoutes from './routes/offers.routes.js';
import financeRoutes from './routes/finance.routes.js';
import reportRoutes from './routes/reports.routes.js';
import supportRoutes from './routes/support.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')), credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  if (!env.isProd) app.use(morgan('dev'));

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false }));
  app.get('/api/v1/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'up' : 'down', time: new Date().toISOString() }));

  const api = express.Router();
  api.use('/', publicRoutes);
  api.use('/auth', authRoutes);

  // everything below needs a signed-in partner
  api.use(requireAuth);
  api.use('/', profileRoutes);
  api.use('/outlets', outletRoutes);
  api.use('/zones', zoneRoutes);
  api.use('/', financeRoutes);
  api.use('/', supportRoutes);
  // these work on one outlet (the x-outlet-id header, else the partner's current outlet)
  const scoped = express.Router();
  scoped.use(withOutlet);
  scoped.use('/catalog/bulk-upload', bulkRoutes);
  scoped.use('/catalog', menuRoutes);
  scoped.use('/offers', offerRoutes);
  scoped.use(reportRoutes);
  scoped.use(orderRoutes);
  api.use(scoped);

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
