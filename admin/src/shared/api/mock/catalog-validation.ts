import type { CreateSkuRequest, UpdateSkuRequest } from "../types";
import { validationError } from "./staff-validation";

const EAN8_LENGTH = 8;
const EAN13_LENGTH = 13;
const NAME_MAX = 200;
const BRAND_MAX = 100;
const SPEC_MAX = 500;
const WEIGHT_ODD = 3;
const DECIMAL = 10;

function checkDigit(body: string): number {
  const sum = Array.from(body)
    .reverse()
    .reduce((acc, char, index) => acc + Number(char) * (index % 2 === 0 ? WEIGHT_ODD : 1), 0);
  return (DECIMAL - (sum % DECIMAL)) % DECIMAL;
}

/** Достраивает EAN контрольной цифрой (для сидов мока). */
export function withCheckDigit(body: string): string {
  return `${body}${checkDigit(body)}`;
}

/** EAN-8 или EAN-13 с верной контрольной цифрой, как проверяет сервер. */
export function isValidEan(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  if (value.length !== EAN8_LENGTH && value.length !== EAN13_LENGTH) return false;
  return checkDigit(value.slice(0, -1)) === Number(value.slice(-1));
}

type SkuFields = Partial<CreateSkuRequest> & Partial<UpdateSkuRequest>;

/** Проверка тела SKU: те же правила и поля ошибок, что на бэкенде (422 `VALIDATION_FAILED`). */
export function assertValidSku(body: SkuFields): void {
  const issues: { path: string; code: string; message: string }[] = [];
  const bad = (path: string, message: string) => issues.push({ path, code: "invalid", message });
  if (body.name !== undefined && (body.name.trim() === "" || body.name.length > NAME_MAX)) {
    bad("name", "Expected 1–200 characters");
  }
  if (body.brand && body.brand.length > BRAND_MAX) bad("brand", "Too long");
  if (body.spec && body.spec.length > SPEC_MAX) bad("spec", "Too long");
  if (body.ean && !isValidEan(body.ean)) bad("ean", "Invalid EAN checksum");
  const hasQty = body.pack_qty !== undefined && body.pack_qty !== null;
  const hasUnit = body.pack_unit !== undefined && body.pack_unit !== null;
  if (hasQty !== hasUnit)
    bad(hasQty ? "pack_unit" : "pack_qty", "Pack quantity and unit go together");
  if (hasQty && (body.pack_qty ?? 0) <= 0) bad("pack_qty", "Must be positive");
  if (issues.length > 0) throw validationError(issues);
}
