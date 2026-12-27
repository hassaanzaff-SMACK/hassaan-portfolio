import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Preload } from '@react-three/drei';
import { ImageLoader, MathUtils, Object3D, Vector3 } from 'three';
import { CHAPTER_TIME, END, PLACE, S, cameraAt, chapterAt, film, small, still } from '../film';
import { onControl, set } from '../store';
import { HAZE, Sky } from './Atmosphere';
import Finish from './Finish';
import Governor, { LEVELS, firstLevel } from './Governor';
import Particles from './Particles';
import Strengths from './Strengths';
import Ludo from './Ludo';
import Descent from './Descent';
import Chess from './Chess';
import Flappy from './Flappy';
import Hockey from './Hockey';
import { Finale, Heart, Mind, Opening, Tunnel } from './Stations';

// Moves the camera along the film and lets the pointer lean it a little.
function Rig() {
  const look = useMemo(() => new Vector3(), []), frames = useRef(0);
  const { camera } = useThree();
  useEffect(() => { camera.layers.enable(HAZE); }, [camera]);
  useFrame(({ camera, size }, dt) => {
    let t = film.t;
    if (still) { // Reduced motion: cut between framed shots instead of flying.
      const id = chapterAt(t);
      t = id === 'finale' ? END : id === 'mind' || id === 'skills' ? t : CHAPTER_TIME[id];
    }
    const [x, y, z, lx, ly, lz, fov, roll] = cameraAt(t), k = 1 - Math.exp(-dt * 3.5);
    film.pointerSmooth.lerp(film.pointer, k);
    const lean = still || small ? 0 : 1 - film.settle, px = film.pointerSmooth.x * lean, py = film.pointerSmooth.y * lean;
    const near = Math.min(1, camera.position.distanceTo(PLACE.glasses) / 6); // hold steady inside the lens
    camera.position.set(x + px * .55 * near, y + py * .32 * near, z + (1 - film.intro) * 7);
    camera.lookAt(look.set(lx + px * .15, ly, lz));
    camera.rotateZ(still ? 0 : roll);
    // Squarer windows see wider, so nothing beside the text is cropped.
    const squeeze = small ? 1 : Math.max(1, 1.6 / (size.width / size.height));
    const lens = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov / 2)) * squeeze));
    if (Math.abs(camera.fov - lens) > .001) { camera.fov = lens; camera.updateProjectionMatrix(); }
    if (++frames.current === 3) set({ ready: true });
  });
  return null;
}

// One key light and one coloured fill travel with the shot, so the light count never changes.
function Lights() {
  const key = useRef(), fill = useRef(), target = useMemo(() => new Object3D(), []);
  useEffect(() => { key.current.target = target; }, [target]);
  useFrame(({ gl }) => {
    gl.shadowMap.autoUpdate = film.t > S.skills - 112 && film.t < S.hockey + 237; // from the first board to the last
    const id = chapterAt(film.t), p = PLACE[{ opening: 'glasses', lens: 'tunnel' }[id] || id];
    target.position.copy(p); target.updateMatrixWorld();
    key.current.position.set(p.x + 6, p.y + 11, p.z + 5);
    fill.current.position.set(p.x - 5, p.y + 3, p.z + 4);
    fill.current.color.copy(film.glow);
  });
  return (
    <>
      <directionalLight ref={key} intensity={2.4} color="#fff0dc" castShadow shadow-mapSize={small ? 512 : 1024} shadow-bias={-.0006} shadow-normalBias={.03}>
        <orthographicCamera attach="shadow-camera" args={[-9, 9, 9, -9, 1, 34]} />
      </directionalLight>
      <pointLight ref={fill} intensity={50} distance={30} />
      <ambientLight intensity={.18} />
    </>
  );
}

function Pointer() {
  const { size } = useThree();
  useEffect(() => {
    const move = e => { film.pointer.set(e.clientX / size.width * 2 - 1, 1 - e.clientY / size.height * 2); film.hasPointer = e.pointerType === 'mouse'; };
    const down = e => {
      if (onControl(e) || still) return;
      film.pulseAt = film.pointer.clone().set(e.clientX / size.width * 2 - 1, 1 - e.clientY / size.height * 2);
      film.pulse = 0;
    };
    const leave = () => { film.hasPointer = false; film.pointer.set(0, 0); };
    addEventListener('pointermove', move); addEventListener('click', down); document.documentElement.addEventListener('pointerleave', leave);
    return () => { removeEventListener('pointermove', move); removeEventListener('click', down); document.documentElement.removeEventListener('pointerleave', leave); };
  }, [size]);
  return null;
}

function Studio() {
  return (
    <Environment resolution={small ? 128 : 256} frames={1}>
      <color attach="background" args={['#05080c']} />
      <Lightformer form="rect" intensity={5} color="#eaf7ff" position={[0, 6, -4]} scale={[12, 1.6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3.5} color="#6a6bff" position={[-7, 1.5, 3]} scale={[1.4, 7, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={4} color="#ffd9b0" position={[7, 2, 2]} scale={[1, 6, 1]} target={[0, 0, 0]} />
      <Lightformer form="ring" intensity={2.5} color="#9ad8ff" position={[2, 2, 8]} scale={2.4} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={.7} color="#345" position={[0, -6, 0]} scale={[14, 14, 1]} target={[0, 0, 0]} />
    </Environment>
  );
}

function Scenes({ high }) {
  const image = useLoader(ImageLoader, '/hassaan-cutout.webp');
  return (
    <>
      <Studio />
      <Lights />
      <Sky />
      <Opening high={high} />
      <Tunnel />
      <Strengths high={high} />
      <Ludo high={high} />
      <Descent />
      <Chess high={high} />
      <Flappy high={high} />
      <Hockey high={high} />
      <Heart high={high} />
      <Mind high={high} />
      <Finale high={high} image={image} />
      <Particles image={image} />
      <Rig />
      <Preload all />
    </>
  );
}

export default function World() {
  const [level, setLevel] = useState(firstLevel), [high] = useState(!small);
  const { dpr, fx, samples } = LEVELS[level];
  return (
    <Canvas
      className="!fixed inset-0" style={{ position: 'fixed' }} aria-hidden="true"
      shadows="percentage" dpr={dpr} camera={{ position: [0, 0, 16], near: .08, far: 700, fov: 38 }}
      gl={{ antialias: !high, powerPreference: 'high-performance' }}
      eventSource={document.getElementById('root')} eventPrefix="client"
    >
      <fogExp2 attach="fog" args={['#0a1c23', .02]} />
      <Pointer />
      <Governor setLevel={setLevel} />
      <Scenes high={high} />
      {fx && <Finish samples={samples} />}
    </Canvas>
  );
}
