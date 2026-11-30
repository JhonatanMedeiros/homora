import { File, Paths } from 'expo-file-system';

/**
 * Small files in the storage private to the app, which Android neither shows to other apps nor
 * backs up (`allowBackup` is false). A file that cannot be used counts as absent.
 */
export function readText(name: string): string | null {
  try {
    const file = new File(Paths.document, name);
    return file.exists ? file.textSync() : null;
  } catch (error) {
    console.warn(error);
    return null;
  }
}

export function writeText(name: string, text: string) {
  try {
    new File(Paths.document, name).writeSync(text);
  } catch (error) {
    console.warn(error);
  }
}

/** Throws when an existing file cannot be removed: erasing must not fail in silence. */
export function removeFile(name: string) {
  const file = new File(Paths.document, name);
  if (file.exists) file.delete();
}
