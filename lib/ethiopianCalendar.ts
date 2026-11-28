/**
 * Ethiopian (Ge'ez) calendar conversion utilities.
 *
 * The Ethiopian calendar has 13 months:
 *   - Months 1-12 have 30 days each.
 *   - Month 13 (Pagume) has 5 days, or 6 in an Ethiopian leap year.
 *   - Ethiopian leap years are those where (year % 4 === 3).
 *
 * Implemented via Julian Day Number (JDN) algorithm, mirroring
 * TimeErp/lead/ethiopian_calendar.py.
 */

export const ETHIOPIAN_MONTHS = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miyazya',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const;

export type EthiopianMonthName = typeof ETHIOPIAN_MONTHS[number];

export const ETHIOPIAN_EPOCH_JDN = 1724221;

export interface EthiopianDate {
  year: number;
  month: number; // 1-13
  day: number;   // 1-30 (or 1-6 for Pagume)
  monthName: EthiopianMonthName;
  text: string;
}

export function isEthiopianLeapYear(year: number): boolean {
  return ((year % 4) + 4) % 4 === 3;
}

export function ethiopianMonthLength(year: number, month: number): number {
  if (month < 1 || month > 13) {
    throw new Error('Ethiopian month must be between 1 and 13');
  }
  if (month === 13) {
    return isEthiopianLeapYear(year) ? 6 : 5;
  }
  return 30;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): [number, number, number] {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return [year, month, day];
}

export function ethiopianToJdn(year: number, month: number, day: number): number {
  if (month < 1 || month > 13) {
    throw new Error('Ethiopian month must be between 1 and 13');
  }
  const maxDay = ethiopianMonthLength(year, month);
  if (day < 1 || day > maxDay) {
    throw new Error(`Invalid Ethiopian day ${day} for month ${month} year ${year}`);
  }
  return (
    ETHIOPIAN_EPOCH_JDN +
    365 * (year - 1) +
    Math.floor((year - 1) / 4) +
    30 * (month - 1) +
    day -
    1
  );
}

export function jdnToEthiopian(jdn: number): [number, number, number] {
  const r = ((jdn - ETHIOPIAN_EPOCH_JDN) % 1461 + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIAN_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460) +
    1;
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return [year, month, day];
}

function parseDateInput(input: Date | string): Date {
  if (input instanceof Date) return input;
  // If string like "2026-11-21" or "2026-11-21T00:00:00"
  if (typeof input === 'string') {
    const parts = input.split('T')[0].split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
  }
  return new Date(input);
}

export function toEthiopian(dateInput: Date | string): EthiopianDate {
  const d = parseDateInput(dateInput);
  const [year, month, day] = jdnToEthiopian(
    gregorianToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate())
  );
  const monthName = ETHIOPIAN_MONTHS[month - 1] || 'Meskerem';
  return {
    year,
    month,
    day,
    monthName,
    text: `${day} ${monthName} ${year} EC`,
  };
}

export function toGregorian(year: number, month: number, day: number): Date {
  const [gy, gm, gd] = jdnToGregorian(ethiopianToJdn(year, month, day));
  return new Date(gy, gm - 1, gd);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getMonthBounds(
  year: number,
  month: number
): { start: Date; end: Date; startDateIso: string; endDateIso: string } {
  const start = toGregorian(year, month, 1);
  const length = ethiopianMonthLength(year, month);
  const end = new Date(start);
  end.setDate(end.getDate() + length - 1);
  return {
    start,
    end,
    startDateIso: toIsoDate(start),
    endDateIso: toIsoDate(end),
  };
}

export function formatEthiopianDate(dateInput: Date | string): string {
  return toEthiopian(dateInput).text;
}

export function formatEthiopianRange(startInput: Date | string, endInput: Date | string): string {
  const s = toEthiopian(startInput);
  const e = toEthiopian(endInput);
  if (s.year === e.year && s.month === e.month) {
    return `${s.monthName} ${s.day} – ${e.day}, ${s.year} EC`;
  }
  if (s.year === e.year) {
    return `${s.monthName} ${s.day} – ${e.monthName} ${e.day}, ${s.year} EC`;
  }
  return `${s.monthName} ${s.day}, ${s.year} EC – ${e.monthName} ${e.day}, ${e.year} EC`;
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatGregorianRange(startInput: Date | string, endInput: Date | string): string {
  const s = parseDateInput(startInput);
  const e = parseDateInput(endInput);
  if (s.getFullYear() === e.getFullYear()) {
    if (s.getMonth() === e.getMonth()) {
      return `${s.getDate()} – ${e.getDate()} ${MONTH_ABBR[s.getMonth()]} ${s.getFullYear()}`;
    }
    return `${s.getDate()} ${MONTH_ABBR[s.getMonth()]} – ${e.getDate()} ${MONTH_ABBR[e.getMonth()]} ${s.getFullYear()}`;
  }
  return `${s.getDate()} ${MONTH_ABBR[s.getMonth()]} ${s.getFullYear()} – ${e.getDate()} ${MONTH_ABBR[e.getMonth()]} ${e.getFullYear()}`;
}

export function dualRangeLabel(startInput: Date | string, endInput: Date | string): string {
  return `${formatEthiopianRange(startInput, endInput)} (${formatGregorianRange(startInput, endInput)})`;
}
