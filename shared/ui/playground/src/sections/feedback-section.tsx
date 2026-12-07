import { Banner, Button, EmptyState, Skeleton, appIcons, toast } from "../../../src";
import { useLocale } from "../locale-context";
import { Row, Section } from "../section";

export function FeedbackSection() {
  const { t } = useLocale();
  return (
    <Section id="feedback" title={t.feedback}>
      <div className="flex flex-col gap-3">
        <Banner variant="offline">{t.offline}</Banner>
        <Banner
          variant="warning"
          title={t.warnTitle}
          action={
            <Button variant="link" size="sm">
              {t.addPhoto}
            </Button>
          }
        >
          {t.warnText}
        </Banner>
        <Banner variant="error">{t.exportFailed}</Banner>
        <Banner variant="info">{t.saved}</Banner>
      </div>
      <Row>
        <Button variant="secondary" onClick={() => toast.success(t.saved)}>
          {t.showToast}
        </Button>
        <Button variant="secondary" onClick={() => toast.error(t.exportFailed)}>
          {t.exportFailed}
        </Button>
      </Row>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-sku-row w-full" />
      </div>
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t.emptyTitle}
        description={t.emptyText}
        actions={
          <>
            <Button>{t.scan}</Button>
            <Button variant="link">{t.resetSearch}</Button>
          </>
        }
      />
    </Section>
  );
}
