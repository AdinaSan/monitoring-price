import { RowEventAction, RowStatus } from '../../../common/enums';
import { ReturnReason } from '../../review/review.enums';

/** Последнее событие офиса по строке (по одному на каждое действие). */
export interface OfficeEvent {
  action: RowEventAction;
  comment: string | null;
  reason: string | null;
  rowVersion: number;
  at: Date;
  actorName: string | null;
}

/** Благодарность офиса («Спасибо»). */
export interface OfficeThanks {
  author: string | null;
  at: Date;
  comment: string | null;
}

/** Что оператор видит от офиса по строке: возврат, правка цены, благодарность. */
export interface OfficeFeedback {
  comment: string | null;
  returnReason: ReturnReason | null;
  commentAuthor: string | null;
  commentAt: Date | null;
  edited: boolean;
  thanks: OfficeThanks | null;
}

export const NO_OFFICE_FEEDBACK: OfficeFeedback = {
  comment: null,
  returnReason: null,
  commentAuthor: null,
  commentAt: null,
  edited: false,
  thanks: null,
};

/** Статусы, для которых офис что-то сообщает оператору. */
export const OFFICE_FEEDBACK_STATUSES: readonly RowStatus[] = [
  RowStatus.Rework,
  RowStatus.OfficeChecked,
];

function returnReason(code: string | null): ReturnReason | null {
  return Object.values(ReturnReason).find((reason) => reason === code) ?? null;
}

/**
 * Обратная связь офиса по статусу строки: «На доработке» — последний возврат; «Проверено офисом» —
 * правил ли офис цену при принятии (правка в той же или более поздней версии, чем принятие)
 * и благодарность. В остальных статусах — пусто (прежние возвраты уже отработаны).
 */
export function officeFeedback(
  status: RowStatus,
  events: readonly OfficeEvent[],
): OfficeFeedback {
  const last = (action: RowEventAction) =>
    events.find((event) => event.action === action);
  if (status === RowStatus.Rework) {
    const returned = last(RowEventAction.Return);
    return returned === undefined
      ? NO_OFFICE_FEEDBACK
      : {
          ...NO_OFFICE_FEEDBACK,
          comment: returned.comment,
          returnReason: returnReason(returned.reason),
          commentAuthor: returned.actorName,
          commentAt: returned.at,
        };
  }
  if (status === RowStatus.OfficeChecked) {
    const accepted = last(RowEventAction.Accept);
    const edit = last(RowEventAction.Edit);
    const thanks = last(RowEventAction.Thanks);
    return {
      ...NO_OFFICE_FEEDBACK,
      edited:
        edit !== undefined &&
        (accepted === undefined || edit.rowVersion >= accepted.rowVersion),
      thanks:
        thanks === undefined
          ? null
          : {
              author: thanks.actorName,
              at: thanks.at,
              comment: thanks.comment,
            },
    };
  }
  return NO_OFFICE_FEEDBACK;
}
