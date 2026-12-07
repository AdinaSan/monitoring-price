import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, toast } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  formulaIssueFromError,
  useCreateMetric,
  useFormulaCheck,
  useUpdateMetric,
} from "@/entities/metric";
import { MetricPreviewPanel } from "@/features/preview-metric";
import { mapFormError, type FormulaIssue, type Metric } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { FormDialog } from "@/shared/ui";
import {
  EMPTY_METRIC,
  METRIC_FIELDS,
  metricSchema,
  metricToValues,
  valuesToCreate,
  valuesToUpdate,
  type MetricFormValues,
} from "../model/metric-schema";
import { FormulaField } from "./FormulaField";
import { MetricFormFields } from "./MetricFormFields";

const FORM_ID = "metric-form";
/** Пауза после последнего символа, прежде чем проверять формулу на сервере. */
const CHECK_DEBOUNCE_MS = 400;

type MetricField = (typeof METRIC_FIELDS)[number];

function isMetricField(value: string): value is MetricField {
  return METRIC_FIELDS.some((field) => field === value);
}

interface MetricDialogProps {
  /** `null` — новая своя метрика. */
  metric: Metric | null;
  onClose: () => void;
}

/**
 * Метрика: названия RU/UZ/EN, формула с живой проверкой и подсказками, формат, знаки, уровень и предпросмотр на волне.
 * Смена формулы создаёт новую версию, уже сохранённые PI хранят прежнюю.
 */
export function MetricDialog({ metric, onClose }: MetricDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const create = useCreateMetric();
  const update = useUpdateMetric();
  const isCreate = metric === null;
  const schema = useMemo(() => metricSchema(t, isCreate), [t, isCreate]);
  const [rootError, setRootError] = useState<string | null>(null);
  const [serverIssue, setServerIssue] = useState<FormulaIssue | null>(null);
  const { register, control, handleSubmit, setError, formState } = useForm<MetricFormValues>({
    resolver: zodResolver(schema),
    defaultValues: metric ? metricToValues(metric) : EMPTY_METRIC,
  });
  const { errors } = formState;
  const [formula, level, format, decimals] = useWatch({
    control,
    name: ["formula", "level", "format", "decimals"],
  });
  const debounced = useDebouncedValue(formula.trim(), CHECK_DEBOUNCE_MS);
  const check = useFormulaCheck(debounced);
  const pending = create.isPending || update.isPending;
  const checking = formula.trim() !== debounced || check.isFetching;
  const formulaValid = check.data?.valid === true && formula.trim() === debounced;
  const formulaChanged = metric !== null && formula.trim() !== metric.formula;
  const decimalsNumber = /^\d+$/.test(decimals) ? Number(decimals) : 0;

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      if (metric)
        await update.mutateAsync({ code: metric.code, body: valuesToUpdate(values, metric) });
      else await create.mutateAsync(valuesToCreate(values));
    } catch (error) {
      const issue = formulaIssueFromError(error);
      if (issue) {
        setServerIssue(issue);
        return;
      }
      const mapped = mapFormError(error, locale, {
        isField: isMetricField,
        invalid: () => t("metrics.invalid_field"),
        byCode: { METRIC_CODE_TAKEN: { field: "code", message: t("metrics.code_taken") } },
      });
      for (const field of METRIC_FIELDS) {
        const message = mapped.fields[field];
        if (message) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
      return;
    }
    toast.success(t("metrics.saved"));
    onClose();
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={metric ? t("metrics.edit_title") : t("metrics.create_title")}
      description={t("metrics.dialog_description")}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={pending}
      size="lg"
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <MetricFormFields
          register={register}
          control={control}
          errors={errors}
          isCreate={isCreate}
          levelFixed={metric?.is_standard === true}
        />
        <Controller
          control={control}
          name="formula"
          render={({ field }) => (
            <FormulaField
              value={field.value}
              onChange={(next) => {
                setServerIssue(null);
                field.onChange(next);
              }}
              error={errors.formula?.message}
              check={formula.trim() === debounced ? check.data : undefined}
              checking={checking}
              serverIssue={serverIssue}
            />
          )}
        />
        <Banner variant="info">
          {formulaChanged ? t("metrics.version_will_bump") : t("metrics.version_help")}
        </Banner>
        <MetricPreviewPanel
          formula={formula.trim()}
          level={level}
          format={format}
          decimals={decimalsNumber}
          formulaValid={formulaValid}
        />
      </form>
    </FormDialog>
  );
}
