import type { Competitor, Store } from "@/shared/api";

/** Раздел карточки маркета, который открывает пункт меню. */
export type StoreSection = "baskets" | "pair" | "role";

/** Открытое окно экрана «Конкуренты». */
export type CompetitorsDialog =
  | { kind: "create" }
  | { kind: "add_stores"; competitor: Competitor }
  | { kind: "edit_competitor"; competitor: Competitor }
  | { kind: "archive_competitor"; competitor: Competitor }
  | { kind: "open_store"; store: Store; pricesDiffer: boolean; section?: StoreSection }
  | { kind: "edit_store"; store: Store }
  | { kind: "archive_store"; store: Store };

export type OpenDialog = (dialog: CompetitorsDialog) => void;
