import { appIcons, Icon, Input } from "@pm/ui";
import { SEARCH_MAX_LENGTH } from "@/shared/api";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}

/** Поле поиска с лупой слева; значение уходит на сервер с задержкой — её делает вызывающий. */
export function SearchField({ value, onChange, label, placeholder }: SearchFieldProps) {
  return (
    <div className="relative">
      <Icon
        icon={appIcons.search}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={SEARCH_MAX_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-10"
      />
    </div>
  );
}
