// Ever Given timeline — adapted from the Mississippi story.ts camera grammar.
// Shot boundaries TIMED 2026-12-06 to voice/words.json (256 words,
// 68.965 s, 23 sentences, TTS speed 135, voice avocado_v2:vdc_3756, same
// estimated-timing method as Vasa/Hindenburg): cuts land on the last word of
// the outgoing sentence, 0-3 f before the next sentence where the crossfade
// allows. TOTAL 2069 f = 68.965 s at 30 fps.
// Beats (words.json sentence starts, seconds): hook 0-4.62, setting
// 4.62-13.18, sandstorm 13.18-19.91, wedged 19.91-26.13, queue+snap
// 26.13-33.86, deadpan 33.86-42.25, bank effect 42.25-50.90, pool analogy
// 50.90-54.72, consequence 54.72-58.79, callback 58.79-68.97.
// Boundaries (f): 139, 395, 597, 784, 1016, 1267, 1527, 1642, 1764.
// Every visual reaction lands 0-3 frames before its word (LEAD in cast.ts).
// Canal geometry: the Suez runs along +x; east bank z = +15, west bank
// z = -15 (the canal is ~30 m wide in world units, the ship 60 long — a
// 30 deg yaw wedges bow to the east bank and stern to the west bank).
export const FPS = 30;
export const TOTAL = 2069;
export const D0 = 0.0; // canal water surface (m)
export const PARK: V3 = [70, D0, -75]; // analogy lawn (kept from the bridge world)
export const BOWL_AT: V3 = [78, D0, -66]; // pool-analogy spot: the kid at the pool's far edge, clear of the swing frame and sand pit
export const POOL_AT: V3 = [78, D0, -71]; // the swimming pool itself, between the camera and the kid
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- canal / ship physics (tau = story time in seconds) ----------------
// Kept names from the Vasa template so world.ts / cast.ts contracts survive
// the rename:
//   shipX = ship centre along the canal, heelDeg = roll in the storm,
//   sinkY = (unused here, kept 0 — the ship never sinks), pitchDeg = bow
//   rising as it digs into the bank. yawDeg / driftZ are new: the swing
//   across the canal that wedges the ship.
export const SAND0 = 13.183, SAIL0 = 15.461, DRIFT0 = 18.304; // sandstorm / containers catch the wind / ship drifts sideways
export const BOW0 = 19.913, STERN0 = 21.727, WEDGE0 = 23.439; // bow digs east bank / stern swings west bank / wedged across
export const QUEUE0 = 26.128, SNAP = 30.271; // ships queue behind / snap: 12% of world trade stuck
export const LUCKILY = 33.86, UNLUCKY = 36.831;
export const BANK0 = 42.246, SQUEEZE0 = 44.138, PULL0 = 48.986; // bank effect explained / water squeezed / stern pulled
export const POOL0 = 50.904, WIDEN0 = 54.724; // pool analogy / canal widened
export const TIDE0 = 58.79, DIGGER0 = 63.51, SAILON0 = 66.405; // spring tide frees her / little digger famous / sails on
export const shipX = (tau: number) => lin([[-10, -70], [SAND0, -8], [BOW0, 0], [TIDE0, 0], [DIGGER0, 8], [SAILON0, 22], [70, 34]], tau);
export const yawDeg = (tau: number) =>
  lin([[0, 0], [SAIL0, 0], [DRIFT0, 4], [BOW0, 12], [STERN0, 22], [WEDGE0, 30], [TIDE0, 30], [DIGGER0, 18], [SAILON0, 2], [70, 0]], tau);
export const driftZ = (tau: number) => lin([[0, 0], [DRIFT0, 0], [WEDGE0, 4], [TIDE0, 4], [SAILON0, 0], [70, 0]], tau);
export const heelDeg = (tau: number) =>
  lin([[0, 0], [SAND0, 0], [DRIFT0, 3], [WEDGE0, 5], [SNAP, 2], [TIDE0, 0], [70, 0]], tau);
export const sinkY = (_tau: number) => 0; // the Ever Given never sank; kept for the shipAt contract
export const pitchDeg = (tau: number) =>
  lin([[0, 0], [BOW0, 0], [STERN0, 2], [WEDGE0, 3], [TIDE0, 0], [70, 0]], tau); // impact pushed the bow up
export type ShipPose = { x: number; heel: number; sink: number; pitch: number; yaw: number; z: number };
export const shipAt = (tau: number): ShipPose => ({
  x: shipX(tau), heel: (heelDeg(tau) * Math.PI) / 180, sink: sinkY(tau), pitch: (pitchDeg(tau) * Math.PI) / 180,
  yaw: (yawDeg(tau) * Math.PI) / 180, z: driftZ(tau),
});
// Bow / stern world positions (ship 60 long, bow at local +x): bow digs the
// east bank (z +15) and stern touches the west bank (z -15) at yaw 30 deg.
export const bowAt = (tau: number): V3 => {
  const p = shipAt(tau), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return [p.x + 30 * c, D0 + 1, p.z + 30 * s];
};
export const sternAt = (tau: number): V3 => {
  const p = shipAt(tau), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return [p.x - 30 * c, D0 + 1, p.z - 30 * s];
};
// Sandstorm haze: 0 before the storm, full by "like a sail", clearing by the snap.
export const sandAt = (tau: number) => smooth((tau - SAND0) / 2) * (1 - smooth((tau - 24) / 6));
// Queue behind the ship: 0 until "Behind it, ships queued", full (369 ships)
// by the snap. world.ts shows up to 8 queued hulls, scaled by this.
export const queueAt = (tau: number) => smooth((tau - QUEUE0) / (SNAP - QUEUE0));
// Spring tide: the water rises and the ship straightens, freed 58.79-63.51 s.
export const tideAt = (tau: number) => smooth((tau - TIDE0) / (DIGGER0 - TIDE0));
// Same contract name as the Hindenburg fireAt() so world.ts / cast.ts keep
// working: 0 = sailing, 1 = wedged fast.
export const fireAt = (tau: number) => smooth((tau - BOW0) / (WEDGE0 - BOW0));

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Crowd = "shore" | "crew" | "water" | "bank" | "tourists" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 139, light: "day", crowd: "shore", tau: (t) => SNAP + t * 0.5, towns: true }, // hook: flash-forward, wedged across the canal
  { id: 2, a: 139, b: 395, light: "day", crowd: "shore", tau: (t) => t, towns: true },   // setting: Suez 2021, the 400 m ship sailing
  { id: 3, a: 395, b: 597, light: "day", crowd: "crew", tau: (t) => t },                  // sandstorm: containers catch the wind like a sail, drift
  { id: 4, a: 597, b: 784, light: "day", crowd: "water", tau: (t) => t },                 // wedged: bow digs east bank, stern swings west
  { id: 5, a: 784, b: 1016, light: "day", crowd: "water", tau: (t) => t },                // queue + snap: 369 waiting, 12% of trade stuck
  { id: 6, a: 1016, b: 1267, light: "day", crowd: "bank", tau: (t) => t },                // deadpan: luckily nobody hurt / unluckily $9.6bn a day
  { id: 7, a: 1267, b: 1527, light: "day", crowd: "bank", tau: (t) => t },                // explanation: the bank effect, water squeezed
  { id: 8, a: 1527, b: 1642, light: "golden", crowd: "none", tau: (t) => t },             // pool analogy: walking too close to the pool edge
  { id: 9, a: 1642, b: 1764, light: "day", crowd: "bank", tau: (t) => t },                // consequence: the canal was widened
  { id: 10, a: 1764, b: TOTAL, light: "golden", crowd: "tourists", tau: (t) => t, towns: true }, // callback: spring tide, tugs, little digger, sails on
];
/** crossfades (frames) at place/time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 2: 8, 6: 6, 8: 8, 9: 8, 10: 8 };
export const FLASH_AT = 139;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** world.ts / cast.ts read this per shot+frame (kept name BridgeState so the
 *  template's world/cast contracts survive the rename). */
export type BridgeState = ShipPose & { sunk: boolean };
export const bridgeState = (id: number, t: number): BridgeState => {
  const tau = SHOTS[id - 1].tau(t);
  const p = shipAt(tau);
  if (id === 10) return { ...p, sunk: false }; // callback: freed, sailing on in golden light
  if (id === 8 || id === 9) return { x: 0, heel: 0, sink: 0, pitch: 0, yaw: (30 * Math.PI) / 180, z: 4, sunk: false }; // park / town: ship off-screen, wedged pose kept for the sign shot
  return { ...p, sunk: false };
};
export const vasaState = bridgeState;

// ---------------- camera ----------------
// Same grammar as the bridge template: smootherstep glides 18-40 f, cuts on big
// jumps, holds creep (push-in 0.15-0.35 %/f, ~0.6 %/f punch), rolls 4-4.6 deg,
// impact kicks decaying over 7 f. Ship position is tracked via shipAt(tau).
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const SX = (id: number, f: number) => shipAt(SHOTS[id - 1].tau(T(f))).x;
const SZ = (id: number, f: number) => shipAt(SHOTS[id - 1].tau(T(f))).z;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// shot 1 (hook, flash-forward wedged ship): wide aerial over the canal, the ship diagonal across it.
const S1a = (f: number) => dolly([-130, 70, -105], [0, 2, 0], pushK(f, 0, 0.0025), { fov: 48 });
const S1b = (f: number) => dolly([-130, 58, -98], [0, 2, 2], pushK(f, 45, 0.001), { fov: 48, roll: -0.04 });
// shot 2 (setting): aerial zoom over the canal as the ship sails in, then a closer pass on the containers.
const S2a = (f: number) => zoom([95, 60, -85], [-15, 2, 0], 44, pushK(f, 139, 0.002));
const S2b = (f: number) => zoom([30, 28, -60], [-10, 2, 0], 42, pushK(f, 240, 0.002));
const S2c = (f: number) => { const x = SX(2, f); return zoom([x - 35, 16, -45], [x, 3, 0], 40, pushK(f, 320, 0.0015, 0.006, 35)); };
// shot 3 (sandstorm / sail / drift): side view tracking the ship as the wind catches the containers.
const S3a = (f: number) => { const x = SX(3, f); return dolly([x - 55, 26, -55], [x, 2, 0], pushK(f, 395, 0.0025), { fov: 42 }); };
const S3b = (f: number) => { const x = SX(3, f); return dolly([x - 55, 22, -58], [x, 3, 0], pushK(f, 470, 0.002), { fov: 38, roll: -0.035 }); };
// shot 4 (bow digs / stern swings): closer, lower, roll as the stern swings across.
const S4a = (f: number) => { const x = SX(4, f); return dolly([x + 48, 7, -2], [x + 26, 1, 15], pushK(f, 597, 0.002), { fov: 40 }); };
const S4b = (f: number) => { const x = SX(4, f); return dolly([x + 55, 9, 28], [x + 26, 1, 15], pushK(f, 660, 0.0015, 0.006, 30), { fov: 44, roll: 0.04 }); };
// shot 5 (queue + snap): high wide showing the queue stretching back behind the wedged ship.
const S5a = (f: number) => dolly([-130, 75, -120], [-30, 2, 0], pushK(f, 784, 0.002), { fov: 46 });
const S5b = (f: number) => dolly([-85, 45, -90], [-20, 2, 0], pushK(f, 880, 0.002), { fov: 42, roll: -0.04 });
// shot 6 (deadpan): bank level, people on the near bank with the wedged ship behind them.
const S6a = (f: number) => { const x = SX(6, f); return dolly([x - 16, 2.5, -23], [x + 4, 1.5, -18.5], pushK(f, 1016, 0.0025), { fov: 48 }); };
const S6b = (f: number) => { const x = SX(6, f); return dolly([x + 10, 2.5, -23], [x - 4, 1.5, -18.5], pushK(f, 1100, 0.002), { fov: 48, roll: -0.04 }); };
// shot 7 (bank effect): low at the stern gap — the water squeezed between stern and west bank.
const S7a = (f: number) => dolly([-48, 5, -24], [-26, 1, -12], pushK(f, 1267, 0.0018), { fov: 40, roll: -0.03 });
const S7b = (f: number) => dolly([-38, 10, -30], [-20, 1, -10], pushK(f, 1380, 0.0018), { fov: 46, roll: 0.04 });
// shot 8 (pool analogy): park, kid at the swimming-pool edge — same lawn as the bridge swing.
const S8a = (f: number) => dolly([BOWL_AT[0] + 0.55, D0 + 1.8, BOWL_AT[2] - 6.5], [BOWL_AT[0] + 0.8, D0 + 1.2, BOWL_AT[2]], pushK(f, 1527, 0.001), { fov: 40 });
const S8b = (f: number) => dolly([BOWL_AT[0] - 1.5, D0 + 2.1, BOWL_AT[2] - 7], [BOWL_AT[0] + 0.6, D0 + 1.2, BOWL_AT[2]], pushK(f, 1580, 0.0015), { fov: 42 });
// shot 9 (consequence): canal officials at the bank, then the widened-canal sign.
const S9a = (f: number) => dolly([-4.7, D0 + 1.5, -40.4], [-4.6, D0 + 0.85, -33], pushK(f, 1642, 0.002), { fov: 42 });
const S9b = (f: number) => zoom([1.3, D0 + 1.6, -36.6], [2.9, D0 + 1.3, -31.2], 42, pushK(f, 1690, 0.0025, 0.004, 24));
// shot 10 (callback, golden): wide over the canal, the freed ship sailing on with tugs around her.
const S10a = (f: number) => zoom([85, 50, -95], [-10, 2, 0], 44, pushK(f, 1764, 0.0016));
const S10b = (f: number) => { const tx = SX(10, f) + 30; return dolly([tx - 30, D0 + 6, 20], [tx, 1, 11], pushK(f, 1920, 0.0025), { fov: 42 }); };

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 45, dur: 37, s: S1b },
  ],
  2: [
    { f: 139, s: S2a },
    { f: 240, dur: 18, s: S2b },
    { f: 320, dur: 18, s: S2c },
  ],
  3: [
    { f: 395, s: S3a },
    { f: 470, dur: 30, s: S3b },
  ],
  4: [
    { f: 597, s: S4a },
    { f: 660, dur: 20, s: S4b },
    { f: 700, dur: 20, s: rolled(S4b, -0.035) },
  ],
  5: [
    { f: 784, s: S5a },
    { f: 880, dur: 18, s: S5b },
  ],
  6: [
    { f: 1016, s: S6a },
    { f: 1100, cut: true, s: S6b },
  ],
  7: [
    { f: 1267, s: S7a },
    { f: 1380, dur: 18, s: S7b },
  ],
  8: [
    { f: 1527, s: S8a },
    { f: 1580, dur: 28, s: S8b },
  ],
  9: [
    { f: 1642, s: S9a },
    { f: 1690, cut: true, s: S9b },
  ],
  10: [
    { f: 1764, s: S10a },
    { f: 1920, cut: true, s: S10b },
  ],
};

// impact kicks: sandstorm gust + bow crunch + stern swing + wedge + snap; flip sign
// every frame, decay over 7 f. Times in story seconds from words.json:
// gust 13.18, bow "bank." 19.91, stern "other." 21.73, wedge "lane." 23.44, snap "ship." 30.27.
const KICKS: [number, number][] = [[13.183, 0.6], [19.913, 1.0], [21.727, 0.8], [23.439, 1.2], [30.271, 1.0]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field + foreground framing ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const shipEyes = (id: number) => (f: number): V3 => [SX(id, f), 2, SZ(id, f)];
export const DOF: Dof[] = [
  { f: 0, cInf: 10, focus: shipEyes(1) },
  { f: 45, dur: 37, cInf: 10, focus: shipEyes(1) },
  { f: 139, cInf: 0 }, // setting aerial (establishing)
  { f: 395, cInf: 12, focus: shipEyes(3) }, // sandstorm CU
  { f: 597, cInf: 12, focus: shipEyes(4) }, // bow digs CU
  { f: 784, cInf: 0 }, // queue wide, kept sharp
  { f: 1016, cInf: 10, focus: (f) => [SX(6, f) - 4, 1.5, -19] }, // deadpan: focus ON the watchers, ship soft behind them
  { f: 1267, cInf: 16, focus: () => [-26, 1, -12] }, // stern gap: the squeezed water
  { f: 1527, cInf: 7 }, // pool: focus = look (kid + pool edge)
  { f: 1642, cInf: 8 }, // bank, officials
  { f: 1690, cInf: 12, focus: () => [3.35, D0 + 1.6, -31.55] }, // widened-canal sign
  { f: 1764, cInf: 0 }, // callback wide, kept sharp
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [
  { a: 1642, b: 1690, kit: "cart", pos: [-3.8, D0, -38.0], s: 0.85, yaw: 0.6 },
];
