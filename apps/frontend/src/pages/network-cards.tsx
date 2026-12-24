import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { t } from '@/i18n';

/** A view that is not drawn here says why, and points at what does exist. */
function Explained({ view, action }: { view: 'topology'; action: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t(`network.${view}.title`)}
        </CardTitle>
        <CardDescription>{t(`network.${view}.hint`)}</CardDescription>
      </CardHeader>
      <CardContent>{action}</CardContent>
    </Card>
  );
}

export function TopologyCard({ onOpenMap }: { onOpenMap: () => void }) {
  return (
    <Explained
      view="topology"
      action={
        <Button variant="outline" className="pointer-coarse:h-11" onClick={onOpenMap}>
          {t('network.topology.open')}
        </Button>
      }
    />
  );
}
