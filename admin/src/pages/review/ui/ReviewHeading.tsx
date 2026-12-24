import { useTranslation } from "react-i18next";
import { HeadingHint, PageTitle } from "@/shared/ui";

/** Заголовок раздела; порядок работы — в подсказке при наведении. */
export function ReviewHeading() {
  const { t } = useTranslation();
  return (
    <HeadingHint
      title={t("review_steps.hint_title")}
      heading={<PageTitle>{t("nav.review")}</PageTitle>}
    >
      <p>{t("review_steps.hint_remarks")}</p>
      <p>{t("review_steps.hint_clean")}</p>
      <p>{t("review_steps.hint_result")}</p>
    </HeadingHint>
  );
}
