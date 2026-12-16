import { Button } from '@homora/ui/button';
import { normalizeTag, TAG_MAX_LENGTH, TAGS_MAX_PER_SERVICE } from '@homora/shared';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Badge } from '@homora/ui/badge';
import { Input } from '@homora/ui/input';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

type Props = { id: string; value: string[]; onChange: (tags: string[]) => void };

const SPLIT_RE = /[,;\n\r]+/;

/**
 * Tag input with batch paste splitting, duplicate highlight flash, and keyboard chip navigation
 * (ArrowLeft/ArrowRight to move across chips, Backspace/Delete to remove).
 */
export function TagInput({ id, value, onChange }: Props) {
  const [draft, setDraft] = useState('');
  const [flashingTag, setFlashingTag] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    };
  }, []);

  function triggerDuplicateFlash(tag: string) {
    setFlashingTag(tag);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashingTag(null), 900);
  }

  function addMany(rawItems: string[]) {
    const next = [...value];
    let duplicate: string | null = null;
    for (const raw of rawItems) {
      const tag = normalizeTag(raw);
      if (!tag) continue;
      if (next.includes(tag)) {
        duplicate ??= tag;
        continue;
      }
      if (next.length >= TAGS_MAX_PER_SERVICE) break;
      next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
    if (duplicate) triggerDuplicateFlash(duplicate);
  }

  function commit() {
    if (!draft.trim()) {
      setDraft('');
      return;
    }
    addMany(draft.split(SPLIT_RE));
    setDraft('');
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text');
    if (!SPLIT_RE.test(pasted)) return;
    event.preventDefault();
    addMany([...(draft ? [draft] : []), ...pasted.split(SPLIT_RE)]);
    setDraft('');
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    } else if (
      event.key === 'ArrowLeft' &&
      event.currentTarget.selectionStart === 0 &&
      event.currentTarget.selectionEnd === 0 &&
      value.length > 0
    ) {
      event.preventDefault();
      chipRefs.current[value.length - 1]?.focus();
    }
  }

  function onChipKeyDown(index: number, tag: string, event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      chipRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (index < value.length - 1) chipRefs.current[index + 1]?.focus();
      else inputRef.current?.focus();
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      const next = value.filter((item) => item !== tag);
      onChange(next);
      requestAnimationFrame(() => {
        if (next.length === 0) inputRef.current?.focus();
        else chipRefs.current[Math.min(index, next.length - 1)]?.focus();
      });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        ref={inputRef}
        id={id}
        value={draft}
        maxLength={TAG_MAX_LENGTH}
        autoComplete="off"
        disabled={value.length >= TAGS_MAX_PER_SERVICE}
        placeholder={t('form.tagsPlaceholder')}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onInputKeyDown}
        onPaste={onPaste}
        onBlur={commit}
      />
      {flashingTag && (
        <p role="status" className="text-xs text-accent-text">
          {t('form.tagDuplicate', { tag: flashingTag })}
        </p>
      )}
      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {value.map((tag, index) => {
            const flashing = flashingTag === tag;
            return (
              <li key={tag}>
                <Badge
                  variant="secondary"
                  data-flashing={flashing ? 'true' : undefined}
                  className={cn(
                    'gap-1 pr-1 transition-all',
                    flashing && 'bg-primary/15 text-foreground ring-2 ring-primary',
                  )}
                >
                  {tag}
                  <Button
                    ref={(node) => {
                      chipRefs.current[index] = node;
                    }}
                    variant="ghost"
                    type="button"
                    aria-label={t('form.tagRemove', { tag })}
                    className="grid size-4 h-auto place-items-center rounded-sm p-0 font-normal whitespace-normal hover:bg-foreground/10 pointer-coarse:size-6"
                    onKeyDown={(event) => onChipKeyDown(index, tag, event)}
                    onClick={() => onChange(value.filter((item) => item !== tag))}
                  >
                    <X className="size-3" aria-hidden="true" />
                  </Button>
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
