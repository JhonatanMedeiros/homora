/**
 * What an error report may carry (ADR 0069). Everything is rebuilt from an allowlist: messages are
 * dropped because they routinely name hosts, addresses, URLs and services of the homelab.
 */
export type Frame = {
  platform: 'custom';
  lang: 'javascript';
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
  resolved: true;
};

const MAX_FRAMES = 30;

export const errorType = (value: unknown) =>
  typeof value === 'string' && /^[A-Za-z]{0,60}(?:Error|Exception)$/.test(value) ? value : 'Error';

export const errorCode = (value: unknown) =>
  typeof value === 'string' && /^[A-Z][A-Z0-9_]{1,59}$/.test(value) ? value : '';

/**
 * The part of a source location that is the same in every installation. Anything before it (the
 * install folder, or the address the interface is served from) is cut, and a location that is not
 * recognisably Homora's own, a dependency's or Node's is dropped.
 */
function publicPath(location: string): string | null {
  const path = location.replace(/[?#].*$/, '');
  const found =
    /^node:[a-z_/]+$/.exec(path) ??
    /node_modules\/(?!.*node_modules\/)[\w@.+/-]+\.[cm]?js$/.exec(path) ??
    /\/((?:dist|assets)\/[\w./-]+\.[cm]?js)$/.exec(path) ??
    /\/((?:apps|packages)\/[\w-]+\/src\/[\w./-]+\.tsx?)$/.exec(path);
  return found ? (found[1] ?? found[0]) : null;
}

/** Reads one V8 (`at fn (file:1:2)`) or Firefox/Safari (`fn@file:1:2`) stack line. */
function frame(line: string): Frame | null {
  const found =
    /^\s*at (?:(?:async )?(.+?) \()?(.+?):(\d{1,7}):(\d{1,7})\)?$/.exec(line) ??
    /^([^@\s]*)@(.+?):(\d{1,7}):(\d{1,7})$/.exec(line);
  if (!found) return null;
  const [, name = '', location, lineno, colno] = found;
  const filename = publicPath(location);
  if (!filename) return null;
  return {
    platform: 'custom',
    lang: 'javascript',
    function: /^(?:new )?[A-Za-z_$<][\w$.<> ]{0,79}$/.test(name) ? name : '?',
    filename,
    lineno: Number(lineno),
    colno: Number(colno),
    in_app: !filename.startsWith('node'),
    resolved: true,
  };
}

/** The innermost calls, oldest first as PostHog expects. */
export function framesOf(lines: readonly string[]) {
  const frames: Frame[] = [];
  for (const line of lines) {
    const found = frame(line);
    if (found && frames.length < MAX_FRAMES) frames.unshift(found);
  }
  return frames;
}

/** The stack without its message, which may itself span lines that look like frames. */
export function stackLines(error: Error): string[] {
  const stack = typeof error.stack === 'string' ? error.stack : '';
  const at = error.message ? stack.indexOf(error.message) : -1;
  return (at < 0 ? stack : stack.slice(at + error.message.length)).split('\n');
}
