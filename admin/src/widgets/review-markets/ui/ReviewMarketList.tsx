import {
  appIcons,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  CountBadge,
  Icon,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { marketGroup, marketGroups, type MarketGroup, type ReviewRights } from "@/entities/review";
import type { ReviewStore } from "@/shared/api";
import { MarketCard } from "./MarketCard";

export interface ReviewMarketListProps {
  stores: readonly ReviewStore[];
  can: ReviewRights;
  selectedId: string | null;
  onSelect: (taskId: string) => void;
}

/**
 * Маркеты сбора по тому, чей сейчас ход. Открыты первая непустая группа и группа выбранного маркета,
 * остальные свёрнуты; пустые не показываются.
 */
export function ReviewMarketList({ stores, can, selectedId, onSelect }: ReviewMarketListProps) {
  const { t } = useTranslation();
  const [toggled, setToggled] = useState<Partial<Record<MarketGroup, boolean>>>({});
  const groups = marketGroups(can)
    .map((group) => ({
      group,
      items: stores.filter((store) => marketGroup(store, can) === group),
    }))
    .filter(({ items }) => items.length > 0);
  return (
    <nav className="flex flex-col gap-2" aria-label={t("review_screen.markets")}>
      {groups.map(({ group, items }, index) => {
        const open =
          toggled[group] ?? (index === 0 || items.some((store) => store.task_id === selectedId));
        return (
          <Collapsible
            key={group}
            open={open}
            onOpenChange={(next) => setToggled((state) => ({ ...state, [group]: next }))}
          >
            <h2>
              <CollapsibleTrigger className="flex min-h-tap w-full cursor-pointer items-center gap-2 rounded-tag text-left text-body-strong focus-visible:focus-ring">
                <Icon
                  icon={appIcons.chevronDown}
                  className={cn("shrink-0 transition-transform", open && "rotate-180")}
                />
                {t(`review_screen.group_${group}`)}
                <CountBadge>{items.length}</CountBadge>
              </CollapsibleTrigger>
            </h2>
            <CollapsibleContent>
              <ul className="flex flex-col gap-2 pb-2">
                {items.map((store) => (
                  <li key={store.task_id}>
                    <MarketCard
                      store={store}
                      selected={store.task_id === selectedId}
                      onSelect={() => onSelect(store.task_id)}
                    />
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </nav>
  );
}
