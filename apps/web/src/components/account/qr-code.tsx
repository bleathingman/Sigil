import { encode } from 'uqr';

/** Renders a QR code as SVG rects (no innerHTML). Always dark-on-light for scanner reliability. */
export function QrCode({ value, size = 176 }: { value: string; size?: number }) {
  const { data } = encode(value, { ecc: 'M', border: 2 });
  const modules = data.length;
  const rects: string[] = [];
  data.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) rects.push(`M${x},${y}h1v1h-1z`);
    }),
  );
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${modules} ${modules}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR code for your authenticator app"
      className="rounded-md"
    >
      <rect width={modules} height={modules} fill="#ffffff" />
      <path d={rects.join('')} fill="#111111" />
    </svg>
  );
}
