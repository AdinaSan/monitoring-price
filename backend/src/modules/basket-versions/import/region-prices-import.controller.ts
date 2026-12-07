import {
  Body,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { ApiTag } from '../../../common/swagger/api-tags';
import { Actor } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { BasketIdParamSchema } from '../../baskets/dto/basket-requests.dto';
import { ApiXlsxUpload } from '../../imports/upload/api-xlsx-upload.decorator';
import type { UploadedXlsxFile } from '../../imports/upload/uploaded-file';
import { BasketVersionIdParamSchema } from '../dto/basket-version.dto';
import {
  type RegionPricesForm,
  RegionPricesFormSchema,
  type RegionPricesResult,
  RegionPricesResultSchema,
} from '../dto/region-prices-import.dto';
import { RegionPricesImportService } from './region-prices-import.service';

@AdminController('baskets', ApiTag.AdminBasketVersions)
@RequirePermissions(Permission.SettingsManage)
export class RegionPricesImportController {
  constructor(private readonly regionPrices: RegionPricesImportService) {}

  @Post(':id/versions/:versionId/store-prices/import')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Загрузить цены магазина Korzinka файлом региона',
    description: [
      'Второй способ загрузить цены Korzinka по регионам (BE-2.17; ответ 2.1, Q-42); первый — колонки `K097`, `РЦ K097` в файле версии корзины.',
      '',
      '- Форма: файл xlsx и `our_store_id` — магазин Korzinka, чьи цены в файле.',
      '- Колонки как в файле корзины: «Сап код», «Розн цена Korzinka», «Цена без промо Korzinka» (необязательна); остальные не читаются.',
      '- Цена записывается в версию корзины для SKU версии; уже заданная цена магазина заменяется. SKU, которых нет в версии, — в `skipped`.',
      '- Ошибка в ячейке (не число, цена ≤ 0, пустая цена) — 422 `VALIDATION_FAILED`, путь `rows.<строка>.<колонка>`; файл не применяется.',
    ].join('\n'),
  })
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['our_price'],
      expected_headers: ['Сап код', 'Розн цена Korzinka'],
    },
  })
  @ApiOkResponse({
    description: 'Цены записаны.',
    standardSchema: RegionPricesResultSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  import(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Param('versionId', { schema: BasketVersionIdParamSchema })
    versionId: string,
    @UploadedFile() file: UploadedXlsxFile | undefined,
    @Body({ schema: RegionPricesFormSchema }) form: RegionPricesForm,
    @Actor() actor: ActorContext,
  ): Promise<RegionPricesResult> {
    return this.regionPrices.import(basketId, versionId, file, form, actor);
  }
}
