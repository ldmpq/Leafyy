import request from 'supertest';
import { isDeepStrictEqual } from 'node:util';
import { Router, type Request, type Response, type NextFunction } from 'express';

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

vi.mock('../../src/config/swagger', () => ({ swaggerSpec: {} }));

vi.mock('../../src/modules/vocabulary/vocabulary.route', () => ({ default: Router().get('/path/:id', synthetic).use(synthetic) }));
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
  expect(database.query.users.findFirst).not.toHaveBeenCalled();
  expect(database.query.userStreaks.findFirst).not.toHaveBeenCalled();
  expect(database.transaction).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
});

const marker = 'DAY7_SYNTHETIC_PRIVATE_MARKER';
const fault = Object.assign(new Error(marker), { detail: marker, cause: new Error(marker) });
const downstream = vi.fn();
const secondWrite = vi.fn();

function synthetic(req: Request, res: Response) {
  if (req.path === '/sent') {
    res.end('done');
    vi.spyOn(res, 'json').mockImplementation(() => { secondWrite(); return res; });
  }
  if (req.path === '/status') throw Object.assign(new Error(marker), { status: 401 });
  if (req.path === '/bad') throw Object.assign(new Error(marker), { status: 200, type: 'entity.too.large' });
  throw fault;
}

beforeAll(() => {
  // Observe exactly what Express finalhandler would receive, without invoking its logger.
  app.use((error: unknown, _req: Request, _res: Response, _next: NextFunction) => {
    if (!_res.headersSent) return _next(error);
    downstream(error);
  });
});

const invalid = [400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ'] as const;
const internal = [500, 'INTERNAL_SERVER_ERROR', 'Đã xảy ra lỗi hệ thống.'] as const;
const large = [413, 'PAYLOAD_TOO_LARGE', 'Dữ liệu gửi lên quá lớn.'] as const;
const unsupported = [415, 'UNSUPPORTED_MEDIA_TYPE', 'Định dạng dữ liệu không được hỗ trợ.'] as const;

function check(r: request.Response, [status, code, message]: readonly [number, string, string]) {
  expect(r.status).toBe(status);
  expect(r.body).toStrictEqual({ success: false, code, message });
}

function checkLog(status: number, category: string) {
  // Compare as a boolean so even a failing assertion never prints exception objects.
  expect(isDeepStrictEqual(vi.mocked(console.error).mock.calls,
    [[{ event: 'request_error', status, category }]]), 'only approved log metadata').toBe(true);
}

function malformed(path = 'login') {
  return request(app).post('/api/auth/' + path).type('json').send('{"DAY7":!}');
}

test('01 malformed JSON', async () => check(await malformed(), invalid));
test('02 parser body excluded from logs', async () => {
  await malformed();
  checkLog(400, invalid[1]);
});
test('03 unexpected exception', async () => check(await request(app).get('/api/vocabularies'), internal));
test('04 excludes exception, detail, cause, stack and request metadata', async () => {
  await request(app).get('/api/vocabularies').query({ q: marker }).set('X-Test', marker);
  checkLog(500, internal[1]);
});
test('05 no marker in response', async () => {
  expect((await request(app).get('/api/vocabularies')).text.includes(marker)).toBe(false);
});
test('06 refresh parser boundary', async () => {
  check(await malformed('refresh-token'), invalid);
  expect(vi.mocked(console.error).mock.calls.length).toBe(0);
});
test('07 oversized JSON', async () => {
  check(await request(app).post('/api/auth/login').send({ x: 'x'.repeat(102400) }), large);
});
test('08 unsupported charset', async () => {
  check(await request(app).post('/api/auth/login').set('Content-Type', 'application/json; charset=iso-8859-1').send('{}'), unsupported);
});
test('08 unsupported encoding', async () => {
  check(await request(app).post('/api/auth/login').set('Content-Encoding', 'unknown').send({}), unsupported);
});
test.each(['status', 'bad'])('09 untrusted %s', async path => {
  check(await request(app).get('/api/vocabularies/' + path), internal);
});
test('10 already sent: no second write or downstream exception details', async () => {
  const r = await request(app).get('/api/vocabularies/sent');
  expect(r.text).toBe('done');
  expect(secondWrite).not.toHaveBeenCalled();
  expect(isDeepStrictEqual(downstream.mock.calls, [['INTERNAL_SERVER_ERROR']])).toBe(true);
  checkLog(500, internal[1]);
});
test('form parameter limit', async () => {
  check(await request(app).post('/api/auth/login').type('form').send(Array(1001).fill('a=b').join('&')), large);
});
test('form nesting limit', async () => {
  check(await request(app).post('/api/auth/login').type('form').send('a' + '[b]'.repeat(33) + '=1'), invalid);
});
test('invalid path encoding', async () => {
  check(await request(app).get('/api/vocabularies/path/%zz'), invalid);
});
test.each([
  ['If-Match', '"missing"', 412],
  ['Range', 'bytes=999999999-1000000000', 416],
] as const)('preserves static %s status', async (key, value, status) => {
  const r = await request(app).get('/api-docs/swagger-ui.css').set(key, value);
  expect(r.status).toBe(status);
});
