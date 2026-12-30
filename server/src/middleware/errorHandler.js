export class HttpError extends Error {
  constructor(status, message, code = 'ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, _req, res, _next) {
  // Handle Zod validation errors uniformly
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields.',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  // MongoDB duplicate key violation
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0];
    return res.status(409).json({
      error: 'DUPLICATE_RECORD',
      message: field
        ? `A record with this "${field}" already exists.`
        : 'A record with this unique value already exists.',
    });
  }

  // MongoDB temporarily unavailable / disconnected
  if (err?.code === 'DB_UNAVAILABLE' || err?.name === 'MongoServerSelectionError' || err?.name === 'MongoNetworkError') {
    return res.status(503).json({
      error: 'DB_UNAVAILABLE',
      message: 'Database is temporarily unavailable. AssetSphere is reconnecting automatically; your input has not been saved.',
    });
  }

  // PostgreSQL unique / foreign key violations (legacy)
  if (err?.code === '23505') {
    return res.status(409).json({
      error: 'CONFLICT',
      message: 'A record with this unique value already exists.',
    });
  }

  if (err?.code === '23503') {
    return res.status(400).json({
      error: 'REFERENCE_ERROR',
      message: 'Referenced record does not exist or is still in use.',
    });
  }

  if (err?.code === '22P02') {
    return res.status(400).json({
      error: 'INVALID_IDENTIFIER',
      message: 'Invalid identifier format.',
    });
  }

  const status = err.status || 500;
  if (status >= 500 && err?.code !== 'DB_UNAVAILABLE') {
    console.error('[API Error]', err);
  }

  return res.status(status).json({
    error: err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    message:
      status >= 500 && status !== 503
        ? 'An unexpected server error occurred. Please try again.'
        : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
