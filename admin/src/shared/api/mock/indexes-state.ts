import type {
  HistoryCompetitor,
  HistoryImportResult,
  HistoryUnknownCompetitor,
  HistoryWave,
  ImportIssue,
  ImportRowStatus,
  IndexSkuRef,
  IndexWave,
} from "../types";

/** Позиция корзины для расчёта индексов: SKU, категория, КМ, наша цена и вес (объём продаж). */
export interface IndexItemSeed {
  sku: IndexSkuRef;
  categoryId: string | null;
  km: number | null;
  ourPrice: number;
  volume: number;
}

/** Волна индексов мока: собранная (из корзин) или загруженная из Excel (`history`). */
export interface MockIndexWave {
  wave: IndexWave;
  basketCode: string;
  /** Собранная волна ещё идёт — часть маркетов не утверждена (официальный PI неполный). */
  active: boolean;
  /** Регионы цен волны: у собранной — регионы маркетов, у загруженной — регион файла. */
  regionIds: readonly string[];
}

/** Строка «SKU × сеть × регион» волны: всё, из чего считаются PI, покрытие, вклад и медиана. */
export interface IndexRow {
  regionId: string;
  chainId: string;
  item: IndexItemSeed;
  /** Наша цена в регионе, сум. */
  ourPrice: number;
  /** Цена конкурента для PI, сум; `null` — товар не найден. */
  competitorPrice: number | null;
  analog: boolean;
  /** Маркет утверждён: строка входит в официальный PI. */
  approved: boolean;
  /** Цена в 2+ раза от нашей ждёт проверки офиса и в PI не входит. */
  pendingCheck: boolean;
}

/** Строка файла прошлой волны в памяти мока. */
export interface MockHistoryRow {
  rowNumber: number;
  key: string | null;
  status: ImportRowStatus;
  issues: ImportIssue[];
  skuId: string | null;
  ourPrice: number | null;
  volume: number | null;
  prices: { chain_id: string; price: number | null }[];
}

export interface MockHistoryImport {
  id: string;
  status: "draft" | "applied" | "discarded";
  fileName: string;
  fileSize: number;
  basketId: string;
  regionId: string;
  waveDate: string;
  isoYear: number;
  number: number;
  createdAt: string;
  expiresAt: string;
  appliedAt: string | null;
  rows: MockHistoryRow[];
  fileIssues: ImportIssue[];
  competitors: HistoryCompetitor[];
  unknownCompetitors: HistoryUnknownCompetitor[];
  result: HistoryImportResult | null;
}

export interface IndexesState {
  history: HistoryWave[];
  imports: MockHistoryImport[];
  /** Посчитанные строки волн: расчёт детерминирован, кэш только экономит время. */
  rows: Map<string, IndexRow[]>;
}
