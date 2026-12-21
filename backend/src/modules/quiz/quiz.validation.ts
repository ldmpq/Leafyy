import { z } from 'zod';

const numericId = z.string().regex(/^[1-9]\d*$/).refine(id => Number.isSafeInteger(Number(id)));

export const quizUserId = z.guid();

export const quizSubmission = z.object({
  quizId: numericId.transform(Number),
  body: z.object({
    answers: z.record(numericId, z.string()),
    timeSpent: z.number().nonnegative().optional(),
  }),
});
