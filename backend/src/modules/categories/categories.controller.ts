import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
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
import { CATEGORIES_DOCS } from './categories.docs';
import { CategoriesService } from './categories.service';
import {
  CATEGORY_EXAMPLE,
  type Category,
  CategoryPageSchema,
  CategorySchema,
} from './dto/category.dto';
import {
  type CreateCategoryRequest,
  CreateCategoryRequestSchema,
  CategoryIdParamSchema,
  type ListCategoriesQuery,
  ListCategoriesQuerySchema,
  type UpdateCategoryRequest,
  UpdateCategoryRequestSchema,
} from './dto/category-requests.dto';

const CodeTaken = () =>
  ApiErrorResponse(ErrorCode.CATALOG_CODE_TAKEN, {
    description:
      'Код SAP занят другой категорией (`details.field = sap_code`).',
    details: { field: 'sap_code', value: '10101' },
  });

@AdminController('categories', ApiTag.AdminCatalog)
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Категории', description: CATEGORIES_DOCS.list })
  @ApiOkResponse({
    description: 'Страница категорий.',
    standardSchema: CategoryPageSchema,
    example: {
      items: [CATEGORY_EXAMPLE],
      meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
    },
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListCategoriesQuerySchema }) query: ListCategoriesQuery,
  ): Promise<Paginated<Category>> {
    return this.categories.list(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Карточка категории',
    description: CATEGORIES_DOCS.get,
  })
  @ApiOkResponse({
    description: 'Категория.',
    standardSchema: CategorySchema,
    example: CATEGORY_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: CategoryIdParamSchema }) id: string,
  ): Promise<Category> {
    return this.categories.get(id);
  }

  @Post()
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Создать категорию',
    description: CATEGORIES_DOCS.create,
  })
  @ApiCreatedResponse({
    description: 'Категория создана.',
    standardSchema: CategorySchema,
    example: CATEGORY_EXAMPLE,
  })
  @CodeTaken()
  @ApiStandardErrors()
  create(
    @Body({ schema: CreateCategoryRequestSchema }) body: CreateCategoryRequest,
    @Actor() actor: ActorContext,
  ): Promise<Category> {
    return this.categories.create(body, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Изменить категорию',
    description: CATEGORIES_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Категория после изменения.',
    standardSchema: CategorySchema,
    example: CATEGORY_EXAMPLE,
  })
  @CodeTaken()
  @ApiErrorResponse(ErrorCode.CATALOG_ITEM_ARCHIVED, {
    description: 'Категория в архиве — сначала восстановите.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: CategoryIdParamSchema }) id: string,
    @Body({ schema: UpdateCategoryRequestSchema }) body: UpdateCategoryRequest,
    @Actor() actor: ActorContext,
  ): Promise<Category> {
    return this.categories.update(id, body, actor);
  }

  @Post(':id/archive')
  @RequirePermissions(Permission.SettingsManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Архивировать категорию',
    description: CATEGORIES_DOCS.archive,
  })
  @ApiOkResponse({
    description: 'Категория в архиве.',
    standardSchema: CategorySchema,
    example: { ...CATEGORY_EXAMPLE, archived_at: '2026-12-06T10:00:00.000Z' },
  })
  @ApiErrorResponse(ErrorCode.CATEGORY_HAS_SKUS, {
    description: 'В категории есть действующие SKU.',
    details: { sku_count: 3 },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  archive(
    @Param('id', { schema: CategoryIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Category> {
    return this.categories.archive(id, actor);
  }

  @Post(':id/restore')
  @RequirePermissions(Permission.SettingsManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Восстановить категорию',
    description: CATEGORIES_DOCS.restore,
  })
  @ApiOkResponse({
    description: 'Категория действует.',
    standardSchema: CategorySchema,
    example: CATEGORY_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @Param('id', { schema: CategoryIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<Category> {
    return this.categories.restore(id, actor);
  }
}
