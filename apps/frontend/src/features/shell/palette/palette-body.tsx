import { PaletteRoot } from './palette-root';
import type { RowContext } from './palette-rows';
import { PaletteStep } from './palette-step';

export function PaletteBody({
  onPickGroup,
  ...row
}: RowContext & { onPickGroup: (prefix: string) => void }) {
  return row.palette.page ? (
    <PaletteStep {...row} onPickGroup={onPickGroup} />
  ) : (
    <PaletteRoot {...row} />
  );
}
