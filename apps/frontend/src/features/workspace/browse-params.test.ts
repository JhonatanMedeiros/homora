import { expect, it } from 'vitest';
import { browseSearch, isBrowsePath } from './browse-params';

const browse = [
  '/',
  '/services',
  '/maintenance',
  '/manage/services/new',
  '/manage/services/4/edit',
];
const other = ['/services/4', '/manage/settings', '/account', '/manage/probes'];

it('treats the card views and the card form as browse views', () => {
  expect(browse.filter((path) => !isBrowsePath(path))).toEqual([]);
  expect(other.filter((path) => isBrowsePath(path))).toEqual([]);
});

it('keeps only the browse parameters', () => {
  expect(browseSearch('?status=down&safe=1&tag=media&page=2')).toBe(
    '?page=2&status=down&tag=media',
  );
  expect(browseSearch('?safe=1')).toBe('');
  expect(browseSearch('')).toBe('');
});
