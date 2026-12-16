import { Link } from 'react-router';
import {
  Braces,
  CalendarClock,
  Clock,
  FileCode2,
  HardDrive,
  Layers,
  Network,
  QrCode,
  Regex,
  Star,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { toolPath, type ToolEntry } from './registry';
import type { useFavorites } from './use-favorites';

const TOOL_ICONS: Record<string, LucideIcon> = {
  cidr: Network,
  storage: HardDrive,
  cron: CalendarClock,
  timestamp: Clock,
  json: Braces,
  yaml: FileCode2,
  regex: Regex,
  compose: Layers,
  qr: QrCode,
};

export function ToolGroup({
  heading,
  tools,
  favorites,
}: {
  heading?: string;
  tools: readonly (ToolEntry & { title: string; description: string })[];
  favorites: ReturnType<typeof useFavorites>;
}) {
  return (
    <div className="flex flex-col gap-3">
      {heading ? <h2 className="text-base font-semibold">{heading}</h2> : null}
      <ul className="motion-stagger grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => {
          const favorite = favorites.ids.includes(tool.id);
          const Icon = TOOL_ICONS[tool.id] ?? Wrench;
          return (
            <li
              key={tool.id}
              className="motion-card group relative rounded-lg border bg-card hover:border-foreground/20 hover:bg-accent/35"
            >
              <Link
                to={toolPath(tool.slug)}
                className="flex h-full flex-col gap-2 rounded-lg p-4 pr-12 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-accent-text"
                  />
                  <span className="font-medium">{tool.title}</span>
                </div>
                <span className="text-sm leading-relaxed text-muted-foreground">
                  {tool.description}
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-2.5 right-2 text-muted-foreground hover:text-foreground"
                aria-pressed={favorite}
                aria-label={t(favorite ? 'tools.favorite.remove' : 'tools.favorite.add', {
                  name: tool.title,
                })}
                onClick={() => favorites.toggle(tool.id)}
              >
                <Star
                  aria-hidden="true"
                  className={cn(favorite && 'fill-current text-accent-text')}
                />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
