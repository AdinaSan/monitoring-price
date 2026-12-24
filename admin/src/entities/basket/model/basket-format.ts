import type { VersionStatus } from "@/shared/api";

/** Статус версии → вариант тега кита. */
export const VERSION_TAG: Record<VersionStatus, "checked" | "unchecked" | "warning"> = {
  active: "checked",
  superseded: "unchecked",
  draft: "warning",
};
