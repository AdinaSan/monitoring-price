import { Body, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { ApiTag } from '../../../common/swagger/api-tags';
import { Actor } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { BASKETS_DOCS } from '../baskets.docs';
import { type Basket, BasketSchema } from '../dto/basket.dto';
import { BASKET_RESPONSE_EXAMPLE } from '../dto/baskets.examples';
import {
  type SetupBasketRequest,
  SetupBasketRequestSchema,
} from './basket-setup.dto';
import { BasketSetupService } from './basket-setup.service';

@AdminController('baskets', ApiTag.AdminBaskets)
@RequirePermissions(Permission.SettingsManage)
export class BasketSetupController {
  constructor(private readonly setupService: BasketSetupService) {}

  @Post('setup')
  @ApiOperation({
    summary: 'Создать корзину из мастера',
    description: BASKETS_DOCS.setup,
  })
  @ApiCreatedResponse({
    description: 'Корзина создана.',
    standardSchema: BasketSchema,
    example: BASKET_RESPONSE_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description:
      'Не найдены: ответственный (`details.field = owner_id`), оператор (`operator_ids`), сеть (`places`), регион (`region_id`), маркет (`store_ids`), SKU (`sku_ids`) или наш магазин (`region_stores`).',
    details: { field: 'store_ids' },
  })
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, {
    description: 'Опорный магазин Korzinka в другом регионе.',
  })
  @ApiErrorResponse(ErrorCode.BASKET_CODE_TAKEN, {
    description:
      'Корзину с таким же названием создали в тот же момент — повторите запрос.',
    details: { field: 'name' },
  })
  @ApiStandardErrors()
  setup(
    @Body({ schema: SetupBasketRequestSchema }) body: SetupBasketRequest,
    @Actor() actor: ActorContext,
  ): Promise<Basket> {
    return this.setupService.setup(body, actor);
  }
}
