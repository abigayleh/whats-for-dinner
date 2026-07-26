import React from 'react';
import { vi } from 'vitest';

// Stand-in for app/AuthContext used by hook/component tests. A test file redirects
// the real module to this one:
//   vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
// then calls setAuth(...) to control the logged-in user / family / persist fns.
// Same module singleton as what the mock resolves to, so setAuth mutations are
// visible through useAuth. Persist callbacks are vi.fn()s so tests assert calls
// and drive optimistic rollback by making them reject.

export type MockAuthValue = {
  user: { uid: string; email?: string } | null;
  familyUserIds: string[];
  [key: string]: unknown;
};

const defaults = (): MockAuthValue => ({
  user: { uid: 'u1', email: 'u1@test.dev' },
  familyUserIds: ['u1'],
  reorderFavoriteRecipes: vi.fn(async () => {}),
  reorderWantToTryRecipes: vi.fn(async () => {}),
  reorderMyRecipes: vi.fn(async () => {}),
  reorderUserFolders: vi.fn(async () => {}),
  reorderFolderRecipes: vi.fn(async () => {}),
  addRecipeToFolder: vi.fn(async () => {}),
  removeRecipeFromFolder: vi.fn(async () => {}),
  getFamilyUserIdsForCurrentUser: vi.fn(async (uid: string) => [uid]),
});

const authValue: MockAuthValue = defaults();

export function setAuth(overrides: Partial<MockAuthValue>) {
  Object.assign(authValue, overrides);
}

export function resetAuth() {
  for (const key of Object.keys(authValue)) delete authValue[key];
  Object.assign(authValue, defaults());
}

export function useAuth() {
  return authValue;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}