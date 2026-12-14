// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ManagedProposalChange } from './managed-proposal-change';

afterEach(cleanup);

const current = {
  record: {
    name: 'Office NAS',
    category: { name: '', key: 'nas' },
    manufacturer: 'Acme',
    model: '',
    lifecycle: 'active',
  },
  proposedCategory: null,
  monitorName: 'Media',
};
const review = (change: object, before: object = current) =>
  render(
    <ManagedProposalChange
      diff={{ kind: 'managed', change: { kind: 'inventory', change }, before }}
    />,
  );

it('spells out each changed field, before and after, as plain text', () => {
  review({
    op: 'update',
    assetUid: 'a1',
    record: { model: '<img src=x>', lifecycle: 'repair' },
  });
  expect(screen.getByText(/Office NAS/)).toBeTruthy();
  expect(screen.getByText(/<img src=x>/)).toBeTruthy();
  expect(screen.getByText(/em reparo|in repair/i)).toBeTruthy();
  expect(screen.queryByText(/Acme/)).toBeNull();
});

it('names the category of a new record and the monitor of a link', () => {
  review(
    { op: 'create', record: { name: 'Spare', categoryUid: 'category-disk' } },
    { record: null, proposedCategory: { name: '', key: 'disk' }, monitorName: null },
  );
  expect(screen.getByText(/: (disco|disk)/i)).toBeTruthy();
  cleanup();
  review({ op: 'link-monitor', assetUid: 'a1', monitorId: 1, primary: true });
  expect(screen.getByText(/Media.*Office NAS/)).toBeTruthy();
});
