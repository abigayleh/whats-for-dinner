// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useRecipeForm } from '@/app/hooks/useRecipeForm';

// buildPayload calls setErrors internally, so run it inside act to flush that state
// update before reading errors / asserting.
type RecipePayload = ReturnType<ReturnType<typeof useRecipeForm>['buildPayload']>;

function build(result: { current: ReturnType<typeof useRecipeForm> }) {
  let payload: RecipePayload = null;
  act(() => {
    payload = result.current.buildPayload();
  });
  // Re-assert the type: TS can't see the assignment inside the act() callback and
  // narrows `payload` to never, which breaks every property read at the call sites.
  return payload as RecipePayload;
}

describe('useRecipeForm buildPayload', () => {
  it('assembles a payload from valid title / servings / ingredient / cook time', () => {
    const { result } = renderHook(() => useRecipeForm());

    act(() => {
      result.current.form.setTitle('  Cake  ');
      result.current.form.setCookTime('30');
      result.current.form.ingredientsEditor.updateLine(0, '2 cups flour');
    });

    const payload = build(result);
    expect(payload).not.toBeNull();
    expect(payload!.name).toBe('Cake');
    expect(payload!.servings).toBe(2);
    expect(payload!.cookTime).toBe(30);
    expect(payload!.ingredients).toEqual([{ quantity: 2, measurement: 'cups', name: 'flour' }]);
    expect(payload!.steps).toEqual([]);
  });

  it('returns null when an ingredient line cannot be parsed', () => {
    const { result } = renderHook(() => useRecipeForm());

    act(() => {
      result.current.form.ingredientsEditor.updateLine(0, 'not a quantity');
    });

    expect(build(result)).toBeNull();
    expect(result.current.form.ingredientsEditor.errors[0]).toBeTruthy();
  });

  it('returns null when a section header is left blank', () => {
    const { result } = renderHook(() => useRecipeForm());

    act(() => {
      result.current.form.ingredientsEditor.updateLine(0, '1 whole egg');
      result.current.form.ingredientsEditor.addSectionHeader();
    });

    expect(build(result)).toBeNull();
  });

  it('treats an empty form as valid (no required-name validation), dropping blank lines', () => {
    const { result } = renderHook(() => useRecipeForm());

    const payload = build(result);
    expect(payload).not.toBeNull();
    expect(payload!.name).toBe('');
    expect(payload!.ingredients).toEqual([]);
    expect(payload!.steps).toEqual([]);
    expect(payload!.cookTime).toBeNull();
  });

  it('normalizes servings to a floored minimum of 1 and clears zero cook time', () => {
    const { result } = renderHook(() => useRecipeForm());

    act(() => {
      result.current.form.setServings(0);
      result.current.form.setCookTime('0');
    });

    const payload = build(result);
    expect(payload!.servings).toBe(1);
    expect(payload!.cookTime).toBeNull();
  });

  it('adjustServings never drops below 1', () => {
    const { result } = renderHook(() => useRecipeForm());

    act(() => result.current.form.adjustServings(-5));
    expect(result.current.form.servings).toBe(1);

    act(() => result.current.form.adjustServings(3));
    expect(result.current.form.servings).toBe(4);
  });

  it('resetForm pre-fills the form and rating (0-100 stored -> 0-5 stars)', () => {
    const { result } = renderHook(() => useRecipeForm());

    act(() => {
      result.current.resetForm({
        title: 'Soup',
        servings: 6,
        cookTime: 45,
        rating: 80,
        ingredients: [{ quantity: 1, measurement: 'whole', name: 'onion' }],
        steps: ['Chop'],
      });
    });

    expect(result.current.form.title).toBe('Soup');
    expect(result.current.form.servings).toBe(6);
    expect(result.current.form.rating).toBe(4);

    const payload = build(result);
    expect(payload!.ingredients).toEqual([{ quantity: 1, measurement: 'whole', name: 'onion' }]);
    expect(payload!.steps).toEqual([{ text: 'Chop' }]);
    expect(payload!.cookTime).toBe(45);
  });
});
