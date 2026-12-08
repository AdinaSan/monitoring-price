import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { paths } from "@/app/routes";
import { FIRST_LOCATION_KEY } from "@/app/telegram/back-navigation";
import { readScanHandoff } from "@/entities/scan";
import { findNextRow, orderByCategory } from "@/entities/sku";
import { RowEditForm, SaveStatusLine, useRowEditor } from "@/features/edit-row";
import { useSkuFilterParams } from "@/features/sku-search";
import type { AppRow, RowsResponse } from "@/shared/api/contracts/collection";
import { haptics } from "@/shared/lib/telegram";
import { ActionBar } from "@/widgets/action-bar";

export interface SkuCardScreenProps {
  taskId: string;
  row: AppRow;
  data: RowsResponse;
}

/**
 * Карточка SKU (макеты SkuCard, CardOOS, CardError, CardWarning, CardAnalog): позиция в списке, форма с автосохранением и
 * «Следующий SKU» — следующая неотмеченная строка в текущем фильтре (или возврат к списку, когда все отмечены).
 */
export function SkuCardScreen({ taskId, row, data }: SkuCardScreenProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { key } = location;
  // Открыта из сканера (WA-7.02): режим «Аналог», поля аналога и его штрихкод.
  const scan = readScanHandoff(location.state);
  const filters = useSkuFilterParams();
  const [leaving, setLeaving] = useState(false);
  const editor = useRowEditor({
    row,
    taskId,
    isBazaar: data.task.store.kind === "bazaar",
    onLockLost: () => void navigate(paths.lockLost(taskId), { replace: true }),
    scan,
  });

  const ordered = orderByCategory(data.rows, data.categories);
  const position = ordered.findIndex((item) => item.id === row.id) + 1;
  const next = findNextRow(data.rows, data.categories, row.id, filters.filter, filters.query);

  const goNext = async () => {
    setLeaving(true);
    const saved = await editor.commit();
    setLeaving(false);
    if (!saved) return;
    haptics.impact("light");
    if (next) {
      void navigate(`${paths.skuCard(taskId, next.id)}${filters.search}`, { replace: true });
    } else if (key === FIRST_LOCATION_KEY) {
      void navigate(`${paths.skuList(taskId)}${filters.search}`, { replace: true });
    } else {
      void navigate(-1);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1">
      <p className="flex min-h-tap items-center px-4 text-label text-text-secondary tnum">
        {t("app.card.position", { index: position, total: ordered.length })}
      </p>
      <div className="flex-1">
        <RowEditForm
          row={row}
          editor={editor}
          scanEan={scan?.ean ?? null}
          onAddPhoto={() => {
            editor.flush();
            void navigate(paths.photoNew(taskId, row.id));
          }}
        />
      </div>
      <ActionBar
        note={<SaveStatusLine status={editor.status} onRetry={editor.flush} />}
        primary={{
          label: next ? t("sku.next") : t("app.card.to_list"),
          loading: leaving,
          onClick: () => void goNext(),
        }}
      />
    </main>
  );
}
