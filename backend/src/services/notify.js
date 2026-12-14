import { Notification } from '../models/Misc.js';

/** Adds a line to the partner's bell inbox. Never throws: a notification is not worth failing the request for. */
export async function notify(partnerId, title, message = '', category = 'system', link = '') {
  try {
    await Notification.create({ partnerId, title, message, category, link });
  } catch (e) {
    console.warn('[notify] failed:', e.message);
  }
}
