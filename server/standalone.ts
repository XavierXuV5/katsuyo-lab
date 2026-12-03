import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { handleAiChat, handleAiConfig } from './ai/handler';

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function cacheControlFor(pathname: string): string {
  if (pathname === '/sw.js' || pathname === '/index.html' || pathname === '/') {
    return 'no-cache, no-store, must-revalidate';
  }
  if (pathname.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=3600';
}

async function loadEnvFileIfPresent(filename: string): Promise<void> {
  try {
    const raw = await readFile(resolve(process.cwd(), filename), 'utf8');
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore missing env file
  }
}

function readNodeBody(req: IncomingMessage): Promise<Uint8Array | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return Promise.resolve(undefined);
  }
  return new Promise((resolveBody, rejectBody) => {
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
      resolveBody(merged);
    });
    req.on('error', () => rejectBody(new Error('Failed to read request body')));
  });
}

async function sendWebResponse(res: ServerResponse, webRes: Response): Promise<void> {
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
}

function resolveStaticCandidate(distRoot: string, pathname: string): string | null {
  try {
    const decoded = decodeURIComponent(pathname);
    if (decoded.includes('\0')) return null;
    const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    const resolved = resolve(distRoot, rel);
    if (resolved !== distRoot && !resolved.startsWith(distRoot + sep)) {
      return null;
    }
    return resolved;
  } catch {
    return null;
  }
}

async function tryServeFile(
  res: ServerResponse,
  filePath: string,
  cacheHeader: string
): Promise<boolean> {
  try {
    const st = await stat(filePath);
    if (!st.isFile()) return false;
    const content = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', cacheHeader);
    res.end(content);
    return true;
  } catch {
    return false;
  }
}

async function start(): Promise<void> {
  await loadEnvFileIfPresent('.env.local');
  await loadEnvFileIfPresent('.env');

  const distRoot = resolve(process.cwd(), process.env.DIST_DIR || 'dist');
  const port = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
  const host = process.env.HOST || '0.0.0.0';

  const server = createServer((req, res) => {
    void (async () => {
      const reqUrl = req.url || '/';
      const parsed = new URL(reqUrl, `http://127.0.0.1:${port}`);
      const { pathname } = parsed;

      if (pathname === '/healthz') {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('ok');
        return;
      }

      if (pathname === '/api/ai/config' || pathname === '/api/ai/chat') {
        const abortController = new AbortController();
        req.on('close', () => abortController.abort());

        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (typeof v === 'string') headers.set(k, v);
          else if (Array.isArray(v)) headers.set(k, v.join(', '));
        }

        const bodyBytes = await readNodeBody(req);
        const webReq = new Request(parsed.toString(), {
          method: req.method || 'GET',
          headers,
          body: bodyBytes ? (bodyBytes as unknown as BodyInit) : undefined,
          signal: abortController.signal,
        });

        const webRes =
          pathname === '/api/ai/config'
            ? await handleAiConfig(webReq, process.env)
            : await handleAiChat(webReq, process.env);

        await sendWebResponse(res, webRes);
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405;
        res.end('Method Not Allowed');
        return;
      }

      const candidate = resolveStaticCandidate(distRoot, pathname);
      if (candidate && (await tryServeFile(res, candidate, cacheControlFor(pathname)))) {
        return;
      }

      const fallback = resolve(distRoot, 'index.html');
      if (await tryServeFile(res, fallback, 'no-cache, no-store, must-revalidate')) {
        return;
      }

      res.statusCode = 404;
      res.end('Not Found');
    })().catch(() => {
      if (!res.writableEnded) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'INTERNAL_SERVER_ERROR' }));
      }
    });
  });

  server.listen(port, host, () => {
    console.log(`Katsuyo Lab standalone server listening on http://${host}:${port}`);
  });
}

void start();
