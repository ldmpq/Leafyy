import { eq, and, ilike, desc, sql, or } from 'drizzle-orm';
import { db } from '../../config/database';
import { decks, deckItems, userDecks, vocabularies } from '../../shared/schema';
import { GetDecksQuery, CreateDeckInput, AddItemsInput } from './deck.validation';

export class DeckAccessError extends Error {
  constructor(readonly status: 403 | 404) {
    super(status === 404 ? 'Bộ thẻ không tồn tại.' : 'Không có quyền chỉnh sửa bộ thẻ này.');
  }
}

export function visibleDecks(userId: string) {
  return or(eq(decks.ownerId, userId), eq(decks.isPublic, true), eq(decks.isSystem, true));
}

function ownedDeck(deckId: number, userId: string) {
  return and(eq(decks.id, deckId), eq(decks.ownerId, userId), eq(decks.isSystem, false));
}

type DeckAccess = Pick<typeof decks.$inferSelect, 'ownerId' | 'isSystem' | 'isPublic'>;

function checkAccess(deck: DeckAccess | undefined, userId: string, write = false): asserts deck is DeckAccess {
  if (!deck || (deck.ownerId !== userId && !deck.isPublic && !deck.isSystem)) {
    throw new DeckAccessError(404);
  }
  if (write && (deck.ownerId !== userId || deck.isSystem !== false)) {
    throw new DeckAccessError(403);
  }
}

export class DeckService {
  static async requireAccess(deckId: number, userId: string, write = false) {
    const deck = await db.query.decks.findFirst({ where: eq(decks.id, deckId) });
    checkAccess(deck, userId, write);
  }

  /**
   * 1. LẤY DANH SÁCH BỘ THẺ
   */
  static async getDecks(params: GetDecksQuery, currentUserId: string) {
    const { page = 1, limit = 20, hskLevel, isSystem, keyword } = params;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (hskLevel) conditions.push(eq(decks.hskLevel, hskLevel));
    if (isSystem !== undefined) conditions.push(eq(decks.isSystem, isSystem));
    if (keyword) conditions.push(ilike(decks.name, `%${keyword}%`));

    conditions.push(visibleDecks(currentUserId));
    const whereClause = and(...conditions);

    const data = await db.query.decks.findMany({
      where: whereClause,
      limit,
      offset,
      orderBy: [desc(decks.createdAt)],
      with: {
        items: {
          columns: { vocabularyId: true },
        },
      },
    });

    const formattedData = data.map((deck) => ({
      ...deck,
      totalWords: deck.items.length,
      items: undefined,
    }));

    const [totalRecord] = await db
      .select({ count: sql<number>`count(${decks.id})` })
      .from(decks)
      .where(whereClause);

    const total = Number(totalRecord?.count || 0);

    return {
      data: formattedData,
      pagination: {
        page,
        limit,
        totalItems: total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * 2. LẤY CHI TIẾT BỘ THẺ + TỪ VỰNG BÊN TRONG
   */
  static async getDeckById(deckId: number, userId: string) {
    const deck = await db.query.decks.findFirst({
      where: eq(decks.id, deckId),
      with: {
        items: {
          orderBy: (items, { asc }) => [asc(items.displayOrder)],
          with: {
            vocabulary: {
              with: { 
                audioMedia: true,
                meanings: { limit: 1, orderBy: (meanings, { asc }) => [asc(meanings.displayOrder)] },
                vocabularyCharacters: {
                  orderBy: (vc, { asc }) => [asc(vc.position)],
                  with: { character: true },
                },
              },
            },
          },
        },
      },
    });

    checkAccess(deck, userId);

    const wordList = deck.items.map((item) => ({
      id: item.vocabulary.id,
      simplified: item.vocabulary.simplified,
      pinyin: item.vocabulary.pinyin,
      audioUrl: item.vocabulary.audioMedia?.url,
      meaning: item.vocabulary.meanings.length > 0 ? item.vocabulary.meanings[0].meaning : 'Chưa cập nhật',
      components: item.vocabulary.vocabularyCharacters.map((vc) => ({
        ch: vc.character.hanzi,
        py: vc.character.pinyin || '',
        meaning: vc.character.radicalMeaning || 'Thành phần',
      })),
    }));

    return { ...deck, totalWords: wordList.length, vocabularies: wordList, items: undefined };
  }

  /**
   * 3. TẠO BỘ THẺ MỚI
   */
  static async createDeck(input: CreateDeckInput, userId: string) {
    const [newDeck] = await db
      .insert(decks)
      .values({
        ...input,
        isSystem: false,
        ownerId: userId,
      })
      .returning();

    return newDeck;
  }

  /**
   * 4. THÊM TỪ VỰNG VÀO BỘ THẺ
   */
  static async addItemsToDeck(deckId: number, input: AddItemsInput, userId: string) {
    const { vocabularyIds } = input;

    await this.requireAccess(deckId, userId, true);

    // Tạo mảng data để Bulk Insert
    const insertData = vocabularyIds.map(vocabId => ({
      deckId,
      vocabularyId: vocabId,
    }));

    // Nếu từ đó đã tồn tại trong bộ (bị trùng Composite Key), nó sẽ tự động bỏ qua (onConflictDoNothing).
    await db.insert(deckItems)
      .values(insertData)
      .onConflictDoNothing();

    return this.getDeckById(deckId, userId);
  }

  /**
   * 5. XÓA TỪ VỰNG KHỎI BỘ THẺ
   */
  static async removeItemFromDeck(deckId: number, vocabularyId: number, userId: string) {
    // Kiểm tra bộ thẻ có tồn tại và user có quyền không
    await this.requireAccess(deckId, userId, true);

    // Xóa từ vựng khỏi bộ thẻ
    await db.delete(deckItems)
      .where(and(eq(deckItems.deckId, deckId), eq(deckItems.vocabularyId, vocabularyId)));

    return true;
  }

  /**
   * 6. USER BẤM "BẮT ĐẦU HỌC" BỘ THẺ NÀY (TRACKING PROGRESS)
   */
  static async startStudyDeck(deckId: number, userId: string) {
    await this.requireAccess(deckId, userId);

    const existingProgress = await db.query.userDecks.findFirst({
      where: and(eq(userDecks.userId, userId), eq(userDecks.deckId, deckId)),
    });

    if (existingProgress) {
      return { message: 'Bạn đang theo học bộ thẻ này rồi!', progress: existingProgress };
    }

    const [newProgress] = await db
      .insert(userDecks)
      .values({
        userId,
        deckId,
        isActive: true,
      })
      .returning();

    return { message: 'Bắt đầu hành trình chinh phục bộ thẻ thành công! 🚀', progress: newProgress };
  }

  /**
   * 7. CẬP NHẬT BỘ THẺ
   */
  static async updateDeck(deckId: number, input: { name?: string; description?: string | null }, userId: string) {
    await this.requireAccess(deckId, userId, true);

    await db.update(decks).set({
      name: input.name,
      description: input.description,
      updatedAt: new Date(),
    }).where(ownedDeck(deckId, userId));

    return true;
  }

  /**
   * 4. XÓA BỘ THẺ
   */
  static async deleteDeck(deckId: number, userId: string) {
    await this.requireAccess(deckId, userId, true);
    await db.delete(decks).where(ownedDeck(deckId, userId));
    return true;
  }
}
