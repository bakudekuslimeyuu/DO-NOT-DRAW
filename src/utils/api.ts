import type {
  MonsterProfile,
  ObjectInterpretation,
  SketchbookInterpretation,
  CompanionGeneration,
  PuzzleEvaluation,
  EchoResponse,
  HorrorEventProposal,
  EndGameNarrative,
} from '../../shared/types';

export interface ServerHealth {
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
  offlineSampleMode: boolean;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`) as Error & {
      code?: string;
    };
    err.code = data.error;
    throw err;
  }
  return data as T;
}

export async function fetchServerHealth(): Promise<ServerHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check failed');
    return (await res.json()) as ServerHealth;
  } catch {
    return {
      ok: false,
      geminiConfigured: false,
      model: 'offline',
      offlineSampleMode: true,
    };
  }
}

export function apiAnalyzeMonster(imageDataUrl: string, allowOfflineFallback = false, useDefault = false) {
  return postJson<MonsterProfile>('/api/monster/analyze', {
    imageDataUrl,
    allowOfflineFallback,
    useDefault,
  });
}

export function apiScanObject(
  imageDataUrl: string,
  intention: string,
  gameContext: Record<string, unknown>,
  allowOfflineFallback = false
) {
  return postJson<ObjectInterpretation>('/api/object/scan', {
    imageDataUrl,
    intention,
    gameContext,
    allowOfflineFallback,
  });
}

export function apiMaterializeSketch(
  imageDataUrl: string,
  intention: string,
  remainingInk: number,
  gameContext: Record<string, unknown>,
  allowOfflineFallback = false
) {
  return postJson<SketchbookInterpretation>('/api/sketchbook/materialize', {
    imageDataUrl,
    intention,
    remainingInk,
    gameContext,
    allowOfflineFallback,
  });
}

export function apiGenerateCompanion(
  imageDataUrl: string,
  intention: string,
  allowOfflineFallback = false
) {
  return postJson<CompanionGeneration>('/api/companion/generate', {
    imageDataUrl,
    intention,
    allowOfflineFallback,
  });
}

export function apiEvaluatePuzzle(
  puzzleId: string,
  proposal: string,
  imageDataUrl: string | undefined,
  gameContext: Record<string, unknown>,
  allowOfflineFallback = false
) {
  return postJson<PuzzleEvaluation>('/api/puzzle/evaluate', {
    puzzleId,
    proposal,
    imageDataUrl,
    gameContext,
    allowOfflineFallback,
  });
}

export function apiEchoChat(
  playerMessage: string,
  gameContext: Record<string, unknown>,
  allowOfflineFallback = false
) {
  return postJson<EchoResponse>('/api/echo/chat', {
    playerMessage,
    gameContext,
    allowOfflineFallback,
  });
}

export function apiHorrorDirector(
  gameContext: Record<string, unknown>,
  allowOfflineFallback = false
) {
  return postJson<HorrorEventProposal>('/api/director/event', {
    gameContext,
    allowOfflineFallback,
  });
}

export function apiEndGameReport(
  gameContext: Record<string, unknown>,
  allowOfflineFallback = false
) {
  return postJson<EndGameNarrative>('/api/ending/report', {
    gameContext,
    allowOfflineFallback,
  });
}
