import jwt from 'jsonwebtoken';
import { env } from '../../config/env';

export interface TokenPayload {
  userId: string;
  email: string;
}

export const generateTokens = (payload: TokenPayload) => {
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as any,
  });

  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as any,
  });

  return { accessToken, refreshToken };
};

export type AccessTokenVerificationResult =
  | { status: 'valid'; payload: jwt.JwtPayload | string }
  | { status: 'expired' }
  | { status: 'invalid' }
  | { status: 'not_active' }
  | { status: 'internal_error' };

// Only credential errors from jsonwebtoken 9.0.3 verify.js. Recheck on upgrade:
// key/configuration failures share this error class, and messages can change.
const invalidTokenMessages = new Set([
  'jwt must be provided',
  'jwt must be a string',
  'jwt malformed',
  'invalid token',
  'jwt signature is required',
  'invalid algorithm',
  'invalid signature',
  'invalid nbf value',
  'invalid exp value',
]);

// Diagnose rejected input only. Unverified data must never establish identity or expiry.
function hasMalformedPayload(token: string, error: unknown): boolean {
  if (!(error instanceof SyntaxError || error instanceof TypeError)) return false;

  try {
    const decoded = jwt.decode(token, { complete: true });
    // jsonwebtoken 9.0.3 reads nbf on the payload, which throws for JSON null.
    return error instanceof TypeError && decoded?.payload === null;
  } catch (decodeError: unknown) {
    return error instanceof SyntaxError && decodeError instanceof SyntaxError;
  }
}

type VerificationFailure = Exclude<AccessTokenVerificationResult, { status: 'valid' }>['status'];

export function classifyJwtError(token: string, error: unknown): VerificationFailure {
  if (error instanceof jwt.TokenExpiredError) return 'expired';
  if (error instanceof jwt.NotBeforeError) return 'not_active';
  if (error instanceof jwt.JsonWebTokenError && invalidTokenMessages.has(error.message)) {
    return 'invalid';
  }
  return hasMalformedPayload(token, error) ? 'invalid' : 'internal_error';
}

export const verifyAccessTokenDetailed = (token: string): AccessTokenVerificationResult => {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    return { status: 'valid', payload };
  } catch (error: unknown) {
    return { status: classifyJwtError(token, error) };
  }
};

export const verifyAccessToken = (token: string): TokenPayload | null => {
  const result = verifyAccessTokenDetailed(token);
  return result.status === 'valid' ? (result.payload as TokenPayload) : null;
};
