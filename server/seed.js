import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from './models/User.js';

dotenv.config();

const agentEmails = [
  'agent1@example.com',
  'agent2@example.com',
  'agent3@example.com',
];

async function seed() {
  const missingVariables = [
    'MONGO_URI',
    'SEED_ADMIN_EMAIL',
    'SEED_ADMIN_PASSWORD',
    'SEED_AGENT_PASSWORD',
  ].filter((name) => !process.env[name]);

  if (missingVariables.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVariables.join(', ')}`);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const adminEmail = process.env.SEED_ADMIN_EMAIL.trim().toLowerCase();
  const admin = await User.findOne({ email: adminEmail });

  if (!admin) {
    await User.create({
      name: 'Admin',
      email: adminEmail,
      password: process.env.SEED_ADMIN_PASSWORD,
      role: 'admin',
    });
  }

  for (const [index, email] of agentEmails.entries()) {
    const existingAgent = await User.findOne({ email });

    if (!existingAgent) {
      await User.create({
        name: `Agent ${index + 1}`,
        email,
        password: process.env.SEED_AGENT_PASSWORD,
        role: 'agent',
      });
    }
  }

  console.log('Seed complete: admin and agent accounts are present');
}

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
