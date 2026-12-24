import { representativeWave, representativeWaves } from './representative-wave';

const wave = (id: string, day: number, basketId = 'kvi') => ({
  id,
  startsAt: new Date(Date.UTC(2026, 11, day)),
  basket: { id: basketId },
});

describe('representative wave of a week with several collections', () => {
  const monday = wave('monday', 14);
  const wednesday = wave('wednesday', 16);

  it('takes the latest started collection that has data', () => {
    const both = new Set(['monday', 'wednesday']);
    expect(representativeWave([monday, wednesday], both)).toBe(wednesday);
    expect(representativeWave([monday, wednesday], new Set(['monday']))).toBe(
      monday,
    );
  });

  it('falls back to the latest started one; no collections — undefined', () => {
    expect(representativeWave([wednesday, monday], new Set())).toBe(wednesday);
    expect(representativeWave<typeof monday>([], new Set())).toBeUndefined();
  });

  it('keeps one collection per basket', () => {
    const other = wave('other', 15, 'fruit');
    expect(
      representativeWaves(
        [monday, wednesday, other],
        new Set(['monday', 'other']),
      ),
    ).toEqual([monday, other]);
  });
});
