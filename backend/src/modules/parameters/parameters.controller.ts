import { Body, Get, Param, Patch } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import type { SystemParameterKey } from '../../common/enums';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  PARAMETER_EXAMPLE,
  ParameterKeyParamSchema,
  ParameterListSchema,
  ParameterSchema,
  type SystemParameter,
  type UpdateParameterRequest,
  UpdateParameterRequestSchema,
} from './dto/parameter.dto';
import { PARAMETERS_DOCS } from './parameters.docs';
import { ParametersAdminService } from './parameters-admin.service';

@AdminController('params', ApiTag.AdminParameters)
@RequirePermissions(Permission.SettingsManage)
export class ParametersController {
  constructor(private readonly parameters: ParametersAdminService) {}

  @Get()
  @ApiOperation({
    summary: 'Параметры системы',
    description: PARAMETERS_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Все параметры.',
    standardSchema: ParameterListSchema,
    example: { items: [PARAMETER_EXAMPLE] },
  })
  async list(): Promise<{ items: SystemParameter[] }> {
    return { items: await this.parameters.list() };
  }

  @Patch(':key')
  @ApiOperation({
    summary: 'Изменить параметр',
    description: PARAMETERS_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Параметр после изменения.',
    standardSchema: ParameterSchema,
    example: PARAMETER_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.PARAMETER_VALUE_INVALID, {
    description:
      'Значение не подходит по типу, диапазону, формату или связи с другим параметром.',
    details: {
      key: 'lock_timeout_minutes',
      reason: 'below_min',
      value_type: 'integer',
      min: 5,
      max: 1440,
    },
  })
  @ApiStandardErrors()
  update(
    @Param('key', { schema: ParameterKeyParamSchema }) key: SystemParameterKey,
    @Body({ schema: UpdateParameterRequestSchema })
    body: UpdateParameterRequest,
    @Actor() actor: ActorContext,
  ): Promise<SystemParameter> {
    return this.parameters.update(key, body.value, actor);
  }
}
