import { Router } from 'express';
import { ah, assertValid, conflict, notFound } from '../lib/http.js';
import { bool, num, str } from '../lib/validate.js';
import { Zone } from '../models/Zone.js';
import { Outlet } from '../models/Outlet.js';
import { zoneFor } from '../lib/geo.js';

const r = Router();

function check(b) {
  const e = {};
  if (str(b.name).length < 2) e.name = 'Name the zone.';
  const lat = Number(b.latitude);
  const lng = Number(b.longitude);
  if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180) || b.latitude === '' || b.latitude == null) e.location = 'Pick the centre on the map.';
  if (!(num(b.radiusKm) >= 0.5 && num(b.radiusKm) <= 50)) e.radiusKm = 'Radius is 0.5 to 50 km.';
  return e;
}

/** Re-files every outlet of the partner into the zone that now holds its pin. */
async function reassign(partnerId) {
  const zones = await Zone.find({ partnerId, isActive: true }).lean();
  const outlets = await Outlet.find({ partnerId, deletedAt: null });
  await Promise.all(outlets.map(o => {
    o.zoneId = zoneFor(zones, o.latitude, o.longitude, o.zoneId)?._id || null;
    return o.save();
  }));
}

r.get('/', ah(async (req, res) => {
  const [zones, outlets] = await Promise.all([Zone.find({ partnerId: req.partner._id }).sort({ createdAt: 1 }).lean(), Outlet.find({ partnerId: req.partner._id, deletedAt: null }).select('name zoneId latitude longitude').lean()]);
  res.json({
    zones: zones.map(z => ({ ...z, id: String(z._id), outlets: outlets.filter(o => String(o.zoneId) === String(z._id)).map(o => ({ id: String(o._id), name: o.name })) })),
    outlets: outlets.map(o => ({ id: String(o._id), name: o.name, latitude: o.latitude, longitude: o.longitude, zoneId: o.zoneId ? String(o.zoneId) : null })),
  });
}));

r.post('/', ah(async (req, res) => {
  assertValid(check(req.body));
  const b = req.body;
  const z = await Zone.create({ partnerId: req.partner._id, name: str(b.name), serviceLocation: str(b.serviceLocation), latitude: Number(b.latitude), longitude: Number(b.longitude), radiusKm: num(b.radiusKm) });
  await reassign(req.partner._id);
  res.status(201).json({ zone: z });
}));

r.patch('/:id', ah(async (req, res) => {
  const z = await Zone.findOne({ _id: req.params.id, partnerId: req.partner._id });
  if (!z) throw notFound('Zone not found.');
  const b = { ...z.toObject(), ...req.body };
  assertValid(check(b));
  Object.assign(z, { name: str(b.name), serviceLocation: str(b.serviceLocation), latitude: Number(b.latitude), longitude: Number(b.longitude), radiusKm: num(b.radiusKm), isActive: b.isActive === undefined ? z.isActive : bool(b.isActive) });
  await z.save();
  await reassign(req.partner._id);
  res.json({ zone: z });
}));

r.delete('/:id', ah(async (req, res) => {
  const z = await Zone.findOne({ _id: req.params.id, partnerId: req.partner._id });
  if (!z) throw notFound('Zone not found.');
  const used = await Outlet.countDocuments({ zoneId: z._id, deletedAt: null });
  if (used) throw conflict(`${used} outlet${used > 1 ? 's are' : ' is'} in this zone. Move ${used > 1 ? 'them' : 'it'} first or edit the zone.`, 'ZONE_IN_USE');
  await z.deleteOne();
  res.json({ removed: true });
}));

export default r;
