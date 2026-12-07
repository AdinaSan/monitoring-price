import { Body, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import {
  OFFLINE_SYNC_MAX_ITEMS,
  type SyncRowsRequest,
  SyncRowsRequestSchema,
  type SyncRowsResponse,
  SyncRowsResponseSchema,
} from './dto/offline-sync.dto';
import { OfflineSyncService } from './services/offline-sync.service';

const SYNC_ROWS_DESCRIPTION = [
  'Отправляет очередь строк, накопленную на телефоне без связи (WA-4.05; ТЗ §11 «Нет связи», «Блокировка истекла без связи»).',
  '',
  `- До ${String(OFFLINE_SYNC_MAX_ITEMS)} изменений в пакете, обрабатываются по порядку, каждое — отдельной транзакцией. Ответ 200 всегда, итог — по каждому изменению.`,
  '- Дубли: `key` изменения — тот же ключ идемпотентности, что у `PATCH /app/rows/{id}`. Повтор пакета или изменения, уже сохранённого обычным PATCH, возвращает `applied` без повторной записи.',
  '- Блокировка маркета моя — как обычное сохранение (продлевает блокировку); строка изменена или принята офисом — `conflict` без пометки.',
  '- Блокировка истекла: ввод применяется, если маркет свободен (или снова мой), не закрыт и строку никто не менял (версия совпала). Иначе приоритет у офиса — `conflict`, `marked: true`: строка не меняется, получает пометку для офиса, присланные значения — в истории строки (`offline_conflict`).',
  '- Маркет, который оператор никогда не брал, — `rejected` с `TASK_NOT_LOCKED_BY_YOU`; базар не в базаре или скрытое промо — `rejected` с `VALIDATION_FAILED`. Изменение, не прошедшее схему (пустая цена при «Есть» и т.п.), отклоняет весь пакет: 422 `VALIDATION_FAILED` с путём `items.N…` — телефон проверяет форму теми же правилами до постановки в очередь.',
  '- Источник изменения в истории — `offline_sync`, время ввода — `saved_at` (не позже времени сервера).',
  '- Телефон удаляет из очереди всё, кроме сетевых сбоев и 5xx; по `conflict` показывает актуальную строку.',
].join('\n');

@AppController('sync', ApiTag.AppRows)
export class AppSyncController {
  constructor(private readonly sync: OfflineSyncService) {}

  @Post('rows')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отправить офлайн-очередь строк',
    description: SYNC_ROWS_DESCRIPTION,
  })
  @ApiOkResponse({
    description: 'Итог по каждому изменению в порядке `items`.',
    standardSchema: SyncRowsResponseSchema,
  })
  @ApiStandardErrors()
  rows(
    @Body({ schema: SyncRowsRequestSchema }) body: SyncRowsRequest,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<SyncRowsResponse> {
    return this.sync.sync(operator.operatorId, body);
  }
}
