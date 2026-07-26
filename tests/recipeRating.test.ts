import { describe, expect, it } from 'vitest';
import { ratingToStars, starsToRating } from '@/app/utils/recipeRating';

describe('starsToRating', () => {
  it('scales stars up by 20 and rounds', () => {
    expect(starsToRating(5)).toBe(100);
    expect(starsToRating(1)).toBe(20);
    expect(starsToRating(2.5)).toBe(50);
  });

  it('rounds non-clean products', () => {
    // 3.3 * 20 = 66 exactly, 3.33 * 20 = 66.6 -> 67
    expect(starsToRating(3.33)).toBe(67);
  });

  it('returns null for zero (unrated, never 0)', () => {
    expect(starsToRating(0)).toBeNull();
  });

  it('returns null for negatives', () => {
    expect(starsToRating(-2)).toBeNull();
  });

  it('returns null for null/undefined', () => {
    expect(starsToRating(null)).toBeNull();
    expect(starsToRating(undefined)).toBeNull();
  });
});

describe('ratingToStars', () => {
  it('scales a 0-100 rating down to 0-5', () => {
    expect(ratingToStars(100)).toBe(5);
    expect(ratingToStars(20)).toBe(1);
    expect(ratingToStars(50)).toBe(2.5);
  });

  it('returns null for zero', () => {
    expect(ratingToStars(0)).toBeNull();
  });

  it('returns null for negatives', () => {
    expect(ratingToStars(-20)).toBeNull();
  });

  it('returns null for null/undefined', () => {
    expect(ratingToStars(null)).toBeNull();
    expect(ratingToStars(undefined)).toBeNull();
  });

  it('round-trips with starsToRating for whole stars', () => {
    for (const stars of [1, 2, 3, 4, 5]) {
      expect(ratingToStars(starsToRating(stars))).toBe(stars);
    }
  });
});
