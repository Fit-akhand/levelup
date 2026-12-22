"use client";

import { useMemo, useSyncExternalStore } from "react";
import DemoFixtures from "./DemoExtras";
import { demoFor } from "@/lib/demo/exerciseDemos";
import { TEMPLATES } from "@/lib/demo/templates";
import { VIEW_H, VIEW_W, layoutTemplate, type Layout, type Prop, type Pt, type Skeleton } from "@/lib/demo/skeleton";

const layoutCache = new Map<string, Layout>();
function layoutFor(id: string): Layout {
  let l = layoutCache.get(id);
  if (!l) {
    l = layoutTemplate(TEMPLATES[id]);
    layoutCache.set(id, l);
  }
  return l;
}

const f = (p: Pt) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const chain = (a: Pt, b: Pt, c?: Pt, d?: Pt) =>
  `M${f(a)} L${f(b)}${c ? ` L${f(c)}` : ""}${d ? ` L${f(d)}` : ""}`;

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

interface Timing {
  dur: string;
  keyTimes: string;
  keySplines: string;
}

function Anim({ attr, values, timing }: { attr: string; values: string[]; timing: Timing }) {
  return (
    <animate
      attributeName={attr}
      values={values.join(";")}
      keyTimes={timing.keyTimes}
      keySplines={timing.keySplines}
      calcMode="spline"
      dur={timing.dur}
      repeatCount="indefinite"
    />
  );
}

interface LimbProps {
  frames: Skeleton[];
  pick: (s: Skeleton, idx: number) => string;
  timing: Timing | null;
  stroke: string;
  width: number;
  opacity?: number;
}

function Limb({ frames, pick, timing, stroke, width, opacity }: LimbProps) {
  const values = frames.map(pick);
  return (
    <path
      d={values[0]}
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    >
      {timing && <Anim attr="d" values={values} timing={timing} />}
    </path>
  );
}

interface DotProps {
  frames: Skeleton[];
  pick: (s: Skeleton) => Pt;
  timing: Timing | null;
  r: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

function Dot({ frames, pick, timing, r, fill = "none", stroke, strokeWidth }: DotProps) {
  const pts = frames.map(pick);
  return (
    <circle cx={pts[0][0]} cy={pts[0][1]} r={r} fill={fill} stroke={stroke} strokeWidth={strokeWidth}>
      {timing && <Anim attr="cx" values={pts.map((p) => p[0].toFixed(1))} timing={timing} />}
      {timing && <Anim attr="cy" values={pts.map((p) => p[1].toFixed(1))} timing={timing} />}
    </circle>
  );
}

const FG = "var(--foreground)";
const PRIMARY = "var(--primary)";
const FAR_LIMB = "var(--muted)";
const SOFT = "var(--line)";

interface DemoProps {
  exerciseId: string;
  name: string;
  caption?: boolean;
  frameIndex?: number;
}

export default function ExerciseDemo({ exerciseId, name, caption = true, frameIndex }: DemoProps) {
  const reduced = useReducedMotion();
  const spec = demoFor(exerciseId);
  const template = spec ? TEMPLATES[spec.template] : undefined;
  const layout = useMemo(() => (template ? layoutFor(template.id) : undefined), [template]);

  if (!spec || !template || !layout) return null;

  const { frames, groundY, headR, scale, cable } = layout;
  const fixed = frameIndex !== undefined;
  const animated = !fixed && !reduced && !template.hold && frames.length > 1;
  const loop = animated ? [...frames, frames[0]] : [frames[fixed ? Math.min(frameIndex, frames.length - 1) : 0]];
  const timing: Timing | null = animated
    ? {
        dur: `${frames.length * 1.3}s`,
        keyTimes: loop.map((_, i) => (i / (loop.length - 1)).toFixed(3)).join(";"),
        keySplines: Array(loop.length - 1).fill("0.45 0 0.55 1").join(";"),
      }
    : null;

  const f0 = frames[0];
  const twoSided = template.view !== "side";
  const hasFeet = template.poses.some((p) => p.ft !== undefined);
  const prop: Prop | undefined = spec.prop;

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${animated ? "Animated demo" : "Position"}: ${name}`}
        className="h-auto w-full rounded-xl border border-line bg-surface-2"
      >
        {groundY !== null && (
          <line
            x1={10}
            x2={VIEW_W - 10}
            y1={groundY}
            y2={groundY}
            stroke={SOFT}
            strokeWidth={2}
            strokeLinecap="round"
          />
        )}

        {/* Fixed fixtures & machine geometry */}
        {template.shapes && (
          <DemoFixtures
            shapes={template.shapes}
            frames={frames}
            scale={scale}
            floor={groundY ?? VIEW_H - 16}
            mat={template.view === "top"}
          />
        )}
        {cable && (
          <Limb
            frames={loop}
            pick={(s) => `M${f(cable)} L${f(s.wrist1)}`}
            timing={timing}
            stroke={FAR_LIMB}
            width={2}
            opacity={0.7}
          />
        )}

        {template.staticProps?.includes("wall") && (
          <line
            x1={f0.hip[0] - 11}
            x2={f0.hip[0] - 11}
            y1={f0.head[1] - 12}
            y2={groundY ?? VIEW_H - 16}
            stroke={SOFT}
            strokeWidth={4}
            strokeLinecap="round"
          />
        )}
        {template.staticProps?.includes("bench") && (
          <rect
            x={f0.shoulder[0] - 16}
            y={f0.hip[1] + 3}
            width={f0.hip[0] - f0.shoulder[0] + 28}
            height={6}
            rx={3}
            fill={SOFT}
          />
        )}
        {template.staticProps?.includes("box_hands") && groundY !== null && (
          <rect
            x={f0.wrist1[0] - 14}
            y={f0.wrist1[1] + 2}
            width={28}
            height={Math.max(groundY - f0.wrist1[1] - 2, 4)}
            rx={3}
            fill={SOFT}
          />
        )}
        {template.staticProps?.includes("box_feet") && groundY !== null && (
          <rect
            x={f0.ankle1[0] - 16}
            y={f0.ankle1[1] + 2}
            width={26}
            height={Math.max(groundY - f0.ankle1[1] - 2, 4)}
            rx={3}
            fill={SOFT}
          />
        )}

        {/* Far-side limbs */}
        <Limb
          frames={loop}
          pick={(s) => chain(s.hip, s.knee2, s.ankle2, hasFeet ? s.toe2 : undefined)}
          timing={timing}
          stroke={twoSided ? PRIMARY : FAR_LIMB}
          width={twoSided ? 5 : 4.5}
          opacity={twoSided ? 1 : 0.55}
        />
        <Limb
          frames={loop}
          pick={(s) => chain(s.shoulder, s.elbow2, s.wrist2)}
          timing={timing}
          stroke={twoSided ? PRIMARY : FAR_LIMB}
          width={twoSided ? 5 : 4.5}
          opacity={twoSided ? 1 : 0.55}
        />

        {/* Near-side limbs & curved/straight spine */}
        <Limb
          frames={loop}
          pick={(s) => chain(s.hip, s.knee1, s.ankle1, hasFeet ? s.toe1 : undefined)}
          timing={timing}
          stroke={PRIMARY}
          width={5}
        />
        <Limb
          frames={loop}
          pick={(s) => `M${f(s.hip)} Q${f(s.spine)} ${f(s.shoulder)}`}
          timing={timing}
          stroke={FG}
          width={6}
        />
        <Limb
          frames={loop}
          pick={(s) => chain(s.shoulder, s.elbow1, s.wrist1)}
          timing={timing}
          stroke={PRIMARY}
          width={5}
        />
        <Dot frames={loop} pick={(s) => s.head} timing={timing} r={headR} fill="var(--surface)" stroke={FG} strokeWidth={3.5} />

        {/* Dynamic held/moving props */}
        {prop === "dumbbell" && (
          <>
            <Dot frames={loop} pick={(s) => s.wrist1} timing={timing} r={5} fill={FG} />
            {twoSided && <Dot frames={loop} pick={(s) => s.wrist2} timing={timing} r={5} fill={FG} />}
          </>
        )}
        {prop === "barbell" && <Dot frames={loop} pick={(s) => s.wrist1} timing={timing} r={8} stroke={FG} strokeWidth={3} />}
        {prop === "kettlebell" && <Dot frames={loop} pick={(s) => s.wrist1} timing={timing} r={7} fill={FG} />}
        {prop === "pullbar" && <Dot frames={loop} pick={(s) => s.wrist1} timing={timing} r={3.5} fill={FG} />}
        {prop === "bar_back" && <Dot frames={loop} pick={(s) => s.shoulder} timing={timing} r={6} fill={FG} />}
        {prop === "platform" && (
          <Limb
            frames={loop}
            pick={(s) => `M${(s.ankle1[0] - 5).toFixed(1)} ${(s.ankle1[1] - 10).toFixed(1)} L${(s.ankle1[0] + 7).toFixed(1)} ${(s.ankle1[1] + 10).toFixed(1)}`}
            timing={timing}
            stroke={FG}
            width={4.5}
          />
        )}
        {prop === "knee_pad" && (
          <Limb
            frames={loop}
            pick={(s) => `M${(s.knee1[0] - 20 * scale).toFixed(1)} ${(s.knee1[1] + 6).toFixed(1)} L${(s.knee1[0] + 8 * scale).toFixed(1)} ${(s.knee1[1] + 6).toFixed(1)}`}
            timing={timing}
            stroke={SOFT}
            width={5}
          />
        )}
        {prop === "rope" && (
          <Limb
            frames={loop}
            pick={(s, idx) => {
              // Standing: rope overhead. In the air: rope under the feet.
              const edge = idx % 2 === 1 ? (groundY ?? VIEW_H - 16) - 1 : s.head[1] - headR - 8;
              const apexY = 2 * edge - s.wrist1[1]; // a curve only reaches half-way to its control point
              const midX = (s.wrist1[0] + s.wrist2[0]) / 2;
              return `M${f(s.wrist1)} Q${midX.toFixed(1)} ${apexY.toFixed(1)} ${f(s.wrist2)}`;
            }}
            timing={timing}
            stroke={FAR_LIMB}
            width={2}
          />
        )}
      </svg>
      {caption && (
        <figcaption className="mt-1.5 text-center font-mono text-[11px] font-medium text-muted">
          {template.note ?? (template.hold ? "STATIC HOLD" : "CONTROLLED TEMPO")}
        </figcaption>
      )}
    </figure>
  );
}
