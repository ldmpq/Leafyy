import { vi } from 'vitest';

function blockedOperation(name: string) {
  return vi.fn<(...args: unknown[]) => unknown>(() => {
    throw new Error(`Unexpected database operation: ${name}`);
  });
}

// Only the entry points used by AuthService. Never delegate to a real client.
export function createDatabaseMock() {
  return {
    query: {
      users: { findFirst: blockedOperation('query.users.findFirst') },
      userStreaks: { findFirst: blockedOperation('query.userStreaks.findFirst') },
    },
    update: blockedOperation('update'),
    transaction: blockedOperation('transaction'),
  };
}
