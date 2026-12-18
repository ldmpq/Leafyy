import request, { type Response } from 'supertest';
import jwt from 'jsonwebtoken';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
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


const identity = { userId: 'fixture-user', email: 'user@example.test' };
const findUser = database.query.users.findFirst;
let utility: typeof import('../../src/modules/auth/auth.utility.js');
let service: typeof import('../../src/modules/auth/auth.service.js').AuthService;

beforeAll(async () => {
  utility = await import('../../src/modules/auth/auth.utility.js');
  service = (await import('../../src/modules/auth/auth.service.js')).AuthService;
});


// Only the auth router, production parsers and error handler are under test.
vi.mock('../../src/config/swagger', () => ({ swaggerSpec: {} }));
vi.mock('swagger-ui-express', () => ({ default: { serve: () => {}, setup: () => () => {} } }));
vi.mock('../../src/modules/vocabulary/vocabulary.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/topic/topic.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/deck/deck.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/srs/srs.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/translate/translate.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/dashboard/dashboard.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/library/library.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/quiz/quiz.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/favorite/favorite.route', () => ({ default: () => {} }));

let app: typeof import('../../src/app.js').default;
beforeAll(async () => {
  const loaded = (await import('../../src/app.js')).default;
  // NodeNext can wrap a CommonJS default export. Vitest supplies the app directly.
  app = typeof loaded === 'function' ? loaded : loaded.default;
});

beforeEach(() => {
  // Keep raw parser and service exceptions out of the test log.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  expect(database.query.userStreaks.findFirst).not.toHaveBeenCalled();
  expect(database.transaction).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
});

const marker = 'R_PRIVATE';

function post() {
  return request(app).post('/api/auth/refresh-token').type('json');
}

function refresh(refreshToken = utility.generateTokens(identity).refreshToken) {
  return post().send({ refreshToken });
}

function checkError(response: Response, status: number, code: string, message?: string) {
  expect.soft(response.text.includes(marker), 'private marker in response').toBe(false);
  expect.soft(response.status).toBe(status);
  expect.soft(response.body.success).toBe(false);
  expect.soft(response.body.code).toBe(code);
  if (message !== undefined) {
    expect.soft(response.body.message === message, 'exact public message').toBe(true);
    expect.soft(Object.keys(response.body).sort()).toEqual(['code', 'message', 'success']);
  } else {
    expect.soft(response.body.message).toEqual(expect.stringMatching(/\S/));
    expect.soft(Object.keys(response.body).filter(key =>
      !['success', 'code', 'message', 'errors'].includes(key))).toEqual([]);
  }
}

function rejected(response: Response, lookups = 0) {
  expect(findUser).toHaveBeenCalledTimes(lookups);
  checkError(response, 401, 'REFRESH_TOKEN_INVALID', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
}

function internal(response: Response) {
  checkError(response, 500, 'INTERNAL_SERVER_ERROR', 'Đã xảy ra lỗi hệ thống.');
}

test('R01 preserves the JSON token pair and success envelope', async () => {
  findUser.mockResolvedValueOnce({ id: identity.userId, email: identity.email });
  const response = await refresh();
  expect(findUser).toHaveBeenCalledTimes(1);
  expect(response.status).toBe(200);
  expect(Object.keys(response.body).sort()).toEqual(['data', 'message', 'success']);
  expect(response.body.success).toBe(true);
  expect(response.body.message).toBe('Cấp lại token mới thành công!');
  expect(Object.keys(response.body.data).sort()).toEqual(['accessToken', 'refreshToken']);
  expect(utility.verifyAccessToken(response.body.data.accessToken)).toMatchObject(identity);
  expect(jwt.verify(response.body.data.refreshToken, testEnv.JWT_REFRESH_SECRET)).toMatchObject(identity);
});

test('R02 rejects an empty request body', async () => {
  const call = vi.spyOn(service, 'refreshToken');
  rejected(await post().send());
  expect(call).not.toHaveBeenCalled();
});

test('R03 rejects an object missing refreshToken', async () => {
  const call = vi.spyOn(service, 'refreshToken');
  rejected(await post().send({}));
  expect(call).not.toHaveBeenCalled();
});

test('R04 rejects an empty refreshToken', async () => {
  const call = vi.spyOn(service, 'refreshToken');
  rejected(await refresh(''));
  expect(call).not.toHaveBeenCalled();
});

test.each([
  ['wrong field type', { refreshToken: 42 }],
  ['boolean', { refreshToken: false }],
  ['null', { refreshToken: null }],
  ['object', { refreshToken: { marker } }],
  ['invalid body structure', [marker]],
] as const)('R05 returns validation failure for %s', async (_, body) => {
  const call = vi.spyOn(service, 'refreshToken');
  const response = await post().send(body);
  expect(call).not.toHaveBeenCalled();
  expect(findUser).not.toHaveBeenCalled();
  checkError(response, 400, 'VALIDATION_ERROR');
});

test('R06 rejects a signature from the wrong key', async () => {
  rejected(await refresh(jwt.sign(identity, testEnv.JWT_ACCESS_SECRET)));
});

test.each(['{', 'null'])('refresh rejects signed JSON input %s before lookup', async raw => {
  const token = jwt.sign(raw, testEnv.JWT_REFRESH_SECRET, { header: { alg: 'HS256', typ: 'JWT' } });
  const verify = vi.spyOn(jwt, 'verify');
  rejected(await refresh(token));
  expect(verify).toHaveBeenCalledTimes(1);
});

test.each([SyntaxError, TypeError])('refresh keeps unexpected %s internal', async Failure => {
  const verify = vi.spyOn(jwt, 'verify').mockImplementationOnce(() => { throw new Failure(marker); });
  internal(await refresh());
  expect(verify).toHaveBeenCalledTimes(1);
  expect(findUser).not.toHaveBeenCalled();
});

test('R07 rejects an expired refresh token', async () => {
  rejected(await refresh(jwt.sign({ ...identity, exp: 1 }, testEnv.JWT_REFRESH_SECRET)));
});

test('R08 rejects an inactive refresh token', async () => {
  rejected(await refresh(jwt.sign({ ...identity, nbf: 4102444800 }, testEnv.JWT_REFRESH_SECRET)));
});

test('R09 hides a missing account behind the same credential rejection', async () => {
  findUser.mockResolvedValueOnce(undefined);
  rejected(await refresh(), 1);
});

test('R10 maps an unknown lookup failure to 500 (AUTH-01)', async () => {
  findUser.mockRejectedValueOnce(new Error(marker));
  const response = await refresh();
  expect(findUser).toHaveBeenCalledTimes(1);
  internal(response);
});

test('R12 maps a signing failure after lookup to 500', async () => {
  const { refreshToken } = utility.generateTokens(identity);
  findUser.mockResolvedValueOnce({ id: identity.userId, email: identity.email });
  const sign = vi.spyOn(jwt, 'sign').mockImplementationOnce(() => { throw new Error(marker); });
  const response = await refresh(refreshToken);
  expect(findUser).toHaveBeenCalledTimes(1);
  expect(sign.mock.calls.length).toBe(1);
  internal(response);
});

test('R13 maps verification configuration failure to 500 before lookup', async () => {
  const failure = new jwt.JsonWebTokenError('secret or public key must be provided');
  const verify = vi.spyOn(jwt, 'verify').mockImplementationOnce(() => { throw failure; });
  const response = await refresh();
  expect(verify.mock.calls.length).toBe(1);
  expect(findUser).not.toHaveBeenCalled();
  internal(response);
});

test('R14 sanitizes unexpected service exceptions', async () => {
  const call = vi.spyOn(service, 'refreshToken').mockRejectedValueOnce(new Error(marker));
  const response = await refresh();
  expect(call.mock.calls.length).toBe(1);
  expect(findUser).not.toHaveBeenCalled();
  internal(response);
});

test('R15 sanitizes malformed JSON rejected by the production parser', async () => {
  const call = vi.spyOn(service, 'refreshToken');
  const response = await post().send('{"' + marker + '":!}');
  expect(console.error).not.toHaveBeenCalled();
  expect(call.mock.calls.length).toBe(0);
  expect(findUser).not.toHaveBeenCalled();
  checkError(response, 400, 'VALIDATION_ERROR');
});
