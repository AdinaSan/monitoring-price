import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { BasketOperatorsSection } from "@/features/basket-operators";
import { ScheduleSection } from "@/features/edit-basket-schedule";
import { CompetitorsSection } from "@/features/manage-basket-competitors";
import { StoresSection } from "@/features/manage-basket-stores";
import { RegionStoresSection } from "@/features/manage-region-stores";
import type { Basket } from "@/shared/api";
import type { Part } from "../model/readiness";

interface PartEditorProps {
  part: Exclude<Part, "what">;
  basket: Basket;
  canEdit: boolean;
}

function Sections({ part, basket, canEdit }: PartEditorProps) {
  switch (part) {
    case "where":
      return (
        <>
          <CompetitorsSection basket={basket} canEdit={canEdit} />
          <StoresSection basket={basket} canEdit={canEdit} />
          <RegionStoresSection basket={basket} canEdit={canEdit} />
        </>
      );
    case "who":
      return <BasketOperatorsSection basket={basket} canEdit={canEdit} />;
    case "when":
      return (
        <ScheduleSection
          key={basket.schedule?.updated_at ?? "new"}
          basket={basket}
          canEdit={canEdit}
        />
      );
  }
}

/** Редактор части корзины под её рядом карточек; при открытии получает фокус и попадает в видимую область. */
export function PartEditor(props: PartEditorProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div
      ref={ref}
      role="group"
      tabIndex={-1}
      aria-label={t(`basket_wizard.title_${props.part}`)}
      className="flex min-w-0 scroll-mt-24 flex-col gap-5 outline-none lg:col-span-2"
    >
      <Sections {...props} />
    </div>
  );
}
