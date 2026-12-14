import { Setting } from '../models/Misc.js';
import { PARTNER_DOCS, RULES } from '../data/defaults.js';

/** A platform setting: the stored value if an operator set one, else the default. */
export async function setting(key, fallback) {
  const s = await Setting.findOne({ key }).lean();
  return s ? s.value : fallback;
}

export const docsFor = type => setting(`docs.${type}`, PARTNER_DOCS[type]);
export const rulesFor = type => setting(`rules.${type}`, RULES[type]);

/** The commission % for a partner: its own rate if set, else the platform's for its type. */
export const commissionOf = async partner => (partner.commissionPercent ?? (await rulesFor(partner.type)).commission.percent);
