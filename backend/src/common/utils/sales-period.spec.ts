import { parseSalesPeriod } from './sales-period';

describe('sales period from the volume column header (Q-26)', () => {
  it.each([
    [
      'Объём продаж 12.09 - 22.09',
      '2026-11-04',
      { from: '2026-09-12', to: '2026-09-22' },
    ],
    [
      'Объём продаж 29.03–07.04',
      '2026-04-08',
      { from: '2026-03-29', to: '2026-04-07' },
    ],
    [
      'Объём продаж 25.12 - 03.01',
      '2027-01-05',
      { from: '2026-12-25', to: '2027-01-03' },
    ],
    [
      'Объём продаж 20.12 - 30.12',
      '2027-01-05',
      { from: '2026-12-20', to: '2026-12-30' },
    ],
  ])('%s, version from %s', (header, validFrom, expected) => {
    expect(parseSalesPeriod(header, validFrom)).toEqual(expected);
  });

  it('returns null without a period or with an impossible date', () => {
    expect(
      parseSalesPeriod('Объём продаж (посл 10дн)', '2026-11-04'),
    ).toBeNull();
    expect(
      parseSalesPeriod('Объём продаж 31.02 - 10.03', '2026-11-04'),
    ).toBeNull();
  });
});
