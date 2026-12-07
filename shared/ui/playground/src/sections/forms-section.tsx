import { useState } from "react";
import {
  ChoiceCheckbox,
  ChoiceGroup,
  ChoiceList,
  Field,
  Input,
  Label,
  Segment,
  Switch,
  Textarea,
} from "../../../src";
import { useLocale } from "../locale-context";
import { Section } from "../section";

type Mechanic = "disc" | "11" | "card";
type Availability = "instock" | "oos" | "analog";

export function FormsSection() {
  const { t } = useLocale();
  const [price, setPrice] = useState("129 000");
  const [mechanic, setMechanic] = useState<Mechanic>("disc");
  const [availability, setAvailability] = useState<Availability>("instock");
  const [onPhoto, setOnPhoto] = useState(true);
  const [notify, setNotify] = useState(true);

  return (
    <Section id="forms" title={t.forms}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={t.login}>
          <Input autoComplete="username" />
        </Field>
        <Field label={t.shelf} suffix={t.sum} error={t.priceError}>
          <Input
            size="price"
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </Field>
        <Field label={t.comment} hint={t.optional}>
          <Textarea placeholder={t.optional} />
        </Field>
        <Input placeholder={t.storePh} aria-label={t.storePh} />
      </div>
      <div className="flex flex-col gap-2">
        <Label>{t.availability}</Label>
        <Segment
          aria-label={t.availability}
          layout="block"
          value={availability}
          onValueChange={setAvailability}
          options={[
            { value: "instock", label: t.instock },
            { value: "oos", label: t.oos },
            { value: "analog", label: t.analog },
          ]}
        />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label>{t.promoMech}</Label>
          <ChoiceGroup
            aria-label={t.promoMech}
            value={mechanic}
            onValueChange={setMechanic}
            options={[
              { value: "disc", label: t.mDisc },
              { value: "11", label: t.m11 },
              { value: "card", label: t.mCard, meta: t.optional },
            ]}
          />
        </div>
        <ChoiceList>
          <ChoiceCheckbox
            label={t.skuOnPhoto}
            meta={t.sap}
            checked={onPhoto}
            onCheckedChange={(checked) => setOnPhoto(checked === true)}
          />
          <ChoiceCheckbox label={t.notifications} disabled />
        </ChoiceList>
      </div>
      <label className="flex min-h-tap items-center justify-between gap-3 text-body">
        {t.notifications}
        <Switch checked={notify} onCheckedChange={setNotify} />
      </label>
    </Section>
  );
}
