import jwt from 'jsonwebtoken';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { testEnv } from '../fixtures/env.fixture';
import { createDatabaseMock } from '../helpers/database.mock';
import { AuthError } from '../../src/modules/auth/auth.error';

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

test('issues an access token with the fixture lifetime and identity', () => {
  const { accessToken } = utility.generateTokens(identity);
  const claims = jwt.verify(accessToken, testEnv.JWT_ACCESS_SECRET) as jwt.JwtPayload;
  expect(claims.exp! - claims.iat!).toBe(300);
  expect(utility.verifyAccessToken(accessToken)).toEqual({ ...identity, iat: claims.iat, exp: claims.exp });
});

test('verifies a generated refresh token and issues tokens for the mock user', async () => {
  const { refreshToken } = utility.generateTokens(identity);
  const claims = jwt.verify(refreshToken, testEnv.JWT_REFRESH_SECRET) as jwt.JwtPayload;
  expect(claims).toMatchObject(identity);
  expect(claims.exp! - claims.iat!).toBe(3600);
  const user = { id: identity.userId, email: 'updated@example.test' };
  findUser.mockResolvedValueOnce(user);
  const renewed = await service.refreshToken(refreshToken);
  expect(findUser).toHaveBeenCalledTimes(1);
  const updated = { userId: user.id, email: user.email };
  expect(utility.verifyAccessToken(renewed.accessToken)).toMatchObject(updated);
  expect(jwt.verify(renewed.refreshToken, testEnv.JWT_REFRESH_SECRET)).toMatchObject(updated);
});

const invalidCases = [
  ['expired', (key: string) => jwt.sign({ ...identity, exp: 1 }, key)],
  ['wrong signature', () => jwt.sign(identity, 'unrelated-test-key')],
  ['malformed', () => 'malformed'],
] as const;

test.each(invalidCases)('returns null for %s access tokens', (_, makeToken) => {
  expect(utility.verifyAccessToken(makeToken(testEnv.JWT_ACCESS_SECRET))).toBeNull();
});

test.each(invalidCases)('rejects %s refresh tokens before user lookup', async (reason, makeToken) => {
  const kind = reason === 'expired' ? 'refresh_expired' : 'refresh_invalid';
  await expect(service.refreshToken(makeToken(testEnv.JWT_REFRESH_SECRET))).rejects.toSatisfy(
    (error: unknown) => error instanceof AuthError && error.kind === kind,
  );
  expect(findUser).not.toHaveBeenCalled();
});

test('rejects both token types when used in the opposite role', async () => {
  const { accessToken, refreshToken } = utility.generateTokens(identity);
  expect(utility.verifyAccessToken(refreshToken)).toBeNull();
  await expect(service.refreshToken(accessToken)).rejects.toSatisfy(
    (error: unknown) => error instanceof AuthError && error.kind === 'refresh_invalid',
  );
  expect(findUser).not.toHaveBeenCalled();
});

test('classifies a lookup failure as an internal error', async () => {
  findUser.mockRejectedValueOnce(new Error('Synthetic lookup failure'));
  const { refreshToken } = utility.generateTokens(identity);
  await expect(service.refreshToken(refreshToken)).rejects.toSatisfy(
    (error: unknown) => error instanceof AuthError && error.kind === 'internal_error',
  );
  expect(findUser).toHaveBeenCalledTimes(1);
});

function inactiveToken() {
  return jwt.sign({ ...identity, nbf: 4102444800 }, testEnv.JWT_ACCESS_SECRET);
}

function withVerifierError(error: Error, check: (token: string) => void) {
  const { accessToken } = utility.generateTokens(identity);
  const spy = vi.spyOn(jwt, 'verify').mockImplementationOnce(() => { throw error; });
  try {
    check(accessToken);
    expect(spy.mock.calls.length).toBe(1);
  } finally {
    spy.mockRestore();
  }
}

test('JWT-01 preserves the verified access payload', () => {
  const { accessToken } = utility.generateTokens(identity);
  const payload = jwt.verify(accessToken, testEnv.JWT_ACCESS_SECRET);
  expect(utility.verifyAccessTokenDetailed(accessToken)).toStrictEqual({ status: 'valid', payload });
});

test('JWT-02 distinguishes expiration', () => {
  const token = jwt.sign({ ...identity, exp: 1 }, testEnv.JWT_ACCESS_SECRET);
  expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'expired' });
});

test('JWT-03 rejects an invalid signature', () => {
  const token = jwt.sign(identity, 'unrelated-test-key');
  expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'invalid' });
});

test('JWT-04 rejects a malformed token', () => {
  expect(utility.verifyAccessTokenDetailed('malformed')).toStrictEqual({ status: 'invalid' });
});

test('JWT-05 distinguishes a future not-before claim', () => {
  expect(utility.verifyAccessTokenDetailed(inactiveToken())).toStrictEqual({ status: 'not_active' });
});

test('JWT-06 rejects a refresh token in the access role', () => {
  const { refreshToken } = utility.generateTokens(identity);
  expect(utility.verifyAccessTokenDetailed(refreshToken)).toStrictEqual({ status: 'invalid' });
});

test('JWT-07 treats an unexpected verifier exception as internal', () => {
  withVerifierError(new Error('Synthetic verification failure'), token => {
    expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'internal_error' });
  });
});

test('JWT-08 treats unusable verifier key material as internal', () => {
  // jsonwebtoken 9.0.3 verify.js:127 concerns verifier configuration, unlike invalid signature at :171.
  const error = new jwt.JsonWebTokenError('secretOrPublicKey is not valid key material');
  withVerifierError(error, token => {
    expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'internal_error' });
  });
});

test('JWT-09 prioritizes signature rejection over expiration', () => {
  const token = jwt.sign({ ...identity, exp: 1 }, 'unrelated-test-key');
  expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'invalid' });
});

test('JWT-10 preserves signed payloads without application claims', () => {
  const payload = { sub: 'fixture-subject' };
  const token = jwt.sign(payload, testEnv.JWT_ACCESS_SECRET, { noTimestamp: true });
  expect(utility.verifyAccessToken(token)).toStrictEqual(payload);
  expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'valid', payload });
});

test('JWT-11 legacy verifier returns null for inactive tokens', () => {
  expect(utility.verifyAccessToken(inactiveToken())).toBeNull();
});

test('JWT-12 legacy verifier returns null on internal errors', () => {
  withVerifierError(new Error('Synthetic verification failure'), token => {
    expect(utility.verifyAccessToken(token)).toBeNull();
  });
});

// Sign raw text so jws parses the exact JSON input under typ JWT.
function signedJsonFixture(raw: '{' | 'null') {
  return jwt.sign(raw, testEnv.JWT_ACCESS_SECRET, { header: { alg: 'HS256', typ: 'JWT' } });
}

test('B2-D01 rejects malformed JSON that triggers a decode SyntaxError', () => {
  const token = signedJsonFixture('{');
  expect(() => jwt.verify(token, testEnv.JWT_ACCESS_SECRET)).toThrow(SyntaxError);
  expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'invalid' });
});

test('B2-D02 keeps an unrelated SyntaxError on a valid token internal', () => {
  withVerifierError(new SyntaxError('Synthetic verifier failure'), token => {
    expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'internal_error' });
  });
});

test('B2-D03 rejects signed JSON null that triggers a verifier TypeError', () => {
  const token = signedJsonFixture('null');
  expect(() => jwt.verify(token, testEnv.JWT_ACCESS_SECRET)).toThrow(TypeError);
  expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'invalid' });
});

test('B2-D04 keeps an unrelated TypeError on a valid token internal', () => {
  withVerifierError(new TypeError('Synthetic verifier failure'), token => {
    expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'internal_error' });
  });
});

test('B2-D05 treats a missing verification key as a configuration failure', () => {
  // jsonwebtoken 9.0.3 verify.js:113, signed token with no verification key.
  const error = new jwt.JsonWebTokenError('secret or public key must be provided');
  withVerifierError(error, token => {
    expect(utility.verifyAccessTokenDetailed(token)).toStrictEqual({ status: 'internal_error' });
  });
});
