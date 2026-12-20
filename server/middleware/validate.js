export function validate(schema, property = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[property]);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => {
          const field = issue.path.length ? issue.path.join('.') : property;
          return `${field}: ${issue.message}`;
        })
        .join('; ');

      return res.status(400).json({ success: false, message });
    }

    req[property] = result.data;
    return next();
  };
}
