import dotenv from 'dotenv';

dotenv.config();

const REQUIRED_VARIABLES = ['MONGO_URI', 'JWT_SECRET', 'CLIENT_URL', 'PORT'];

export function validateEnvironment(env = process.env) {
  const missing = REQUIRED_VARIABLES.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing required environment variable names: ${missing.join(', ')}`);
  }

  if (!Number.isInteger(Number(env.PORT)) || Number(env.PORT) < 1 || Number(env.PORT) > 65535) {
    throw new Error('PORT must be a valid TCP port');
  }
  if (env.TRUST_PROXY && env.TRUST_PROXY !== 'true' && env.TRUST_PROXY !== 'false'
    && (!Number.isInteger(Number(env.TRUST_PROXY)) || Number(env.TRUST_PROXY) < 0)) {
    throw new Error('TRUST_PROXY must be true, false, or a non-negative integer');
  }
  if (!getClientOrigins(env).length) {
    throw new Error('CLIENT_URL must contain at least one allowed origin');
  }

  if (env.JWT_SECRET.length < 32) {
    if (env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be at least 32 characters in production');
    }
    console.warn('JWT_SECRET is shorter than 32 characters');
  }
}

export function getClientOrigins(env = process.env) {
  return (env.CLIENT_URL || '').split(',').map((origin) => origin.trim()).filter(Boolean);
}

export function getTrustProxy(env = process.env) {
  if (env.TRUST_PROXY === 'true') return true;
  if (env.TRUST_PROXY === 'false' || !env.TRUST_PROXY) return false;
  const hops = Number(env.TRUST_PROXY);
  if (Number.isInteger(hops) && hops >= 0) return hops;
  return false;
}
