import { useTranslation } from "react-i18next";
import { ROW_FORM_ERROR } from "../model/row-form-schema";

/** Ключ ошибки формы → текст на языке интерфейса. */
export function useErrorText(): (message: string | undefined) => string | undefined {
  const { t } = useTranslation();
  return (message) => {
    switch (message) {
      case undefined:
        return undefined;
      case ROW_FORM_ERROR.AVAILABILITY_REQUIRED:
        return t("app.card.errors.availability_required");
      case ROW_FORM_ERROR.SHELF_REQUIRED:
        return t("app.card.errors.shelf_required");
      case ROW_FORM_ERROR.REGULAR_BELOW_SHELF:
        return t("app.card.errors.regular_below_shelf");
      case ROW_FORM_ERROR.COMMENT_TOO_LONG:
        return t("app.card.errors.comment_too_long");
      case ROW_FORM_ERROR.ANALOG_BRAND_REQUIRED:
        return t("app.card.errors.analog_brand_required");
      case ROW_FORM_ERROR.ANALOG_PACK_REQUIRED:
        return t("app.card.errors.analog_pack_required");
      case ROW_FORM_ERROR.BAZAAR_RANGE_REQUIRED:
        return t("app.card.errors.bazaar_range_required");
      case ROW_FORM_ERROR.BAZAAR_MIN_ABOVE_MAX:
        return t("app.card.errors.bazaar_min_above_max");
      case ROW_FORM_ERROR.CARD_ABOVE_SHELF:
        return t("app.card.errors.card_above_shelf");
      default:
        return t("app.card.errors.generic");
    }
  };
}
