import { ResponsiveDatePicker } from "@pm/ui";
import { useLocale } from "@/shared/i18n";
import { fromLocalDate, toLocalDate } from "@/shared/lib/iso-date";

interface DateFieldProps {
  label: string;
  placeholder: string;
  /** `YYYY-MM-DD`; пусто — дата не выбрана. */
  value: string;
  onChange: (value: string) => void;
  /** Границы выбора включительно. */
  min?: string;
  max?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
}

/** Поле даты с подписью, подсказкой и ошибкой: календарь у поля на десктопе, шторка на телефоне. */
export function DateField(props: DateFieldProps) {
  const { label, placeholder, value, onChange, min, max, hint, error, disabled } = props;
  const { locale } = useLocale();
  return (
    <div className="flex flex-col gap-2">
      {/* Имя кнопки — «подпись: дата», поэтому видимая подпись не привязана к ней как label. */}
      <span aria-hidden className="text-label text-text-secondary">
        {label}
      </span>
      <ResponsiveDatePicker
        locale={locale}
        title={label}
        placeholder={placeholder}
        disabled={disabled}
        invalid={error !== undefined}
        disabledDays={[
          ...(min ? [{ before: toLocalDate(min) }] : []),
          ...(max ? [{ after: toLocalDate(max) }] : []),
        ]}
        defaultMonth={min ? toLocalDate(min) : undefined}
        value={value === "" ? undefined : toLocalDate(value)}
        onChange={(date) => {
          if (date) onChange(fromLocalDate(date));
        }}
      />
      {error ? (
        <span role="alert" className="text-label text-brand-red">
          {error}
        </span>
      ) : hint ? (
        <span className="text-label text-text-secondary">{hint}</span>
      ) : null}
    </div>
  );
}
