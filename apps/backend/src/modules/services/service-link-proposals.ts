import { eq } from 'drizzle-orm';
import { services, syncDatabase } from '@homora/db';
import { serviceLinksChangeSchema } from '@homora/contracts';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { createServiceLinkConfiguration } from './service-link-configuration.js';

/** Extra card links changed by a reviewed proposal; never monitored and allowPrivate is untouched. */
export const serviceLinkProposal = defineProposalHandler({
  kind: 'service-link',
  change: serviceLinksChangeSchema,
  independent: () => true,
  apply(db, change) {
    if (
      !syncDatabase(db)
        .select({ id: services.id })
        .from(services)
        .where(eq(services.id, change.serviceId))
        .get()
    )
      throw new Error('Service not found');
    const links = createServiceLinkConfiguration(db, {
      transaction: <T>(work: () => T) => work(),
    });
    if (change.op === 'set') links.writeLinks(change.serviceId, change.links);
    else if (change.op === 'create') links.createLink(change.serviceId, change.link);
    else if (change.op === 'update') links.updateLink(change.serviceId, change.id, change.link);
    else links.deleteLink(change.serviceId, change.id);
    return change.serviceId;
  },
});
