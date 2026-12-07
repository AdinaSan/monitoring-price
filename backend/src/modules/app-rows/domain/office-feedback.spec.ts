import { RowEventAction, RowStatus } from '../../../common/enums';
import { ReturnReason } from '../../review/review.enums';
import {
  NO_OFFICE_FEEDBACK,
  type OfficeEvent,
  officeFeedback,
} from './office-feedback';

const AT = new Date('2026-12-14T09:20:00.000Z');

const event = (
  action: RowEventAction,
  patch: Partial<OfficeEvent> = {},
): OfficeEvent => ({
  action,
  comment: null,
  reason: null,
  rowVersion: 3,
  at: AT,
  actorName: 'Малика Турсунова',
  ...patch,
});

describe('officeFeedback', () => {
  it('shows the last return for a row in rework', () => {
    const result = officeFeedback(RowStatus.Rework, [
      event(RowEventAction.Return, {
        comment: 'Цена на фото 12 900',
        reason: ReturnReason.Price,
      }),
    ]);
    expect(result).toMatchObject({
      comment: 'Цена на фото 12 900',
      returnReason: ReturnReason.Price,
      commentAuthor: 'Малика Турсунова',
      commentAt: AT,
      edited: false,
      thanks: null,
    });
  });

  it('drops an unknown reason code', () => {
    const result = officeFeedback(RowStatus.Rework, [
      event(RowEventAction.Return, { reason: 'legacy' }),
    ]);
    expect(result.returnReason).toBeNull();
  });

  it('marks a price edited at acceptance and carries the thanks', () => {
    const result = officeFeedback(RowStatus.OfficeChecked, [
      event(RowEventAction.Accept),
      event(RowEventAction.Edit),
      event(RowEventAction.Thanks, { comment: 'Спасибо!' }),
    ]);
    expect(result.edited).toBe(true);
    expect(result.thanks).toEqual({
      author: 'Малика Турсунова',
      at: AT,
      comment: 'Спасибо!',
    });
  });

  it('ignores an edit from before the latest acceptance', () => {
    const result = officeFeedback(RowStatus.OfficeChecked, [
      event(RowEventAction.Accept, { rowVersion: 5 }),
      event(RowEventAction.Edit, { rowVersion: 3 }),
    ]);
    expect(result.edited).toBe(false);
  });

  it('is empty in other statuses', () => {
    expect(
      officeFeedback(RowStatus.Entered, [event(RowEventAction.Return)]),
    ).toBe(NO_OFFICE_FEEDBACK);
  });
});
