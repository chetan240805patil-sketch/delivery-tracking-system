import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export default async function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || !token) {
    return next(new Error('Authentication error'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!payload || typeof payload !== 'object' || !payload.id) {
      return next(new Error('Authentication error'));
    }

    const user = await User.findById(payload.id);
    if (!user || !user.isActive) {
      return next(new Error('Authentication error'));
    }

    socket.data.user = user;
    return next();
  } catch {
    return next(new Error('Authentication error'));
  }
}
