import type { AdminApi } from "../admin-api";
import {
  METRIC_CODE_PATTERN,
  METRIC_DECIMALS_MAX,
  METRIC_NAME_MAX_LENGTH,
  type Metric,
  type MetricName,
} from "../types";
import type { BasketsState } from "./baskets-state";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import type { LocationState } from "./locations-state";
import { checkFormulaResponse, checkFormulaText } from "./metrics-check";
import { FORMULA_CATALOG } from "./metrics-catalog";
import {
  metricCodeTakenError,
  metricConflictError,
  metricFormulaInvalidError,
} from "./metrics-errors";
import { buildMockPreview } from "./metrics-preview";
import { seedMetrics, STANDARD_DEFAULTS, toMetric, type MockMetric } from "./metrics-seed";
import { validationError } from "./staff-validation";

type MetricHandlers = Pick<
  AdminApi,
  | "listMetrics"
  | "getFormulaCatalog"
  | "checkFormula"
  | "createMetric"
  | "updateMetric"
  | "resetMetric"
  | "deleteMetric"
  | "previewMetric"
>;

interface FieldIssue {
  path: string;
  code: string;
  message: string;
}

function nameIssues(name: MetricName | undefined): FieldIssue[] {
  if (name === undefined) return [];
  return (["ru", "uz", "en"] as const).flatMap((lang) => {
    const value = name[lang].trim();
    return value === "" || value.length > METRIC_NAME_MAX_LENGTH
      ? [{ path: `name.${lang}`, code: "invalid", message: "Expected 1 to 100 characters" }]
      : [];
  });
}

function decimalsIssues(decimals: number | undefined): FieldIssue[] {
  return decimals === undefined ||
    (Number.isInteger(decimals) && decimals >= 0 && decimals <= METRIC_DECIMALS_MAX)
    ? []
    : [{ path: "decimals", code: "invalid", message: "Expected an integer from 0 to 6" }];
}

/** Метрики и формулы (`/admin/metrics`): коды уникальны навсегда (и удалённые), смена формулы повышает версию. */
export function createMetricHandlers(
  ctx: MockContext,
  baskets: BasketsState,
  locations: LocationState,
): MetricHandlers {
  const rows = seedMetrics();
  const takenCodes = new Set(rows.map((row) => row.code));
  const find = (code: string): MockMetric => {
    const found = rows.find((row) => row.code === code);
    if (!found) throw notFoundError();
    return found;
  };
  const view = (row: MockMetric): Metric => toMetric(row, checkFormulaText(row.formula).fields);
  const assertFormula = (formula: string): void => {
    const { issue } = checkFormulaText(formula);
    if (issue) throw metricFormulaInvalidError(issue);
  };

  return {
    listMetrics: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return rows.map(view);
    },
    getFormulaCatalog: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return FORMULA_CATALOG;
    },
    checkFormula: async (formula) => {
      await ctx.pause();
      requireSuper(ctx);
      return checkFormulaResponse(formula);
    },
    createMetric: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      const issues = [...nameIssues(body.name), ...decimalsIssues(body.decimals)];
      if (!METRIC_CODE_PATTERN.test(body.code)) {
        issues.push({ path: "code", code: "invalid", message: "Invalid code" });
      }
      if (issues.length > 0) throw validationError(issues);
      if (takenCodes.has(body.code)) throw metricCodeTakenError();
      assertFormula(body.formula);
      const created: MockMetric = {
        code: body.code,
        name: { ...body.name },
        formula: body.formula,
        format: body.format,
        decimals: body.decimals,
        level: body.level,
        isStandard: false,
        version: 1,
        updatedAt: null,
      };
      takenCodes.add(created.code);
      rows.push(created);
      return view(created);
    },
    updateMetric: async (code, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(code);
      const issues = [...nameIssues(body.name), ...decimalsIssues(body.decimals)];
      if (row.isStandard && body.level !== undefined && body.level !== row.level) {
        issues.push({
          path: "level",
          code: "standard_level_fixed",
          message: "The level of a standard metric cannot be changed",
        });
      }
      if (issues.length > 0) throw validationError(issues);
      if (body.formula !== undefined && body.formula !== row.formula) {
        assertFormula(body.formula);
        row.formula = body.formula;
        row.version += 1;
      }
      if (body.name !== undefined) row.name = { ...body.name };
      if (body.format !== undefined) row.format = body.format;
      if (body.decimals !== undefined) row.decimals = body.decimals;
      if (body.level !== undefined) row.level = body.level;
      row.updatedAt = new Date(ctx.now()).toISOString();
      return view(row);
    },
    resetMetric: async (code) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(code);
      const base = STANDARD_DEFAULTS.find((item) => item.code === code);
      if (!row.isStandard || !base) throw metricConflictError("not_standard");
      if (row.formula !== base.formula) row.version += 1;
      Object.assign(row, {
        name: { ...base.name },
        formula: base.formula,
        format: base.format,
        decimals: base.decimals,
        level: base.level,
        updatedAt: null,
      });
      return view(row);
    },
    deleteMetric: async (code) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(code);
      if (row.isStandard) throw metricConflictError("standard_metric");
      rows.splice(rows.indexOf(row), 1);
    },
    previewMetric: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      const known = baskets.baskets.some((basket) =>
        basket.waves.some((wave) => wave.id === body.wave_id),
      );
      if (!known) throw notFoundError();
      assertFormula(body.formula);
      return { items: buildMockPreview(body.level, body.formula, locations) };
    },
  };
}
