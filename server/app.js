import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { rejectNoSqlOperators } from './middleware/inputSafety.js';
import { requestLogger } from './middleware/requestLogger.js';
import { getClientOrigins, getTrustProxy } from './config/env.js';

const app = express();
const allowedOrigins = getClientOrigins();

app.disable('x-powered-by');
app.set('trust proxy', getTrustProxy());
app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
}));
app.use(requestLogger);
app.use(rejectNoSqlOperators);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    message: connected ? 'Server is healthy' : 'Database unavailable',
    database: connected ? 'connected' : 'not connected',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/agents', agentRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
