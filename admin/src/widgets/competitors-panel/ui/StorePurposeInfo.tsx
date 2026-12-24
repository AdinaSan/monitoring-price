import { Button, StatusTag, toast, type StatusTagStatus } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useSetStoreRole } from "@/entities/location";
import { describeError, type Competitor, type Store } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag } from "@/shared/ui";
import { canMakePrimary, storePurpose, type StorePurpose } from "../model/store-status";

const PURPOSE_TAG = {
  primary: "checked",
  reserve: "unchecked",
  reserve_full: "unchecked",
  separate: "in-progress",
} as const satisfies Record<StorePurpose, StatusTagStatus>;

interface StorePurposeInfoProps {
  competitor: Competitor;
  store: Store;
  canManage: boolean;
}

/** Что делает маркет простыми словами и «Сделать основным» у запасного; у базара — с каким магазином сравниваем. */
export function StorePurposeInfo({ competitor, store, canManage }: StorePurposeInfoProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const setRole = useSetStoreRole();
  const purpose = storePurpose(competitor, store);
  const isBazaar = competitor.kind === "bazaar";
  const makePrimary = async () => {
    try {
      await setRole.mutateAsync({ id: store.id, body: { role: "primary" } });
      toast.success(t("competitors.made_primary", { name: store.name }));
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  if (store.archived_at !== null) return <ArchivedTag />;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {isBazaar && purpose === "primary" ? null : (
        <StatusTag status={PURPOSE_TAG[purpose]} icon={false}>
          {t(`competitors.status_${purpose}`)}
        </StatusTag>
      )}
      {isBazaar ? (
        <span className="text-body text-text-secondary">
          {store.our_store
            ? t("competitors.compare_with", { store: store.our_store.name })
            : t("competitors.compare_none")}
        </span>
      ) : null}
      {canManage && canMakePrimary(competitor, store) ? (
        <Button
          variant="link"
          loading={setRole.isPending}
          aria-label={t("competitors.make_primary_label", { name: store.name })}
          onClick={() => void makePrimary()}
        >
          {t("competitors.make_primary")}
        </Button>
      ) : null}
    </div>
  );
}
