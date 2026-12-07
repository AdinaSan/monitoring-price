import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { ImportsModule } from '../imports/imports.module';
import { SkusModule } from '../skus/skus.module';
import { SkuImportController } from './sku-import.controller';
import { SkuImportService } from './sku-import.service';
import { SkuImportTemplateService } from './sku-import-template.service';

/** Загрузка справочника SKU из xlsx (BE-2.04): шаблон, проверка, отчёт, применение. */
@Module({
  imports: [ImportsModule, SkusModule, CategoriesModule],
  controllers: [SkuImportController],
  providers: [SkuImportService, SkuImportTemplateService],
})
export class SkuImportModule {}
