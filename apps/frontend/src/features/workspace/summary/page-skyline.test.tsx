// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { PageSkyline } from './page-skyline';

afterEach(cleanup);

it('marks only the windows that were already lit', () => {
  const pageId = 3;
  const { container } = render(<PageSkyline pageId={pageId} variant={0} />);
  let expected = 0;
  for (let house = 0; house < 8; house += 1) {
    for (let window = 0; window < 8; window += 1) {
      if ((house + window * 3 + pageId) % 5 < 2) expected += 1;
    }
  }
  expect(container.querySelectorAll('.skyline-lit')).toHaveLength(expected);
  expect(container.querySelectorAll('rect')).toHaveLength(14 + 64);
});
