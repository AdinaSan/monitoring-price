import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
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
import { SkuIdParamSchema } from '../skus/dto/sku-requests.dto';
import {
  SKU_PRICING_STATUS_EXAMPLE,
  type SkuPricingStatus,
  SkuPricingStatusSchema,
} from './dto/sku-pricing-status.dto';
import {
  type ListSkuSalesQuery,
  ListSkuSalesQuerySchema,
  type SaveSkuSalesRequest,
  SaveSkuSalesRequestSchema,
  SKU_SALES_EXAMPLE,
  SKU_SALES_PAGE_EXAMPLE,
  type SkuSales,
  SkuSalesPageSchema,
  SkuSalesSchema,
} from './dto/sku-sales.dto';
import { SkuPricingStatusService } from './sku-pricing-status.service';
import { SKU_PRICING_DOCS } from './sku-pricing.docs';
import { SkuSalesService } from './sku-sales.service';

const SALES_OK = {
  standardSchema: SkuSalesSchema,
  example: SKU_SALES_EXAMPLE,
} as const;

@AdminController('sku-pricing', ApiTag.AdminCatalog)
@RequirePermissions(Permission.SettingsManage)
export class SkuPricingController {
  constructor(
    private readonly pricing: SkuPricingStatusService,
    private readonly sales: SkuSalesService,
  ) {}

  @Get('status')
  @ApiOperation({
    summary: 'Состояние цен и продаж',
    description: SKU_PRICING_DOCS.status,
  })
  @ApiOkResponse({
    description: 'Даты обновления и чего не хватает.',
    standardSchema: SkuPricingStatusSchema,
    example: SKU_PRICING_STATUS_EXAMPLE,
  })
  @ApiStandardErrors()
  status(): Promise<SkuPricingStatus> {
    return this.pricing.status();
  }

  @Get('sales')
  @ApiOperation({ summary: 'Продажи SKU', description: SKU_PRICING_DOCS.sales })
  @ApiOkResponse({
    description: 'Страница продаж.',
    standardSchema: SkuSalesPageSchema,
    example: SKU_SALES_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  listSales(
    @Query({ schema: ListSkuSalesQuerySchema }) query: ListSkuSalesQuery,
  ): Promise<Paginated<SkuSales>> {
    return this.sales.list(query);
  }

  @Get('sales/:skuId')
  @ApiOperation({
    summary: 'Продажи одного SKU',
    description: SKU_PRICING_DOCS.salesOne,
  })
  @ApiOkResponse({ ...SALES_OK, description: 'Продажи SKU.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  getSales(
    @Param('skuId', { schema: SkuIdParamSchema }) skuId: string,
  ): Promise<SkuSales> {
    return this.sales.get(skuId);
  }

  @Put('sales/:skuId')
  @ApiOperation({
    summary: 'Сохранить продажи SKU',
    description: SKU_PRICING_DOCS.saveSales,
  })
  @ApiOkResponse({ ...SALES_OK, description: 'Продажи сохранены.' })
  @ApiErrorResponse(ErrorCode.CATALOG_ITEM_ARCHIVED, {
    description: 'SKU в архиве — сначала восстановите.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  saveSales(
    @Param('skuId', { schema: SkuIdParamSchema }) skuId: string,
    @Body({ schema: SaveSkuSalesRequestSchema }) body: SaveSkuSalesRequest,
    @Actor() actor: ActorContext,
  ): Promise<SkuSales> {
    return this.sales.save(skuId, body, actor);
  }

  @Delete('sales/:skuId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Удалить продажи SKU',
    description: SKU_PRICING_DOCS.removeSales,
  })
  @ApiNoContentResponse({ description: 'Продажи удалены.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  removeSales(
    @Param('skuId', { schema: SkuIdParamSchema }) skuId: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.sales.remove(skuId, actor);
  }
}
