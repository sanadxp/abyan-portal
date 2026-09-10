const REDACT_KEYS = new Set(['password', 'password_hash', 'password_salt', 'authorization', 'cookie', 'set-cookie', 'token', 'sid', 'csrf']);

function redact(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redact);
  const out = {};
  for (const k of Object.keys(value)) {
    out[k] = REDACT_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redact(value[k]);
  }
  return out;
}

function fmt(level, args) {
  const ts = new Date().toISOString();
  const safe = args.map((a) => {
    if (a instanceof Error) {
      return { name: a.name, message: a.message, stack: a.stack };
    }
    if (typeof a === 'object' && a !== null) return redact(a);
    return a;
  });
  return { ts, level, args: safe };
}

function emit(level, args) {
  const line = JSON.stringify(fmt(level, args));
  if (level === 'error') process.stderr.write(line + '\n');
  else process.stdout.write(line + '\n');
}

export const log = {
  info: (...args) => emit('info', args),
  warn: (...args) => emit('warn', args),
  error: (...args) => emit('error', args),
  debug: (...args) => {
    if (process.env.LOG_DEBUG === '1') emit('debug', args);
  },
};
