import { Request, Response } from 'express';
import { AccountRejection, AuthService } from './auth.service';
import { mapAuthError } from './auth.error';
import { RegisterInput, LoginInput, RefreshTokenInput, UpdatePasswordInput } from './auth.validation';

export class AuthController {
  static async register(req: Request<{}, {}, RegisterInput>, res: Response): Promise<void> {
    try {
      const result = await AuthService.register(req.body);
      res.status(201).json({
        success: true,
        message: 'Đăng ký tài khoản thành công! 🎉',
        data: result,
      });
    } catch (error) {
      if (error instanceof AccountRejection && error.kind === 'EMAIL_EXISTS') {
        res.status(400).json({ success: false, message: 'Email này đã được đăng ký trong hệ thống!' });
        return;
      }
      throw error;
    }
  }

  static async login(req: Request<{}, {}, LoginInput>, res: Response): Promise<void> {
    try {
      const result = await AuthService.login(req.body);
      res.status(200).json({
        success: true,
        message: 'Đăng nhập thành công!',
        data: result,
      });
    } catch (error) {
      if (error instanceof AccountRejection && error.kind === 'INVALID_CREDENTIALS') {
        res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác!' });
        return;
      }
      throw error;
    }
  }

  static async refreshToken(req: Request<{}, {}, RefreshTokenInput>, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const result = await AuthService.refreshToken(refreshToken);
      res.status(200).json({
        success: true,
        message: 'Cấp lại token mới thành công!',
        data: result,
      });
    } catch (error: unknown) {
      const { status, body } = mapAuthError(error);
      res.status(status).json(body);
    }
  }

  static async getMe(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    
    try {
      const userProfile = await AuthService.getMe(userId);
      res.status(200).json({
        success: true,
        data: userProfile,
      });
    } catch (error) {
      if (error instanceof AccountRejection && error.kind === 'USER_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy thông tin người dùng.' });
        return;
      }
      throw error;
    }
  }

  static async updatePassword(req: Request<{}, {}, UpdatePasswordInput>, res: Response): Promise<void> {
    const userId = req.user!.userId; // Lấy userId từ middleware authenticateJwt
    
    try {
      await AuthService.updatePassword(userId, req.body);
      res.status(200).json({
        success: true,
        message: 'Cập nhật mật khẩu thành công!',
      });
    } catch (error) {
      if (error instanceof AccountRejection && error.kind === 'INVALID_PASSWORD') {
        res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác!' });
        return;
      }
      throw error;
    }
  }

  static async setupProfile(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;
    
    try {
      const { currentHskLevel, targetHskLevel, learningGoals, dailyGoal } = req.body;
      const parsedGoals = Array.isArray(learningGoals) ? (learningGoals as string[]) : [];
      
      await AuthService.setupProfile(
        userId, 
        currentHskLevel, 
        targetHskLevel, 
        parsedGoals, 
        dailyGoal
      );
      
      res.status(200).json({
        success: true,
        message: 'Thiết lập hành trình học tập thành công!',
      });
    } catch (error) {
      const missing = error instanceof AccountRejection && error.kind === 'USER_NOT_FOUND';
      console.error({
        event: 'auth_setup_profile',
        status: missing ? 404 : 500,
        category: missing ? 'USER_NOT_FOUND' : 'INTERNAL_SERVER_ERROR',
      });
      if (missing) {
        res.status(404).json({ success: false, message: 'Không tìm thấy thông tin người dùng.' });
        return;
      }
      res.status(500).json({ success: false, message: 'Lỗi hệ thống khi lưu cài đặt' });
    }
  }
}