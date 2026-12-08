import { formatDelta } from "@pm/i18n";
import { StatusTag } from "@pm/ui";
import type { ReactNode } from "react";
import { useLocale } from "@/shared/i18n";

const DELTA_DIGITS = 1;

export interface Kpi {
  key: string;
  label: ReactNode;
  value: ReactNode;
}

/** Плашки показателей «подпись / число» (макет Widgets: «Акций за 12 нед.», «Средняя скидка»). */
export function KpiRow({ items }: { items: readonly Kpi[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
      {items.map((item) => (
        <div key={item.key} className="flex flex-col gap-1 rounded-card bg-surface-2 p-3">
          <dt className="text-label text-text-secondary">{item.label}</dt>
          <dd className="text-app-title tnum">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Изменение цены тегом: рост — «Внимание» (жёлтый), снижение — «Проверено» (зелёный). */
export function DeltaTag({ value }: { value: number | null }) {
  const { locale } = useLocale();
  if (value === null) return null;
  const status = value > 0 ? "warning" : value < 0 ? "checked" : "unchecked";
  return (
    <StatusTag status={status} icon={false}>
      {formatDelta(value, locale, {
        unit: "percent",
        fractionDigits: value % 1 === 0 ? 0 : DELTA_DIGITS,
      })}
    </StatusTag>
  );
}

/** Пустое состояние внутри виджета: короткая строка вместо данных. */
export function WidgetNote({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-body text-text-secondary">{children}</p>;
}
