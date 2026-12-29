import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

// Emulator-backed tests only pass when the Firestore/Auth emulators are up, so
// they run via `npm test` (which sets VITEST_EMULATOR=1 inside emulators:exec).
// A bare `npm run test:unit` skips them and runs the fast pure/hook/component set.
const EMULATOR_TESTS = [
  'tests/familySharing.test.ts',
  'tests/familyCode.test.ts',
  'tests/apiRouteAuth.test.ts',
];
const includeEmulator = process.env.VITEST_EMULATOR === '1';

export default defineConfig({
  // Mirrors the "@/*" path in tsconfig.json; vitest does not read tsconfig paths,
  // so a route importing "@/app/..." fails to resolve here without this.
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '') },
  },
  test: {
    // globals: true exposes afterEach so @testing-library/react auto-registers its
    // between-test cleanup (without it, rendered DOM leaks across tests in a file).
    globals: true,
    // Default env is node (firebase-admin + emulator tests need it). Component and
    // hook tests opt into jsdom per-file via a `// @vitest-environment jsdom` docblock.
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // firestoreRules.test.ts asserts denials, which only hold under the real
    // production rules — it runs via `npm run test:rules`, not this run.
    exclude: [
      ...configDefaults.exclude,
      'tests/firestoreRules.test.ts',
      ...(includeEmulator ? [] : EMULATOR_TESTS),
    ],
    setupFiles: ['tests/setup/vitest.setup.ts'],
    testTimeout: 20000,
    hookTimeout: 20000,
    fileParallelism: false,
  },
});
