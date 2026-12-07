import { collectionDays, MAX_COLLECTION_DAYS } from './collection-days';

const TZ = 'Asia/Tashkent';
/** Волна 14–16 декабря (срок — 17-е 00:00 по Ташкенту). */
const WINDOW = {
  startsAt: new Date('2026-12-13T19:00:00Z'),
  endsAt: new Date('2026-12-16T19:00:00Z'),
};
const KVI = 'basket-kvi';
const SKVI = 'basket-skvi';

describe('collectionDays', () => {
  it('lists every wave day, stacks baskets and marks today and future days', () => {
    const result = collectionDays({
      windows: [WINDOW],
      counts: [
        { date: '2026-12-14', basketId: KVI, rows: 60 },
        { date: '2026-12-14', basketId: SKVI, rows: 44 },
        { date: '2026-12-15', basketId: KVI, rows: 10 },
      ],
      now: new Date('2026-12-15T07:00:00Z'),
      timeZone: TZ,
    });
    expect(result.checkedTotal).toBe(114);
    expect(result.checkedToday).toBe(10);
    expect(result.days.map((day) => day.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
    ]);
    expect(result.days[0]).toEqual({
      date: '2026-12-14',
      is_today: false,
      is_future: false,
      total: 104,
      by_basket: [
        { basket_id: KVI, rows: 60 },
        { basket_id: SKVI, rows: 44 },
      ],
    });
    expect(result.days[1]).toMatchObject({ is_today: true, total: 10 });
    expect(result.days[2]).toMatchObject({
      is_future: true,
      total: 0,
      by_basket: [],
    });
  });

  it('extends the range with late entries after the deadline', () => {
    const result = collectionDays({
      windows: [WINDOW],
      counts: [{ date: '2026-12-19', basketId: KVI, rows: 3 }],
      now: new Date('2026-12-20T07:00:00Z'),
      timeZone: TZ,
    });
    expect(result.days.at(-1)).toMatchObject({ date: '2026-12-19', total: 3 });
    expect(result.days).toHaveLength(6);
  });

  it('returns no days without waves and caps very long ranges', () => {
    expect(
      collectionDays({
        windows: [],
        counts: [],
        now: new Date(),
        timeZone: TZ,
      }).days,
    ).toEqual([]);
    const long = collectionDays({
      windows: [
        {
          startsAt: new Date('2026-01-01T00:00:00Z'),
          endsAt: new Date('2026-12-01T00:00:00Z'),
        },
      ],
      counts: [],
      now: new Date('2026-01-02T00:00:00Z'),
      timeZone: TZ,
    });
    expect(long.days).toHaveLength(MAX_COLLECTION_DAYS);
  });
});
