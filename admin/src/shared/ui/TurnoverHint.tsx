import { appIcons, Collapsible, CollapsibleContent, CollapsibleTrigger, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";

const STEPS = ["volume", "turnover", "index"] as const;

/** «Как считается»: откуда берутся объём продаж и оборот и как из них получается PI. Свёрнуто по умолчанию. */
export function TurnoverHint() {
  const { t } = useTranslation();
  return (
    <Collapsible className="flex flex-col items-start gap-1">
      <CollapsibleTrigger className="group flex min-h-tap items-center gap-2 text-left text-body-strong focus-visible:focus-ring">
        {t("hints.how_title")}
        <Icon
          icon={appIcons.chevronDown}
          size="sm"
          className="transition-transform group-data-[state=open]:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-body text-text-secondary">
          {STEPS.map((step) => (
            <li key={step}>{t(`hints.how_${step}`)}</li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
