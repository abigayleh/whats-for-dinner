// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useStepsEditor } from '@/app/hooks/useStepsEditor';

describe('useStepsEditor', () => {
  it('starts with a single empty step', () => {
    const { result } = renderHook(() => useStepsEditor());
    expect(result.current.steps).toHaveLength(1);
    expect(result.current.steps[0].text).toBe('');
  });

  it('validateSteps drops blank normal steps and strips the editor id', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.updateStepText(0, 'Preheat oven');
      result.current.splitStep(0, 12, 12); // trailing blank step
    });

    let parsed: ReturnType<typeof result.current.validateSteps>;
    act(() => {
      parsed = result.current.validateSteps();
    });

    expect(parsed!).toEqual({ steps: [{ text: 'Preheat oven' }] });
  });

  it('keeps a named header and flags a blank one', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.addSectionHeader();
    });
    let blank: ReturnType<typeof result.current.validateSteps>;
    act(() => {
      blank = result.current.validateSteps();
    });
    expect('errors' in blank!).toBe(true);
    expect(result.current.errors[1]).toBeTruthy();

    act(() => {
      result.current.updateStepText(0, 'Mix');
      result.current.updateStepText(1, 'Baking');
    });
    let parsed: ReturnType<typeof result.current.validateSteps>;
    act(() => {
      parsed = result.current.validateSteps();
    });
    expect(parsed!).toEqual({ steps: [{ text: 'Mix' }, { text: 'Baking', isHeader: true }] });
  });

  it('clears an existing error when the step text is edited', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.addSectionHeader();
    });
    act(() => {
      result.current.validateSteps();
    });
    expect(result.current.errors[1]).toBeTruthy();

    act(() => {
      result.current.updateStepText(1, 'Named');
    });
    expect(result.current.errors[1]).toBeUndefined();
  });

  it('mergeWithPrevious concatenates two normal steps into the previous one', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.updateStepText(0, 'Hello ');
      result.current.splitStep(0, 6, 6);
    });
    act(() => {
      result.current.updateStepText(1, 'World');
    });
    act(() => {
      result.current.mergeWithPrevious(1);
    });

    expect(result.current.steps).toHaveLength(1);
    expect(result.current.steps[0].text).toBe('Hello World');
    expect(result.current.pendingFocus).toEqual({ index: 0, caret: 6 });
  });

  it('mergeWithPrevious deletes a header outright instead of merging', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.updateStepText(0, 'Step one');
      result.current.addSectionHeader(); // index 1 is a header
    });
    act(() => {
      result.current.mergeWithPrevious(1);
    });

    expect(result.current.steps).toHaveLength(1);
    expect(result.current.steps[0].text).toBe('Step one');
  });

  it('splitStep breaks a step in two and queues focus on the new step', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.updateStepText(0, 'AB');
    });
    act(() => {
      result.current.splitStep(0, 1, 1);
    });

    expect(result.current.steps.map((s) => s.text)).toEqual(['A', 'B']);
    expect(result.current.pendingFocus).toEqual({ index: 1, caret: 0 });
  });

  it('removeStep keeps at least one step', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.updateStepText(0, 'x');
      result.current.removeStep(0);
    });

    expect(result.current.steps).toHaveLength(1);
    expect(result.current.steps[0].text).toBe('');
  });

  it('resetSteps normalizes string steps into RecipeStep objects', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.resetSteps(['first', { text: 'second' }]);
    });

    expect(result.current.steps.map((s) => s.text)).toEqual(['first', 'second']);
    expect(result.current.steps.every((s) => typeof s.id === 'string')).toBe(true);
  });

  it('reorderSteps moves a step to a new position', () => {
    const { result } = renderHook(() => useStepsEditor());

    act(() => {
      result.current.resetSteps(['one', 'two', 'three']);
    });
    act(() => {
      result.current.reorderSteps(0, 2);
    });

    expect(result.current.steps.map((s) => s.text)).toEqual(['two', 'three', 'one']);
  });
});
