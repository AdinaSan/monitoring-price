import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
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
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { SKU_EXAMPLE, type Sku, SkuPageSchema, SkuSchema } from './dto/sku.dto';
import {
  type CreateSkuRequest,
  CreateSkuRequestSchema,
  type ListSkusQuery,
  ListSkusQuerySchema,
  SkuIdParamSchema,
  type UpdateSkuRequest,
  UpdateSkuRequestSchema,
} from './dto/sku-requests.dto';
import { SKUS_DOCS } from './skus.docs';
import { SkusService } from './skus.service';

@AdminController('skus', ApiTag.AdminCatalog)
@RequirePermissions(Permission.SettingsManage)
export class SkusController {
  constructor(private readonly skus: SkusService) {}

  @Get()
  @ApiOperation({ summary: 'Справочник SKU', description: SKUS_DOCS.list })
  @ApiOkResponse({
    description: 'Страница SKU.',
    standardSchema: SkuPageSchema,
    example: {
      items: [SKU_EXAMPLE],
      meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
    },
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListSkusQuerySchema }) query: ListSkusQuery,
  ): Promise<Paginated<Sku>> {
    return this.skus.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка SKU', description: SKUS_DOCS.get })
  @ApiOkResponse({
    description: 'SKU.',
    standardSchema: SkuSchema,
    example: SKU_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(@Param('id', { schema: SkuIdParamSchema }) id: string): Promise<Sku> {
    return this.skus.get(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Добавить SKU вручную',
    description: SKUS_DOCS.create,
  })
  @ApiCreatedResponse({
    description: 'SKU создан, код `M-NNNNNN` присвоен.',
    standardSchema: SkuSchema,
    example: { ...SKU_EXAMPLE, code: 'M-000123', source: 'manual' },
  })
  @ApiStandardErrors()
  create(
    @Body({ schema: CreateSkuRequestSchema }) body: CreateSkuRequest,
    @Actor() actor: ActorContext,
  ): Promise<Sku> {
    return this.skus.createManual(body, actor);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Изменить SKU', description: SKUS_DOCS.update })
  @ApiOkResponse({
    description: 'SKU после изменения.',
    standardSchema: SkuSchema,
    example: SKU_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.CATALOG_ITEM_ARCHIVED, {
    description: 'SKU в архиве — сначала восстановите.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: SkuIdParamSchema }) id: string,
    @Body({ schema: UpdateSkuRequestSchema }) body: UpdateSkuRequest,
    @Actor() actor: ActorContext,
  ): Promise<Sku> {
    return this.skus.update(id, body, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Архивировать SKU', description: SKUS_DOCS.archive })
  @ApiOkResponse({
    description: 'SKU в архиве.',
    standardSchema: SkuSchema,
    example: { ...SKU_EXAMPLE, archived_at: '2026-12-06T10:00:00.000Z' },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: SkuIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Sku> {
    return this.skus.archive(id, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Восстановить SKU', description: SKUS_DOCS.restore })
  @ApiOkResponse({
    description: 'SKU действует.',
    standardSchema: SkuSchema,
    example: SKU_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: SkuIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Sku> {
    return this.skus.restore(id, actor);
  }
}
