function containsUnsafeKey(value) {
  if (!value || typeof value !== 'object') return false;

  for (const [key, nestedValue] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.') || containsUnsafeKey(nestedValue)) {
      return true;
    }
  }

  return false;
}

export function rejectNoSqlOperators(req, res, next) {
  if (containsUnsafeKey(req.body) || containsUnsafeKey(req.query) || containsUnsafeKey(req.params)) {
    return res.status(400).json({ success: false, message: 'Request contains an invalid field name' });
  }
  return next();
}

export function validateObjectIdParam(req, res, next, value) {
  const unsafeParamName = Object.keys(req.params)
    .some((key) => key.startsWith('$') || key.includes('.'));
  if (unsafeParamName || !/^[a-f\d]{24}$/i.test(value)) {
    return res.status(400).json({ success: false, message: 'Invalid ID' });
  }
  return next();
}
