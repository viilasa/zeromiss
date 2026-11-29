import { pino } from 'pino';

export interface LogFn {
  (obj: object, msg?: string): void;
  (msg: string): void;
}

/** Minimal logger contract shared by pino (Node) and the console logger (Cloudflare Workers). */
export interface Logger {
  trace: LogFn;
  debug: LogFn;
  info: LogFn;
  warn: LogFn;
  error: LogFn;
  fatal: LogFn;
  child(bindings: Record<string, unknown>): Logger;
}

export function createLogger(level: string, pretty: boolean): Logger {
  return pino({
    level,
    redact: ['req.headers.authorization', '*.wa_access_token', '*.waAccessToken'],
    ...(pretty ? { transport: { target: 'pino-pretty', options: { colorize: true } } } : {}),
  });
}
