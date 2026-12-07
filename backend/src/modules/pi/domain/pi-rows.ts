import { ChainKind, RowAvailability, StoreRole } from '../../../common/enums';
import { FormulaField, type FormulaRow } from '../../metrics/formula';
import { competitorPrice } from './competitor-price';
import type { PiSourceRow } from './pi-source-row';

/** Строка «SKU × конкурент (сеть в регионе)» для формул метрик. */
export interface PiRow {
  chainId: string;
  regionId: string;
  skuId: string;
  categoryId: string | null;
  kmNumber: number | null;
  /** Строка сбора, из которой взята цена. */
  sourceRowId: string;
  /** Цена отличается от нашей в 2+ раза и ждёт проверки офиса. */
  pendingCheck: boolean;
  values: FormulaRow;
}

/**
 * Строки PI по сетям (Q-41, Q-43, BE-2.18): у сети в регионе цена SKU берётся из основного магазина;
 * резервный — только если в основном SKU не найден. Из нескольких магазинов одной роли берётся первый
 * с найденной ценой (по id магазина — стабильно между пересчётами).
 */
export function buildPiRows(sources: readonly PiSourceRow[]): PiRow[] {
  const groups = new Map<string, PiSourceRow[]>();
  for (const source of sources) {
    const key = [source.chainId, source.regionId, source.skuId].join('|');
    const members = groups.get(key);
    if (members) members.push(source);
    else groups.set(key, [source]);
  }
  return [...groups.values()].map((group) => toPiRow(pick(group)));
}

function pick(group: readonly PiSourceRow[]): PiSourceRow {
  const ordered = [...group].sort(
    (a, b) =>
      rolePriority(a.storeRole) - rolePriority(b.storeRole) ||
      a.storeId.localeCompare(b.storeId),
  );
  const found = ordered.find((row) => competitorPrice(row).price !== null);
  const fallback = ordered[0];
  if (fallback === undefined) throw new Error('Empty PI row group');
  return found ?? fallback;
}

function rolePriority(role: StoreRole): number {
  return role === StoreRole.Primary ? 0 : 1;
}

/** Строка сбора → строка «SKU × конкурент» для формул (без выбора магазина сети). */
export function toPiRow(source: PiSourceRow): PiRow {
  const competitor = competitorPrice(source);
  return {
    chainId: source.chainId,
    regionId: source.regionId,
    skuId: source.skuId,
    categoryId: source.categoryId,
    kmNumber: source.kmNumber,
    sourceRowId: source.rowId,
    pendingCheck: competitor.pendingCheck,
    values: {
      [FormulaField.OurPrice]: source.ourPrice,
      [FormulaField.CompetitorPrice]: competitor.price,
      [FormulaField.ShelfPrice]: source.shelfPrice,
      [FormulaField.PricePerOurPack]: competitor.perOurPack,
      [FormulaField.RegularPrice]: source.regularPrice,
      [FormulaField.SalesQty]: source.salesQty,
      [FormulaField.PurchasePrice]: source.purchasePrice,
      [FormulaField.Found]: competitor.price !== null,
      [FormulaField.IsAnalog]: source.availability === RowAvailability.Analog,
      [FormulaField.IsPromo]: source.isPromo,
      [FormulaField.IsBazaar]: source.chainKind === ChainKind.Bazaar,
    },
  };
}
