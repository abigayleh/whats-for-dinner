import { describe, expect, it } from 'vitest';

import {
  parseIsoDurationToMinutes,
  parseServingsFromYield,
  resolveCookTimeMinutes,
} from '../app/utils/parseRecipeMeta';

describe('parseIsoDurationToMinutes', () => {
  it('parses hours and minutes', () => {
    expect(parseIsoDurationToMinutes('PT30M')).toBe(30);
    expect(parseIsoDurationToMinutes('PT1H')).toBe(60);
    expect(parseIsoDurationToMinutes('PT1H30M')).toBe(90);
    expect(parseIsoDurationToMinutes('PT2H15M')).toBe(135);
  });

  it('handles days and rounds seconds', () => {
    expect(parseIsoDurationToMinutes('P1DT2H')).toBe(26 * 60);
    expect(parseIsoDurationToMinutes('PT90S')).toBe(2);
    expect(parseIsoDurationToMinutes('PT30S')).toBe(1);
  });

  it('reads a bare integer string as minutes', () => {
    expect(parseIsoDurationToMinutes('45')).toBe(45);
  });

  it('accepts decimal components', () => {
    expect(parseIsoDurationToMinutes('PT0.5H')).toBe(30);
    expect(parseIsoDurationToMinutes('PT1.5H')).toBe(90);
  });

  it('rejects an implausibly long duration', () => {
    expect(parseIsoDurationToMinutes('PT99999999H')).toBeNull();
  });

  it('accepts a numeric value as minutes', () => {
    expect(parseIsoDurationToMinutes(20)).toBe(20);
  });

  it('rejects empty, zero, and non-durations', () => {
    expect(parseIsoDurationToMinutes('PT0M')).toBeNull();
    expect(parseIsoDurationToMinutes('P')).toBeNull();
    expect(parseIsoDurationToMinutes('P1M')).toBeNull(); // 1 month, not a cook time
    expect(parseIsoDurationToMinutes('soon')).toBeNull();
    expect(parseIsoDurationToMinutes(undefined)).toBeNull();
    expect(parseIsoDurationToMinutes(null)).toBeNull();
  });
});

describe('resolveCookTimeMinutes', () => {
  it('prefers totalTime when present', () => {
    expect(resolveCookTimeMinutes({ totalTime: 'PT45M', prepTime: 'PT10M', cookTime: 'PT20M' })).toBe(45);
  });

  it('sums prep and cook when there is no total', () => {
    expect(resolveCookTimeMinutes({ prepTime: 'PT10M', cookTime: 'PT20M' })).toBe(30);
  });

  it('uses whichever single value is present', () => {
    expect(resolveCookTimeMinutes({ cookTime: 'PT25M' })).toBe(25);
    expect(resolveCookTimeMinutes({ prepTime: 'PT15M' })).toBe(15);
  });

  it('is null when nothing is present', () => {
    expect(resolveCookTimeMinutes({})).toBeNull();
  });
});

describe('parseServingsFromYield', () => {
  it('reads numbers and numeric strings', () => {
    expect(parseServingsFromYield(4)).toBe(4);
    expect(parseServingsFromYield('4')).toBe(4);
  });

  it('extracts the first integer from text and ranges', () => {
    expect(parseServingsFromYield('4 servings')).toBe(4);
    expect(parseServingsFromYield('Serves 6')).toBe(6);
    expect(parseServingsFromYield('4-6 servings')).toBe(4);
  });

  it('takes the first PARSEABLE entry of an array, skipping unusable ones', () => {
    expect(parseServingsFromYield(['8 servings', '8'])).toBe(8);
    expect(parseServingsFromYield(['a crowd', '4'])).toBe(4);
    expect(parseServingsFromYield([{}, null, '6'])).toBe(6);
  });

  it('rejects an implausibly large count from malformed data', () => {
    expect(parseServingsFromYield('99999999999999999999')).toBeNull();
    expect(parseServingsFromYield(5000)).toBeNull();
  });

  it('is null for objects and non-numeric text', () => {
    expect(parseServingsFromYield('several')).toBeNull();
    expect(parseServingsFromYield(undefined)).toBeNull();
    expect(parseServingsFromYield(0)).toBeNull();
    expect(parseServingsFromYield([{}])).toBeNull();
  });
});
