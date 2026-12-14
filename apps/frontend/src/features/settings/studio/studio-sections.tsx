import { useState, type ReactNode } from 'react';
import { t } from '@/i18n';
import { Segmented } from '../segmented';
import { ThemeCatalog } from '../themes/theme-catalog';
import { StudioBody } from './studio-body';
import { StudioFooter } from './studio-footer';
import type { Studio } from './use-studio';

type Section = 'editor' | 'catalog';

type Props = {
  studio: Studio;
  page: ReactNode;
  /** Runs an action that would replace the draft, after asking when there are changes. */
  guard: (action: () => void) => void;
};

/** The editor and the theme catalog, one at a time. The draft stays while switching. */
export function StudioSections({ studio, page, guard }: Props) {
  const [section, setSection] = useState<Section>('editor');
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
      {section === 'editor' ? (
        <>
          <StudioBody studio={studio} page={page} />
          <StudioFooter studio={studio} />
        </>
      ) : (
        <ThemeCatalog studio={studio} onEdit={edit} guard={guard} />
      )}
    </>
  );
}
