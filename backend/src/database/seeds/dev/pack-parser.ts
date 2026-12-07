import { PackUnit } from '../../../common/enums';

export interface ParsedPack {
  readonly qty: number;
  readonly unit: PackUnit;
}

/** «1,5л», «200гр», «30шт»: число, единица, и после единицы не буква («л» не часть слова). */
const PACK_PATTERN =
  /(\d+(?:[.,]\d+)?)\s*(кг|мл|гр|г|л|шт|kg|ml|g|l)(?![\p{L}])/iu;
/** Весовой товар: «..., вес» — фасовка 1 кг (схема: «для весового — 1 кг»). */
const WEIGHT_PATTERN = /(?<![\p{L}])вес(?![\p{L}])/iu;
const WEIGHT_PACK: ParsedPack = { qty: 1, unit: PackUnit.Kilogram };

const UNIT_BY_TOKEN: Readonly<Record<string, PackUnit>> = {
  г: PackUnit.Gram,
  гр: PackUnit.Gram,
  g: PackUnit.Gram,
  кг: PackUnit.Kilogram,
  kg: PackUnit.Kilogram,
  мл: PackUnit.Milliliter,
  ml: PackUnit.Milliliter,
  л: PackUnit.Liter,
  l: PackUnit.Liter,
  шт: PackUnit.Piece,
};

/** Фасовка из названия SKU; null, если в названии её нет (поле остаётся пустым). */
export function parsePack(name: string): ParsedPack | null {
  const match = PACK_PATTERN.exec(name);
  const quantityToken = match?.[1];
  const unitToken = match?.[2]?.toLowerCase();
  const unit = unitToken === undefined ? undefined : UNIT_BY_TOKEN[unitToken];
  if (quantityToken !== undefined && unit !== undefined) {
    const qty = Number(quantityToken.replace(',', '.'));
    if (qty > 0) {
      return { qty, unit };
    }
  }
  return WEIGHT_PATTERN.test(name) ? WEIGHT_PACK : null;
}
