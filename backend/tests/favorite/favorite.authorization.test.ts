import request from 'supertest';
import jwt from 'jsonwebtoken';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { decks, deckItems, userDecks } from '../../src/shared/schema';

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

const where = vi.fn();
const values = vi.fn();
const remove = vi.fn();
const database = { ...createDatabaseMock(), select: vi.fn(), insert: vi.fn(), delete: vi.fn() };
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
vi.mock('../../src/modules/library/library.route', () => ({ default: () => {} }));
vi.mock('../../src/modules/quiz/quiz.route', () => ({ default: () => {} }));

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

const toggle = () => request(app).post('/api/favorites/toggle').set('Authorization', bearer)
  .send({ vocabularyId: 9, ownerId: other, isSystem: true, deckId: 42 });

beforeEach(() => {
  database.select.mockReturnValue({ from: () => ({ where }) });
  database.insert.mockReturnValue({ values });
  database.delete.mockReturnValue({ where: remove });
});

test('database failure does not expose private details', async () => {
  database.select.mockImplementation(() => { throw new Error('PRIVATE_FIXTURE'); });
  const r = await toggle().expect(500);
  expect(r.text).not.toContain('PRIVATE_FIXTURE');
  expect(database.insert).not.toHaveBeenCalled();
});

function expectPersonalLookup() {
  const filter = sql(where.mock.calls[0][0]);
  expect(filter.sql).toBe('("decks"."owner_id" = $1 and "decks"."is_system" = $2 and "decks"."name" = $3)');
  expect(filter.params).toEqual([user, false, '❤️ Từ vựng Yêu thích']);
}

test.each(['added', 'removed'])('personal toggle %s affects only personal items', async status => {
  where.mockReturnValueOnce({ limit: () => [{ id: 7 }] })
    .mockReturnValueOnce({ limit: () => status === 'added' ? [] : [{ vocabularyId: 9 }] });
  const r = await toggle().expect(200);
  expect(r.body).toEqual({ success: true, status, message: expect.any(String) });
  expectPersonalLookup();
  const itemFilter = '("deck_items"."deck_id" = $1 and "deck_items"."vocabulary_id" = $2)';
  expect(sql(where.mock.calls[1][0]).sql).toBe(itemFilter);
  expect(sql(where.mock.calls[1][0]).params).toEqual([7, 9]);
  if (status === 'added') {
    expect(database.insert).toHaveBeenCalledWith(deckItems);
    expect(values).toHaveBeenCalledWith({ deckId: 7, vocabularyId: 9 });
    expect(database.delete).not.toHaveBeenCalled();
  } else {
    expect(database.delete).toHaveBeenCalledWith(deckItems);
    expect(sql(remove.mock.calls[0][0]).sql).toBe(itemFilter);
    expect(sql(remove.mock.calls[0][0]).params).toEqual([7, 9]);
    expect(database.insert).not.toHaveBeenCalled();
  }
});

test('no eligible personal match creates a private non-system deck', async () => {
  where.mockReturnValue({ limit: () => [] });
  values.mockReturnValueOnce({ returning: () => [{ id: 8 }] });
  await toggle().expect(200);
  expectPersonalLookup();
  expect(database.insert.mock.calls.map(([table]) => table)).toEqual([decks, userDecks, deckItems]);
  expect(values.mock.calls.map(([row]) => row)).toEqual([
    expect.objectContaining({ ownerId: user, isSystem: false, isPublic: false }),
    { userId: user, deckId: 8 }, { deckId: 8, vocabularyId: 9 },
  ]);
  expect(database.delete).not.toHaveBeenCalled();
});

test('favorite IDs exclude same-name system and other owners via SQL', async () => {
  where.mockReturnValueOnce({ limit: () => [{ id: 7 }] }).mockResolvedValueOnce([{ vocabularyId: 9 }]);
  const r = await request(app).get('/api/favorites/ids').set('Authorization', bearer).expect(200);
  expectPersonalLookup();
  expect(sql(where.mock.calls[1][0]).params).toEqual([7]);
  expect(r.body).toEqual({ success: true, data: [9] });
});

function expectNoAccess() {
  for (const operation of [database.select, database.insert, database.delete]) {
    expect(operation).not.toHaveBeenCalled();
  }
}

const endpoints = [
  ['post', '/favorites/toggle', {"vocabularyId":9}],
  ['get', '/favorites/ids', {}],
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

test.each(['id', 'sub'])('canonical userId wins over conflicting %s on both endpoints', async claim => {
  const header = 'Bearer ' + jwt.sign({ userId: user, [claim]: other }, testEnv.JWT_ACCESS_SECRET);
  where.mockReturnValueOnce({ limit: () => [{ id: 7 }] }).mockReturnValueOnce({ limit: () => [] });
  const r = await request(app).post('/api/favorites/toggle').set('Authorization', header)
    .send({ vocabularyId: 9, ownerId: other }).expect(200);
  expect(r.body.status).toBe('added');
  expectPersonalLookup();
  expect(values).toHaveBeenCalledWith({ deckId: 7, vocabularyId: 9 });
  where.mockClear();
  where.mockReturnValueOnce({ limit: () => [{ id: 7 }] }).mockResolvedValueOnce([{ vocabularyId: 9 }]);
  const ids = await request(app).get('/api/favorites/ids').set('Authorization', header).expect(200);
  expectPersonalLookup();
  expect(ids.body).toEqual({ success: true, data: [9] });
});

test('invalid favorite vocabulary ID never reaches database', async () => {
  for (const vocabularyId of [0, -1, 1.5, 'Infinity', 'NaN', '1e2', true, Number.MAX_SAFE_INTEGER + 1]) {
    await request(app).post('/api/favorites/toggle').set('Authorization', bearer).send({ vocabularyId }).expect(400);
    expectNoAccess();
  }
});
