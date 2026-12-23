import { io } from 'socket.io-client';

const serverUrl = process.env.SERVER_URL || 'http://localhost:5000';
const orderId = process.env.ORDER_ID;
const clients = [
  ['user', process.env.USER_TOKEN],
  ['admin', process.env.ADMIN_TOKEN],
  ['agent', process.env.AGENT_TOKEN],
];
const missing = [
  ...clients.filter(([, token]) => !token).map(([role]) => `${role.toUpperCase()}_TOKEN`),
  ...(!orderId ? ['ORDER_ID'] : []),
];

if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exitCode = 1;
} else {
  const sockets = [];

  function watchEvents(role, socket) {
    for (const event of ['order:status', 'notification', 'location:update', 'order:new']) {
      socket.on(event, (payload = {}) => {
        const summary = payload.status || payload.type || (payload.orderCode ? 'new order' : '');
        console.log(`${role} received ${event}${summary ? ` (${summary})` : ''}`);
      });
    }
  }

  function connect(role, token) {
    const socket = io(serverUrl, {
      auth: { token },
      timeout: 10000,
    });
    sockets.push(socket);
    watchEvents(role, socket);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Socket connection timed out')), 10000);
      socket.once('connect', () => {
        clearTimeout(timeout);
        console.log(`${role} connected`);
        resolve(socket);
      });
      socket.once('connect_error', () => {
        clearTimeout(timeout);
        reject(new Error('Socket connection rejected'));
      });
    });
  }

  function emitWithAck(socket, event, payload) {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(null), 5000);
      socket.emit(event, payload, (response) => {
        clearTimeout(timeout);
        resolve(response);
      });
    });
  }

  const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

  try {
    const [userSocket, adminSocket, agentSocket] = await Promise.all(
      clients.map(([role, token]) => connect(role, token)),
    );

    const userJoin = await emitWithAck(userSocket, 'order:join', { orderId });
    console.log(`user order:join ${userJoin?.success ? 'succeeded' : 'failed'}`);
    await emitWithAck(agentSocket, 'order:join', { orderId });
    void adminSocket;

    const firstLocation = await emitWithAck(agentSocket, 'agent:location', {
      orderId,
      lat: 40.7128,
      lng: -74.006,
    });
    console.log(`agent location update ${firstLocation?.success ? 'accepted' : 'rejected'}`);

    agentSocket.emit('agent:location', { orderId, lat: 40.713, lng: -74.006 });
    await wait(3100);

    const nextLocation = await emitWithAck(agentSocket, 'agent:location', {
      orderId,
      lat: 40.7132,
      lng: -74.0061,
    });
    console.log(`agent throttled interval update ${nextLocation?.success ? 'accepted' : 'rejected'}`);

    const invalidLocation = await emitWithAck(agentSocket, 'agent:location', {
      orderId,
      lat: 91,
      lng: -74.006,
    });
    console.log(`agent invalid coordinate update ${invalidLocation?.success ? 'accepted' : 'rejected'}`);
    await wait(1500);
  } catch {
    console.error('Socket test failed');
    process.exitCode = 1;
  } finally {
    for (const socket of sockets) socket.disconnect();
  }
}
