import {
  Body,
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
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { type Basket, BasketPageSchema, BasketSchema } from './dto/basket.dto';
import {
  BASKET_OWNER_CANDIDATES_EXAMPLE,
  type BasketOwnerCandidateList,
  BasketOwnerCandidateListSchema,
} from './dto/basket-owners.dto';
import {
  BasketIdParamSchema,
  type CreateBasketRequest,
  CreateBasketRequestSchema,
  type ListBasketsQuery,
  ListBasketsQuerySchema,
  type UpdateBasketRequest,
  UpdateBasketRequestSchema,
} from './dto/basket-requests.dto';
import {
  type PutBasketScheduleRequest,
  PutBasketScheduleRequestSchema,
} from './dto/basket-schedule-request.dto';
import {
  BASKET_PAGE_EXAMPLE,
  BASKET_RESPONSE_EXAMPLE,
} from './dto/baskets.examples';
import { BasketCreationService } from './basket-creation.service';
import { BasketScheduleService } from './basket-schedule.service';
import { BASKETS_DOCS } from './baskets.docs';
import { BasketsService } from './baskets.service';

const BASKET_OK = {
  description: 'Корзина.',
  standardSchema: BasketSchema,
  example: BASKET_RESPONSE_EXAMPLE,
} as const;

@AdminController('baskets', ApiTag.AdminBaskets)
export class BasketsController {
  constructor(
    private readonly baskets: BasketsService,
    private readonly creation: BasketCreationService,
    private readonly schedules: BasketScheduleService,
  ) {}

  @Get()
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({ summary: 'Корзины', description: BASKETS_DOCS.list })
  @ApiOkResponse({
    description: 'Страница корзин.',
    standardSchema: BasketPageSchema,
    example: BASKET_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListBasketsQuerySchema }) query: ListBasketsQuery,
  ): Promise<Paginated<Basket>> {
    return this.baskets.list(query);
  }

  /** Объявлен раньше `:id`, иначе `owner-candidates` разбирался бы как id корзины. */
  @Get('owner-candidates')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Кандидаты в ответственные за корзину',
    description: BASKETS_DOCS.ownerCandidates,
  })
  @ApiOkResponse({
    description: 'Сотрудники офиса.',
    standardSchema: BasketOwnerCandidateListSchema,
    example: BASKET_OWNER_CANDIDATES_EXAMPLE,
  })
  @ApiStandardErrors()
  ownerCandidates(): Promise<BasketOwnerCandidateList> {
    return this.baskets.ownerCandidates();
  }

  @Get(':id')
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({ summary: 'Карточка корзины', description: BASKETS_DOCS.get })
  @ApiOkResponse(BASKET_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
  ): Promise<Basket> {
    return this.baskets.get(id);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Создать корзину',
    description: BASKETS_DOCS.create,
  })
  @ApiCreatedResponse({ ...BASKET_OK, description: 'Корзина создана.' })
  @ApiErrorResponse(ErrorCode.BASKET_CODE_TAKEN, { details: { field: 'code' } })
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description:
      'Ответственный не найден среди действующих сотрудников офиса (`details.field = owner_id`) или оператор не найден, отключён либо в архиве (`details.field = operator_ids`).',
    details: { field: 'owner_id' },
  })
  @ApiStandardErrors()
  create(
    @Body({ schema: CreateBasketRequestSchema }) body: CreateBasketRequest,
    @Actor() actor: ActorContext,
  ): Promise<Basket> {
    return this.creation.create(body, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Изменить корзину',
    description: BASKETS_DOCS.update,
  })
  @ApiOkResponse(BASKET_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.BASKET_ARCHIVED)
  update(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: UpdateBasketRequestSchema }) body: UpdateBasketRequest,
    @Actor() actor: ActorContext,
  ): Promise<Basket> {
    return this.baskets.update(id, body, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({ summary: 'В архив', description: BASKETS_DOCS.archive })
  @ApiOkResponse(BASKET_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Basket> {
    return this.baskets.setArchived(id, true, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Вернуть из архива',
    description: BASKETS_DOCS.restore,
  })
  @ApiOkResponse(BASKET_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Basket> {
    return this.baskets.setArchived(id, false, actor);
  }

  @Put(':id/schedule')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Расписание волн',
    description: BASKETS_DOCS.schedule,
  })
  @ApiOkResponse({ ...BASKET_OK, description: 'Корзина с новым расписанием.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.BASKET_ARCHIVED)
  putSchedule(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: PutBasketScheduleRequestSchema })
    body: PutBasketScheduleRequest,
    @Actor() actor: ActorContext,
  ): Promise<Basket> {
    return this.schedules.put(id, body, actor);
  }
}
