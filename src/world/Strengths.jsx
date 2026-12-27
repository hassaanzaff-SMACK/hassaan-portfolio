// A golden gyroscope around the particles. Its rings line up differently for each strength; click to spin them.
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { PLACE, S, film, still } from '../film';
import { actions, onControl } from '../store';
import { Beam, Mist, Water } from './Atmosphere';

const ramp = MathUtils.smoothstep, { damp } = MathUtils;
const RADII = [3.25, 3.6, 3.95];
// Resting tilt of each ring: a shared circle, a lattice of axes, then an ordered level plan.
const POSES = [
  [[1.5, 0], [1.38, .1], [1.62, -.1]],
  [[0, .5], [1.57, .5], [.78, -.8]],
  [[1.1, 0], [1.1, .52], [1.1, -.52]],
];
const WARM = '#ffd79a', COOL = '#8fdcff', FRESH = '#7df0c4';

export default function Strengths({ high }) {
  const group = useRef(), rings = useRef([]), beads = useRef([]), kick = useRef(0);
  useEffect(() => {
    actions.spin = () => { kick.current = 9; };
    return () => { actions.spin = () => {}; };
  }, []);
  useFrame(({ clock }, delta) => {
    const on = film.t > S.skills - 110 && film.t < S.skills + 360;
    group.current.visible = on;
    if (!on) return;
    const dt = Math.min(delta, .05), t = still ? 0 : clock.elapsedTime, pose = POSES[film.morph < 2.5 ? 0 : film.morph < 3.5 ? 1 : 2];
    kick.current = damp(kick.current, 0, 1.3, dt);
    rings.current.forEach((r, i) => {
      const [x, y] = pose[i], lean = film.pointerSmooth;
      r.rotation.x = damp(r.rotation.x, x + Math.sin(t * .4 + i) * .09 - lean.y * .25, still ? 99 : 2.4, dt);
      r.rotation.y = damp(r.rotation.y, y + Math.cos(t * .33 + i * 2) * .09 + lean.x * .35, still ? 99 : 2.4, dt);
      if (!still) r.rotation.z += dt * (i % 2 ? -1 : 1) * (.25 + kick.current * (1 - i * .2));
    });
    beads.current.forEach((b, i) => b.scale.setScalar(1 + kick.current * .06 + Math.sin(t * 1.6 + i * 2) * .06));
  });
  const live = () => film.t > S.skills - 60 && film.t < S.skills + 320;
  return (
    <group ref={group} position={PLACE.skills}>
      <group position-y={2.2}
        onClick={e => { if (live() && !onControl(e)) { e.stopPropagation(); actions.spin(); } }}
        onPointerOver={() => { if (live()) document.body.classList.add('grab'); }}
        onPointerOut={() => document.body.classList.remove('grab')}>
        {RADII.map((r, i) => (
          <group key={r} ref={el => { rings.current[i] = el; }} rotation={[POSES[0][i][0], POSES[0][i][1], i * 2.1]}>
            <mesh><torusGeometry args={[r, .055, 14, 140]} /><meshPhysicalMaterial color="#e8b765" metalness={1} roughness={.18} clearcoat={1} envMapIntensity={1.7} /></mesh>
            <mesh><torusGeometry args={[r - .11, .012, 6, 140]} /><meshStandardMaterial color="#000" emissive={[WARM, COOL, FRESH][i]} emissiveIntensity={1.8} /></mesh>
            <mesh ref={el => { beads.current[i] = el; }} position-x={r}>
              <sphereGeometry args={[.2, 28, 20]} />
              <meshPhysicalMaterial color={[WARM, COOL, FRESH][i]} emissive={[WARM, COOL, FRESH][i]} emissiveIntensity={.9} roughness={.12} clearcoat={1} />
            </mesh>
          </group>
        ))}
      </group>
      <Water position={[0, -2.5, -4]} size={120} high={high} fade={t => ramp(t, S.skills - 60, S.skills - 5) * (1 - ramp(t, S.skills + 275, S.skills + 315))} />
      <Beam position={[0, 6.5, -1]} radius={5} height={16} strength={.15} />
      <Mist position={[0, -.6, -10]} scale={[60, 10]} strength={.3} seed={4} />
    </group>
  );
}
