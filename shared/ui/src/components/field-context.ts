import { createContext, useContext } from "react";

export interface FieldContextValue {
  controlId: string;
  describedBy: string | undefined;
  invalid: boolean;
  disabled: boolean;
}

export const FieldContext = createContext<FieldContextValue | null>(null);

/** Контекст `Field` для Input/Textarea: id, aria-describedby, aria-invalid и «голый» вид внутри поля. */
export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext);
}
