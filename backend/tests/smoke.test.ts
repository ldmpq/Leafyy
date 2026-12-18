import { expect, test } from 'vitest';

test('runs TypeScript in the Node environment', () => {
  const runtime: string = process.release.name;
  expect(runtime).toBe('node');
});
