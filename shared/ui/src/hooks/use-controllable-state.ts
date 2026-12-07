import { useCallback, useState } from "react";

export interface ControllableStateOptions<T> {
  value: T | undefined;
  defaultValue: T;
  onChange: ((value: T) => void) | undefined;
}

/**
 * Состояние, которое может быть управляемым (`value` + `onChange`) или внутренним (`defaultValue`).
 * Адаптивные обёртки держат `open` у себя, чтобы при смене Dialog ↔ шторка (поворот экрана) окно не закрывалось.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: ControllableStateOptions<T>) {
  const [internal, setInternal] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : internal;

  const setValue = useCallback(
    (next: T) => {
      if (!controlled) setInternal(next);
      onChange?.(next);
    },
    [controlled, onChange],
  );

  return [current, setValue] as const;
}
