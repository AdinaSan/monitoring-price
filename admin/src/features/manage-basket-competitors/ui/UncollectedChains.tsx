import { Banner, Button, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useAddCompetitors } from "@/entities/basket";
import { describeError, type Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

/** Маркеты привязаны, а их сетей нет в конкурентах — заданий по ним не будет; сети добавляются одной кнопкой. */
export function UncollectedChains({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const add = useAddCompetitors(basket.id);
  const chains = basket.uncollected_chains;
  if (chains.length === 0) return null;
  const names = chains.map((chain) => chain.name).join(", ");

  return (
    <Banner
      variant="warning"
      title={t("baskets.uncollected_title")}
      action={
        <Button
          variant="secondary"
          size="sm"
          className="my-2"
          loading={add.isPending}
          onClick={() =>
            add.mutate(
              chains.map((chain) => chain.id),
              {
                onSuccess: () => toast.success(t("baskets.competitor_added")),
                onError: (error) => toast.error(describeError(error, locale)),
              },
            )
          }
        >
          {t("baskets.uncollected_add")}
        </Button>
      }
    >
      {t("baskets.uncollected_text", { names })}
    </Banner>
  );
}
