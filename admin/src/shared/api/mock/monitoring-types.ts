import type { DashboardAttentionMarket, PhotoFeedItem } from "../types";

export type MockMarketStatus = DashboardAttentionMarket["status"];
export type MockRowStatus = PhotoFeedItem["rows"][number]["status"];
export type MockRowWarning = "price_deviation" | "extra_zero" | "our_price_gap";

export interface MockPersonRef {
  id: string;
  full_name: string;
}

export interface MockStoreRef {
  id: string;
  name: string;
  chain_name: string;
  kind: "chain" | "bazaar";
}

/** Волна мока: корзина и срок, как в `WeekWave`. */
export interface MockWave {
  id: string;
  basket: { id: string; code: string; name: string };
  isoYear: number;
  number: number;
  startsAt: string;
  endsAt: string;
  status: "active" | "closed";
}

/** Строка задания: SKU × маркет. */
export interface MockRow {
  id: string;
  skuId: string;
  skuCode: string;
  skuName: string;
  status: MockRowStatus;
  shelfPrice: number | null;
  regularPrice: number | null;
  isPromo: boolean;
  previousPrice: number | null;
  warnings: MockRowWarning[];
  /** Когда оператор отметил строку (ISO); `null` — не отмечена. */
  enteredAt: string | null;
  enteredBy: MockPersonRef | null;
}

export interface MockPhoto {
  id: string;
  rowIds: string[];
  takenAt: string;
  uploadedAt: string;
  operator: MockPersonRef;
  /** Номер «ракурса» для детерминированной картинки. */
  look: number;
  price: number | null;
}

export interface MockLock {
  operator: MockPersonRef;
  lockedAtMs: number;
  lastActivityMs: number;
}

/** Задание «маркет × корзина» в волне. */
export interface MockTask {
  id: string;
  waveId: string;
  store: MockStoreRef;
  regionId: string;
  status: MockMarketStatus;
  /** Когда менеджер передал маркет на утверждение; `null` — не передан. */
  sentAt: string | null;
  operator: MockPersonRef | null;
  assignmentKind: "permanent" | "one_time" | "self_picked" | null;
  rows: MockRow[];
  photos: MockPhoto[];
  lock: MockLock | null;
  version: number;
}

/** Мир мониторинга: волны, задания, строки и фото — общий источник дашборда, фото и профиля оператора. */
export interface MonitoringWorld {
  waves: MockWave[];
  tasks: MockTask[];
}
