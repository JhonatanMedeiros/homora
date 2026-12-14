import { useState } from 'react';
import { Upload } from 'lucide-react';
import { ICON_BATCH_MAX, type IconCandidate, type IconFile, type IconView } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import { initialChoices, nameProblem, type Choice } from './batch-choices';
import { FileButton } from './file-button';
import { IconCandidateRow } from './icon-candidate';
import { ICON_PACK_ACCEPT, readIconFiles } from './icon-files';
import type { IconLibraryState } from './use-icon-library';

type Batch = { files: IconFile[]; candidates: IconCandidate[]; choices: Map<string, Choice> };

/** Chooses files or a pack, shows what each would become, and applies the confirmed ones. */
export function IconBatch({ library }: { library: IconLibraryState }) {
  const [batch, setBatch] = useState<Batch | null>(null);
  const icons: IconView[] = library.icons ?? [];

  async function pick(chosen: File[]) {
    const files = await readIconFiles(chosen);
    if (!files) return library.fail(t('apiError.icon-batch-too-large'));
    const candidates = await library.inspect(files);
    if (candidates) setBatch({ files, candidates, choices: initialChoices(candidates) });
  }

  if (!batch)
    return (
      <div className="flex flex-col gap-1">
        <div className="self-start">
          <FileButton
            label={t('iconLibrary.upload')}
            accept={ICON_PACK_ACCEPT}
            multiple
            disabled={library.busy || !library.icons}
            variant="default"
            onFiles={(files) => void pick(files)}
          >
            {library.busy ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Upload data-icon="inline-start" />
            )}
          </FileButton>
        </div>
        <p className="text-xs text-muted-foreground">
          {t('iconLibrary.uploadHint', { count: ICON_BATCH_MAX })}
        </p>
      </div>
    );

  const { files, candidates, choices } = batch;
  const chosen = candidates.filter((item) => choices.get(item.key)?.chosen);
  const blocked = candidates.some((item) => nameProblem(item, choices, candidates, icons));

  async function add() {
    const done = await library.add(
      files,
      chosen.map((item) => ({
        key: item.key,
        name: item.existing?.name ?? choices.get(item.key)!.name.trim(),
      })),
    );
    if (done) setBatch(null);
  }

  return (
    <section aria-label={t('iconLibrary.review')} className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{t('iconLibrary.review')}</h3>
      {candidates.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('iconLibrary.nothing')}</p>
      )}
      <ul className="flex flex-col gap-2">
        {candidates.map((candidate) => (
          <IconCandidateRow
            key={candidate.key}
            candidate={candidate}
            choice={choices.get(candidate.key)!}
            problem={nameProblem(candidate, choices, candidates, icons)}
            onChange={(choice) =>
              setBatch({ ...batch, choices: new Map(choices).set(candidate.key, choice) })
            }
          />
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          onClick={() => {
            library.clearError();
            setBatch(null);
          }}
        >
          {t('iconLibrary.discard')}
        </Button>
        <Button
          type="button"
          className="pointer-coarse:h-11"
          disabled={library.busy || chosen.length === 0 || blocked}
          onClick={() => void add()}
        >
          {library.busy && <Spinner data-icon="inline-start" />}
          {t('iconLibrary.add', { count: chosen.length })}
        </Button>
      </div>
    </section>
  );
}
