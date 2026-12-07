import { useTranslation } from "react-i18next";
import { IconButton, ResponsiveMenu, TimerRing, appIcons, type MenuEntry } from "@pm/ui";
import { storeLabel, useLockTimer } from "@/entities/task";
import type { AppTask } from "@/shared/api/contracts/collection";
import { META_SEPARATOR } from "@/shared/config/constants";
import { useShortDuration } from "@/shared/i18n/use-short-duration";

export interface CollectHeaderProps {
  task: AppTask;
  /** Пункты меню действий (например, «Освободить маркет»). */
  menuItems: readonly MenuEntry[];
}

/**
 * Шапка экрана сбора: «корзина · волна» серым, маркет (`app-title`), кольцо времени до автоосвобождения
 * (от `lock.expires_at`, красное за `lock_reminder_minutes`) и меню действий (шторка снизу на мобильном).
 */
export function CollectHeader({ task, menuItems }: CollectHeaderProps) {
  const { t } = useTranslation();
  const formatDuration = useShortDuration();
  const timer = useLockTimer(task.lock?.expires_at ?? null);

  return (
    <header data-slot="collect-header" className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-label text-text-secondary">
          {[task.basket.code, `${t("nav.wave")} ${task.wave.number}`].join(META_SEPARATOR)}
        </p>
        <h1 className="text-app-title">{storeLabel(task.store)}</h1>
      </div>
      {timer ? (
        <TimerRing
          value={timer.fraction}
          label={formatDuration(timer.minutesLeft)}
          warn={timer.warn}
          aria-label={t("app.collect.timer_label", { time: formatDuration(timer.minutesLeft) })}
        />
      ) : null}
      {/* Отрицательный отступ: иконка (20px внутри 44px) встаёт на правое поле экрана 16px. */}
      <ResponsiveMenu
        title={t("app.collect.actions")}
        items={menuItems}
        align="end"
        trigger={
          <IconButton icon={appIcons.more} label={t("app.collect.actions")} className="-mr-3" />
        }
      />
    </header>
  );
}
