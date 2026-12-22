import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Review from '../../src/pages/Review/Review'
import { first, second, ok, study, deferred } from '../fixtures/review.fixture'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../src/shared/lib/axiosClient', () => ({ default: api }))
vi.mock('../../src/shared/hooks/useTextToSpeech', () => ({
  useTextToSpeech: () => ({ playAudio: vi.fn() }),
}))

let root: Root
let container: HTMLDivElement

function ReviewRoute() {
  const navigate = useNavigate()
  return <>
    <button onClick={() => navigate('/review/2')}>Open deck B</button>
    <Review />
  </>
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  api.get.mockReset()
  api.post.mockReset().mockResolvedValue(ok())
})

afterEach(async () => {
  try {
    await act(() => root.unmount())
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    container.remove()
    vi.useRealTimers()
  }
})

async function mount(response = study(101, first)) {
  api.get.mockResolvedValue(response)
  await act(() => root.render(
    <MemoryRouter initialEntries={['/review/1']}>
      <Routes><Route path="/review/:deckId" element={<ReviewRoute />} /></Routes>
    </MemoryRouter>,
  ))
}

async function changeDeck() {
  api.get.mockResolvedValueOnce(study(202, second))
  await act(() => button('Open deck B').click())
  expect(api.get).toHaveBeenLastCalledWith('/srs/decks/2/study')
  expectCard(second)
}

function expectCard(card: typeof first) {
  expect(container.querySelector('h1')?.textContent).toBe(card.simplified)
}
function button(label: string) {
  const match = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes(label))
  if (!match) throw new Error('Missing button ' + label)
  return match
}
function key(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : '' }))
}
const press = (value: string) => act(() => key(value))
const flip = () => press(' ')
const click = (label = 'Good') => act(() => button(label).click())
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const alertText = () => container.querySelector('[role=alert]')?.textContent
const completed = 'Words Reviewed'

it('FR01 waits for rating acknowledgment before advancing', async () => {
  const pending = deferred()
  api.post.mockReturnValueOnce(pending.promise)
  await mount(study(101, first, second))
  await flip()
  await click()
  expect(api.post).toHaveBeenCalledWith('/srs/review', { vocabularyId: first.id, quality: 4 }, { timeout: 15000 })
  expectCard(first)
  expect(container.querySelector('fieldset')?.disabled).toBe(true)
  await act(() => pending.resolve(ok()))
  expectCard(second)
  expect(container.querySelector('fieldset')?.disabled).toBe(false)
})

it('FR02 rejected rating blocks advancement', async () => {
  api.post.mockRejectedValueOnce({ response: { status: 422 } })
  await mount(study(101, first, second))
  await flip()
  await click()
  expect(alertText()).toContain('lưu đánh giá bị từ chối')
  expect(container.textContent).not.toContain(second.simplified)
  expect(api.post).toHaveBeenCalledTimes(1)
})

it('FR03 ambiguous failure warns without retry or completion', async () => {
  api.post.mockRejectedValueOnce(new Error('timeout'))
  await mount()
  await flip()
  await click()
  await tick(30000)
  await press('3')
  expect(alertText()).toContain('Chưa thể xác nhận kết quả lưu đánh giá')
  expect(api.post).toHaveBeenCalledTimes(1)
})

it('FR04 synchronous duplicate clicks claim one rating', async () => {
  await mount(study(101, first, second))
  await flip()
  await act(() => { button('Good').click(); button('Again').click() })
  expectCard(second)
  expect(api.post).toHaveBeenCalledTimes(1)
})

it('FR05 mouse and keyboard compete for one rating', async () => {
  await mount(study(101, first, second))
  await flip()
  await act(() => { button('Good').click(); key('1') })
  expect(api.post).toHaveBeenCalledTimes(1)
  expect(api.post.mock.calls[0][1].quality).toBe(4)
})

it('FR06 keyboard updates both visible statistics and persisted logs', async () => {
  await mount(study(101, first, second))
  await flip()
  await press('1')
  await flip()
  await press('3')
  expect(container.textContent).toContain('50%')
  expect(container.textContent).toContain('+1')
  expect(api.post).toHaveBeenLastCalledWith('/srs/sessions/101/end', {
    totalWords: 2, correctWords: 1,
    logs: [first, second].map((card, i) => ({
      vocabularyId: card.id, responseQuality: i ? 4 : 1, isCorrect: i === 1, responseTimeMs: 0,
    })),
  }, { timeout: 15000 })
})

it('FR07 final rating waits for successful completion', async () => {
  const end = deferred()
  api.post.mockResolvedValueOnce(ok()).mockReturnValueOnce(end.promise)
  await mount()
  await flip()
  await click()
  expect(api.post.mock.calls.map(([url]) => url)).toEqual(['/srs/review', '/srs/sessions/101/end'])
  expect(container.textContent).not.toContain(completed)
  await act(() => end.resolve(ok()))
  expect(container.textContent).toContain(completed)
})

it('FR08 repeated final input cannot complete twice', async () => {
  const end = deferred()
  api.post.mockResolvedValueOnce(ok()).mockReturnValue(end.promise)
  await mount()
  await flip()
  await act(() => { key('3'); key('3') })
  await flip()
  await press('3')
  await act(() => end.resolve(ok()))
  expect(container.textContent).toContain(completed)
  expect(api.post.mock.calls.map(([url]) => url)).toEqual(['/srs/review', '/srs/sessions/101/end'])
})

it('FR09 completion failure distinguishes saved rating from failed end', async () => {
  api.post.mockResolvedValueOnce(ok()).mockRejectedValueOnce(new Error('network'))
  await mount()
  await flip()
  await click()
  expect(alertText()).toContain('Đánh giá đã lưu. Chưa thể xác nhận kết quả kết thúc phiên học')
  expect(container.textContent).not.toContain(completed)
  expect(api.post).toHaveBeenCalledTimes(2)
})

it('FR10 new deck resets index, timer, rating and log ownership', async () => {
  await mount(study(101, first, second))
  await tick(3000)
  await flip()
  await click()
  await changeDeck()
  expect(container.textContent).toContain('00:00')
  await flip()
  await click('Again')
  expect(api.post).toHaveBeenLastCalledWith('/srs/sessions/202/end', {
    totalWords: 1, correctWords: 0,
    logs: [expect.objectContaining({ vocabularyId: second.id, responseQuality: 1 })],
  }, { timeout: 15000 })
})

it('FR11 restarting the same deck opens a fresh session', async () => {
  await mount()
  await tick(2000)
  await flip()
  await click()
  api.get.mockResolvedValueOnce(study(303, second))
  await click('Restart Deck')
  expect(api.get).toHaveBeenCalledTimes(2)
  expectCard(second)
  expect(container.textContent).toContain('00:00')
  await flip()
  await click()
  expect(api.post.mock.calls[3][0]).toBe('/srs/sessions/303/end')
})

it('FR12 late rating cannot initiate completion after navigation', async () => {
  const pending = deferred()
  api.post.mockReturnValueOnce(pending.promise)
  await mount()
  await flip()
  await click()
  await changeDeck()
  await act(() => pending.resolve(ok()))
  expectCard(second)
  expect(api.post).toHaveBeenCalledTimes(1)
})

it('FR13 late completion cannot finish the next deck', async () => {
  const end = deferred()
  api.post.mockResolvedValueOnce(ok()).mockReturnValueOnce(end.promise)
  await mount()
  await flip()
  await click()
  expect(api.post).toHaveBeenCalledTimes(2)
  await changeDeck()
  await act(() => end.resolve(ok()))
  expectCard(second)
  expect(container.textContent).not.toContain(completed)
})

it('FR14 both collections empty render the empty deck', async () => {
  api.get.mockResolvedValueOnce(study(101)).mockResolvedValueOnce(ok({ words: [] }))
  await mount()
  expect(api.get).toHaveBeenLastCalledWith('/library/decks/1')
  expect(container.textContent).toContain('Bộ thẻ này đang trống')
  expect(alertText()).toBeUndefined()
})

it('FR15 missing cards are malformed and cannot use fallback', async () => {
  api.get.mockResolvedValueOnce(ok({ sessionId: 101 }))
  await mount()
  expect(alertText()).toContain('Dữ liệu phiên học không hợp lệ')
  expect(api.get).toHaveBeenCalledTimes(1)
})

it('FR16 unauthorized access cannot use fallback or write', async () => {
  api.get.mockRejectedValueOnce({ response: { status: 404 } })
  await mount()
  expect(alertText()).toContain('quyền truy cập')
  expect(api.get).toHaveBeenCalledTimes(1)
  expect(api.post).not.toHaveBeenCalled()
})

it('FR17 timer counts only active seconds', async () => {
  await mount()
  await tick(2000)
  await press('Enter')
  await tick(5000)
  expect(container.textContent).toContain('00:02')
  await press('Enter')
  await tick(1000)
  expect(container.textContent).toContain('00:03')
})

it('FR18 pending rating cannot issue writes after unmount', async () => {
  const pending = deferred()
  api.post.mockReturnValueOnce(pending.promise)
  await mount()
  await flip()
  await click()
  await act(() => root.render(null))
  await act(() => pending.resolve(ok()))
  expect(api.post).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('FR19 library fallback completes locally without writes', async () => {
  api.get.mockResolvedValueOnce(study(101)).mockResolvedValueOnce(ok({ words: [second] }))
  await mount()
  expectCard(second)
  await flip()
  await click()
  expect(container.textContent).toContain(completed)
  expect(api.post).not.toHaveBeenCalled()
})

it('FR20 obsolete empty study cannot start fallback after a newer success', async () => {
  const pending = deferred()
  api.get.mockReturnValueOnce(pending.promise)
  await mount()
  expect(container.textContent).toContain('Đang khởi tạo')
  await changeDeck()
  await act(() => pending.resolve(study(101)))
  expect(api.get).toHaveBeenCalledTimes(2)
  expectCard(second)
})
