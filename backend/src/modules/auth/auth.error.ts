export type AuthErrorKind =
  | 'access_missing'
  | 'access_invalid'
  | 'access_expired'
  | 'access_not_active'
  | 'refresh_invalid'
  | 'refresh_expired'
  | 'refresh_not_active'
  | 'refresh_user_missing'
  | 'service_unavailable'
  | 'internal_error';

export class AuthError extends Error {
  readonly #kind: AuthErrorKind;

  constructor(kind: AuthErrorKind) {
    super('Authentication error');
    this.name = 'AuthError';
    this.#kind = kind;
  }

  get kind(): AuthErrorKind {
    return this.#kind;
  }

  static kindOf(error: unknown): AuthErrorKind {
    return typeof error === 'object' && error !== null && #kind in error
      ? error.#kind
      : 'internal_error';
  }
}

type AuthResponse = {
  status: number;
  body: { success: false; code?: string; message: string };
};

export function mapAuthError(error: unknown): AuthResponse {
  const kind = AuthError.kindOf(error);
  const invalidMessage = 'Token không hợp lệ hoặc đã hết hạn';

  switch (kind) {
    case 'access_missing':
      return {
        status: 401,
        body: { success: false, code: 'TOKEN_MISSING', message: 'Truy cập bị từ chối: Thiếu Access Token' },
      };
    case 'access_invalid':
    case 'access_not_active':
      return { status: 401, body: { success: false, code: 'TOKEN_INVALID', message: invalidMessage } };
    case 'access_expired':
      // M1 keeps the legacy response until clients can refresh safely.
      return { status: 401, body: { success: false, message: invalidMessage } };
    case 'refresh_invalid':
    case 'refresh_expired':
    case 'refresh_not_active':
    case 'refresh_user_missing':
      return {
        status: 401,
        body: {
          success: false,
          code: 'REFRESH_TOKEN_INVALID',
          message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
        },
      };
    case 'service_unavailable':
      return {
        status: 503,
        body: {
          success: false,
          code: 'AUTH_SERVICE_UNAVAILABLE',
          message: 'Dịch vụ xác thực tạm thời không khả dụng.',
        },
      };
    case 'internal_error':
      break;
    default:
      kind satisfies never;
  }

  return {
    status: 500,
    body: { success: false, code: 'INTERNAL_SERVER_ERROR', message: 'Đã xảy ra lỗi hệ thống.' },
  };
}
