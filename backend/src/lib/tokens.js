import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/** A signed-in partner's session. */
export const signSession = partner => jwt.sign({ sub: String(partner._id), type: partner.type, kind: 'session' }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

/** After the OTP for a number with no account: opens only the sign-up endpoints, for an hour. */
export const signOnboarding = (phone, type) => jwt.sign({ phone, type, kind: 'onboarding' }, env.jwtSecret, { expiresIn: '1h' });

export const verifyToken = token => jwt.verify(token, env.jwtSecret);
