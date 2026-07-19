import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Runs ONLY the firestore rules regression test, against the real production
// rules (see the test:rules script, which starts the emulator with firebase.json
// instead of the allow-all firebase.emulator.json).
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '') },
  },
  test: {
    environment: 'node',
    include: ['tests/firestoreRules.test.ts'],
    testTimeout: 20000,
    hookTimeout: 20000,
    fileParallelism: false,
  },
});
