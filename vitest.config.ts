import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': `${import.meta.dirname}/src`, 'server-only': `${import.meta.dirname}/tests/unit/empty.ts` },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    // Database tests share one database, and skip themselves when DATABASE_URL is not set.
    testTimeout: 20_000,
    setupFiles: ['tests/unit/setup.ts'],
  },
});
