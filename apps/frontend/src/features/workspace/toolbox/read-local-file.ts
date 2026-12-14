export type LocalFileCode = 'too-big' | 'encoding' | 'cancelled' | 'failed';

export class LocalFileError extends Error {
  readonly code: LocalFileCode;

  constructor(code: LocalFileCode) {
    super(code);
    this.name = 'LocalFileError';
    this.code = code;
  }
}

/** Reads one selected file in the browser. Callers keep the previous text when this throws. */
export async function readLocalText(
  file: File,
  maxBytes: number,
  signal: AbortSignal,
): Promise<string> {
  if (signal.aborted) throw new LocalFileError('cancelled');
  if (file.size > maxBytes) throw new LocalFileError('too-big');
  try {
    const buffer = await file.arrayBuffer();
    if (signal.aborted) throw new LocalFileError('cancelled');
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (error) {
    if (error instanceof LocalFileError) throw error;
    if (error instanceof TypeError) throw new LocalFileError('encoding');
    throw new LocalFileError('failed');
  }
}
