import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  FIXTURES_DIR,
  FixtureFile,
  type FixtureSet,
} from './dev-seed.constants';
import {
  basketItemRowSchema,
  competitorRowSchema,
  metaSchema,
  ourStorePriceRowSchema,
  skuRowSchema,
  storePairRowSchema,
  type BasketItemRow,
  type CompetitorRow,
  type MetaRow,
  type OurStorePriceRow,
  type SkuRow,
  type StorePairRow,
} from './fixtures.schema';

/** Одна фикстура целиком: лист Excel = версия корзины. */
export interface FixtureDataset {
  readonly set: FixtureSet;
  readonly meta: MetaRow;
  readonly skus: readonly SkuRow[];
  readonly items: readonly BasketItemRow[];
  readonly competitors: readonly CompetitorRow[];
  /** Только First Price: цены K097/K083/K102. */
  readonly ourStorePrices: readonly OurStorePriceRow[];
  /** Только First Price: пары «базар — наш магазин». */
  readonly storePairs: readonly StorePairRow[];
}

function readJson<T extends z.ZodType>(
  set: FixtureSet,
  file: FixtureFile,
  schema: T,
): z.infer<T> {
  const path = join(FIXTURES_DIR, set, file);
  return schema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

function readOptionalList<T extends z.ZodType>(
  set: FixtureSet,
  file: FixtureFile,
  rowSchema: T,
): z.infer<T>[] {
  if (!existsSync(join(FIXTURES_DIR, set, file))) {
    return [];
  }
  return readJson(set, file, z.array(rowSchema));
}

/** Читает и проверяет JSON фикстуры; неверная форма — ошибка с путём к полю. */
export function loadDataset(set: FixtureSet): FixtureDataset {
  return {
    set,
    meta: readJson(set, FixtureFile.Meta, metaSchema),
    skus: readJson(set, FixtureFile.Skus, z.array(skuRowSchema)),
    items: readJson(set, FixtureFile.BasketItems, z.array(basketItemRowSchema)),
    competitors: readJson(
      set,
      FixtureFile.Competitors,
      z.array(competitorRowSchema),
    ),
    ourStorePrices: readOptionalList(
      set,
      FixtureFile.OurStorePrices,
      ourStorePriceRowSchema,
    ),
    storePairs: readOptionalList(
      set,
      FixtureFile.StorePairs,
      storePairRowSchema,
    ),
  };
}
