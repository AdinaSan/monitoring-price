import {
  appIcons,
  Button,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Icon,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Basket } from "@/shared/api";
import { BasketVersions } from "@/widgets/basket-versions";

interface BasketHistoryProps {
  basket: Basket;
  canManage: boolean;
}

/** Версии состава: у корзины из файла — открыты, с загрузкой; у набора и списка — свёрнутая история. */
export function BasketHistory({ basket, canManage }: BasketHistoryProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (basket.composition === "file")
    return <BasketVersions basket={basket} canManage={canManage} />;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-3">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="self-start px-0">
          <Icon
            icon={appIcons.chevronDown}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
          {t("basket_wizard.history")}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <BasketVersions basket={basket} canManage={false} lead={t("basket_wizard.history_lead")} />
      </CollapsibleContent>
    </Collapsible>
  );
}
