// Usage: set ORDER_ID and AGENT_TOKEN in your shell, then run npm run simulate:agent.
// Optional settings: STEPS (default 40) and INTERVAL_MS (default 3000, minimum 3000).
import { io } from 'socket.io-client';

const orderId = process.env.ORDER_ID?.trim();
const agentToken = process.env.AGENT_TOKEN?.trim();
const apiUrl = (process.env.API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const steps = process.env.STEPS === undefined ? 40 : Number(process.env.STEPS);
const configuredInterval = process.env.INTERVAL_MS === undefined
  ? 3000
  : Number(process.env.INTERVAL_MS);
const intervalMs = Math.max(3000, configuredInterval);
const missing = [
  ...(!orderId ? ['ORDER_ID'] : []),
  ...(!agentToken ? ['AGENT_TOKEN'] : []),
];

if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exitCode = 1;
} else if (!Number.isInteger(steps) || steps < 1) {
  console.error('STEPS must be a positive whole number.');
  process.exitCode = 1;
} else if (!Number.isFinite(configuredInterval) || configuredInterval < 1) {
  console.error('INTERVAL_MS must be a positive number.');
  process.exitCode = 1;
} else {
  const controller = new AbortController();
  let socket;
  let timer;
  let stopped = false;

  function stop(message, exitCode) {
    if (stopped) return;
    stopped = true;
    if (timer) clearTimeout(timer);
    controller.abort();
    socket?.disconnect();
    if (message) console.error(message);
    if (exitCode !== undefined) process.exitCode = exitCode;
  }

  process.once('SIGINT', () => stop(null, 130));
  process.once('SIGTERM', () => stop(null, 143));

  async function start() {
    let response;
    try {
      response = await fetch(`${apiUrl}/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Bearer ${agentToken}` },
        signal: controller.signal,
      });
    } catch {
      if (!stopped) stop('Unable to reach the order API.', 1);
      return;
    }

    if (!response.ok) {
      stop(`Unable to fetch the order (HTTP ${response.status}).`, 1);
      return;
    }

    let order;
    try {
      const payload = await response.json();
      order = payload.order || payload;
    } catch {
      stop('The order API returned an invalid response.', 1);
      return;
    }

    const pickup = order.pickup;
    const drop = order.drop;
    if (
      !Number.isFinite(pickup?.lat)
      || !Number.isFinite(pickup?.lng)
      || !Number.isFinite(drop?.lat)
      || !Number.isFinite(drop?.lng)
    ) {
      stop('The order is missing valid pickup or drop coordinates.', 1);
      return;
    }

    let socketUrl;
    try {
      socketUrl = new URL(apiUrl).origin;
    } catch {
      stop('API_URL must be a valid URL.', 1);
      return;
    }

    socket = io(socketUrl, {
      auth: { token: agentToken },
      timeout: 10000,
    });

    let step = 1;
    function sendStep() {
      if (stopped) return;
      const fraction = steps === 1 ? 1 : (step - 1) / (steps - 1);
      const jitter = () => (Math.random() - 0.5) * 0.0001;
      const lat = Math.max(-90, Math.min(90, pickup.lat + (drop.lat - pickup.lat) * fraction + jitter()));
      const lng = Math.max(-180, Math.min(180, pickup.lng + (drop.lng - pickup.lng) * fraction + jitter()));

      socket.timeout(8000).emit('agent:location', { orderId, lat, lng }, (timeoutError, acknowledgement) => {
        if (stopped) return;
        if (timeoutError) {
          stop('Location update did not receive an acknowledgement.', 1);
          return;
        }
        if (!acknowledgement?.success) {
          stop(`Location update rejected${acknowledgement?.message ? `: ${acknowledgement.message}` : '.'}`, 1);
          return;
        }

        console.log(`sent step ${step}/${steps}`);
        if (step === steps) {
          stop(null, 0);
          return;
        }

        step += 1;
        timer = setTimeout(sendStep, intervalMs);
      });
    }

    socket.once('connect', sendStep);
    socket.once('connect_error', () => stop('Socket connection failed.', 1));
  }

  start();
}
