import { formatDuration } from "@pm/i18n";
import { Button, Card, CardHeader, CardTitle, TimerRing } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { OperatorAvatarLink, OperatorLink } from "@/entities/link";
import { useDashboardLive } from "@/entities/dashboard";
import { useCanManageOperators } from "@/entities/operator";
import type { DashboardLive, DashboardLiveLock, DashboardLiveQuery } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { useNow } from "@/shared/lib/use-tick";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { UnlockConfirm } from "./UnlockConfirm";

const MINUTE_MS = 60_000;
const SECOND_MS = 1_000;
const TICK_MS = 30_000;
const MINUTES_PER_HOUR = 60;

interface RemainingTime {
  minutes: number;
  fraction: number;
  warn: boolean;
}

/** Сколько осталось до автоосвобождения: от времени сервера, с поправкой на то, сколько прошло с загрузки. */
function remainingOf(
  lock: DashboardLiveLock,
  live: DashboardLive,
  elapsedMs: number,
): RemainingTime {
  const left = Date.parse(lock.expires_at) - Date.parse(live.server_time) - elapsedMs;
  const minutes = Math.max(Math.ceil(left / MINUTE_MS), 0);
  return {
    minutes,
    fraction: minutes / live.lock_timeout_minutes,
    warn: minutes <= live.lock_reminder_minutes,
  };
}

function ringLabel(
  minutes: number,
  t: (key: "units.hours_short" | "units.minutes_short", o: { count: number }) => string,
) {
  return minutes >= MINUTES_PER_HOUR
    ? t("units.hours_short", { count: Math.floor(minutes / MINUTES_PER_HOUR) })
    : t("units.minutes_short", { count: minutes });
}

interface LiveRowProps {
  lock: DashboardLiveLock;
  live: DashboardLive;
  elapsedMs: number;
  canUnlock: boolean;
  onUnlock: (lock: DashboardLiveLock) => void;
}

function LiveRow({ lock, live, elapsedMs, canUnlock, onUnlock }: LiveRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const left = remainingOf(lock, live, elapsedMs);
  const market = `${lock.store.chain_name} · ${lock.store.name} · ${lock.basket.code}`;
  return (
    <li className="flex items-center gap-3 rounded-card bg-surface-2 p-4">
      <OperatorAvatarLink operator={lock.operator} />
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <span className="text-body-strong break-words">
          <OperatorLink operator={lock.operator} />
        </span>
        <Link
          to={reviewPath(lock.wave.id, lock.task_id)}
          aria-label={t("dashboard_screen.live_open_aria", { name: market })}
          className="inline-flex min-h-tap items-center text-label break-words text-text-secondary underline underline-offset-3 hover:text-ink focus-visible:focus-ring"
        >
          {market}
        </Link>
        {canUnlock ? (
          <Button variant="link" size="sm" onClick={() => onUnlock(lock)}>
            {t("dashboard_screen.unlock")}
          </Button>
        ) : null}
      </div>
      <TimerRing
        value={left.fraction}
        warn={left.warn}
        label={ringLabel(left.minutes, t)}
        aria-label={t("dashboard_screen.ring_aria", {
          time: formatDuration(left.minutes * (MINUTE_MS / SECOND_MS), locale),
        })}
      />
    </li>
  );
}

/** «Сейчас в маркетах» (Main): операторы под блокировкой, кольцо до автоосвобождения, «Снять блокировку». */
export function LiveCard({ query, className }: { query: DashboardLiveQuery; className?: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canUnlock = useCanManageOperators();
  const { data, error, isPending, refetch, dataUpdatedAt } = useDashboardLive(query);
  const now = useNow(TICK_MS);
  const [target, setTarget] = useState<DashboardLiveLock | null>(null);

  let body;
  if (isPending) body = <RowsSkeleton rows={2} />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else if (data.items.length === 0) {
    body = <p className="text-body text-text-secondary">{t("dashboard_screen.live_empty")}</p>;
  } else {
    const elapsedMs = Math.max(now - dataUpdatedAt, 0);
    body = (
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {data.items.map((lock) => (
          <LiveRow
            key={lock.task_id}
            lock={lock}
            live={data}
            elapsedMs={elapsedMs}
            canUnlock={canUnlock}
            onUnlock={setTarget}
          />
        ))}
      </ul>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("dashboard_screen.live_title")}</CardTitle>
      </CardHeader>
      {data ? (
        <p className="text-label text-text-secondary">
          {t("dashboard_screen.live_hint", {
            timeout: formatDuration(data.lock_timeout_minutes * (MINUTE_MS / SECOND_MS), locale),
          })}
        </p>
      ) : null}
      {body}
      {target ? <UnlockConfirm lock={target} onClose={() => setTarget(null)} /> : null}
    </Card>
  );
}
