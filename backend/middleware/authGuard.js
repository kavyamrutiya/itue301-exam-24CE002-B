import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export default async function authGuard(req, res, next) {
  const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  if (!match) return res.status(401).json({ success: false, message: 'Authentication required' });
  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
  try {
    // A still-valid JWT must belong to an existing, active account whose role has not changed,
    // so deactivating an account immediately revokes its existing tokens.
    const user = await User.findById(payload.id).select('role isActive').lean();
    if (!user || user.isActive === false || user.role !== payload.role) {
      return res.status(401).json({ success: false, message: 'Account is deactivated or no longer valid' });
    }
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch (error) {
    next(error);
  }
}
