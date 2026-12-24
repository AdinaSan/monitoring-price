import {
  Body,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
} from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { ApiTag } from '../../../common/swagger/api-tags';
import { XLSX_MIME_TYPE } from '../../../common/xlsx/xlsx.constants';
import { Actor } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import {
  ImportSessionIdParamSchema,
  type ImportSessionQuery,
  ImportSessionQuerySchema,
} from '../../imports/dto/import-session.dto';
import { ApiXlsxUpload } from '../../imports/upload/api-xlsx-upload.decorator';
import type { UploadedXlsxFile } from '../../imports/upload/uploaded-file';
import {
  SKU_PRICING_APPLIED_EXAMPLE,
  SKU_PRICING_IMPORT_EXAMPLE,
  type SkuPricingImportForm,
  SkuPricingImportFormSchema,
  type SkuPricingImportSession,
  SkuPricingImportSessionSchema,
} from '../dto/sku-pricing-import.dto';
import { SKU_PRICING_IMPORT_DOCS } from './sku-pricing-import.docs';
import { SkuPricingImportService } from './sku-pricing-import.service';
import { PRICING_TEMPLATE_FILE_NAME } from './sku-pricing-template';
import { SkuPricingTemplateService } from './sku-pricing-template.service';

const SESSION_OK = {
  standardSchema: SkuPricingImportSessionSchema,
  example: SKU_PRICING_IMPORT_EXAMPLE,
} as const;

@AdminController('sku-pricing', ApiTag.AdminCatalog)
@RequirePermissions(Permission.SettingsManage)
export class SkuPricingImportController {
  constructor(
    private readonly imports: SkuPricingImportService,
    private readonly template: SkuPricingTemplateService,
  ) {}

  @Get('import/template')
  @Header('Content-Type', XLSX_MIME_TYPE)
  @Header(
    'Content-Disposition',
    `attachment; filename="${PRICING_TEMPLATE_FILE_NAME}"`,
  )
  @ApiOperation({
    summary: 'Шаблон «Цены и продажи»',
    description: SKU_PRICING_IMPORT_DOCS.template,
  })
  @ApiProduces(XLSX_MIME_TYPE)
  @ApiOkResponse({
    description: `Файл \`${PRICING_TEMPLATE_FILE_NAME}\`.`,
    schema: { type: 'string', format: 'binary' },
  })
  async downloadTemplate(): Promise<StreamableFile> {
    return new StreamableFile(await this.template.build());
  }

  @Post('imports')
  @ApiOperation({
    summary: 'Проверить файл «Цены и продажи»',
    description: SKU_PRICING_IMPORT_DOCS.upload,
  })
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['our_price'],
      expected_headers: ['Код магазина', 'Сап код', 'Розн цена Korzinka'],
    },
  })
  @ApiCreatedResponse({
    ...SESSION_OK,
    description: 'Файл проверен, загрузка создана (`draft`).',
  })
  @ApiStandardErrors()
  upload(
    @UploadedFile() file: UploadedXlsxFile | undefined,
    @Body({ schema: SkuPricingImportFormSchema }) form: SkuPricingImportForm,
    @Actor() actor: ActorContext,
  ): Promise<SkuPricingImportSession> {
    return this.imports.upload(file, form, actor);
  }

  @Get('imports/:importId')
  @ApiOperation({
    summary: 'Отчёт загрузки цен и продаж',
    description: SKU_PRICING_IMPORT_DOCS.get,
  })
  @ApiOkResponse({ ...SESSION_OK, description: 'Сводка и страница отчёта.' })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  get(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Query({ schema: ImportSessionQuerySchema }) query: ImportSessionQuery,
  ): Promise<SkuPricingImportSession> {
    return this.imports.get(id, query);
  }

  @Post('imports/:importId/apply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Применить цены и продажи',
    description: SKU_PRICING_IMPORT_DOCS.apply,
  })
  @ApiOkResponse({
    standardSchema: SkuPricingImportSessionSchema,
    example: SKU_PRICING_APPLIED_EXAMPLE,
    description: 'Применено (`applied`, `result`).',
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_HAS_ERRORS,
    ErrorCode.IMPORT_OUTDATED,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  apply(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<SkuPricingImportSession> {
    return this.imports.apply(id, actor);
  }

  @Delete('imports/:importId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Отменить загрузку цен и продаж',
    description: SKU_PRICING_IMPORT_DOCS.discard,
  })
  @ApiNoContentResponse({ description: 'Загрузка отменена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.IMPORT_ALREADY_APPLIED)
  discard(
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.imports.discard(id, actor);
  }
}
