import jwt from 'jsonwebtoken';

export default function generateToken(id) {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is missing from server/.env');
  }

  return jwt.sign({ id: String(id) }, secret, { expiresIn: '7d' });
}
