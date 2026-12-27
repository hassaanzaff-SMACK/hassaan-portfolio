// Watches the real frame rate and trades sharpness for speed until the screen's goal is met.
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { goalRate, screenRate } from '../refresh';
import { small } from '../film';

const most = Math.min(devicePixelRatio, 1.5);
// From best looking to fastest. fx is the glow, vignette and grain in Finish.jsx; samples smooths edges further.
export const LEVELS = small
  ? [{ dpr: Math.min(devicePixelRatio, 1.6) }, { dpr: Math.min(devicePixelRatio, 1.3) }, { dpr: 1 }, { dpr: .8 }]
  : [{ dpr: most, fx: true, samples: 4 }, { dpr: most, fx: true }, { dpr: most * .85, fx: true }, { dpr: most * .72, fx: true }, { dpr: most * .6, fx: true }, { dpr: most * .48, fx: true }];

// ?quality=0 (best) and upwards fixes a level, for testing.
const fixed = new URLSearchParams(location.search).get('quality');
export const locked = fixed !== null && fixed !== '' && LEVELS[+fixed] ? +fixed : null;

// Begin light, so the opening is smooth, and sharpen from there. Fast screens begin lighter.
export const firstLevel = () => locked ?? (screenRate.hz >= 99 ? 2 : 1);

const WINDOW = 40;

export default function Governor({ setLevel }) {
  const s = useMemo(() => ({ time: 0, frames: 0, slow: 0, fast: 0, rising: false, settled: false, wait: 60 }), []);
  useFrame((_, dt) => {
    if (locked !== null || document.hidden || dt > .12) return; // a hidden tab or a loading hitch says nothing
    if (s.wait > 0) { s.wait--; return; }
    s.time += dt;
    if (++s.frames < WINDOW) return;
    const fps = s.frames / s.time;
    s.time = s.frames = 0;
    if (fps > screenRate.hz * 1.15) screenRate.hz = fps; // moved to a faster screen
    if (fps < goalRate()) { s.slow++; s.fast = 0; } else { s.slow = 0; s.fast++; }
    if (s.slow === 2) {
      setLevel(l => Math.min(LEVELS.length - 1, l + (fps < goalRate() * .6 ? 2 : 1)));
      if (s.rising) s.settled = true; // the last step up was too much, so stop trying
      s.slow = 0; s.wait = 20;
    } else if (s.fast === 14 && !s.settled) {
      // Steady for a while: try one step sharper.
      s.rising = true; s.fast = 0; s.wait = 20;
      setLevel(l => Math.max(0, l - 1));
    }
  });
  return null;
}
