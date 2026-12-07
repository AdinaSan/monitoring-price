import { Controller, Get, Header, Param, StreamableFile } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { type RequestMeta, ReqMeta } from '../../../common/http/request-meta';
import { ApiTag } from '../../../common/swagger/api-tags';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import { PHOTO_MIME_TYPE } from '../../photos/photo-processing';
import { PhotoLinkTokenSchema } from '../dto/export.dto';
import { EXPORTS_DOCS } from '../exports.docs';
import {
  ExportPhotoLinksService,
  PUBLIC_PHOTOS_ROUTE,
} from './export-photo-links.service';

const JPEG = {
  description: 'JPEG.',
  schema: { type: 'string', format: 'binary' },
};

/** Фото «только для админки» из xlsx-выгрузки: под сессией админки. */
@AdminController('photos', ApiTag.AdminExports)
@RequirePermissions(Permission.PhotosView)
export class AdminPhotoFileController {
  constructor(private readonly links: ExportPhotoLinksService) {}

  @Get(':id/file')
  @Header('Content-Type', PHOTO_MIME_TYPE)
  @Header('Cache-Control', 'private, max-age=600')
  @ApiOperation({
    summary: 'Фото для ссылки из выгрузки',
    description: EXPORTS_DOCS.adminPhoto,
  })
  @ApiProduces(PHOTO_MIME_TYPE)
  @ApiOkResponse(JPEG)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.GONE)
  async file(
    @Param('id', { schema: z.uuid() }) id: string,
  ): Promise<StreamableFile> {
    return new StreamableFile(await this.links.adminFile(id));
  }
}

/** Временные ссылки на фото из xlsx (BE-5.11): без входа, по токену. */
@ApiTags(ApiTag.AdminExports)
@Controller(PUBLIC_PHOTOS_ROUTE)
export class PublicPhotoLinkController {
  constructor(private readonly links: ExportPhotoLinksService) {}

  @Get(':token')
  @Header('Content-Type', PHOTO_MIME_TYPE)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Фото по временной ссылке',
    description: EXPORTS_DOCS.publicPhoto,
  })
  @ApiProduces(PHOTO_MIME_TYPE)
  @ApiOkResponse(JPEG)
  @ApiErrorResponse(ErrorCode.PHOTO_LINK_INVALID, {
    description: 'Ссылка неверна, отозвана или истекла.',
  })
  @ApiErrorResponse(ErrorCode.INTERNAL_ERROR)
  @ApiErrorResponse(ErrorCode.GONE, {
    description: 'Файл удалён по сроку хранения.',
  })
  async open(
    @Param('token', { schema: PhotoLinkTokenSchema }) token: string,
    @ReqMeta() meta: RequestMeta,
  ): Promise<StreamableFile> {
    return new StreamableFile(await this.links.open(token, meta));
  }
}
