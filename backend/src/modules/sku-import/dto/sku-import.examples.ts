import { ImportKind, PackUnit, SkuSet } from '../../../common/enums';
import {
  importRowsExample,
  importSessionExample,
} from '../../imports/dto/import-session.examples';
import {
  ImportIssueCode,
  ImportIssueSeverity,
} from '../../imports/issues/import-issue-code.enum';

export const SKU_IMPORT_SESSION_EXAMPLE = {
  ...importSessionExample(ImportKind.SkuCatalog, [
    { key: 'code', letter: 'A', header: 'Код SAP' },
    { key: 'name', letter: 'B', header: 'Наименование' },
    { key: 'category_sap_code', letter: 'C', header: 'Код категории SAP' },
  ]),
  set_changes: [
    { set: SkuSet.Kvi, added: 12, removed: 3, kept: 85 },
    { set: SkuSet.Skvi, added: 0, removed: 0, kept: 40 },
    { set: SkuSet.Top, added: 5, removed: 0, kept: 95 },
    { set: SkuSet.FirstPrice, added: 0, removed: 1, kept: 59 },
  ],
  result: null,
  rows: importRowsExample(
    {
      code: '101099999-00001',
      name: 'Кефир 2,5% 0,9 л',
      category_sap_code: '999999999',
      brand: null,
      pack_qty: 0.9,
      pack_unit: PackUnit.Liter,
      spec: null,
      ean: null,
      km_number: 2,
      sets: [SkuSet.Kvi],
    },
    [
      {
        severity: ImportIssueSeverity.Error,
        code: ImportIssueCode.CategoryNotFound,
        column: 'category_sap_code',
        header: 'Код категории SAP',
        cell: 'C88',
        params: { code: '999999999' },
      },
    ],
  ),
};
