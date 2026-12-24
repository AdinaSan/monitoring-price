import { Body, Get, Param, Put } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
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
import { BasketIdParamSchema } from '../dto/basket-requests.dto';
import { BASKET_OPERATOR_EXAMPLE } from '../dto/baskets.examples';
import {
  BASKET_OPERATOR_ROW_EXAMPLE,
  type BasketOperatorList,
  BasketOperatorListSchema,
  type BasketOperatorsChange,
  BasketOperatorsChangeSchema,
  type PutBasketOperatorsRequest,
  PutBasketOperatorsRequestSchema,
} from './basket-operators.dto';
import { BasketOperatorsService } from './basket-operators.service';

@AdminController('baskets', ApiTag.AdminBaskets)
@RequirePermissions(Permission.SettingsManage)
export class BasketOperatorsController {
  constructor(private readonly operators: BasketOperatorsService) {}

  @Get(':id/operators')
  @ApiOperation({
    summary: 'Операторы корзины',
    description: BASKETS_DOCS.operators,
  })
  @ApiOkResponse({
    description: 'Операторы корзины.',
    standardSchema: BasketOperatorListSchema,
    example: { items: [BASKET_OPERATOR_ROW_EXAMPLE] },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async list(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
  ): Promise<BasketOperatorList> {
    return { items: await this.operators.list(id) };
  }

  @Put(':id/operators')
  @ApiOperation({
    summary: 'Назначить операторов корзины',
    description: BASKETS_DOCS.putOperators,
  })
  @ApiOkResponse({
    description: 'Операторы корзины после изменения.',
    standardSchema: BasketOperatorsChangeSchema,
    example: { items: [BASKET_OPERATOR_ROW_EXAMPLE], applied_to_tasks: 4 },
  })
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description:
      'Нет корзины или в `operator_ids` не действующие операторы (`details.operator_ids`).',
    details: {
      field: 'operator_ids',
      operator_ids: [BASKET_OPERATOR_EXAMPLE.id],
    },
  })
  @ApiStandardErrors(ErrorCode.BASKET_ARCHIVED)
  put(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: PutBasketOperatorsRequestSchema })
    body: PutBasketOperatorsRequest,
    @Actor() actor: ActorContext,
  ): Promise<BasketOperatorsChange> {
    return this.operators.put(id, body, actor);
  }
}
