import { expect, test, vi } from 'vitest';
import { AuthError, mapAuthError } from '../../src/modules/auth/auth.error';

vi.mock('../../src/config/env', () => { throw new Error('Unexpected environment import'); });
vi.mock('../../src/config/database', () => { throw new Error('Unexpected database import'); });
vi.mock('../../src/server', () => { throw new Error('Unexpected server import'); });

const refreshKinds = [
  'refresh_invalid', 'refresh_expired', 'refresh_not_active', 'refresh_user_missing',
] as const;

const internal = {
  status: 500,
  body: { success: false, code: 'INTERNAL_SERVER_ERROR', message: 'Đã xảy ra lỗi hệ thống.' },
};

test('E01 preserves internal refresh kinds and returns one public rejection', () => {
  for (const kind of refreshKinds) {
    const error = new AuthError(kind);
    expect(error).toBeInstanceOf(Error);
    expect(error.kind).toBe(kind);
    expect(mapAuthError(error)).toStrictEqual({
      status: 401,
      body: {
        success: false,
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
      },
    });
  }
});

test('E02 maps an unexpected exception to a sanitized internal failure', () => {
  expect(mapAuthError(new Error('Synthetic unexpected exception'))).toStrictEqual(internal);
});

test('E03 excludes synthetic exception details from the entire public response', () => {
  const marker = 'synthetic-private-detail';
  const error = Object.assign(new Error(marker), { detail: marker });
  const response = mapAuthError(error);
  expect(JSON.stringify(response)).not.toContain(marker);
  expect(response).toStrictEqual(internal);
});

test('E04 reserves 503 for explicitly typed temporary unavailability', () => {
  const unavailable = new AuthError('service_unavailable');
  expect(unavailable.kind).toBe('service_unavailable');
  expect(mapAuthError(unavailable)).toStrictEqual({
    status: 503,
    body: {
      success: false,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Dịch vụ xác thực tạm thời không khả dụng.',
    },
  });
  expect(mapAuthError(new AuthError('internal_error'))).toStrictEqual(internal);
  expect(mapAuthError(Object.assign(new Error(), { status: 503, kind: unavailable.kind })))
    .toStrictEqual(internal);
});

test('E05 keeps the legacy 401 response for expired access tokens in M1', () => {
  expect(mapAuthError(new AuthError('access_expired'))).toStrictEqual({
    status: 401,
    body: { success: false, message: 'Token không hợp lệ hoặc đã hết hạn' },
  });
});

test('E06 ignores a business error prefix on an untyped exception', () => {
  const error = new Error('INVALID_REFRESH_TOKEN: synthetic unrelated failure');
  expect(mapAuthError(error)).toStrictEqual(internal);
});
