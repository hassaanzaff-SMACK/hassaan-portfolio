// A neon air hockey table where two mallets keep a rally going.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { CanvasTexture, LatheGeometry, MathUtils, SRGBColorSpace, Vector2 } from 'three';
import { PLACE, S, film, small, still } from '../film';
import { actions, onControl } from '../store';
import { Beam, Mist, Water } from './Atmosphere';

const ramp = MathUtils.smoothstep, { clamp } = MathUtils;
const W = 3.1, L = 5.3, GOAL = 1.25, TOP = .3, PUCK = .34, MALLET = .62; // half width, half length, half goal
const CYAN = '#19c8ee', PINK = '#ff3f9f';

function tableTexture() {
  const c = document.createElement('canvas'), x = c.getContext('2d'), w = c.width = 620, h = c.height = 1060;
  x.fillStyle = '#070a18'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#18204a';
  for (let i = 20; i < w; i += 29) for (let j = 20; j < h; j += 29) { x.beginPath(); x.arc(i, j, 2.4, 0, 7); x.fill(); }
  const line = (color, draw) => { x.strokeStyle = x.shadowColor = color; x.shadowBlur = 22; x.lineWidth = 7; x.beginPath(); draw(); x.stroke(); x.stroke(); };
  line('#8f7bff', () => { x.moveTo(0, h / 2); x.lineTo(w, h / 2); });
  line('#8f7bff', () => x.arc(w / 2, h / 2, 95, 0, 7));
  line(PINK, () => x.arc(w / 2, 0, 170, 0, Math.PI));
  line(CYAN, () => x.arc(w / 2, h, 170, Math.PI, 0));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export default function Hockey({ high }) {
  const group = useRef(), puck = useRef(), mallets = useRef([]), goals = useRef([]);
  const { texture, mallet } = useMemo(() => ({
    texture: tableTexture(),
    mallet: new LatheGeometry([[0, 0], [.6, 0], [.62, .08], [.6, .26], [.5, .3], [.3, .2], [.2, .26], [.19, .56], [.12, .66], [0, .68]].map(p => new Vector2(...p)), 40),
  }), []);
  useEffect(() => () => { texture.dispose(); mallet.dispose(); }, [texture, mallet]);

  const sim = useMemo(() => ({ x: 0, z: 0, vx: 2.2, vz: 5, wait: 0, flash: [0, 0], m: [{ x: 0, z: L - 1.2, vx: 0, vz: 0 }, { x: 0, z: 1.2 - L, vx: 0, vz: 0 }] }), []);
  useEffect(() => {
    actions.hit = () => { // a hard shot, away from the nearer goal
      const a = MathUtils.randFloatSpread(1.5), way = sim.z > 0 ? -1 : 1;
      sim.wait = 0; sim.vx = Math.sin(a) * 13; sim.vz = Math.cos(a) * 13 * way;
    };
    return () => { actions.hit = () => {}; };
  }, [sim]);

  const step = h => {
    sim.m.forEach((m, i) => {
      const side = i ? -1 : 1, near = sim.z * side > .3, home = (L - 1.2) * side; // each mallet keeps to its own half
      const tx = clamp(near ? sim.x : sim.x * .45, MALLET - W, W - MALLET), tz = near && sim.z * side < L - 1 ? sim.z + side * .3 : home;
      const k = 1 - Math.exp(-h * (near ? 5 : 3)), nx = m.x + (tx - m.x) * k, nz = side * clamp((m.z + (tz - m.z) * k) * side, MALLET, L - MALLET);
      m.vx = (nx - m.x) / h; m.vz = (nz - m.z) / h; m.x = nx; m.z = nz;
    });
    if (sim.wait > 0) { // after a goal the puck rests at the centre, then is served
      sim.wait -= h;
      if (sim.wait <= 0) { sim.vx = MathUtils.randFloatSpread(5); sim.vz = 5.5 * sim.serve; }
      return;
    }
    sim.x += sim.vx * h; sim.z += sim.vz * h;
    if (Math.abs(sim.x) > W - PUCK) { sim.x = Math.sign(sim.x) * (W - PUCK); sim.vx *= -.95; }
    if (Math.abs(sim.z) > L - PUCK) {
      const end = Math.sign(sim.z);
      if (Math.abs(sim.x) < GOAL - PUCK * .5) { sim.flash[end > 0 ? 0 : 1] = 1; Object.assign(sim, { x: 0, z: 0, vx: 0, vz: 0, wait: .9, serve: end }); return; }
      sim.z = end * (L - PUCK); sim.vz *= -.95;
    }
    for (const m of sim.m) {
      const dx = sim.x - m.x, dz = sim.z - m.z, d = Math.hypot(dx, dz) || .001, gap = PUCK + MALLET;
      if (d >= gap) continue;
      const nx = dx / d, nz = dz / d, push = (sim.vx - m.vx) * nx + (sim.vz - m.vz) * nz;
      sim.x = clamp(m.x + nx * gap, PUCK - W, W - PUCK); sim.z = clamp(m.z + nz * gap, PUCK - L, L - PUCK);
      if (push < 0) { sim.vx -= 1.95 * push * nx; sim.vz -= 1.95 * push * nz; }
    }
    // Air keeps it gliding: never faster than a hard shot, never quite still.
    const v = Math.hypot(sim.vx, sim.vz) || .001, to = clamp(v * Math.exp(-h * .22), 4, 13);
    sim.vx *= to / v; sim.vz *= to / v;
    if (Math.abs(sim.vz) < 1) sim.vz += (sim.vz < 0 ? -1 : 1) * 6 * h;
  };

  useFrame((_, delta) => {
    const on = film.t > S.hockey - 110 && film.t < S.hockey + 235;
    group.current.visible = on;
    if (!on) return;
    const dt = Math.min(delta, .04);
    if (!still) for (let i = 0; i < 3; i++) step(dt / 3);
    puck.current.position.set(sim.x, TOP + .08, sim.z);
    sim.m.forEach((m, i) => mallets.current[i].position.set(m.x, TOP + .01, m.z));
    sim.flash = sim.flash.map((f, i) => { goals.current[i].emissiveIntensity = 1.6 + f * 7; return Math.max(0, f - dt * 1.3); });
  });

  const live = () => film.t > S.hockey - 70 && film.t < S.hockey + 215;
  const neon = (color, extra) => <meshStandardMaterial color="#000" emissive={color} emissiveIntensity={1.6} {...extra} />;
  return (
    <group ref={group} position={PLACE.hockey}>
      <group rotation-y={small ? .5 : .42} scale={.88}
        onClick={e => { if (live() && !onControl(e)) { e.stopPropagation(); actions.hit(); } }}
        onPointerOver={() => { if (live()) document.body.classList.add('grab'); }}
        onPointerOut={() => document.body.classList.remove('grab')}>
        <RoundedBox args={[W * 2 + 1, .6, L * 2 + 1]} radius={.2} receiveShadow castShadow>
          <meshPhysicalMaterial color="#0d0f24" roughness={.25} clearcoat={1} metalness={.3} />
        </RoundedBox>
        <mesh rotation-x={-Math.PI / 2} position-y={TOP + .004} receiveShadow>
          <planeGeometry args={[W * 2, L * 2]} />
          <meshPhysicalMaterial map={texture} emissiveMap={texture} emissive="#fff" emissiveIntensity={.75} roughness={.18} clearcoat={1} envMapIntensity={.5} />
        </mesh>
        {[-1, 1].map(s => <mesh key={s} position={[s * (W + .06), TOP + .1, 0]}><boxGeometry args={[.1, .2, L * 2 + .2]} />{neon('#7a62ff')}</mesh>)}
        {[1, -1].map((s, i) => (
          <group key={s} position={[0, TOP + .1, s * (L + .06)]}>
            {[-1, 1].map(e => <mesh key={e} position-x={e * (W + GOAL) / 2}><boxGeometry args={[W - GOAL, .2, .1]} />{neon('#7a62ff')}</mesh>)}
            <mesh position-y={-.08}><boxGeometry args={[GOAL * 2, .05, .22]} />{neon(i ? PINK : CYAN, { ref: el => { goals.current[i] = el; } })}</mesh>
          </group>
        ))}
        {[CYAN, PINK].map((c, i) => (
          <mesh key={c} ref={el => { mallets.current[i] = el; }} geometry={mallet} castShadow>
            <meshPhysicalMaterial color={c} emissive={c} emissiveIntensity={.35} roughness={.2} clearcoat={1} />
          </mesh>
        ))}
        <mesh ref={puck} castShadow><cylinderGeometry args={[PUCK, PUCK, .14, 36]} />{neon('#ffe23f', { emissiveIntensity: 1.3 })}</mesh>
      </group>
      <Water position={[0, -1.1, -4]} size={120} high={high} fade={t => ramp(t, S.hockey - 75, S.hockey - 20) * (1 - ramp(t, S.hockey + 145, S.hockey + 190))} />
      <Beam position={[0, 6.5, 0]} radius={6} height={14} strength={.1} />
      {high && <Mist position={[0, 2, -14]} scale={[60, 14]} strength={.25} seed={9} />}
    </group>
  );
}
