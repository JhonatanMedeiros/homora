import {
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  IMAGE_POSITIONS,
  type ImagePosition,
  type LibraryEntry,
  type WallpaperChoice,
} from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t, type MessageKey } from '@/i18n';
import { wallpaperUrl } from '../appearance-tokens';
import { entryName } from './names';

const DIMS = Array.from(
  { length: IMAGE_DIM_MAX / IMAGE_DIM_STEP + 1 },
  (_, index) => index * IMAGE_DIM_STEP,
);

/** One picture of a schedule: which, how it is placed and how much it fades. */
export function ChoiceFields({
  name,
  choice,
  library,
  unreadable,
  onChange,
}: {
  /** Says which picture these are, for the names of the controls. */
  name: string;
  choice: WallpaperChoice;
  library: readonly LibraryEntry[];
  unreadable: boolean;
  onChange: (choice: WallpaperChoice) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <img
        src={wallpaperUrl(choice.asset)}
        alt=""
        className="h-10 w-16 shrink-0 rounded-md border object-cover"
      />
      <FormSelect
        aria-label={t('wallpapers.picture', { name })}
        className="w-auto min-w-40 flex-1"
        value={choice.asset}
        onChange={(event) => onChange({ ...choice, asset: event.target.value })}
      >
        {library.map((entry) => (
          <FormSelectOption key={entry.id} value={entry.id}>
            {entryName(library, entry.id)}
          </FormSelectOption>
        ))}
      </FormSelect>
      <FormSelect
        aria-label={t('wallpapers.position', { name })}
        className="w-auto min-w-36 flex-1 sm:flex-none"
        value={choice.position}
        onChange={(event) => onChange({ ...choice, position: event.target.value as ImagePosition })}
      >
        {IMAGE_POSITIONS.map((position) => (
          <FormSelectOption key={position} value={position}>
            {t(`appearance.imagePosition.${position}` as MessageKey)}
          </FormSelectOption>
        ))}
      </FormSelect>
      <FormSelect
        aria-label={t('wallpapers.dim', { name })}
        className="w-auto min-w-36 flex-1 sm:flex-none"
        value={choice.dim}
        onChange={(event) => onChange({ ...choice, dim: Number(event.target.value) })}
      >
        {DIMS.map((dim) => (
          <FormSelectOption key={dim} value={dim}>
            {t('wallpapers.dimValue', { value: dim })}
          </FormSelectOption>
        ))}
      </FormSelect>
      {unreadable && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {t('wallpapers.unreadable', { name })}
        </p>
      )}
    </div>
  );
}
