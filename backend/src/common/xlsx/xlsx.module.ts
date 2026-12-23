import { Module } from '@nestjs/common';
import { ExcelXlsxReader } from './excel-xlsx.reader';
import { ExcelXlsxWriter } from './excel-xlsx.writer';
import { XlsxReader, XlsxWriter } from './xlsx.ports';

/** Порты чтения и записи xlsx и их реализация: чтение — read-excel-file, запись — ./ooxml. */
@Module({
  providers: [
    { provide: XlsxReader, useClass: ExcelXlsxReader },
    { provide: XlsxWriter, useClass: ExcelXlsxWriter },
  ],
  exports: [XlsxReader, XlsxWriter],
})
export class XlsxModule {}
