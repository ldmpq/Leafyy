import { test, expect, vi, beforeEach, beforeAll } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { testEnv } from '../fixtures/env.fixture';
import { reviewLogs, users, userVocabularyProgress, userStreaks, quizzes, quizAttempts, studySessions } from '../../src/shared/schema';

const select = vi.fn();
const account = vi.fn();
const dayQuery = vi.fn();
vi.mock('../../src/config/database', () => ({ db: { select } }));
vi.mock('../../src/config/env', () => ({ env: testEnv }));
vi.mock('postgres', () => { throw new Error('Unexpected database import'); });
vi.mock('dotenv', () => { throw new Error('Unexpected environment import'); });

const app = express();
beforeAll(async () => {
  const router = (await import('../../src/modules/dashboard/dashboard.route.js')).default;
  app.use('/dashboard', typeof router === 'function' ? router : router.default);
});
const id = '11111111-1111-4111-8111-111111111111';
const auth = () => request(app).get('/dashboard?userId=other').set('Authorization',
  'Bearer ' + jwt.sign({ userId: id }, testEnv.JWT_ACCESS_SECRET));

beforeEach(() => {
  account.mockReturnValue([{ dailyGoal: 20, displayName: 'A' }]);
  select.mockImplementation((fields: Record<string, SQL>) => ({
    from(table: unknown) {
      if (table === quizzes) return { orderBy: () => ({ limit: () => [] }) };
      const query = {
        innerJoin: () => query,
        where(condition: SQL) {
          const dialect = new PgDialect();
          expect(dialect.sqlToQuery(condition).params).toContain(id);
          if (table === users) return account();
          if (table === userStreaks) return [{ currentStreak: 2 }];
          if (table === studySessions) {
            expect(dialect.sqlToQuery(condition).sql).toContain('is not null');
            return [{ completed: 3 }];
          }
          if (table === quizAttempts) return [{ average: 75, attempts: 2 }];
          if (table === reviewLogs && fields.uniqueWords) {
            expect(dialect.sqlToQuery(fields.uniqueWords).sql).toContain('count(distinct');
            return [{ events: 7, uniqueWords: 4 }];
          }
          if (table === reviewLogs) {
            expect(dialect.sqlToQuery(fields.count).sql).toContain('count(distinct');
            dayQuery(dialect.sqlToQuery(condition), dialect.sqlToQuery(fields.dateStr).sql);
            return { groupBy: () => [{ dateStr: '2026-02-01', count: 2 }] };
          }
          if (table === userVocabularyProgress && fields.learned) {
            expect(dialect.sqlToQuery(condition).sql).toContain("<> 'new'");
            return { groupBy: () => ({ orderBy: () => [{ level: 1, learned: 4, mastered: 1 }] }) };
          }
          if (table === userVocabularyProgress) return [];
          throw new Error('Unexpected query');
        },
      };
      return query;
    },
  }));
});

test('rejects missing or malformed identity before reading metrics', async () => {
  await request(app).get('/dashboard').expect(401);
  await request(app).get('/dashboard').set('Authorization',
    'Bearer ' + jwt.sign({ userId: 'invalid' }, testEnv.JWT_ACCESS_SECRET)).expect(401);
  expect(select).not.toHaveBeenCalled();
});

test('a verified identity without a remaining account cannot receive a default dashboard', async () => {
  account.mockReturnValueOnce([]);
  const response = await auth().expect(401);
  expect(response.body).toEqual({ success: false, message: 'Unauthorized access' });
});

test('scopes every personal aggregate and separates events, words and sessions at UTC midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date('2026-02-01T00:00:00Z'));
    const response = await auth().expect(200);
    expect(dayQuery).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      params: [id, '2025-11-04T00:00:00.000Z', '2026-02-02T00:00:00.000Z'],
      sql: expect.stringMatching(/>=.* < /),
    }), expect.stringContaining("AT TIME ZONE 'UTC'"));
    expect(response.body.data).toMatchObject({
      dailyGoal: { current: 2, target: 20 }, mastered: { count: 1 },
      reviewDays: [{ date: '2026-02-01', words: 2 }],
      analytics: { reviews: { events: 7, uniqueWords: 4 }, sessions: 3, quiz: { attempts: 2, average: 75 } },
    });
  } finally { vi.useRealTimers(); }
});

test('does not expose database failures as empty metrics or private error details', async () => {
  select.mockImplementationOnce(() => { throw new Error('SYNTHETIC_PRIVATE'); });
  const response = await auth().expect(500);
  expect(response.body.success).toBe(false);
  expect(response.text).not.toContain('SYNTHETIC_PRIVATE');
});
