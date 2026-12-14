import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { badRequest } from '../lib/http.js';
import { env } from '../config/env.js';

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const IMAGE = /^image\/(jpeg|png|webp|gif|avif)$/;
const DOC = /^(application\/pdf)$/;
const SHEET = /(spreadsheetml|ms-excel|text\/csv|application\/csv|text\/plain|octet-stream)/;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (path.extname(file.originalname) || '').toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 6) || '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

/** Photos (and PDFs for documents), up to 8 MB, saved on this server's disk. */
export const uploadImage = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (IMAGE.test(file.mimetype) || DOC.test(file.mimetype) ? cb(null, true) : cb(badRequest('Upload a JPG, PNG, WEBP or PDF file.'))),
});

/** A menu / product sheet, kept in memory only while it is read. */
export const uploadSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (SHEET.test(file.mimetype) || /\.(xlsx|csv)$/i.test(file.originalname) ? cb(null, true) : cb(badRequest('Upload an .xlsx or .csv file.'))),
});

/** The public link of a stored file. */
export const fileUrl = (req, filename) => `${env.publicBaseUrl || `${req.protocol}://${req.get('host')}`}/uploads/${filename}`;
