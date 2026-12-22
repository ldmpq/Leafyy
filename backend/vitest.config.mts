import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: false,
  test: {
    maxWorkers: 2,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globals: false,
    mockReset: true,
    restoreMocks: true,
  },
});
