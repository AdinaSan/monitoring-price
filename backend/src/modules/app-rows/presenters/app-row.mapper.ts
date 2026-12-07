import { type PackUnit, RowStatus } from '../../../common/enums';
import type { taskRows } from '../../../database/schema';
import type { OfficeFeedback } from '../domain/office-feedback';
import type { AppRow } from '../dto/app-row.dto';
import type { AppRowPhoto } from '../dto/row-details-view.dto';
import type { PreviousPrice } from '../queries/previous-prices.repository';
import { rowDetailsView } from './row-details-view';

type TaskRow = typeof taskRows.$inferSelect;

export interface RowSku {
  id: string;
  code: string;
  name: string;
  packQty: number | null;
  packUnit: PackUnit | null;
  spec: string | null;
  ean: string | null;
  categoryId: string | null;
}

export interface RowContext {
  previous: PreviousPrice | null;
  /** Обратная связь офиса из истории (возврат, правка цены, благодарность). */
  office: OfficeFeedback;
  /** Маркет взят этим оператором (активная блокировка). */
  lockIsMine: boolean;
  /** Фото строки с подписанными ссылками. */
  photos: AppRowPhoto[];
}

/** Строку «Проверено офисом» оператор не меняет (правило 3); без своей блокировки — тоже. */
export function isRowEditable(status: RowStatus, lockIsMine: boolean): boolean {
  return lockIsMine && status !== RowStatus.OfficeChecked;
}

export function toAppRow(
  record: { row: TaskRow; sku: RowSku },
  context: RowContext,
): AppRow {
  const { row, sku } = record;
  return {
    id: row.id,
    version: row.version,
    category_id: sku.categoryId,
    sku: {
      id: sku.id,
      code: sku.code,
      name: sku.name,
      pack:
        sku.packQty === null || sku.packUnit === null
          ? null
          : { qty: sku.packQty, unit: sku.packUnit },
      spec: sku.spec,
      ean: sku.ean,
    },
    status: row.status,
    availability: row.availability,
    shelf_price: row.shelfPrice,
    regular_price: row.regularPrice,
    is_promo: row.isPromo,
    comment: row.comment,
    warnings: [...row.warnings],
    photo_requested: row.warnings.length > 0,
    previous:
      context.previous === null
        ? null
        : {
            shelf_price: context.previous.shelfPrice,
            regular_price: context.previous.regularPrice,
            collected_at: context.previous.collectedAt.toISOString(),
          },
    office_comment: context.office.comment,
    office_return_reason: context.office.returnReason,
    office_comment_author: context.office.commentAuthor,
    office_comment_at: context.office.commentAt?.toISOString() ?? null,
    office_edited: context.office.edited,
    office_thanks:
      context.office.thanks === null
        ? null
        : {
            author: context.office.thanks.author,
            at: context.office.thanks.at.toISOString(),
            comment: context.office.thanks.comment,
          },
    editable: isRowEditable(row.status, context.lockIsMine),
    ...rowDetailsView(row),
    photos: context.photos,
  };
}
