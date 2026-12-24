import jwt from 'jsonwebtoken';

export default function generateToken(id) {
  const secret = process.env.JWT_SECRET;

  if (!secret) throw new Error('JWT_SECRET is not configured');
  return jwt.sign({ id: String(id) }, secret, { algorithm: 'HS256', expiresIn: '7d' });
}
