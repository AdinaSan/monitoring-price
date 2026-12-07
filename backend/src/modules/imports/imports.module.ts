import { Module } from '@nestjs/common';
import { XlsxModule } from '../../common/xlsx/xlsx.module';
import { ImportSessionsRepository } from './import-sessions.repository';
import { ImportSessionsService } from './import-sessions.service';

/**
 * Общая часть загрузок xlsx (BE-2.04, BE-2.05): сессия загрузки и её отчёт по строкам,
 * разбор ячеек и колонок, приём файла. Виды загрузок — модули sku-import и basket-versions.
 */
@Module({
  imports: [XlsxModule],
  providers: [ImportSessionsRepository, ImportSessionsService],
  exports: [ImportSessionsService, XlsxModule],
})
export class ImportsModule {}
