/**
 * Structured logger. Format: [ModuleName][FunctionName] message { context }
 * Sensitive keys are redacted automatically. Debug-level START/END logs are
 * emitted only outside production (or when LOG_LEVEL=debug).
 */

const SENSITIVE_KEYS = /pass(word)?|token|secret|nationalid|national_id|hash|cookie|authorization/i;

const debugEnabled =
  process.env.LOG_LEVEL === "debug" || (process.env.NODE_ENV !== "production" && process.env.LOG_LEVEL !== "silent");

function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined || depth > 4) return value;
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.length > 20 ? { count: value.length, sample: value.slice(0, 3).map((v) => redact(v, depth + 1)) } : value.map((v) => redact(v, depth + 1));
  }
  if (typeof value === "object") {
    if (typeof File !== "undefined" && value instanceof File) return { file: value.name, size: value.size, type: value.type };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.test(k) ? "[REDACTED]" : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

export interface Logger {
  start(fn: string, context?: unknown): void;
  end(fn: string, context?: unknown): void;
  info(fn: string, message: string, context?: unknown): void;
  warn(fn: string, message: string, context?: unknown): void;
  error(fn: string, message: string, context?: unknown): void;
}

export function createLogger(moduleName: string): Logger {
  const tag = (fn: string) => `[${moduleName}][${fn}]`;
  return {
    start(fn, context) {
      if (debugEnabled) console.log(`${tag(fn)} START`, context === undefined ? "" : redact(context));
    },
    end(fn, context) {
      if (debugEnabled) console.log(`${tag(fn)} END`, context === undefined ? "" : redact(context));
    },
    info(fn, message, context) {
      console.log(`${tag(fn)} ${message}`, context === undefined ? "" : redact(context));
    },
    warn(fn, message, context) {
      console.warn(`${tag(fn)} ${message}`, context === undefined ? "" : redact(context));
    },
    error(fn, message, context) {
      console.error(`${tag(fn)} ERROR ${message}`, context === undefined ? "" : redact(context));
    },
  };
}
