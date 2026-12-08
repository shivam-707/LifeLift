const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
app.use(express.json());

const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5000',
];
if (process.env.CLIENT_ORIGIN) {
  allowedOrigins.push(process.env.CLIENT_ORIGIN.replace(/\/$/, ''));
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.replace(/\/$/, '');
      const isAllowed = allowedOrigins.includes(normalizedOrigin);
      const isVercelPreview =
        origin.endsWith('.vercel.app') && origin.startsWith('https://');

      if (isAllowed || isVercelPreview) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('[db] MongoDB connected'))
  .catch((err) => {
    console.error('[db] Connection failed:', err.message);
    process.exit(1);
  });

app.use('/api/auth', require('./routes/auth'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/food', require('./routes/foodAdvisor'));
app.use('/api/ingredients', require('./routes/ingredientScanner'));
app.use('/api/schedule', require('./routes/schedule'));
app.use('/api/sleep', require('./routes/sleepLog'));
app.use('/api/streaks', require('./routes/streaks'));
app.use('/api/user', require('./routes/user'));
app.use('/api/workout', require('./routes/workoutPlanner'));
app.use('/api/food-diary', require('./routes/foodDiary'));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'LifeLift API is running' });
});

app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.message && err.message.includes('CORS')) {
    return res.status(403).json({ success: false, message: err.message });
  }
  console.error('[server] Unhandled error:', err.stack);
  return res.status(500).json({ success: false, message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[server] LifeLift API listening on http://localhost:${PORT}`);
});
