import { Request, Response } from 'express';
import { eq, and, sql, gte, lt, desc, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../config/database';
import { users, userStreaks, userVocabularyProgress, reviewLogs, quizzes, quizAttempts, studySessions, vocabularies } from '../../shared/schema';

export const getDashboardData = async (req: Request, res: Response): Promise<void> => {
  try {
    const identity = z.guid().safeParse(req.user?.userId);

    if (!identity.success) {
      res.status(401).json({ success: false, message: 'Unauthorized access' });
      return;
    }

    const userId = identity.data;
    const now = new Date();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const dayMs = 86400000;
    const yesterday = new Date(today - 1);
    const reviewDate = sql<string>`TO_CHAR(${reviewLogs.reviewedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;

    const [
      userRecordArr,
      [reviews],
      streakRecordArr,
      hsk,
      upcomingQuizArr,
      heatmapLogs,
      srsStatsResult,
      [sessions],
      [quiz]
    ] = await Promise.all([
      // QUERY 1: User & Daily Goal
      db.select({ displayName: users.displayName, dailyGoal: users.dailyGoal })
        .from(users).where(eq(users.id, userId)),

      db.select({
        events: sql<number>`count(*)::int`,
        uniqueWords: sql<number>`count(distinct ${reviewLogs.vocabularyId})::int`,
      }).from(reviewLogs).where(eq(reviewLogs.userId, userId)),

      // QUERY 3: Streak
      db.select({ currentStreak: userStreaks.currentStreak })
        .from(userStreaks).where(eq(userStreaks.userId, userId)),

      // Match Library's non-new definition and count each vocabulary only once.
      db.select({
        level: vocabularies.hskLevel,
        learned: sql<number>`count(distinct ${userVocabularyProgress.vocabularyId})::int`,
        mastered: sql<number>`count(distinct ${userVocabularyProgress.vocabularyId}) filter (where ${userVocabularyProgress.status} = 'mastered')::int`,
      }).from(userVocabularyProgress)
        .innerJoin(vocabularies, eq(vocabularies.id, userVocabularyProgress.vocabularyId))
        .where(and(eq(userVocabularyProgress.userId, userId), sql`${userVocabularyProgress.status} <> 'new'`))
        .groupBy(vocabularies.hskLevel).orderBy(vocabularies.hskLevel),

      // QUERY 5: Upcoming Quiz
      db.select({ title: quizzes.title }).from(quizzes).orderBy(desc(quizzes.id)).limit(1),

      // QUERY 6: Heatmap 90 ngày
      db.select({
          dateStr: reviewDate,
          count: sql<number>`count(distinct ${reviewLogs.vocabularyId})::int`,
        })
        .from(reviewLogs)
        .where(and(eq(reviewLogs.userId, userId), gte(reviewLogs.reviewedAt, new Date(today - 89 * dayMs)),
          lt(reviewLogs.reviewedAt, new Date(today + dayMs))))
        .groupBy(reviewDate),

      // QUERY 7: Thống kê tổng quan thẻ SRS (Thay thế cho việc fetch 1 flashcard đơn lẻ)
      db.select({
        newCount: sql<number>`SUM(CASE WHEN ${userVocabularyProgress.status} = 'new' THEN 1 ELSE 0 END)::int`,
        readyCount: sql<number>`SUM(CASE WHEN ${userVocabularyProgress.nextReviewAt} <= ${now.toISOString()} AND ${userVocabularyProgress.nextReviewAt} > ${yesterday.toISOString()} THEN 1 ELSE 0 END)::int`,
        overdueCount: sql<number>`SUM(CASE WHEN ${userVocabularyProgress.nextReviewAt} <= ${yesterday.toISOString()} THEN 1 ELSE 0 END)::int`,
      })
      .from(userVocabularyProgress)
      .where(eq(userVocabularyProgress.userId, userId)),

      db.select({ completed: sql<number>`count(*)::int` }).from(studySessions)
        .where(and(eq(studySessions.userId, userId), isNotNull(studySessions.endedAt))),

      db.select({
        attempts: sql<number>`count(${quizAttempts.score})::int`,
        average: sql<number | null>`round(avg(${quizAttempts.score}), 2)::float8`,
      }).from(quizAttempts).where(eq(quizAttempts.userId, userId))
    ]);

    // =========================================================================
    // XỬ LÝ DỮ LIỆU SAU KHI QUERY
    // =========================================================================
    const [user] = userRecordArr;
    if (!user) {
      res.status(401).json({ success: false, message: 'Unauthorized access' });
      return;
    }
    const dailyTarget = user.dailyGoal || 20;
    const reviewDays = heatmapLogs.map(log => ({ date: log.dateStr, words: Number(log.count) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const dailyCurrent = reviewDays.find(day => day.date === now.toISOString().slice(0, 10))?.words ?? 0;
    const streakCount = streakRecordArr[0]?.currentStreak || 0;
    const masteredCount = hsk.reduce((total, row) => total + row.mastered, 0);

    // Tạo mảng 90 phần tử (chứa các số từ 0 -> 4) cho UI Heatmap
    const weeklyProgress: number[] = [];
    const heatmapMap = new Map(heatmapLogs.map(log => [log.dateStr, Number(log.count)]));
    
    // Quét từ 89 ngày trước cho đến hôm nay
    for (let i = 89; i >= 0; i--) {
      const d = new Date(today - i * dayMs);
      const dateString = d.toISOString().split('T')[0];
      
      const count = heatmapMap.get(dateString) || 0;
      
      // Chia cấp độ màu sắc dựa trên số lượng thẻ ôn tập
      let level = 0;
      if (count >= dailyTarget * 2) level = 4; // Vượt 200% mục tiêu
      else if (count >= dailyTarget) level = 3; // Đạt mục tiêu
      else if (count >= dailyTarget / 2) level = 2; // Đạt 50% mục tiêu
      else if (count > 0) level = 1; // Có học nhưng ít
      
      weeklyProgress.push(level);
    }

    // RESPONSE: Trả về dữ liệu Dashboard cho frontend
    res.status(200).json({
      success: true,
      message: 'Dashboard data fetched successfully',
      data: {
        userName: user.displayName || 'Learner',
        dailyGoal: { current: dailyCurrent, target: dailyTarget },
        streak: streakCount,
        flashcard: {
          new: srsStatsResult[0]?.newCount || 0,
          ready: srsStatsResult[0]?.readyCount || 0,
          overdue: srsStatsResult[0]?.overdueCount || 0,
        },
        nextQuiz: {
          date: 'Ngày mai',
          title: upcomingQuizArr[0]?.title || 'Chưa có bài kiểm tra',
        },
        mastered: {
          count: masteredCount,
          percentage: 12,
        },
        weeklyProgress,
        reviewDays,
        analytics: { hsk, reviews, sessions: sessions.completed, quiz },
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      message: 'Internal Server Error',
    });
  }
};
