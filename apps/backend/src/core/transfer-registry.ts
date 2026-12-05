/**
 * Sections that modules contribute to a configuration export. The portable format stays defined
 * by the transfer package; a module only supplies the current value of the sections it owns, so
 * exporting a new kind of setting does not require the transfer code to import that module.
 */
export type TransferSection<Document, K extends keyof Document = keyof Document> = {
  readonly key: K;
  /** The section's current value, or undefined to leave it out of the export. */
  readonly read: () => Document[K] | undefined;
};

export function defineTransferSection<Document, K extends keyof Document>(
  key: K,
  read: () => Document[K] | undefined,
): TransferSection<Document, K> {
  return { key, read };
}

export function createTransferRegistry<Document extends object>() {
  const sections = new Map<keyof Document, TransferSection<Document>>();
  return {
    register<K extends keyof Document>(section: TransferSection<Document, K>) {
      if (sections.has(section.key))
        throw new Error(`Duplicate transfer section ${String(section.key)}`);
      sections.set(section.key, section as unknown as TransferSection<Document>);
    },
    /** The registered sections' values, for the serializer. */
    read(): Partial<Document> {
      const document: Partial<Document> = {};
      for (const [key, section] of sections) {
        const value = section.read();
        if (value !== undefined) document[key] = value;
      }
      return document;
    },
  };
}

export type TransferRegistry<Document extends object> = ReturnType<
  typeof createTransferRegistry<Document>
>;
