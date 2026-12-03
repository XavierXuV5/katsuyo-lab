export interface CpaUpstreamConfig {
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  timeoutMs: number;
}

export interface UpstreamMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Normalizes an OpenAI / CLIProxyAPI (CPA) base URL so both
 * `https://host:8317` and `https://host:8317/v1` resolve to `.../v1`.
 */
export function normalizeCpaBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/\/v\d+$/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}/v1`;
}

export async function fetchCpaModels(
  config: CpaUpstreamConfig,
  timeoutMs = 4000
): Promise<string[]> {
  const base = normalizeCpaBaseUrl(config.baseUrl);
  if (!base || !config.apiKey) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    if (!Array.isArray(data?.data)) return [];
    return data.data
      .map((item) => (typeof item?.id === 'string' ? item.id.trim() : ''))
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function requestCpaChatStream(
  config: CpaUpstreamConfig,
  params: {
    model: string;
    messages: UpstreamMessage[];
    temperature?: number;
    maxTokens?: number;
  },
  outerSignal?: AbortSignal
): Promise<Response> {
  const base = normalizeCpaBaseUrl(config.baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  const onOuterAbort = () => controller.abort();
  outerSignal?.addEventListener('abort', onOuterAbort, { once: true });

  try {
    const upstreamRes = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        messages: params.messages,
        stream: true,
        temperature: params.temperature ?? 0.35,
        max_tokens: params.maxTokens ?? 1024,
      }),
      signal: controller.signal,
    });

    if (!upstreamRes.ok) {
      // Never leak upstream URL, headers, or API key in client-facing error payloads
      const status = upstreamRes.status === 401 || upstreamRes.status === 403 ? 502 : upstreamRes.status;
      return new Response(
        JSON.stringify({
          error: 'UPSTREAM_ERROR',
          status: upstreamRes.status,
          message: `AI service returned status ${upstreamRes.status}.`,
        }),
        {
          status: status >= 400 && status < 600 ? status : 502,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      );
    }

    if (!upstreamRes.body) {
      return new Response(
        JSON.stringify({ error: 'EMPTY_STREAM', message: 'Upstream returned an empty response body.' }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      );
    }

    const contentType = upstreamRes.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream')) {
      // If an OpenAI-compatible proxy returns non-streaming JSON despite stream:true, wrap it into one SSE chunk
      const raw = (await upstreamRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = raw?.choices?.[0]?.message?.content ?? '';
      const ssePayload = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`;
      return new Response(ssePayload, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    return new Response(upstreamRes.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    outerSignal?.removeEventListener('abort', onOuterAbort);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return new Response(
      JSON.stringify({
        error: isAbort ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
        message: isAbort ? 'AI request timed out.' : 'Unable to reach AI upstream service.',
      }),
      {
        status: isAbort ? 504 : 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  } finally {
    clearTimeout(timer);
  }
}
