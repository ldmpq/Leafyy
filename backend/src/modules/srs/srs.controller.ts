import { AuthError, mapAuthError } from '../auth/auth.error';
import { deckUserId, resourceParam, resourceId } from '../deck/deck.validation';
import { Request, Response } from 'express';
import { SessionRejection, SrsService } from './srs.service';
import { EndSessionInput, SubmitReviewInput } from './srs.validation';

import { DeckAccessError } from '../deck/deck.service';

export class SrsController {
  static async submitReview(req: Request<{}, {}, SubmitReviewInput>, res: Response): Promise<void> {
    try {
      const identity = deckUserId.safeParse(req.user?.userId);
      if (!identity.success) {
        const { status, body } = mapAuthError(new AuthError('access_invalid'));
        res.status(status).json(body);
        return;
      }
      const userId = identity.data;
      const { vocabularyId, quality } = req.body;
      const result = await SrsService.submitReview(userId, vocabularyId, quality);
      res.status(200).json({ success: true, ...result });
    } catch (error: any) {
      throw error;
    }
  }

  static async startSession(req: Request<{ deckId: string }>, res: Response): Promise<void> {
    try {
      const identity = deckUserId.safeParse(req.user?.userId);
      if (!identity.success) {
        const { status, body } = mapAuthError(new AuthError('access_invalid'));
        res.status(status).json(body);
        return;
      }
      const userId = identity.data;
      const deckId = resourceParam.safeParse(req.params.deckId);
      if (!deckId.success) {
        res.status(400).json({ success: false, message: 'ID bộ thẻ không hợp lệ' });
        return;
      }

      const result = await SrsService.startStudySession(userId, deckId.data);
      
      res.status(200).json({
        success: true,
        message: result.totalCards === 0 
          ? 'Tuyệt vời! Bạn đã hoàn thành tất cả thẻ cần học hôm nay.' 
          : 'Sẵn sàng! Phiên học đã được bắt đầu.',
        data: result,
      });
    } catch (error) {
      if (error instanceof DeckAccessError) {
        res.status(error.status).json({ success: false, message: error.message });
        return;
      }
      throw error;
    }
  }

  static async endSession(req: Request<{ sessionId: string }, {}, EndSessionInput>, res: Response): Promise<void> {
    try {
      const identity = deckUserId.safeParse(req.user?.userId);
      if (!identity.success) {
        const { status, body } = mapAuthError(new AuthError('access_invalid'));
        res.status(status).json(body);
        return;
      }
      const userId = identity.data;
      const sessionId = resourceParam.safeParse(req.params.sessionId);
      if (!sessionId.success) {
        res.status(400).json({ success: false, message: 'ID phiên học không hợp lệ' });
        return;
      }

      if (req.body.logs?.some(log => !resourceId.safeParse(log.vocabularyId).success)) {
        res.status(400).json({ success: false, message: 'ID từ vựng không hợp lệ' });
        return;
      }
      const result = await SrsService.endStudySession(userId, sessionId.data, req.body);
      
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      if (error instanceof SessionRejection && error.kind === 'SESSION_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy phiên học này.' });
        return;
      }
      if (error instanceof SessionRejection && error.kind === 'SESSION_ENDED') {
        res.status(400).json({ success: false, message: 'Phiên học này đã được kết thúc trước đó.' });
        return;
      }
      throw error;
    }
  }
}
