import request from 'supertest';
import jwt from 'jsonwebtoken';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { userVocabularyProgress } from '../../src/shared/schema';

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

const groupBy = vi.fn();
const where = vi.fn();
const join = vi.fn();
const items = vi.fn();
const database = {
  ...createDatabaseMock(), select: vi.fn(), query: { deckItems: { findMany: items } },
};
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

vi.mock('../../src/modules/vocabulary/vocabulary.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/topic/topic.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/deck/deck.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/srs/srs.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/translate/translate.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/dashboard/dashboard.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/quiz/quiz.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/favorite/favorite.route', () => ({ default: () => {} }));

let app: typeof import('../../src/app.js').default;
beforeAll(async () => {
  const loaded = (await import('../../src/app.js')).default;
  // NodeNext can wrap a CommonJS default export. Vitest supplies the app directly.
  app = typeof loaded === 'function' ? loaded : loaded.default;
});

const user = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const bearer = 'Bearer ' + jwt.sign({ userId: user }, testEnv.JWT_ACCESS_SECRET);
function sql(condition: SQL) {
  const query = new PgDialect().sqlToQuery(condition);
  return { ...query, sql: query.sql.replace(/\s+/g, ' ').trim() };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

beforeEach(() => {
  const chain = { leftJoin: join, where };
  database.select.mockReturnValue({ from: () => chain });
  join.mockReturnValue(chain);
  where.mockReturnValue({ groupBy });
  items.mockResolvedValue([]);
});

test.each(['', '/7'])('library%s requires authentication', async suffix => {
  await request(app).get('/api/library/decks' + suffix).expect(401);
  expect(database.select).not.toHaveBeenCalled();
});

test.each(['', '/7'])('library%s scopes visibility and progress independently', async suffix => {
  groupBy.mockResolvedValue(suffix ? [{ deck: { id: 7, ownerId: other, isPublic: true } }] : []);
  const r = await request(app).get('/api/library/decks' + suffix).set('Authorization', bearer).expect(200);
  expect(where.mock.calls[0][0]).toBeDefined();
  const filter = sql(where.mock.calls[0][0]);
  const visibility = '("decks"."owner_id" = $1 or "decks"."is_public" = $2 or "decks"."is_system" = $3)';
  expect(filter.sql).toBe(suffix ? '(' + visibility + ' and "decks"."id" = $4)' : visibility);
  expect(filter.params).toEqual(suffix ? [user, true, true, 7] : [user, true, true]);
  expect(join.mock.calls[1][0]).toBe(userVocabularyProgress);
  expect(sql(join.mock.calls[1][1]).sql).toBe(
    '("deck_items"."vocabulary_id" = "user_vocabulary_progress"."vocabulary_id" and "user_vocabulary_progress"."user_id" = $1)'
  );
  expect(sql(join.mock.calls[1][1]).params).toEqual([user]);
  if (suffix) {
    expect(r.body.data.words).toEqual([]);
    expect(sql(items.mock.calls[0][0].where).params).toEqual([7]);
  }
});

test('invisible or absent deck is not a successful empty collection', async () => {
  groupBy.mockResolvedValue([]);
  await request(app).get('/api/library/decks/7').set('Authorization', bearer).expect(404);
  expect(items).not.toHaveBeenCalled();
});

function expectNoAccess() {
  for (const operation of [database.select, items]) {
    expect(operation).not.toHaveBeenCalled();
  }
}

const endpoints = [
  ['get', '/library/decks/:', {}],
  ['get', '/library/decks', {}],
] as const;

for (const [method, route, body] of endpoints) {
  test(method + ' ' + route + ' requires canonical UUID before access', async () => {
    for (const claims of [{ userId: 'not-a-uuid' }, {}, { id: other }, { sub: other }, { userId: '' }, { userId: 7 },
      { userId: 'not-a-uuid', id: other, sub: other }]) {
      const auth = 'Bearer ' + jwt.sign(claims, testEnv.JWT_ACCESS_SECRET);
      const r = await request(app)[method]('/api' + route.replace(':', '7'))
        .set('Authorization', auth).send(body);
      expect(r.status).toBe(401);
      expect(r.body).toEqual({ success: false, code: 'TOKEN_INVALID', message: 'Token không hợp lệ hoặc đã hết hạn' });
      expectNoAccess();
    }
  });

  if (route.includes(':')) {
    test(method + ' ' + route + ' rejects invalid resource IDs after authentication', async () => {
      await request(app)[method]('/api' + route.replace(':', 'bad')).send(body).expect(401);
      for (const id of ['bad', 'NaN', 'Infinity', '0', '-1', '1.5', '9007199254740992', '1e2', '0x10']) {
        const r = await request(app)[method]('/api' + route.replace(':', id)).set('Authorization', bearer).send(body);
        expect(r.status, id).toBe(400);
        expect(r.body.success).toBe(false);
        expectNoAccess();
      }
    });
  }
}
