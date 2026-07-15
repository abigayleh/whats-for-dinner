import { describe, expect, it } from 'vitest';
import { mergeIngredientsIntoItems, type GroceryItem } from '../app/utils/groceryItemMerge';

const item = (name: string, checked = false): GroceryItem => ({ name, checked });
const ingredient = (name: string, quantity: number | null, unit = '') => ({ name, quantity, unit });

describe('mergeIngredientsIntoItems', () => {
  it('sums quantities for the same ingredient', () => {
    const result = mergeIngredientsIntoItems([item('Tomatoes (2)')], [ingredient('tomatoes', 1)]);
    expect(result).toEqual([item('Tomatoes (3)')]);
  });

  it('merges singular into plural and keeps the existing display name', () => {
    const result = mergeIngredientsIntoItems([item('Tomatoes (2)')], [ingredient('tomato', 1)]);
    expect(result).toEqual([item('Tomatoes (3)')]);
  });

  it('merges plural into singular', () => {
    const result = mergeIngredientsIntoItems([item('Tomato (1)')], [ingredient('tomatoes', 2)]);
    expect(result).toEqual([item('Tomato (3)')]);
  });

  it('appends an ingredient the list does not have', () => {
    const result = mergeIngredientsIntoItems([item('Tomatoes (2)')], [ingredient('onion', 1)]);
    expect(result).toEqual([item('Tomatoes (2)'), item('Onion (1)')]);
  });

  it('keeps different units as separate lines', () => {
    const result = mergeIngredientsIntoItems([item('Flour (1 cup)')], [ingredient('flour', 200, 'grams')]);
    expect(result).toEqual([item('Flour (1 cup)'), item('Flour (200 grams)')]);
  });

  it('normalizes unit aliases so cup and cups merge', () => {
    const result = mergeIngredientsIntoItems([item('Flour (1 cup)')], [ingredient('flour', 2, 'cup')]);
    expect(result).toEqual([item('Flour (3 cups)')]);
  });

  it('round-trips units the parser does not know', () => {
    const first = mergeIngredientsIntoItems([], [ingredient('garlic', 3, 'cloves')]);
    expect(first).toEqual([item('Garlic (3 cloves)')]);

    const second = mergeIngredientsIntoItems(first, [ingredient('garlic', 2, 'cloves')]);
    expect(second).toEqual([item('Garlic (5 cloves)')]);
  });

  it('collapses duplicates within a single recipe', () => {
    const result = mergeIngredientsIntoItems(
      [],
      [ingredient('flour', 1, 'cups'), ingredient('flour', 2, 'cups')]
    );
    expect(result).toEqual([item('Flour (3 cups)')]);
  });

  it('unchecks an item when more of it is added', () => {
    const result = mergeIngredientsIntoItems([item('Tomatoes (2)', true)], [ingredient('tomatoes', 1)]);
    expect(result).toEqual([item('Tomatoes (3)', false)]);
  });

  it('leaves unparseable items untouched and preserves their checked state', () => {
    const result = mergeIngredientsIntoItems([item('paper towels', true)], [ingredient('tomatoes', 1)]);
    expect(result).toEqual([item('paper towels', true), item('Tomatoes (1)')]);
  });

  it('does not duplicate a quantity-less ingredient already on the list', () => {
    const result = mergeIngredientsIntoItems([item('milk', true)], [ingredient('milk', null)]);
    expect(result).toEqual([item('milk', true)]);
  });

  it('treats a zero amount as quantity-less', () => {
    const result = mergeIngredientsIntoItems([], [ingredient('salt', 0)]);
    expect(result).toEqual([item('Salt')]);
  });

  it('ignores nameless ingredients', () => {
    expect(mergeIngredientsIntoItems([], [ingredient('   ', 2, 'cups')])).toEqual([]);
  });

  it('preserves order and other items when merging', () => {
    const existing = [item('milk', true), item('Tomatoes (2)'), item('bread', true)];
    const result = mergeIngredientsIntoItems(existing, [ingredient('tomatoes', 1)]);
    expect(result).toEqual([item('milk', true), item('Tomatoes (3)'), item('bread', true)]);
  });

  it('renders fractional cup quantities the way recipes read', () => {
    const result = mergeIngredientsIntoItems([item('Sugar (1/4 cup)')], [ingredient('sugar', 0.25, 'cups')]);
    expect(result).toEqual([item('Sugar (1/2 cup)')]);
  });

  it('singularizes the unit at or below one and pluralizes above it', () => {
    const result = mergeIngredientsIntoItems(
      [],
      [ingredient('buttermilk', 1, 'cup'), ingredient('flour', 2, 'cups'), ingredient('oil', 0.5, 'cups')]
    );
    expect(result).toEqual([item('Buttermilk (1 cup)'), item('Flour (2 cups)'), item('Oil (1/2 cup)')]);
  });

  it('capitalizes only the first word of a multi-word name', () => {
    const result = mergeIngredientsIntoItems([], [ingredient('extra virgin olive oil', 2, 'tablespoons')]);
    expect(result).toEqual([item('Extra virgin olive oil (2 tablespoons)')]);
  });

  it('merges into a hand-typed line and reformats it', () => {
    const result = mergeIngredientsIntoItems([item('3 cups flour')], [ingredient('flour', 2, 'cups')]);
    expect(result).toEqual([item('Flour (5 cups)')]);
  });

  it('leaves a parenthetical that is not a quantity alone', () => {
    const result = mergeIngredientsIntoItems([item('milk (organic)', true)], [ingredient('bread', 1)]);
    expect(result).toEqual([item('milk (organic)', true), item('Bread (1)')]);
  });
});
