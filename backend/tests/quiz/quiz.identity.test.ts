import express from 'express';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { testEnv } from '../fixtures/env.fixture';
import { createDatabaseMock } from '../helpers/database.mock';
import { quizAnswers, quizAttempts, quizQuestions, quizzes, users, userStreaks, vocabularyTopics } from '../../src/shared/schema';

const guards = vi.hoisted(() => {
  const attempts: string[] = [];
  const block = (name: string) => () => {
    attempts.push(name);
    throw new Error('Unexpected initialization: ' + name);
  };
  return { attempts, config: block('dotenv'), postgres: block('postgres'), drizzle: block('drizzle') };
});

vi.mock('dotenv', () => ({ default: { config: guards.config } }));
vi.mock('postgres', () => ({ default: guards.postgres }));
vi.mock('drizzle-orm/postgres-js', () => ({ drizzle: guards.drizzle }));
vi.mock('../../src/server', () => { throw new Error('Unexpected server import'); });
vi.mock('../../src/config/env', () => ({ env: testEnv }));
vi.mock('../../src/config/database', () => ({ db: database }));

const database = { ...createDatabaseMock(), select: vi.fn(), insert: vi.fn() };
const tx = { insert: vi.fn(), update: vi.fn() };
const returning = vi.fn();
const whereScore = vi.fn();
const complete = vi.fn();
const responseStarted = vi.fn();
const app = express();
const userA = '11111111-1111-4111-8111-111111111111';
const userB = '22222222-2222-4222-8222-222222222222';
const marker = 'QUIZ_PRIVATE_FIXTURE';
const questions = [
  { questionId: 101, correctAnswer: 'one', vocabId: null },
  { questionId: 102, correctAnswer: 'two', vocabId: null },
];
const body = { answers: { 101: 'one', 102: 'other' }, timeSpent: 24 };
const attempt = vi.fn();
const answers = vi.fn();
const score = vi.fn();
const streak = vi.fn();
const lookupUser = vi.fn();
const loadQuestions = vi.fn();
const loadTopics = vi.fn();

beforeAll(async () => {
  expect((await import('dotenv')).default.config).toBe(guards.config);
  expect((await import('postgres')).default).toBe(guards.postgres);
  expect((await import('drizzle-orm/postgres-js')).drizzle).toBe(guards.drizzle);
  expect((await import('../../src/config/env.js')).env === testEnv).toBe(true);
  expect(Object.is((await import('../../src/config/database.js')).db, database)).toBe(true);
  const router = (await import('../../src/modules/quiz/quiz.route.js')).default;
  app.use(express.json());
  app.use((_req, res, next) => {
    responseStarted(res);
    next();
  });
  app.use('/api/quizzes', typeof router === 'function' ? router : router.default);
});

beforeEach(() => {
  loadQuestions.mockReturnValue(questions);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  database.select.mockReturnValue({
    from(table: unknown) {
      if (table === users) {
        lookupUser();
        return { limit: () => [{ id: userB }] };
      }
      if (table === quizzes) return { leftJoin: () => ({ groupBy: () => ({ limit: () => [] }) }) };
      if (table === vocabularyTopics) return { innerJoin: () => ({ where: loadTopics }) };
      if (table === quizQuestions) return {
        where: loadQuestions,
        leftJoin: () => ({ where: () => [] }),
      };
      if (table === userStreaks) return {
        where: (condition: SQL) => {
          streak(new PgDialect().sqlToQuery(condition).params);
          return [{ currentStreak: 3 }];
        },
      };
      throw new Error('Unexpected table');
    },
  });
  database.insert.mockImplementation(() => { throw new Error('Unexpected outer insert'); });
  tx.insert.mockImplementation((table: unknown) => {
    if (table === quizAttempts) return { values: attempt };
    if (table === quizAnswers) return { values: answers };
    throw new Error('Unexpected insert');
  });
  returning.mockResolvedValue([{ id: 73 }]);
  attempt.mockReturnValue({ returning });
  tx.update.mockImplementation((table: unknown) => {
    if (table !== quizAttempts) throw new Error('Unexpected update');
    return { set: score };
  });
  score.mockReturnValue({ where: whereScore });
  whereScore.mockResolvedValue(undefined);
  answers.mockResolvedValue(undefined);
  complete.mockResolvedValue(undefined);
  database.transaction.mockImplementation(async (work: unknown) => {
    if (typeof work !== 'function') throw new Error('Expected transaction callback');
    const result = await work(tx);
    await complete();
    return result;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  expect(guards.attempts).toEqual([]);
  expect(database.insert).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
});

function submit(claims: object | null = { userId: userA }, id = '7') {
  const call = request(app).post('/api/quizzes/' + id + '/submit');
  if (claims) call.set('Authorization', 'Bearer ' + jwt.sign(claims, testEnv.JWT_ACCESS_SECRET));
  return call;
}

function noMutation() {
  expect(database.insert).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
  expect(database.transaction).not.toHaveBeenCalled();
  expect(tx.insert).not.toHaveBeenCalled();
  expect(tx.update).not.toHaveBeenCalled();
}

function expectWrites() {
  expect(database.transaction).toHaveBeenCalledTimes(1);
  expect(tx.insert).toHaveBeenCalledTimes(2);
  expect(tx.insert).toHaveBeenNthCalledWith(1, quizAttempts);
  expect(tx.update).toHaveBeenCalledExactlyOnceWith(quizAttempts);
  expect(tx.insert).toHaveBeenNthCalledWith(2, quizAnswers);
  expect(attempt).toHaveBeenCalledExactlyOnceWith({ userId: userA, quizId: 7, score: '0.00' });
  expect(returning).toHaveBeenCalledTimes(1);
  expect(score).toHaveBeenCalledExactlyOnceWith({ score: '50.00' });
  expect(whereScore).toHaveBeenCalledTimes(1);
  expect(new PgDialect().sqlToQuery(whereScore.mock.calls[0][0]).params).toEqual([73]);
  expect(answers).toHaveBeenCalledExactlyOnceWith([
    { attemptId: 73, questionId: 101, userAnswer: 'one', isCorrect: true },
    { attemptId: 73, questionId: 102, userAnswer: 'other', isCorrect: false },
  ]);
}

test('uses the verified user for the attempt and streak, ignoring body identity', async () => {
  const r = await submit({ userId: userA, email: 'a@example.test' }).send({ ...body, userId: userB });
  expect(r.status).toBe(200);
  expectWrites();
  expect(streak).toHaveBeenCalledWith([userA]);
  expect(lookupUser).not.toHaveBeenCalled();
});

function expectSuccess(r: request.Response) {
  expect(r.status).toBe(200);
  expect(r.body).toStrictEqual({ success: true, data: {
    score: 50, correct: 1, incorrect: 1, timeSpent: 24, streak: 3,
    strongTopics: [], reviewTopics: [{ name: 'Ngữ pháp chung', accuracy: 50 }],
  } });
  expectWrites();
  expect(complete).toHaveBeenCalledTimes(1);
}

test('preserves mixed scoring, answer ownership and the full success envelope', async () => {
  expectSuccess(await submit().send(body));
});

test('keeps perfect scores and default elapsed time', async () => {
  const r = await submit().send({ answers: { 101: 'one', 102: 'two' } });
  expect(r.body.data).toMatchObject({ score: 100, timeSpent: 0, strongTopics: [{ name: 'Ngữ pháp chung', accuracy: 100 }] });
});

test.each([
  ['missing authentication', null, 'TOKEN_MISSING'],
  ['invalid signature', { userId: userA }, 'TOKEN_INVALID'],
  ['expired M1', { userId: userA, exp: 1 }, undefined],
  ['absent claim', { email: 'a@example.test' }, 'TOKEN_INVALID'],
  ['wrong claim type', { userId: 5 }, 'TOKEN_INVALID'],
  ['invalid UUID', { userId: 'invalid' }, 'TOKEN_INVALID'],
] as const)('rejects %s before database access', async (scenario, claims, code) => {
  const call = submit(claims);
  if (scenario === 'invalid signature') {
    call.set('Authorization', 'Bearer ' + jwt.sign({ userId: userA }, testEnv.JWT_REFRESH_SECRET));
  }
  const r = await call.send(body);
  expect(r.status).toBe(401);
  if (code) expect(r.body).toMatchObject({ success: false, code });
  else expect(r.body).toStrictEqual({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn' });
  expect(database.select).not.toHaveBeenCalled();
  noMutation();
});

test.each([
  ['missing answers', '7', {}],
  ['array', '7', { answers: [] }],
  ['invalid answer', '7', { answers: { 101: false } }],
  ['invalid question ID', '7', { answers: { abc: 'one' } }],
  ['unrelated question', '7', { answers: { 999: 'one' } }],
  ['invalid elapsed time', '7', { ...body, timeSpent: -1 }],
  ['invalid quiz ID', 'bad', body],
] as const)('rejects %s before writing', async (_, id, input) => {
  const r = await submit({ userId: userA }, id).send(input);
  expect(r.status).toBe(400);
  noMutation();
});

test.each(['recommended', '7/questions'])('keeps public read access to %s', async path => {
  const r = await request(app).get('/api/quizzes/' + path);
  expect(r.status).toBe(200);
  expect(r.body).toStrictEqual({ success: true, data: [] });
  noMutation();
});

test('sanitizes unexpected errors without logging private details', async () => {
  database.select.mockImplementationOnce(() => { throw new Error(marker); });
  const r = await submit().send(body);
  expect(r.status).toBe(500);
  expect(r.body).toStrictEqual({ success: false, message: 'Lỗi server khi nộp bài và chấm điểm' });
  expect(vi.mocked(console.error).mock.calls.length).toBe(0);
  noMutation();
});

test('returns 404 without writing when no questions exist', async () => {
  loadQuestions.mockReturnValueOnce([]);
  const r = await submit().send(body);
  expect(r.status).toBe(404);
  noMutation();
});

async function expectFailureAt(operation: typeof returning) {
  const failure = new Error(marker);
  operation.mockRejectedValueOnce(failure);
  const r = await submit().send(body);
  expect(r.status).toBe(500);
  expect(r.text.includes(marker)).toBe(false);
  expect(r.body).toStrictEqual({ success: false, message: 'Lỗi server khi nộp bài và chấm điểm' });
  expect(vi.mocked(console.error).mock.calls.length).toBe(0);
  expect(operation).toHaveBeenCalledTimes(1);
  expect(database.transaction).toHaveBeenCalledTimes(1);
  await expect(database.transaction.mock.results[0].value).rejects.toBe(failure);
}

test('T01 attempt failure stops before score and answers', async () => {
  await expectFailureAt(returning);
  expect(tx.insert).toHaveBeenCalledExactlyOnceWith(quizAttempts);
  expect(tx.update).not.toHaveBeenCalled();
  expect(answers).not.toHaveBeenCalled();
  expect(complete).not.toHaveBeenCalled();
});

test('T02 score failure stops before answers', async () => {
  await expectFailureAt(whereScore);
  expect(returning).toHaveBeenCalledTimes(1);
  expect(tx.insert).toHaveBeenCalledExactlyOnceWith(quizAttempts);
  expect(tx.update).toHaveBeenCalledExactlyOnceWith(quizAttempts);
  expect(answers).not.toHaveBeenCalled();
  expect(complete).not.toHaveBeenCalled();
});

test('T03 answer failure rejects the callback before completion', async () => {
  await expectFailureAt(answers);
  expectWrites();
  expect(complete).not.toHaveBeenCalled();
});

test('T04 completion rejection after successful writes returns a safe error', async () => {
  await expectFailureAt(complete);
  expectWrites();
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(finish => { resolve = finish; });
  return { promise, resolve };
}

test('T05 waits for transaction completion before sending success', async () => {
  const entered = deferred();
  const release = deferred();
  complete.mockImplementationOnce(() => {
    entered.resolve();
    return release.promise;
  });
  const pending = submit().send(body).then(response => response);
  try {
    const first = await Promise.race([
      entered.promise.then(() => 'completion'),
      pending.then(() => 'response'),
    ]);
    expect(first).toBe('completion');
    expectWrites();
    const res: express.Response = responseStarted.mock.calls[0][0];
    expect(res.headersSent).toBe(false);
    expect(res.writableEnded).toBe(false);
  } finally {
    release.resolve();
    entered.resolve();
    await pending;
  }
  expectSuccess(await pending);
});

test.each([
  ['partial', { 101: 'one' }, 1, 50],
  ['empty', {}, 0, 0],
] as const)('%s submission counts unanswered questions as incorrect', async (_, input, correct, percent) => {
  const r = await submit().send({ answers: input }).expect(200);
  expect(r.body.data).toMatchObject({ score: percent, correct, incorrect: 2 - correct });
  expect(answers).toHaveBeenCalledExactlyOnceWith([
    { attemptId: 73, questionId: 101, userAnswer: correct ? 'one' : null, isCorrect: !!correct },
    { attemptId: 73, questionId: 102, userAnswer: null, isCorrect: false },
  ]);
});

test('rounds the displayed score separately from persisted precision', async () => {
  loadQuestions.mockReturnValueOnce([...questions, { questionId: 103, correctAnswer: 'three', vocabId: null }]);
  const r = await submit().send({ answers: { 101: 'one', 102: 'two' } }).expect(200);
  expect(r.body.data.score).toBe(67);
  expect(score).toHaveBeenCalledExactlyOnceWith({ score: '66.67' });
});

test('includes exactly 80 percent in strong topics and aggregates overlapping topics separately', async () => {
  const ids = [1, 2, 3, 4, 5];
  loadQuestions.mockReturnValueOnce(ids.map(id => ({ questionId: id, correctAnswer: 'yes', vocabId: 10 + id })));
  loadTopics.mockReturnValueOnce([
    ...ids.map(id => ({ vocabId: 10 + id, topicName: 'A' })),
    { vocabId: 14, topicName: 'B' }, { vocabId: 15, topicName: 'B' },
  ]);
  const r = await submit().send({ answers: { 1: 'yes', 2: 'yes', 3: 'yes', 4: 'yes', 5: 'no' } }).expect(200);
  expect(r.body.data).toMatchObject({
    score: 80, strongTopics: [{ name: 'A', accuracy: 80 }], reviewTopics: [{ name: 'B', accuracy: 50 }],
  });
});

test('accepts the maximum safe quiz ID at the validation boundary', async () => {
  loadQuestions.mockReturnValueOnce([]);
  await submit({ userId: userA }, String(Number.MAX_SAFE_INTEGER)).send(body).expect(404);
  expect(new PgDialect().sqlToQuery(loadQuestions.mock.calls[0][0]).params).toEqual([Number.MAX_SAFE_INTEGER]);
  noMutation();
});

test.each([
  ['quiz', '9007199254740992', body],
  ['question', '7', { answers: { '9007199254740992': 'one' } }],
] as const)('rejects unsafe %s IDs before reading questions', async (_, id, input) => {
  await submit({ userId: userA }, id).send(input).expect(400);
  expect(database.select).not.toHaveBeenCalled();
  noMutation();
});
