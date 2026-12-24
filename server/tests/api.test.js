import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Location from '../models/Location.js';
import StatusLog from '../models/StatusLog.js';
import generateToken from '../utils/generateToken.js';
import { initSocket } from '../sockets/index.js';

function getTestDatabaseUri(uri) {
  if (!uri) throw new Error('MONGO_URI is required to run tests');
  const parsed = new URL(uri);
  const baseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  if (!baseName || baseName.includes('/')) {
    throw new Error('MONGO_URI must include a database name for isolated tests');
  }
  const testName = `${baseName}_test`;
  if (!testName.endsWith('_test')) {
    throw new Error('Refusing to run tests: derived database name must end with _test');
  }
  parsed.pathname = `/${encodeURIComponent(testName)}`;
  return parsed.toString();
}

const testDatabaseUri = getTestDatabaseUri(process.env.MONGO_URI);
const api = request(app);
const address = { address: 'Test location', lat: 12.9, lng: 77.5 };
let io;

async function createActors() {
  const [customer, otherCustomer, agent, admin] = await Promise.all([
    User.create({ name: 'Customer', email: 'customer@example.test', password: 'StrongPass1', role: 'user' }),
    User.create({ name: 'Other Customer', email: 'other@example.test', password: 'StrongPass1', role: 'user' }),
    User.create({ name: 'Agent', email: 'agent@example.test', password: 'StrongPass1', role: 'agent' }),
    User.create({ name: 'Admin', email: 'admin@example.test', password: 'StrongPass1', role: 'admin' }),
  ]);
  return {
    customer,
    otherCustomer,
    agent,
    admin,
    tokens: {
      customer: generateToken(customer.id),
      otherCustomer: generateToken(otherCustomer.id),
      agent: generateToken(agent.id),
      admin: generateToken(admin.id),
    },
  };
}

async function createOrder(token) {
  const response = await api.post('/api/orders')
    .set('Authorization', `Bearer ${token}`)
    .send({ pickup: address, drop: { ...address, address: 'Drop location' }, packageDetails: 'Test package' });
  expect(response.status).toBe(201);
  return response.body.order;
}

async function updateStatus(token, orderId, status) {
  return api.patch(`/api/orders/${orderId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status });
}

beforeAll(async () => {
  io = initSocket(createServer(), []);
  await mongoose.connect(testDatabaseUri);
}, 30_000);

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Order.deleteMany({}),
    Location.deleteMany({}),
    StatusLog.deleteMany({}),
    mongoose.connection.db.collection('orderCounters').deleteMany({}),
  ]);
});

afterAll(async () => {
  if (io) await new Promise((resolve) => io.close(resolve));
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
});

describe('authentication and authorization', () => {
  it('registers, rejects duplicates and weak passwords, and gives generic login failures', async () => {
    const body = {
      name: 'New Customer',
      email: 'new@example.test',
      password: 'StrongPass1',
      role: 'admin',
      isActive: false,
    };
    const registered = await api.post('/api/auth/register').send(body);
    expect(registered.status).toBe(201);
    expect(registered.body.user.role).toBe('user');
    expect(registered.body.user.isActive).toBeUndefined();
    expect((await api.post('/api/auth/register').send(body)).status).toBe(400);

    expect((await api.post('/api/auth/register').send({
      ...body, email: 'weak@example.test', password: 'short',
    })).status).toBe(400);

    const wrongPassword = await api.post('/api/auth/login').send({ email: body.email, password: 'WrongPass2' });
    const unknownEmail = await api.post('/api/auth/login').send({ email: 'unknown@example.test', password: 'WrongPass2' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
    expect((await api.post('/api/auth/login').send({ email: body.email, password: body.password })).status).toBe(200);
  });

  it('rejects role-inappropriate order creation and blocks NoSQL operators', async () => {
    const { tokens } = await createActors();
    const payload = { pickup: address, drop: address };
    expect((await api.post('/api/orders').set('Authorization', `Bearer ${tokens.agent}`).send(payload)).status).toBe(403);
    expect((await api.post('/api/orders').set('Authorization', `Bearer ${tokens.admin}`).send(payload)).status).toBe(403);
    expect((await api.post('/api/orders').set('Authorization', `Bearer ${tokens.customer}`)
      .send({ pickup: { ...address, lat: 100 }, drop: address })).status).toBe(400);
    expect((await api.post('/api/orders').send({
      email: { $ne: '' }, password: 'StrongPass1',
    })).status).toBe(400);
    expect((await api.get('/api/orders?%24where=true')
      .set('Authorization', `Bearer ${tokens.customer}`)).status).toBe(400);
  });

  it('prevents one customer from reading another customer order', async () => {
    const { tokens } = await createActors();
    const order = await createOrder(tokens.customer);
    const response = await api.get(`/api/orders/${order._id}`)
      .set('Authorization', `Bearer ${tokens.otherCustomer}`);
    expect(response.status).toBe(403);
  });
});

describe('order lifecycle and concurrency', () => {
  it('supports the full lifecycle, blocks forbidden transitions, and accepts one rating', async () => {
    const { tokens } = await createActors();
    const order = await createOrder(tokens.customer);
    expect((await api.patch(`/api/orders/${order._id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ agentId: new mongoose.Types.ObjectId().toString() })).status).toBe(400);

    const agent = await User.findOne({ role: 'agent' });
    expect((await api.patch(`/api/orders/${order._id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ agentId: agent.id })).status).toBe(200);

    expect((await updateStatus(tokens.agent, order._id, 'IN_TRANSIT')).status).toBe(400);
    expect((await updateStatus(tokens.agent, order._id, 'PICKED_UP')).status).toBe(200);
    expect((await updateStatus(tokens.agent, order._id, 'IN_TRANSIT')).status).toBe(200);
    expect((await updateStatus(tokens.agent, order._id, 'DELIVERED')).status).toBe(200);
    expect((await api.patch(`/api/orders/${order._id}/rate`)
      .set('Authorization', `Bearer ${tokens.customer}`)
      .send({ rating: 5 })).status).toBe(200);
    expect((await api.patch(`/api/orders/${order._id}/rate`)
      .set('Authorization', `Bearer ${tokens.customer}`)
      .send({ rating: 4 })).status).toBe(400);
  });

  it('reports database availability without connection details', async () => {
    const response = await api.get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.database).toBe('connected');
    expect(response.body).not.toHaveProperty('uri');
  });

  it('allows exactly one concurrent assignment and enforces cancellation rules', async () => {
    const { tokens, agent } = await createActors();
    const order = await createOrder(tokens.customer);
    const assign = () => api.patch(`/api/orders/${order._id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ agentId: agent.id });
    const results = await Promise.all([assign(), assign()]);
    expect(results.filter((result) => result.status === 200)).toHaveLength(1);

    const secondOrder = await createOrder(tokens.customer);
    expect((await api.patch(`/api/orders/${secondOrder._id}/cancel`)
      .set('Authorization', `Bearer ${tokens.customer}`)
      .send({ reason: 'Changed plans' })).status).toBe(200);
    expect((await api.patch(`/api/orders/${secondOrder._id}/cancel`)
      .set('Authorization', `Bearer ${tokens.customer}`)
      .send({})).status).toBe(400);

    const pickedUpOrder = await createOrder(tokens.customer);
    const assignPickedUpOrder = await api.patch(`/api/orders/${pickedUpOrder._id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ agentId: agent.id });
    expect(assignPickedUpOrder.status).toBe(200);
    expect((await updateStatus(tokens.agent, pickedUpOrder._id, 'PICKED_UP')).status).toBe(200);
    expect((await api.patch(`/api/orders/${pickedUpOrder._id}/cancel`)
      .set('Authorization', `Bearer ${tokens.customer}`)
      .send({})).status).toBe(400);
  });

  it('returns correct summary totals for a known dataset', async () => {
    const { tokens, customer, agent } = await createActors();
    const now = new Date();
    await Order.create([
      {
        customer: customer._id, agent: agent._id, pickup: address, drop: address,
        status: 'DELIVERED', placedAt: now, deliveredAt: now, estimatedDelivery: new Date(now.getTime() + 60_000), rating: 5,
      },
      {
        customer: customer._id, pickup: address, drop: address, status: 'CANCELLED', placedAt: now,
      },
    ]);
    const date = now.toISOString().slice(0, 10);
    const response = await api.get(`/api/reports/summary?from=${date}&to=${date}`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(response.status).toBe(200);
    expect(response.body.totalOrders).toBe(2);
    expect(response.body.deliveredCount).toBe(1);
    expect(response.body.cancelledCount).toBe(1);
    expect(response.body.ordersByStatus.DELIVERED).toBe(1);
    expect(response.body.averageRating).toBe(5);
  });
});
