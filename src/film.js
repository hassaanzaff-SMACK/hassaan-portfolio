// The film: one timeline that everything else reads.
// Time is measured in scroll units, where 100 units equal one screen height.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Color, Vector2, Vector3 } from 'three';

gsap.registerPlugin(ScrollTrigger);

export const SCENES = [
  { id: 'opening', label: 'Opening', length: 230 },
  { id: 'lens', label: 'About', length: 200 },
  { id: 'ludo', label: 'Ludo', length: 230 },
  { id: 'descent', label: 'Descent', length: 230 },
  { id: 'mind', label: 'Goals', length: 360 },
  { id: 'finale', label: 'Contact', length: 220 },
];
let at = 0;
for (const s of SCENES) { s.start = at; at += s.length; }
export const TOTAL = at;
export const END = TOTAL - 100;
const S = Object.fromEntries(SCENES.map(s => [s.id, s.start]));

// Where each world sits along the camera's path.
export const PLACE = {
  glasses: new Vector3(0, 0, 0),
  tunnel: new Vector3(1.32, 0, -26),
  ludo: new Vector3(0, 0, -86),
  descent: new Vector3(0, 0, -170),
  mind: new Vector3(0, 0, -262),
  finale: new Vector3(0, 0, -340),
};

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Phones and upright tablets: text sits under the scene instead of beside it.
const upright = matchMedia('(max-width: 819px), (max-aspect-ratio: 1/1)');
export let small = upright.matches;
export const touch = matchMedia('(hover: none)').matches;

// Mutable state, written by GSAP and read once per frame by the 3D scene.
export const film = {
  t: 0,
  morph: 0,
  intro: still ? 1 : 0,
  low: new Color('#04090d'), high: new Color('#12323d'), glow: new Color('#6f7cff'),
  glowPower: 0.5,
  landing: 0,
  pointer: new Vector2(), pointerSmooth: new Vector2(),
  pulse: 99,
  market: 0,
};

/* Camera: time, position, look-at target, field of view, roll. x offsets are tighter on phones. */
const k = (t, p, l, fov = 38, roll = 0) => ({ t, v: [...p, ...l, fov, roll] });
const makeKeys = (w = small ? 0 : 1) => [
  k(0, [small ? 0 : -2.7, .35, small ? 15.5 : 12], [small ? 0 : -2.7, small ? -.9 : .1, 0], 38, 0),
  k(70, [-.4 * w, .9, small ? 13 : 9], [-2.3 * w, small ? -.4 : 0, 0], 38, -.03),
  k(130, [1.32, .05, 3.6], [1.32, 0, -4], 40, .02),
  k(175, [1.32, 0, -1.5], [1.32, 0, -20], 58, .2),
  k(S.lens + 40, [1.32, 0, -14], [1.32, 0, -40], 62, .5),
  k(S.lens + 110, [1.32, .2, -36], [1.0, -.4, -60], 58, .15),
  k(S.lens + 160, [.6, 9, -60], [0, -1, -86], 46, 0),
  k(S.ludo + 20, [small ? 0 : -5.5, small ? 17 : 9.8, small ? -64 : -68.3], [small ? 0 : -4.1, small ? -2.5 : .5, -86], 40, 0),
  k(S.ludo + 130, [small ? 5 : 3.6, small ? 16 : 7.6, small ? -65 : -71], [small ? 0 : -3.6, small ? -2.4 : .5, -86], 40, .02),
  k(S.ludo + 185, [8, 13, -98], [2, 0, -140], 50, -.08),
  k(S.descent - 5, [11, 15, -131], [2, 1, -168], 48, -.02),
  k(S.descent + 60, [8 * w, 14, small ? -139 : -144], [4.5 * w, small ? -1 : 1, -172], 44, 0),
  k(S.descent + 130, [-4 * w, 12, small ? -139 : -146], [4 * w, small ? -1 : .4, -172], 44, .02),
  k(S.descent + 190, [0, 5.5, -178], [0, 3, -215], 56, .06),
  k(S.mind + 20, [0, 2.6, small ? -236 : -246], [small ? 0 : -3, small ? .4 : 1.8, -262], 44, 0),
  k(S.mind + 90, [3 * w, 3.2, small ? -236 : -246.4], [-3.2 * w, small ? .4 : 1.8, -262], 44, -.02),
  k(S.mind + 170, [-4 * w, 2.2, small ? -236 : -246.6], [-3.2 * w, small ? .4 : 1.8, -262], 44, .02),
  k(S.mind + 255, [2 * w, 1.6, small ? -236 : -246], [-3.2 * w, small ? .4 : 2, -262], 44, 0),
  k(S.mind + 315, [0, 4, -270], [0, 3, -310], 60, -.1),
  k(S.finale + 10, [small ? 0 : 3.2, 2.2, small ? -320 : -325], [small ? 0 : 2.6, small ? .2 : 1.6, -340], 38, 0),
  k(S.finale + 70, [small ? 0 : 1.4, 2.6, small ? -323 : -329], [small ? 0 : 2, small ? .8 : 2.1, -340], 36, 0),
  k(END, [small ? 0 : 2.4, 2, small ? -319 : -326.8], [small ? 0 : 2.5, small ? 0 : 1.5, -340], 38, 0),
];
let KEYS = makeKeys();
upright.addEventListener('change', () => { small = upright.matches; KEYS = makeKeys(); });

// Smooth curve through the keys (Hermite, with slopes from the neighbouring keys).
const slope = (i, c) => {
  const a = KEYS[Math.max(0, i - 1)], b = KEYS[Math.min(KEYS.length - 1, i + 1)];
  return i === 0 || i === KEYS.length - 1 ? 0 : (b.v[c] - a.v[c]) / (b.t - a.t);
};
const out = new Array(8);
export function cameraAt(t) {
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1], d = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / d)), u2 = u * u, u3 = u2 * u;
  for (let c = 0; c < 8; c++) {
    out[c] = (2 * u3 - 3 * u2 + 1) * a.v[c] + (u3 - 2 * u2 + u) * d * slope(i, c) + (3 * u2 - 2 * u3) * b.v[c] + (u3 - u2) * d * slope(i + 1, c);
  }
  return out;
}

const PALETTE = {
  lens: ['#080a1f', '#2b2a7a', '#8b7dff', .55],
  ludo: ['#12060c', '#4a1524', '#ffb06b', .5],
  descent: ['#04120f', '#0d4a45', '#ffd27a', .5],
  mind: ['#05070c', '#1d2b3c', '#a9e4ff', .45],
  finale: ['#150906', '#6b2c17', '#ffab5e', .85],
};

export function buildTimeline() {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '#film', start: 'top top', end: 'bottom bottom', scrub: still ? true : 1 },
  });
  tl.to(film, { t: END, duration: END }, 0);

  const grade = (name, start, duration = 60) => {
    const [low, high, glow, power] = PALETTE[name];
    [['low', low], ['high', high], ['glow', glow]].forEach(([key, hex]) => {
      const c = new Color(hex);
      tl.to(film[key], { r: c.r, g: c.g, b: c.b, duration }, start);
    });
    tl.to(film, { glowPower: power, duration }, start);
  };
  grade('lens', 140, 40);
  grade('ludo', S.lens + 110, 50);
  grade('descent', S.ludo + 160, 55);
  grade('mind', S.descent + 160, 60);
  grade('finale', S.mind + 280, 60);

  // Particles: each number is a form in shapes.js.
  const morph = (to, start, duration) => tl.to(film, { morph: to, duration, ease: 'power1.inOut' }, start);
  morph(1, 120, 60);               // halo -> tunnel streams
  morph(2, S.lens + 110, 75);      // streams -> crown over the board
  morph(3, S.ludo + 140, 75);      // crown -> spiral into the valley
  morph(4, S.descent + 145, 90);   // spiral -> brain
  morph(5, S.mind + 95, 50);       // brain -> gears
  morph(6, S.mind + 185, 50);      // gears -> market
  morph(7, S.mind + 270, 95);      // market -> portrait
  tl.to(film, { market: 1, duration: 50 }, S.mind + 185);
  tl.to(film, { landing: 1, duration: 60, ease: 'power2.inOut' }, S.finale + 5);
  return tl;
}

export const scrollToTime = (t, lenis) => {
  const y = (t / 100) * innerHeight;
  if (lenis) lenis.scrollTo(y, { duration: 2.4 });
  else scrollTo(0, y);
};
export const chapterAt = t => { let id = SCENES[0].id; for (const s of SCENES) if (t >= s.start - 45) id = s.id; return id; };
// Where each chapter is best seen.
export const CHAPTER_TIME = { opening: 0, lens: S.lens + 45, ludo: S.ludo + 45, descent: S.descent + 65, mind: S.mind + 35, finale: END };
export const GOAL_TIME = [S.mind + 45, S.mind + 155, S.mind + 245];
