// Runs before every test file (see setupFiles in vitest.config.ts). Node-safe:
// the jest-dom matchers only fire against DOM nodes, and the polyfills below are
// guarded so pure node tests import this without a window.
import '@testing-library/jest-dom/vitest';

// jsdom lacks matchMedia, which MUI's responsive components call on mount.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}
