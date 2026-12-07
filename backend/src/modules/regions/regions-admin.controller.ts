import { Body, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { RegionIdParamSchema } from './dto/region.dto';
import {
  type CreateRegionRequest,
  CreateRegionRequestSchema,
  REGION_ADMIN_EXAMPLE,
  type RegionAdmin,
  RegionAdminSchema,
  type UpdateRegionRequest,
  UpdateRegionRequestSchema,
} from './dto/region-admin.dto';
import { REGIONS_DOCS } from './regions.docs';
import { RegionsAdminService } from './regions-admin.service';

const CODE_TAKEN = {
  description: 'Регион с таким кодом уже есть. `details.field = code`.',
  details: { field: 'code' },
};

/** Изменение справочника регионов — только суперадмин. */
@AdminController('regions', ApiTag.AdminRegions)
@RequirePermissions(Permission.SettingsManage)
export class RegionsAdminController {
  constructor(private readonly regions: RegionsAdminService) {}

  @Post()
  @ApiOperation({ summary: 'Создать регион', description: REGIONS_DOCS.create })
  @ApiCreatedResponse({
    description: 'Регион создан.',
    standardSchema: RegionAdminSchema,
    example: REGION_ADMIN_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.REGION_CODE_TAKEN, CODE_TAKEN)
  @ApiStandardErrors()
  create(
    @Body({ schema: CreateRegionRequestSchema }) body: CreateRegionRequest,
    @Actor() actor: ActorContext,
  ): Promise<RegionAdmin> {
    return this.regions.create(body, actor);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Изменить регион',
    description: REGIONS_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Регион обновлён.',
    standardSchema: RegionAdminSchema,
    example: REGION_ADMIN_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.REGION_CODE_TAKEN, CODE_TAKEN)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: RegionIdParamSchema }) id: string,
    @Body({ schema: UpdateRegionRequestSchema }) body: UpdateRegionRequest,
    @Actor() actor: ActorContext,
  ): Promise<RegionAdmin> {
    return this.regions.update(id, body, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Архивировать регион',
    description: REGIONS_DOCS.archive,
  })
  @ApiOkResponse({
    description: 'Регион в архиве.',
    standardSchema: RegionAdminSchema,
    example: {
      ...REGION_ADMIN_EXAMPLE,
      archived_at: '2026-12-07T10:00:00.000Z',
    },
  })
  @ApiErrorResponse(ErrorCode.LOCATION_IN_USE, {
    description: 'В регионе есть действующие маркеты или наши магазины.',
    details: { entity: 'region', active_stores: 24, active_our_stores: 3 },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: RegionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<RegionAdmin> {
    return this.regions.archive(id, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Вернуть регион из архива',
    description: REGIONS_DOCS.restore,
  })
  @ApiOkResponse({
    description: 'Регион действует.',
    standardSchema: RegionAdminSchema,
    example: REGION_ADMIN_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: RegionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<RegionAdmin> {
    return this.regions.restore(id, actor);
  }
}
