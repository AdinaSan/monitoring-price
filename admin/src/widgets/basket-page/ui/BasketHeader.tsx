import {
  appIcons,
  Banner,
  Button,
  cn,
  Icon,
  ResponsiveMenu,
  IconButton,
  type MenuEntry,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  BasketKindTag,
  BasketStateTag,
  repeatTerms,
  useSetBasketArchived,
} from "@/entities/basket";
import { BasketDialog } from "@/features/edit-basket";
import type { Basket } from "@/shared/api";
import { basketImportPath, ROUTES } from "@/shared/config/routes";
import { BackLink, ConfirmAction, HeadingHint, PageTitle } from "@/shared/ui";

interface BasketHeaderProps {
  basket: Basket;
  canManage: boolean;
}

/** Шапка корзины: название, код, тип, состояние и повтор; «Загрузить новую версию» у корзины из файла; меню (изменить, архив / вернуть). */
export function BasketHeader({ basket, canManage }: BasketHeaderProps) {
  const { t } = useTranslation();
  const archived = basket.archived_at !== null;
  const withUpload = canManage && !archived && basket.composition === "file";
  const setArchived = useSetBasketArchived();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const items: MenuEntry[] = [
    { id: "edit", label: t("baskets.edit"), icon: appIcons.edit, onSelect: () => setEditing(true) },
    { type: "separator", id: "sep" },
    archived
      ? {
          id: "restore",
          label: t("settings_common.restore"),
          icon: appIcons.refresh,
          onSelect: () => setConfirming(true),
        }
      : {
          id: "archive",
          label: t("settings_common.archive"),
          icon: appIcons.delete,
          destructive: true,
          onSelect: () => setConfirming(true),
        },
  ];

  return (
    <header className="flex flex-col gap-4">
      <BackLink to={ROUTES.settingsBaskets}>{t("baskets.back")}</BackLink>
      <div className={cn("flex items-start justify-between gap-3", withUpload && "flex-wrap")}>
        <div className="flex min-w-0 flex-col gap-2">
          <HeadingHint
            title={t("baskets.rule_title")}
            heading={<PageTitle size="sub">{basket.name}</PageTitle>}
          >
            <p>{t("baskets.rule_next_wave")}</p>
          </HeadingHint>
          <div className="flex flex-wrap items-center gap-2 text-body text-text-secondary">
            <span className="tnum">{basket.code}</span>
            <BasketKindTag basket={basket} />
            <BasketStateTag basket={basket} />
            {basket.schedule ? (
              <span>{repeatTerms(basket.kind, basket.schedule.frequency, t)}</span>
            ) : null}
          </div>
          {basket.description ? (
            <p className="max-w-prose text-body text-text-secondary">{basket.description}</p>
          ) : null}
        </div>
        {canManage ? (
          <div className="flex items-center gap-2">
            {withUpload ? (
              <Button asChild>
                <Link to={basketImportPath(basket.id)}>
                  <Icon icon={appIcons.upload} />
                  {t("baskets.upload_version")}
                </Link>
              </Button>
            ) : null}
            <ResponsiveMenu
              title={basket.name}
              aria-label={`${t("settings_common.actions")}: ${basket.name}`}
              items={items}
              align="end"
              trigger={
                <IconButton
                  icon={appIcons.more}
                  label={`${t("settings_common.actions")}: ${basket.name}`}
                />
              }
            />
          </div>
        ) : null}
      </div>
      {archived ? <Banner variant="warning">{t("baskets.archived_banner")}</Banner> : null}
      {canManage ? null : <Banner variant="info">{t("baskets.read_only")}</Banner>}
      <BasketDialog basket={basket} open={editing} onOpenChange={setEditing} />
      <ConfirmAction
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t(archived ? "baskets.restore_title" : "baskets.archive_title", {
          name: basket.name,
        })}
        description={t(archived ? "baskets.restore_text" : "baskets.archive_text")}
        confirmLabel={t(archived ? "settings_common.restore" : "settings_common.archive")}
        destructive={!archived}
        successMessage={t(
          archived ? "settings_common.restored_toast" : "settings_common.archived_toast",
        )}
        run={() => setArchived.mutateAsync({ id: basket.id, archived: !archived })}
      />
    </header>
  );
}
