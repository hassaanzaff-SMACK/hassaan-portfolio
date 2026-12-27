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

// Three people inside one circle.
const team = n => build(n, () => {
  if (random() < .16) { const a = rnd(0, TAU), r = 2.55 + rnd(-.04, .04); return [[cos(a) * r, -1.45 + rnd(-.03, .03), sin(a) * r], AMBER]; }
  const i = floor(random() * 3), a = i / 3 * TAU + PI / 2, cx = cos(a) * 1.3, cz = sin(a) * 1.3, c = [AMBER, ICE, MINT][i];
  if (random() < .3) return [onBall(cx, 1.12, cz, .46), random() < .15 ? PEARL : c];
  const t = Math.pow(random(), .7), b = rnd(0, TAU), r = .86 * Math.pow(t, .42); // shoulders widening to the floor
  return [[cx + cos(b) * r, .5 - t * 1.9, cz + sin(b) * r], random() < .15 ? PEARL : c];
});

// A puzzle cube with its top layer mid-turn.
const cube = n => build(n, () => {
  const axis = floor(random() * 3), s = pick([-1, 1]), i = floor(random() * 3), j = floor(random() * 3), k = random();
  let u = rnd(-.4, .4), v = rnd(-.4, .4);
  if (k < .55) { if (random() < .5) u = pick([-1, 1]) * .4; else v = pick([-1, 1]) * .4; }
  const p = [0, 0, 0], sheet = axis * 2 + (s > 0 ? 1 : 0);
  p[axis] = s * 1.5; p[(axis + 1) % 3] = i - 1 + u; p[(axis + 2) % 3] = j - 1 + v;
  if (p[1] > .5) { const c = cos(.5), d = sin(.5), x = p[0]; p[0] = x * c - p[2] * d; p[2] = x * d + p[2] * c; }
  return [p, [AMBER, ICE, MINT, PEARL, CORAL, VIOLET][sheet]];
});

// A plan: one goal, three streams of work, their tasks.
const plan = n => {
  const boxes = [[0, 1.75, .62, .3, AMBER]], lines = [];
  [-1.95, 0, 1.95].forEach((x, i) => {
    const c = [ICE, MINT, CORAL][i];
    boxes.push([x, .25, .52, .25, c]); lines.push([0, 1.45, 0, 1], [0, 1, x, 1], [x, 1, x, .5]);
    [-.5, .5].forEach(d => { boxes.push([x + d, -1.25, .34, .2, c]); lines.push([x, 0, x, -.55], [x, -.55, x + d, -.55], [x + d, -.55, x + d, -1.05]); });
  });
  return build(n, () => {
    if (random() < .2) { const [a, b, c, d] = pick(lines), t = random(); return [[a + (c - a) * t + rnd(-.015, .015), b + (d - b) * t + rnd(-.015, .015), rnd(-.02, .02)], PEARL]; }
    const [x, y, w, h, c] = pick(boxes), edge = random() < .6, side = random() < h / (w + h);
    const p = edge ? (side ? [pick([-w, w]), rnd(-h, h)] : [rnd(-w, w), pick([-h, h])]) : [rnd(-w, w), rnd(-h, h)];
    return [[x + p[0], y + p[1], edge ? rnd(-.14, .14) : pick([-.14, .14])], c];
  });
};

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

// A chess knight's head in profile, facing left. Also the outline of the pieces in Chess.jsx.
export const KNIGHT = [[-.5,0],[.5,0],[.56,.35],[.52,.8],[.36,1.2],[.12,1.5],[-.02,1.78],[-.1,1.52],[-.34,1.36],[-.58,1.02],[-.72,.78],[-.6,.6],[-.42,.62],[-.22,.76],[-.16,.62],[-.36,.36]];
const inside = (x, y, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
const knight = n => build(n, () => {
  if (random() < .2) { // turned base
    const a = rnd(0, TAU), [r, y] = pick([[.78, -.32], [.78, -.2], [.62, -.08], [.55, 0]]);
    return [[cos(a) * r, y + rnd(-.03, .03), sin(a) * r], AMBER];
  }
  if (random() < .45) { // bright edge
    const i = floor(random() * KNIGHT.length), [ax, ay] = KNIGHT[i], [bx, by] = KNIGHT[(i + 1) % KNIGHT.length], u = random();
    return [[ax + (bx - ax) * u, ay + (by - ay) * u, rnd(-.24, .24)], PEARL];
  }
  let x, y;
  do { x = rnd(-.75, .6); y = rnd(0, 1.8); } while (!inside(x, y, KNIGHT));
  return [[x, y, pick([-1, 1]) * .24], AMBER];
});

// Loose clouds hanging around the flight path.
const PUFFS = [[-6, 4.6, -5, 1.5], [-1, 6.2, -9, 2.1], [6, 4.8, -7, 1.8], [12, 6, -10, 2.3], [-11, 5.6, -10, 2], [2.5, .4, -9, 1.3]];
const clouds = n => build(n, () => {
  const [x, y, z, r] = pick(PUFFS), lobe = floor(rnd(-2, 3)), p = onBall(0, 0, 0, r * (1 - abs(lobe) * .24) * Math.pow(random(), .3));
  return [[x + p[0] + lobe * r * .85, y + abs(p[1]) * .72, z + p[2] * .6], random() < .75 ? PEARL : ICE];
});

// A winner's cup.
const trophy = n => build(n, () => {
  const k = random(), a = rnd(0, TAU), ring = (r, y, c) => [[cos(a) * r, y, sin(a) * r], c];
  if (k < .2) { const s = pick([-1, 1]), t = rnd(-1.5, 1.5); return [[s * (1 + cos(t) * .55) + rnd(-.04, .04), 1 + sin(t) * .5, rnd(-.05, .05)], VIOLET]; }
  if (k < .32) return ring(1.08 + rnd(-.03, .03), 1.62, PEARL);
  if (k < .44) return ring(.13 + rnd(0, .03), rnd(-.55, 0), ICE);
  if (k < .6) return ring(rnd(.6, .7), rnd(-.85, -.55), CORAL);
  const u = random();
  return ring(1.05 * Math.pow(u, .42), u * 1.6, random() < .8 ? ICE : VIOLET);
});

// The same heart curve that 3D Dynamics draws.
const ROSE = [1, .2, .42];
const heart = n => build(n, () => {
  const t = rnd(0, TAU), j = () => rnd(-.75, .75), fill = random() < .3 ? Math.sqrt(random()) : 1;
  const x = 16 * sin(t) ** 3, y = 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t);
  return [[(x * fill + j()) * .2, (y * fill + j()) * .2, (rnd(-PI / 2, PI / 2) * 4 + j()) * .2 * (1.3 - fill * .5)], random() < .82 ? ROSE : PEARL];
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

// Hassaan, sampled from public/hassaan-cutout.webp (the photo without its background).
export const PORTRAIT_HEIGHT = 7;

function portrait(n, img) {
  const W = 400, H = Math.round(W * img.height / img.width), c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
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
  { make: team, at: up(PLACE.skills, 2.2), scale: 1.05, spin: .3, tilt: .16, gain: .8 },
  { make: cube, at: up(PLACE.skills, 2.2), scale: 1.05, spin: .35, tilt: .45, gain: .85 },
  { make: plan, at: up(PLACE.skills, 2.2), scale: 1.05, sway: .45, gain: .9 },
  { make: crown, at: up(PLACE.ludo, 4.3), scale: .85, spin: .35, tilt: .12 },
  { make: spiral, at: up(PLACE.descent, -4.4), scale: 1, spin: -.5 },
  { make: knight, at: up(PLACE.chess, 4), scale: 1.2, spin: .4, gain: .85 },
  { make: clouds, at: PLACE.flappy, scale: 1, gain: .55 },
  { make: trophy, at: up(PLACE.hockey, 3.2), scale: 1.05, spin: .4 },
  { make: heart, at: up(PLACE.heart, 2.9), scale: 1, sway: .55, gain: .7, burst: true },
  { make: brain, at: up(PLACE.mind, 2.6), scale: 1.75, yaw: 1.05, sway: .5, tilt: .12, gain: .75 },
  { make: gears, at: up(PLACE.mind, 2.6), scale: 1.25, sway: .45 },
  { make: market, at: up(PLACE.mind, 2.6), scale: 1.3, sway: .4, gain: .8 },
  { make: portrait, at: up(PLACE.finale, 1.2), scale: 1, gain: .76 },
];
