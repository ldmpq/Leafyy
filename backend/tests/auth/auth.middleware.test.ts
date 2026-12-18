import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { testEnv } from '../fixtures/env.fixture';
import { createDatabaseMock } from '../helpers/database.mock';

// Keep evidence outside the mock call history that Vitest resets before each test.
const guards = vi.hoisted(() => {
  const attempts: string[] = [];
  function block(name: string) {
    return () => {
      attempts.push(name);
      throw new Error(`Unexpected initialization: ${name}`);
    };
  }
  return {
    attempts,
    config: block('dotenv.config'),
    postgres: block('postgres'),
    drizzle: block('drizzle'),
    server: block('server'),
  };
});

vi.mock('dotenv', () => ({ default: { config: guards.config } }));
vi.mock('postgres', () => ({ default: guards.postgres }));
vi.mock('drizzle-orm/postgres-js', () => ({ drizzle: guards.drizzle }));
vi.mock('../../src/server', () => guards.server());

const database = createDatabaseMock();
vi.mock('../../src/config/env', () => ({ env: testEnv }));
vi.mock('../../src/config/database', () => ({ db: database }));

beforeAll(async () => {
  // Fail before importing auth if this runner cannot intercept these imports.
  expect((await import('dotenv')).default.config).toBe(guards.config);
  expect((await import('postgres')).default).toBe(guards.postgres);
  expect((await import('drizzle-orm/postgres-js')).drizzle).toBe(guards.drizzle);
  expect((await import('../../src/config/env.js')).env === testEnv).toBe(true);
  expect(Object.is((await import('../../src/config/database.js')).db, database)).toBe(true);
});

afterEach(() => {
  expect(guards.attempts).toEqual([]);
});


const app = express();
const handler = vi.fn();
const identity = { userId: 'fixture-user', email: 'user@example.test' };
let utility: typeof import('../../src/modules/auth/auth.utility.js');

beforeAll(async () => {
  utility = await import('../../src/modules/auth/auth.utility.js');
  const { authenticateJwt } = await import('../../src/shared/middlewares/auth.middleware.js');
  app.get('/protected', authenticateJwt, (req, res) => {
    handler();
    res.json({ userId: req.user?.userId, email: req.user?.email });
  });
});

test('M09 passes the verified identity to the protected handler once', async () => {
  const { accessToken } = utility.generateTokens(identity);
  const response = await request(app).get('/protected').set('Authorization', `Bearer ${accessToken}`);
  expect(response.status).toBe(200);
  expect(response.body).toEqual(identity);
  expect(handler).toHaveBeenCalledTimes(1);
});

const missing = 'Truy cập bị từ chối: Thiếu Access Token';
const invalid = 'Token không hợp lệ hoặc đã hết hạn';

test.each([
  ['M01 missing header', (): string => '', missing, 'TOKEN_MISSING'],
  ['M02 wrong scheme', (): string => 'Basic ignored', missing, 'TOKEN_MISSING'],
  ['M03 malformed token', (): string => 'Bearer malformed', invalid, 'TOKEN_INVALID'],
  ['M04 invalid signature', () => 'Bearer ' + jwt.sign(identity, 'unrelated-test-key'), invalid, 'TOKEN_INVALID'],
  ['M05 inactive token', () => 'Bearer ' + jwt.sign({ ...identity, nbf: 4102444800 }, testEnv.JWT_ACCESS_SECRET), invalid, 'TOKEN_INVALID'],
  ['M06 expired token', () => 'Bearer ' + jwt.sign({ ...identity, exp: 1 }, testEnv.JWT_ACCESS_SECRET), invalid, undefined],
  ['M08 malformed JSON payload', () => 'Bearer ' + jwt.sign('{', testEnv.JWT_ACCESS_SECRET, {
    header: { alg: 'HS256', typ: 'JWT' },
  }), invalid, 'TOKEN_INVALID'],
] as const)('blocks the handler for %s', async (_, makeHeader, message, code) => {
  const call = request(app).get('/protected');
  const header = makeHeader();
  if (header) call.set('Authorization', header);
  const response = await call;
  expect(handler).not.toHaveBeenCalled();
  expect(response.status).toBe(401);
  expect(response.body).toStrictEqual(code === undefined
    ? { success: false, message }
    : { success: false, message, code });
});

test('M07 sanitizes an unexpected verifier failure and blocks the handler', async () => {
  const { accessToken } = utility.generateTokens(identity);
  const marker = 'synthetic-private-verifier-detail';
  const verify = vi.spyOn(jwt, 'verify').mockImplementationOnce(() => { throw new Error(marker); });
  try {
    const response = await request(app).get('/protected').set('Authorization', `Bearer ${accessToken}`);
    expect(verify.mock.calls.length).toBe(1);
    expect(handler).not.toHaveBeenCalled();
    expect(response.text.includes(marker)).toBe(false);
    expect(response.status).toBe(500);
    expect(response.body).toStrictEqual({
      success: false,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Đã xảy ra lỗi hệ thống.',
    });
  } finally {
    verify.mockRestore();
  }
});
