import { Body, Delete, Get, Param, Put } from '@nestjs/common';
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
import { BasketIdParamSchema } from '../dto/basket-requests.dto';
import {
  type BasketRegionStore,
  BasketRegionStoreListSchema,
  RegionIdParamSchema,
  type SetRegionStoreRequest,
  SetRegionStoreRequestSchema,
} from './region-store.dto';
import { RegionStoresService } from './region-stores.service';

const LIST_OK = {
  description: 'Опорные магазины корзины по регионам.',
  standardSchema: BasketRegionStoreListSchema,
} as const;
const PRICE_RULE =
  'Цена Korzinka для сравнения с маркетом: парный зональный магазин маркета (K097, K083, K102 у базаров), иначе опорный магазин корзины в регионе маркета, иначе РЦ из версии корзины. Цены опорного магазина загружаются колонкой с его кодом в файле корзины или файлом региона (`POST /admin/basket-versions/{id}/store-prices/import`).';

@AdminController('baskets', ApiTag.AdminBaskets)
@RequirePermissions(Permission.SettingsManage)
export class RegionStoresController {
  constructor(private readonly regionStores: RegionStoresService) {}

  @Get(':id/region-stores')
  @ApiOperation({
    summary: 'Опорные магазины Korzinka по регионам',
    description: `Список регионов корзины с опорным магазином Korzinka (BE-2.17; ответ 2.1). ${PRICE_RULE}`,
  })
  @ApiOkResponse(LIST_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async list(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
  ): Promise<{ items: BasketRegionStore[] }> {
    return { items: await this.regionStores.list(id) };
  }

  @Put(':id/region-stores/:regionId')
  @ApiOperation({
    summary: 'Задать опорный магазин региона',
    description: `Задаёт или меняет опорный магазин Korzinka корзины в регионе. Магазин — действующий и в этом регионе, иначе 422 \`STORE_PAIR_REGION_MISMATCH\`. Пишется в аудит корзины. ${PRICE_RULE}`,
  })
  @ApiOkResponse(LIST_OK)
  @ApiErrorResponse(ErrorCode.STORE_PAIR_REGION_MISMATCH, {
    description: 'Магазин Korzinka в другом регионе.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async set(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Param('regionId', { schema: RegionIdParamSchema }) regionId: string,
    @Body({ schema: SetRegionStoreRequestSchema }) body: SetRegionStoreRequest,
    @Actor() actor: ActorContext,
  ): Promise<{ items: BasketRegionStore[] }> {
    return {
      items: await this.regionStores.set(
        id,
        regionId,
        body.our_store_id,
        actor,
      ),
    };
  }

  @Delete(':id/region-stores/:regionId')
  @ApiOperation({
    summary: 'Снять опорный магазин региона',
    description:
      'Маркеты региона без парного зонального магазина снова сравниваются с РЦ из версии корзины. Пишется в аудит корзины.',
  })
  @ApiOkResponse(LIST_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async remove(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Param('regionId', { schema: RegionIdParamSchema }) regionId: string,
    @Actor() actor: ActorContext,
  ): Promise<{ items: BasketRegionStore[] }> {
    return { items: await this.regionStores.remove(id, regionId, actor) };
  }
}
