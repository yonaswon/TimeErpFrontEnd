import { describe, it, expect } from 'vitest';
import {
  toEthiopian,
  toGregorian,
  getMonthBounds,
  isEthiopianLeapYear,
  ethiopianMonthLength,
  dualRangeLabel,
  formatEthiopianDate,
} from './ethiopianCalendar';

describe('ethiopianCalendar', () => {
  it('converts known anchor 1 Meskerem 2019 to 11 Sep 2026', () => {
    const gDate = new Date(2026, 8, 11); // Month 8 is Sep in JS 0-indexed
    const eth = toEthiopian(gDate);
    expect(eth.year).toBe(2019);
    expect(eth.month).toBe(1);
    expect(eth.day).toBe(1);
    expect(eth.monthName).toBe('Meskerem');
    expect(eth.text).toBe('1 Meskerem 2019 EC');

    const backToG = toGregorian(2019, 1, 1);
    expect(backToG.getFullYear()).toBe(2026);
    expect(backToG.getMonth()).toBe(8);
    expect(backToG.getDate()).toBe(11);
  });

  it('handles leap years correctly', () => {
    expect(isEthiopianLeapYear(2015)).toBe(true);
    expect(isEthiopianLeapYear(2016)).toBe(false);
    expect(ethiopianMonthLength(2015, 13)).toBe(6);
    expect(ethiopianMonthLength(2016, 13)).toBe(5);
  });

  it('computes month bounds for Meskerem 2019', () => {
    const bounds = getMonthBounds(2019, 1);
    expect(bounds.startDateIso).toBe('2026-09-11');
    expect(bounds.endDateIso).toBe('2026-10-10');
  });

  it('formats dual range label accurately', () => {
    const label = dualRangeLabel('2026-09-11', '2026-10-10');
    expect(label).toContain('Meskerem 1 – 30, 2019 EC');
    expect(label).toContain('11 Sep – 10 Oct 2026');
  });
});
