import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';
import { ensureDefaults } from './services/bootstrap.js';

async function main() {
  await connectDb();
  await ensureDefaults();
  const app = createApp();
  app.listen(env.port, () => console.log(`[api] Partner Dashboard API on http://localhost:${env.port}/api/v1`));
}

main().catch(err => {
  console.error('[api] failed to start:', err.message);
  process.exit(1);
});
