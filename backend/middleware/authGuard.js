import jwt from 'jsonwebtoken';

export default function authGuard(req, res, next) {
  const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  if (!match) return res.status(401).json({ success: false, message: 'Authentication required' });
  try {
    const { id, role } = jwt.verify(match[1], process.env.JWT_SECRET);
    req.user = { id, role };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}
