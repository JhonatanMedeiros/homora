import { useState, type ReactNode } from 'react';
import { t } from '@/i18n';
import { usePages } from '@/features/workspace/home-pages/use-pages';
import { Segmented } from '../segmented';
import { ThemeCatalog } from '../themes/theme-catalog';
import { StudioBlockedPages } from './studio-blocked-pages';
import { StudioBody } from './studio-body';
import { pageTarget } from './studio-draft';
import { StudioFooter } from './studio-footer';
import type { Studio } from './use-studio';

type Section = 'editor' | 'catalog';

type Props = {
  studio: Studio;
  renderPage: (pageId: number | null) => ReactNode;
  /** Runs an action that would replace the draft, after asking when there are changes. */
  guard: (action: () => void) => void;
};

/** The editor and the theme catalog, one at a time. The draft stays while switching. */
export function StudioSections({ studio, renderPage, guard }: Props) {
  const [section, setSection] = useState<Section>('editor');
  const { pages } = usePages();
  const edit = (id: string) => {
    const open = () => {
      studio.open(id);
      setSection('editor');
    };
    // Going back to the look already open keeps its draft.
    if (id === studio.target) setSection('editor');
    else guard(open);
  };
  return (
    <>
      <div className="px-4 pt-3">
        <Segmented<Section>
          label={t('themes.view')}
          value={section}
          onChange={setSection}
          options={[
            { value: 'editor', label: t('themes.view.editor') },
            { value: 'catalog', label: t('themes.view.catalog') },
          ]}
        />
      </div>
      <StudioBlockedPages studio={studio} pages={pages} onEdit={(id) => edit(pageTarget(id))} />
      {section === 'editor' ? (
        <>
          <StudioBody studio={studio} renderPage={renderPage} pages={pages} guard={guard} />
          <StudioFooter studio={studio} />
        </>
      ) : (
        <ThemeCatalog studio={studio} pages={pages} onEdit={edit} guard={guard} />
      )}
    </>
  );
}
