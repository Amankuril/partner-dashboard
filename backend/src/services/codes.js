import crypto from 'node:crypto';
import { Partner } from '../models/Partner.js';

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const randomCode = (n = 6) => Array.from(crypto.randomBytes(n), b => ALPHA[b % ALPHA.length]).join('');

/** A referral code no other partner has. */
export async function newReferralCode(name = '') {
  const prefix = String(name).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, 'P');
  for (let i = 0; i < 10; i++) {
    const code = `${prefix}${randomCode(4)}`;
    if (!(await Partner.exists({ referralCode: code }))) return code;
  }
  return randomCode(8);
}

export const outletCode = name => `${String(name).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, 'X')}${randomCode(4)}`;
export const ticketId = () => `TKT-${Date.now().toString(36).toUpperCase()}${randomCode(2)}`;
