export default function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.name === 'ValidationError') return res.status(400).json({ success: false, message: Object.values(error.errors).map(e => e.message).join('; ') });
  if (error.code === 11000) return res.status(409).json({ success: false, message: 'Duplicate value or appointment slot already taken' });
  if (error.name === 'CastError') return res.status(400).json({ success: false, message: 'Invalid identifier' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'Invalid JSON' });
  console.error(error);
  res.status(500).json({ success: false, message: 'Internal server error' });
}
