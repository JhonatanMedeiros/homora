import { acknowledgeToolResult, currentToolDraft, trackObjectUrl } from './tool-session';

/** Copies the current result. A failed write or a newer edit leaves the leave warning active. */
export async function copyToolResult(text: string): Promise<boolean> {
  const revision = currentToolDraft()?.revision;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return false;
  }
  acknowledgeToolResult(revision);
  return true;
}

/**
 * Starts a download of the current result. Starting it is the user's request; the browser does
 * not tell us whether the file was saved.
 */
function binaryPart(content: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(content.byteLength);
  new Uint8Array(copy).set(content);
  return copy;
}

export function downloadToolResult(
  filename: string,
  content: string | Uint8Array,
  type: string,
): boolean {
  const revision = currentToolDraft()?.revision;
  try {
    const part = typeof content === 'string' ? content : binaryPart(content);
    const url = URL.createObjectURL(new Blob([part], { type }));
    trackObjectUrl(url);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  } catch {
    return false;
  }
  acknowledgeToolResult(revision);
  return true;
}
