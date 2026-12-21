import { AuthError, mapAuthError } from '../auth/auth.error';
import { deckUserId, resourceParam } from '../deck/deck.validation';
import { Request, Response } from 'express';
import { eq, sql, and } from 'drizzle-orm';
import { db } from '../../config/database';
import { decks, deckItems, userVocabularyProgress } from '../../shared/schema';

import { visibleDecks } from '../deck/deck.service';

export const getLibraryDecks = async (req: Request, res: Response): Promise<void> => {
  try {
    const identity = deckUserId.safeParse(req.user?.userId);
    if (!identity.success) {
      const { status, body } = mapAuthError(new AuthError('access_invalid'));
      res.status(status).json(body);
      return;
    }
    const userId = identity.data;

    const allDecks = await db
      .select({
        id: decks.id,
        level: decks.hskLevel,
        title: decks.name, 
        words: sql<number>`count(distinct ${deckItems.vocabularyId})::int`, 
        learnedWords: sql<number>`count(distinct case when ${userVocabularyProgress.status} != 'new' then ${deckItems.vocabularyId} else null end)::int`,
      })
      .from(decks)
      .leftJoin(deckItems, eq(decks.id, deckItems.deckId))
      .leftJoin(
        userVocabularyProgress,
        and(
          eq(deckItems.vocabularyId, userVocabularyProgress.vocabularyId),
          eq(userVocabularyProgress.userId, userId)
        )
      )
      .where(visibleDecks(userId))
      .groupBy(decks.id);

    const formattedDecks = allDecks.map(deck => {
      const totalWords = Number(deck.words) || 0;
      const learned = Number(deck.learnedWords) || 0;
      const progress = totalWords > 0 ? Math.round((learned / totalWords) * 100) : 0;

      return {
        id: deck.id,
        level: deck.level,
        title: deck.title,
        words: totalWords,
        progress: progress,
      };
    });

    res.status(200).json({
      success: true,
      data: formattedDecks,
    });
  } catch {
    res.status(500).json({
      success: false,
      message: 'Không thể tải dữ liệu thư viện từ Database',
    });
  }
};

export const getDeckDetails = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const deckId = resourceParam.safeParse(req.params.id);
    const identity = deckUserId.safeParse(req.user?.userId);
    if (!identity.success) {
      const { status, body } = mapAuthError(new AuthError('access_invalid'));
      res.status(status).json(body);
      return;
    }
    const userId = identity.data;

    if (!deckId.success) {
      res.status(400).json({ success: false, message: 'ID bộ thẻ không hợp lệ' });
      return;
    }

    // 1. Lấy thông tin cơ bản & Tính toán thống kê
    const [deckInfo] = await db.select({
        deck: decks,
        totalWords: sql<number>`count(distinct ${deckItems.vocabularyId})::int`,
        mastered: sql<number>`count(distinct case when ${userVocabularyProgress.status} = 'mastered' then ${deckItems.vocabularyId} else null end)::int`,
        learning: sql<number>`count(distinct case when ${userVocabularyProgress.status} in ('learning', 'reviewing') then ${deckItems.vocabularyId} else null end)::int`,
    })
    .from(decks)
    .leftJoin(deckItems, eq(decks.id, deckItems.deckId))
    .leftJoin(
      userVocabularyProgress, 
      and(
        eq(deckItems.vocabularyId, userVocabularyProgress.vocabularyId),
        eq(userVocabularyProgress.userId, userId)
      )
    )
    .where(and(visibleDecks(userId), eq(decks.id, deckId.data)))
    .groupBy(decks.id);
    
    if (!deckInfo || !deckInfo.deck) {
      res.status(404).json({ success: false, message: 'Không tìm thấy bộ thẻ' });
      return;
    }

    // Đóng gói số liệu thật
    const total = Number(deckInfo.totalWords) || 0;
    const learned = Number(deckInfo.mastered) + Number(deckInfo.learning);
    const progressPercent = total > 0 ? Math.round((learned / total) * 100) : 0;

    const finalDeckInfo = {
        ...deckInfo.deck,
        stats: {
            total,
            mastered: Number(deckInfo.mastered) || 0,
            learning: Number(deckInfo.learning) || 0,
            progressPercent
        }
    };

    // 2. Dùng Relational Query để tự động lấy từ vựng và 1 nghĩa đầu tiên
    const deckItemsData = await db.query.deckItems.findMany({
      where: eq(deckItems.deckId, deckId.data),
      orderBy: (items, { asc }) => [asc(items.displayOrder)], 
      with: {
        vocabulary: {
          with: {
            meanings: {
              limit: 1, 
              orderBy: (meanings, { asc }) => [asc(meanings.displayOrder)],
            }
          }
        }
      }
    });

    // 3. Format lại data trả về
    const formattedWords = deckItemsData.map(item => ({
      id: item.vocabulary.id,
      simplified: item.vocabulary.simplified,
      pinyin: item.vocabulary.pinyin,
      meaning: item.vocabulary.meanings.length > 0 ? item.vocabulary.meanings[0].meaning : 'Chưa cập nhật',
    }));

    res.status(200).json({
      success: true,
      data: {
        deck: finalDeckInfo,
        words: formattedWords
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Lỗi server khi tải chi tiết bộ thẻ' });
  }
};
