import { z } from 'zod';

export const deckUserId = z.guid();
export const resourceId = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const resourceParam = z.string().regex(/^\d+$/).transform(Number).pipe(resourceId);

export const deckParams = z.object({
  params: z.object({ id: resourceParam, vocabId: resourceParam.optional() }),
});

// Lọc danh sách bộ thẻ (theo HSK, bộ mặc định của hệ thống hoặc bộ tự tạo)
export const getDecksSchema = z.object({
  query: z.object({
    page: z.string().optional().default('1').transform(Number),
    limit: z.string().optional().default('20').transform(Number),
    hskLevel: z.string().optional().transform((val) => (val ? Number(val) : undefined)),
    isSystem: z.enum(['true', 'false']).transform(val => val === 'true').optional(),
    keyword: z.string().optional(),
  }),
});

// Tạo bộ thẻ mới
export const createDeckSchema = z.object({
  body: z.object({
    name: z.string().min(3, 'Tên bộ thẻ phải có ít nhất 3 ký tự'),
    description: z.string().optional(),
    hskLevel: z.number().int().min(1).max(9).optional(),
    isPublic: z.boolean().default(false),
  }),
});

export const updateDeckSchema = z.object({
  body: z.object({
    name: z.string().max(150).optional(),
    description: z.string().nullable().optional(),
  }),
});

// Thêm danh sách từ vựng vào bộ thẻ
export const addItemsSchema = z.object({
  body: z.object({
    vocabularyIds: z.array(resourceId).min(1, 'Vui lòng chọn ít nhất 1 từ vựng để thêm vào bộ'),
  }),
});

export type GetDecksQuery = z.infer<typeof getDecksSchema>['query'];
export type CreateDeckInput = z.infer<typeof createDeckSchema>['body'];
export type AddItemsInput = z.infer<typeof addItemsSchema>['body'];
