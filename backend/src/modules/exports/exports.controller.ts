import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { XLSX_MIME_TYPE } from '../../common/xlsx/xlsx.constants';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type CreateExport,
  CreateExportSchema,
  ExportIdParamSchema,
  type ExportJobDto,
  ExportJobListSchema,
  ExportJobSchema,
} from './dto/export.dto';
import { EXPORTS_DOCS } from './exports.docs';
import { ExportsService } from './exports.service';

const JOB_OK = { description: 'Выгрузка.', standardSchema: ExportJobSchema };

@AdminController('exports', ApiTag.AdminExports)
@RequirePermissions(Permission.ExportCreate)
export class ExportsController {
  constructor(private readonly exports: ExportsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Создать выгрузку xlsx',
    description: EXPORTS_DOCS.create,
  })
  @ApiAcceptedResponse(JOB_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  create(
    @Body({ schema: CreateExportSchema }) body: CreateExport,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ExportJobDto> {
    return this.exports.create(body, admin);
  }

  @Get()
  @ApiOperation({ summary: 'История выгрузок', description: EXPORTS_DOCS.list })
  @ApiOkResponse({
    description: 'Выгрузки.',
    standardSchema: ExportJobListSchema,
  })
  @ApiStandardErrors()
  async list(
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<{ items: ExportJobDto[] }> {
    return { items: await this.exports.list(admin) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Выгрузка', description: EXPORTS_DOCS.get })
  @ApiOkResponse(JOB_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: ExportIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ExportJobDto> {
    return this.exports.get(id, admin);
  }

  @Get(':id/file')
  @ApiOperation({
    summary: 'Скачать файл выгрузки',
    description: EXPORTS_DOCS.file,
  })
  @ApiProduces(XLSX_MIME_TYPE)
  @ApiOkResponse({
    description: 'Файл xlsx.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT, ErrorCode.GONE)
  async file(
    @Param('id', { schema: ExportIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<StreamableFile> {
    const { fileName, data } = await this.exports.download(id, admin);
    return new StreamableFile(data, {
      type: XLSX_MIME_TYPE,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Повторить выгрузку',
    description: EXPORTS_DOCS.retry,
  })
  @ApiAcceptedResponse(JOB_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT)
  retry(
    @Param('id', { schema: ExportIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ExportJobDto> {
    return this.exports.retry(id, admin);
  }

  @Post(':id/revoke-links')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отозвать временные ссылки на фото',
    description: EXPORTS_DOCS.revoke,
  })
  @ApiOkResponse(JOB_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  revokeLinks(
    @Param('id', { schema: ExportIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ExportJobDto> {
    return this.exports.revokeLinks(id, admin);
  }
}
