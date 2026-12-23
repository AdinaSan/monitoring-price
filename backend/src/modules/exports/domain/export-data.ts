import type { CompiledFormula } from '../../metrics/formula';

/** Товар корзины волны (колонки A–L шаблона `upd.xlsx`). */
export interface ExportSku {
  skuId: string;
  km: number | null;
  code: string;
  name: string;
  brand: string | null;
  category: string | null;
  spec: string | null;
  /** Наша цена для колонки G: самая частая цена сравнения у сетей, иначе РЦ корзины. */
  ourPrice: number | null;
  ourRegularPrice: number | null;
  /** «Период действия промо (вкл-но)», YYYY-MM-DD. */
  promoUntil: string | null;
  salesQty: number;
  purchasePrice: number | null;
}

/** Конкурент выгрузки — сеть в регионе (основной магазин, резервный — для недостающих SKU). */
export interface ExportCompetitor {
  key: string;
  chainId: string;
  regionId: string;
  title: string;
  isBazaar: boolean;
  /** Наша цена сравнения во всех строках равна колонке G — PI и метрики можно писать живыми формулами. */
  matchesColumnG: boolean;
}

/** Строка сбора для листа «Детали» (Q-24). */
export interface ExportDetail {
  competitor: string;
  store: string;
  skuCode: string;
  skuName: string;
  availability: string;
  shelfPrice: number | null;
  regularPrice: number | null;
  cardPrice: number | null;
  promo: string | null;
  promoUntil: string | null;
  analog: string | null;
  pricePerOurPack: number | null;
  bazaarRange: string | null;
  /** Цена, с которой сравниваем: на нашу фасовку и по правилу акции (1+1 — половина цены). */
  comparisonPrice: number | null;
  ourPrice: number | null;
  deviation: number | null;
  comment: string | null;
  status: string;
}

/** Цена конкурента по SKU. */
export interface ExportEntry {
  /** Наша цена сравнения этой строки (зональный/опорный магазин или РЦ). */
  ourPrice: number | null;
  /** Цена для сравнения (на нашу фасовку, по правилам промо); null — не найден или ждёт проверки. */
  price: number | null;
  regularPrice: number | null;
  comment: string | null;
  photoUrls: readonly string[];
}

/** Метрика для выгрузки: формула и её значения, посчитанные сервером. */
export interface ExportMetric {
  code: string;
  name: string;
  formula: CompiledFormula;
  decimals: number;
  isPercent: boolean;
}

export interface ExportData {
  title: string;
  isDraft: boolean;
  skus: readonly ExportSku[];
  competitors: readonly ExportCompetitor[];
  /** `${competitor.key}|${skuId}` → цена. */
  entries: ReadonlyMap<string, ExportEntry>;
  /** Медиана, минимум и максимум цен конкурентов по SKU (метрики `market_median`, `min_price`, `max_price`). */
  skuStats: ReadonlyMap<
    string,
    { median: number | null; min: number | null; max: number | null }
  >;
  /** PI по конкуренту, посчитанный сервером (для ячейки, если формулу в Excel повторить нельзя). */
  pi: ExportMetric;
  piValues: ReadonlyMap<string, number | null>;
  includePurchase: boolean;
  /** Метрики уровня «конкурент» для листа «Сводка» и их значения от сервера по конкуренту. */
  summary: readonly {
    metric: ExportMetric;
    values: ReadonlyMap<string, number | null>;
  }[];
  details: readonly ExportDetail[];
}

export function entryKey(competitorKey: string, skuId: string): string {
  return `${competitorKey}|${skuId}`;
}
