import { formatNumber } from "@pm/i18n";
import { Button, Card, CardTitle } from "@pm/ui";
import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { reviewPath } from "@/shared/config/routes";
import type { DashboardNowTarget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface ActionTileProps {
  title: string;
  value: number;
  /** Что это за число и что с ним делать — одним предложением. */
  text: string;
  /** Вторая строка: подробности или вторая ссылка. */
  extra?: ReactNode;
  /** Кнопка: подпись и маркет, который откроется; без неё — нулевое состояние. */
  action?: { label: string; target: DashboardNowTarget | null };
  primary?: boolean;
}

/** Плитка «Что сделать»: заголовок, крупное число, пояснение и кнопка в «Проверку» на нужный маркет. */
export function ActionTile({ title, value, text, extra, action, primary }: ActionTileProps) {
  const { locale } = useLocale();
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className="gap-3">
      <CardTitle id={titleId}>{title}</CardTitle>
      <span className="text-profile-title tnum">{formatNumber(value, locale)}</span>
      <p className="text-body text-text-secondary">{text}</p>
      {extra}
      {action?.target ? (
        <Button
          asChild
          variant={primary ? "primary" : "secondary"}
          className="mt-auto self-stretch sm:self-start"
        >
          <Link to={reviewPath(action.target.wave_id, action.target.task_id)}>{action.label}</Link>
        </Button>
      ) : null}
    </Card>
  );
}
