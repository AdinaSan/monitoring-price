import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressBar,
  StatusTag,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBasketWaves } from "@/entities/basket";
import type { Basket, Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";
import { ListState } from "@/shared/ui";
import { GenerateWaveButton } from "./GenerateWaveButton";
import { WaveEndDialog } from "./WaveEndDialog";

function WaveRow({ wave, canReschedule }: { wave: Wave; canReschedule: boolean }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const { locale } = useLocale();
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body-strong tnum">
          {t("baskets.wave_period", {
            period: wavePeriod(wave.starts_at, wave.ends_at, locale),
            version: wave.basket_version.version,
          })}
        </span>
        <StatusTag status={wave.status === "active" ? "in-progress" : "unchecked"} icon={false}>
          {t(`baskets.wave_${wave.status}`)}
        </StatusTag>
      </div>
      <ProgressBar
        value={wave.counts.approved}
        max={wave.counts.total}
        aria-label={t("baskets.wave_progress", {
          approved: wave.counts.approved,
          total: wave.counts.total,
        })}
        label={t("baskets.wave_progress", {
          approved: wave.counts.approved,
          total: wave.counts.total,
        })}
      />
      {canReschedule && wave.status === "active" ? (
        <Button variant="link" className="self-start" onClick={() => setEditing(true)}>
          {t("baskets.wave_end_change")}
        </Button>
      ) : null}
      {editing ? <WaveEndDialog wave={wave} onClose={() => setEditing(false)} /> : null}
    </li>
  );
}

interface BasketWavesSectionProps {
  basket: Basket;
  canManage: boolean;
}

/** Волны корзины: последние волны со сводкой статусов; суперадмин меняет срок идущей и создаёт волну сейчас. */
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
              <WaveRow key={wave.id} wave={wave} canReschedule={canManage} />
            ))}
          </ul>
        )}
      </ListState>
      {canManage && basket.archived_at === null ? <GenerateWaveButton basket={basket} /> : null}
    </Card>
  );
}
