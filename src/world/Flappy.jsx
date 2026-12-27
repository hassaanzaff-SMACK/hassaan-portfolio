// A bird that flies itself through the pipes. Flap and it jumps; it always finds the gap again.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { PLACE, S, film, still } from '../film';
import { actions, onControl } from '../store';
import { Beam, Mist, Water } from './Atmosphere';

const ramp = MathUtils.smoothstep;
const PAIRS = 8, SPACING = 5.4, SPAN = PAIRS * SPACING, LEFT = -17, LENGTH = 7.5, GAP = 1.75;
const BIRD_X = -1.4, R = .52, SPEED = 2.8;
const gapY = () => MathUtils.randFloat(.3, 2.6);

function Pipe({ flip }) {
  const green = <meshPhysicalMaterial color="#46b535" roughness={.28} clearcoat={1} envMapIntensity={.9} />;
  return (
    <group rotation-x={flip ? Math.PI : 0} position-y={flip ? GAP : -GAP}>
      <mesh position-y={-LENGTH / 2} castShadow><cylinderGeometry args={[.8, .8, LENGTH, 32]} />{green}</mesh>
      <mesh position-y={-.35} castShadow><cylinderGeometry args={[.98, .98, .7, 32]} />{green}</mesh>
    </group>
  );
}

export default function Flappy({ high }) {
  const group = useRef(), bird = useRef(), wings = useRef([]), pipes = useRef([]);
  const sim = useMemo(() => ({ y: 1.5, vy: 0, wing: 9, list: Array.from({ length: PAIRS }, (_, i) => ({ x: LEFT + i * SPACING, y: gapY() })) }), []);
  useEffect(() => {
    actions.flap = () => { sim.vy = 6.4; sim.wing = 0; };
    return () => { actions.flap = () => {}; };
  }, [sim]);

  useFrame((_, delta) => {
    const on = film.t > S.flappy - 110 && film.t < S.flappy + 235;
    group.current.visible = on;
    if (!on) return;
    const dt = Math.min(delta, .04);
    if (!still) sim.list.forEach(p => { p.x -= SPEED * dt; if (p.x < LEFT) { p.x += SPAN; p.y = gapY(); } });
    sim.list.forEach((p, i) => {
      const g = pipes.current[i];
      g.position.set(p.x, p.y, 0);
      g.scale.setScalar(Math.max(.001, ramp(p.x, LEFT, LEFT + 2) * (1 - ramp(p.x, LEFT + SPAN - 2, LEFT + SPAN)))); // grow in and out at the ends
    });
    // Aim for the next gap, and flap whenever the bird sinks below it.
    const next = sim.list.filter(p => p.x > BIRD_X - 1.3).sort((a, b) => a.x - b.x)[0];
    if (!still) {
      sim.vy -= 15 * dt; sim.y += sim.vy * dt; sim.wing += dt;
      if (sim.vy < 0 && sim.y < next.y - .45) { sim.vy = MathUtils.clamp((next.y - sim.y) * 2 + 3.6, 3.6, 7); sim.wing = 0; }
      if (Math.abs(next.x - BIRD_X) < 1.35) { // between the pipes: bump softly off the edges
        const top = next.y + GAP - R, floor = next.y - GAP + R;
        if (sim.y > top) { sim.y = MathUtils.damp(sim.y, top, 18, dt); sim.vy = Math.min(sim.vy, 0); }
        if (sim.y < floor) { sim.y = MathUtils.damp(sim.y, floor, 18, dt); sim.vy = Math.max(sim.vy, 2); }
      }
      if (sim.y > 7) { sim.y = 7; sim.vy = Math.min(sim.vy, 0); }
    } else sim.y = next.y;
    bird.current.position.y = sim.y;
    bird.current.rotation.z = MathUtils.damp(bird.current.rotation.z, MathUtils.clamp(sim.vy * .09, -.7, .45), 9, dt);
    const beat = Math.sin(Math.min(sim.wing, .36) / .36 * Math.PI * 2) * .9;
    wings.current.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * (.25 + beat); });
  });

  const live = () => film.t > S.flappy - 70 && film.t < S.flappy + 215;
  const skin = color => <meshPhysicalMaterial color={color} roughness={.3} clearcoat={.8} envMapIntensity={.9} />;
  return (
    <group ref={group} position={PLACE.flappy}>
      {sim.list.map((_, i) => <group key={i} ref={el => { pipes.current[i] = el; }}><Pipe /><Pipe flip /></group>)}
      <group ref={bird} position-x={BIRD_X} scale={1.15}
        onClick={e => { if (live() && !onControl(e)) { e.stopPropagation(); actions.flap(); } }}
        onPointerOver={() => { if (live()) document.body.classList.add('grab'); }}
        onPointerOut={() => document.body.classList.remove('grab')}>
        <mesh scale={[1.18, 1, 1]} castShadow><sphereGeometry args={[R, 32, 24]} />{skin('#ffc52e')}</mesh>
        <mesh position={[.05, -.16, 0]} scale={[1.05, .75, .93]}><sphereGeometry args={[R, 32, 24]} />{skin('#fff0c2')}</mesh>
        <mesh position={[.68, -.06, 0]} rotation-z={-Math.PI / 2} scale={[.75, 1, 1]}><coneGeometry args={[.2, .46, 20]} />{skin('#f2592c')}</mesh>
        <mesh position={[-.66, .1, 0]} rotation-z={1.2} scale={[.5, 1, 1]}><coneGeometry args={[.2, .5, 16]} />{skin('#f0a31c')}</mesh>
        {[-1, 1].map((s, i) => (
          <group key={s}>
            <mesh position={[.34, .17, s * .33]}><sphereGeometry args={[.17, 20, 16]} />{skin('#ffffff')}</mesh>
            <mesh position={[.44, .18, s * .43]}><sphereGeometry args={[.08, 16, 12]} />{skin('#14100c')}</mesh>
            <group ref={el => { wings.current[i] = el; }} position={[-.12, .04, s * .44]}>
              <mesh position={[-.06, 0, s * .26]} scale={[1, .22, 1]}><sphereGeometry args={[.32, 20, 14]} />{skin('#f0931c')}</mesh>
            </group>
          </group>
        ))}
      </group>
      <Water position={[0, -3, -4]} size={130} high={high} fade={t => ramp(t, S.flappy - 75, S.flappy - 20) * (1 - ramp(t, S.flappy + 145, S.flappy + 190))} />
      <Beam position={[-1, 6, -5]} radius={6} height={16} strength={.12} />
      <Mist position={[0, -1, -12]} scale={[80, 12]} strength={.32} seed={6} />
    </group>
  );
}
