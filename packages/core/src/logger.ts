import { pino, type Logger } from 'pino';

/**
 * Structured JSON logger. Secret-bearing fields are redacted at any depth we know of; never log
 * request bodies of auth or key endpoints wholesale.
 */
export const logger: Logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { service: process.env.SIGIL_SERVICE ?? 'sigil' },
  redact: {
    paths: [
      'password',
      '*.password',
      'token',
      '*.token',
      'secret',
      '*.secret',
      'key',
      '*.key',
      'headers.authorization',
      'headers.cookie',
      '*.headers.authorization',
      '*.headers.cookie',
    ],
    censor: '[redacted]',
  },
});
