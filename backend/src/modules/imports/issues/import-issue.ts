import { isCommercialField } from '../../../common/security/commercial-fields';
import {
  type ImportIssueCode,
  type ImportIssueSeverity,
  severityOf,
} from './import-issue-code.enum';

export type ImportIssueParamValue = string | number | null;
export type ImportIssueParams = Readonly<Record<string, ImportIssueParamValue>>;

/** Замечание по строке (или файлу): код, колонка, ячейка и параметры для текста. */
export interface ImportIssue {
  readonly severity: ImportIssueSeverity;
  readonly code: ImportIssueCode;
  /** Ключ колонки шаблона (`our_price`); null — замечание ко всей строке или файлу. */
  readonly column: string | null;
  /** Заголовок колонки, как он записан в файле. */
  readonly header: string | null;
  /** Адрес ячейки Excel (`J15`). */
  readonly cell: string | null;
  readonly params: ImportIssueParams;
}

/** Где замечание: колонка и ячейка. */
export interface IssueLocation {
  readonly column: string | null;
  readonly header?: string | null;
  readonly cell?: string | null;
}

/** Параметр `value` с исходным значением ячейки не пишем для коммерческих колонок (закуп, объём). */
const RAW_VALUE_PARAM = 'value';

export function importIssue(
  code: ImportIssueCode,
  location: IssueLocation,
  params: ImportIssueParams = {},
): ImportIssue {
  const safeParams =
    location.column !== null && isCommercialField(location.column)
      ? Object.fromEntries(
          Object.entries(params).filter(([key]) => key !== RAW_VALUE_PARAM),
        )
      : params;
  return {
    severity: severityOf(code),
    code,
    column: location.column,
    header: location.header ?? null,
    cell: location.cell ?? null,
    params: safeParams,
  };
}
