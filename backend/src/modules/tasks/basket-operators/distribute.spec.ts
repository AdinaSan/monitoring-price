import { distribute, type FreeTask, type RegionOperator } from './distribute';

const TASHKENT = 'tashkent';
const SAMARKAND = 'samarkand';

const tasks = (regionId: string, count: number): FreeTask[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${regionId}-${String(index)}`,
    regionId,
  }));
const operator = (operatorId: string, regionId: string): RegionOperator => ({
  operatorId,
  regionId,
});
const countOf = (
  shares: ReturnType<typeof distribute>,
  operatorId: string,
): number => shares.filter((share) => share.operatorId === operatorId).length;

describe('distribute', () => {
  it('splits the stores of a region evenly between its operators', () => {
    const shares = distribute(
      tasks(TASHKENT, 5),
      [operator('a', TASHKENT), operator('b', TASHKENT)],
      new Map(),
    );
    expect(countOf(shares, 'a')).toBe(3);
    expect(countOf(shares, 'b')).toBe(2);
  });

  it('counts the stores an operator already has in the wave', () => {
    const shares = distribute(
      tasks(TASHKENT, 2),
      [operator('a', TASHKENT), operator('b', TASHKENT)],
      new Map([['a', 2]]),
    );
    expect(countOf(shares, 'b')).toBe(2);
  });

  it('leaves the stores of a region without operators free', () => {
    const shares = distribute(
      [...tasks(TASHKENT, 1), ...tasks(SAMARKAND, 1)],
      [operator('a', TASHKENT)],
      new Map(),
    );
    expect(shares).toEqual([{ taskId: 'tashkent-0', operatorId: 'a' }]);
  });

  it('balances an operator working in two regions across both', () => {
    const shares = distribute(
      [...tasks(TASHKENT, 2), ...tasks(SAMARKAND, 2)],
      [
        operator('a', TASHKENT),
        operator('a', SAMARKAND),
        operator('b', SAMARKAND),
      ],
      new Map(),
    );
    expect(countOf(shares, 'a')).toBe(2);
    expect(countOf(shares, 'b')).toBe(2);
  });
});
