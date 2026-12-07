import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pm/ui";
import { useTranslation } from "react-i18next";
import {
  functionSnippet,
  hintText,
  useFormulaCatalog,
  type FormulaField,
  type FormulaFunction,
} from "@/entities/metric";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState } from "@/shared/ui";

interface FormulaHintsProps {
  /** Вставить фрагмент в формулу; `caretInside` — где поставить курсор внутри него. */
  onInsert: (snippet: string, caretInside: number) => void;
}

interface HintRowProps {
  name: string;
  caption: string;
  text: string;
  onPick: () => void;
}

function HintRow({ name, caption, text, onPick }: HintRowProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        className="flex min-h-tap w-full flex-col items-start gap-0.5 rounded-field px-3 py-2 text-left hover:bg-surface-2 focus-visible:focus-ring"
      >
        <span className="font-mono text-body-strong break-all">
          {name}
          <span className="ml-2 font-sans text-label font-normal text-text-secondary">
            {caption}
          </span>
        </span>
        <span className="text-label text-text-secondary">{text}</span>
      </button>
    </li>
  );
}

/** Поля строки «SKU × конкурент» и функции с описанием на языке интерфейса; клик вставляет в формулу. */
export function FormulaHints({ onInsert }: FormulaHintsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const catalog = useFormulaCatalog();
  if (catalog.error) {
    return <QueryErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />;
  }
  const fields: readonly FormulaField[] = catalog.data?.fields ?? [];
  const functions: readonly FormulaFunction[] = catalog.data?.functions ?? [];
  return (
    <Tabs defaultValue="fields" className="gap-1 rounded-card border border-border px-3">
      <TabsList aria-label={t("metrics.hints_title")}>
        <TabsTrigger value="fields">{t("metrics.hints_fields")}</TabsTrigger>
        <TabsTrigger value="functions">{t("metrics.hints_functions")}</TabsTrigger>
      </TabsList>
      <TabsContent value="fields">
        <ul className="max-h-60 overflow-y-auto p-1" aria-label={t("metrics.hints_fields")}>
          {fields.map((field) => (
            <HintRow
              key={field.name}
              name={field.name}
              caption={t(`metrics.field_type_${field.type}`)}
              text={hintText(field.description, locale)}
              onPick={() => onInsert(field.name, field.name.length)}
            />
          ))}
        </ul>
      </TabsContent>
      <TabsContent value="functions">
        <ul className="max-h-60 overflow-y-auto p-1" aria-label={t("metrics.hints_functions")}>
          {functions.map((fn) => {
            const snippet = functionSnippet(fn);
            return (
              <HintRow
                key={fn.name}
                name={fn.name}
                caption={t(`metrics.fn_kind_${fn.kind}`)}
                text={hintText(fn.description, locale)}
                onPick={() => onInsert(snippet.text, snippet.caretInside)}
              />
            );
          })}
        </ul>
      </TabsContent>
    </Tabs>
  );
}
