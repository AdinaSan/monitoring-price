import { Injectable } from '@nestjs/common';
import { Locale } from '../../../common/constants/locale.constants';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { Clock } from '../../../common/time/clock';
import { NO_OFFICE_FEEDBACK } from '../domain/office-feedback';
import { canViewTask } from '../domain/task-access';
import type {
  AppCategory,
  TaskRowsQuery,
  TaskRowsResponse,
} from '../dto/task-rows.dto';
import { toAppRow } from '../presenters/app-row.mapper';
import { lockIsMine, toAppTask } from '../presenters/app-task.mapper';
import { RowPhotosView } from '../presenters/row-photos';
import { OfficeFeedbackRepository } from '../queries/office-feedback.repository';
import { PreviousPricesRepository } from '../queries/previous-prices.repository';
import { TaskHeaderRepository } from '../queries/task-header.repository';
import { TaskRowsQueryRepository } from '../queries/task-rows-query.repository';
import { CollectionSettingsService } from './collection-settings.service';

type CategoryRow = Awaited<
  ReturnType<TaskRowsQueryRepository['categories']>
>[number];

function categoryName(
  category: CategoryRow,
  locale: Locale | undefined,
): string {
  if (locale === Locale.Uz && category.nameUz !== null) {
    return category.nameUz;
  }
  if (locale === Locale.En && category.nameEn !== null) {
    return category.nameEn;
  }
  return category.nameRu;
}

/**
 * Строки задания для «Список SKU» (BE-3.04): шапка `AppTask`, категории со счётчиками,
 * строки по фильтрам с прошлой ценой (один LATERAL-запрос) и обратной связью офиса (возврат, правка, «Спасибо»).
 * Чтение блокировку не продлевает.
 */
@Injectable()
export class TaskRowsService {
  constructor(
    private readonly headers: TaskHeaderRepository,
    private readonly rows: TaskRowsQueryRepository,
    private readonly previous: PreviousPricesRepository,
    private readonly office: OfficeFeedbackRepository,
    private readonly settings: CollectionSettingsService,
    private readonly clock: Clock,
    private readonly photos: RowPhotosView,
  ) {}

  async list(
    operatorId: string,
    taskId: string,
    query: TaskRowsQuery,
  ): Promise<TaskRowsResponse> {
    const now = this.clock.now();
    const [header, operator, freeChoiceEnabled] = await Promise.all([
      this.headers.find(taskId),
      this.headers.operator(operatorId),
      this.settings.freeChoiceEnabled(),
    ]);
    if (header === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const mine = lockIsMine(header, operatorId, now);
    const allowed = canViewTask({
      operatorId,
      lockIsMine: mine,
      assignedOperatorId: header.task.operatorId,
      taskRegionId: header.task.regionId,
      waveStatus: header.wave.status,
      freeChoiceEnabled,
      operatorRegionIds: operator.regionIds,
    });
    if (!allowed) {
      throw new DomainException(ErrorCode.TASK_NOT_AVAILABLE, {
        task_id: taskId,
      });
    }
    const [progress, categories, rows] = await Promise.all([
      this.headers.progress(taskId),
      this.rows.categories(taskId),
      this.rows.rows(taskId, {
        categoryId: query.category_id,
        statuses: query.status,
        search: query.q,
      }),
    ]);
    const rowIds = rows.map(({ row }) => row.id);
    const [previous, office, photos] = await Promise.all([
      this.previous.forRows(rowIds),
      this.office.forRows(rows.map(({ row }) => row)),
      this.photos.forRows(rowIds),
    ]);
    return {
      task: toAppTask(header, progress, operatorId, now),
      categories: categories.map((category): AppCategory => ({
        id: category.id,
        name: categoryName(category, operator.locale),
        total: category.total,
        done: category.done,
      })),
      rows: rows.map((record) =>
        toAppRow(record, {
          previous: previous.get(record.row.id) ?? null,
          office: office.get(record.row.id) ?? NO_OFFICE_FEEDBACK,
          lockIsMine: mine,
          photos: photos.get(record.row.id) ?? [],
        }),
      ),
    };
  }
}
