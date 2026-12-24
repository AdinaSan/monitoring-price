import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { FILTER_ANY } from "../model/use-photo-filters";

interface PhotoSelectProps {
  title: string;
  /** Первый пункт «Все …»; без него выбор обязателен, а текст поля — `placeholder`. */
  any?: string;
  placeholder?: string;
  options: readonly SelectOption[];
  value: string;
  /** Почему выбрать пока нельзя: показывается в самом поле. */
  blocked?: string | null;
  onSelect: (value: string) => void;
}

/** Выпадающий список «Фото»: «Все» — пустое значение, недоступный список сам говорит почему. */
export function PhotoSelect({
  title,
  any,
  placeholder,
  options,
  value,
  blocked = null,
  onSelect,
}: PhotoSelectProps) {
  return (
    <ResponsiveSelect
      title={title}
      searchable
      className="w-full"
      disabled={blocked !== null}
      placeholder={blocked ?? placeholder ?? any ?? title}
      options={any === undefined ? options : [{ value: FILTER_ANY, label: any }, ...options]}
      value={blocked !== null ? "" : value || (any === undefined ? "" : FILTER_ANY)}
      onValueChange={(next) => onSelect(next === FILTER_ANY ? "" : next)}
    />
  );
}
