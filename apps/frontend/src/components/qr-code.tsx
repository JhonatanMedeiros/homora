import { qrDrawing } from './qr-picture';

/** QR code drawn as SVG. Always dark on white: scanners need the contrast in any theme. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const drawing = qrDrawing(value);
  if (!drawing) return null;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${drawing.side} ${drawing.side}`}
      shapeRendering="crispEdges"
      className="size-48 rounded-md border"
    >
      <rect width={drawing.side} height={drawing.side} fill="#fff" />
      <path d={drawing.path} fill="#000" />
    </svg>
  );
}
