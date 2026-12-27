import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { gsap } from 'gsap';
import { MathUtils, CanvasTexture, Color, LatheGeometry, Object3D, SRGBColorSpace, Vector2 } from 'three';
import { PLACE, SCENES, film, small, still } from '../film';
import { actions, onControl, set } from '../store';
import { Beam, Mist, Water } from './Atmosphere';

const ramp = MathUtils.smoothstep;
const CELL = 10 / 15, TOP = .3;
const RED = '#d8283f', GREEN = '#17a565', YELLOW = '#f2b21c', BLUE = '#2c62e8';
const at = ([c, r]) => [(c - 7) * CELL, (r - 7) * CELL];

// The 52 squares around the board, starting from red's entry square.
const QUARTER = [[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]];
const TRACK = [0, 1, 2, 3].flatMap(q => QUARTER.map(([c, r]) => { for (let i = 0; i < q; i++) [c, r] = [14 - r, c]; return [c, r]; }));

function boardTexture() {
  const N = 1024, u = N / 15, c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  const cell = (cx, cy, w, h, fill) => { x.fillStyle = fill; x.fillRect(cx * u, cy * u, w * u, h * u); };
  cell(0, 0, 15, 15, '#fbf3e4');
  x.strokeStyle = '#3a2a24'; x.lineWidth = 2;
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) if ((i > 5 && i < 9) || (j > 5 && j < 9)) x.strokeRect(i * u, j * u, u, u);
  [[0, 0, RED], [9, 0, GREEN], [9, 9, YELLOW], [0, 9, BLUE]].forEach(([a, b, col]) => {
    cell(a, b, 6, 6, col);
    x.fillStyle = '#fbf3e4'; x.beginPath(); x.roundRect((a + .9) * u, (b + .9) * u, 4.2 * u, 4.2 * u, u * .6); x.fill();
    x.fillStyle = col;
    [[2, 2], [4, 2], [2, 4], [4, 4]].forEach(([p, q]) => { x.beginPath(); x.arc((a + p) * u, (b + q) * u, u * .62, 0, 7); x.fill(); });
  });
  for (let i = 1; i < 6; i++) { cell(i, 7, 1, 1, RED); cell(7, i, 1, 1, GREEN); cell(14 - i, 7, 1, 1, YELLOW); cell(7, 14 - i, 1, 1, BLUE); }
  cell(1, 6, 1, 1, RED); cell(8, 1, 1, 1, GREEN); cell(13, 8, 1, 1, YELLOW); cell(6, 13, 1, 1, BLUE);
  const tri = (a, b, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(7.5 * u, 7.5 * u); x.lineTo(a[0] * u, a[1] * u); x.lineTo(b[0] * u, b[1] * u); x.fill(); };
  tri([6, 6], [6, 9], RED); tri([6, 6], [9, 6], GREEN); tri([9, 6], [9, 9], YELLOW); tri([6, 9], [9, 9], BLUE);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const FACE = { 1: (a, b, h) => [a, h, b], 6: (a, b, h) => [a, -h, b], 2: (a, b, h) => [a, b, h], 5: (a, b, h) => [a, b, -h], 3: (a, b, h) => [h, a, b], 4: (a, b, h) => [-h, a, b] };
const SHOW = { 1: [0, 0], 6: [Math.PI, 0], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2] };
const SIZE = 1.35, REST = TOP + SIZE / 2;

// Sixteen tokens: twelve at home, one of each colour out on the track.
const YARD = [[2, 2], [4, 2], [2, 4], [4, 4]].map(([a, b]) => [a - .5, b - .5]);
const TOKENS = [[0, 0, RED, 3], [9, 0, GREEN, 21], [9, 9, YELLOW, 34], [0, 9, BLUE, 47]].flatMap(([a, b, color, step]) =>
  YARD.map((p, i) => ({ color, cell: i === 0 ? TRACK[step] : [p[0] + a, p[1] + b], step: i === 0 ? step : -1 })));

export default function Ludo({ high }) {
  const group = useRef(), die = useRef(), tokens = useRef();
  const texture = useMemo(boardTexture, []);
  const pawn = useMemo(() => new LatheGeometry([[0, 0], [.3, 0], [.31, .06], [.26, .13], [.15, .24], [.11, .46], [.13, .52], [.1, .55], [.17, .62], [.2, .73], [.17, .85], [.09, .92], [0, .94]].map(p => new Vector2(...p)), 36), []);
  useEffect(() => () => { texture.dispose(); pawn.dispose(); }, [texture, pawn]);
  const red = useMemo(() => ({ step: 3, x: 0, y: 0, z: 0 }), []);
  const dummy = useMemo(() => new Object3D(), []);

  const placeToken = (i, x, y, z) => {
    dummy.position.set(x, y, z); dummy.updateMatrix();
    tokens.current.setMatrixAt(i, dummy.matrix); tokens.current.instanceMatrix.needsUpdate = true;
  };
  useEffect(() => {
    TOKENS.forEach((t, i) => { const [x, z] = at(t.cell); placeToken(i, x, TOP, z); tokens.current.setColorAt(i, new Color(t.color)); });
    tokens.current.instanceColor.needsUpdate = true;
    [red.x, red.z] = at(TRACK[red.step]);
  }, []);

  // Roll: the die leaps and tumbles, then red walks that many squares.
  useEffect(() => {
    let busy = false, tl;
    actions.roll = () => {
      if (busy) return;
      busy = true;
      const n = 1 + Math.floor(Math.random() * 6), d = die.current, [rx, rz] = SHOW[n], full = Math.PI * 2;
      set({ rolling: true });
      d.rotation.x %= full; d.rotation.z %= full;
      const q = still ? .01 : 1;
      tl = gsap.timeline({ onComplete: () => { busy = false; } })
        .to(d.position, { y: 4.2, duration: .55 * q, ease: 'power2.out' }, 0)
        .to(d.position, { y: REST, duration: .8 * q, ease: 'bounce.out' }, .55 * q)
        .to(d.rotation, { x: rx + full * 2, z: rz + full, duration: 1.25 * q, ease: 'power2.out' }, 0)
        .call(() => set({ die: n, rolling: false }));
      for (let i = 1; i <= n; i++) {
        const [x, z] = at(TRACK[(red.step + i) % 52]);
        tl.to(red, { x, z, duration: .2 * q, ease: 'none', onUpdate: () => placeToken(0, red.x, TOP + red.y, red.z) }, '>')
          .to(red, { y: .45, duration: .1 * q, yoyo: true, repeat: 1 }, '<');
      }
      tl.call(() => { red.step = (red.step + n) % 52; placeToken(0, red.x, TOP, red.z); });
    };
    return () => { tl?.kill(); actions.roll = () => {}; };
  }, []);

  const start = SCENES[2].start;
  const live = () => film.t > start - 70 && film.t < start + 215;
  useFrame(() => { group.current.visible = film.t > start - 110 && film.t < start + 235; });

  return (
    <group ref={group} position={PLACE.ludo}>
      <group rotation-y={small ? .5 : .32}>
        <RoundedBox args={[11, .6, 11]} radius={.16} position-y={0} receiveShadow castShadow>
          <meshPhysicalMaterial color="#3a1712" roughness={.32} clearcoat={1} clearcoatRoughness={.15} />
        </RoundedBox>
        <mesh rotation-x={-Math.PI / 2} position-y={TOP + .004} receiveShadow>
          <planeGeometry args={[10, 10]} />
          <meshPhysicalMaterial map={texture} roughness={.38} clearcoat={.9} clearcoatRoughness={.12} envMapIntensity={.7} />
        </mesh>
        <instancedMesh ref={tokens} args={[pawn, undefined, 16]} castShadow frustumCulled={false}>
          <meshPhysicalMaterial roughness={.18} clearcoat={1} envMapIntensity={1.3} />
        </instancedMesh>
        <group ref={die} position-y={REST}
          onClick={e => { if (live() && !onControl(e)) { e.stopPropagation(); actions.roll(); } }}
          onPointerOver={() => { if (live()) document.body.classList.add('grab'); }}
          onPointerOut={() => document.body.classList.remove('grab')}>
          <RoundedBox args={[SIZE, SIZE, SIZE]} radius={.2} smoothness={5} castShadow>
            <meshPhysicalMaterial color="#fff6ea" roughness={.16} clearcoat={1} />
          </RoundedBox>
          {Object.entries(PIPS).flatMap(([f, list]) => list.map(([a, b], i) => (
            <mesh key={f + i} position={FACE[f](a * .34, b * .34, SIZE / 2 - .035)}>
              <sphereGeometry args={[f === '1' ? .16 : .1, 16, 12]} />
              <meshStandardMaterial color={f === '1' ? RED : '#1c1113'} roughness={.4} />
            </mesh>
          )))}
        </group>
      </group>
      <Water position={[0, -1.1, -4]} size={120} high={high} fade={t => ramp(t, start - 75, start - 20) * (1 - ramp(t, start + 145, start + 190))} />
      <Beam position={[0, 6.5, 0]} radius={6.5} height={14} strength={.12} />
      {high && <Mist position={[0, 2, -14]} scale={[60, 14]} strength={.22} seed={2} />}
    </group>
  );
}
