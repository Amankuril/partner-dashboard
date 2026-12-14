import mongoose from 'mongoose';
import multer from 'multer';
import { ApiError } from '../lib/http.js';

export const notFoundHandler = (req, res) => res.status(404).json({ success: false, code: 'NOT_FOUND', message: `No route ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) return res.status(err.status).json({ success: false, code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) });
  if (err instanceof multer.MulterError) return res.status(400).json({ success: false, code: 'UPLOAD', message: err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large.' : err.message });
  if (err instanceof mongoose.Error.ValidationError) {
    const first = Object.values(err.errors)[0];
    return res.status(400).json({ success: false, code: 'VALIDATION', message: first?.message || 'Invalid data.' });
  }
  if (err instanceof mongoose.Error.CastError) return res.status(400).json({ success: false, code: 'BAD_ID', message: `Invalid ${err.path}.` });
  if (err?.code === 11000) return res.status(409).json({ success: false, code: 'DUPLICATE', message: `That ${Object.keys(err.keyValue || {})[0] || 'value'} is already in use.` });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ success: false, code: 'BAD_JSON', message: 'The request body is not valid JSON.' });
  console.error('[error]', req.method, req.originalUrl, err);
  res.status(500).json({ success: false, code: 'SERVER_ERROR', message: 'Something went wrong on our side. Try again.' });
}
