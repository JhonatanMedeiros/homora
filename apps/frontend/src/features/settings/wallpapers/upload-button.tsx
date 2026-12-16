import { Input } from '@homora/ui/input';
import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';

export function UploadButton({
  disabled,
  uploading,
  onUpload,
}: {
  disabled: boolean;
  uploading: boolean;
  onUpload: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={t('wallpapers.upload')}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onUpload(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="self-start pointer-coarse:h-11"
        disabled={uploading || disabled}
        onClick={() => input.current?.click()}
      >
        {uploading ? <Spinner data-icon="inline-start" /> : <Upload data-icon="inline-start" />}
        {t('wallpapers.upload')}
      </Button>
    </>
  );
}
