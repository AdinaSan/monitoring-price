import { matchesQuery, packLabel } from "@/entities/sku";
import type { AppRow, PackUnit } from "@/shared/api/contracts/collection";
import type { ScanAnalog } from "@/shared/api/contracts/scan";

/** Сколько SKU показать в выборе «привязать как аналог»: остальное — через поиск. */
export const PICK_LIMIT = 20;

/** Заголовок аналога (макет ScanAnalog: «Devzira Gold 900 г»); `null`, если сервер о нём ничего не знает. */
export function analogTitle(
  analog: ScanAnalog | null,
  unitLabel: (unit: PackUnit) => string,
): string | null {
  if (!analog) return null;
  const pack =
    analog.pack_qty !== null && analog.pack_unit !== null
      ? packLabel({ qty: analog.pack_qty, unit: analog.pack_unit }, unitLabel)
      : null;
  const parts = [analog.brand, analog.description, pack].filter(
    (part): part is string => part !== null && part.trim() !== "",
  );
  return parts.length > 0 ? parts.join(" ") : null;
}

/**
 * SKU задания, к которым можно привязать аналог: только редактируемые строки, по поиску;
 * сначала неотмеченные (аналог обычно ставят вместо товара, которого нет на полке).
 */
export function analogCandidates(rows: readonly AppRow[], query: string) {
  const matched = rows.filter((row) => row.editable && matchesQuery(row, query));
  const ordered = [
    ...matched.filter((row) => row.status === "not_marked"),
    ...matched.filter((row) => row.status !== "not_marked"),
  ];
  return { rows: ordered.slice(0, PICK_LIMIT), truncated: ordered.length > PICK_LIMIT };
}
