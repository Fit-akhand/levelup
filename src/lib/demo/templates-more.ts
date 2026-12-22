// More movement templates: machines, jumps, curved backs and views from above.
//
// These poses say where hands and feet GO, and reach() works out the joint angles. All points are
// measured from the hip: +x is forward (right in front/top views), +y is DOWN.
import { BONE, reach, shoulderAt, type Pose, type Pt, type Shape, type Template } from "./skeleton.ts";

type Side = 1 | -1;
type Limb = [x: number, y: number, side?: Side];

interface Body {
  leg: Limb; // foot position. side 1 = knee points forward
  leg2?: Limb;
  arm: Limb; // hand position. side -1 = elbow points back
  arm2?: Limb;
}

function body(t: number, b: Body, x: Partial<Pose> = {}): Pose {
  const leg = ([px, py, s = 1]: Limb) => reach([0, 0], [px, py], BONE.thigh, BONE.shin, s);
  const arm = ([px, py, s = -1]: Limb) => reach(shoulderAt(t), [px, py], BONE.upper, BONE.fore, s);
  const [th, sh] = leg(b.leg);
  const [th2, sh2] = leg(b.leg2 ?? b.leg);
  const [a, f] = arm(b.arm);
  const [a2, f2] = arm(b.arm2 ?? b.arm);
  return { t, th, sh, th2, sh2, a, f, a2, f2, ...x };
}

const ang = (t: number, th: number, sh: number, a: number, f: number, x: Partial<Pose> = {}): Pose => ({ t, th, sh, a, f, ...x });

// The same pose with left and right limbs exchanged.
function flip(p: Pose): Pose {
  return {
    ...p,
    th: p.th2 ?? p.th, sh: p.sh2 ?? p.sh, a: p.a2 ?? p.a, f: p.f2 ?? p.f,
    th2: p.th, sh2: p.sh, a2: p.a, f2: p.f,
  };
}
// Front view: the mirror image (leaning left instead of right).
function mirror(p: Pose): Pose {
  const q = flip(p);
  return { ...q, t: -q.t, th: -q.th, sh: -q.sh, a: -q.a, f: -q.f, th2: -q.th2!, sh2: -q.sh2!, a2: -q.a2!, f2: -q.f2!, dx: -(p.dx ?? 0) };
}

type Opts = Partial<Omit<Template, "id" | "poses" | "view">>;
const side = (id: string, poses: Pose[], o: Opts = {}): Template => ({ id, view: "side", anchor: "ankle", ground: true, poses, ...o });
const front = (id: string, poses: Pose[], o: Opts = {}): Template => ({ id, view: "front", anchor: "hip", ground: true, poses, ...o });
const top = (id: string, poses: Pose[], o: Opts = {}): Template => ({
  id, view: "top", anchor: "hip", ground: false, poses, note: "Seen from above",
  shapes: [{ kind: "rect", at: "hip", x: -66, y: -22, w: 130, h: 44, mat: true }], // the mat
  ...o,
});
const hold = { hold: true } as const;

// ───────────── Shared pieces ─────────────
const STAND: Limb = [0, 55.9];
const CROUCH = body(58, { leg: [0, 32], arm: [42, 20] }); // hands on the floor in front of the feet
const PLANK = ang(64, -64, -64, 0, 0);
const HANDS_UP = ang(0, 0, 0, 175, 175);
const FOLD = body(152, { leg: [-2, 55.8], arm: [24, 54, 1] }, { bend: 4, hd: 172 });

// A running stride: foot down, legs passing, other foot down, legs passing.
const strideA = ang(8, 32, 5, -45, 50, { th2: -20, sh2: -65, a2: 35, f2: 125 });
const strideB = ang(8, 0, -4, -10, 85, { th2: 35, sh2: -50, a2: 5, f2: 95 });
const STRIDE = [strideA, strideB, flip(strideA), flip(strideB)];

// Points around a circle, for pedals.
const wheel = (cx: number, cy: number, rx: number, ry: number, deg: number): Limb => [
  cx + rx * Math.cos((deg * Math.PI) / 180), cy + ry * Math.sin((deg * Math.PI) / 180),
];
const TURN = [0, 90, 180, 270];

const guard: Limb = [14, -46];
const FEET_APART = { leg: [14, 53] as Limb, leg2: [-16, 52] as Limb };

const stepBox: Shape[] = [{ kind: "rect", at: "ankle1", x: -14, y: 3, w: 32, h: "floor" }];

// Front view: one knee bent, the other leg straight and wide.
const WARRIOR_LEGS = { leg: [27.6, 33] as Limb, leg2: [-45, 33] as Limb };

// Archer push-up from above: the feet stay, the chest moves over one hand.
function archer(turn: number): Pose {
  const r = (turn * Math.PI) / 180;
  const hip: Pt = [-56 * Math.cos(r), 56 * Math.sin(r)]; // seen from the feet
  const hand = (y: number): [number, number] => [-92 - hip[0], y - hip[1]];
  const t = -90 - turn;
  const [a, f] = reach(shoulderAt(t), hand(31), BONE.upper, BONE.fore, 1);
  const [a2, f2] = reach(shoulderAt(t), hand(-31), BONE.upper, BONE.fore, -1);
  const pose = { t, th: 90 + turn, sh: 90 + turn, a, f, a2, f2 };
  // Top of the push-up: arms are straight but point at the viewer, so they look short.
  return turn === 0 ? { ...pose, a: 0, f: 0, a2: 180, f2: 180, len: { a: 0.78, f: 0.78 } } : pose;
}

const skate = body(18, { leg: [4, 48], leg2: [27, 42, -1], arm: [-16, -8], arm2: [34, -10, 1] }, { dx: 20 });
const skateAir = body(0, { leg: [17, 51], leg2: [-17, 51, -1], arm: [26, -16, 1], arm2: [-26, -16] }, { dy: -12 });

const lungeDown = ang(0, 85, 0, -20, 60, { th2: -25, sh2: -100, a2: 20, f2: 100 });
const lungeAir = ang(0, 18, 4, 0, 80, { th2: -18, sh2: -32, dy: -36 });

const crawl = (h1: number, h2: number, f1: number, f2: number, up1 = 0, up2 = 0) =>
  body(88, { leg: [-20 + f1, 36 - up1], leg2: [-20 + f2, 36 - up2], arm: [36 + h1, 36 - up2], arm2: [36 + h2, 36 - up1] });

const cossack = body(4, { leg: [18, 28], leg2: [-48.4, 28], arm: [5, -24], arm2: [1, -24, 1] });

export const moreTemplates: Template[] = [
  // ───────────── Gym machines ─────────────
  side("leg_press", [
    body(-40, { leg: [28, -16], arm: [6, 2] }),
    body(-40, { leg: [46, -28], arm: [6, 2] }),
  ], { anchor: "hip", ground: false, shapes: [
    { kind: "line", from: ["hip", -7, 5], to: ["shoulder", -7, 5] },
    { kind: "line", from: ["hip", -7, 7], to: ["hip", 14, 7] },
  ] }),
  side("hack_squat", [
    ang(-25, 25, 25, 20, 150),
    body(-25, { leg: [13.6, 29], arm: [0, 0] }, { a: 20, f: 150, a2: 20, f2: 150 }),
  ], { shapes: [
    { kind: "line", from: ["shoulder", -7, 3], to: ["hip", 6, 31] },
    { kind: "line", from: ["ankle1", -10, 6], to: ["ankle1", 14, -4] },
  ] }),
  side("calf_raise", [ang(0, 0, 0, 0, 0, { ft: 90 }), ang(0, 0, 0, 0, 0, { ft: 30 })], { anchor: "toe" }),
  side("calf_raise_step", [ang(0, 0, 0, 25, 150, { ft: 120 }), ang(0, 0, 0, 25, 150, { ft: 35 })], {
    anchor: "toe",
    shapes: [{ kind: "rect", at: "toe1", x: -4, y: 3, w: 24, h: "floor" }],
  }),
  front("pec_deck", [
    ang(0, 28, 0, 88, 178, { th2: -28, sh2: 0, a2: -88, f2: -178, len: { th: 0.5 } }),
    ang(0, 28, 0, 88, 178, { th2: -28, sh2: 0, a2: -88, f2: -178, len: { th: 0.5, a: 0.25 } }),
  ], { shapes: [{ kind: "rect", at: "hip", x: -14, y: 4, w: 28, h: 5 }] }),
  side("face_pull", [
    ang(-3, 0, 0, 92, 92),
    ang(-6, 0, 0, -80, 125, { len: { a: 0.5 } }),
  ], { cable: [66, -44], shapes: [{ kind: "line", from: ["hip", 67, -46], to: "floor" }] }),
  side("cable_crunch", [
    body(0, { leg: [-28, 28], arm: [9, -50] }, { th: 0, sh: -90, th2: 0, sh2: -90 }),
    body(68, { leg: [-28, 28], arm: [51, -3] }, { th: 0, sh: -90, th2: 0, sh2: -90, bend: 6, hd: 105 }),
  ], { anchor: "knee", cable: [34, -78] }),
  side("assisted_pull_up", [ang(0, 0, -90, 178, 180), ang(0, 0, -90, 0, 180)], { anchor: "wrist", ground: false }),
  side("incline_press", [
    body(-55, { leg: [28, 28], arm: [0, 0] }, { a: 180, f: 180, a2: 180, f2: 180 }),
    body(-55, { leg: [28, 28], arm: [0, 0] }, { a: 45, f: 180, a2: 45, f2: 180 }),
  ], { anchor: "hip", shapes: [
    { kind: "line", from: ["hip", -5, 6], to: ["shoulder", -8, 3] },
    { kind: "rect", at: "hip", x: -8, y: 5, w: 22, h: 5 },
    { kind: "line", from: ["hip", 0, 9], to: "floor" },
  ] }),
  front("arnold_press", [
    ang(0, 5, 3, 12, 180, { th2: -5, sh2: -3, a2: -12, f2: -180, len: { a: 0.75, f: 0.9 } }),
    ang(0, 5, 3, 75, 180, { th2: -5, sh2: -3, a2: -75, f2: -180 }),
    ang(0, 5, 3, 165, 178, { th2: -5, sh2: -3, a2: -165, f2: -178 }),
  ]),

  // ───────────── Cardio machines ─────────────
  side("treadmill", STRIDE, { anchor: "hip", shapes: [
    { kind: "rect", at: "hip", x: -44, y: 57, w: 88, h: 4 },
    { kind: "line", from: ["hip", 42, 56], to: ["hip", 36, -14] },
    { kind: "line", from: ["hip", 36, -14], to: ["hip", 27, -14] },
  ] }),
  side("bike", TURN.map((d) => body(28, { leg: wheel(12, 38, 11, 11, d), leg2: wheel(12, 38, 11, 11, d + 180), arm: [44, -14] })), {
    anchor: "hip",
    shapes: [
      { kind: "circle", at: "hip", x: 12, y: 38, r: 6 },
      { kind: "line", from: ["hip", -7, 5], to: ["hip", 8, 5] },
      { kind: "line", from: ["hip", 1, 6], to: ["hip", 12, 38] },
      { kind: "line", from: ["hip", 12, 38], to: ["hip", 44, 30] },
      { kind: "line", from: ["hip", 44, -10], to: "floor" },
    ],
  }),
  side("elliptical", TURN.map((d) => {
    const swing = 9 * Math.cos((d * Math.PI) / 180);
    return body(5, { leg: wheel(2, 47, 16, 6, d), leg2: wheel(2, 47, 16, 6, d + 180), arm: [26 - swing, -22], arm2: [26 + swing, -22] });
  }), {
    anchor: "hip",
    shapes: [
      { kind: "line", from: ["hip", 40, -28], to: "floor" },
      { kind: "rect", at: "hip", x: -28, y: 55, w: 72, h: 4 },
    ],
  }),
  side("rower", [
    body(25, { leg: [28, 9], arm: [50, -14] }),
    body(8, { leg: [54, 9], arm: [44, -20] }),
    body(-20, { leg: [54, 9], arm: [6, -18] }),
    body(8, { leg: [54, 9], arm: [44, -20] }),
  ], { cable: [58, -10], shapes: [
    { kind: "rect", at: "ankle1", x: -72, y: -3, w: 96, h: 4 },
    { kind: "line", from: ["hip", 60, -14], to: "floor" },
  ] }),

  // ───────────── Legs ─────────────
  side("split_squat", [
    body(6, { leg: [8, 55], leg2: [-34, 37], arm: [3, 3] }),
    body(12, { leg: [8, 33], leg2: [-34, 15], arm: [6, 4] }),
  ], { shapes: [{ kind: "rect", at: "ankle2", x: -14, y: 3, w: 24, h: "floor" }] }),
  side("step_up", [
    body(14, { leg: [16, 37], leg2: [-6, 55], arm: [8, 4] }),
    body(0, { leg: STAND, leg2: [-3, 55], arm: [2, 3] }),
  ], { shapes: stepBox }),
  side("jump_squat", [
    ang(35, 80, -20, 90, 90),
    ang(0, 0, 0, -25, -15, { dy: -16 }),
  ], { note: "Jump up, land softly" }),
  side("lunge_jump", [lungeDown, lungeAir, flip(lungeDown), { ...flip(lungeAir) }], { anchor: "hip", note: "Switch legs in the air, land softly" }),
  side("pistol_box", [
    ang(0, 0, 0, 90, 90, { th2: 32, sh2: 32 }),
    ang(32, 80, -12, 90, 90, { th2: 84, sh2: 84 }),
  ], { shapes: [{ kind: "rect", at: "hip", frame: 1, x: -20, y: 4, w: 24, h: "floor" }] }),
  front("cossack", [
    cossack,
    body(0, { leg: [32.6, 45.4], leg2: [-32.6, 45.4, -1], arm: [5, -24], arm2: [-5, -24, 1] }),
    { ...mirror(cossack), dx: 0 },
    body(0, { leg: [32.6, 45.4], leg2: [-32.6, 45.4, -1], arm: [5, -24], arm2: [-5, -24, 1] }),
  ], { anchor: "ankle" }),

  // ───────────── Cardio without equipment ─────────────
  side("burpee", [
    ang(0, 0, 0, 0, 0),
    CROUCH,
    { ...PLANK, dx: -40 },
    CROUCH,
    { ...HANDS_UP, dy: -14 },
  ], { note: "Hands down, plank, back in, jump" }),
  side("boxing", [
    body(6, { ...FEET_APART, arm: guard, arm2: guard }),
    body(10, { ...FEET_APART, arm: [45, -38], arm2: guard }),
    body(6, { ...FEET_APART, arm: guard, arm2: guard }),
    body(12, { ...FEET_APART, arm: guard, arm2: [46, -38] }),
  ], { note: "Punch, then hands back to your face" }),
  front("jump_rope", [
    ang(0, 3, 3, 25, 65, { th2: -3, sh2: -3, a2: -25, f2: -65 }),
    ang(0, 3, 3, 25, 65, { th2: -3, sh2: -3, a2: -25, f2: -65, dy: -9 }),
  ], { headroom: 14, note: "Small, light jumps" }),
  front("skater", [skate, skateAir, mirror(skate), skateAir], { note: "Leap side to side, land softly" }),

  // ───────────── Push ─────────────
  side("chair_dip", [
    body(0, { leg: [48, 24], arm: [-8, 3] }),
    body(0, { leg: [48, 8], arm: [-8, -13] }),
  ], { anchor: "wrist", shapes: [{ kind: "rect", at: "wrist1", x: -24, y: 2, w: 28, h: "floor" }] }),
  top("archer_push_up", [archer(0), archer(6), archer(0), archer(-6)], { anchor: "ankle", shapes: [] }),
  side("handstand", [ang(180, 180, 180, 0, 0)], { ...hold, anchor: "wrist", shapes: [
    { kind: "line", from: ["ankle1", -8, -4], to: "floor" },
  ] }),
  side("chaturanga", [ang(78, -78, -78, -90, 0)], hold),

  // ───────────── Pull ─────────────
  side("towel_row", [
    body(-25, { leg: [23.7, 50.8], arm: [24, -28] }),
    body(-8, { leg: [7.8, 55.5], arm: [8.1, -23.3] }),
  ], { cable: [38, -26], shapes: [{ kind: "line", from: ["hip", 40, -58], to: "floor" }] }),
  side("supported_row", [
    body(70, { leg: [4, 53], leg2: [-14, 53], arm: [34, 27], arm2: [52, 14, 1] }),
    body(70, { leg: [4, 53], leg2: [-14, 53], arm: [13, 3], arm2: [52, 14, 1] }),
  ], { shapes: [{ kind: "rect", at: "wrist2", x: -8, y: 3, w: 26, h: "floor" }] }),
  top("snow_angel", [
    ang(-90, 93, 93, 102, 98, { th2: 87, sh2: 87, a2: 78, f2: 82 }),
    ang(-90, 93, 93, 0, 0, { th2: 87, sh2: 87, a2: 180, f2: 180 }),
    ang(-90, 93, 93, -65, -72, { th2: 87, sh2: 87, a2: 245, f2: 252 }),
    ang(-90, 93, 93, 0, 0, { th2: 87, sh2: 87, a2: 180, f2: 180 }),
  ], { note: "Face down, seen from above", shapes: [{ kind: "rect", at: "hip", x: -84, y: -24, w: 146, h: 48, mat: true }] }),
  side("prone_raise", [ang(88, -90, -90, 88, 88), ang(84, -90, -90, 112, 112)], { anchor: "hip" }),
  side("inverted_row", [
    body(-70, { leg: [52.6, 19.1], arm: [-33.8, -52] }),
    body(-52, { leg: [44.1, 34.4], arm: [-42.3, -36.7, 1] }),
  ], { shapes: [
    { kind: "rect", at: "wrist1", x: -4, y: -6, w: 74, h: 5 },
    { kind: "line", from: ["wrist1", 66, -3], to: "floor" },
  ] }),

  // ───────────── Core ─────────────
  side("side_plank", [ang(77, -77, -77, 0, 90, { a2: 180, f2: 180 })], { ...hold, note: "Hold, then switch sides" }),
  side("bicycle", (() => {
    const p = body(-72, { leg: [30, -26], leg2: [55, -8], arm: [-44, -20], arm2: [-44, -20] }, { hd: -58, bend: 3 });
    return [p, flip(p)];
  })(), { anchor: "hip", note: "Elbow towards the opposite knee" }),
  top("fire_hydrant", [
    ang(-90, 0, 90, 0, 0, { th2: 180, sh2: 90, a2: 180, f2: 180, len: { th: 0.3, a: 0.3, f: 0.1 } }),
    ang(-90, 0, 90, 0, 0, { th2: 180, sh2: 90, a2: 180, f2: 180, len: { th: 0.95, th2: 0.3, a: 0.3, f: 0.1 } }),
  ], { note: "From above: lift the knee out to the side", shapes: [{ kind: "rect", at: "hip", x: -66, y: -18, w: 106, h: 52, mat: true }] }),
  side("bear_crawl", [crawl(8, -8, -8, 8), crawl(0, 0, 0, 0, 0, 5), crawl(-8, 8, 8, -8), crawl(0, 0, 0, 0, 5, 0)], { anchor: "hip" }),
  top("plank_jack", [
    ang(-90, 93, 93, 35, 0, { th2: 87, sh2: 87, a2: 145, f2: 180, len: { a: 0.6, f: 0.4 } }),
    ang(-90, 68, 68, 35, 0, { th2: 112, sh2: 112, a2: 145, f2: 180, len: { a: 0.6, f: 0.4 } }),
  ]),

  // ───────────── Yoga: standing ─────────────
  side("sun_salutation", [
    HANDS_UP,
    FOLD,
    { ...PLANK, dx: -60 },
    body(48, { leg: [-55.8, 0], arm: [32, 0] }, { bend: -4, hd: 20, dx: -65 }),
    { ...ang(106, -27, -27, 0, 0), dx: -37 },
    FOLD,
  ], { note: "One breath for each position" }),
  front("warrior_2", [body(0, { ...WARRIOR_LEGS, arm: [40, -36], arm2: [-40, -36] })], hold),
  front("side_angle", [body(52, { ...WARRIOR_LEGS, arm: [27, 2, 1], arm2: [64, -56] })], hold),
  front("triangle", [body(72, { leg: [26, 49], leg2: [-26, 49], arm: [25, 27], arm2: [34, -51] })], hold),
  side("crescent", [body(0, { leg: [30, 34], leg2: [-44, 34], arm: [3, -75] })], hold),
  side("low_lunge", [body(-4, { leg: [34, 24], arm: [0, -75] }, { th2: -31, sh2: -90 })], hold),
  side("warrior_3", [ang(88, 0, 0, 92, 92, { th2: -90, sh2: -90 })], hold),
  side("standing_fold", [FOLD], hold),
  side("dolphin", [ang(146, -25, -25, 0, 90, { hd: 232 })], hold),

  // ───────────── Yoga: floor ─────────────
  side("cat_cow", [
    ang(70, 0, -90, 0, 0, { bend: 9, hd: 130 }),
    ang(70, 0, -90, 0, 0, { bend: -6, hd: 35 }),
  ], { anchor: "knee", note: "Round up, then arch down" }),
  side("child", [body(86, { leg: [0, 7], arm: [73, 5, 1] }, { th: 75, sh: -90, th2: 75, sh2: -90, bend: 6, hd: 94 })], hold),
  side("up_dog", [ang(25, -82, -82, 0, 0, { bend: -4, hd: 5 })], hold),
  side("camel", [body(-32, { leg: [-28, 28], arm: [-6, -5] }, { th: 0, sh: -90, th2: 0, sh2: -90, bend: -5, hd: -70 })], { ...hold, anchor: "knee" }),
  side("pigeon", [body(50, { leg: [6, 6], leg2: [-55.6, 6], arm: [52, 6, -1] }, { th: 80, sh: -86, len: { sh: 0.7, sh2: 1 }, bend: 3 })], { ...hold, anchor: "hip" }),
  side("thread_needle", [
    body(122, { leg: [-28, 28], arm: [-4, 26, 1], arm2: [68, 26, 1] }, { th: 0, sh: -90, th2: 0, sh2: -90, bend: 4, hd: 88 }),
  ], { ...hold, anchor: "knee" }),
  side("happy_baby", [body(-90, { leg: [-20, -36], arm: [-20, -36] })], { ...hold, anchor: "hip" }),
  side("legs_up_wall", [ang(-90, 180, 180, 90, 90)], { ...hold, anchor: "hip", shapes: [
    { kind: "line", from: ["ankle1", 7, -6], to: "floor" },
  ] }),
  front("butterfly", [
    ang(0, 82, -78, 5, 0, { th2: -82, sh2: 78, a2: -5, f2: 0, len: { th: 0.95, sh: 0.85, a: 0.95, f: 0.95 } }),
  ], hold),
  front("alternate_nostril", [
    body(0, { leg: [-8, 13], leg2: [8, 13, -1], arm: [4, -47, 1], arm2: [-19, -2] }),
  ], { ...hold, note: "Breathe slowly, one nostril at a time" }),
  top("savasana", [ang(-90, 98, 98, 62, 68, { th2: 82, sh2: 82, a2: 118, f2: 112 })], { ...hold, note: "Seen from above. Relax completely" }),
  top("supine_twist", [ang(-90, 22, 85, 0, 0, { th2: 90, sh2: 90, a2: 180, f2: 180 })], {
    ...hold, note: "Seen from above. Hold, then switch sides",
    shapes: [{ kind: "rect", at: "hip", x: -66, y: -26, w: 130, h: 56, mat: true }],
  }),
];
