import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { useAuthStore } from '../../src/shared/store/authStore';
import Progress from '../../src/pages/Progress/Progress';
import RecommendedDecks from '../../src/pages/Dashboard/components/RecommendedDecks';

const get = vi.hoisted(() => vi.fn());
vi.mock('../../src/shared/lib/axiosClient', () => ({ default: { get } }));
const ok = (data: unknown) => ({ data: { success: true, data } });
const empty = {
  userName: 'A', dailyGoal: { current: 0, target: 15 }, flashcard: { new: 0, ready: 0, overdue: 0 },
  streak: 0, mastered: { count: 0 }, weeklyProgress: [], reviewDays: [],
  analytics: { hsk: [], reviews: { uniqueWords: 0, events: 0 }, sessions: 0, quiz: { attempts: 0, average: null } },
};
let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement('div');
  root = createRoot(container);
  get.mockReset();
  useAuthStore.setState({ token: 'synthetic-A' });
});

afterEach(async () => {
  await act(async () => root.unmount());
  useAuthStore.setState({ token: null });
});

test('Progress distinguishes loading, valid empty and a failed account switch', async () => {
  let resolve!: (result: unknown) => void;
  get.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  await act(async () => root.render(<Progress />));
  expect(container.textContent).toContain('Đang tải');
  await act(async () => resolve(ok(empty)));
  expect(container.textContent).toContain('Chưa có hoạt động');
  expect(container.textContent).toContain('15 phút');
  get.mockRejectedValueOnce({ response: { status: 500 } });
  await act(async () => useAuthStore.setState({ token: 'synthetic-B' }));
  expect(container.textContent).toContain('Không thể tải');
  expect(container.textContent).not.toContain('15 phút');
  expect(container.textContent).not.toContain('Chưa có hoạt động');
});

test('distinct words, events, sessions and averages come from separate fields', async () => {
  get.mockResolvedValueOnce(ok({ ...empty, analytics: {
    hsk: [{ level: 2, learned: 11, mastered: 3 }], reviews: { uniqueWords: 7, events: 19 },
    sessions: 4, quiz: { attempts: 6, average: 82.5 },
  }, mastered: { count: 3 } }));
  await act(async () => root.render(<Progress />));
  expect(get).toHaveBeenCalledWith('/dashboard');
  expect(container.textContent).toContain('11 từ đã bắt đầu học');
  expect(container.textContent).toContain('82.5% trên 6');
  await act(async () => container.querySelectorAll('button')[1].click());
  expect(container.textContent).toContain('Từ khác nhau đã ôn7');
  expect(container.textContent).toContain('Tổng lượt ôn đã ghi19');
  expect(container.textContent).toContain('Phiên đã kết thúc4');
});

test('Dashboard discovery uses visible library data and rejects stale private results', async () => {
  let resolve!: (result: unknown) => void;
  get.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  await act(async () => root.render(<MemoryRouter><RecommendedDecks /></MemoryRouter>));
  expect(get).toHaveBeenCalledWith('/library/decks');
  get.mockResolvedValueOnce(ok([{ id: 13, title: 'Deck B', words: 42 }]));
  await act(async () => useAuthStore.setState({ token: 'synthetic-B' }));
  await act(async () => resolve(ok([{ id: 14, title: 'Deck A', words: 8 }])));
  expect(container.textContent).toContain('Deck B');
  expect(container.querySelector('a')?.getAttribute('href')).toBe('/deck/13');
  expect(container.textContent).not.toContain('Deck A');
});

test('empty library and unauthorized access have different states', async () => {
  get.mockResolvedValueOnce(ok([]));
  await act(async () => root.render(<MemoryRouter><RecommendedDecks /></MemoryRouter>));
  expect(container.textContent).toContain('Chưa có bộ thẻ');
  get.mockRejectedValueOnce({ response: { status: 401 } });
  await act(async () => useAuthStore.setState({ token: 'synthetic-B' }));
  expect(container.textContent).toContain('đăng nhập');
  expect(container.textContent).not.toContain('Chưa có bộ thẻ');
});
