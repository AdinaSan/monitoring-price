import type { ReviewRow } from "@/shared/api";

export interface ReviewRowsProps {
  rows: readonly ReviewRow[];
  selectedId: string | null;
  checkedIds: ReadonlySet<string>;
  onSelect: (rowId: string) => void;
  onToggle: (rowId: string) => void;
}
