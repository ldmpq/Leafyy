import { Request, Response, NextFunction } from 'express';
import { verifyAccessTokenDetailed, TokenPayload } from '../../modules/auth/auth.utility';
import { AuthError, mapAuthError } from '../../modules/auth/auth.error';

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

const verificationErrors = {
  invalid: 'access_invalid',
  not_active: 'access_not_active',
  expired: 'access_expired',
  internal_error: 'internal_error',
} as const;

export const authenticateJwt = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const { status, body } = mapAuthError(new AuthError('access_missing'));
    res.status(status).json(body);
    return;
  }

  const token = authHeader.split(' ')[1];
  const result = verifyAccessTokenDetailed(token);

  // Preserve the legacy rejection of falsy payloads without adding claim validation.
  if (result.status !== 'valid' || !result.payload) {
    const kind = result.status === 'valid' ? 'access_invalid' : verificationErrors[result.status];
    const { status, body } = mapAuthError(new AuthError(kind));
    res.status(status).json(body);
    return;
  }

  req.user = result.payload as TokenPayload;
  next();
};