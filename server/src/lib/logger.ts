import pino, { type Logger, type LoggerOptions } from 'pino';

export type AppLogger = Logger;

export function createLogger(level: string): AppLogger {
  const options: LoggerOptions = {
    level,
    base: { service: 'smartcook-api' },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'password',
        '*.password',
        '*.passwordHash',
        '*.refreshToken',
        '*.refreshTokenHash',
        '*.accessToken',
        '*.token',
        'MONGODB_URI',
        'AUTH_ACCESS_TOKEN_SECRET',
        'AUTH_REFRESH_TOKEN_PEPPER',
      ],
      censor: '[redacted]',
    },
  };

  return pino(options);
}
