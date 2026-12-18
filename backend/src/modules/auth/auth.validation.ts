import { z } from 'zod';
import type { RequestHandler } from 'express';
import { AuthError, mapAuthError } from './auth.error';

export const registerSchema = z.object({
  email: z.string().email({ message: 'Email không đúng định dạng' }),
  password: z.string()
    .min(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
    .regex(/[A-Z]/, { message: 'Mật khẩu phải chứa ít nhất 1 chữ in hoa' })
    .regex(/[0-9]/, { message: 'Mật khẩu phải chứa ít nhất 1 chữ số' })
    .regex(/[^a-zA-Z0-9]/, { message: 'Mật khẩu phải chứa ít nhất 1 ký tự đặc biệt' }),
  displayName: z.string().min(2, { message: 'Tên hiển thị ít nhất 2 ký tự' }).optional(),
});

export const loginSchema = z.object({
  email: z.string().email({ message: 'Email không đúng định dạng' }),
  password: z.string().min(1, { message: 'Vui lòng nhập mật khẩu' }),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, { message: 'Refresh Token là bắt buộc' }),
});

export const validateRefreshToken: RequestHandler = (req, res, next) => {
  const input: unknown = req.body;
  if (refreshTokenSchema.safeParse(input).success) {
    next();
    return;
  }

  // Only an absent body or a missing/empty credential on an object is a 401.
  if (input === undefined || (
    typeof input === 'object' && input !== null && !Array.isArray(input) &&
    (!('refreshToken' in input) || input.refreshToken === undefined || input.refreshToken === '')
  )) {
    const { status, body } = mapAuthError(new AuthError('refresh_invalid'));
    res.status(status).json(body);
    return;
  }

  res.status(400).json({
    success: false,
    code: 'VALIDATION_ERROR',
    message: 'Dữ liệu đầu vào không hợp lệ',
  });
};

export const updatePasswordSchema = z.object({
  currentPassword: z.string().min(1, { message: 'Vui lòng nhập mật khẩu hiện tại' }),
  newPassword: z.string()
    .min(8, { message: 'Mật khẩu mới phải có ít nhất 8 ký tự' })
    .regex(/[A-Z]/, { message: 'Mật khẩu mới phải chứa ít nhất 1 chữ in hoa' })
    .regex(/[0-9]/, { message: 'Mật khẩu mới phải chứa ít nhất 1 chữ số' })
    .regex(/[^a-zA-Z0-9]/, { message: 'Mật khẩu mới phải chứa ít nhất 1 ký tự đặc biệt' }),
});

// Infer ra TypeScript types để dùng trong Controller
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;