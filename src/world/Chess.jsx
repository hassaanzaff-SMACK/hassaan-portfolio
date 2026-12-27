// A chessboard that replays Morphy's Opera Game (Paris, 1858), one full move at a time.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { gsap } from 'gsap';
import { BoxGeometry, CanvasTexture, ExtrudeGeometry, LatheGeometry, MathUtils, NearestFilter, SRGBColorSpace, Shape, Vector2 } from 'three';
import { PLACE, S, film, small, still } from '../film';
import { actions, onControl, set } from '../store';
import { Beam, Mist, Water } from './Atmosphere';
import { KNIGHT } from './shapes';

const ramp = MathUtils.smoothstep;
const CELL = 1.25, TOP = .3;
const at = sq => [('abcdefgh'.indexOf(sq[0]) - 3.5) * CELL, (4.5 - sq[1]) * CELL];

const GAME = [
  ['e4 e5', 'e2e4 e7e5'], ['Nf3 d6', 'g1f3 d7d6'], ['d4 Bg4', 'd2d4 c8g4'], ['dxe5 Bxf3', 'd4e5 g4f3'], ['Qxf3 dxe5', 'd1f3 d6e5'], ['Bc4 Nf6', 'f1c4 g8f6'],
  ['Qb3 Qe7', 'f3b3 d8e7'], ['Nc3 c6', 'b1c3 c7c6'], ['Bg5 b5', 'c1g5 b7b5'], ['Nxb5 cxb5', 'c3b5 c6b5'], ['Bxb5+ Nbd7', 'c4b5 b8d7'], ['O-O-O Rd8', 'e1c1+a1d1 a8d8'],
  ['Rxd7 Rxd7', 'd1d7 d8d7'], ['Rd1 Qe6', 'h1d1 e7e6'], ['Bxd7+ Nxd7', 'b5d7 f6d7'], ['Qb8+ Nxb8', 'b3b8 d7b8'], ['Rd8#', 'd1d8'],
];
const PIECES = ['1', '2', '7', '8'].flatMap(rank => [...'abcdefgh'].map((file, i) => ({
  home: file + rank, white: rank < '3', kind: rank === '2' || rank === '7' ? 'pawn' : ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'][i],
})));

const FOOT = [[0, 0], [.44, 0], [.45, .08], [.38, .16], [.4, .22]];
const PROFILE = {
  pawn: [...FOOT, [.2, .34], [.14, .66], [.24, .72], [.14, .78], [.21, .9], [.2, 1.02], [.11, 1.12], [0, 1.14]],
  rook: [...FOOT, [.27, .36], [.23, .9], [.33, .98], [.33, 1.24], [.24, 1.24], [.24, 1.12], [0, 1.12]],
  bishop: [...FOOT, [.22, .4], [.14, .98], [.26, 1.05], [.14, 1.11], [.23, 1.28], [.17, 1.48], [.06, 1.6], [.08, 1.67], [0, 1.72]],
  queen: [...FOOT, [.26, .42], [.16, 1.2], [.29, 1.28], [.17, 1.34], [.31, 1.74], [.22, 1.74], [.12, 1.82], [.1, 1.92], [0, 1.95]],
  king: [...FOOT, [.27, .42], [.18, 1.28], [.31, 1.36], [.19, 1.42], [.29, 1.8], [.12, 1.9], [0, 1.92]],
  knight: [...FOOT, [.34, .3], [0, .3]],
};

function boardTexture() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 8;
  for (let i = 0; i < 64; i++) { x.fillStyle = (i + (i >> 3)) % 2 ? '#7d5230' : '#ecdcbb'; x.fillRect(i % 8, i >> 3, 1, 1); }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.generateMipmaps = false; t.minFilter = NearestFilter;
  return t;
}

export default function Chess({ high }) {
  const group = useRef(), pieces = useRef([]);
  const { texture, shape, head, cross } = useMemo(() => {
    const shape = Object.fromEntries(Object.entries(PROFILE).map(([k, p]) => [k, new LatheGeometry(p.map(v => new Vector2(...v)), 32)]));
    const head = new ExtrudeGeometry(new Shape(KNIGHT.map(([x, y]) => new Vector2(x * .58, y * .68))), { depth: .16, bevelEnabled: true, bevelThickness: .07, bevelSize: .035, bevelSegments: 3 });
    head.translate(0, .28, -.08);
    return { texture: boardTexture(), shape, head, cross: [new BoxGeometry(.07, .3, .07), new BoxGeometry(.21, .07, .07)] };
  }, []);
  useEffect(() => () => [texture, head, ...cross, ...Object.values(shape)].forEach(o => o.dispose()), [texture, shape, head, cross]);

  useEffect(() => {
    let on = {}, turn = 0, tl;
    const q = still ? .01 : 1;
    const reset = () => {
      on = {}; turn = 0;
      PIECES.forEach((p, i) => { const [x, z] = at(p.home); on[p.home] = i; pieces.current[i].position.set(x, TOP, z); pieces.current[i].scale.setScalar(1); });
    };
    reset();
    actions.move = () => {
      if (tl?.isActive()) return;
      if (turn === GAME.length) { reset(); set({ chess: 'The pieces are back. White to move.' }); return; }
      const [name, plies] = GAME[turn++];
      tl = gsap.timeline();
      for (const ply of plies.split(' ')) {
        const when = tl.duration();
        for (const step of ply.split('+')) {
          const from = step.slice(0, 2), to = step.slice(2), piece = pieces.current[on[from]], taken = pieces.current[on[to]], [x, z] = at(to);
          if (taken) tl.to(taken.scale, { x: 0, y: 0, z: 0, duration: .3 * q, ease: 'power2.in' }, when + .35 * q);
          tl.to(piece.position, { x, z, duration: .65 * q, ease: 'power2.inOut' }, when)
            .to(piece.position, { y: TOP + 1.1, duration: .32 * q, yoyo: true, repeat: 1, ease: 'sine.out' }, when);
          on[to] = on[from]; delete on[from];
        }
      }
      set({ chess: `${turn}. ${name}${turn === GAME.length ? '  Checkmate. That was the Opera Game, 1858.' : ''}` });
    };
    return () => { tl?.kill(); actions.move = () => {}; };
  }, []);

  useFrame(() => { group.current.visible = film.t > S.chess - 110 && film.t < S.chess + 235; });
  const live = () => film.t > S.chess - 70 && film.t < S.chess + 215;
  return (
    <group ref={group} position={PLACE.chess}>
      <group rotation-y={small ? .5 : .32}
        onClick={e => { if (live() && !onControl(e)) { e.stopPropagation(); actions.move(); } }}
        onPointerOver={() => { if (live()) document.body.classList.add('grab'); }}
        onPointerOut={() => document.body.classList.remove('grab')}>
        <RoundedBox args={[11, .6, 11]} radius={.16} receiveShadow castShadow>
          <meshPhysicalMaterial color="#2a1608" roughness={.3} clearcoat={1} clearcoatRoughness={.15} />
        </RoundedBox>
        <mesh rotation-x={-Math.PI / 2} position-y={TOP + .004} receiveShadow>
          <planeGeometry args={[10, 10]} />
          <meshPhysicalMaterial map={texture} roughness={.35} clearcoat={.9} clearcoatRoughness={.12} envMapIntensity={.7} />
        </mesh>
        {PIECES.map((p, i) => {
          const material = <meshPhysicalMaterial color={p.white ? '#f3e6cb' : '#2b1c17'} roughness={.22} clearcoat={1} envMapIntensity={p.white ? .9 : 1.6} />;
          return (
            <group key={p.home} ref={el => { pieces.current[i] = el; }}>
              <mesh geometry={shape[p.kind]} castShadow>{material}</mesh>
              {p.kind === 'knight' && <mesh geometry={head} rotation-y={p.white ? -Math.PI / 2 : Math.PI / 2} castShadow>{material}</mesh>}
              {p.kind === 'king' && cross.map((g, j) => <mesh key={j} geometry={g} position-y={2.04} castShadow>{material}</mesh>)}
            </group>
          );
        })}
      </group>
      <Water position={[0, -1.1, -4]} size={120} high={high} fade={t => ramp(t, S.chess - 60, S.chess - 5) * (1 - ramp(t, S.chess + 145, S.chess + 190))} />
      <Beam position={[0, 6.5, 0]} radius={6.5} height={14} strength={.12} />
      {high && <Mist position={[0, 2, -14]} scale={[60, 14]} strength={.22} seed={3} />}
    </group>
  );
}
