import type { ComponentProps } from 'react';
import { Link, useInRouterContext, useLocation } from 'react-router';
import { withReturn } from './paths';

/** An underlined link on its own line: tall enough to be tapped on a touch screen. */
export const TEXT_LINK =
  'underline break-words pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center';

type Props = Omit<ComponentProps<'a'>, 'href'> & { to: string };

function RoutedLink({ to, ...props }: Props) {
  const { pathname, search } = useLocation();
  return <Link {...props} to={withReturn(to, `${pathname}${search}`)} />;
}

/** A link into Knowledge that remembers the screen it left. */
export function KnowledgeLink(props: Props) {
  // Incident lists also render on their own, without a router to move within.
  const routed = useInRouterContext();
  if (routed) return <RoutedLink {...props} />;
  const { to, children, ...rest } = props;
  return (
    <a {...rest} href={to}>
      {children}
    </a>
  );
}
