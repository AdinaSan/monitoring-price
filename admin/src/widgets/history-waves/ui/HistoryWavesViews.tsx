import {
  appIcons,
  Button,
  Icon,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { BasketLink } from "@/entities/link";
import type { IndexLabels } from "@/entities/price-index";
import type { HistoryWave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { dateTime, shortDate } from "@/shared/lib/format-values";

export interface HistoryViewProps {
  waves: readonly HistoryWave[];
  labels: IndexLabels;
  /** Удалить прошлую волну; `null` — нет права `settings.manage`. */
  onDelete: ((wave: HistoryWave) => void) | null;
}

function DeleteButton({
  wave,
  onDelete,
}: {
  wave: HistoryWave;
  onDelete: (wave: HistoryWave) => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      variant="secondary"
      aria-label={t("indexes.history_delete_aria", { number: wave.number, file: wave.file_name })}
      onClick={() => onDelete(wave)}
    >
      <Icon icon={appIcons.delete} size="sm" />
      {t("indexes.history_delete")}
    </Button>
  );
}

/** Загруженные прошлые волны на широком экране. */
export function HistoryWavesTable({ waves, labels, onDelete }: HistoryViewProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("indexes.col_wave")}</TableHead>
            <TableHead>{t("indexes.col_basket")}</TableHead>
            <TableHead>{t("indexes.col_region")}</TableHead>
            <TableHead>{t("indexes.col_file")}</TableHead>
            <TableHead>{t("indexes.col_loaded")}</TableHead>
            {onDelete ? (
              <TableHead>
                <span className="sr-only">{t("indexes.col_actions")}</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {waves.map((wave) => (
            <TableRow key={wave.id}>
              <TableCell className="whitespace-nowrap">
                <span className="block text-body-strong">
                  {t("indexes.wave_number", { number: wave.number })}
                </span>
                <span className="block text-label text-text-secondary">
                  {shortDate(wave.starts_at, locale)}
                </span>
              </TableCell>
              <TableCell>
                <BasketLink basketId={wave.basket_id}>{labels.basket(wave.basket_id)}</BasketLink>
              </TableCell>
              <TableCell>{labels.region(wave.region_id)}</TableCell>
              <TableCell className="max-w-64 break-words">{wave.file_name}</TableCell>
              <TableCell className="whitespace-nowrap tnum">
                {dateTime(wave.created_at, locale)}
              </TableCell>
              {onDelete ? (
                <TableCell className="text-right">
                  <DeleteButton wave={wave} onDelete={onDelete} />
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}

/** Загруженные прошлые волны на телефоне. */
export function HistoryWavesCards({ waves, labels, onDelete }: HistoryViewProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {waves.map((wave) => (
        <li
          key={wave.id}
          className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-4"
        >
          <p className="text-body-strong">
            {t("indexes.wave_number", { number: wave.number })} ·{" "}
            <BasketLink basketId={wave.basket_id}>{labels.basket(wave.basket_id)}</BasketLink>
          </p>
          <p className="text-label text-text-secondary">
            {labels.region(wave.region_id)} · {shortDate(wave.starts_at, locale)}
          </p>
          <p className="text-label break-words">{wave.file_name}</p>
          {onDelete ? (
            <div>
              <DeleteButton wave={wave} onDelete={onDelete} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
