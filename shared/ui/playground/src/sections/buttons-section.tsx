import { useState } from "react";
import { Button, Icon, IconButton, Spinner, appIcons } from "../../../src";
import { useLocale } from "../locale-context";
import { Caption, Row, Section } from "../section";

export function ButtonsSection() {
  const { t } = useLocale();
  const [loading, setLoading] = useState(false);
  const LOADING_DEMO_MS = 1500;

  const simulate = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), LOADING_DEMO_MS);
  };

  return (
    <Section id="buttons" title={t.buttons}>
      <Row>
        <Button>{t.next}</Button>
        <Button variant="secondary">
          <Icon icon={appIcons.camera} />
          {t.photo}
        </Button>
        <Button shape="rect">{t.approve}</Button>
        <Button variant="ghost">{t.edit}</Button>
        <Button variant="link">{t.exportXlsx}</Button>
      </Row>
      <Row>
        <Button size="sm">{t.approve}</Button>
        <Button size="sm" variant="secondary">
          {t.photo}
        </Button>
        <Button disabled>{t.finish}</Button>
        <Button loading={loading} onClick={simulate}>
          {t.finish}
        </Button>
        <Spinner label={t.loading} />
      </Row>
      <Row>
        <IconButton icon={appIcons.edit} label={t.edit} />
        <IconButton icon={appIcons.delete} label={t.delete} variant="destructive" />
        <IconButton icon={appIcons.more} label={t.more} />
        <IconButton icon={appIcons.scan} label={t.scan} variant="secondary" />
        <IconButton icon={appIcons.edit} label={t.edit} size="sm" />
        <IconButton icon={appIcons.delete} label={t.delete} size="sm" variant="destructive" />
      </Row>
      <div className="flex flex-col gap-2">
        <Caption>block</Caption>
        <div className="flex gap-2">
          <Button variant="secondary" size="lg" block>
            {t.photo}
          </Button>
          <Button size="lg" block>
            {t.finish}
          </Button>
        </div>
      </div>
    </Section>
  );
}
