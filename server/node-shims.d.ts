declare module 'node:http' {
  export interface IncomingMessage {
    url?: string;
    method?: string;
    headers: Record<string, string | string[] | undefined>;
    on(event: 'data', listener: (chunk: Uint8Array) => void): this;
    on(event: 'end' | 'error' | 'close', listener: () => void): this;
  }

  export interface ServerResponse {
    statusCode: number;
    writableEnded: boolean;
    setHeader(name: string, value: string): void;
    write(chunk: Uint8Array | string): boolean;
    end(chunk?: Uint8Array | string): void;
  }

  export interface Server {
    listen(port: number, host: string, cb?: () => void): this;
  }

  export function createServer(
    listener: (req: IncomingMessage, res: ServerResponse) => void
  ): Server;
}

declare module 'node:fs/promises' {
  export function readFile(path: string): Promise<Uint8Array>;
  export function readFile(path: string, encoding: 'utf8'): Promise<string>;
  export function stat(path: string): Promise<{ isFile(): boolean }>;
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
  export function extname(p: string): string;
  export const sep: string;
}

declare const process: {
  cwd(): string;
  env: Record<string, string | undefined>;
};
