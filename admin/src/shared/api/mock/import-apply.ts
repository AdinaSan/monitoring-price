import { basketArchivedError } from "./basket-errors";
import type { MockBasket, MockImport, MockVersion } from "./baskets-state";
import { activeVersion } from "./baskets-views";
import { MOCK_NOW_ISO, seedId } from "./common";

/** Применение загрузки в моке: новая версия становится активной, прежняя — `superseded`. */
export function applyImportedVersion(record: MockImport, basket: MockBasket): void {
  if (basket.archivedAt !== null) throw basketArchivedError();
  const previous = activeVersion(basket);
  const items = record.rows.flatMap((row) => (row.item ? [row.item] : []));
  const number = Math.max(0, ...basket.versions.map((item) => item.version.version)) + 1;
  const created: MockVersion = {
    items,
    version: {
      id: seedId(32, basket.versions.length * 7 + 900 + number),
      basket_id: basket.id,
      version: number,
      status: "active",
      valid_from: record.validFrom,
      sales_period_from: record.salesPeriod.from,
      sales_period_to: record.salesPeriod.to,
      items_count: items.length,
      sales_volume_total: items.reduce((total, item) => total + item.salesVolume, 0),
      source_file_name: record.fileName,
      import_id: record.id,
      created_at: MOCK_NOW_ISO,
      created_by: basket.owner,
      activated_at: MOCK_NOW_ISO,
      activated_by: basket.owner,
    },
  };
  if (previous) previous.version.status = "superseded";
  basket.versions.push(created);
  record.resultVersionId = created.version.id;
  record.supersededVersionId = previous?.version.id ?? null;
}
