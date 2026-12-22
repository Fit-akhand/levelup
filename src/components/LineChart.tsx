"use client";
// A small line chart for ONE thing over time (weight lifted, body weight). Plain SVG, no library.
// Touch or hover shows the exact value; a table with the same numbers sits below for everyone else.
import { useEffect, useRef, useState } from "react";

export interface ChartPoint {
  t: number; // time in ms
  value: number;
}

const H = 180;
const PAD = { top: 14, right: 14, bottom: 26, left: 40 };
const fmtDay = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

// Round gridline values (0.5, 1, 2, 5, 10...) that cover the data. The axis does not start at 0 on
// purpose: these are small changes in a line chart, and the gridlines are labelled.
function ticksFor(min: number, max: number): number[] {
  const span = Math.max(max - min, 1);
  const raw = span / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const first = Math.max(0, Math.floor(min / step) * step);
  const ticks = [first];
  while (ticks[ticks.length - 1] < max || ticks.length < 3) ticks.push(Math.round((ticks[ticks.length - 1] + step) * 100) / 100);
  return ticks;
}

export default function LineChart({ points, format, label }: { points: ChartPoint[]; format: (v: number) => string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  // Draw at the real pixel width, so text stays readable on every screen.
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
  const x = (t: number) => (t1 === t0 ? (PAD.left + width - PAD.right) / 2 : PAD.left + ((t - t0) / (t1 - t0)) * (width - PAD.left - PAD.right));
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);

  const last = points.length - 1;
  const active = hover !== null && hover <= last ? hover : last;
  const p = points[active];

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((q, i) => {
      if (Math.abs(x(q.t) - px) < Math.abs(x(points[nearest].t) - px)) nearest = i;
    });
    setHover(nearest);
  }

  return (
    <div>
      <p className="text-sm">
        <span className="text-2xl font-extrabold">{format(p.value)}</span>{" "}
        <span className="text-muted">
          {fmtDay(p.t)}
          {active === last ? " · latest" : ""}
        </span>
      </p>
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
            {ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" />
                <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">
                  {v}
                </text>
              </g>
            ))}
            <text x={t1 === t0 ? x(t0) : PAD.left} y={H - 8} textAnchor={t1 === t0 ? "middle" : "start"} fontSize={11} fill="var(--muted)">
              {fmtDay(t0)}
            </text>
            {t1 !== t0 && (
              <text x={width - PAD.right} y={H - 8} textAnchor="end" fontSize={11} fill="var(--muted)">
                {fmtDay(t1)}
              </text>
            )}
            {hover !== null && <line x1={x(p.t)} x2={x(p.t)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--muted)" strokeDasharray="3 3" />}
            <polyline
              points={points.map((q) => `${x(q.t)},${y(q.value)}`).join(" ")}
              fill="none"
              stroke="var(--accent-text)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle cx={x(p.t)} cy={y(p.value)} r={5} fill="var(--accent-text)" stroke="var(--surface)" strokeWidth={2} />
          </svg>
        )}
      </div>
      <details className="mt-1 text-xs text-muted">
        <summary className="cursor-pointer font-semibold">Show numbers</summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {[...points].reverse().map((q) => (
              <tr key={q.t} className="border-t border-line">
                <td className="py-1">{fmtDay(q.t)}</td>
                <td className="py-1 text-right font-semibold text-foreground">{format(q.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
