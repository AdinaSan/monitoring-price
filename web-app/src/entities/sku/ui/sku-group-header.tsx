import { useTranslation } from "react-i18next";

export interface SkuGroupHeaderProps {
  name: string;
  done: number;
  total: number;
}

/** Заголовок группы (категории) в списке SKU: название слева, «внесено/всего» серым справа. */
export function SkuGroupHeader({ name, done, total }: SkuGroupHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-border bg-surface-2 px-4 pt-4 pb-2">
      <h2 className="text-body-strong">{name}</h2>
      <span className="text-label text-text-secondary tnum">
        {t("app.collect.group_progress", { done, total })}
      </span>
    </div>
  );
}
