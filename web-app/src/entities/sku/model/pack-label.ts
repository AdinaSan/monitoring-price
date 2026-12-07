import type { AppRow } from "@/shared/api/contracts/collection";

type Pack = NonNullable<AppRow["sku"]["pack"]>;
export type PackUnit = Pack["unit"];

/** Фасовка для подписи: «1 кг», «900 мл»; `unitLabel` — единица на языке интерфейса. */
export function packLabel(pack: Pack, unitLabel: (unit: PackUnit) => string): string {
  return `${String(pack.qty)} ${unitLabel(pack.unit)}`;
}
