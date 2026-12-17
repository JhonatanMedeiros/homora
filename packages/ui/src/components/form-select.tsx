import {
  Children,
  Fragment,
  createContext,
  isValidElement,
  useContext,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@homora/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@homora/ui/select';

const OPTION_PREFIX = 'homora-option:';
const DEFAULT_SEARCH_THRESHOLD = 8;

type FormSelectLabels = {
  searchPlaceholder: string;
  emptyLabel: string;
};

const DEFAULT_LABELS: FormSelectLabels = {
  searchPlaceholder: 'Search...',
  emptyLabel: 'No results found.',
};

const FormSelectLabelsContext = createContext<FormSelectLabels>(DEFAULT_LABELS);

/** Supplies default localized search labels for every searchable FormSelect below it. */
export function FormSelectLabelsProvider({
  searchPlaceholder,
  emptyLabel,
  children,
}: FormSelectLabels & { children: ReactNode }) {
  const labels = useMemo(
    () => ({ searchPlaceholder, emptyLabel }),
    [searchPlaceholder, emptyLabel],
  );
  return (
    <FormSelectLabelsContext.Provider value={labels}>{children}</FormSelectLabelsContext.Provider>
  );
}

function encodeOption(value: string | number) {
  return `${OPTION_PREFIX}${value}`;
}

function fold(text: string) {
  return text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();
}

function filterOption(_value: string, search: string, keywords?: string[]) {
  const needle = fold(search.trim());
  if (!needle) return 1;
  const haystack = fold((keywords ?? []).join(' '));
  if (haystack.startsWith(needle)) return 2;
  return haystack.includes(needle) ? 1 : 0;
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map((item) => extractText(item)).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return extractText(node.props.children);
  return '';
}

type ParsedOption = {
  value: string;
  encoded: string;
  label: string;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  lang?: string;
};

type FormSelectOptionProps = Omit<ComponentProps<typeof SelectItem>, 'value'> & {
  value: string | number;
};

/** Select option API that keeps raw HTML option elements out of product components. */
export function FormSelectOption({ value, ...props }: FormSelectOptionProps) {
  return <SelectItem value={encodeOption(value)} {...props} />;
}

function collectOptions(children: ReactNode): {
  options: ParsedOption[];
  hasUnsupported: boolean;
} {
  const options: ParsedOption[] = [];
  let hasUnsupported = false;

  const visit = (node: ReactNode) => {
    Children.forEach(node, (child) => {
      if (child === null || child === undefined || typeof child === 'boolean') return;
      if (!isValidElement(child)) {
        if (typeof child === 'string' && child.trim() === '') return;
        hasUnsupported = true;
        return;
      }
      if (child.type === Fragment) {
        visit((child.props as { children?: ReactNode }).children);
        return;
      }
      if (child.type === FormSelectOption) {
        const props = child.props as FormSelectOptionProps;
        const rawValue = String(props.value);
        options.push({
          value: rawValue,
          encoded: encodeOption(rawValue),
          label: extractText(props.children),
          children: props.children,
          disabled: props.disabled,
          className: props.className,
          lang: props.lang,
        });
        return;
      }
      if (child.type === SelectItem) {
        const props = child.props as ComponentProps<typeof SelectItem>;
        const rawValue = props.value.startsWith(OPTION_PREFIX)
          ? props.value.slice(OPTION_PREFIX.length)
          : props.value;
        options.push({
          value: rawValue,
          encoded: encodeOption(rawValue),
          label: extractText(props.children),
          children: props.children,
          disabled: props.disabled,
          className: props.className,
          lang: props.lang,
        });
        return;
      }
      hasUnsupported = true;
    });
  };

  visit(children);
  return { options, hasUnsupported };
}

type Props = {
  id?: string;
  className?: string;
  children: ReactNode;
  value: string | number;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  'aria-label'?: string;
  /**
   * Controls the inline search field inside the dropdown.
   * Defaults to `'auto'`, enabling search when there are at least 8 options.
   */
  searchable?: boolean | 'auto';
  searchPlaceholder?: string;
  emptyLabel?: string;
  onChange: (event: { target: { value: string } }) => void;
};

const TRIGGER_CLASSES = 'h-10 w-full bg-card text-base pointer-coarse:h-11 md:text-sm';

type SearchableProps = Omit<Props, 'children' | 'searchable' | 'value'> & {
  options: ParsedOption[];
  selectedValue: string;
  searchPlaceholder: string;
  emptyLabel: string;
};

function SearchableFormSelect({
  id,
  className,
  options,
  selectedValue,
  placeholder,
  disabled,
  required,
  name,
  'aria-label': ariaLabel,
  searchPlaceholder,
  emptyLabel,
  onChange,
}: SearchableProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((option) => option.value === selectedValue);

  const choose = (nextValue: string) => {
    setOpen(false);
    setQuery('');
    onChange({ target: { value: nextValue } });
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={selectedValue} disabled={disabled} />}
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery('');
        }}
      >
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-required={required || undefined}
            aria-label={ariaLabel}
            disabled={disabled}
            data-slot="select-trigger"
            data-placeholder={selected ? undefined : ''}
            onKeyDown={(event) => {
              if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                event.preventDefault();
                setOpen(true);
              }
            }}
            className={cn(
              "flex w-fit items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-2 text-left text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[placeholder]:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
              TRIGGER_CLASSES,
              className,
            )}
          >
            <span data-slot="select-value" className="min-w-0 flex-1 truncate">
              {selected ? selected.children : placeholder}
            </span>
            <ChevronDownIcon className="size-4 opacity-50" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) min-w-48 max-w-[90vw] p-0"
        >
          <Command defaultValue={selected?.encoded} filter={filterOption}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
            <CommandList className="max-h-64">
              <CommandEmpty>{emptyLabel}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.encoded}
                    value={option.encoded}
                    keywords={[option.label]}
                    disabled={option.disabled}
                    lang={option.lang}
                    onSelect={() => choose(option.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !option.disabled) {
                        event.preventDefault();
                        event.stopPropagation();
                        choose(option.value);
                      }
                    }}
                    className={cn('relative pr-8 pl-2 pointer-coarse:min-h-11', option.className)}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.children}</span>
                    {option.value === selectedValue && (
                      <CheckIcon className="absolute right-2 size-4" aria-hidden="true" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  );
}

/** Select control composed from the project's shadcn primitives. */
export function FormSelect({
  id,
  className,
  children,
  value,
  placeholder,
  disabled,
  required,
  name,
  'aria-label': ariaLabel,
  searchable = 'auto',
  searchPlaceholder,
  emptyLabel,
  onChange,
}: Props) {
  const defaultLabels = useContext(FormSelectLabelsContext);
  const selectedValue = String(value);
  const parsed = useMemo(() => collectOptions(children), [children]);
  const useSearch =
    searchable === true ||
    (searchable === 'auto' &&
      !parsed.hasUnsupported &&
      parsed.options.length >= DEFAULT_SEARCH_THRESHOLD);

  if (useSearch) {
    return (
      <SearchableFormSelect
        id={id}
        className={className}
        options={parsed.options}
        selectedValue={selectedValue}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        name={name}
        aria-label={ariaLabel}
        searchPlaceholder={searchPlaceholder ?? defaultLabels.searchPlaceholder}
        emptyLabel={emptyLabel ?? defaultLabels.emptyLabel}
        onChange={onChange}
      />
    );
  }

  const hasEmptyOption = parsed.options.some((option) => option.value === '');
  const radixValue =
    selectedValue === '' && placeholder && !hasEmptyOption ? '' : encodeOption(value);

  return (
    <Select
      name={name}
      required={required}
      disabled={disabled}
      value={radixValue}
      onValueChange={(itemValue) => {
        if (itemValue.startsWith(OPTION_PREFIX)) {
          onChange({ target: { value: itemValue.slice(OPTION_PREFIX.length) } });
        }
      }}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn(TRIGGER_CLASSES, className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>{children}</SelectGroup>
      </SelectContent>
    </Select>
  );
}
