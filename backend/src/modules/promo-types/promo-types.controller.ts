import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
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
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  PROMO_TYPE_EXAMPLE,
  type PromoType,
  PromoDeleteResultSchema,
  PromoTypeListSchema,
  PromoTypeSchema,
} from './dto/promo-type.dto';
import {
  type CreatePromoTypeRequest,
  CreatePromoTypeRequestSchema,
  type ListPromoTypesQuery,
  ListPromoTypesQuerySchema,
  PromoTypeIdParamSchema,
  type ReorderPromoTypesRequest,
  ReorderPromoTypesRequestSchema,
  type UpdatePromoTypeRequest,
  UpdatePromoTypeRequestSchema,
} from './dto/promo-type-requests.dto';
import { PROMO_TYPES_DOCS } from './promo-types.docs';
import { PromoTypesService } from './promo-types.service';

@AdminController('promo-types', ApiTag.AdminPromoTypes)
@RequirePermissions(Permission.SettingsManage)
export class PromoTypesController {
  constructor(private readonly promoTypes: PromoTypesService) {}

  @Get()
  @ApiOperation({ summary: 'Типы промо', description: PROMO_TYPES_DOCS.list })
  @ApiOkResponse({
    description: 'Типы промо по порядку показа.',
    standardSchema: PromoTypeListSchema,
    example: { items: [PROMO_TYPE_EXAMPLE] },
  })
  @ApiStandardErrors()
  async list(
    @Query({ schema: ListPromoTypesQuerySchema }) query: ListPromoTypesQuery,
  ): Promise<{ items: PromoType[] }> {
    return { items: await this.promoTypes.list(query.archive) };
  }

  @Put('order')
  @ApiOperation({
    summary: 'Изменить порядок',
    description: PROMO_TYPES_DOCS.reorder,
  })
  @ApiOkResponse({
    description: 'Действующие типы в новом порядке.',
    standardSchema: PromoTypeListSchema,
    example: { items: [PROMO_TYPE_EXAMPLE] },
  })
  @ApiErrorResponse(ErrorCode.CONFLICT, {
    description: 'Состав `ids` не совпадает с действующими типами.',
    details: { reason: 'promo_types_changed', active_count: 5 },
  })
  @ApiStandardErrors()
  async reorder(
    @Body({ schema: ReorderPromoTypesRequestSchema })
    body: ReorderPromoTypesRequest,
    @Actor() actor: ActorContext,
  ): Promise<{ items: PromoType[] }> {
    return { items: await this.promoTypes.reorder(body.ids, actor) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Тип промо', description: PROMO_TYPES_DOCS.get })
  @ApiOkResponse({
    description: 'Тип промо.',
    standardSchema: PromoTypeSchema,
    example: PROMO_TYPE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: PromoTypeIdParamSchema }) id: string,
  ): Promise<PromoType> {
    return this.promoTypes.get(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Добавить тип промо',
    description: PROMO_TYPES_DOCS.create,
  })
  @ApiCreatedResponse({
    description: 'Тип создан.',
    standardSchema: PromoTypeSchema,
    example: PROMO_TYPE_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.CATALOG_CODE_TAKEN, {
    description: 'Код занят.',
    details: { field: 'code', value: 'basket_discount' },
  })
  @ApiStandardErrors()
  create(
    @Body({ schema: CreatePromoTypeRequestSchema })
    body: CreatePromoTypeRequest,
    @Actor() actor: ActorContext,
  ): Promise<PromoType> {
    return this.promoTypes.create(body, actor);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Изменить тип промо',
    description: PROMO_TYPES_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Тип после изменения.',
    standardSchema: PromoTypeSchema,
    example: PROMO_TYPE_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.CATALOG_ITEM_ARCHIVED, {
    description: 'Тип в архиве — сначала восстановите.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: PromoTypeIdParamSchema }) id: string,
    @Body({ schema: UpdatePromoTypeRequestSchema })
    body: UpdatePromoTypeRequest,
    @Actor() actor: ActorContext,
  ): Promise<PromoType> {
    return this.promoTypes.update(id, body, actor);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Удалить или архивировать',
    description: PROMO_TYPES_DOCS.remove,
  })
  @ApiOkResponse({
    description: 'Что произошло с типом.',
    standardSchema: PromoDeleteResultSchema,
    example: { outcome: 'archived' },
  })
  @ApiErrorResponse(ErrorCode.CATALOG_ITEM_PROTECTED, {
    description: 'Встроенный тип нельзя удалить или архивировать.',
    details: { code: 'other' },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async remove(
    @Param('id', { schema: PromoTypeIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<{ outcome: 'deleted' | 'archived' }> {
    return { outcome: await this.promoTypes.remove(id, actor) };
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Восстановить тип промо',
    description: PROMO_TYPES_DOCS.restore,
  })
  @ApiOkResponse({
    description: 'Тип действует.',
    standardSchema: PromoTypeSchema,
    example: PROMO_TYPE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: PromoTypeIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<PromoType> {
    return this.promoTypes.restore(id, actor);
  }
}
