import { type IndexWave, WaveSource } from './index-wave';
import { shownWave, weekCandidates } from './week-candidates';

const wave = (id: string, day: number, regionId?: string): IndexWave => ({
  id,
  basketId: 'kvi',
  isoYear: 2026,
  number: 49,
  startsAt: new Date(Date.UTC(2026, 10, day)),
  endsAt: null,
  source: regionId === undefined ? WaveSource.Collected : WaveSource.Imported,
  regionId: regionId ?? null,
});
const ids = (waves: readonly IndexWave[]) => waves.map((item) => item.id);

describe('Collections of one basket in one ISO week', () => {
  it('one collected wave per candidate, the latest start first', () => {
    const candidates = weekCandidates([wave('mon', 23), wave('wed', 25)]);
    expect(candidates.map(ids)).toEqual([['wed'], ['mon']]);
  });

  it('imported waves (one per region) stay together and join each candidate', () => {
    const imported = [wave('tash', 23, 'tash'), wave('sam', 23, 'sam')];
    expect(weekCandidates(imported).map(ids)).toEqual([['tash', 'sam']]);
    expect(
      weekCandidates([...imported, wave('mon', 23), wave('wed', 25)]).map(ids),
    ).toEqual([
      ['wed', 'tash', 'sam'],
      ['mon', 'tash', 'sam'],
    ]);
  });

  it('names the collected wave; several imported ones have no single wave', () => {
    const [tash, sam] = [wave('tash', 23, 'tash'), wave('sam', 23, 'sam')];
    expect(shownWave([tash, wave('mon', 23)])?.id).toBe('mon');
    expect(shownWave([tash])?.id).toBe('tash');
    expect(shownWave([tash, sam])).toBeUndefined();
  });
});
