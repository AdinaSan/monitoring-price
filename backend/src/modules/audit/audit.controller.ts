import { Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { ApiTag } from '../../common/swagger/api-tags';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { AuditService } from './audit.service';
import { AUDIT_PAGE_EXAMPLE } from './dto/audit.examples';
import {
  type AuditEntry,
  AuditPageSchema,
  type AuditQuery,
  AuditQuerySchema,
} from './dto/audit.dto';

@AdminController('audit', ApiTag.AdminAudit)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions(Permission.UsersManage)
  @ApiOperation({
    summary: 'Журнал аудита',
    description: [
      'Постраничный журнал изменений: роли и регионы сотрудников, создание, отключение и включение,',
      'сброс пароля, завершение сеансов. Новые записи — первыми.',
      '',
      '- Кто вызывает: суперадмин (`users.manage`).',
      '- Фильтры: `entity` + `entity_id` (история объекта), `actor` (действия сотрудника), `action`, период `from`–`to`.',
      '- Попытки входа сюда не пишутся — они в журнале попыток входа.',
      '- Пароли, хеши и токены в `diff` не попадают никогда.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Страница журнала.',
    standardSchema: AuditPageSchema,
    example: AUDIT_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: AuditQuerySchema }) query: AuditQuery,
  ): Promise<Paginated<AuditEntry>> {
    return this.audit.list(query);
  }
}
