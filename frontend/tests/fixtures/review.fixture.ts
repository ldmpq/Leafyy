export const first = { id: 11, simplified: '一', nextIntervals: { again: 0, good: 4 } }
export const second = { ...first, id: 22, simplified: '二' }

export function ok(data: unknown = {}) {
  return { data: { success: true, data } }
}

export function study(sessionId: number, ...cards: typeof first[]) {
  return ok({ sessionId, cards })
}

export function deferred() {
  let resolve!: (response: ReturnType<typeof ok>) => void
  const promise = new Promise<ReturnType<typeof ok>>(done => { resolve = done })
  return { promise, resolve }
}
