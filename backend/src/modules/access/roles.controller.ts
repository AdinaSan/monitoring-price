import { Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { RequirePermissions } from './decorators/require-permissions.decorator';
import {
  ROLES_MATRIX_EXAMPLE,
  type RolesMatrixResponse,
  RolesMatrixResponseSchema,
} from './dto/roles-matrix.dto';
import { AccessService } from './access.service';
import { Permission } from './permission.enum';

@AdminController('roles', ApiTag.AdminRoles)
export class RolesController {
  constructor(private readonly access: AccessService) {}

  @Get('matrix')
  @RequirePermissions(Permission.UsersManage)
  @ApiOperation({
    summary: 'Матрица прав ролей',
    description: [
      'Возвращает матрицу «роль → права» для экрана «Роли» (вкладка «Что может каждая роль»).',
      '',
      '- Кто вызывает: суперадмин (`users.manage`).',
      '- Матрица задаётся на сервере и только читается; права текущего пользователя — в `GET /admin/me`.',
      '- `region_scope` показывает, ограничена ли роль назначенными регионами.',
      '- Побочных эффектов нет.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Матрица прав.',
    standardSchema: RolesMatrixResponseSchema,
    example: ROLES_MATRIX_EXAMPLE,
  })
  matrix(): RolesMatrixResponse {
    return this.access.rolesMatrix();
  }
}
