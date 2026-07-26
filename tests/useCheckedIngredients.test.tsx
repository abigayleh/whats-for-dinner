// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useCheckedIngredients } from '@/app/hooks/useCheckedIngredients';

describe('useCheckedIngredients', () => {
  it('starts with nothing checked', () => {
    const { result } = renderHook(() => useCheckedIngredients<number>());
    expect(result.current.isChecked(0)).toBe(false);
  });

  it('toggles a key on and back off', () => {
    const { result } = renderHook(() => useCheckedIngredients<number>());

    act(() => result.current.toggle(1));
    expect(result.current.isChecked(1)).toBe(true);

    act(() => result.current.toggle(1));
    expect(result.current.isChecked(1)).toBe(false);
  });

  it('tracks keys independently', () => {
    const { result } = renderHook(() => useCheckedIngredients<string>());

    act(() => result.current.toggle('a'));
    act(() => result.current.toggle('b'));
    expect(result.current.isChecked('a')).toBe(true);
    expect(result.current.isChecked('b')).toBe(true);

    act(() => result.current.toggle('a'));
    expect(result.current.isChecked('a')).toBe(false);
    expect(result.current.isChecked('b')).toBe(true);
  });
});