// Netlify Function: runs the same Express Gemini API used locally (server/routes/ai.ts).
// netlify.toml rewrites /api/* here, so the frontend keeps calling /api/... unchanged.
import express from 'express';
import serverless from 'serverless-http';
import { aiRouter } from '../../server/routes/ai.js';

const app = express();
app.use(express.json({ limit: '6mb' }));
// Netlify may hand us either the original /api/... path or the function path.
app.use('/api', aiRouter);
app.use('/.netlify/functions/api', aiRouter);

export const handler = serverless(app);
