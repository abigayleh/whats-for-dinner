import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock Firebase before importing the module under test.
const firebaseConfigMock = vi.hoisted(() => ({
  db: {},
  auth: { currentUser: { uid: 'u1' } as { uid: string } | null },
}));
vi.mock('@/app/firebaseConfig', () => firebaseConfigMock);

const firestoreMock = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, collection: string, id: string) => ({ collection, id })),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
}));
vi.mock('firebase/firestore', () => firestoreMock);

import { userRecipeDocId, writeUserRecipe } from '@/app/auth/userRecipesWrite';

const snapshot = (data: Record<string, unknown> | null) => ({
  exists: () => data !== null,
  data: () => data,
});

beforeEach(() => {
  vi.clearAllMocks();
  firebaseConfigMock.auth.currentUser = { uid: 'u1' };
  firestoreMock.doc.mockImplementation((_db: unknown, collection: string, id: string) => ({ collection, id }));
});

describe('userRecipeDocId', () => {
  it('builds a plain id for Spoonacular recipes', () => {
    expect(userRecipeDocId('u1', 'r1', false)).toBe('u1_r1');
  });

  it('inserts a my_ marker for custom recipes', () => {
    expect(userRecipeDocId('u1', 'r1', true)).toBe('u1_my_r1');
  });
});

describe('writeUserRecipe', () => {
  it('does nothing when no user is authenticated', async () => {
    firebaseConfigMock.auth.currentUser = null;
    await writeUserRecipe('r1', 'favorite');
    expect(firestoreMock.getDoc).not.toHaveBeenCalled();
    expect(firestoreMock.setDoc).not.toHaveBeenCalled();
    expect(firestoreMock.deleteDoc).not.toHaveBeenCalled();
  });

  it('setDocs the whole doc when a flag turns on (from empty)', async () => {
    firestoreMock.getDoc.mockResolvedValue(snapshot(null));
    await writeUserRecipe('r1', 'favorite');

    expect(firestoreMock.setDoc).toHaveBeenCalledTimes(1);
    expect(firestoreMock.deleteDoc).not.toHaveBeenCalled();
    const [, written] = firestoreMock.setDoc.mock.calls[0];
    expect(written).toMatchObject({ recipeId: 'r1', favorite: true, wantToTry: false });
  });

  it('deleteDocs when the last remaining flag turns off (doc goes empty)', async () => {
    firestoreMock.getDoc.mockResolvedValue(
      snapshot({ favorite: true, wantToTry: false, rating: null, notes: null })
    );
    await writeUserRecipe('r1', 'favorite');

    expect(firestoreMock.deleteDoc).toHaveBeenCalledTimes(1);
    expect(firestoreMock.setDoc).not.toHaveBeenCalled();
  });

  it('setDocs when a rating is applied to an empty doc', async () => {
    firestoreMock.getDoc.mockResolvedValue(snapshot(null));
    await writeUserRecipe('r1', 'rating', 80);

    const [, written] = firestoreMock.setDoc.mock.calls[0];
    expect(written).toMatchObject({ rating: 80 });
    expect(firestoreMock.deleteDoc).not.toHaveBeenCalled();
  });

  it('deleteDocs when clearing the only rating', async () => {
    firestoreMock.getDoc.mockResolvedValue(
      snapshot({ favorite: false, wantToTry: false, rating: 80, notes: null })
    );
    await writeUserRecipe('r1', 'rating', null);

    expect(firestoreMock.deleteDoc).toHaveBeenCalledTimes(1);
    expect(firestoreMock.setDoc).not.toHaveBeenCalled();
  });

  it('keeps the doc when another flag still holds after a toggle-off', async () => {
    firestoreMock.getDoc.mockResolvedValue(
      snapshot({ favorite: true, wantToTry: true, rating: null, notes: null })
    );
    await writeUserRecipe('r1', 'favorite');

    const [, written] = firestoreMock.setDoc.mock.calls[0];
    expect(written).toMatchObject({ favorite: false, wantToTry: true });
    expect(firestoreMock.deleteDoc).not.toHaveBeenCalled();
  });

  it('targets the my_ doc id for custom recipes', async () => {
    firestoreMock.getDoc.mockResolvedValue(snapshot(null));
    await writeUserRecipe('r1', 'favorite', undefined, { isMyRecipe: true });

    expect(firestoreMock.doc).toHaveBeenCalledWith(firebaseConfigMock.db, 'userRecipes', 'u1_my_r1');
    const [, written] = firestoreMock.setDoc.mock.calls[0];
    expect(written).toMatchObject({ isMyRecipe: true });
  });

  it('coerces a numeric recipeId to a string', async () => {
    firestoreMock.getDoc.mockResolvedValue(snapshot(null));
    await writeUserRecipe(123, 'favorite');

    expect(firestoreMock.doc).toHaveBeenCalledWith(firebaseConfigMock.db, 'userRecipes', 'u1_123');
    const [, written] = firestoreMock.setDoc.mock.calls[0];
    expect(written.recipeId).toBe('123');
  });
});
