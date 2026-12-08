import type { CreateOfficeUserRequest } from "../types";
import {
  FULL_NAME_MAX_LENGTH,
  LOGIN_MAX_LENGTH,
  LOGIN_MIN_LENGTH,
  LOGIN_PATTERN,
  PASSWORD_MAX_LENGTH,
} from "../limits";
import { PASSWORD_VIOLATIONS, type PasswordViolation } from "../error-details";
import { HTTP, mockError } from "./errors";
import { MOCK_REGIONS } from "./seed";

/** Минимальная длина пароля — параметр системы `password_min_length` на бэкенде. */
export const MOCK_PASSWORD_MIN_LENGTH = 12;

interface FieldIssue {
  path: string;
  code: string;
  message: string;
}

export function validationError(fields: FieldIssue[]) {
  return mockError(
    HTTP.unprocessable,
    "VALIDATION_FAILED",
    {
      ru: "Данные не прошли проверку.",
      uz: "Maʼlumotlar tekşiruvdan ötmadi.",
      en: "The data failed validation.",
    },
    { fields },
  );
}

export function userExistsError(field: "login" | "email") {
  return mockError(
    HTTP.conflict,
    "USER_ALREADY_EXISTS",
    {
      ru: "Сотрудник с таким логином или почтой уже есть.",
      uz: "Bunday login yoki poçtali xodim allaqaçon mavjud.",
      en: "A team member with this login or email already exists.",
    },
    { field },
  );
}

export function lastSuperadminError() {
  return mockError(HTTP.conflict, "LAST_SUPERADMIN", {
    ru: "Нельзя отключить или понизить последнего суперадмина. Сначала назначьте другого.",
    uz: "Oxirgi superadminni öçirib yoki rolini pasaytirib bölmaydi. Avval boşqasini tayinlang.",
    en: "The last super admin cannot be disabled or demoted. Assign another super admin first.",
  });
}

/** Нарушения политики пароля; пусто — пароль подходит. */
function passwordViolations(password: string, login: string): PasswordViolation[] {
  const found: PasswordViolation[] = [];
  if (password.length < MOCK_PASSWORD_MIN_LENGTH) found.push("too_short");
  if (password.length > PASSWORD_MAX_LENGTH) found.push("too_long");
  if (password.toLowerCase() === login.toLowerCase()) found.push("same_as_login");
  return PASSWORD_VIOLATIONS.filter((violation) => found.includes(violation));
}

export function assertPasswordPolicy(password: string, login: string): void {
  const violations = passwordViolations(password, login);
  if (violations.length === 0) return;
  throw mockError(
    HTTP.unprocessable,
    "PASSWORD_POLICY_VIOLATION",
    {
      ru: "Пароль не соответствует требованиям.",
      uz: "Parol talablarga javob bermaydi.",
      en: "The password does not meet the requirements.",
    },
    { violations, min_length: MOCK_PASSWORD_MIN_LENGTH, max_length: PASSWORD_MAX_LENGTH },
  );
}

export function knownRegionIds(ids: readonly string[]): boolean {
  return ids.every((id) => MOCK_REGIONS.some((region) => region.id === id));
}

/** Проверка тела создания: формат полей и обязательные регионы для не-суперадмина. */
export function assertCreateBody(body: CreateOfficeUserRequest): void {
  const issues: FieldIssue[] = [];
  const bad = (path: string, code: string) => issues.push({ path, code, message: code });
  if (
    body.login.length < LOGIN_MIN_LENGTH ||
    body.login.length > LOGIN_MAX_LENGTH ||
    !LOGIN_PATTERN.test(body.login)
  ) {
    bad("login", "invalid_format");
  }
  if (body.full_name.trim() === "" || body.full_name.length > FULL_NAME_MAX_LENGTH) {
    bad("full_name", "too_small");
  }
  if (!body.email.includes("@")) bad("email", "invalid_format");
  const regionIds = body.region_ids ?? [];
  if (body.role !== "super" && !body.all_regions && regionIds.length === 0) {
    bad("region_ids", "too_small");
  }
  if (!knownRegionIds(regionIds)) bad("region_ids", "invalid_value");
  if (issues.length > 0) throw validationError(issues);
}
