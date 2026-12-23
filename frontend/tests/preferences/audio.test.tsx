import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import LearningPreferencesSection from '../../src/pages/Settings/components/LearningPreferencesSection';
import { useAuthStore } from '../../src/shared/store/authStore';
import { useTextToSpeech } from '../../src/shared/hooks/useTextToSpeech';

vi.mock('../../src/shared/lib/axiosClient', () => ({ default: {} }));

let root: Root;
let container: HTMLDivElement;
const checkbox = () => container.querySelector('input')!;
const speed = () => container.querySelector('select')!;
function account(id: string) {
  const user = { id, email: 'tester@example.invalid', targetHskLevel: 3, currentHskLevel: 1, dailyGoal: 15 };
  act(() => useAuthStore.getState().setUser(user));
}
function configure() {
  act(() => checkbox().click());
  act(() => {
    speed().value = '1.5';
    speed().dispatchEvent(new Event('change', { bubbles: true }));
  });
}
beforeEach(() => {
  container = document.createElement('div');
  root = createRoot(container);
  account('A');
  act(() => root.render(<LearningPreferencesSection />));
});
afterEach(() => {
  act(() => root.unmount());
  useAuthStore.setState({ user: null });
  localStorage.removeItem('leafyy:audio:A');
  localStorage.removeItem('leafyy:audio:B');
});

it('T07 restores saved audio choices on remount and shows account minutes', () => {
  configure();
  act(() => root.render(null));
  act(() => root.render(<LearningPreferencesSection />));
  expect(container.textContent).toContain('15 phút mỗi ngày');
  expect(checkbox().checked).toBe(true);
  expect(speed().value).toBe('1.5');
});

it.each(['{', '{"autoplay":"true","speed":2}'])('T08 rejects malformed audio settings %s', raw => {
  localStorage.setItem('leafyy:audio:B', raw);
  account('B');
  expect(checkbox().checked).toBe(false);
  expect(speed().value).toBe('1');
});

it('T09 keeps device preferences separate across accounts', () => {
  configure();
  account('B');
  expect(checkbox().checked).toBe(false);
  expect(speed().value).toBe('1');
  account('A');
  expect(checkbox().checked).toBe(true);
  expect(speed().value).toBe('1.5');
});

function Speech({ word }: { word?: string }) {
  useTextToSpeech(word);
  return null;
}

it('applies saved speed to automatic speech only when enabled', () => {
  configure();
  const speak = vi.fn();
  vi.stubGlobal('speechSynthesis', { speak });
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text; } });
  try {
    act(() => root.render(<Speech />));
    expect(speak).not.toHaveBeenCalled();
    act(() => root.render(<Speech word="一" />));
    expect(speak).toHaveBeenCalledExactlyOnceWith({ text: '一', lang: 'zh-CN', rate: 0.65 * 1.5 });
    account('B');
    act(() => root.render(<Speech word="二" />));
    expect(speak).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  }
});
