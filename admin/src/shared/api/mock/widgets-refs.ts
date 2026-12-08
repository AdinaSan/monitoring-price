import type { AnalyticsChain, AnalyticsSku, AnalyticsWeek, WidgetCategoryRef } from "../types";
import { seedCategories, seedSkus } from "./catalog-seed";
import { seedId } from "./common";
import { notFoundError } from "./errors";
import type { LocationState } from "./locations-state";
import { MOCK_SKUS } from "./monitoring-rows";
import type { MonitoringWorld } from "./monitoring-types";

const K_EXTRA_CHAIN = 66;
const K_MONITORING_SKU = 63;
const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;
const THURSDAY = 4;
const HASH_SEED = 2_166_136_261;
const HASH_PRIME = 16_777_619;
const RANDOM_MODULUS = 2_147_483_647;
const RANDOM_FACTOR = 48_271;

/** Данные для виджетов мока: мир мониторинга и справочник сетей. */
export interface WidgetSources {
  world: MonitoringWorld;
  locations: LocationState;
}

/** Ссылка на сеть по названию: id из справочника сетей мока, если такая есть, иначе свой. */
export function chainRef(
  sources: WidgetSources,
  name: string,
  kind: AnalyticsChain["kind"],
): AnalyticsChain {
  const known = sources.locations.chains.find((chain) => chain.name === name);
  if (known) return { id: known.id, name, kind };
  const names = [...new Set(sources.world.tasks.map((task) => task.store.chain_name))];
  return { id: seedId(K_EXTRA_CHAIN, names.indexOf(name) + 1), name, kind };
}

/** Название сети по id фильтра (справочник или свои id); неизвестная — `null`. */
export function chainNameOf(sources: WidgetSources, chainId: string | undefined): string | null {
  if (chainId === undefined) return null;
  const known = sources.locations.chains.find((chain) => chain.id === chainId);
  if (known) return known.name;
  const task = sources.world.tasks.find(
    (item) => chainRef(sources, item.store.chain_name, item.store.kind).id === chainId,
  );
  return task?.store.chain_name ?? "";
}

const CATEGORIES = seedCategories();
const CATALOG_SKUS = seedSkus(CATEGORIES);
/** Категория SKU мира мониторинга по его месту в `MOCK_SKUS`. */
const MONITORING_CATEGORY = [1, 1, 1, 4, 2, 3, 6, 2, 7, 7] as const;

export interface MockWidgetSku extends AnalyticsSku {
  basePrice: number;
  category: WidgetCategoryRef | null;
}

function categoryRef(index: number | undefined): WidgetCategoryRef | null {
  const found = index === undefined ? undefined : CATEGORIES[index - 1];
  return found
    ? { id: found.id, name_ru: found.name_ru, name_uz: found.name_uz, name_en: found.name_en }
    : null;
}

/** SKU мира мониторинга (те же id, что в строках заданий и проверке). */
export function monitoringSku(index: number): MockWidgetSku | null {
  const sku = MOCK_SKUS[index];
  if (!sku) return null;
  return {
    id: seedId(K_MONITORING_SKU, index),
    code: `101010102-${String(index + 1).padStart(5, "0")}`,
    name: sku.name,
    basePrice: sku.price,
    category: categoryRef(MONITORING_CATEGORY[index]),
  };
}

/** SKU по id: мир мониторинга или справочник; нет такого — 404, как у бэкенда. */
export function findSku(id: string): MockWidgetSku {
  const index = MOCK_SKUS.findIndex((_, n) => seedId(K_MONITORING_SKU, n) === id);
  const fromWorld = index >= 0 ? monitoringSku(index) : null;
  if (fromWorld) return fromWorld;
  const found = CATALOG_SKUS.find((sku) => sku.id === id);
  if (!found) throw notFoundError();
  const ref = found.category ? CATEGORIES.find((item) => item.id === found.category?.id) : null;
  return {
    id: found.id,
    code: found.code,
    name: found.name,
    basePrice: 5_000 + (hashOf(found.id) % 40) * 500,
    category: ref
      ? { id: ref.id, name_ru: ref.name_ru, name_uz: ref.name_uz, name_en: ref.name_en }
      : null,
  };
}

/** Устойчивый хеш строки (FNV-1a) — зерно детерминированных рядов. */
export function hashOf(text: string): number {
  let hash = HASH_SEED;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, HASH_PRIME) >>> 0;
  }
  return hash;
}

/** Детерминированный генератор чисел [0, 1) от зерна. */
export function randomFrom(seed: number): () => number {
  let state = (seed % (RANDOM_MODULUS - 1)) + 1;
  return () => {
    state = (state * RANDOM_FACTOR) % RANDOM_MODULUS;
    return (state - 1) / (RANDOM_MODULUS - 1);
  };
}

/** ISO-неделя даты: год и номер. */
export function isoWeekOf(date: Date): { isoYear: number; number: number } {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = day.getUTCDay() || WEEK_DAYS;
  day.setUTCDate(day.getUTCDate() + THURSDAY - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const number = Math.ceil(((day.getTime() - yearStart) / DAY_MS + 1) / WEEK_DAYS);
  return { isoYear: day.getUTCFullYear(), number };
}

/** Ось «последние N недель» до старта самой поздней волны (старые первыми). */
export function weekAxis(world: MonitoringWorld, weeks: number): AnalyticsWeek[] {
  const starts = world.waves.map((wave) => Date.parse(wave.startsAt));
  if (starts.length === 0) return [];
  const latest = Math.max(...starts);
  return Array.from({ length: weeks }, (_, index) => {
    const start = new Date(latest - (weeks - 1 - index) * WEEK_DAYS * DAY_MS);
    const week = isoWeekOf(start);
    return { iso_year: week.isoYear, number: week.number, starts_at: start.toISOString() };
  });
}
