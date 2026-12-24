import { toast } from "@pm/ui";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useSetupBasket } from "@/entities/basket";
import { useGoodsCounts } from "@/features/basket-goods";
import { describeError } from "@/shared/api";
import { basketPath, ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import { planOf, type Directory } from "./plan";
import { setupRequest } from "./request";
import { stepOfError } from "./server-errors";
import { wizardSummary } from "./summary";
import { wizardProblems } from "./validate";
import { EMPTY_WIZARD, STEPS, type Step } from "./wizard-state";

const LAST_STEP: Step = "when";

/** Состояние мастера: заполненное, текущий шаг, на каких шагах уже показываем ошибки, отправка. */
export function useWizard(directory: Directory) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const setup = useSetupBasket();
  const [state, setState] = useState(EMPTY_WIZARD);
  const [step, setStep] = useState<Step>("what");
  const [tried, setTried] = useState<ReadonlySet<Step>>(new Set());
  const [serverError, setServerError] = useState<string | null>(null);
  /** Сохранено: уход со страницы больше ничего не теряет. */
  const saved = useRef(false);
  const counts = useGoodsCounts(state.kind, state.goods);
  const plan = useMemo(() => planOf(state, directory), [state, directory]);
  const problems = wizardProblems(state, { plan, counts, t, locale });
  const summary = wizardSummary(state, { plan, counts, t, locale });
  const index = STEPS.indexOf(step);
  const ready = STEPS.every((item) => problems[item].length === 0);
  const isLast = step === LAST_STEP;

  const goTo = (next: Step) => {
    // Уход с шага — тоже попытка его закончить: в «Итоге» видно, чего там не хватает.
    setTried((current) => new Set([...current, step]));
    setStep(next);
  };

  const send = async (active: boolean) => {
    setServerError(null);
    try {
      const basket = await setup.mutateAsync(setupRequest(state, plan, active, t));
      saved.current = true;
      toast.success(
        active
          ? t("basket_wizard.launched_toast", { date: shortDate(state.dates.start, locale) })
          : t("basket_wizard.draft_toast"),
      );
      void navigate(basketPath(basket.id));
    } catch (error) {
      setServerError(describeError(error, locale));
      setStep(stepOfError(error) ?? step);
    }
  };

  return {
    state,
    update: setState,
    step,
    isLast,
    plan,
    counts,
    problems,
    summary,
    tried,
    ready,
    serverError,
    pending: setup.isPending,
    goTo,
    back: index > 0 ? () => goTo(STEPS[index - 1] ?? step) : null,
    next: () => {
      if (problems[step].length > 0) setTried((current) => new Set([...current, step]));
      else goTo(STEPS[index + 1] ?? step);
    },
    launch: () => void send(true),
    /** Без названия черновик не сохранить: уходим к списку, а о потере спросит `LeaveGuard`. */
    saveDraft: () => {
      if (state.name.trim() === "") void navigate(ROUTES.settingsBaskets);
      else void send(false);
    },
    hasUnsaved: () => state !== EMPTY_WIZARD && !saved.current,
  };
}

export type Wizard = ReturnType<typeof useWizard>;
