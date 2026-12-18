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

test('uses the synthetic environment without calling dotenv', async () => {
  const { env } = await import('../../src/config/env.js');
  expect(env.NODE_ENV).toBe('test');
  expect(env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET).toBe(true);
});

test('replaces the database export with the test double', async () => {
  const { db } = await import('../../src/config/database.js');
  expect(db.query.users.findFirst).toBe(database.query.users.findFirst);
});

test('imports the real JWT utility without initializing services', async () => {
  const utility = await import('../../src/modules/auth/auth.utility.js');
  expect(utility.generateTokens).toBeTypeOf('function');
  expect(utility.verifyAccessToken).toBeTypeOf('function');
});

test('imports the real AuthService without database operations', async () => {
  const { AuthService } = await import('../../src/modules/auth/auth.service.js');
  expect(AuthService.refreshToken).toBeTypeOf('function');
  expect(database.query.users.findFirst).not.toHaveBeenCalled();
  expect(database.query.userStreaks.findFirst).not.toHaveBeenCalled();
  expect(database.update).not.toHaveBeenCalled();
  expect(database.transaction).not.toHaveBeenCalled();
});

test('allows a local stub and leaves call history for the reset check', () => {
  const find = database.query.users.findFirst;
  find.mockReturnValue(null);
  expect(find()).toBeNull();
  expect(find).toHaveBeenCalledTimes(1);
});

test('resets calls and rejects unconfigured database operations', () => {
  const find = database.query.users.findFirst;
  expect(find).not.toHaveBeenCalled();
  expect(() => find()).toThrow('Unexpected database operation: query.users.findFirst');
  expect(() => database.query.userStreaks.findFirst()).toThrow('query.userStreaks.findFirst');
  expect(() => database.update()).toThrow('Unexpected database operation: update');
  expect(() => database.transaction()).toThrow('Unexpected database operation: transaction');
});
