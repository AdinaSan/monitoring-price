import { Locale } from '../../../common/constants/locale.constants';
import { collectionPeriod } from './collection-period';

const TZ = 'Asia/Tashkent';
const at = (iso: string) => new Date(`${iso}+05:00`);

describe('collectionPeriod', () => {
  it('shows both collection days of one month in three languages', () => {
    const start = at('2026-12-21T00:00:00');
    const end = at('2026-12-24T00:00:00');
    expect(collectionPeriod(start, end, Locale.Ru, TZ)).toBe('21–23 дек');
    expect(collectionPeriod(start, end, Locale.Uz, TZ)).toBe('21–23-dek');
    expect(collectionPeriod(start, end, Locale.En, TZ)).toBe('Dec 21–23');
  });

  it('spans months and years, and a manual start in the middle of a day', () => {
    expect(
      collectionPeriod(
        at('2026-12-28T14:20:00'),
        at('2027-01-04T00:00:00'),
        Locale.Ru,
        TZ,
      ),
    ).toBe('28 дек – 3 янв');
  });

  it('is a single day for a one-day collection', () => {
    expect(
      collectionPeriod(
        at('2026-12-24T09:00:00'),
        at('2026-12-25T00:00:00'),
        Locale.Ru,
        TZ,
      ),
    ).toBe('24 дек');
  });
});
