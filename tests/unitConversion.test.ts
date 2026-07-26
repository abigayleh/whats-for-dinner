import { describe, expect, it } from 'vitest';
import {
  convertQuantity,
  convertToSystem,
  detectDominantSystem,
  findDensity,
  getAvailableTargetUnits,
  getUnitType,
  isCrossTypeConversion,
} from '@/app/utils/unitConversion';

describe('getUnitType', () => {
  it('classifies volume units', () => {
    for (const u of ['teaspoons', 'tablespoons', 'cups', 'ml', 'liters']) {
      expect(getUnitType(u)).toBe('volume');
    }
  });

  it('classifies weight units', () => {
    for (const u of ['grams', 'oz', 'lbs']) {
      expect(getUnitType(u)).toBe('weight');
    }
  });

  it('falls back to count for anything unrecognized', () => {
    expect(getUnitType('whole')).toBe('count');
    expect(getUnitType('')).toBe('count');
    expect(getUnitType('cloves')).toBe('count');
  });

  it('is case-insensitive and trims', () => {
    expect(getUnitType(' CUPS ')).toBe('volume');
    expect(getUnitType('Grams')).toBe('weight');
  });
});

describe('findDensity', () => {
  it('matches known ingredients by keyword substring', () => {
    expect(findDensity('all-purpose flour')).toBe(0.53);
    expect(findDensity('granulated sugar')).toBe(0.85);
    expect(findDensity('whole milk')).toBe(1.03);
  });

  it('is case-insensitive', () => {
    expect(findDensity('FLOUR')).toBe(0.53);
  });

  it('returns null for unknown ingredients', () => {
    expect(findDensity('dragonfruit')).toBeNull();
    expect(findDensity('')).toBeNull();
  });
});

describe('convertQuantity', () => {
  it('returns null when either unit is count', () => {
    expect(convertQuantity(1, 'whole', 'cups', 'x')).toBeNull();
    expect(convertQuantity(1, 'cups', 'whole', 'x')).toBeNull();
  });

  it('converts same-type volume exactly', () => {
    expect(convertQuantity(1, 'cups', 'ml', 'water')).toBeCloseTo(237, 5);
    expect(convertQuantity(2, 'tablespoons', 'teaspoons', '')).toBeCloseTo(6, 5);
  });

  it('converts same-type weight exactly', () => {
    expect(convertQuantity(1, 'lbs', 'oz', '')).toBeCloseTo(16, 5);
  });

  it('converts volume to weight using density', () => {
    // 1 cup flour = 236.588ml * 0.53 g/ml ~= 125.4g -> rounds to 125
    expect(convertQuantity(1, 'cups', 'grams', 'flour')).toBeCloseTo(125, 5);
  });

  it('converts weight to volume using density', () => {
    // 100g flour / 0.53 = 188.7ml / 236.588 = 0.80 cups -> rounds to 0.75 (step 0.25)
    expect(convertQuantity(100, 'grams', 'cups', 'flour')).toBeCloseTo(0.75, 5);
  });

  it('returns null for a cross-type conversion with no known density', () => {
    expect(convertQuantity(1, 'cups', 'grams', 'dragonfruit')).toBeNull();
  });
});

describe('getAvailableTargetUnits', () => {
  it('offers same-type units (minus self) plus cross-type when density is known', () => {
    const units = getAvailableTargetUnits('cups', 'flour');
    expect(units).toEqual(
      expect.arrayContaining(['teaspoons', 'tablespoons', 'ml', 'liters', 'grams', 'oz', 'lbs'])
    );
    expect(units).not.toContain('cups');
    expect(units).toHaveLength(7);
  });

  it('offers only same-type units when density is unknown', () => {
    const units = getAvailableTargetUnits('cups', 'dragonfruit');
    expect(units.sort()).toEqual(['liters', 'ml', 'tablespoons', 'teaspoons']);
  });

  it('returns [] for count units', () => {
    expect(getAvailableTargetUnits('whole', 'flour')).toEqual([]);
  });
});

describe('isCrossTypeConversion', () => {
  it('is true when unit types differ', () => {
    expect(isCrossTypeConversion('cups', 'grams')).toBe(true);
    expect(isCrossTypeConversion('cups', 'whole')).toBe(true);
  });

  it('is false when unit types match', () => {
    expect(isCrossTypeConversion('cups', 'ml')).toBe(false);
    expect(isCrossTypeConversion('oz', 'lbs')).toBe(false);
  });
});

describe('convertToSystem', () => {
  it('returns null for count units', () => {
    expect(convertToSystem(1, 'whole', 'us')).toBeNull();
  });

  it('picks ml for small metric volumes and liters for large', () => {
    expect(convertToSystem(1, 'cups', 'metric')).toEqual({ quantity: 237, unit: 'ml' });
    const large = convertToSystem(5, 'cups', 'metric');
    expect(large?.unit).toBe('liters');
    expect(large?.quantity).toBeCloseTo(1.2, 5);
  });

  it('picks the most readable US volume unit for the magnitude', () => {
    expect(convertToSystem(1, 'teaspoons', 'us')).toEqual({ quantity: 1, unit: 'teaspoons' });
    const cupScale = convertToSystem(500, 'ml', 'us');
    expect(cupScale?.unit).toBe('cups');
  });

  it('picks oz vs lbs by magnitude for US weight', () => {
    expect(convertToSystem(100, 'grams', 'us')).toEqual({ quantity: 3.5, unit: 'oz' });
    const heavy = convertToSystem(500, 'grams', 'us');
    expect(heavy?.unit).toBe('lbs');
    expect(heavy?.quantity).toBeCloseTo(1.1, 5);
  });

  it('always uses grams for metric weight', () => {
    expect(convertToSystem(2, 'lbs', 'metric')).toEqual({ quantity: 907, unit: 'grams' });
  });
});

describe('detectDominantSystem', () => {
  it('returns us when any US unit is present', () => {
    expect(detectDominantSystem(['cups'])).toBe('us');
    expect(detectDominantSystem(['ml', 'oz'])).toBe('us');
  });

  it('returns metric when only metric units are present', () => {
    expect(detectDominantSystem(['ml', 'grams'])).toBe('metric');
  });

  it('returns null when nothing is convertible', () => {
    expect(detectDominantSystem(['whole', 'cloves'])).toBeNull();
    expect(detectDominantSystem([])).toBeNull();
  });
});
