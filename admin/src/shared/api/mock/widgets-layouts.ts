import { z } from "zod";
import type { LayoutWidget } from "../types";
import type { MockStorage } from "./context";

/** Свои раскладки сотрудников: переживают перезагрузку страницы, как у настоящего бэкенда. */
export const LAYOUTS_STORAGE_KEY = "pm-admin-mock-layouts";

const savedSchema = z.object({
  widgets: z.array(
    z.custom<LayoutWidget>((value) => z.object({ id: z.string() }).safeParse(value).success),
  ),
  updatedAt: z.string(),
});
type SavedLayout = z.infer<typeof savedSchema>;

function readSaved(storage: MockStorage | null): [string, SavedLayout][] {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(LAYOUTS_STORAGE_KEY) ?? "[]");
    const parsed = z.array(z.tuple([z.string(), savedSchema])).safeParse(raw);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function createLayoutStore(storage: MockStorage | null) {
  const layouts = new Map(readSaved(storage));
  const persist = () => storage?.setItem(LAYOUTS_STORAGE_KEY, JSON.stringify([...layouts]));
  return {
    get: (userId: string) => layouts.get(userId),
    set: (userId: string, layout: SavedLayout) => {
      layouts.set(userId, layout);
      persist();
    },
    delete: (userId: string) => {
      layouts.delete(userId);
      persist();
    },
  };
}
