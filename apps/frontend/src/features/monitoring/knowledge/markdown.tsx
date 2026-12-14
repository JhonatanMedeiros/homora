import { isValidElement, type ComponentProps, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import { Link } from 'react-router';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n';
import { safeRunbookUrl, type RunbookRef } from './safe-url';

function SafeLink({ href, children }: ComponentProps<'a'>) {
  if (!href) return <span>{children}</span>;
  if (href.startsWith('/')) return <Link to={href}>{children}</Link>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

const textOf = (node: ReactNode): string => {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map((child) => textOf(child)).join('');
  return isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : '';
};

/** Code is only ever shown and copied by a click: nothing here runs it. */
function CodeBlock({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <pre
        tabIndex={0}
        className="max-w-full self-stretch overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs"
      >
        {children}
      </pre>
      <CopyButton
        size="sm"
        text={textOf(children).replace(/\n$/u, '')}
        label={t('knowledge.copyCode')}
      />
    </div>
  );
}

const STYLE =
  'flex min-w-0 flex-col gap-2 text-sm break-words [&_a]:text-accent-text [&_a]:underline [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5';

/** Markdown without raw HTML or images, so nothing remote is ever loaded by opening a text. */
export function SafeMarkdown({
  text,
  references,
}: {
  text: string;
  references: readonly RunbookRef[];
}) {
  return (
    <div className={STYLE}>
      <Markdown
        skipHtml
        disallowedElements={['img']}
        urlTransform={(url) => safeRunbookUrl(url, references)}
        components={{ a: SafeLink, pre: CodeBlock }}
      >
        {text}
      </Markdown>
    </div>
  );
}
