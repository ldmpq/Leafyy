import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import Dashboard from '../../src/pages/Dashboard/Dashboard';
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

const today = '2025-01-01';
const activeDay = { date: today, words: 12 };
const heatmapTitle = 'Hoạt động học tập';
const inactive = 'Không có hoạt động ôn tập';
const unavailable = 'Ngoài phạm vi dữ liệu hiện có';

function cells() {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-date]'));
}

function cell(date: string) {
  const result = container.querySelector<HTMLElement>(`[data-date="${date}"]`);
  expect(result, `calendar cell for ${date}`).not.toBeNull();
  return result!;
}

async function mountDashboard(reviewDays = [activeDay], target = 15) {
  const date = new Date().toISOString().slice(0, 10);
  const current = reviewDays.find(day => day.date === date)?.words ?? 0;
  get.mockImplementation(async (path: string) => {
    if (path === '/library/decks') return ok([{ id: 13, title: 'Deck 13', words: 5 }]);
    if (path !== '/dashboard') throw new Error('Unexpected request');
    return ok({ ...empty, userName: 'Learner', dailyGoal: { current, target }, reviewDays });
  });
  await act(async () => root.render(<MemoryRouter><Dashboard /></MemoryRouter>));
}

describe('Dashboard review activity', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  });

  afterEach(() => { vi.useRealTimers(); });

  test('HM01 authenticated dashboard renders the activity calendar without extra requests', async () => {
    await mountDashboard();
    expect(get.mock.calls.map(([path]) => path)).toEqual(['/dashboard', '/library/decks']);
    expect(Array.from(container.querySelectorAll('h2'), h => h.textContent)).toContain(heatmapTitle);
  });

  test('HM02 calendar follows deck discovery', async () => {
    await mountDashboard();
    const headings = Array.from(container.querySelectorAll('h2'), h => h.textContent);
    const discovery = headings.indexOf('Khám phá bộ thẻ trong thư viện');
    expect(discovery).toBeGreaterThanOrEqual(0);
    expect(headings[discovery + 1]).toBe(heatmapTitle);
  });

  test('HM03 exactly 365 consecutive real dates with separate weekday padding', async () => {
    await mountDashboard();
    const dates = cells().map(day => day.dataset.date);
    expect(dates).toHaveLength(365);
    expect(dates).toEqual(Array.from({ length: 365 }, (_, i) =>
      new Date(Date.UTC(2024, 0, 3 + i)).toISOString().slice(0, 10)));
    const first = cell('2024-01-03'); // Wednesday, in a Sunday-first grid.
    expect(first.parentElement?.children[3]).toBe(first);
  });

  test('HM04 distinct words set all four levels at inclusive thresholds', async () => {
    const levels = [[1, 1], [10, 1], [11, 2], [25, 2], [26, 3], [50, 3], [51, 4]];
    const days = levels.map(([words], i) => ({ date: `2024-12-${20 + i}`, words }));
    await mountDashboard(days);
    days.forEach(({ date, words }, i) => {
      expect(cell(date).title).toBe(`${date} (UTC) · ${words} từ đã ôn`);
      expect(cell(date).dataset.level).toBe(String(levels[i][1]));
    });
  });

  test('HM05 unavailable and zero have different tooltips and level semantics', async () => {
    await mountDashboard([{ date: today, words: 0 }]);
    expect(cell(today).dataset.level).toBe('0');
    expect(cell(today).title).toContain(inactive);
    expect(cell('2024-01-03').dataset.level).toBeUndefined();
    expect(cell('2024-01-03').title).toContain(unavailable);
  });

  test('HM06 only the last 90 dates have coverage even with a single recent review', async () => {
    await mountDashboard();
    expect(cells().filter(day => day.title.includes(unavailable))).toHaveLength(275);
    expect(cell('2024-10-03').title).toContain(unavailable);
    expect(cell('2024-10-04').title).toContain(inactive);
    expect(cell('2024-12-31').title).toContain(inactive);
  });

  test('HM07 valid empty history has 90 inactive dates and 275 unknown dates', async () => {
    await mountDashboard([]);
    expect(cells().filter(day => day.title.includes(inactive))).toHaveLength(90);
    expect(cells().filter(day => day.title.includes(unavailable))).toHaveLength(275);
  });

  test('HM08 no false history while loading, failed, malformed or signed out', async () => {
    let reject!: (error: Error) => void;
    get.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
    await mountDashboard();
    expect(container.textContent).toContain('Đang tải');
    expect(cells()).toHaveLength(0);
    await act(async () => reject(new Error('synthetic outage')));
    expect(container.textContent).toContain('Không thể tải');
    expect(cells()).toHaveLength(0);
    const invalid = [undefined, null, [{ date: today, words: -1 }], [{ date: '2024-11-31', words: 4 }], [activeDay, activeDay]];
    for (const [i, reviewDays] of invalid.entries()) {
      get.mockResolvedValueOnce(ok({ ...empty, reviewDays }));
      await act(async () => useAuthStore.setState({ token: `bad-${i}` }));
      expect(cells()).toHaveLength(0);
      expect(container.textContent).not.toContain(inactive);
    }
    await act(async () => useAuthStore.setState({ token: null }));
    expect(container.textContent).toContain('đăng nhập');
    expect(cells()).toHaveLength(0);
  });

  test('HM09 UTC midnight across months and years respects both coverage boundaries', async () => {
    vi.setSystemTime(new Date('2024-12-31T16:00:00-08:00'));
    await mountDashboard([{ date: '2024-10-04', words: 6 }, { date: '2024-12-31', words: 2 }, activeDay]);
    expect(cell('2024-10-03').title).toContain(unavailable);
    expect(cell('2024-10-04').title).toContain('6 từ đã ôn');
    expect(cell('2024-12-31').title).toContain('2 từ đã ôn');
    expect(cells().at(-1)?.title).toBe('2025-01-01 (UTC) · 12 từ đã ôn');
  });

  test('HM10 leap day is an actual date at a positive offset month boundary', async () => {
    vi.setSystemTime(new Date('2024-03-01T06:59:59+07:00'));
    await mountDashboard([{ date: '2024-02-29', words: 21 }]);
    expect(cells().at(-1)?.title).toBe('2024-02-29 (UTC) · 21 từ đã ôn');
    expect(cells().at(-2)?.dataset.date).toBe('2024-02-28');
    expect(cells()).toHaveLength(365);
  });

  test('HM09b midnight advances the calendar without extending the loaded coverage', async () => {
    await mountDashboard([{ date: '2024-10-04', words: 6 }, activeDay]);
    vi.setSystemTime(new Date('2025-01-02T00:00:01Z'));
    await act(async () => root.render(<MemoryRouter><Dashboard /></MemoryRouter>));
    expect(cells()).toHaveLength(365);
    expect(cells().at(-1)?.title).toContain('2025-01-02 (UTC) · ' + unavailable);
    expect(cell(today).title).toContain('12 từ đã ôn');
    expect(cell('2024-10-04').title).toContain('6 từ đã ôn');
    expect(get).toHaveBeenCalledTimes(2);
  });

  test('HM11 daily goal minutes never alter word intensity', async () => {
    await mountDashboard([activeDay], 10);
    const original = cell(today).dataset.level;
    expect(original).toBe('2');
    get.mockResolvedValueOnce(ok({ ...empty, dailyGoal: { current: 12, target: 45 }, reviewDays: [activeDay] }));
    await act(async () => container.querySelector<HTMLButtonElement>('[title="Tải lại dữ liệu"]')!.click());
    expect(container.textContent).toContain('45 phút/ngày');
    expect(cell(today).dataset.level).toBe(original);
  });

  test('HM12 account change clears previous activity immediately and after new data arrives', async () => {
    await mountDashboard();
    expect(cell(today).title).toContain('12 từ đã ôn');
    let resolve!: (result: unknown) => void;
    get.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    await act(async () => useAuthStore.setState({ token: 'synthetic-B' }));
    expect(container.textContent).toContain('Đang tải');
    expect(cells()).toHaveLength(0);
    await act(async () => resolve(ok({ ...empty, userName: 'Account B' })));
    expect(container.textContent).toContain('Account B');
    expect(cell(today).title).toContain(inactive);
  });

  test('HM13 keeps the hero, review, progress and discovery widgets', async () => {
    await mountDashboard();
    expect(container.querySelector('h1')?.textContent).toContain('Learner');
    expect(container.textContent).toContain('Bắt đầu phiên ôn tập');
    expect(container.textContent).toContain('Tiến độ học tập');
    expect(container.querySelector('a[href="/deck/13"]')?.textContent).toContain('Deck 13');
  });

  test('HM14 calendar keeps labels, legend, accessible tooltip and horizontal scrolling', async () => {
    await mountDashboard();
    const day = cell(today);
    expect(day.getAttribute('aria-label')).toBe(day.title);
    expect(day.title).toContain('12 từ đã ôn');
    expect(day.classList.contains('bg-brand/50')).toBe(true);
    const scroller = day.closest('.overflow-x-auto');
    for (const label of ['Jan', 'Dec', 'Mon', 'Wed', 'Fri']) expect(scroller?.textContent).toContain(label);
    for (const label of ['Chưa có dữ liệu', 'Không hoạt động']) expect(container.textContent).toContain(label);
  });
});
