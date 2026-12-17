const roofs = [131, 108, 92, 106, 72, 98, 115, 85];

/** A decorative streetscape. The windows deliberately don't represent service health. */
export function PageSkyline({ pageId }: { pageId: number }) {
  const variant = (pageId - 1) % 3;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 500 154"
      preserveAspectRatio="xMaxYMax meet"
      className="pointer-events-none absolute right-0 bottom-0 h-24 max-w-full md:h-full md:max-w-[52%]"
    >
      <circle cx={365 - variant * 60} cy="56" r="36" fill="var(--page-color)" />
      {Array.from({ length: 30 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 79) % 490}
          cy={(i * 23) % 87}
          r=".9"
          fill="var(--foreground)"
          opacity=".45"
        />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <rect
          key={i}
          x={i * 36 + 30}
          y={135 - ((i * 19) % 64)}
          width="34"
          height="90"
          fill="var(--page-color)"
          opacity=".18"
        />
      ))}
      {roofs.map((y, i) => {
        const peak = variant === 2 ? 6 : 23;
        const left = 63 * i + 15;
        return (
          <g key={left} transform={`translate(${left} ${y - ((pageId + i * 7) % 13)})`}>
            <path d={`M0 0 33 -${peak}l26 19v100H0Z`} fill="var(--page-wall)" />
            <path d={`M33 -${peak}l26 19v100H33Z`} fill="var(--page-shadow)" />
            <path d={`M-4 2 33 -${peak + 2}l31 21 -5 3 -26 -18L0 6Z`} fill="var(--page-roof)" />
            {variant === 1 && i % 2 === 1 && (
              <path
                d="M33 -23v-22m-8-2q8 -8 16 0m-21-5q13 -13 26 0"
                fill="none"
                stroke="var(--page-color)"
                strokeWidth="2"
              />
            )}
            {Array.from({ length: 8 }, (_, j) => (
              <rect
                key={j}
                x={6 + (j % 4) * 13}
                y={24 + Math.floor(j / 4) * 17}
                width="7"
                height="10"
                fill={(i + j * 3 + pageId) % 5 < 2 ? 'var(--homora-ember)' : 'var(--page-roof)'}
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
