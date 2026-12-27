// The forms the particles take, in the order film.morph counts them.
// Each returns { pos, col } around its own centre, in world units.
import { Vector3 } from 'three';
import { PLACE } from '../film';

const { random, sin, cos, PI, sqrt, floor, abs } = Math;
const TAU = PI * 2;
const rnd = (a, b) => a + random() * (b - a);
const pick = list => list[floor(random() * list.length)];
const ICE = [.72, .92, 1], VIOLET = [.42, .38, 1], AMBER = [1, .62, .25], CORAL = [1, .3, .26], MINT = [.35, .95, .75], PEARL = [1, .94, .86];

function build(n, fn) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [p, c] = fn(i), g = rnd(.55, 1.1);
    pos.set(p, i * 3);
    col.set([c[0] * g, c[1] * g, c[2] * g], i * 3);
  }
  return { pos, col };
}

function onBall(cx, cy, cz, r) {
  const u = rnd(-1, 1), a = rnd(0, TAU), s = sqrt(1 - u * u);
  return [cx + r * s * cos(a), cy + r * u, cz + r * s * sin(a)];
}

const halo = n => build(n, () => {
  // Mostly dust hanging in the air behind, with one thin ring in orbit.
  if (random() < .62) return [[rnd(-20, 20), rnd(-2.2, 11), rnd(-26, 2)], random() < .5 ? ICE : VIOLET];
  const r = 3.5 + Math.pow(random(), 2.2) * 2.6, a = rnd(0, TAU), y = rnd(-1, 1) * .03 * r;
  return [[cos(a) * r, y + sin(a) * r * .28, sin(a) * r], random() < .5 ? ICE : VIOLET];
});

const streams = n => build(n, i => {
  const z = rnd(-24, 22), arm = i % 5, a = arm / 5 * TAU + z * .16 + rnd(-.14, .14), r = 2.7 + rnd(-.25, .25) + (random() < .1 ? rnd(0, 2) : 0);
  return [[cos(a) * r, sin(a) * r * .86, z], [VIOLET, ICE, PEARL, VIOLET, CORAL][arm]];
});

// A crown: band, five points and a jewel on each.
const crown = n => build(n, () => {
  const R = 1.7, k = random();
  if (k < .16) {
    const a = floor(random() * 5) / 5 * TAU;
    return [onBall(cos(a) * R * 1.12, 1.62, sin(a) * R * 1.12, .17), CORAL];
  }
  const a = rnd(0, TAU);
  if (k < .42) {
    const t = rnd(0, TAU);
    return [[cos(a) * (R + cos(t) * .09), -.55 + sin(t) * .13, sin(a) * (R + cos(t) * .09)], AMBER];
  }
  const f = (a / TAU * 5) % 1, tip = abs(f - .5) * 2, top = -.35 + Math.pow(tip, 1.2) * 1.8;
  const y = random() < .35 ? top : rnd(-.45, top), flare = 1 + (y + .45) * .065;
  return [[cos(a) * R * flare, y, sin(a) * R * flare], random() < .85 ? AMBER : PEARL];
});

const spiral = n => build(n, i => {
  const u = Math.pow(random(), .75), r = .25 + u * 8, a = u * 13 + (i % 3) / 3 * TAU + rnd(-.1, .1);
  return [[cos(a) * r, u * u * 7.5 + rnd(-.08, .08), sin(a) * r], u < .3 ? AMBER : random() < .7 ? MINT : PEARL];
});

// Two folded hemispheres, a cerebellum and a stem.
const brain = n => build(n, () => {
  const k = random();
  if (k < .1) { const p = onBall(0, 0, 0, 1); return [[p[0] * .72, p[1] * .34 - .62 + sin(p[1] * 26) * .02, p[2] * .5 - .95], VIOLET]; }
  if (k < .13) { const a = rnd(0, TAU), y = rnd(-1.35, -.55); return [[cos(a) * .17, y, sin(a) * .17 - .4 + (y + .55) * .25], VIOLET]; }
  const side = random() < .5 ? -1 : 1, p = onBall(0, 0, 0, 1);
  const fold = sin(p[0] * 9 + sin(p[1] * 7) * 1.6) * sin(p[1] * 8 + sin(p[2] * 6) * 1.8) * sin(p[2] * 7 + p[0] * 3);
  const r = 1 + (abs(fold) < .1 ? -.12 : .05);
  let x = p[0] * .8 * r, y = p[1] * 1.02 * r, z = p[2] * 1.6 * r;
  if (y < -.35) y = -.35 + (y + .35) * .45;
  x = side * Math.max(.05, abs(x) * 1.25 + .06);
  return [[x, y, z], abs(fold) < .1 ? VIOLET : random() < .12 ? CORAL : ICE];
});

// Two meshing gears.
const gears = n => {
  const gear = (cx, cy, R, teeth, phase, c) => {
    const a = rnd(0, TAU), tooth = sin(a * teeth + phase) > 0 ? R : R * .82, k = random(), side = pick([-1, 1]) * .24;
    let r, z;
    if (k < .34) { r = tooth; z = rnd(-.24, .24); }
    else if (k < .8) { r = rnd(R * .58, tooth); z = side; }
    else if (k < .9) { r = R * .26; z = rnd(-.24, .24); }
    else { const spoke = floor(random() * 5) / 5 * TAU, q = rnd(R * .26, R * .58), o = rnd(-.07, .07); return [[cx + cos(spoke) * q - sin(spoke) * o, cy + sin(spoke) * q + cos(spoke) * o, side * .6], c]; }
    return [[cx + cos(a) * r, cy + sin(a) * r, z], random() < .1 ? PEARL : c];
  };
  return build(n, () => random() < .62 ? gear(-.75, -.35, 1.6, 12, 0, ICE) : gear(1.42, .95, 1, 8, 1.4, AMBER));
};

const market = n => {
  const move = [.35, .3, -.28, .42, .25, -.36, -.12, .5, .34, -.2, .48, .4];
  let y = -1.5;
  const bars = move.map((m, i) => { const o = y; y += m; return [(i - 5.5) * .46, Math.min(o, y), Math.max(o, y), m > 0]; });
  return build(n, () => {
    const [x, lo, hi, up] = pick(bars), c = up ? MINT : CORAL;
    if (random() < .16) return [[x + rnd(-.012, .012), rnd(lo - .26, hi + .26), rnd(-.012, .012)], c];
    const f = floor(random() * 3), s = pick([-1, 1]) * .15, u = rnd(-.15, .15);
    return [f === 0 ? [x + s, rnd(lo, hi), u] : f === 1 ? [x + u, rnd(lo, hi), s] : [x + u, pick([lo, hi]), rnd(-.15, .15)], c];
  });
};

// Outline of Hassaan, traced in pixels on the original 863 x 1152 photo.
const OUTLINE = [[470,165],[520,205],[558,250],[560,350],[568,375],[562,430],[545,440],[525,490],[530,525],[590,570],[720,615],[745,660],[775,800],[793,940],[790,1040],[770,1090],[700,1110],[715,1152],[155,1152],[165,1080],[140,1060],[107,900],[115,760],[150,620],[290,570],[362,520],[365,485],[345,445],[325,440],[314,385],[335,365],[317,290],[335,225],[390,185],[430,175]];
export const PORTRAIT_HEIGHT = 7;

function portrait(n, img) {
  const W = 400, H = Math.round(W * img.height / img.width), c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.beginPath();
  OUTLINE.forEach(([a, b]) => x.lineTo((a - 34) / 829 * W, (b - 120) / 1032 * H));
  x.clip();
  x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, lift = v => Math.pow(v / 255, 1.25) * 1.15 + .035;
  const face = H * .42;
  return build(n, () => {
    let px = 0, py = 0, i = 0, l = 0;
    for (let t = 0; t < 80; t++) {
      px = floor(random() * W); py = floor(random() < .55 ? random() * face : random() * H); i = (py * W + px) * 4;
      l = (d[i] * .4 + d[i + 1] * .45 + d[i + 2] * .15) / 255;
      if (d[i + 3] > 128 && random() < .16 + l) break;
    }
    const s = PORTRAIT_HEIGHT / H;
    return [[(px + random() - W / 2) * s, (H / 2 - py - random()) * s, l * .5 - .25], [lift(d[i]), lift(d[i + 1]), lift(d[i + 2])]];
  });
}

const up = (v, y) => new Vector3(v.x, v.y + y, v.z);
// centre, scale, spin (radians per second), sway (radians), tilt
export const FORMS = [
  { make: halo, at: PLACE.glasses, scale: 1, spin: .03, gain: .8 },
  { make: streams, at: PLACE.tunnel, scale: 1 },
  { make: crown, at: up(PLACE.ludo, 4.3), scale: .85, spin: .35, tilt: .12 },
  { make: spiral, at: up(PLACE.descent, -4.4), scale: 1, spin: -.5 },
  { make: brain, at: up(PLACE.mind, 2.6), scale: 1.75, yaw: 1.05, sway: .5, tilt: .12, gain: .75 },
  { make: gears, at: up(PLACE.mind, 2.6), scale: 1.25, sway: .45 },
  { make: market, at: up(PLACE.mind, 2.6), scale: 1.3, sway: .4, gain: .8 },
  { make: portrait, at: up(PLACE.finale, 1.2), scale: 1, gain: .76 },
];
