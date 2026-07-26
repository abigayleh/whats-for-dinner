import { describe, expect, it } from 'vitest';
import { formatQuantityAsFraction } from '@/app/utils/parseQuantity';

describe('formatQuantityAsFraction', () => {
  describe('non-fraction units stay decimal', () => {
    it('renders grams/ml/oz/lbs as the rounded number', () => {
      expect(formatQuantityAsFraction(100, 'grams')).toBe('100');
      expect(formatQuantityAsFraction(1.5, 'ml')).toBe('1.5');
      expect(formatQuantityAsFraction(2.256, 'oz')).toBe('2.26');
    });

    it('treats an unknown/empty unit as non-fraction', () => {
      expect(formatQuantityAsFraction(0.5, 'whole')).toBe('0.5');
      expect(formatQuantityAsFraction(0.5, '')).toBe('0.5');
    });
  });

  describe('non-finite values', () => {
    it('returns "0" for NaN and Infinity', () => {
      expect(formatQuantityAsFraction(NaN, 'cups')).toBe('0');
      expect(formatQuantityAsFraction(Infinity, 'cups')).toBe('0');
      expect(formatQuantityAsFraction(-Infinity, 'grams')).toBe('0');
    });
  });

  describe('fraction units (cups/tablespoons/teaspoons)', () => {
    it('renders common fractions', () => {
      expect(formatQuantityAsFraction(0.25, 'cups')).toBe('1/4');
      expect(formatQuantityAsFraction(0.5, 'cups')).toBe('1/2');
      expect(formatQuantityAsFraction(0.75, 'cups')).toBe('3/4');
    });

    it('renders mixed numbers with whole part', () => {
      expect(formatQuantityAsFraction(1.5, 'cups')).toBe('1 1/2');
      expect(formatQuantityAsFraction(2.25, 'tablespoons')).toBe('2 1/4');
    });

    it('snaps decimals to the nearest common fraction', () => {
      expect(formatQuantityAsFraction(0.33, 'cups')).toBe('1/3');
      expect(formatQuantityAsFraction(0.67, 'cups')).toBe('2/3');
      expect(formatQuantityAsFraction(1.234, 'teaspoons')).toBe('1 1/4');
    });

    it('drops a near-zero fractional part to the whole number', () => {
      expect(formatQuantityAsFraction(2, 'cups')).toBe('2');
      expect(formatQuantityAsFraction(2.02, 'cups')).toBe('2');
    });

    it('renders "0" when whole and fractional part are both ~zero', () => {
      expect(formatQuantityAsFraction(0, 'cups')).toBe('0');
    });

    it('rounds up when fractional part is near one', () => {
      expect(formatQuantityAsFraction(1.98, 'cups')).toBe('2');
      expect(formatQuantityAsFraction(0.97, 'cups')).toBe('1');
    });

    it('is case-insensitive and trims the unit', () => {
      expect(formatQuantityAsFraction(0.5, 'CUPS')).toBe('1/2');
      expect(formatQuantityAsFraction(0.5, ' cups ')).toBe('1/2');
    });

    it('applies to teaspoons and tablespoons too', () => {
      expect(formatQuantityAsFraction(0.125, 'teaspoons')).toBe('1/8');
      expect(formatQuantityAsFraction(0.875, 'tablespoons')).toBe('7/8');
    });
  });
});