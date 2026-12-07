import { formatDateRange } from "@pm/i18n";
import { Card, CardDescription, CardHeader, CardTitle, ProgressBar, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useBasketWaves } from "@/entities/basket";
import type { Basket, Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ListState } from "@/shared/ui";
import { GenerateWaveButton } from "./GenerateWaveButton";

function WaveRow({ wave }: { wave: Wave }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body-strong">
          {t("baskets.wave_label", { number: wave.number, year: wave.iso_year })}
        </span>
        <StatusTag status={wave.status === "active" ? "in-progress" : "unchecked"} icon={false}>
          {t(`baskets.wave_${wave.status}`)}
        </StatusTag>
      </div>
      <span className="text-label text-text-secondary">
        {t("baskets.wave_period", {
          period: formatDateRange(wave.starts_at, wave.ends_at, locale),
          version: wave.basket_version.version,
        })}
      </span>
      <ProgressBar
        value={wave.counts.approved}
        max={wave.counts.total}
        label={t("baskets.wave_progress", {
          approved: wave.counts.approved,
          total: wave.counts.total,
        })}
      />
    </li>
  );
}

interface BasketWavesSectionProps {
  basket: Basket;
  canManage: boolean;
}

/** Волны корзины: последние волны со сводкой статусов (только чтение) и «Создать волну сейчас» для суперадмина. */
export function BasketWavesSection({ basket, canManage }: BasketWavesSectionProps) {
  const { t } = useTranslation();
  const waves = useBasketWaves(basket.id);
  return (
    <Card aria-label={t("baskets.waves_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.waves_title")}</CardTitle>
        <CardDescription>{t("baskets.waves_lead")}</CardDescription>
      </CardHeader>
      <ListState
        isPending={waves.isPending}
        error={waves.error}
        onRetry={() => void waves.refetch()}
        items={waves.data?.items}
        isFiltered={false}
        onReset={() => undefined}
        emptyTitle={t("baskets.waves_empty")}
        emptyText={t("baskets.rule_next_wave")}
        emptyAction={null}
      >
        {(items) => (
          <ul className="flex flex-col divide-y divide-border">
            {items.map((wave) => (
              <WaveRow key={wave.id} wave={wave} />
            ))}
          </ul>
        )}
      </ListState>
      {canManage && basket.archived_at === null ? <GenerateWaveButton basket={basket} /> : null}
    </Card>
  );
}
