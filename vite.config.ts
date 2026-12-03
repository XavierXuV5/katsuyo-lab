import { defineConfig, loadEnv, type Plugin } from 'vite';

interface AiHandlerModule {
  handleAiConfig(request: Request, env?: Record<string, string | undefined>): Promise<Response>;
  handleAiChat(request: Request, env?: Record<string, string | undefined>): Promise<Response>;
}

interface NodeLikeReq {
  url?: string;
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  on(event: 'data', listener: (chunk: Uint8Array) => void): void;
  on(event: 'end' | 'error' | 'close', listener: () => void): void;
}

interface NodeLikeRes {
  statusCode: number;
  writableEnded?: boolean;
  setHeader(name: string, value: string): void;
  write(chunk: Uint8Array | string): void;
  end(chunk?: Uint8Array | string): void;
}

function readNodeBody(req: NodeLikeReq): Promise<Uint8Array | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    req.on('data', (chunk) => {
      chunks.push(chunk);
      total += chunk.byteLength;
    });
    req.on('end', () => {
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      resolve(merged);
    });
    req.on('error', () => reject(new Error('Request stream failed')));
  });
}

function localAiMiddlewarePlugin(env: Record<string, string>): Plugin {
  return {
    name: 'katsuyo-local-ai-bff',
    configureServer(server) {
      server.middlewares.use(async (rawReq, rawRes, next) => {
        const req = rawReq as unknown as NodeLikeReq;
        const res = rawRes as unknown as NodeLikeRes;
        const pathname = (req.url || '').split('?')[0];
        if (pathname !== '/api/ai/config' && pathname !== '/api/ai/chat') {
          next();
          return;
        }

        const abortController = new AbortController();
        req.on('close', () => abortController.abort());

        try {
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
          }
          const bodyBytes = await readNodeBody(req);
          const webReq = new Request(`http://localhost${req.url}`, {
            method: req.method || 'GET',
            headers,
            body: bodyBytes ? (bodyBytes as unknown as BodyInit) : undefined,
            signal: abortController.signal,
          });

          const { handleAiConfig, handleAiChat } = (await server.ssrLoadModule(
            '/server/ai/handler.ts'
          )) as AiHandlerModule;
          const webRes =
            pathname === '/api/ai/config'
              ? await handleAiConfig(webReq, env)
              : await handleAiChat(webReq, env);

          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });

          if (!webRes.body) {
            res.end();
            return;
          }

          const reader = webRes.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && !res.writableEnded) {
              res.write(value);
            }
          }
          if (!res.writableEnded) res.end();
        } catch {
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'LOCAL_BFF_ERROR' }));
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [localAiMiddlewarePlugin(env)],
  };
});
