import { createDatabase, getSqliteHandle } from '@homora/db';
import { AUTO_APPROVAL_HOURLY_LIMIT } from '@homora/shared';
import { afterEach, expect, it } from 'vitest';
import { createProposalService } from './index.js';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function fixture() {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  cleanups.push(() => storage.close());
  db.exec(`INSERT INTO service_groups(id,name,position,page_id) VALUES(1,'Media',0,1);
    INSERT INTO monitors(id,name) VALUES(1,'Cinema');
    INSERT INTO services(id,url,category,description,position) VALUES(1,'https://cinema.example.test/','Media','',0);
    INSERT INTO service_tags(service_id,tag) VALUES(1,'old');`);
  const service = createProposalService(db);
  const { id: agentId } = service.issue('bot', ['organization:propose', 'groups:propose']);
  const rename = (name: string) =>
    service.proposeManaged(agentId, { kind: 'group', change: { op: 'rename', id: 1, name } });
  const groupName = () => db.prepare('SELECT name FROM service_groups WHERE id=1').get();
  const inbox = () =>
    db
      .prepare(
        "SELECT service_name AS agent,reason,proposal_id AS proposalId FROM inbox_notifications WHERE kind='auto-approved'",
      )
      .all();
  return { db, service, agentId, rename, groupName, inbox };
}

it('leaves every proposal for review until a person enables a category', () => {
  const f = fixture();
  expect(f.service.autoApprovalPolicy(f.agentId)).toEqual([]);
  expect(f.rename('Movies')).toMatchObject({ state: 'pending' });
  expect(f.groupName()).toEqual({ name: 'Media' });
  expect(f.inbox()).toEqual([]);
});

it('applies an enabled, reversible change with an inbox entry whose undo restores it', () => {
  const f = fixture();
  f.service.setAutoApprovalPolicy(f.agentId, ['organization'], 'user:admin');
  const proposal = f.rename('Movies');
  expect(proposal).toMatchObject({ state: 'approved', autoApproved: true });
  expect(f.groupName()).toEqual({ name: 'Movies' });
  expect(f.inbox()).toEqual([{ agent: 'bot', reason: 'group', proposalId: proposal.id }]);
  expect(
    f.db.prepare('SELECT reviewer FROM service_proposals WHERE id=?').get(proposal.id),
  ).toEqual({ reviewer: `policy:${f.agentId}` });
  expect(
    f.db
      .prepare("SELECT actor,detail FROM audit_events WHERE action='agent-auto-approval-update'")
      .all(),
  ).toEqual([{ actor: 'user:admin', detail: `${f.agentId}:organization` }]);
  f.service.revertNow(proposal.id, 'user:admin');
  expect(f.groupName()).toEqual({ name: 'Media' });
});

it('never auto-approves deletions, removals, other categories or reverts', () => {
  const f = fixture();
  f.service.setAutoApprovalPolicy(f.agentId, ['organization', 'layout'], 'user:admin');
  const removal = f.service.proposeManaged(f.agentId, {
    kind: 'tag',
    change: { serviceId: 1, tags: ['new'] },
  });
  f.db.exec('INSERT INTO service_pins(service_id,pinned_at) VALUES(1,1)');
  const deletion = f.service.proposeManaged(f.agentId, {
    kind: 'pin',
    change: { op: 'unpin', serviceId: 1 },
  });
  const addition = f.service.proposeManaged(f.agentId, {
    kind: 'tag',
    change: { serviceId: 1, tags: ['old', 'new'] },
  });
  expect([removal.state, deletion.state, addition.state]).toEqual([
    'pending',
    'pending',
    'approved',
  ]);
  const revert = f.service.proposeRevert(f.agentId, addition.id);
  expect(revert.state).toBe('pending');
});

it('stops at the hourly limit and treats a batch as all or nothing', () => {
  const f = fixture();
  f.service.setAutoApprovalPolicy(f.agentId, ['organization'], 'user:admin');
  const mixed = f.service.proposeBatch(f.agentId, [
    { kind: 'group', change: { op: 'rename', id: 1, name: 'Movies' } },
    { kind: 'group', change: { op: 'create', name: 'Lab' } },
  ]);
  expect(mixed.proposals.map((proposal) => proposal.state)).toEqual(['pending', 'pending']);
  f.db.prepare("UPDATE service_proposals SET state='rejected' WHERE state='pending'").run();
  const states = Array.from(
    { length: AUTO_APPROVAL_HOURLY_LIMIT + 1 },
    (_, index) => f.rename(`Name ${index}`).state,
  );
  expect(states.filter((state) => state === 'approved')).toHaveLength(AUTO_APPROVAL_HOURLY_LIMIT);
  expect(states.at(-1)).toBe('pending');
});

it('removes the policy with the agent and refuses unknown agents', () => {
  const f = fixture();
  expect(() => f.service.setAutoApprovalPolicy('missing', ['layout'], 'user:admin')).toThrow(
    'agent-not-found',
  );
  f.service.setAutoApprovalPolicy(f.agentId, ['layout'], 'user:admin');
  f.db.prepare('DELETE FROM service_proposals').run();
  f.db.prepare('DELETE FROM agent_identities WHERE id=?').run(f.agentId);
  expect(f.db.prepare('SELECT COUNT(*) AS n FROM agent_auto_approvals').get()).toEqual({ n: 0 });
});
