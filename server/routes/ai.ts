import { Router, type Request, type Response } from 'express';
import {
  analyzeMonsterDrawing,
  interpretPhysicalObject,
  interpretSketchbookDrawing,
  generateCompanionFromDrawing,
  evaluatePuzzleSolution,
  generateEchoReply,
  proposeHorrorEvent,
  generateEndGameReport,
  isGeminiConfigured,
  getActiveModelName,
} from '../gemini.js';

export const aiRouter = Router();

aiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    model: getActiveModelName(),
    offlineSampleMode: !isGeminiConfigured(),
  });
});

function handleError(res: Response, err: unknown, label: string) {
  const message = err instanceof Error ? err.message : 'Unknown server error';
  if (message === 'GEMINI_NOT_CONFIGURED') {
    res.status(503).json({
      error: 'GEMINI_NOT_CONFIGURED',
      message:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY to .env or enable Offline Sample Mode.',
    });
    return;
  }
  if (message === 'GEMINI_TIMEOUT') {
    res.status(504).json({
      error: 'GEMINI_TIMEOUT',
      message: 'ECHO signal timed out. Please retry the scan.',
    });
    return;
  }
  console.error(`[${label}]`, err);
  res.status(500).json({
    error: 'AI_PROCESSING_FAILED',
    message: 'Signal interference corrupted the analysis. Please retry.',
  });
}

aiRouter.post('/monster/analyze', async (req: Request, res: Response) => {
  try {
    const { imageDataUrl, allowOfflineFallback, useDefault } = req.body ?? {};
    if (typeof imageDataUrl !== 'string' || imageDataUrl.length < 100) {
      res.status(400).json({ error: 'INVALID_IMAGE', message: 'A valid drawing image is required.' });
      return;
    }
    const profile = await analyzeMonsterDrawing(imageDataUrl, Boolean(allowOfflineFallback), useDefault === true);
    res.json(profile);
  } catch (err) {
    handleError(res, err, 'monster/analyze');
  }
});

aiRouter.post('/object/scan', async (req: Request, res: Response) => {
  try {
    const { imageDataUrl, intention = '', gameContext = {}, allowOfflineFallback } = req.body ?? {};
    if (typeof imageDataUrl !== 'string' || imageDataUrl.length < 100) {
      res.status(400).json({ error: 'INVALID_IMAGE', message: 'A valid object image is required.' });
      return;
    }
    const result = await interpretPhysicalObject(
      imageDataUrl,
      String(intention).slice(0, 240),
      gameContext,
      Boolean(allowOfflineFallback)
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, 'object/scan');
  }
});

aiRouter.post('/sketchbook/materialize', async (req: Request, res: Response) => {
  try {
    const {
      imageDataUrl,
      intention = '',
      remainingInk = 100,
      gameContext = {},
      allowOfflineFallback,
    } = req.body ?? {};
    if (typeof imageDataUrl !== 'string' || imageDataUrl.length < 100) {
      res.status(400).json({ error: 'INVALID_IMAGE', message: 'A valid drawing image is required.' });
      return;
    }
    const result = await interpretSketchbookDrawing(
      imageDataUrl,
      String(intention).slice(0, 240),
      Number(remainingInk) || 0,
      gameContext,
      Boolean(allowOfflineFallback)
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, 'sketchbook/materialize');
  }
});

aiRouter.post('/companion/generate', async (req: Request, res: Response) => {
  try {
    const { imageDataUrl, intention = '', allowOfflineFallback } = req.body ?? {};
    if (typeof imageDataUrl !== 'string' || imageDataUrl.length < 100) {
      res.status(400).json({ error: 'INVALID_IMAGE', message: 'A valid companion drawing is required.' });
      return;
    }
    const result = await generateCompanionFromDrawing(
      imageDataUrl,
      String(intention).slice(0, 240),
      Boolean(allowOfflineFallback)
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, 'companion/generate');
  }
});

aiRouter.post('/puzzle/evaluate', async (req: Request, res: Response) => {
  try {
    const { puzzleId, proposal, imageDataUrl, gameContext = {}, allowOfflineFallback } = req.body ?? {};
    if (!puzzleId || !proposal) {
      res.status(400).json({ error: 'INVALID_REQUEST', message: 'puzzleId and proposal are required.' });
      return;
    }
    const result = await evaluatePuzzleSolution(
      String(puzzleId),
      String(proposal).slice(0, 300),
      typeof imageDataUrl === 'string' ? imageDataUrl : undefined,
      gameContext,
      Boolean(allowOfflineFallback)
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, 'puzzle/evaluate');
  }
});

aiRouter.post('/echo/chat', async (req: Request, res: Response) => {
  try {
    const { playerMessage, gameContext = {}, allowOfflineFallback } = req.body ?? {};
    if (!playerMessage || typeof playerMessage !== 'string') {
      res.status(400).json({ error: 'INVALID_MESSAGE', message: 'playerMessage is required.' });
      return;
    }
    const result = await generateEchoReply(
      playerMessage.slice(0, 300),
      gameContext,
      Boolean(allowOfflineFallback)
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, 'echo/chat');
  }
});

aiRouter.post('/director/event', async (req: Request, res: Response) => {
  try {
    const { gameContext = {}, allowOfflineFallback } = req.body ?? {};
    const result = await proposeHorrorEvent(gameContext, Boolean(allowOfflineFallback));
    res.json(result);
  } catch (err) {
    handleError(res, err, 'director/event');
  }
});

aiRouter.post('/ending/report', async (req: Request, res: Response) => {
  try {
    const { gameContext = {}, allowOfflineFallback } = req.body ?? {};
    const result = await generateEndGameReport(gameContext, Boolean(allowOfflineFallback));
    res.json(result);
  } catch (err) {
    handleError(res, err, 'ending/report');
  }
});
