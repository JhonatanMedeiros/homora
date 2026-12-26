/** Manual links of a file. One that is or ever was recorded here is left as it is. */
import type { InventorySection, TopologyLinkInput } from '@homora/contracts';
import { createTopologyLink, hasTopologyLink } from '../topology/index.js';
import { assetRow } from '../lookups.js';
import { attempt, local, notice, type ImportContext } from '../transfer-context.js';

export function writeTopologyLinks(context: ImportContext, section: InventorySection) {
  for (const { assetUid, to, label } of section.links ?? []) {
    const input: TopologyLinkInput = {
      fromUid: local(context, assetUid),
      to: to.type === 'internet' ? to : { ...to, uid: local(context, to.uid) },
      label,
    };
    // Named by the record it starts from, which is what the report can point a person to.
    let name = assetUid;
    try {
      name = assetRow(context.db, input.fromUid).name;
      if (hasTopologyLink(context.db, input)) continue;
    } catch {
      notice(context, 'not-added', name);
      continue;
    }
    attempt(context, name, () => createTopologyLink(context.db, input));
  }
}
