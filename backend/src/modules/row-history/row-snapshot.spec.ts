import { RowAvailability, RowStatus, RowWarning } from '../../common/enums';
import { diffRowStates, EMPTY_ROW_EXTRAS, type RowState } from './row-snapshot';

const NOT_MARKED: RowState = {
  ...EMPTY_ROW_EXTRAS,
  status: RowStatus.NotMarked,
  availability: null,
  shelfPrice: null,
  regularPrice: null,
  isPromo: false,
  comment: null,
  warnings: [],
};

describe('row history diff', () => {
  it('keeps only changed fields, in snake_case', () => {
    const entered: RowState = {
      ...NOT_MARKED,
      status: RowStatus.Attention,
      availability: RowAvailability.InStock,
      shelfPrice: 145_000,
      warnings: [RowWarning.PriceDeviation, RowWarning.ExtraZero],
    };
    expect(diffRowStates(NOT_MARKED, entered)).toEqual({
      before: {
        status: RowStatus.NotMarked,
        availability: null,
        shelf_price: null,
        warnings: [],
      },
      after: {
        status: RowStatus.Attention,
        availability: RowAvailability.InStock,
        shelf_price: 145_000,
        warnings: [RowWarning.PriceDeviation, RowWarning.ExtraZero],
      },
    });
  });

  it('returns empty objects when nothing changed', () => {
    expect(diffRowStates(NOT_MARKED, { ...NOT_MARKED })).toEqual({
      before: {},
      after: {},
    });
  });
});
