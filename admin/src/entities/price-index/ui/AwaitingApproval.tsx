import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCanOpen } from "@/entities/link";
import { reviewPath, ROUTES } from "@/shared/config/routes";

interface AwaitingApprovalProps {
  title: string;
  /** Сбор, который ждёт утверждения: ссылка откроет его в «Проверке». */
  waveId?: string;
}

/** Официального PI ещё нет, потому что в сборе не утверждён ни один маркет: почему пусто и куда идти. */
export function AwaitingApproval({ title, waveId }: AwaitingApprovalProps) {
  const { t } = useTranslation();
  const canReview = useCanOpen(ROUTES.review);
  return (
    <EmptyState
      icon={appIcons.time}
      title={title}
      description={t("indexes.awaiting_text")}
      actions={
        canReview ? (
          <Button asChild variant="secondary">
            <Link to={waveId ? reviewPath(waveId) : ROUTES.review}>
              {t("indexes.awaiting_action")}
            </Link>
          </Button>
        ) : null
      }
    />
  );
}
