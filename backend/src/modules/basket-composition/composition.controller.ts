import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UploadedFile,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { z } from 'zod';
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
  ApiXlsxFileBody,
  ApiXlsxUpload,
} from '../imports/upload/api-xlsx-upload.decorator';
import type { UploadedXlsxFile } from '../imports/upload/uploaded-file';
import { CompositionActionsService } from './composition-actions.service';
import {
  type BasketChosenSkuList,
  BasketChosenSkuListSchema,
  type BasketCompositionRequest,
  BasketCompositionRequestSchema,
  type BasketCompositionState,
  BasketCompositionStateSchema,
  COMPOSITION_STATE_EXAMPLE,
  CompositionCountsSchema,
} from './dto/composition.dto';
import {
  type SkuCodesFileResult,
  SkuCodesFileResultSchema,
} from './dto/sku-codes-file.dto';
import { SkuCodesFileService } from './sku-codes-file.service';

const BasketIdSchema = z.uuid().meta({
  description: 'Id корзины.',
  example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c01',
});

const STATE_OK = {
  description: 'Источник состава и что изменится в следующем сборе.',
  standardSchema: BasketCompositionStateSchema,
  example: COMPOSITION_STATE_EXAMPLE,
} as const;

const RULE =
  'Для состава по набору или списку версия корзины собирается из справочника: SKU — действующие SKU набора или списка; объём продаж и закупочная цена — из листа «Продажи», цены наших магазинов — из листа «Цены» файла «Цены и продажи» (`sku_sales`, `sku_store_prices`). «Цена Korzinka» строки — та, что стоит в большинстве наших магазинов (при равенстве меньшая). Версия пересобирается при сохранении и перед каждым сбором, если что-то изменилось; сбор запоминает свою версию, идущие сборы не меняются. Набор или список без единого действующего SKU версию не меняет.';
const WHO = 'Кто вызывает: суперадмин (`settings.manage`), экран корзины.';

/** Состав корзины по набору или списку (Q-61). */
// Все маршруты без параметра (`composition/…`) объявлены раньше `:id/…`.
@AdminController('baskets', ApiTag.AdminBaskets)
@RequirePermissions(Permission.SettingsManage)
export class CompositionController {
  constructor(
    private readonly actions: CompositionActionsService,
    private readonly codesFile: SkuCodesFileService,
  ) {}

  @Post('composition/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Что войдёт в корзину',
    description: `Считает состав для набора или списка до создания корзины: сколько SKU войдёт, у скольких нет цены Korzinka и объёма продаж. Ничего не сохраняет. Для \`file\` возвращает нули. ${WHO}`,
  })
  @ApiOkResponse({
    description: 'Счётчики будущего состава.',
    standardSchema: CompositionCountsSchema,
    example: COMPOSITION_STATE_EXAMPLE.counts,
  })
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description: 'В списке есть неизвестный или архивный SKU.',
    details: { field: 'sku_ids' },
  })
  @ApiStandardErrors()
  preview(
    @Body({ schema: BasketCompositionRequestSchema })
    body: BasketCompositionRequest,
  ) {
    return this.actions.preview(body);
  }

  @Post('composition/skus-file')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Прочитать список товаров из файла',
    description: `Читает xlsx с одной колонкой «Сап код» (подойдёт и файл корзины — берётся только эта колонка) и возвращает найденные SKU справочника, чтобы мастер отметил их в своём списке. Ничего не сохраняет. Коды, которых нет в справочнике или которые в архиве, перечислены отдельно. ${WHO}`,
  })
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['sap_code'],
      expected_headers: ['Сап код'],
    },
  })
  @ApiXlsxFileBody('Файл xlsx со списком товаров.')
  @ApiOkResponse({
    description: 'Найденные SKU и коды, которых нет в справочнике.',
    standardSchema: SkuCodesFileResultSchema,
  })
  @ApiStandardErrors()
  skusFile(
    @UploadedFile() file: UploadedXlsxFile | undefined,
  ): Promise<SkuCodesFileResult> {
    return this.codesFile.read(file);
  }

  @Get(':id/composition')
  @ApiOperation({
    summary: 'Источник состава корзины',
    description: `Откуда берётся состав и чем будущий состав отличается от действующей версии. ${RULE} ${WHO}`,
  })
  @ApiOkResponse(STATE_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  state(
    @Param('id', { schema: BasketIdSchema }) id: string,
  ): Promise<BasketCompositionState> {
    return this.actions.state(id);
  }

  @Put(':id/composition')
  @ApiOperation({
    summary: 'Сменить источник состава',
    description: `Задаёт набор, свой список или файл и сразу собирает версию (для \`file\` действующая версия остаётся, новую даёт загрузка файла). Пишется в аудит корзины и версий. ${RULE} ${WHO}`,
  })
  @ApiOkResponse(STATE_OK)
  @ApiErrorResponse(ErrorCode.NOT_FOUND, {
    description:
      'Нет корзины, либо в списке есть неизвестный или архивный SKU (`details.field = sku_ids`).',
    details: { field: 'sku_ids' },
  })
  @ApiStandardErrors(ErrorCode.BASKET_ARCHIVED)
  change(
    @Param('id', { schema: BasketIdSchema }) id: string,
    @Body({ schema: BasketCompositionRequestSchema })
    body: BasketCompositionRequest,
    @Actor() actor: ActorContext,
  ): Promise<BasketCompositionState> {
    return this.actions.change(id, body, actor);
  }

  @Post(':id/composition/refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Обновить состав сейчас',
    description: `Собирает новую версию из справочника, не дожидаясь сбора. Если ничего не изменилось или состав из файла — версия остаётся прежней. ${RULE} ${WHO}`,
  })
  @ApiOkResponse(STATE_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.BASKET_ARCHIVED)
  refresh(
    @Param('id', { schema: BasketIdSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<BasketCompositionState> {
    return this.actions.refresh(id, actor);
  }

  @Get(':id/composition/skus')
  @ApiOperation({
    summary: 'Свой список SKU корзины',
    description: `SKU, выбранные в корзину вручную, в порядке выбора — для правки списка. ${WHO}`,
  })
  @ApiOkResponse({
    description: 'Выбранные SKU.',
    standardSchema: BasketChosenSkuListSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  chosenSkus(
    @Param('id', { schema: BasketIdSchema }) id: string,
  ): Promise<BasketChosenSkuList> {
    return this.actions.chosenSkus(id);
  }
}
