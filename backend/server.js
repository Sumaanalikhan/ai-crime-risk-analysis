const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
require('dotenv').config();

const app = express();

// Security Middleware (allow Google OAuth popup postMessage)
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  })
);
app.use(
  cors({
    origin: (process.env.FRONTEND_URL || 'http://localhost:3000,http://localhost:5173')
      .split(',')
      .map((o) => o.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '10kb' }));

// Express 5-safe NoSQL injection sanitization (mutates in-place without reassigning req.query getter)
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.params) mongoSanitize.sanitize(req.params);
  if (req.query) mongoSanitize.sanitize(req.query);
  next();
});

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected successfully!'))
  .catch((err) => console.error('MongoDB connection error:', err));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/predict', require('./routes/predict'));
app.use('/api/heatmap', require('./routes/heatmap'));

// Health Check Route
app.get('/api/health', async (req, res) => {
  const aiUrl = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
  let aiStatus = 'offline';
  try {
    const ping = await fetch(`${aiUrl}/heatmap-data`, { signal: AbortSignal.timeout(2500) });
    if (ping.ok) aiStatus = 'online';
  } catch {
    aiStatus = 'offline';
  }

  res.json({
    status: 'ok',
    mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    aiService: aiStatus,
  });
});

app.get('/', (req, res) => {
  res.send('CrimeGuard API is running...');
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});