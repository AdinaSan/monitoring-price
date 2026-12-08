import { Button } from "../components/button";
import { matchesSearch } from "../lib/search-text";
import { useSelectLabels } from "./select-labels";
import { optionSearchTexts, type SelectOption } from "./select-option";

interface MultiSelectToolbarProps<V extends string> {
  options: readonly SelectOption<V>[];
  value: readonly V[];
  search: string;
  onValueChange: (value: V[]) => void;
}

/**
 * «Выбрано: N» и «Выбрать все / Снять все». Действует на найденные пункты: при поиске «обл»
 * «Выбрать все» отметит только области, остальной выбор не тронет.
 */
export function MultiSelectToolbar<V extends string>({
  options,
  value,
  search,
  onValueChange,
}: MultiSelectToolbarProps<V>) {
  const labels = useSelectLabels();
  const found = options
    .filter((option) => !option.disabled && matchesSearch(optionSearchTexts(option), search))
    .map((option) => option.value);
  if (found.length === 0) return null;

  const chosen = new Set<V>(value);
  const allChosen = found.every((item) => chosen.has(item));
  const toggleAll = () => {
    if (allChosen) {
      const drop = new Set<V>(found);
      onValueChange(value.filter((item) => !drop.has(item)));
    } else {
      onValueChange([...value, ...found.filter((item) => !chosen.has(item))]);
    }
  };

  return (
    <div className="flex items-center justify-between gap-2 px-1">
      <span aria-live="polite" className="text-label text-text-secondary">
        {labels.selectedCount(value.length)}
      </span>
      <Button variant="link" onClick={toggleAll}>
        {allChosen ? labels.clearAll : labels.selectAll}
      </Button>
    </div>
  );
}
