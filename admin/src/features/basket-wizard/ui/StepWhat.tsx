import {
  appIcons,
  Button,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  Icon,
  Input,
  Textarea,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BasketKindField, BasketOwnerField } from "@/entities/basket";
import { GoodsFields, SetChips } from "@/features/basket-goods";
import { BASKET_DESCRIPTION_MAX, BASKET_NAME_MAX } from "@/shared/api";
import type { Wizard } from "../model/use-wizard";
import { withKind, withSet } from "../model/wizard-state";

/** Описание и ответственный — необязательные, поэтому свёрнуты. */
function ExtraFields({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { state, update } = wizard;
  const [open, setOpen] = useState(state.description !== "" || state.ownerId !== "");
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="flex flex-col gap-3 border-t border-border pt-3"
    >
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="self-start px-0">
          <Icon
            icon={appIcons.chevronDown}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
          {t("basket_wizard.extra")}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4">
        <Field label={t("basket_wizard.description_label")}>
          <Textarea
            rows={2}
            maxLength={BASKET_DESCRIPTION_MAX}
            value={state.description}
            onChange={(event) => update({ ...state, description: event.target.value })}
          />
        </Field>
        <BasketOwnerField
          label={t("basket_wizard.owner_label")}
          value={state.ownerId}
          onChange={(ownerId) => update({ ...state, ownerId })}
        />
        <p className="text-label text-text-secondary">{t("basket_wizard.code_note")}</p>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** «Что проверяем»: тип, набор или свой список, название. */
export function StepWhat({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { state, update, counts, tried } = wizard;
  const noName = tried.has("what") && state.name.trim() === "";
  return (
    <>
      <BasketKindField
        value={state.kind}
        onChange={(kind) => update((current) => withKind(current, kind, t))}
      />
      {state.kind === "regular" ? (
        <SetChips
          value={state.goods.set}
          onChange={(set) => update((current) => withSet(current, set, t))}
        />
      ) : null}
      <Field
        label={t("basket_wizard.name_label")}
        error={noName ? t("basket_wizard.err_name") : undefined}
      >
        <Input
          maxLength={BASKET_NAME_MAX}
          autoComplete="off"
          placeholder={t(`basket_wizard.name_placeholder_${state.kind}`)}
          value={state.name}
          onChange={(event) => update({ ...state, name: event.target.value })}
        />
      </Field>
      <GoodsFields
        key={state.kind}
        kind={state.kind}
        goods={state.goods}
        counts={counts}
        onChange={(goods) => update((current) => ({ ...current, goods }))}
      />
      <ExtraFields wizard={wizard} />
    </>
  );
}
