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

const lookup = vi.fn();
const list = vi.fn();
const progress = vi.fn();
const count = vi.fn();
const values = vi.fn();
const set = vi.fn();
const where = vi.fn();
const database = {
  ...createDatabaseMock(),
  query: { decks: { findFirst: lookup, findMany: list }, userDecks: { findFirst: progress } },
  select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn(),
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

const path = '/api/decks';
const owner = { id: 7, ownerId: user, isSystem: false, isPublic: false, items: [] };
const privateDeck = { ...owner, ownerId: other };
const shared = { ...privateDeck, isPublic: true };
const system = { ...owner, isSystem: true };

beforeEach(() => {
  lookup.mockResolvedValue(owner);
  list.mockResolvedValue([]);
  count.mockResolvedValue([{ count: 0 }]);
  database.select.mockReturnValue({ from: () => ({ where: count }) });
  database.insert.mockReturnValue({ values });
  values.mockImplementation(row => ({ returning: () => [row], onConflictDoNothing: () => undefined }));
  database.update.mockReturnValue({ set });
  set.mockReturnValue({ where });
  database.delete.mockReturnValue({ where });
});

function noWrite() {
  expect(database.insert).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
  expect(database.delete).not.toHaveBeenCalled();
}

for (const suffix of ['', '/7']) {
  test.each(['', 'Bearer invalid'])('reject anonymous/invalid GET ' + suffix + ' %s', async header => {
    await request(app).get(path + suffix).set('Authorization', header).expect(401);
    expect(lookup).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });
}

test('list and total share the visibility predicate even with a system filter', async () => {
  await request(app).get(path + '?isSystem=false').set('Authorization', bearer).expect(200);
  const condition = list.mock.calls[0][0].where;
  expect(count).toHaveBeenCalledWith(condition);
  expect(sql(condition).sql).toBe('("decks"."is_system" = $1 and ("decks"."owner_id" = $2 or "decks"."is_public" = $3 or "decks"."is_system" = $4))');
  expect(sql(condition).params).toEqual([false, user, true, true]);
});

test('creation keeps public choice but ignores privileged input', async () => {
  await request(app).post(path).set('Authorization', bearer)
    .send({ name: 'Sample', isSystem: true, ownerId: other, isPublic: true, id: 99 }).expect(201);
  expect(database.insert).toHaveBeenCalledWith(decks);
  expect(values).toHaveBeenCalledWith({ name: 'Sample', ownerId: user, isSystem: false, isPublic: true });
});

for (const [label, deck, status] of [
  ['owner', owner, 200], ['private', privateDeck, 404], ['public', shared, 403],
  ['system', system, 403], ['missing', undefined, 404],
] as const) {
  test(label + ' detail and personal study', async () => {
    lookup.mockResolvedValue(deck);
    const expected = status === 404 ? 404 : 200;
    const detail = await request(app).get(path + '/7').set('Authorization', bearer).expect(expected);
    await request(app).post(path + '/7/start').set('Authorization', bearer).expect(expected);
    if (expected === 404) {
      noWrite();
      expect(progress).not.toHaveBeenCalled();
    } else {
      expect(detail.body.data.vocabularies).toEqual([]);
      expect(sql(progress.mock.calls[0][0].where).sql).toBe('("user_decks"."user_id" = $1 and "user_decks"."deck_id" = $2)');
      expect(sql(progress.mock.calls[0][0].where).params).toEqual([user, 7]);
      expect(database.insert).toHaveBeenCalledWith(userDecks);
      expect(values).toHaveBeenCalledWith({ userId: user, deckId: 7, isActive: true });
    }
  });

  for (const [method, suffix] of [['put',''], ['delete',''], ['post','/items'], ['delete','/items/9']] as const) {
    test(label + ' ' + method + ' /7' + suffix, async () => {
      lookup.mockResolvedValue(deck);
      const response = await request(app)[method](path + '/7' + suffix).set('Authorization', bearer)
        .send({ name: 'Changed', vocabularyIds: [9], ownerId: other, isSystem: true });
      expect(response.status).toBe(status);
      expect(response.body.success).toBe(status === 200);
      expect(sql(lookup.mock.calls[0][0].where).sql).toBe('"decks"."id" = $1');
      expect(sql(lookup.mock.calls[0][0].where).params).toEqual([7]);
      if (status !== 200) return noWrite();
      if (method === 'post') {
        expect(database.insert).toHaveBeenCalledWith(deckItems);
        expect(values).toHaveBeenCalledWith([{ deckId: 7, vocabularyId: 9 }]);
      } else {
        if (method === 'put') {
          expect(database.update).toHaveBeenCalledWith(decks);
          expect(set.mock.calls[0][0]).toEqual({ name: 'Changed', updatedAt: expect.any(Date) });
        } else {
          expect(database.delete).toHaveBeenCalledWith(suffix ? deckItems : decks);
        }
        expect(sql(where.mock.calls[0][0]).sql).toBe(suffix
          ? '("deck_items"."deck_id" = $1 and "deck_items"."vocabulary_id" = $2)'
          : '("decks"."id" = $1 and "decks"."owner_id" = $2 and "decks"."is_system" = $3)');
        expect(sql(where.mock.calls[0][0]).params).toEqual(suffix ? [7, 9] : [7, user, false]);
      }
    });
  }
}

test('signed payload without userId cannot read decks', async () => {
  const header = 'Bearer ' + jwt.sign({}, testEnv.JWT_ACCESS_SECRET);
  await request(app).get(path).set('Authorization', header).expect(401);
  expect(list).not.toHaveBeenCalled();
});

test('unauthorized start alone never persists progress', async () => {
  lookup.mockResolvedValue(privateDeck);
  await request(app).post(path + '/7/start').set('Authorization', bearer).expect(404);
  noWrite();
});

test('unexpected update error is sanitized', async () => {
  lookup.mockRejectedValue(new Error('PRIVATE_FIXTURE'));
  const r = await request(app).put(path + '/7').set('Authorization', bearer).send({ name: 'Changed' });
  expect(r.status).toBe(500);
  expect(r.text).not.toContain('PRIVATE_FIXTURE');
  noWrite();
});

function expectNoAccess() {
  for (const operation of [lookup, list, progress, database.insert, database.update, database.delete, database.select]) {
    expect(operation).not.toHaveBeenCalled();
  }
}

const endpoints = [
  ['get', '/decks/:', {}],
  ['put', '/decks/:', {"name":"Test"}],
  ['delete', '/decks/:', {}],
  ['post', '/decks/:/items', {"vocabularyIds":[9]}],
  ['delete', '/decks/:/items/9', {}],
  ['delete', '/decks/7/items/:', {}],
  ['post', '/decks/:/start', {}],
  ['get', '/decks', {}],
  ['post', '/decks', {"name":"Test"}],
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

test('rejects invalid vocabulary IDs before bulk insert', async () => {
  for (const id of [0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    await request(app).post(path + '/7/items').set('Authorization', bearer).send({ vocabularyIds: [9, id] }).expect(400);
    expectNoAccess();
  }
});
