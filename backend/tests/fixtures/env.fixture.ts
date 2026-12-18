import { randomBytes } from 'node:crypto';

export const testEnv = Object.freeze({
  NODE_ENV: 'test',
  PORT: '0',
  DATABASE_URL: 'https://database.invalid',
  JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
  JWT_REFRESH_SECRET: randomBytes(32).toString('hex'),
  JWT_ACCESS_EXPIRES_IN: '5m',
  JWT_REFRESH_EXPIRES_IN: '1h',
} satisfies typeof import('../../src/config/env').env);
