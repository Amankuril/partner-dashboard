import 'dotenv/config';

const required = name => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. Copy backend/.env.example to backend/.env and fill it in.`);
  return v;
};

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(s => s.trim()).filter(Boolean),
  mongoUri: required('MONGODB_URI'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  otpCode: String(process.env.OTP_FIXED_CODE || '123456'),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
};

if (env.isProd && env.jwtSecret.startsWith('change-me')) console.warn('[env] JWT_SECRET is still the example value: anyone can forge a session. Set a long random string.');
