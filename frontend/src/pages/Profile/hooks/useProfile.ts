import { useEffect, useState } from 'react';
import axiosClient from '../../../shared/lib/axiosClient';
import { useAuthStore } from '../../../shared/store/authStore';

export interface ProfileDeck {
  id: number;
  title: string;
  level: number | null;
  words: number;
  progress: number;
}

interface Overview {
  userName: string;
  dailyGoal: { current: number; target: number };
  streak: number;
  mastered: { count: number };
  reviewDays: { date: string; words: number }[];
}

const count = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

function validOverview(data: Overview) {
  return typeof data?.userName === 'string' && count(data.streak) &&
    count(data.mastered?.count) && count(data.dailyGoal?.current) &&
    count(data.dailyGoal?.target) && data.dailyGoal.target > 0;
}

export const useProfile = () => {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.token);
  const id = user?.id;
  const [result, setResult] = useState<{
    id: typeof id;
    token: typeof token;
    dashboard?: Overview;
    decks?: ProfileDeck[];
    unauthorized: boolean;
  }>();

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.allSettled([
      axiosClient.get<{ success: boolean; data: Overview }>('/dashboard'),
      axiosClient.get<{ success: boolean; data: ProfileDeck[] }>('/library/decks'),
    ]).then(([summary, library]) => {
      if (!active) return;
      const unauthorized = [summary, library].some(r => r.status === 'rejected' &&
        [401, 403].includes(r.reason?.response?.status));
      const data = summary.status === 'fulfilled' && summary.value.data?.success
        ? summary.value.data.data : undefined;
      const list = library.status === 'fulfilled' && library.value.data?.success
        ? library.value.data.data : undefined;
      setResult({
        token, id, unauthorized,
        dashboard: data && validOverview(data) ? data : undefined,
        decks: Array.isArray(list) && list.every(d => count(d?.id) && typeof d.title === 'string'
          && count(d.words) && count(d.progress) && d.progress <= 100 && (d.level == null || count(d.level)))
          ? list.filter(d => d.progress > 0).slice(0, 2) : undefined,
      });
    });
    return () => { active = false; };
  }, [token, id]);

  const current = result?.token === token && result?.id === id ? result : undefined;
  const days = current?.dashboard?.reviewDays;
  const activities = Array.isArray(days) && days.every(d => typeof d?.date === 'string' && count(d.words))
    ? days.filter(d => d.words > 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
    : undefined;
  return { user, dashboard: current?.dashboard, decks: current?.decks, activities,
    isLoading: !!token && !current, unauthorized: !token || current?.unauthorized };
};
