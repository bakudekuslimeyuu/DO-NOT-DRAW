import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { aiRouter } from './routes/ai.js';
import { isGeminiConfigured, getActiveModelName } from './gemini.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '12mb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many transmissions to LAB-09. Wait a few seconds before retrying.',
  },
});

app.use('/api', apiLimiter, aiRouter);

// Serve built frontend in production
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../../dist');

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[LAB-09 SERVER] Listening on http://0.0.0.0:${PORT}`);
  console.log(
    `[LAB-09 SERVER] Gemini status: ${
      isGeminiConfigured()
        ? `LIVE (${getActiveModelName()})`
        : 'OFFLINE SAMPLE MODE (set GEMINI_API_KEY in .env for live AI)'
    }`
  );
});
