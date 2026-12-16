const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Whether a moment falls in a daily span, which may cross midnight. Equal ends mean all day. */
export function withinDaily(now: number, span: { from: string; to: string }): boolean {
  const date = new Date(now);
  const at = date.getHours() * 60 + date.getMinutes();
  const from = minutesOf(span.from);
  const to = minutesOf(span.to);
  if (from === to) return true;
  return from < to ? at >= from && at < to : at >= from || at < to;
}
