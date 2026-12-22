"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface ChartPoint {
  t: number;
  value: number;
}

const H = 190;
const PAD = { top: 16, right: 16, bottom: 28, left: 42 };
const fmtDay = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function ticksFor(min: number, max: number): number[] {
  const span = Math.max(max - min, 1);
  const raw = span / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const first = Math.max(0, Math.floor(min / step) * step);
  const ticks = [first];
  while (ticks[ticks.length - 1] < max || ticks.length < 3) {
    ticks.push(Math.round((ticks[ticks.length - 1] + step) * 100) / 100);
  }
  return ticks;
}

export default function LineChart({
  points,
  format,
  label,
}: {
  points: ChartPoint[];
  format: (v: number) => string;
  label: string;
}) {
  const gradId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  if (points.length === 0) return null;
  const values = points.map((p) => p.value);
  const ticks = ticksFor(Math.min(...values), Math.max(...values));
  const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
  const [t0, t1] = [points[0].t, points[points.length - 1].t];
  const x = (t: number) =>
    t1 === t0
      ? (PAD.left + width - PAD.right) / 2
      : PAD.left + ((t - t0) / (t1 - t0)) * (width - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);

  const last = points.length - 1;
  const active = hover !== null && hover <= last ? hover : last;
  const p = points[active];
  const baselineY = H - PAD.bottom;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((q, i) => {
      if (Math.abs(x(q.t) - px) < Math.abs(x(points[nearest].t) - px)) nearest = i;
    });
    setHover(nearest);
  }

  const lineCoords = points.map((q) => `${x(q.t)},${y(q.value)}`).join(" ");
  const areaPath =
    points.length > 1
      ? `M ${x(points[0].t)} ${baselineY} ` +
        points.map((q) => `L ${x(q.t)} ${y(q.value)}`).join(" ") +
        ` L ${x(points[last].t)} ${baselineY} Z`
      : null;

  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-2xl font-extrabold text-foreground">{format(p.value)}</span>
        <span className="font-mono text-xs text-muted">
          {fmtDay(p.t)}
          {active === last ? " · LATEST" : ""}
        </span>
      </div>
      <div ref={box} className="mt-2" style={{ height: H }}>
        {width > 0 && (
          <svg
            width={width}
            height={H}
            role="img"
            aria-label={`${label}: from ${format(points[0].value)} on ${fmtDay(t0)} to ${format(points[last].value)} on ${fmtDay(t1)}`}
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
            className="touch-pan-y"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" />
                <text
                  x={PAD.left - 8}
                  y={y(v) + 4}
                  textAnchor="end"
                  fontSize={11}
                  fontFamily="var(--font-jetbrains), monospace"
                  fill="var(--muted)"
                >
                  {v}
                </text>
              </g>
            ))}

            <text
              x={t1 === t0 ? x(t0) : PAD.left}
              y={H - 8}
              textAnchor={t1 === t0 ? "middle" : "start"}
              fontSize={11}
              fontFamily="var(--font-jetbrains), monospace"
              fill="var(--muted)"
            >
              {fmtDay(t0)}
            </text>
            {t1 !== t0 && (
              <text
                x={width - PAD.right}
                y={H - 8}
                textAnchor="end"
                fontSize={11}
                fontFamily="var(--font-jetbrains), monospace"
                fill="var(--muted)"
              >
                {fmtDay(t1)}
              </text>
            )}

            {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

            {hover !== null && (
              <line
                x1={x(p.t)}
                x2={x(p.t)}
                y1={PAD.top}
                y2={baselineY}
                stroke="var(--foreground)"
                strokeOpacity={0.35}
                strokeDasharray="3 3"
              />
            )}

            <polyline
              points={lineCoords}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle cx={x(p.t)} cy={y(p.value)} r={5.5} fill="var(--primary)" stroke="var(--surface)" strokeWidth={2.5} />
          </svg>
        )}
      </div>

      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer font-mono font-bold uppercase tracking-wider hover:text-foreground">
          Inspect data table ({points.length})
        </summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {[...points].reverse().map((q) => (
              <tr key={q.t} className="border-t border-line">
                <td className="py-1.5 font-mono">{fmtDay(q.t)}</td>
                <td className="py-1.5 text-right font-mono font-bold text-foreground">{format(q.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
