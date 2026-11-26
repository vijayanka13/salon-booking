const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const { clientOrigins, isProd } = require('./config/env');
const sanitize = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1); // correct client IPs for rate limiting behind Render/Railway/etc.
app.disable('x-powered-by');

app.use(helmet());

// CORS: explicit allow-list, never "*" (credentials are enabled)
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / server-to-server / curl requests that send no Origin header
      if (!origin || clientOrigins.includes(origin)) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '20kb' }));
app.use(sanitize);
if (!isProd) app.use(morgan('dev'));

app.get('/api/health', (_req, res) => res.json({ success: true, status: 'ok' }));

app.use('/api', apiLimiter);
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/services', require('./routes/serviceRoutes'));
app.use('/api/availability', require('./routes/availabilityRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
