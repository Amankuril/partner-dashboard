/** An error the API answers with: `status` is the HTTP code, `code` a stable machine-readable name. */
export class ApiError extends Error {
  constructor(status, message, code = 'ERROR', details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new ApiError(400, msg, 'BAD_REQUEST', details);
export const notFound = (msg = 'Not found') => new ApiError(404, msg, 'NOT_FOUND');
export const forbidden = (msg = 'Not allowed') => new ApiError(403, msg, 'FORBIDDEN');
export const conflict = (msg, code = 'CONFLICT') => new ApiError(409, msg, code);

/** Wraps an async route handler so a rejected promise reaches the error middleware. */
export const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Throws a 400 with every field message when `errors` is not empty. */
export function assertValid(errors) {
  if (Object.keys(errors).length) throw badRequest(Object.values(errors)[0], { fields: errors });
}
