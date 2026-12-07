import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { ApiTag } from '../../../common/swagger/api-tags';
import { Actor } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { BasketIdParamSchema } from '../../baskets/dto/basket-requests.dto';
import {
  ImportSessionIdParamSchema,
  type ImportSessionQuery,
  ImportSessionQuerySchema,
} from '../../imports/dto/import-session.dto';
import { ApiXlsxUpload } from '../../imports/upload/api-xlsx-upload.decorator';
import type { UploadedXlsxFile } from '../../imports/upload/uploaded-file';
import { BASKET_VERSIONS_DOCS } from '../basket-versions.docs';
import {
  type BasketImportForm,
  BasketImportFormSchema,
  type BasketImportSession,
  BasketImportSessionSchema,
} from '../dto/basket-import.dto';
import { BASKET_IMPORT_SESSION_EXAMPLE } from '../dto/basket-import.examples';
import { BasketVersionImportService } from './basket-version-import.service';

const SESSION_OK = {
  standardSchema: BasketImportSessionSchema,
  example: BASKET_IMPORT_SESSION_EXAMPLE,
} as const;

@AdminController('baskets', ApiTag.AdminBasketVersions)
@RequirePermissions(Permission.SettingsManage)
export class BasketVersionImportsController {
  constructor(private readonly imports: BasketVersionImportService) {}

  @Post(':id/versions/imports')
  @ApiOperation({
    summary: 'Проверить файл версии корзины',
    description: BASKET_VERSIONS_DOCS.upload,
  })
  @ApiXlsxUpload({
    missingColumnsExample: {
      missing: ['sap_code'],
      expected_headers: [
        'Сап код',
        'Розн цена Korzinka',
        'Объём продаж (посл 10дн)',
      ],
    },
  })
  @ApiCreatedResponse({
    ...SESSION_OK,
    description: 'Файл проверен, загрузка создана (`draft`).',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.BASKET_ARCHIVED)
  upload(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @UploadedFile() file: UploadedXlsxFile | undefined,
    @Body({ schema: BasketImportFormSchema }) form: BasketImportForm,
    @Actor() actor: ActorContext,
  ): Promise<BasketImportSession> {
    return this.imports.upload(basketId, file, form, actor);
  }

  @Get(':id/versions/imports/:importId')
  @ApiOperation({
    summary: 'Отчёт загрузки версии',
    description: BASKET_VERSIONS_DOCS.get_import,
  })
  @ApiOkResponse({
    ...SESSION_OK,
    description: 'Сводка, сравнение и страница отчёта.',
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  get(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Query({ schema: ImportSessionQuerySchema }) query: ImportSessionQuery,
  ): Promise<BasketImportSession> {
    return this.imports.get(basketId, id, query);
  }

  @Post(':id/versions/imports/:importId/apply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Применить версию корзины',
    description: BASKET_VERSIONS_DOCS.apply,
  })
  @ApiOkResponse({
    ...SESSION_OK,
    description:
      'Применено: `status = applied`, `result.version` — новая активная версия.',
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.IMPORT_HAS_ERRORS,
    ErrorCode.IMPORT_OUTDATED,
    ErrorCode.BASKET_ARCHIVED,
    ErrorCode.IMPORT_EXPIRED,
    ErrorCode.IMPORT_DISCARDED,
  )
  apply(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<BasketImportSession> {
    return this.imports.apply(basketId, id, actor);
  }

  @Delete(':id/versions/imports/:importId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Отменить загрузку версии',
    description: BASKET_VERSIONS_DOCS.discard,
  })
  @ApiNoContentResponse({ description: 'Загрузка отменена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.IMPORT_ALREADY_APPLIED)
  discard(
    @Param('id', { schema: BasketIdParamSchema }) basketId: string,
    @Param('importId', { schema: ImportSessionIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.imports.discard(basketId, id, actor);
  }
}
