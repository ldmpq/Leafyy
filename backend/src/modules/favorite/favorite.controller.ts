import { AuthError, mapAuthError } from '../auth/auth.error';
import { deckUserId, resourceParam, resourceId } from '../deck/deck.validation';
import { Request, Response } from 'express';
import { FavoriteService } from './favorite.service';

export class FavoriteController {
  static async toggle(req: Request, res: Response): Promise<void> {
    try {
      const identity = deckUserId.safeParse(req.user?.userId);
      if (!identity.success) {
        const { status, body } = mapAuthError(new AuthError('access_invalid'));
        res.status(status).json(body);
        return;
      }
      const userId = identity.data;

      const vocabularyId = resourceId.or(resourceParam).safeParse(req.body?.vocabularyId);
      if (!vocabularyId.success) {
        res.status(400).json({ success: false, message: 'Thiếu vocabularyId' });
        return;
      }

      const result = await FavoriteService.toggleFavorite(userId, vocabularyId.data);
      res.status(200).json({ success: true, ...result });
    } catch {
      console.error({ event: 'favorite_toggle', status: 500, category: 'INTERNAL_SERVER_ERROR' });
      const message = 'Lỗi server';
      res.status(500).json({ success: false, message, error: message });
    }
  }

  static async getMyFavorites(req: Request, res: Response): Promise<void> {
    try {
      const identity = deckUserId.safeParse(req.user?.userId);
      if (!identity.success) {
        const { status, body } = mapAuthError(new AuthError('access_invalid'));
        res.status(status).json(body);
        return;
      }
      const userId = identity.data;

      const ids = await FavoriteService.getFavoriteIds(userId);
      res.status(200).json({ success: true, data: ids });
    } catch {
      console.error({ event: 'favorite_list', status: 500, category: 'INTERNAL_SERVER_ERROR' });
      res.status(500).json({ success: false, message: 'Lỗi server' });
    }
  }
}
