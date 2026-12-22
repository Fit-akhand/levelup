// Extra objects for exercise demos: chairs, boxes and machines.
import type { Pt, Shape, Skeleton } from "@/lib/demo/skeleton";

const SOFT = "var(--line)"; // yoga mat
const SOLID = "color-mix(in srgb, var(--muted) 45%, transparent)"; // furniture: clear in light and dark
const r1 = (v: number) => Math.round(v * 10) / 10;

interface Props {
  shapes: Shape[];
  frames: Skeleton[];
  scale: number;
  floor: number;
  mat?: boolean; // seen from above: rectangles are the yoga mat
}

// Fixed objects: drawn once, placed next to a joint.
export default function DemoFixtures({ shapes, frames, scale, floor, mat }: Props) {
  return shapes.map((shape, i) => {
    if (shape.kind === "circle") {
      const c = frames[0][shape.at];
      return (
        <circle key={i} cx={r1(c[0] + shape.x * scale)} cy={r1(c[1] + shape.y * scale)} r={r1(shape.r * scale)} fill="none" stroke={SOLID} strokeWidth={4} />
      );
    }
    const s = frames[shape.frame ?? 0];
    if (shape.kind === "line") {
      const at = ([joint, x, y]: [keyof Skeleton, number, number]): Pt => [r1(s[joint][0] + x * scale), r1(s[joint][1] + y * scale)];
      const a = at(shape.from);
      const b: Pt = shape.to === "floor" ? [a[0], floor] : at(shape.to);
      return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={SOLID} strokeWidth={5} strokeLinecap="round" />;
    }
    const y = r1(s[shape.at][1] + shape.y * scale);
    const h = shape.h === "floor" ? Math.max(floor - y, 3) : shape.h * scale;
    return <rect key={i} x={r1(s[shape.at][0] + shape.x * scale)} y={y} width={r1(shape.w * scale)} height={r1(h)} rx={3} fill={shape.mat || mat ? SOFT : SOLID} />;
  });
}
