import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { toolsPath } from './registry';

type Props = {
  title: string;
  description: string;
  example: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  onClear: () => void;
};

/** The shared frame: what the tool does, that it stays local, an example, and the work area. */
export function ToolScreen({ title, description, example, actions, children, onClear }: Props) {
  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to={toolsPath}>{t('tools.back')}</Link>
            </Button>
            {actions}
            <Button type="button" variant="outline" onClick={onClear}>
              {t('tools.clear')}
            </Button>
          </>
        }
      />
      <p
        role="note"
        className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
      >
        {t('tools.localNotice')}
      </p>
      <div className="rounded-lg border bg-card px-3 py-2 text-sm">
        <p className="font-medium">{t('tools.example')}</p>
        <div className="mt-1 text-muted-foreground">{example}</div>
      </div>
      {children}
    </section>
  );
}
