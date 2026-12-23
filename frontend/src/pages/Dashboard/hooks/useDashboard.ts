import { useEffect, useState } from 'react';
import axiosClient from '../../../shared/lib/axiosClient';
import { useAuthStore } from '../../../shared/store/authStore';

interface DashboardData {
  userName: string;
  dailyGoal: { current: number; target: number };
  streak: number;
  flashcard: { new: number; ready: number; overdue: number };
  mastered: { count: number };
  weeklyProgress: number[];
  reviewDays: { date: string; words: number }[];
  analytics: {
    hsk: { level: number; learned: number; mastered: number }[];
    reviews: { uniqueWords: number; events: number };
    sessions: number;
    quiz: { attempts: number; average: number | null };
  };
}

interface Deck { id: number; title: string; words: number }

function count(value: unknown) {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isDashboard(data: DashboardData): boolean {
  const stats = data?.analytics;
  return !!stats && typeof data.userName === 'string'
    && [data.dailyGoal?.current, data.dailyGoal?.target, data.streak, data.mastered?.count,
      data.flashcard?.new, data.flashcard?.ready, data.flashcard?.overdue, stats.sessions,
      stats.reviews?.uniqueWords, stats.reviews?.events, stats.quiz?.attempts].every(count)
    && (stats.quiz.attempts ? Number.isFinite(stats.quiz.average) : stats.quiz.average === null)
    && Array.isArray(stats.hsk) && stats.hsk.every(row => count(row.level) && count(row.learned) && count(row.mastered))
    && Array.isArray(data.weeklyProgress) && data.weeklyProgress.every(count)
    && Array.isArray(data.reviewDays) && data.reviewDays.every(day => typeof day.date === 'string' && count(day.words));
}

function isDeckList(data: Deck[]): boolean {
  return Array.isArray(data) && data.every(deck => count(deck.id) && deck.id > 0
    && typeof deck.title === 'string' && count(deck.words));
}

function useAccountData<T>(path: string, valid: (data: T) => boolean) {
  const token = useAuthStore(state => state.token);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ token: string; attempt: number; data?: T; error?: string }>();
  const unauthorized = 'Vui lòng đăng nhập để xem dữ liệu.';
  useEffect(() => {
    if (!token) return;
    let active = true;
    axiosClient.get(path).then(({ data }) => {
      if (data?.success !== true || !valid(data.data)) throw new Error('Invalid response');
      if (active) setResult({ token, attempt, data: data.data });
    }).catch(error => {
      if (active) setResult({ token, attempt, error: [401, 403].includes(error?.response?.status)
        ? unauthorized : 'Không thể tải dữ liệu. Vui lòng thử lại.' });
    });
    return () => { active = false; };
  }, [token, attempt, path, valid]);
  const current = result && result.token === token && result.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    error: token ? current?.error : unauthorized,
    isLoading: !!token && !current,
    refetch: () => retry(value => value + 1),
  };
}

export const useDashboard = () => useAccountData('/dashboard', isDashboard);
export const useVisibleDecks = () => useAccountData('/library/decks', isDeckList);
