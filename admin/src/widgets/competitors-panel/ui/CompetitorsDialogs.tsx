import { useTranslation } from "react-i18next";
import { useSetChainArchived, useSetStoreArchived } from "@/entities/location";
import { CompetitorFormDialog } from "@/features/add-competitor";
import { ChainDialog, StoreDialog } from "@/features/edit-location";
import { ConfirmAction } from "@/shared/ui";
import type { CompetitorsDialog } from "../model/dialog-state";
import { StoreSheet } from "./StoreSheet";

interface CompetitorsDialogsProps {
  dialog: CompetitorsDialog | null;
  onClose: () => void;
}

/** Окна экрана «Конкуренты»: добавление, карточка маркета, правка и подтверждение архива. */
export function CompetitorsDialogs({ dialog, onClose }: CompetitorsDialogsProps) {
  const { t } = useTranslation();
  const archiveChain = useSetChainArchived();
  const archiveStore = useSetStoreArchived();
  switch (dialog?.kind) {
    case undefined:
      return null;
    case "create":
      return <CompetitorFormDialog competitor={null} onClose={onClose} />;
    case "add_stores":
      return <CompetitorFormDialog competitor={dialog.competitor} onClose={onClose} />;
    case "edit_competitor":
      return <ChainDialog chain={dialog.competitor} onClose={onClose} />;
    case "edit_store":
      return <StoreDialog store={dialog.store} onClose={onClose} />;
    case "open_store":
      return (
        <StoreSheet
          storeId={dialog.store.id}
          pricesDiffer={dialog.pricesDiffer}
          section={dialog.section}
          onClose={onClose}
        />
      );
    case "archive_store":
      return (
        <ConfirmAction
          open
          onClose={onClose}
          title={t("locations.store_archive_title", { name: dialog.store.name })}
          description={t("locations.store_archive_text")}
          confirmLabel={t("settings_common.archive")}
          destructive
          successMessage={t("settings_common.archived_toast")}
          run={() => archiveStore.mutateAsync({ id: dialog.store.id, archived: true })}
        />
      );
    case "archive_competitor":
      return (
        <ConfirmAction
          open
          onClose={onClose}
          title={t("locations.chain_archive_title", { name: dialog.competitor.name })}
          description={t("locations.chain_archive_text", { count: dialog.competitor.stores_count })}
          confirmLabel={t("settings_common.archive")}
          destructive
          successMessage={t("settings_common.archived_toast")}
          run={() => archiveChain.mutateAsync({ id: dialog.competitor.id, archived: true })}
        />
      );
  }
}
