import type { AiChatMessage, AiChatRequestBody, AiConfigResponse } from '../../src/shared/aiTypes';
import { fetchCpaModels, requestCpaChatStream, type CpaUpstreamConfig } from './cpaClient';
import { buildTutorSystemPrompt } from './prompts';

export type EnvMap = Record<string, string | undefined>;

const DEFAULT_TIMEOUT_MS = 45000;
const DEFAULT_MAX_TURNS = 8;
const MAX_MESSAGE_CHARS = 2000;
const MAX_TOTAL_CHARS = 12000;

let cachedModels: { key: string; expiresAt: number; models: string[] } | null = null;

function readEnv(key: string, env?: EnvMap): string {
  const fromOverride = env?.[key];
  if (typeof fromOverride === 'string') return fromOverride.trim();
  const fromProcess =
    typeof globalThis !== 'undefined' &&
    typeof (globalThis as { process?: { env?: EnvMap } }).process?.env?.[key] === 'string'
      ? (globalThis as { process?: { env?: EnvMap } }).process!.env![key]!
      : '';
  return fromProcess.trim();
}

function parsePositiveInt(raw: string, fallback: number): number {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export interface ResolvedAiRuntimeConfig {
  enabled: boolean;
  upstream: CpaUpstreamConfig;
  allowedModels: string[];
  accessCode: string;
  maxTurns: number;
}

export function resolveAiRuntimeConfig(env?: EnvMap): ResolvedAiRuntimeConfig {
  const baseUrl = readEnv('AI_PROVIDER_BASE_URL', env);
  const apiKey = readEnv('AI_PROVIDER_API_KEY', env);
  const defaultModel = readEnv('AI_DEFAULT_MODEL', env) || 'gpt-5.3-codex';
  const rawAllowed = readEnv('AI_ALLOWED_MODELS', env);
  const allowedModels = rawAllowed
    ? rawAllowed
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
    : [];
  const accessCode = readEnv('AI_SITE_ACCESS_CODE', env);
  const maxTurns = parsePositiveInt(readEnv('AI_MAX_HISTORY_TURNS', env), DEFAULT_MAX_TURNS);
  const timeoutMs = parsePositiveInt(readEnv('AI_UPSTREAM_TIMEOUT_MS', env), DEFAULT_TIMEOUT_MS);

  return {
    enabled: Boolean(baseUrl && apiKey),
    upstream: {
      baseUrl,
      apiKey,
      defaultModel,
      timeoutMs,
    },
    allowedModels,
    accessCode,
    maxTurns,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function handleAiConfig(_request: Request, env?: EnvMap): Promise<Response> {
  const cfg = resolveAiRuntimeConfig(env);
  if (!cfg.enabled) {
    const disabledPayload: AiConfigResponse = {
      enabled: false,
      requiresAccessCode: Boolean(cfg.accessCode),
      defaultModel: '',
      models: [],
    };
    return jsonResponse(disabledPayload, 200);
  }

  let models = cfg.allowedModels.length > 0 ? [...cfg.allowedModels] : [];
  if (models.length === 0) {
    const cacheKey = `${cfg.upstream.baseUrl}::${cfg.upstream.defaultModel}`;
    const now = Date.now();
    if (cachedModels && cachedModels.key === cacheKey && cachedModels.expiresAt > now) {
      models = cachedModels.models;
    } else {
      const probed = await fetchCpaModels(cfg.upstream, 3500);
      models = probed.length > 0 ? probed.slice(0, 12) : [cfg.upstream.defaultModel];
      cachedModels = { key: cacheKey, expiresAt: now + 60_000, models };
    }
  }

  if (!models.includes(cfg.upstream.defaultModel)) {
    models.unshift(cfg.upstream.defaultModel);
  }

  const payload: AiConfigResponse = {
    enabled: true,
    requiresAccessCode: Boolean(cfg.accessCode),
    defaultModel: cfg.upstream.defaultModel,
    models,
  };
  return jsonResponse(payload, 200);
}

function sanitizeMessages(raw: unknown, maxTurns: number): AiChatMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const cleaned: AiChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    // Strictly allow only user / assistant roles; never accept client-injected system role
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof content !== 'string') return null;
    const trimmed = content.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      cleaned.push({ role, content: trimmed.slice(0, MAX_MESSAGE_CHARS) });
    } else {
      cleaned.push({ role, content: trimmed });
    }
  }
  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
    return null;
  }

  const sliced = cleaned.slice(-(maxTurns * 2));
  let totalChars = 0;
  const withinBudget: AiChatMessage[] = [];
  for (let i = sliced.length - 1; i >= 0; i--) {
    const msg = sliced[i];
    if (totalChars + msg.content.length > MAX_TOTAL_CHARS && withinBudget.length > 0) {
      break;
    }
    totalChars += msg.content.length;
    withinBudget.unshift(msg);
  }
  return withinBudget;
}

export async function handleAiChat(request: Request, env?: EnvMap): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED', message: 'Use POST.' }, 405);
  }

  const cfg = resolveAiRuntimeConfig(env);
  if (!cfg.enabled) {
    return jsonResponse(
      {
        error: 'AI_NOT_CONFIGURED',
        message: 'AI service is not configured on the server.',
      },
      503
    );
  }

  if (cfg.accessCode) {
    const provided = (request.headers.get('x-access-code') || '').trim();
    if (!provided) {
      return jsonResponse(
        { error: 'ACCESS_CODE_REQUIRED', message: 'Access code is required.' },
        401
      );
    }
    if (provided !== cfg.accessCode) {
      return jsonResponse(
        { error: 'INVALID_ACCESS_CODE', message: 'Invalid access code.' },
        401
      );
    }
  }

  let body: AiChatRequestBody;
  try {
    body = (await request.json()) as AiChatRequestBody;
  } catch {
    return jsonResponse({ error: 'INVALID_JSON', message: 'Request body must be valid JSON.' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'INVALID_BODY', message: 'Invalid request payload.' }, 400);
  }

  const sanitizedMessages = sanitizeMessages(body.messages, cfg.maxTurns);
  if (!sanitizedMessages) {
    return jsonResponse(
      { error: 'INVALID_MESSAGES', message: 'Messages must end with a non-empty user message.' },
      400
    );
  }

  const requestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  let resolvedModel = cfg.upstream.defaultModel;
  if (requestedModel) {
    if (cfg.allowedModels.length > 0) {
      if (cfg.allowedModels.includes(requestedModel)) {
        resolvedModel = requestedModel;
      }
    } else if (requestedModel === cfg.upstream.defaultModel) {
      resolvedModel = requestedModel;
    }
  }

  const safeBody: AiChatRequestBody = {
    page: body.page || 'learn',
    lessonSlug: typeof body.lessonSlug === 'string' ? body.lessonSlug : 'groups',
    stepIndex: typeof body.stepIndex === 'number' ? body.stepIndex : 0,
    verbId: typeof body.verbId === 'string' ? body.verbId : undefined,
    lang: body.lang === 'ja' ? 'ja' : 'zh',
    extraContext: body.extraContext,
    messages: sanitizedMessages,
  };

  const systemPrompt = buildTutorSystemPrompt(safeBody);

  return requestCpaChatStream(
    cfg.upstream,
    {
      model: resolvedModel,
      messages: [{ role: 'system', content: systemPrompt }, ...sanitizedMessages],
    },
    request.signal
  );
}
