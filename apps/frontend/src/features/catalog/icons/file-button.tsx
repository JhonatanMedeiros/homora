import { Input } from '@homora/ui/input';
import { useRef, type ComponentProps, type ReactNode } from 'react';
import { Button } from '@homora/ui/button';

export function FileButton({
  label,
  accept,
  multiple = false,
  disabled,
  variant = 'outline',
  children,
  onFiles,
}: {
  label: string;
  accept: string;
  multiple?: boolean;
  disabled: boolean;
  variant?: ComponentProps<typeof Button>['variant'];
  children?: ReactNode;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
      <Button
        type="button"
        variant={variant}
        className="pointer-coarse:h-11"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {children}
        {label}
      </Button>
    </>
  );
}
