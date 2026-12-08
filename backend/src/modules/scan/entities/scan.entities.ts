import type { PackUnit } from '../../../common/enums';
import type { ScanResultKind } from '../scan.constants';

/** Строка задания в объёме, нужном поиску штрихкода. */
export interface ScanTaskRow {
  rowId: string;
  skuId: string;
  /** `sku.ean` как в каталоге (не нормализован). */
  skuEan: string | null;
}

/** Привязка штрихкода к SKU корзины. */
export interface EanBinding {
  skuId: string;
  sourceRowId: string | null;
}

/** Поля аналога строки-источника привязки. */
export interface AnalogFields {
  brand: string | null;
  description: string | null;
  packQty: number | null;
  packUnit: PackUnit | null;
}

/** Сеть и регион маркета задания: ключ привязки вместе со штрихкодом. */
export interface TaskScanScope {
  chainId: string;
  regionId: string;
}

export type ScanLookup =
  | { kind: ScanResultKind.InBasket; rowId: string }
  | {
      kind: ScanResultKind.Analog;
      rowId: string;
      sourceRowId: string | null;
    }
  | { kind: ScanResultKind.NotFound };
