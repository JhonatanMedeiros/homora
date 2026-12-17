// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useSlidingIndicator } from './use-sliding-indicator';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function TabsHarness({ active }: { active: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const rect = useSlidingIndicator(ref, active, '[aria-selected="true"]');
  return (
    <div>
      <div ref={ref} data-testid="strip">
        <span data-tab="a" aria-selected={active === 'a'}>
          A
        </span>
        <span data-tab="b" aria-selected={active === 'b'}>
          B
        </span>
      </div>
      <output data-testid="rect">{rect ? JSON.stringify(rect) : 'null'}</output>
    </div>
  );
}

it('measures the active item without animating on initial mount, then animates on switch', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(80);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const tab = this.dataset.tab;
    const left = tab === 'b' ? 96 : tab === 'a' ? 12 : 0;
    const width = tab ? 80 : 200;
    return {
      left,
      right: left + width,
      width,
      top: 0,
      bottom: 32,
      height: 32,
      x: left,
      y: 0,
      toJSON: () => ({}),
    };
  });

  const { rerender } = render(<TabsHarness active="a" />);
  expect(JSON.parse(screen.getByTestId('rect').textContent ?? 'null')).toEqual({
    left: 12,
    width: 80,
    animate: false,
  });

  rerender(<TabsHarness active="b" />);
  expect(JSON.parse(screen.getByTestId('rect').textContent ?? 'null')).toEqual({
    left: 96,
    width: 80,
    animate: true,
  });
});

it('scrolls the active tab into view when the container overflows horizontally', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const tab = this.dataset.tab;
    const left = tab === 'b' ? 350 : 0;
    const width = tab ? 100 : 200;
    return {
      left,
      right: left + width,
      width,
      top: 0,
      bottom: 32,
      height: 32,
      x: left,
      y: 0,
      toJSON: () => ({}),
    };
  });

  render(<TabsHarness active="b" />);
  const strip = screen.getByTestId('strip');
  expect(strip.scrollLeft).toBe(300);
});
