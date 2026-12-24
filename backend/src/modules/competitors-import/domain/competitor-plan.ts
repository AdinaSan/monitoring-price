import { type ChainKind, ImportRowAction } from '../../../common/enums';
import {
  ImportIssueCode,
  ImportIssueSeverity,
  severityOf,
} from '../../imports/issues/import-issue-code.enum';
import type { ImportIssueParams } from '../../imports/issues/import-issue';
import {
  CompetitorImportColumn as C,
  KIND_LABEL,
} from '../competitors-import.columns';
import type {
  CompetitorImportPlan,
  CompetitorImportValues,
} from '../competitors-import.kind';
import {
  type CompetitorDirectory,
  type DirectoryCity,
  nameKey,
  storeKey,
} from './competitor-directory';

export interface PlanInputRow {
  readonly rowNumber: number;
  readonly values: CompetitorImportValues;
}

export interface PlanIssue {
  readonly code: ImportIssueCode;
  readonly column: C;
  readonly params: ImportIssueParams;
}

/** Маркет, который создаст применение. */
export interface PlannedStore {
  readonly competitor: string;
  readonly competitorKey: string;
  readonly kind: ChainKind;
  /** `null` — конкурента ещё нет, он создаётся вместе с маркетом. */
  readonly chainId: string | null;
  readonly city: DirectoryCity;
  readonly name: string;
  readonly address: string | null;
  readonly ourStoreId: string | null;
}

export interface PlannedRow {
  readonly action: ImportRowAction;
  readonly issues: readonly PlanIssue[];
  /** Только у `create`. */
  readonly store: PlannedStore | null;
}

const isError = (issue: PlanIssue) =>
  severityOf(issue.code) === ImportIssueSeverity.Error;

/**
 * Сверка строк со справочниками: что создастся, что уже есть, где ошибка. Чистая функция —
 * одинаково работает при проверке файла и повторно в транзакции применения. Пустые и
 * неразобранные ячейки (`null`) пропускаются: о них уже сказал разбор строки.
 */
export function planCompetitorRows(
  rows: readonly PlanInputRow[],
  directory: CompetitorDirectory,
): PlannedRow[] {
  const fileKinds = new Map<string, ChainKind>();
  const fileStores = new Map<string, number>();
  return rows.map(({ rowNumber, values }) => {
    const issues: PlanIssue[] = [];
    const report = (
      code: ImportIssueCode,
      column: C,
      params: ImportIssueParams,
    ) => {
      issues.push({ code, column, params });
    };
    const { competitor, kind, store: name } = values;
    const chain = competitor === null ? undefined : directory.chain(competitor);
    if (chain?.archived) {
      report(ImportIssueCode.CompetitorArchived, C.Competitor, {
        name: chain.name,
      });
    }
    if (competitor !== null && kind !== null) {
      const key = nameKey(competitor);
      const expected = chain?.kind ?? fileKinds.get(key) ?? kind;
      fileKinds.set(key, expected);
      if (expected !== kind) {
        report(ImportIssueCode.CompetitorKindMismatch, C.Kind, {
          name: competitor,
          expected: KIND_LABEL[expected],
        });
      }
    }
    const city = resolveCity(values.city, directory, report);
    const ourStoreId = resolveOurStore(
      values.our_store_code,
      city,
      directory,
      report,
    );
    if (competitor === null || name === null || city === null) {
      return { action: ImportRowAction.Invalid, issues, store: null };
    }
    const competitorKey = nameKey(competitor);
    const key = storeKey(competitorKey, city.id, name);
    const firstRow = fileStores.get(key);
    if (firstRow === undefined) {
      fileStores.set(key, rowNumber);
    } else {
      report(ImportIssueCode.StoreDuplicateInFile, C.Store, {
        name,
        first_row: firstRow,
      });
    }
    const existing = directory.store(key);
    if (existing?.archived) {
      report(ImportIssueCode.StoreArchived, C.Store, { name });
    }
    if (kind === null || issues.some(isError)) {
      return { action: ImportRowAction.Invalid, issues, store: null };
    }
    if (existing !== undefined) {
      return { action: ImportRowAction.Unchanged, issues, store: null };
    }
    return {
      action: ImportRowAction.Create,
      issues,
      store: {
        competitor,
        competitorKey,
        kind,
        chainId: chain?.id ?? null,
        city,
        name,
        address: values.address,
        ourStoreId,
      },
    };
  });
}

type Report = (
  code: ImportIssueCode,
  column: C,
  params: ImportIssueParams,
) => void;

function resolveCity(
  name: string | null,
  directory: CompetitorDirectory,
  report: Report,
): DirectoryCity | null {
  if (name === null) return null;
  const [city, ...others] = directory.citiesNamed(name);
  if (city === undefined) {
    report(ImportIssueCode.CityNotFound, C.City, { name });
    return null;
  }
  if (others.length > 0) {
    report(ImportIssueCode.CityAmbiguous, C.City, {
      name,
      regions: [city, ...others].map((item) => item.regionName).join(', '),
    });
    return null;
  }
  return city;
}

function resolveOurStore(
  code: string | null,
  city: DirectoryCity | null,
  directory: CompetitorDirectory,
  report: Report,
): string | null {
  if (code === null) return null;
  const store = directory.ourStore(code);
  if (store === undefined) {
    report(ImportIssueCode.OurStoreNotFound, C.OurStore, { code });
    return null;
  }
  if (city !== null && store.regionId !== city.regionId) {
    report(ImportIssueCode.OurStoreOtherRegion, C.OurStore, {
      code,
      region: store.regionName,
    });
    return null;
  }
  return store.id;
}

/** Сводка «что будет создано» по строкам без ошибок. */
export function summarizePlan(
  rows: readonly {
    readonly action: ImportRowAction;
    readonly store: PlannedStore | null;
  }[],
): CompetitorImportPlan {
  const created = rows.flatMap((row) =>
    row.action === ImportRowAction.Create && row.store !== null
      ? [row.store]
      : [],
  );
  const competitors = new Map<string, { name: string; kind: ChainKind }>();
  const cities = new Map<string, { city: DirectoryCity; stores: number }>();
  for (const store of created) {
    if (store.chainId === null && !competitors.has(store.competitorKey)) {
      competitors.set(store.competitorKey, {
        name: store.competitor,
        kind: store.kind,
      });
    }
    const entry = cities.get(store.city.id) ?? { city: store.city, stores: 0 };
    cities.set(store.city.id, { ...entry, stores: entry.stores + 1 });
  }
  return {
    new_competitors: [...competitors.values()],
    new_stores: created.length,
    new_stores_by_city: [...cities.values()].map(({ city, stores }) => ({
      city_id: city.id,
      city_name_ru: city.nameRu,
      city_name_uz: city.nameUz ?? city.nameRu,
      city_name_en: city.nameEn ?? city.nameRu,
      stores,
    })),
    unchanged_stores: rows.filter(
      (row) => row.action === ImportRowAction.Unchanged,
    ).length,
  };
}
