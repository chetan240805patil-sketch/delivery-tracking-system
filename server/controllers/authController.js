import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-user-password', 10);

function authResponse(user) {
  return {
    success: true,
    token: generateToken(user._id),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isAvailable: user.isAvailable,
    },
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;
    const existingUser = await User.exists({ email });

    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }

    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: 'user',
    });

    return res.status(201).json(authResponse(user));
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }

    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    const passwordMatches = await bcrypt.compare(password, user?.password || DUMMY_PASSWORD_HASH);

    if (!user || !passwordMatches || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    return res.json(authResponse(user));
  } catch (error) {
    return next(error);
  }
}

export function getMe(req, res) {
  const { user } = req;

  return res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
      isAvailable: user.isAvailable,
      currentLocation: user.currentLocation,
    },
  });
}
