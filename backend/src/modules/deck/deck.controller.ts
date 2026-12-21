import { Request, Response } from 'express';
import { DeckAccessError, DeckService } from './deck.service';
import { getDecksSchema, createDeckSchema, CreateDeckInput, AddItemsInput } from './deck.validation';

function handleDeckError(error: unknown, res: Response) {
  if (!(error instanceof DeckAccessError)) throw error;
  res.status(error.status).json({ success: false, message: error.message });
}

export class DeckController {
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const query = getDecksSchema.shape.query.parse(req.query);
      const userId = req.user!.userId;
      const result = await DeckService.getDecks(query, userId);
      res.status(200).json({ success: true, ...result });
    } catch (error: any) {
      throw error;
    }
  }

  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      const result = await DeckService.getDeckById(id, req.user!.userId);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      handleDeckError(error, res);
    }
  }

  static async create(req: Request<{}, {}, CreateDeckInput>, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const result = await DeckService.createDeck(createDeckSchema.shape.body.parse(req.body), userId);
      res.status(201).json({ success: true, message: 'Tạo bộ thẻ mới thành công! 🎉', data: result });
    } catch (error: any) {
      throw error;
    }
  }

  static async addItems(req: Request<{ id: string }, {}, AddItemsInput>, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      const result = await DeckService.addItemsToDeck(id, req.body, req.user!.userId);
      res.status(200).json({ success: true, message: 'Đã thêm từ vựng vào bộ thẻ!', data: result });
    } catch (error) {
      handleDeckError(error, res);
    }
  }

  static async removeItem(req: Request, res: Response): Promise<void> {
    try {
      const deckId = Number(req.params.id);
      const vocabId = Number(req.params.vocabId);
      const userId = req.user!.userId;
      
      await DeckService.removeItemFromDeck(deckId, vocabId, userId);
      res.status(200).json({ success: true, message: 'Đã xóa từ vựng khỏi bộ thẻ.' });
    } catch (error) {
      handleDeckError(error, res);
    }
  }

  static async startStudy(req: Request<{ id: string }>, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      const userId = req.user!.userId;
      const result = await DeckService.startStudyDeck(id, userId);
      res.status(200).json({ success: true, ...result });
    } catch (error) {
      handleDeckError(error, res);
    }
  }

  static async updateDeck(req: Request, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      const userId = req.user!.userId;
      const result = await DeckService.updateDeck(id, req.body, userId);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      handleDeckError(error, res);
    }
  }

  static async deleteDeck(req: Request, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      const userId = req.user!.userId;
      await DeckService.deleteDeck(id, userId);
      res.status(200).json({ success: true, message: 'Đã xóa bộ thẻ' });
    } catch (error) {
      handleDeckError(error, res);
    }
  }
}
