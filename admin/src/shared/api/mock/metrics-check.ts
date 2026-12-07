import type { FormulaCheck, FormulaFieldName, FormulaIssue } from "../types";
import { FORMULA_CATALOG } from "./metrics-catalog";

const MAX_LENGTH = 2000;
const MAX_DEPTH = 12;
const FIELDS: readonly string[] = FORMULA_CATALOG.fields.map((item) => item.name);
const ALLOWED_CHAR = /[A-Za-z0-9_\s.,;()+\-*/=<>]/;
const NAME_START = /[A-Za-z_]/;
const NAME_PART = /[A-Za-z0-9_]/;

interface Frame {
  position: number;
  name: string;
  aggregate: boolean;
  args: number;
  hasContent: boolean;
}

function isField(name: string): name is FormulaFieldName {
  return FIELDS.includes(name);
}

function issue(code: FormulaIssue["issue"], position: number, token: string | null): FormulaIssue {
  return { issue: code, position, token };
}

/** Простая проверка для мока: имена, функции, скобки, число аргументов, поля вне агрегата, вложенные агрегаты. */
export function checkFormulaText(formula: string): {
  issue: FormulaIssue | null;
  fields: FormulaFieldName[];
} {
  const fail = (found: FormulaIssue) => ({ issue: found, fields: [] });
  if (formula.trim() === "") return fail(issue("empty", 0, null));
  if (formula.length > MAX_LENGTH) return fail(issue("too_long", MAX_LENGTH, null));

  const stack: Frame[] = [];
  const used = new Set<FormulaFieldName>();
  let hasAggregate = false;
  let index = 0;
  while (index < formula.length) {
    const char = formula.charAt(index);
    if (!ALLOWED_CHAR.test(char)) return fail(issue("unexpected_character", index, char));
    const top = stack.at(-1);
    if (NAME_START.test(char)) {
      let end = index + 1;
      while (end < formula.length && NAME_PART.test(formula.charAt(end))) end += 1;
      const name = formula.slice(index, end);
      let next = end;
      while (formula.charAt(next) === " ") next += 1;
      if (top) top.hasContent = true;
      if (formula.charAt(next) === "(") {
        const spec = FORMULA_CATALOG.functions.find((item) => item.name === name.toUpperCase());
        if (!spec) return fail(issue("unknown_function", index, name));
        const aggregate = spec.kind === "aggregate";
        if (aggregate && stack.some((frame) => frame.aggregate)) {
          return fail(issue("nested_aggregate", index, spec.name));
        }
        if (stack.length >= MAX_DEPTH) return fail(issue("too_deep", index, null));
        hasAggregate = hasAggregate || aggregate;
        stack.push({ position: index, name: spec.name, aggregate, args: 0, hasContent: false });
        index = next + 1;
        continue;
      }
      if (!isField(name)) return fail(issue("unknown_name", index, name));
      if (!stack.some((frame) => frame.aggregate)) {
        return fail(issue("field_outside_aggregate", index, name));
      }
      used.add(name);
      index = end;
      continue;
    }
    if (char === ")") {
      const frame = stack.pop();
      if (!frame) return fail(issue("unexpected_token", index, char));
      const spec = FORMULA_CATALOG.functions.find((item) => item.name === frame.name);
      const count = frame.hasContent ? frame.args + 1 : 0;
      if (spec && (count < spec.min_args || (spec.max_args !== null && count > spec.max_args))) {
        return fail(issue("argument_count", frame.position, frame.name));
      }
      const parent = stack.at(-1);
      if (parent) parent.hasContent = true;
    } else if (char === "," || char === ";") {
      if (!top) return fail(issue("unexpected_token", index, char));
      top.args += 1;
    } else if (char.trim() !== "" && top) {
      top.hasContent = true;
    }
    index += 1;
  }
  if (stack.length > 0) return fail(issue("unexpected_end", formula.length, null));
  if (!hasAggregate) return fail(issue("no_aggregate", 0, null));
  return { issue: null, fields: [...used] };
}

/** Ответ `POST /admin/metrics/check`: Excel-подсказка в моке — та же формула в `IFERROR`. */
export function checkFormulaResponse(formula: string): FormulaCheck {
  const { issue: found, fields } = checkFormulaText(formula);
  return {
    valid: found === null,
    issue: found,
    fields,
    excel: found === null ? `IFERROR(${formula.trim().replaceAll(",", ";")};"")` : null,
  };
}
