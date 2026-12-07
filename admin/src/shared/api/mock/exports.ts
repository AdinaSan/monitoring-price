import type { AdminApi } from "../admin-api";
import type { ExportJob } from "../types-exports";
import type { BasketsState } from "./baskets-state";
import { MOCK_NOW_ISO } from "./common";
import { requireUser, type MockContext } from "./context";
import { forbiddenError, HTTP, mockError, notFoundError } from "./errors";
import { permissionsOf } from "./permissions";

type ExportHandlers = Pick<
  AdminApi,
  "createExport" | "listExports" | "downloadExport" | "retryExport" | "revokeExportLinks"
>;

/** Сколько «собирается» выгрузка в моке, мс. */
const MOCK_BUILD_MS = 2_000;
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CONFLICT = {
  ru: "Действие недоступно.",
  uz: "Amal mavjud emas.",
  en: "The action is not available.",
};

interface MockExport {
  job: ExportJob;
  readyAt: number;
  fails: boolean;
}

/** Выгрузки в памяти: «собираются» `MOCK_BUILD_MS`, в истории есть готовая и упавшая. */
export function createExportHandlers(ctx: MockContext, baskets: BasketsState): ExportHandlers {
  const records: MockExport[] = [];
  const firstWave = () => baskets.baskets.flatMap((basket) => basket.waves)[0];
  const user = () => {
    const record = requireUser(ctx);
    if (!permissionsOf(record.user.role).includes("export.create"))
      throw forbiddenError(["export.create"]);
    return record.user;
  };
  const refresh = (record: MockExport): ExportJob => {
    if (record.job.status === "queued" && ctx.now() >= record.readyAt) {
      const wave = baskets.baskets.flatMap((b) => b.waves).find((w) => w.id === record.job.wave_id);
      const name = `${wave?.basket.code ?? "KVI"}_${String(wave?.iso_year ?? 2026)}-W${String(wave?.number ?? 0)}`;
      record.job = record.fails
        ? {
            ...record.job,
            status: "failed",
            error_message: "Нет утверждённых маркетов в волне",
            finished_at: new Date(ctx.now()).toISOString(),
          }
        : {
            ...record.job,
            status: "completed",
            file_name: `${name}${record.job.is_draft ? "_draft" : ""}.xlsx`,
            finished_at: new Date(ctx.now()).toISOString(),
          };
    }
    return record.job;
  };
  const find = (id: string) => {
    const record = records.find((item) => item.job.id === id);
    if (!record) throw notFoundError();
    return record;
  };
  const seed = (status: "completed" | "failed", offset: number): void => {
    const wave = firstWave();
    if (!wave) return;
    records.push({
      readyAt: 0,
      fails: status === "failed",
      job: {
        id: ctx.nextId(),
        status,
        wave_id: wave.id,
        region_ids: null,
        is_draft: status === "failed",
        include_details: true,
        include_summary: true,
        photo_link_mode: status === "completed" ? "temporary" : "admin_only",
        file_name:
          status === "completed" ? `${wave.basket.code}_2026-W${String(wave.number)}.xlsx` : null,
        error_message: status === "failed" ? "Нет утверждённых маркетов в волне" : null,
        attempts: 1,
        created_at: new Date(Date.parse(MOCK_NOW_ISO) - offset).toISOString(),
        started_at: MOCK_NOW_ISO,
        finished_at: MOCK_NOW_ISO,
        created_by: { id: "0194a1b2-7c3d-7e8f-9a0b-000000000004", full_name: "Малика Турсунова" },
        links_revoked_at: null,
      },
    });
  };
  seed("completed", 3_600_000);
  seed("failed", 7_200_000);

  return {
    createExport: async (body) => {
      await ctx.pause();
      const me = user();
      if (
        !baskets.baskets.some((basket) => basket.waves.some((wave) => wave.id === body.wave_id))
      ) {
        throw notFoundError();
      }
      const allowed = new Set(me.regions.map((region) => region.id));
      if (!me.all_regions && (body.region_ids ?? []).some((id) => !allowed.has(id)))
        throw forbiddenError();
      const record: MockExport = {
        readyAt: ctx.now() + MOCK_BUILD_MS,
        fails: false,
        job: {
          id: ctx.nextId(),
          status: "queued",
          wave_id: body.wave_id,
          region_ids: body.region_ids ?? (me.all_regions ? null : [...allowed]),
          is_draft: body.draft,
          include_details: body.include_details,
          include_summary: body.include_summary,
          photo_link_mode: body.photo_link_mode,
          file_name: null,
          error_message: null,
          attempts: 1,
          created_at: new Date(ctx.now()).toISOString(),
          started_at: null,
          finished_at: null,
          created_by: { id: me.id, full_name: me.full_name },
          links_revoked_at: null,
        },
      };
      records.unshift(record);
      return record.job;
    },
    listExports: async () => {
      await ctx.pause();
      user();
      return records.map(refresh);
    },
    downloadExport: async (id) => {
      await ctx.pause();
      user();
      const job = refresh(find(id));
      if (job.status !== "completed" || job.file_name === null) {
        throw mockError(HTTP.conflict, "CONFLICT", CONFLICT, { reason: "not_ready" });
      }
      return { blob: new Blob(["mock xlsx"], { type: XLSX_TYPE }), fileName: job.file_name };
    },
    retryExport: async (id) => {
      await ctx.pause();
      user();
      const record = find(id);
      if (refresh(record).status !== "failed") {
        throw mockError(HTTP.conflict, "CONFLICT", CONFLICT, { reason: "not_failed" });
      }
      record.fails = false;
      record.readyAt = ctx.now() + MOCK_BUILD_MS;
      record.job = {
        ...record.job,
        status: "queued",
        error_message: null,
        attempts: record.job.attempts + 1,
      };
      return record.job;
    },
    revokeExportLinks: async (id) => {
      await ctx.pause();
      user();
      const record = find(id);
      record.job = { ...record.job, links_revoked_at: new Date(ctx.now()).toISOString() };
      return record.job;
    },
  };
}
