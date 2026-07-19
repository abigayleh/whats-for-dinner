import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  // Mirrors the "@/*" path in tsconfig.json; vitest does not read tsconfig paths,
  // so a route importing "@/app/..." fails to resolve here without this.
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '') },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // firestoreRules.test.ts asserts denials, which only hold under the real
    // production rules — it runs via `npm run test:rules`, not this allow-all run.
    exclude: [...configDefaults.exclude, 'tests/firestoreRules.test.ts'],
    testTimeout: 20000,
    hookTimeout: 20000,
    fileParallelism: false,
  },
});
