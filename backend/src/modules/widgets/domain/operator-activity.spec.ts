import { OperatorRatingSort } from '../widget.enums';
import {
  mergeOperatorActivity,
  qualityRanking,
  qualityTotals,
  rankOperators,
} from './operator-activity';

const activity = mergeOperatorActivity(
  [
    {
      operatorId: 'a',
      fullName: 'Азиз К.',
      rows: 200,
      withWarnings: 8,
      stores: 4,
    },
    {
      operatorId: 'b',
      fullName: 'Дилноза Ю.',
      rows: 400,
      withWarnings: 4,
      stores: 5,
    },
    {
      operatorId: 'c',
      fullName: 'Шахзод Р.',
      rows: 100,
      withWarnings: 0,
      stores: 2,
    },
  ],
  [
    { operatorId: 'a', returned: 6, corrected: 4, errors: 8 },
    { operatorId: 'b', returned: 2, corrected: 0, errors: 2 },
  ],
  [
    { operatorId: 'a', fullName: 'Азиз К.', visits: 4, minutes: 400 },
    { operatorId: 'b', fullName: 'Дилноза Ю.', visits: 5, minutes: 450 },
    { operatorId: 'd', fullName: 'Малика Т.', visits: 1, minutes: 30 },
  ],
);

describe('operator activity (BE-7.04)', () => {
  it('merges rows, office remarks and visits per operator', () => {
    expect(activity.find((item) => item.operator.id === 'a')).toMatchObject({
      rows: 200,
      visits: 4,
      averageVisitMinutes: 100,
      returned: 6,
      corrected: 4,
      errors: 8,
      warningPercent: 4,
      errorPercent: 4,
    });
    expect(activity.find((item) => item.operator.id === 'd')).toMatchObject({
      rows: 0,
      averageVisitMinutes: 30,
      errorPercent: null,
    });
    expect(activity.find((item) => item.operator.id === 'c')).toMatchObject({
      visits: 0,
      averageVisitMinutes: null,
      errorPercent: 0,
    });
  });

  it('ranks by rows, stores, speed and quality', () => {
    const ids = (sort: OperatorRatingSort) =>
      rankOperators(activity, sort, 10).map((item) => item.operator.id);
    expect(ids(OperatorRatingSort.Rows)).toEqual(['b', 'a', 'c', 'd']);
    expect(ids(OperatorRatingSort.Stores)).toEqual(['b', 'a', 'c', 'd']);
    expect(ids(OperatorRatingSort.Speed)).toEqual(['d', 'b', 'a', 'c']);
    expect(ids(OperatorRatingSort.Quality)).toEqual(['c', 'b', 'a', 'd']);
    expect(rankOperators(activity, OperatorRatingSort.Rows, 1)).toHaveLength(1);
  });

  it('puts the worst input quality first and sums the totals', () => {
    expect(
      qualityRanking(activity, 10).map((item) => item.operator.id),
    ).toEqual(['a', 'b', 'c']);
    expect(qualityTotals(activity)).toEqual({
      rows: 700,
      withWarnings: 12,
      returned: 8,
      corrected: 4,
      errors: 10,
      warningPercent: 1.7,
      errorPercent: 1.4,
    });
  });
});
