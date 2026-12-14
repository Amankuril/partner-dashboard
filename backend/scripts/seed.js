// Fills an empty database with the platform defaults (categories, brands, policy pages). The server also does this on start.
import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { ensureDefaults } from '../src/services/bootstrap.js';

await connectDb();
await ensureDefaults();
await mongoose.disconnect();
console.log('[seed] done');
