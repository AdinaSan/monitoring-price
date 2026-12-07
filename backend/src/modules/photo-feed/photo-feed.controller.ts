import { Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type PhotoCollage,
  type PhotoCollageQuery,
  PhotoCollageQuerySchema,
  PhotoCollageSchema,
} from './dto/photo-collage.dto';
import {
  type PhotoFeedItem,
  PhotoFeedPageSchema,
  type PhotoFeedQuery,
  PhotoFeedQuerySchema,
} from './dto/photo-feed.dto';
import { PhotoCollageService } from './photo-collage.service';
import { PHOTO_FEED_DOCS } from './photo-feed.docs';
import { PhotoFeedService } from './photo-feed.service';

/** Раздел «Фото» (BE-5.12): лента и коллаж по SKU. Файл фото для выгрузки — `GET /admin/photos/{id}/file`. */
@AdminController('photos', ApiTag.AdminPhotos)
@RequirePermissions(Permission.PhotosView)
export class PhotoFeedController {
  constructor(
    private readonly feeds: PhotoFeedService,
    private readonly collages: PhotoCollageService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Лента фото', description: PHOTO_FEED_DOCS.feed })
  @ApiOkResponse({
    description: 'Страница фото.',
    standardSchema: PhotoFeedPageSchema,
  })
  @ApiStandardErrors()
  feed(
    @Query({ schema: PhotoFeedQuerySchema }) query: PhotoFeedQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<PhotoFeedItem>> {
    return this.feeds.feed(query, admin.regionScope);
  }

  @Get('collage')
  @ApiOperation({
    summary: 'Коллаж по SKU',
    description: PHOTO_FEED_DOCS.collage,
  })
  @ApiOkResponse({ description: 'Коллаж.', standardSchema: PhotoCollageSchema })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  collage(
    @Query({ schema: PhotoCollageQuerySchema }) query: PhotoCollageQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<PhotoCollage> {
    return this.collages.collage(query, admin.regionScope);
  }
}
