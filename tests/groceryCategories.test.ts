import { describe, expect, it } from 'vitest';

import {
  categorizeLocally,
  categoryRank,
  GROCERY_CATEGORIES,
  isGroceryCategory,
  sortItemsByCategory,
} from '../app/utils/groceryCategories';

describe('categorizeLocally', () => {
  it('matches common items', () => {
    expect(categorizeLocally('milk')).toBe('Dairy & Eggs');
    expect(categorizeLocally('chicken breast')).toBe('Meat & Seafood');
    expect(categorizeLocally('onion')).toBe('Produce');
    expect(categorizeLocally('ketchup')).toBe('Condiments & Sauces');
  });

  it('ignores case and surrounding whitespace', () => {
    expect(categorizeLocally('  MILK  ')).toBe('Dairy & Eggs');
  });

  it('matches plurals against singular dictionary terms', () => {
    expect(categorizeLocally('tomatoes')).toBe('Produce');
    expect(categorizeLocally('strawberries')).toBe('Produce');
    expect(categorizeLocally('eggs')).toBe('Dairy & Eggs');
    expect(categorizeLocally('potatoes')).toBe('Produce');
  });

  it('normalises dictionary terms the same way as lookups', () => {
    // "asparagus" singularises to "asparagu" on both sides, so it must still match.
    expect(categorizeLocally('asparagus')).toBe('Produce');
    expect(categorizeLocally('hummus')).toBe('Deli');
  });

  it('prefers the longest matching term', () => {
    expect(categorizeLocally('chicken broth')).toBe('Canned & Jarred');
    expect(categorizeLocally('chicken')).toBe('Meat & Seafood');
    expect(categorizeLocally('sour cream')).toBe('Dairy & Eggs');
    expect(categorizeLocally('peanut butter')).toBe('Condiments & Sauces');
  });

  // Longest-match alone gets these wrong, because the modifier outruns the head
  // noun ("almond" > "milk"), and a wrong dictionary hit never reaches the model.
  it('resolves names whose modifier is longer than the head noun', () => {
    expect(categorizeLocally('almond milk')).toBe('Dairy & Eggs');
    expect(categorizeLocally('oat milk')).toBe('Dairy & Eggs');
    expect(categorizeLocally('whole milk')).toBe('Dairy & Eggs');
    expect(categorizeLocally('chicken stock')).toBe('Canned & Jarred');
    expect(categorizeLocally('vegetable broth')).toBe('Canned & Jarred');
    expect(categorizeLocally('garlic bread')).toBe('Bakery & Bread');
  });

  it('still lets a genuine head noun win', () => {
    expect(categorizeLocally('milk chocolate')).toBe('Snacks');
    expect(categorizeLocally('rice vinegar')).toBe('Condiments & Sauces');
    expect(categorizeLocally('cherry tomatoes')).toBe('Produce');
    expect(categorizeLocally('cream cheese')).toBe('Dairy & Eggs');
  });

  it('lets a leading qualifier win over the base food', () => {
    expect(categorizeLocally('frozen peas')).toBe('Frozen');
    expect(categorizeLocally('frozen pizza')).toBe('Frozen');
    expect(categorizeLocally('canned tomatoes')).toBe('Canned & Jarred');
  });

  it('finds a term inside a longer description', () => {
    expect(categorizeLocally('boneless skinless chicken thigh')).toBe('Meat & Seafood');
    expect(categorizeLocally('extra virgin olive oil')).toBe('Condiments & Sauces');
  });

  it('does not match a term that is only part of another word', () => {
    expect(categorizeLocally('pineapple')).toBe('Produce');
    expect(categorizeLocally('milkshake mix')).toBeNull();
  });

  it('returns null for unknown or empty input, leaving it to the model', () => {
    expect(categorizeLocally('flurble')).toBeNull();
    expect(categorizeLocally('')).toBeNull();
    expect(categorizeLocally('   ')).toBeNull();
  });

  // A plain object would hand back Object.prototype here, and a non-string
  // category crashes the row's render.
  it('does not resolve inherited object properties to a category', () => {
    expect(categorizeLocally('__proto__')).toBeNull();
    expect(categorizeLocally('constructor')).toBeNull();
    expect(categorizeLocally('hasOwnProperty')).toBeNull();
    expect(categorizeLocally('toString')).toBeNull();
  });
});

describe('categoryRank', () => {
  it('orders produce first and other last', () => {
    expect(categoryRank('Produce')).toBe(0);
    expect(categoryRank('Other')).toBe(GROCERY_CATEGORIES.length - 1);
  });

  it('walks the perimeter before the centre aisles', () => {
    expect(categoryRank('Produce')).toBeLessThan(categoryRank('Meat & Seafood'));
    expect(categoryRank('Meat & Seafood')).toBeLessThan(categoryRank('Dairy & Eggs'));
    expect(categoryRank('Dairy & Eggs')).toBeLessThan(categoryRank('Snacks'));
    expect(categoryRank('Snacks')).toBeLessThan(categoryRank('Frozen'));
  });

  it('sorts unknown and missing categories with other', () => {
    const other = categoryRank('Other');
    expect(categoryRank(undefined)).toBe(other);
    expect(categoryRank('Nonsense')).toBe(other);
  });
});

describe('isGroceryCategory', () => {
  it('accepts only exact known categories', () => {
    expect(isGroceryCategory('Produce')).toBe(true);
    expect(isGroceryCategory('produce')).toBe(false);
    expect(isGroceryCategory('Nonsense')).toBe(false);
    expect(isGroceryCategory(undefined)).toBe(false);
    expect(isGroceryCategory(42)).toBe(false);
  });
});

describe('sortItemsByCategory', () => {
  it('orders items by store walk and pushes unlabelled ones to the bottom', () => {
    const sorted = sortItemsByCategory([
      { name: 'milk', category: 'Dairy & Eggs' },
      { name: 'mystery' },
      { name: 'apple', category: 'Produce' },
      { name: 'chicken', category: 'Meat & Seafood' },
    ]);

    expect(sorted.map((item) => item.name)).toEqual(['apple', 'chicken', 'milk', 'mystery']);
  });

  it('is stable within a category', () => {
    const sorted = sortItemsByCategory([
      { name: 'pear', category: 'Produce' },
      { name: 'apple', category: 'Produce' },
      { name: 'kale', category: 'Produce' },
    ]);

    expect(sorted.map((item) => item.name)).toEqual(['pear', 'apple', 'kale']);
  });

  it('does not mutate the input', () => {
    const items = [{ name: 'milk', category: 'Dairy & Eggs' }, { name: 'apple', category: 'Produce' }];
    sortItemsByCategory(items);
    expect(items.map((item) => item.name)).toEqual(['milk', 'apple']);
  });
});
