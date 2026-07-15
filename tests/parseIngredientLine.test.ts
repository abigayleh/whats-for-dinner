import { describe, expect, it } from 'vitest';

import { canonicalizeUnit, parseIngredientLine } from '../app/utils/parseIngredientLine';

const parsed = (line: string) => {
  const result = parseIngredientLine(line);
  return 'data' in result ? result.data : result.error;
};

describe('parseIngredientLine', () => {
  it('reads a leading quantity and unit', () => {
    expect(parsed('2 cups flour')).toEqual({ quantity: 2, measurement: 'cups', name: 'flour' });
    expect(parsed('1/2 tsp salt')).toEqual({ quantity: 0.5, measurement: 'teaspoons', name: 'salt' });
    expect(parsed('1 1/2 lbs chicken')).toEqual({ quantity: 1.5, measurement: 'lbs', name: 'chicken' });
  });

  // A word only counts as a unit if it is aliased, so this must keep working.
  it('treats an unlisted leading word as part of the name', () => {
    expect(parsed('2 eggs')).toEqual({ quantity: 2, measurement: 'whole', name: 'eggs' });
    expect(parsed('3 bananas')).toEqual({ quantity: 3, measurement: 'whole', name: 'bananas' });
  });

  it('reads countable recipe units', () => {
    expect(parsed('2 cloves garlic')).toEqual({ quantity: 2, measurement: 'cloves', name: 'garlic' });
    expect(parsed('3 slices bacon')).toEqual({ quantity: 3, measurement: 'slices', name: 'bacon' });
    expect(parsed('1 can tomatoes')).toEqual({ quantity: 1, measurement: 'cans', name: 'tomatoes' });
    expect(parsed('1 loaf bread')).toEqual({ quantity: 1, measurement: 'loaves', name: 'bread' });
  });

  // A unit always beats the name here, so a word that starts real ingredient names
  // must never be listed as one — the edit form would rewrite the name on save.
  it('does not treat an ambiguous word as a unit', () => {
    expect(parsed('2 head cheese')).toEqual({ quantity: 2, measurement: 'whole', name: 'head cheese' });
    expect(parsed('1 leaf lettuce')).toEqual({ quantity: 1, measurement: 'whole', name: 'leaf lettuce' });
  });

  // Otherwise the ingredient ends up named "of garlic".
  it('drops "of" between the unit and the name', () => {
    expect(parsed('2 cloves of garlic')).toEqual({ quantity: 2, measurement: 'cloves', name: 'garlic' });
    expect(parsed('2 cups of flour')).toEqual({ quantity: 2, measurement: 'cups', name: 'flour' });
  });

  it('only drops a whole "of" word', () => {
    expect(parsed('1 offal')).toEqual({ quantity: 1, measurement: 'whole', name: 'offal' });
    expect(parsed('2 cups office supplies')).toEqual({ quantity: 2, measurement: 'cups', name: 'office supplies' });
  });

  it('reports what is missing', () => {
    expect(parsed('flour')).toEqual({ field: 'quantity', message: 'Enter a valid quantity' });
    expect(parsed('2 cups')).toEqual({ field: 'name', message: 'Enter an ingredient name' });
  });
});

describe('canonicalizeUnit', () => {
  it('collapses spellings of one unit onto a single canonical form', () => {
    expect(canonicalizeUnit('clove')).toBe(canonicalizeUnit('cloves'));
    expect(canonicalizeUnit('cup')).toBe(canonicalizeUnit('CUPS'));
    expect(canonicalizeUnit('pound')).toBe(canonicalizeUnit('lbs'));
  });

  it('falls back to "whole" when there is no unit', () => {
    expect(canonicalizeUnit('')).toBe('whole');
    expect(canonicalizeUnit('  ')).toBe('whole');
  });

  it('passes an unknown unit through untouched', () => {
    expect(canonicalizeUnit('sheets')).toBe('sheets');
  });
});
