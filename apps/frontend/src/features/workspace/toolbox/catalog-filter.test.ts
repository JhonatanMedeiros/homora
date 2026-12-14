import { expect, it } from 'vitest';
import { filterCatalog } from './catalog-filter';

const tools = [
  {
    id: 'cidr',
    category: 'network',
    title: 'CIDR calculator',
    description: 'Address ranges',
    keywords: 'subnet máscara',
  },
  {
    id: 'json',
    category: 'text',
    title: 'JSON formatter',
    description: 'Indent a payload',
    keywords: 'json formatar',
  },
];

it('filters by every word and by category', () => {
  expect(filterCatalog(tools, 'máscara', 'all').map((tool) => tool.id)).toEqual(['cidr']);
  expect(filterCatalog(tools, 'json missing', 'all')).toEqual([]);
  expect(filterCatalog(tools, 'formatar', 'network')).toEqual([]);
  expect(filterCatalog(tools, '  JSON  ', 'text').map((tool) => tool.id)).toEqual(['json']);
});
