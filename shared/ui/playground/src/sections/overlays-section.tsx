import { useState } from "react";
import {
  Button,
  ChoiceGroup,
  ConfirmSheet,
  Field,
  IconButton,
  Label,
  ResponsiveDatePicker,
  ResponsiveDialog,
  ResponsiveMenu,
  ResponsiveSelect,
  Textarea,
  appIcons,
  toast,
  type DateRange,
} from "../../../src";
import { useLocale } from "../locale-context";
import { Caption, Row, Section } from "../section";

type Reason = "photo" | "price" | "other";
const CONFIRM_DEMO_MS = 800;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function OverlaysSection() {
  const { t, locale } = useLocale();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState<Reason>("price");
  const [store, setStore] = useState<string>();
  const [date, setDate] = useState<Date>();
  const [period, setPeriod] = useState<DateRange>();

  return (
    <Section id="overlays" title={t.overlays}>
      <Caption>
        Dialog ↔ bottom sheet · DropdownMenu ↔ sheet · Select ↔ sheet · Popover ↔ sheet ·
        AlertDialog ↔ sheet
      </Caption>
      <Row>
        <ResponsiveDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          trigger={<Button variant="secondary">{t.openDialog}</Button>}
          title={t.returnTitle}
          closeLabel={t.close}
          footer={
            <Button block onClick={() => setDialogOpen(false)}>
              {t.sendOperator}
            </Button>
          }
        >
          <ChoiceGroup
            aria-label={t.returnTitle}
            value={reason}
            onValueChange={setReason}
            options={[
              { value: "photo", label: t.reasonPhoto },
              { value: "price", label: t.reasonPrice },
              { value: "other", label: t.reasonOther },
            ]}
          />
          <Field label={t.comment}>
            <Textarea placeholder={t.optional} />
          </Field>
        </ResponsiveDialog>

        <ResponsiveMenu
          title={t.more}
          trigger={<IconButton icon={appIcons.more} label={t.more} variant="secondary" />}
          items={[
            { id: "edit", label: t.edit, icon: appIcons.edit, onSelect: () => toast(t.edit) },
            {
              id: "export",
              label: t.exportXlsx,
              icon: appIcons.export,
              onSelect: () => toast(t.exportXlsx),
            },
            { type: "separator", id: "sep" },
            {
              id: "delete",
              label: t.delete,
              icon: appIcons.delete,
              destructive: true,
              onSelect: () => toast(t.delete),
            },
          ]}
        />

        <ConfirmSheet
          trigger={<Button variant="secondary">{t.release}</Button>}
          variant="destructive"
          title={t.releaseTitle}
          description={t.releaseText}
          confirmLabel={t.release}
          cancelLabel={t.continue}
          onConfirm={async () => {
            await wait(CONFIRM_DEMO_MS);
            toast.success(t.saved);
          }}
        />
      </Row>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="pg-store">{t.store}</Label>
          <ResponsiveSelect
            id="pg-store"
            title={t.pickStore}
            placeholder={t.storePh}
            value={store}
            onValueChange={setStore}
            options={[
              { value: "b-yunusabad", label: "Сеть Б · Юнусабад" },
              { value: "m-chilanzar", label: "Макро · Чиланзар", meta: "KVI" },
              { value: "h-sergeli", label: "Хавас · Сергели" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="pg-date">{t.date}</Label>
          <ResponsiveDatePicker
            id="pg-date"
            locale={locale}
            title={t.date}
            placeholder={t.datePh}
            value={date}
            onChange={setDate}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="pg-period">{t.period}</Label>
          <ResponsiveDatePicker
            id="pg-period"
            mode="range"
            locale={locale}
            title={t.period}
            placeholder={t.periodPh}
            value={period}
            onChange={setPeriod}
            disabledDays={{ after: new Date() }}
          />
        </div>
      </div>
    </Section>
  );
}
