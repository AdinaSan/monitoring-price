import { HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { OfficeUnlockService } from './office-unlock.service';

export const TaskIdSchema = z.uuid().meta({
  description: 'Id задания (маркет × корзина в волне).',
  example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b10',
});

@AdminController('tasks', ApiTag.AdminLocks)
export class AdminLocksController {
  constructor(private readonly unlocks: OfficeUnlockService) {}

  @Post(':id/unlock')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Снять блокировку маркета',
    description: [
      'Освобождает маркет, взятый оператором: дашборд «Сейчас в маркетах» → «Снять блокировку» (ТЗ §5, §7 правило 1).',
      '',
      '- Кто вызывает: менеджер своих регионов и суперадмин (`operators.manage`). Маркет чужого региона — 403 `FORBIDDEN` (`details.reason = region_not_allowed`).',
      '- Данные оператора сохраняются; маркет «В работе» без единой отмеченной строки возвращается в «Не начат», взятый в режиме свободного выбора — снова свободен.',
      '- Нет активной блокировки (уже освобождён, истёк) — 204 без изменений: повтор безопасен.',
      '- Побочные эффекты: блокировка закрывается с причиной `unlocked_by_office` и автором, запись в аудит (`task_locks`, `unlock`); SSE `task.released` (`reason = unlocked_by_office`) офису региона, держателю и операторам региона (если маркет свободный), `task.changed` — если изменился статус.',
    ].join('\n'),
  })
  @ApiNoContentResponse({ description: 'Блокировка снята или её не было.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  unlock(
    @Param('id', { schema: TaskIdSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.unlocks.unlock(id, admin.regionScope, actor);
  }
}
