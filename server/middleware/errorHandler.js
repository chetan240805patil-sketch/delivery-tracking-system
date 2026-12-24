export function notFound(req, res, next) {
  const error = new Error(`Not found: ${req.originalUrl}`);
  error.statusCode = 404;
  return next(error);
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || 'Internal server error';

  if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Request validation failed';
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A record with this value already exists';
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier or value';
  } else if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Not authorized';
  } else if (error.name === 'ZodError') {
    statusCode = 400;
    message = 'Request validation failed';
  } else if (error.status === 413) {
    statusCode = 413;
    message = 'Request body must not exceed 10kb';
  } else if (error instanceof SyntaxError && 'body' in error) {
    statusCode = 400;
    message = 'Invalid JSON body';
  } else if (error.message === 'Origin is not allowed by CORS') {
    statusCode = 403;
    message = 'Origin is not allowed';
  }

  if (process.env.NODE_ENV === 'production' && statusCode >= 500) {
    message = 'Internal server error';
  }

  return res.status(statusCode).json({
    success: false,
    message,
  });
}
