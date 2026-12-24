import { appIcons, Banner, Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCanOpen } from "@/entities/link";
import { ROUTES } from "@/shared/config/routes";
import { outcomeText } from "../model/outcome-text";
import type { MarketReview } from "../model/use-market-review";

interface OutcomeNoteProps {
  review: MarketReview;
  onRemarks: () => void;
  onClean: (openList: boolean) => void;
}

/** Куда идти после маркета: выгрузка и индексы (только те, что сотруднику открыты). */
function NextLinks() {
  const { t } = useTranslation();
  const links = [
    { to: ROUTES.export, label: t("review_screen.open_export"), shown: useCanOpen(ROUTES.export) },
    {
      to: ROUTES.indexes,
      label: t("review_screen.open_indexes"),
      shown: useCanOpen(ROUTES.indexes),
    },
  ];
  return (
    <span className="flex flex-wrap gap-x-4">
      {links
        .filter((link) => link.shown)
        .map((link) => (
          <Button key={link.to} asChild variant="link">
            <Link to={link.to}>{link.label}</Link>
          </Button>
        ))}
    </span>
  );
}

/** Чем закончить маркет: готово и что дальше, можно передать или утвердить, либо что мешает и что сделать. */
export function OutcomeNote({ review, onRemarks, onClean }: OutcomeNoteProps) {
  const { t } = useTranslation();
  const { outcome, store, rows } = review;
  const text = outcomeText(outcome, store, t);
  switch (outcome.kind) {
    case "approved":
    case "sent":
      return (
        <Banner
          icon={appIcons.success}
          title={t(`review_screen.${outcome.kind}_done`)}
          action={<NextLinks />}
        >
          {text}
        </Banner>
      );
    case "approve":
    case "send":
      return <p className="text-item">{text}</p>;
    case "remarks":
      return (
        <Banner
          action={
            <Button variant="link" onClick={onRemarks}>
              {t("review_steps.go_remarks")}
            </Button>
          }
        >
          {text}
        </Banner>
      );
    case "clean":
      return (
        <Banner
          action={
            <Button variant="link" onClick={() => onClean(false)}>
              {t("review_steps.go_clean")}
            </Button>
          }
        >
          {text}
        </Banner>
      );
    case "rework":
      return (
        <Banner
          icon={appIcons.time}
          action={
            <Button variant="link" onClick={onRemarks}>
              {t("review_steps.go_remarks")}
            </Button>
          }
        >
          {text}
          {outcome.closed ? null : <span>{t("review_steps.out_rework_how")}</span>}
        </Banner>
      );
    case "not_marked": {
      // Вернуть можно только отмеченную строку: нет ни одной — и открыть маркет оператору нечем.
      const returnable = !outcome.closed && rows.clean.length + rows.remarks.length > 0;
      return (
        <Banner
          icon={appIcons.time}
          action={
            returnable ? (
              <Button
                variant="link"
                onClick={() => (rows.clean.length > 0 ? onClean(true) : onRemarks())}
              >
                {t("review_steps.pick_to_return")}
              </Button>
            ) : null
          }
        >
          {text}
          {returnable ? <span>{t("review_steps.out_not_marked_how")}</span> : null}
        </Banner>
      );
    }
    case "four_eyes":
    case "not_collected":
    case "view_only":
    case "collecting":
      return <Banner icon={appIcons.time}>{text}</Banner>;
  }
}
