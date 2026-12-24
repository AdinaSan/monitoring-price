import { resolve } from 'node:path';
import {
  BasketFrequency,
  ChainKind,
  ProductGroup,
} from '../../../common/enums';

/** Папка эталонных JSON из Excel: src/database/seeds/dev → backend/test/fixtures/excel. */
export const FIXTURES_DIR = resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'test',
  'fixtures',
  'excel',
);

/** Папки фикстур; порядок значений enum не важен, порядок загрузки — `FIXTURE_LOAD_ORDER`. */
export enum FixtureSet {
  KviArchive = 'kvi-2026-04-archive',
  Kvi = 'kvi-2026-11-04',
  FirstPrice = 'first-price-2026-11-12',
}

/** Старые данные раньше новых: при совпадении SAP-кода название берётся из более свежего файла. */
export const FIXTURE_LOAD_ORDER: readonly FixtureSet[] = [
  FixtureSet.KviArchive,
  FixtureSet.Kvi,
  FixtureSet.FirstPrice,
];

/** Имена файлов внутри папки фикстуры. */
export enum FixtureFile {
  Meta = 'meta.json',
  Skus = 'skus.json',
  BasketItems = 'basket_items.json',
  Competitors = 'competitors.json',
  OurStorePrices = 'our_store_prices.json',
  StorePairs = 'store_pairs.json',
}

/** Группа в фикстурах (`non-food`) → значение enum БД (`non_food`). */
export const PRODUCT_GROUP_BY_FIXTURE: Readonly<
  Record<'dry' | 'non-food' | 'fresh', ProductGroup>
> = {
  dry: ProductGroup.Dry,
  'non-food': ProductGroup.NonFood,
  fresh: ProductGroup.Fresh,
};

/** Регион и город пилота (ТЗ §13): все маркеты из фикстур — в Ташкенте. */
export const DEV_REGION_CODE = 'UZ-TK';
export const DEV_CITY_NAME_RU = 'Ташкент';
export const DEV_CITY_NAME_UZ = 'Toşkent';
export const DEV_CITY_NAME_EN = 'Tashkent';

/** Длина SAP-префикса категории: `101010102` из `101010102-00005`. */
export const SAP_CATEGORY_PREFIX_LENGTH = 9;
/** Префикс названия категории, пока справочника категорий в фикстурах нет. */
export const CATEGORY_PLACEHOLDER_PREFIX = 'Категория SAP';

/** Название нашего магазина по его коду: в фикстурах есть только код (K097). */
export const OUR_STORE_NAME_PREFIX = 'Korzinka';
/** Суффикс названия маркета сети: адресов в фикстурах нет, один маркет на сеть. */
export const CHAIN_STORE_NAME_SUFFIX = 'Ташкент';

/**
 * Единые названия сетей: в KVI «Ассорти»/«Assorti», в First Price «Макро»/«Makro» —
 * это одна сеть. Ключ — `id` конкурента в фикстурах.
 */
export const CHAIN_NAME_BY_FIXTURE_ID: Readonly<Record<string, string>> = {
  makro: 'Makro',
  havas: 'Havas',
  baraka: 'Baraka',
  olma: 'Olma',
  galmart: 'Galmart',
  m_cosmetic: 'M Cosmetic',
  assorti: 'Assorti',
  bi1: 'BI1',
  farkhad: 'Фархадский',
  universam: 'Универсам',
  chorsu: 'Чорсу',
};

/** ISO-день недели (1 — понедельник), как в `basket_schedules.start_weekday`. */
export const ISO_MONDAY = 1;

/** Срок сбора, если параметр системы не найден (Q-08: неделя 3 дня, 2 недели 5, месяц 7). */
export const FALLBACK_COLLECTION_DAYS: Readonly<
  Record<BasketFrequency, number>
> = {
  [BasketFrequency.Once]: 3,
  [BasketFrequency.Week]: 3,
  [BasketFrequency.TwoWeeks]: 5,
  [BasketFrequency.Month]: 7,
};

/** Вид сети в фикстурах → enum БД. */
export const CHAIN_KIND_BY_FIXTURE: Readonly<
  Record<'chain' | 'bazaar', ChainKind>
> = {
  chain: ChainKind.Chain,
  bazaar: ChainKind.Bazaar,
};
