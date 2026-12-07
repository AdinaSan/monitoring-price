import type { AdminApi } from "../admin-api";
import type { ParameterValue, SystemParameter } from "../types";
import { MOCK_NOW_ISO } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { seedParameters } from "./parameters-seed";
import { parameterInvalidError } from "./settings-errors";

type ParameterHandlers = Pick<AdminApi, "listParameters" | "updateParameter">;

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const E164_PHONE = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRING_MAX_LENGTH = 200;

type Reason =
  "type_mismatch" | "below_min" | "above_max" | "invalid_format" | "too_long" | "relation";

function checkRange(value: number, parameter: SystemParameter): Reason | null {
  if (parameter.min !== null && value < parameter.min) return "below_min";
  if (parameter.max !== null && value > parameter.max) return "above_max";
  return null;
}

function checkString(value: string, parameter: SystemParameter): Reason | null {
  if (value.length > STRING_MAX_LENGTH) return "too_long";
  if (value === "" || parameter.format === null) return null;
  const valid = parameter.format === "email" ? EMAIL.test(value) : E164_PHONE.test(value);
  return valid ? null : "invalid_format";
}

/** Проверка значения по типу, границам и формату — как `findParameterViolation` на бэкенде. */
function findViolation(parameter: SystemParameter, value: ParameterValue): Reason | null {
  switch (parameter.value_type) {
    case "boolean":
      return typeof value === "boolean" ? null : "type_mismatch";
    case "integer":
      return typeof value === "number" && Number.isInteger(value)
        ? checkRange(value, parameter)
        : "type_mismatch";
    case "decimal":
      return typeof value === "number" ? checkRange(value, parameter) : "type_mismatch";
    case "time_of_day":
      return typeof value === "string" && TIME_OF_DAY.test(value) ? null : "type_mismatch";
    case "string":
      return typeof value === "string" ? checkString(value, parameter) : "type_mismatch";
  }
}

/** Параметры системы (`/admin/params`): типизированная проверка и связь «напоминание < таймаута блокировки». */
export function createParameterHandlers(ctx: MockContext): ParameterHandlers {
  const parameters = seedParameters();
  const numberOf = (key: SystemParameter["key"]): number => {
    const value = parameters.find((item) => item.key === key)?.value;
    return typeof value === "number" ? value : 0;
  };

  return {
    listParameters: async () => {
      await ctx.pause();
      requireUser(ctx);
      return parameters.map((item) => ({ ...item }));
    },
    updateParameter: async (key, value) => {
      await ctx.pause();
      const actor = requireSuper(ctx).user;
      const parameter = parameters.find((item) => item.key === key);
      if (!parameter) throw notFoundError();
      const reason = findViolation(parameter, value);
      if (reason) throw parameterInvalidError(key, reason);
      if (typeof value === "number") {
        const timeout = key === "lock_timeout_minutes" ? value : numberOf("lock_timeout_minutes");
        const reminder =
          key === "lock_reminder_minutes" ? value : numberOf("lock_reminder_minutes");
        const related = key === "lock_timeout_minutes" || key === "lock_reminder_minutes";
        if (related && reminder >= timeout) throw parameterInvalidError(key, "relation");
      }
      Object.assign(parameter, {
        value,
        is_default: value === parameter.default_value,
        updated_at: MOCK_NOW_ISO,
        updated_by: { id: actor.id, full_name: actor.full_name },
      });
      return { ...parameter };
    },
  };
}
