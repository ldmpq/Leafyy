import request from 'supertest';
import jwt from 'jsonwebtoken';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { reviewLogs, studySessions, userStreaks, userVocabularyProgress } from '../../src/shared/schema';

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

const sessionLookup = vi.fn();
const reviewLookup = vi.fn();
const lookup = vi.fn();
const values = vi.fn();
const join = vi.fn();
const where = vi.fn();
const limit = vi.fn();
const database = {
  ...createDatabaseMock(), insert: vi.fn(), select: vi.fn(),
  query: { studySessions: { findFirst: sessionLookup }, userVocabularyProgress: { findFirst: reviewLookup },
    decks: { findFirst: lookup }, vocabularyMeanings: { findMany: vi.fn() } },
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

const path = '/api/srs/decks/7/study';
const study = () => request(app).get(path).set('Authorization', bearer);

beforeEach(() => {
  const chain = { innerJoin: join, leftJoin: join, where };
  join.mockReturnValue(chain);
  where.mockReturnValue({ limit });
  limit.mockResolvedValue([]);
  database.select.mockReturnValue({ from: () => chain });
  database.insert.mockReturnValue({ values });
  values.mockReturnValue({ returning: () => [{ id: 12 }] });
});

test('guest cannot study', async () => {
  await request(app).get(path).expect(401);
  expect(database.insert).not.toHaveBeenCalled();
});

test.each(['private', 'missing'])('%s deck creates no session or progress', async kind => {
  lookup.mockResolvedValue(kind === 'private' ? { id: 7, ownerId: other, isPublic: false, isSystem: false } : undefined);
  const r = await study();
  expect(r.status).toBe(404);
  expect(r.body.success).toBe(false);
  expect(sql(lookup.mock.calls[0][0].where).params).toEqual([7]);
  expect(database.insert).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
  expect(database.select).not.toHaveBeenCalled();
});

test.each(['owner', 'public', 'system'])('%s study uses personal session and progress', async kind => {
  lookup.mockResolvedValue({ id: 7, ownerId: kind === 'owner' ? user : other,
    isPublic: kind === 'public', isSystem: kind === 'system' });
  if (kind === 'public') {
    limit.mockResolvedValueOnce([{ id: 9, intervalDays: 1, repetitions: 1 }]);
    database.query.vocabularyMeanings.findMany.mockResolvedValue([]);
  }
  const r = await study().expect(200);
  expect(r.body.data).toEqual({ sessionId: 12, totalCards: kind === 'public' ? 1 : 0,
    cards: kind === 'public' ? [expect.objectContaining({ id: 9 })] : [] });
  expect(database.insert).toHaveBeenCalledWith(studySessions);
  expect(values).toHaveBeenCalledWith({ userId: user, deckId: 7, sessionType: 'flashcard' });
  const progress = join.mock.calls.filter(([table]) => table === userVocabularyProgress);
  for (const [, condition] of progress) {
    expect(sql(condition).sql).toBe(
      '("user_vocabulary_progress"."vocabulary_id" = "vocabularies"."id" and "user_vocabulary_progress"."user_id" = $1)'
    );
  }
  expect(where.mock.calls.map(([condition]) => sql(condition).sql)).toEqual([
    '("deck_items"."deck_id" = $1 and "user_vocabulary_progress"."next_review_at" <= $2)',
    '("deck_items"."deck_id" = $1 and "user_vocabulary_progress"."user_id" is null)',
  ]);
  expect(progress.map(([, condition]) => sql(condition).params)).toEqual([[user], [user]]);
  expect(where.mock.calls.map(([condition]) => sql(condition).params[0])).toEqual([7, 7]);
});

test('unexpected lookup error stays sanitized 500', async () => {
  lookup.mockRejectedValue(new Error('DECK_NOT_FOUND: PRIVATE_FIXTURE'));
  const r = await study();
  expect(r.status).toBe(500);
  expect(r.body.code).toBe('INTERNAL_SERVER_ERROR');
  expect(r.text).not.toContain('PRIVATE_FIXTURE');
  expect(database.insert).not.toHaveBeenCalled();
});

function expectNoAccess() {
  for (const operation of [lookup, database.select, database.insert, database.update, database.transaction, sessionLookup, reviewLookup]) {
    expect(operation).not.toHaveBeenCalled();
  }
}

const endpoints = [
  ['get', '/srs/decks/:/study', {}],
  ['post', '/srs/sessions/:/end', {}],
  ['post', '/srs/review', {"vocabularyId":9,"quality":3}],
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

test('invalid log vocabulary ID cannot end a session', async () => {
  const logs = [{ vocabularyId: -1, isCorrect: true, responseQuality: 3 }];
  await request(app).post('/api/srs/sessions/7/end').set('Authorization', bearer).send({ logs }).expect(400);
  expectNoAccess();
});

test('missing personal session returns 404', async () => {
  sessionLookup.mockResolvedValue(undefined);
  await request(app).post('/api/srs/sessions/7/end').set('Authorization', bearer).send({}).expect(404);
  expect(sql(sessionLookup.mock.calls[0][0].where)).toMatchObject({
    sql: '("study_sessions"."id" = $1 and "study_sessions"."user_id" = $2)', params: [7, user],
  });
  expect(database.transaction).not.toHaveBeenCalled();
});

function finishSession() {
  return request(app).post('/api/srs/sessions/7/end').set('Authorization', bearer).send({
    totalWords: 1, correctWords: 1, userId: other,
    logs: [{ userId: other, sessionId: 99, vocabularyId: 9, isCorrect: true, responseQuality: 4, responseTimeMs: 345 }],
  });
}

test('already completed session rejects repeat completion before transaction', async () => {
  sessionLookup.mockResolvedValue({ id: 7, userId: user, endedAt: new Date(1) });
  const r = await finishSession().expect(400);
  expect(r.body.success).toBe(false);
  expect(database.transaction).not.toHaveBeenCalled();
});

function openSession() {
  sessionLookup.mockResolvedValue({ id: 7, userId: user, endedAt: null });
  const updated = vi.fn();
  const set = vi.fn(() => ({ where: updated }));
  const logs = vi.fn();
  const streak = vi.fn();
  const findFirst = vi.fn().mockResolvedValue(undefined);
  const tx = {
    update: vi.fn(() => ({ set })),
    insert: vi.fn((table: unknown) => {
      if (table === reviewLogs) return { values: logs };
      if (table === userStreaks) return { values: streak };
      throw new Error('Unexpected insert');
    }),
    query: { userStreaks: { findFirst } },
  };
  database.transaction.mockImplementation(async (work: unknown) => {
    if (typeof work !== 'function') throw new Error('Expected transaction callback');
    return work(tx);
  });
  return { tx, updated, set, logs, streak, findFirst };
}

test('completion binds statistics, logs and first streak to the verified session and user', async () => {
  const { tx, updated, set, logs, streak, findFirst } = openSession();
  const r = await finishSession().expect(200);
  expect(r.body).toMatchObject({ success: true, sessionId: 7, streak: { currentStreak: 1, streakGained: true } });
  expect(database.transaction).toHaveBeenCalledTimes(1);
  expect(tx.update).toHaveBeenCalledExactlyOnceWith(studySessions);
  expect(set).toHaveBeenCalledExactlyOnceWith({ totalWords: 1, correctWords: 1, endedAt: expect.any(Date) });
  expect(sql(updated.mock.calls[0][0]).params).toEqual([7]);
  expect(logs).toHaveBeenCalledExactlyOnceWith([{
    sessionId: 7, userId: user, vocabularyId: 9, isCorrect: true, responseQuality: 4,
    responseTimeMs: 345, reviewedAt: expect.any(Date),
  }]);
  expect(sql(findFirst.mock.calls[0][0].where).params).toEqual([user]);
  expect(streak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ userId: user, currentStreak: 1 }));
});

test('failed session log persistence rejects the transaction before streak access', async () => {
  const { logs, findFirst, streak } = openSession();
  const failure = new Error('SYNTHETIC_LOG_FAILURE');
  logs.mockRejectedValueOnce(failure);
  const r = await finishSession().expect(500);
  expect(r.body).toMatchObject({ success: false, code: 'INTERNAL_SERVER_ERROR' });
  expect(r.text).not.toContain(failure.message);
  await expect(database.transaction.mock.results[0].value).rejects.toBe(failure);
  expect(findFirst).not.toHaveBeenCalled();
  expect(streak).not.toHaveBeenCalled();
});
