import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/qa-invaders/',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});