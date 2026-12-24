import mongoose from 'mongoose';
import User from '../models/User.js';

let mongoUri = '';

function logError(error) {
  const message = error?.message ?? 'Unknown error';
  console.error(mongoUri ? message.split(mongoUri).join('[redacted]') : message);
}

async function createAdmin() {
  try {
    const requiredVariables = ['MONGO_URI', 'ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
    const missingVariables = requiredVariables.filter((name) => !process.env[name]);

    if (missingVariables.length) {
      console.error(`Missing environment variables: ${missingVariables.join(', ')}`);
      process.exitCode = 1;
      return;
    }

    if (process.env.ADMIN_PASSWORD.length < 8) {
      console.error('ADMIN_PASSWORD must be at least 8 characters.');
      process.exitCode = 1;
      return;
    }

    mongoUri = process.env.MONGO_URI;
    await mongoose.connect(mongoUri);

    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log('An account with that email already exists. Nothing changed.');
      return;
    }

    await User.create({
      name: process.env.ADMIN_NAME,
      email,
      password: process.env.ADMIN_PASSWORD,
      role: 'admin',
      isActive: true,
    });
    console.log('Admin account created.');
  } catch (error) {
    logError(error);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch (error) {
      logError(error);
      process.exitCode = 1;
    }
  }
}

await createAdmin();
