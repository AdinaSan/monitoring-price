import { Field, Spinner, Textarea } from "@pm/ui";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { insertSnippet } from "@/entities/metric";
import type { FormulaCheck, FormulaIssue } from "@/shared/api";
import { FormulaHints } from "./FormulaHints";
import { FormulaIssueView } from "./FormulaIssueView";

const FORMULA_ROWS = 4;

interface FormulaFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Ошибка схемы формы (пусто, слишком длинно). */
  error?: string;
  /** Результат проверки по мере ввода; `undefined` — ещё не получен. */
  check: FormulaCheck | undefined;
  checking: boolean;
  /** Ошибка из ответа на сохранение (422 `METRIC_FORMULA_INVALID`): показывается, пока формулу не изменили. */
  serverIssue: FormulaIssue | null;
}

/**
 * Редактор формулы: поле, живая проверка (подсветка символа с ошибкой и сообщение на языке интерфейса),
 * перевод в Excel и справочник полей и функций — клик вставляет их на место курсора.
 */
export function FormulaField({
  value,
  onChange,
  error,
  check,
  checking,
  serverIssue,
}: FormulaFieldProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);

  // После вставки возвращаем фокус и ставим курсор: значение поля управляется формой, поэтому — после перерисовки.
  useEffect(() => {
    const element = input.current;
    if (caret.current === null || !element) return;
    element.focus();
    element.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  const insert = (snippet: string, caretInside: number) => {
    const element = input.current;
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;
    const result = insertSnippet(value, start, end, snippet, caretInside);
    caret.current = result.caret;
    onChange(result.value);
  };

  const issue = serverIssue ?? check?.issue ?? null;
  const ready = value.trim() !== "" && check?.valid === true && serverIssue === null;

  return (
    <div className="flex flex-col gap-3">
      <Field
        label={t("metrics.f_formula")}
        hint={t("metrics.f_formula_hint")}
        error={error ?? (issue ? t("metrics.formula_has_error") : undefined)}
      >
        <Textarea
          ref={input}
          rows={FORMULA_ROWS}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          className="font-mono"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </Field>
      <div aria-live="polite" className="flex flex-col gap-2">
        {issue ? <FormulaIssueView formula={value} issue={issue} /> : null}
        {checking && !issue ? (
          <p className="flex items-center gap-2 text-label text-text-secondary">
            <Spinner />
            {t("metrics.checking")}
          </p>
        ) : null}
        {ready ? (
          <p className="text-label text-text-secondary">
            {t("metrics.formula_ok")}
            {check.excel ? (
              <>
                {" "}
                <span className="text-text-secondary">{t("metrics.excel_hint")}</span>
                <code className="mt-1 block rounded-field bg-surface-2 px-3 py-2 font-mono break-all whitespace-pre-wrap text-ink">
                  {check.excel}
                </code>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
      <FormulaHints onInsert={insert} />
    </div>
  );
}
