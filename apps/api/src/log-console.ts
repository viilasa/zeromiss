import type { LogFn, Logger } from './logger.ts';

const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;
type Level = (typeof LEVELS)[number];

function serialize(v: unknown): unknown {
  if (v instanceof Error) return { name: v.name, message: v.message, stack: v.stack };
  return v;
}

/** JSON-lines logger for Cloudflare Workers (pino isn't used there). */
export function createConsoleLogger(level: string, bindings: Record<string, unknown> = {}): Logger {
  const min = Math.max(0, LEVELS.indexOf(level as Level));
  const make = (lvl: Level): LogFn =>
    ((objOrMsg: object | string, msg?: string) => {
      if (LEVELS.indexOf(lvl) < min) return;
      const fields: Record<string, unknown> = { level: lvl, ...bindings };
      if (typeof objOrMsg === 'string') fields.msg = objOrMsg;
      else {
        for (const [k, v] of Object.entries(objOrMsg)) fields[k] = serialize(v);
        if (msg) fields.msg = msg;
      }
      const line = JSON.stringify(fields);
      if (lvl === 'error' || lvl === 'fatal') console.error(line);
      else if (lvl === 'warn') console.warn(line);
      else console.log(line);
    }) as LogFn;
  return {
    trace: make('trace'),
    debug: make('debug'),
    info: make('info'),
    warn: make('warn'),
    error: make('error'),
    fatal: make('fatal'),
    child: (b) => createConsoleLogger(level, { ...bindings, ...b }),
  };
}
