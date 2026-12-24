import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { marketNote } from "@/entities/review";
import type { ReviewStore } from "@/shared/api";

interface MarketCardProps {
  store: ReviewStore;
  selected: boolean;
  onSelect: () => void;
}

/** Маркет в списке: название, оператор и одна строка — что осталось или кого ждём. */
export function MarketCard({ store, selected, onSelect }: MarketCardProps) {
  const { t } = useTranslation();
  const note = marketNote(store);
  const text = (): string => {
    switch (note.kind) {
      case "rows":
        return [
          note.remarks > 0 ? t("review_steps.note_remarks", { count: note.remarks }) : null,
          note.clean > 0 ? t("review_steps.note_clean", { count: note.clean }) : null,
        ]
          .filter((part) => part !== null)
          .join(" · ");
      case "collecting":
        return t("review_steps.note_collecting", { done: note.done, total: note.total });
      case "not_marked":
        return t("review_steps.note_not_marked", { count: note.count });
      default:
        return t(`review_steps.note_${note.kind}`);
    }
  };
  return (
    <button
      type="button"
      aria-current={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-card border bg-surface-1 p-3 text-left",
        "hover:bg-surface-2 focus-visible:focus-ring",
        selected ? "border-border-strong" : "border-border",
      )}
    >
      <span className="text-body-strong break-words">
        {store.store.chain_name} · {store.store.name}
      </span>
      <span className="text-label text-text-secondary">
        {store.operator?.full_name ?? t("review_screen.free_market")}
      </span>
      <span className="text-label tnum">{text()}</span>
    </button>
  );
}
