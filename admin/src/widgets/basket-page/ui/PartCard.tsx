import { Button, Card, CardHeader, CardTitle } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Part } from "../model/readiness";

interface PartCardProps {
  part: Part;
  /** Подпись кнопки; без `onAction` кнопки нет. */
  actionLabel?: string;
  /** Раскрыт ли редактор под карточкой; не задано — кнопка открывает окно. */
  expanded?: boolean;
  onAction?: () => void;
  children: ReactNode;
}

/** Одна из четырёх карточек корзины: заголовок шага, сводка и кнопка правки. */
export function PartCard({ part, actionLabel, expanded, onAction, children }: PartCardProps) {
  const { t } = useTranslation();
  const title = t(`basket_wizard.title_${part}`);
  return (
    <Card aria-label={title} className="gap-3 md:p-5">
      <CardHeader className="flex-nowrap">
        <CardTitle className="min-w-0">{title}</CardTitle>
        {onAction && actionLabel ? (
          <Button
            variant="secondary"
            className="shrink-0"
            aria-expanded={expanded}
            aria-label={`${actionLabel}: ${title}`}
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        ) : null}
      </CardHeader>
      {children}
    </Card>
  );
}
