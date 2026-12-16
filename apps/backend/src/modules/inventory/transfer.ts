/**
 * The inventory's part of a portable file. A preview is the import itself, undone at the end, so
 * what it reports is what applying will do.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import type { ImportPlan } from '@homora/shared';
import { atomically } from '../../core/atomically.js';
import { importContext } from './transfer-context.js';
import { readInventory } from './transfer-reads/index.js';
import { writeSection, type InventoryImport } from './transfer-writes/index.js';

export type { InventoryImport };

/** Runs `work` and undoes everything it wrote. */
function rehearse<T>(db: DatabaseSync, work: () => T): T {
  db.exec('SAVEPOINT inventory_preview');
  try {
    return work();
  } finally {
    db.exec('ROLLBACK TO inventory_preview');
    db.exec('RELEASE inventory_preview');
  }
}

export function createInventoryTransfer(db: DatabaseSync) {
  const run = (section: InventorySection, input: InventoryImport) => {
    const context = importContext(db);
    writeSection(context, section, input);
    return context;
  };
  return {
    read: () => readInventory(db),
    /** Adds what would happen to the plan of the whole file. */
    report(target: ImportPlan, input: InventoryImport) {
      const { section } = input;
      if (!section) return;
      const context = rehearse(db, () => run(section, input));
      target.inventory = context.report;
      target.summary.newInventory = context.added;
    },
    /** Returns how many things were added. Nothing already stored is changed. */
    apply(input: InventoryImport) {
      const { section } = input;
      return section ? atomically(db, () => run(section, input).added) : 0;
    },
  };
}
