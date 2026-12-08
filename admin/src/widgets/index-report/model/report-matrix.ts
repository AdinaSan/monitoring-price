import type { CategoryReportItem, IndexItem } from "@/shared/api";

/** Разрез отчёта: категория × конкурент, КМ × конкурент или регион × конкурент. */
export const REPORT_GROUPS = ["category", "km", "region"] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

export interface ReportCell {
  pi: number | null;
  found: number;
  total: number;
  analogShare: number | null;
  /** Дешевле / дороже / равно — есть у отчёта по категориям и КМ. */
  compare: { cheaper: number; pricier: number; equal: number } | null;
}

export interface ReportRow {
  /** Id категории или региона, номер КМ строкой; `null` — без категории / КМ. */
  group: string | null;
  cells: (ReportCell | null)[];
}

interface Entry {
  group: string | null;
  chainId: string | null;
  cell: ReportCell;
}

const fromCategory = (item: CategoryReportItem, by: "category" | "km"): Entry => ({
  group: by === "km" ? (item.km_number === null ? null : String(item.km_number)) : item.category_id,
  chainId: item.chain_id,
  cell: {
    pi: item.pi,
    found: item.found,
    total: item.total,
    analogShare: item.analog_share,
    compare: { cheaper: item.cheaper, pricier: item.pricier, equal: item.equal },
  },
});

const fromRegion = (item: IndexItem): Entry => ({
  group: item.region_id,
  chainId: item.chain_id,
  cell: {
    pi: item.pi,
    found: item.found,
    total: item.total,
    analogShare: item.analog_share,
    compare: null,
  },
});

/** Строки — группы (по подписи), колонки — сети (по названию). */
export function reportMatrix(
  entries: readonly Entry[],
  groupLabel: (group: string | null) => string,
  chainLabel: (id: string | null) => string,
): { chainIds: (string | null)[]; rows: ReportRow[] } {
  const chainIds = [...new Set(entries.map((entry) => entry.chainId))].sort((a, b) =>
    chainLabel(a).localeCompare(chainLabel(b)),
  );
  const groups = [...new Set(entries.map((entry) => entry.group))].sort((a, b) =>
    groupLabel(a).localeCompare(groupLabel(b), undefined, { numeric: true }),
  );
  const rows = groups.map((group) => ({
    group,
    cells: chainIds.map(
      (chainId) =>
        entries.find((entry) => entry.group === group && entry.chainId === chainId)?.cell ?? null,
    ),
  }));
  return { chainIds, rows };
}

export function categoryEntries(items: readonly CategoryReportItem[], by: "category" | "km") {
  return items.map((item) => fromCategory(item, by));
}

export function regionEntries(items: readonly IndexItem[]) {
  return items.map(fromRegion);
}
