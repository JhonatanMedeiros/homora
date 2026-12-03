/** Latency or fallback next to the status, with the type of check as a small tag. */
export function StatusMeta({
  tag,
  meta,
  title,
}: {
  tag: string | null;
  meta: string | null;
  title: string | null;
}) {
  if (!tag && !meta) return null;
  return (
    <span
      title={title ?? undefined}
      className="inline-flex shrink-0 items-center gap-2 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums"
    >
      {tag && (
        <span className="rounded-sm border px-1 py-0.5 text-[0.625rem] leading-none tracking-wider uppercase">
          {tag}
        </span>
      )}
      {meta}
    </span>
  );
}
