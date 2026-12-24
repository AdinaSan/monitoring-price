import { useTranslation } from "react-i18next";
import { usePeriodFormatter } from "@/shared/i18n/use-locale";
import { IconButton, ResponsiveMenu, TimerRing, appIcons, type MenuEntry } from "@pm/ui";
import { storeLabel, useLockTimer } from "@/entities/task";
import type { AppTask } from "@/shared/api/contracts/collection";
import { MetaParts } from "@/shared/ui/meta-parts";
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
  const formatPeriod = usePeriodFormatter();
  const timer = useLockTimer(task.lock?.expires_at ?? null);

  return (
    <header data-slot="collect-header" className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-label text-text-secondary">
          <MetaParts
            parts={[task.basket.code, formatPeriod(task.wave.starts_at, task.wave.ends_at)]}
          />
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
