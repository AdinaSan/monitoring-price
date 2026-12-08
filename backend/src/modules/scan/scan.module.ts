import { Module } from '@nestjs/common';
import { AppRowsModule } from '../app-rows/app-rows.module';
import { ScanController } from './scan.controller';
import { ScanRepository } from './scan.repository';
import { ScanService } from './scan.service';

/**
 * Сканер штрихкода Mini App (BE-7.02): поиск кода в задании (SKU корзины, аналог, не найден) и
 * привязка неизвестного кода как аналога SKU корзины по ключу (штрихкод, сеть, регион).
 * Права на задание и блокировку маркета — общие с модулем сбора цен (`AppRowsModule`).
 */
@Module({
  imports: [AppRowsModule],
  controllers: [ScanController],
  providers: [ScanRepository, ScanService],
})
export class ScanModule {}
