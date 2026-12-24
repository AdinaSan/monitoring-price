import type { z } from 'zod';
import {
  ChainKind,
  ImportKind,
  ImportRowAction,
  ImportStatus,
} from '../../../common/enums';
import {
  importRowsExample,
  importSessionExample,
} from '../../imports/dto/import-session.examples';
import {
  importRowSchema,
  importSessionSchema,
} from '../../imports/dto/import-session.schemas';
import {
  ImportIssueCode,
  ImportIssueSeverity,
} from '../../imports/issues/import-issue-code.enum';
import {
  CompetitorImportPlanSchema,
  CompetitorImportResultSchema,
  CompetitorImportValuesSchema,
} from '../competitors-import.kind';

export const CompetitorImportRowSchema = importRowSchema(
  CompetitorImportValuesSchema,
  'CompetitorImportRow',
);

export const CompetitorImportSessionSchema = importSessionSchema(
  CompetitorImportRowSchema,
  {
    plan: CompetitorImportPlanSchema,
    result: CompetitorImportResultSchema.nullable().meta({
      description: 'Итог применения; `null` — ещё не применена.',
    }),
  },
  'CompetitorImportSession',
  'Загрузка конкурентов и маркетов: сводка проверки, что будет создано, и отчёт по строкам.',
);
export type CompetitorImportSession = z.infer<
  typeof CompetitorImportSessionSchema
>;

const CITY_ISSUE = {
  severity: ImportIssueSeverity.Error,
  code: ImportIssueCode.CityNotFound,
  column: 'city',
  header: 'Город*',
  cell: 'C4',
  params: { name: 'Ташкентт' },
};

export const COMPETITOR_IMPORT_SESSION_EXAMPLE = {
  ...importSessionExample(ImportKind.Competitors, [
    { key: 'competitor', letter: 'A', header: 'Конкурент*' },
    { key: 'kind', letter: 'B', header: 'Вид*' },
    { key: 'city', letter: 'C', header: 'Город*' },
    { key: 'store', letter: 'D', header: 'Маркет*' },
  ]),
  status: ImportStatus.Draft,
  file_name: 'konkurenty.xlsx',
  plan: {
    new_competitors: [{ name: 'Makro', kind: ChainKind.Chain }],
    new_stores: 2,
    new_stores_by_city: [
      {
        city_id: '0194a1b2-0000-7000-8000-0000000000c1',
        city_name_ru: 'Ташкент',
        city_name_uz: 'Toşkent',
        city_name_en: 'Tashkent',
        stores: 2,
      },
    ],
    unchanged_stores: 4,
  },
  result: null,
  rows: {
    ...importRowsExample({
      competitor: 'Makro',
      kind: ChainKind.Chain,
      city: 'Ташкентт',
      store: 'Чиланзар',
      address: null,
      our_store_code: null,
    }),
    items: [
      {
        row_number: 4,
        key: 'Чиланзар',
        action: ImportRowAction.Invalid,
        status: 'error',
        issues: [CITY_ISSUE],
        values: {
          competitor: 'Makro',
          kind: ChainKind.Chain,
          city: 'Ташкентт',
          store: 'Чиланзар',
          address: null,
          our_store_code: null,
        },
      },
    ],
  },
};
