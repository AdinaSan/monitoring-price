import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BasketLink, MarketReviewLink, OperatorLink } from "@/entities/link";
import { useLocale } from "@/shared/i18n";
import { dateTime } from "@/shared/lib/format-values";
import type { ViewerPhoto } from "../model/viewer-photo";

/** Кто снял, где, для какой корзины и когда; имена ведут на свои экраны, неизвестное не показываем. */
export function PhotoFacts({ photo }: { photo: ViewerPhoto }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const facts: { label: string; value: ReactNode }[] = [];
  if (photo.operator) {
    facts.push({
      label: t("photos_screen.viewer_operator"),
      value: <OperatorLink operator={photo.operator} />,
    });
  }
  facts.push({
    label: t("nav.store"),
    value: photo.market ? (
      <MarketReviewLink {...photo.market}>{photo.storeName}</MarketReviewLink>
    ) : (
      photo.storeName
    ),
  });
  if (photo.basket) {
    facts.push({
      label: t("photos_screen.filter_basket"),
      value: <BasketLink basketId={photo.basket.id}>{photo.basket.code}</BasketLink>,
    });
  }
  if (photo.shotAt !== null) {
    facts.push({
      label: t("photos_screen.viewer_taken"),
      value: <span className="tnum">{dateTime(photo.shotAt, locale)}</span>,
    });
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-body">
      {facts.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-text-secondary">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
