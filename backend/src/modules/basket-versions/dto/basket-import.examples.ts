import { BasketVersionStatus, ImportKind } from '../../../common/enums';
import {
  importRowsExample,
  importSessionExample,
} from '../../imports/dto/import-session.examples';
import { SalesPeriodSource } from '../import/basket-import.kind';
import { VERSION_EXAMPLE } from './basket-versions.examples';

const VOLUME_SUMMARY = {
  items_before: 99,
  items_after: 98,
  added: 0,
  removed: 1,
  changed: 7,
  unchanged: 91,
  sales_volume_before: 4_412_000.5,
  sales_volume_after: 4_390_100,
  sales_volume_delta: -21_900.5,
  sales_volume_delta_percent: -0.5,
};

export const BASKET_IMPORT_SESSION_EXAMPLE = {
  ...importSessionExample(ImportKind.BasketVersion, [
    { key: 'sap_code', letter: 'B', header: 'Сап код' },
    { key: 'our_price', letter: 'G', header: 'Розн цена Korzinka' },
    { key: 'sales_volume', letter: 'J', header: 'Объём продаж 12.09 - 22.09' },
  ]),
  basket_id: VERSION_EXAMPLE.basketId,
  valid_from: '2026-12-07',
  sales_period: {
    from: '2026-09-12',
    to: '2026-09-22',
    source: SalesPeriodSource.FileHeader,
    header: 'Объём продаж 12.09 - 22.09',
  },
  base_version: {
    id: VERSION_EXAMPLE.id,
    version: 2,
    status: BasketVersionStatus.Active,
  },
  comparison: { summary: VOLUME_SUMMARY, added: [], removed: [], changed: [] },
  result: null,
  rows: importRowsExample({
    sku_id: null,
    sku_code: '101099999-00001',
    name: 'Кефир 2,5% 0,9 л',
    catalog_name: null,
    our_price: 11_990,
    our_regular_price: null,
    our_promo_until: null,
    sales_volume: 1_250,
    purchase_price: 9_870.5,
    previous: null,
  }),
};
