import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Profile from '../../src/pages/Profile/Profile';
import { useAuthStore } from '../../src/shared/store/authStore';

const get = vi.hoisted(() => vi.fn());
vi.mock('../../src/shared/lib/axiosClient', () => ({ default: { get } }));

const ok = (data: unknown) => ({ data: { success: true, data } });
const overview = {
  userName: 'Alice', dailyGoal: { current: 3, target: 15 }, streak: 2,
  mastered: { count: 9, percentage: 12 },
  reviewDays: [{ date: '2026-04-01', words: 5 }, { date: '2026-04-03', words: 3 }],
};
let root: Root;
let view: HTMLDivElement;
const mount = () => act(() => root.render(<MemoryRouter><Profile /></MemoryRouter>));

beforeEach(() => {
  view = document.createElement('div');
  root = createRoot(view);
  get.mockReset();
  useAuthStore.setState({ token: 'synthetic-A', user: null });
});

afterEach(async () => {
  await act(() => root.unmount());
  useAuthStore.setState({ token: null, user: null });
});

it('renders recent UTC review days newest first despite partial library failure', async () => {
  get.mockResolvedValueOnce(ok(overview)).mockRejectedValueOnce(new Error('offline'));
  await mount();
  expect(get.mock.calls).toEqual([['/dashboard'], ['/library/decks']]);
  expect(Array.from(view.querySelectorAll('time'), el => el.textContent)).toEqual(['2026-04-03', '2026-04-01']);
  expect(view.textContent).toContain('3 / 15 từ');
  expect(view.textContent).toContain('5 từ khác nhau');
  expect(view.textContent).not.toContain('12%');
  expect(view.textContent).toContain('Không tải được bộ thẻ');
});

it('distinguishes valid inactivity from unavailable achievements', async () => {
  get.mockResolvedValueOnce(ok({ ...overview, reviewDays: [], dailyGoal: {current: 0, target: 15} })).mockResolvedValueOnce(ok([]));
  await mount();
  expect(view.textContent).toContain('Chưa có lượt ôn');
  expect(view.textContent).toContain('Thành tích chưa được hỗ trợ');
});

it('shows available library data without inventing missing statistics', async () => {
  get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(ok([{ id: 1, title: 'My deck', progress: 50, words: 10 }]));
  await mount();
  expect(view.textContent).toContain('My deck');
  expect(view.textContent).toContain('Không tải được thống kê');
  expect(view.textContent).not.toContain('Chưa có lượt ôn');
});

it('ignores delayed responses after identity changes', async () => {
  let finish!: (response: ReturnType<typeof ok>) => void;
  get.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(ok([]));
  await mount();
  expect(view.textContent).toContain('Đang tải');
  get.mockResolvedValueOnce(ok({ ...overview, userName: 'Bob' })).mockResolvedValueOnce(ok([]));
  await act(() => { useAuthStore.setState({ token: 'synthetic-B' }); });
  await act(() => { finish(ok(overview)); });
  expect(view.textContent).toContain('Bob');
  expect(view.textContent).not.toContain('Alice');
});

it('hides all profile content if one resource denies authentication', async () => {
  get.mockResolvedValueOnce(ok(overview)).mockRejectedValueOnce({response: {status: 401}});
  await mount();
  expect(view.textContent).toContain('đăng nhập');
  expect(view.textContent).not.toContain('Alice');
});
