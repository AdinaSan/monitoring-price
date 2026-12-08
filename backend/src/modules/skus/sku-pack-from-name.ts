import { PackUnit } from '../../common/enums';
import { SKU_LIMITS } from './skus.constants';

/** Фасовка SKU: количество и единица. */
export interface SkuPack {
  qty: number;
  unit: PackUnit;
}

/** Написания единиц в названиях SKU (нижний регистр) → единица. */
const UNIT_BY_TEXT: Readonly<Record<string, PackUnit>> = {
  г: PackUnit.Gram,
  гр: PackUnit.Gram,
  g: PackUnit.Gram,
  gr: PackUnit.Gram,
  кг: PackUnit.Kilogram,
  kg: PackUnit.Kilogram,
  мл: PackUnit.Milliliter,
  ml: PackUnit.Milliliter,
  л: PackUnit.Liter,
  l: PackUnit.Liter,
  шт: PackUnit.Piece,
  pcs: PackUnit.Piece,
};

const UNIT = Object.keys(UNIT_BY_TEXT)
  .sort((a, b) => b.length - a.length)
  .join('|');
const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
/** Число с единицей: «1,5л», «900 г», «п/б1,5л», «орх.300гр»; число не продолжает другое, после единицы не буква. */
const PACK = new RegExp(
  String.raw`(?<!\d)(?<!\d[.,])${NUMBER}\s*(${UNIT})(?!\p{L})`,
  'giu',
);
/** Допуск веса: «500гр ± 20гр», «700±20г» — фасовка первое число, единица первая или из допуска. */
const TOLERANCE = new RegExp(
  String.raw`(?<!\d)(?<!\d[.,])${NUMBER}\s*(${UNIT})?\s*±\s*\d+(?:[.,]\d+)?\s*(${UNIT})(?!\p{L})`,
  'iu',
);
/** Весовой товар («45% вес», «весовой»): цена за 1 кг. */
const WEIGHT = /(?<!\p{L})вес(?:ов(?:ой|ая|ое|ые))?(?!\p{L})/iu;
const WEIGHT_PACK: SkuPack = { qty: 1, unit: PackUnit.Kilogram };

function packOf(qtyText: string, unitText: string): SkuPack | null {
  const unit = UNIT_BY_TEXT[unitText.toLowerCase()];
  const qty = Number(qtyText.replace(',', '.'));
  if (unit === undefined || !(qty > 0) || qty > SKU_LIMITS.PACK_QTY_MAX) {
    return null;
  }
  return { qty, unit };
}

/**
 * Фасовка из наименования SKU (Q-46: в выгрузке и эталоне колонок фасовки нет, она только в названии).
 * Допуск («± 20гр») не путается с фасовкой; из нескольких указаний берётся последнее («2pack 64г» → 64 г);
 * «вес» — весовой товар, 1 кг. `null` — не распознано.
 */
export function packFromName(name: string): SkuPack | null {
  const tolerance = TOLERANCE.exec(name);
  if (tolerance) {
    const [, qty = '', unit, toleranceUnit = ''] = tolerance;
    return packOf(qty, unit ?? toleranceUnit);
  }
  const matches = [...name.matchAll(PACK)];
  const last = matches.at(-1);
  if (last) {
    return packOf(last[1] ?? '', last[2] ?? '');
  }
  return WEIGHT.test(name) ? WEIGHT_PACK : null;
}
