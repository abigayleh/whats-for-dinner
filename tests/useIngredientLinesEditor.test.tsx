// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useIngredientLinesEditor } from '@/app/hooks/useIngredientLinesEditor';

describe('useIngredientLinesEditor', () => {
  it('starts with a single empty line', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());
    expect(result.current.lines).toHaveLength(1);
    expect(result.current.lines[0].text).toBe('');
  });

  it('parses valid lines and drops blank ones on validateAndParse', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.updateLine(0, '2 cups flour');
      result.current.splitLine(0, 12, 12); // add a trailing blank line
    });

    let parsed: ReturnType<typeof result.current.validateAndParse>;
    act(() => {
      parsed = result.current.validateAndParse();
    });

    expect(parsed!).toEqual({
      ingredients: [{ quantity: 2, measurement: 'cups', name: 'flour' }],
      sections: [],
    });
  });

  it('records a per-line error when a line cannot be parsed', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.updateLine(0, 'flour only');
    });
    let outcome: ReturnType<typeof result.current.validateAndParse>;
    act(() => {
      outcome = result.current.validateAndParse();
    });

    expect('errors' in outcome!).toBe(true);
    expect(result.current.errors[0]).toBeTruthy();
  });

  it('clears an existing error when the line is edited', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.updateLine(0, 'bad line');
    });
    act(() => {
      result.current.validateAndParse();
    });
    expect(result.current.errors[0]).toBeTruthy();

    act(() => {
      result.current.updateLine(0, '1 whole egg');
    });
    expect(result.current.errors[0]).toBeUndefined();
  });

  it('flags a blank section header and computes startIndex from ingredient count', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    // blank header -> validation error
    act(() => {
      result.current.addSectionHeader();
    });
    let blank: ReturnType<typeof result.current.validateAndParse>;
    act(() => {
      blank = result.current.validateAndParse();
    });
    expect('errors' in blank!).toBe(true);

    // name the header, add an ingredient before it -> section startIndex follows count
    act(() => {
      result.current.updateLine(0, '2 cups flour');
      result.current.updateLine(1, 'Topping');
    });
    let parsed: ReturnType<typeof result.current.validateAndParse>;
    act(() => {
      parsed = result.current.validateAndParse();
    });
    expect(parsed!).toEqual({
      ingredients: [{ quantity: 2, measurement: 'cups', name: 'flour' }],
      sections: [{ title: 'Topping', startIndex: 1 }],
    });
  });

  it('splitLine breaks a line in two at the caret and queues focus on the new line', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.updateLine(0, '2 cups flour');
    });
    act(() => {
      result.current.splitLine(0, 2, 2);
    });

    expect(result.current.lines.map((l) => l.text)).toEqual(['2 ', 'cups flour']);
    expect(result.current.pendingFocus).toEqual({ index: 1, caret: 0 });
  });

  it('removeLine keeps at least one line', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.updateLine(0, 'x');
      result.current.removeLine(0);
    });

    expect(result.current.lines).toHaveLength(1);
    expect(result.current.lines[0].text).toBe('');
  });

  it('reorderLines moves a line to a new position', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.updateLine(0, 'first');
      result.current.splitLine(0, 5, 5);
    });
    act(() => {
      result.current.updateLine(1, 'second');
    });
    act(() => {
      result.current.reorderLines(0, 1);
    });

    expect(result.current.lines.map((l) => l.text)).toEqual(['second', 'first']);
  });

  it('deleteAtStart will not merge an ingredient into a preceding header', () => {
    const { result } = renderHook(() => useIngredientLinesEditor());

    act(() => {
      result.current.addSectionHeader(); // lines: [ingredient(''), header('')]
      result.current.updateLine(0, 'ignored');
      result.current.updateLine(1, 'Sauce'); // header text
    });
    // add a normal ingredient after the header via split on the header line
    act(() => {
      result.current.splitLine(1, 5, 5); // header 'Sauce' -> 'Sauce' + normal ''
    });
    // now index 2 is a normal line preceded by header at index 1
    act(() => {
      result.current.deleteAtStart(2);
    });

    // guard: normal line preceded by a header is not deleted
    expect(result.current.lines).toHaveLength(3);
  });
});