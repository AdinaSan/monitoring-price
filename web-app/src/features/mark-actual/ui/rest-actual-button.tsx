import { useTranslation } from "react-i18next";
import { Button } from "@pm/ui";

export interface RestActualButtonProps {
  /** Сколько неотмеченных строк с прошлой ценой останется в категории. */
  count: number;
  disabled?: boolean;
  onClick: () => void;
}

/** «Остальные N — актуальны» под категорией (макет Main): одним нажатием отмечает все неотмеченные строки. */
export function RestActualButton({ count, disabled, onClick }: RestActualButtonProps) {
  const { t } = useTranslation();
  return (
    <div className="border-b border-border bg-surface-1 px-4 py-3">
      <Button variant="secondary" className="w-full" disabled={disabled} onClick={onClick}>
        {t("app.sku.bulk_actual", { count })}
      </Button>
    </div>
  );
}
