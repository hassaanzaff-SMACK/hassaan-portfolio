// The remaining environments: opening, lens tunnel, the field of columns, and the finale.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { gsap } from 'gsap';
import { AdditiveBlending, CatmullRomCurve3, Color, SRGBColorSpace, Texture, MathUtils, MeshStandardMaterial, Object3D, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { PLACE, S, film, small, still } from '../film';
import { actions } from '../store';
import Glasses, { lensPoints } from './Glasses';
import { PORTRAIT_HEIGHT } from './shapes';
import { Beam, Mist, Water } from './Atmosphere';

export function Opening({ high }) {
  const group = useRef(), glasses = useRef();
  useFrame(({ clock }) => {
    group.current.visible = film.t < 200;
    const t = still ? 0 : clock.elapsedTime;
    // Free to drift at first, then square up so the camera can pass through the lens.
    const free = 1 - MathUtils.smoothstep(film.t, 55, 125), arrive = 1 - film.intro;
    const g = glasses.current;
    g.position.y = Math.sin(t * .8) * .1 * free + arrive * 1.2;
    g.rotation.set(
      (.1 + Math.sin(t * .6) * .05 - film.pointerSmooth.y * .22) * free,
      (-.42 + Math.sin(t * .4) * .14 + film.pointerSmooth.x * .45) * free + arrive * 2.6,
      Math.sin(t * .5) * .03 * free);
  });
  return (
    <group ref={group} position={PLACE.glasses}>
      <group ref={glasses}><Glasses /></group>
      <Water position={[0, -2.3, -6]} size={110} high={high} fade={t => 1 - MathUtils.smoothstep(t, 120, 158)} />
      <Beam position={[.5, 4, -1]} rotation={[0, 0, .12]} radius={4.6} height={14} strength={.11} />
      <Beam position={[-3.5, 4, -5]} rotation={[0, 0, -.2]} radius={2.6} height={14} strength={.07} />
      <Mist position={[0, -.8, -5]} scale={[34, 6]} strength={.3} />
    </group>
  );
}

// Thirty lens-shaped rings of light. A pulse runs down them with the scroll.
export function Tunnel() {
  const mesh = useRef(), N = 30;
  const geometry = useMemo(() => new TubeGeometry(new CatmullRomCurve3(lensPoints(0, 48).map(p => new Vector3(p.x, p.y, 0)), true), 120, .012, 6, true), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const dummy = useMemo(() => new Object3D(), []), col = useMemo(() => new Color(), []);
  useFrame(({ clock }) => {
    const on = film.t > 110 && film.t < S.lens + 175;
    mesh.current.visible = on;
    if (!on) return;
    const t = still ? 0 : clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const u = i / N, wave = Math.pow(.5 + .5 * Math.sin(i * .55 - t * 2.4 - film.t * .06), 4);
      dummy.position.set(Math.sin(i * .35 + t * .3) * .18 * u, Math.cos(i * .3 + t * .25) * .15 * u, 20 - i * 1.45);
      dummy.rotation.z = i * .07 + t * .05;
      dummy.scale.setScalar(2.5 + wave * .28 + Math.sin(i * .8) * .15);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, col.setHSL(.68 - u * .16 + wave * .05, .85, .3 + wave * .4).multiplyScalar(.7 + wave * 2.2));
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, N]} position={PLACE.tunnel} frustumCulled={false}>
      <meshBasicMaterial toneMapped={false} transparent blending={AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  );
}

// The heart itself is made by the particles. Here is the water it hangs over, and the button's effect.
export function Heart({ high }) {
  const group = useRef();
  useEffect(() => {
    let tl;
    actions.scatter = () => {
      if (still || tl?.isActive()) return;
      tl = gsap.timeline().to(film, { burst: 1, duration: .7, ease: 'power3.out' }).to(film, { burst: 0, duration: 2.2, ease: 'power2.inOut' });
    };
    return () => { tl?.kill(); film.burst = 0; actions.scatter = () => {}; };
  }, []);
  useFrame(() => { group.current.visible = film.t > S.heart - 110 && film.t < S.heart + 235; });
  return (
    <group ref={group} position={PLACE.heart}>
      <Water position={[0, -1.6, -4]} size={120} high={high} fade={t => MathUtils.smoothstep(t, S.heart - 70, S.heart - 15) * (1 - MathUtils.smoothstep(t, S.heart + 150, S.heart + 190))} />
      <Beam position={[0, 6, -1]} radius={5} height={15} strength={.13} />
      <Mist position={[0, 0, -10]} scale={[60, 10]} strength={.3} seed={14} />
    </group>
  );
}

// A floor of dark metal columns that breathes, then climbs like a market.
export function Mind({ high }) {
  const group = useRef(), columns = useRef(), n = high ? 46 : 30;
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ color: '#141c26', metalness: .85, roughness: .32, envMapIntensity: 1.2 });
    m.userData.u = { uTime: { value: 0 }, uMarket: { value: 0 }, uGlow: { value: film.glow } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, m.userData.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uMarket; varying float vTop, vH;')
        .replace('#include <begin_vertex>', `
          vec2 c = instanceMatrix[3].xz;
          float wave = .5 + .5 * sin(length(c) * .75 - uTime * 1.1) * cos(c.x * .23 + uTime * .3);
          float climb = clamp((c.x + 14.) * .075, 0., 2.6) + .35 * sin(c.x * 1.7 + floor(c.y) * 2.1);
          float hgt = .35 + mix(wave * 1.5, max(climb, .1) * 1.15, uMarket) * smoothstep(1.5, 6., length(c));
          vec3 transformed = vec3(position.x, (position.y + .5) * hgt, position.z);
          vTop = step(.49, position.y); vH = hgt;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uGlow; varying float vTop, vH;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * smoothstep(.55, 1., vTop) * smoothstep(1.1, 2.6, vH) * .55;');
    };
    return m;
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    const d = new Object3D();
    for (let i = 0; i < n * n; i++) { d.position.set((i % n - n / 2 + .5) * .92, 0, (Math.floor(i / n) - n / 2 + .5) * .92); d.updateMatrix(); columns.current.setMatrixAt(i, d.matrix); }
    columns.current.instanceMatrix.needsUpdate = true;
  }, [n]);
  useFrame(({ clock }) => {
    group.current.visible = film.t > S.heart + 150 && film.t < S.finale + 5;
    material.userData.u.uTime.value = still ? 0 : clock.elapsedTime;
    material.userData.u.uMarket.value = film.market;
  });
  return (
    <group ref={group} position={PLACE.mind}>
      <instancedMesh ref={columns} args={[undefined, material, n * n]} position={[0, -2.6, 0]} frustumCulled={false}>
        <boxGeometry args={[.8, 1, .8]} />
      </instancedMesh>
      <Beam position={[0, 7, 0]} radius={5} height={16} strength={.16} />
      <Mist position={[0, 0, -10]} scale={[60, 12]} strength={.25} seed={8} />
    </group>
  );
}

// Glasses in the photo sit at (442, 362) and span 218 px of its 1032 px height.
const PX = PORTRAIT_HEIGHT / 1032;
const REST = new Vector3((442 - 34 - 414.5) * PX, 1.2 + (516 - (362 - 120)) * PX, .42), FIT = 218 * PX / 5.0;

// The photo itself. It develops in patches while the particles come to rest on it.
function Portrait({ image }) {
  const mesh = useRef();
  const { texture, material } = useMemo(() => {
    const texture = new Texture(image);
    texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; texture.needsUpdate = true;
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMap: { value: texture }, uShow: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec4 c = texture2D(uMap, vUv);
          float a = smoothstep(0., .35, uShow * 1.35 - hash(floor(vUv * vec2(260., 324.))));
          gl_FragColor = vec4(c.rgb * 1.5, c.a * a * smoothstep(0., .07, vUv.y));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { texture, material };
  }, [image]);
  useEffect(() => () => { texture.dispose(); material.dispose(); }, [texture, material]);
  useFrame(() => { material.uniforms.uShow.value = film.settle; mesh.current.visible = film.settle > .001; });
  return <mesh ref={mesh} material={material} position-y={1.2} scale={[PORTRAIT_HEIGHT * image.width / image.height, PORTRAIT_HEIGHT, 1]}><planeGeometry /></mesh>;
}

export function Finale({ high, image }) {
  const group = useRef(), glasses = useRef(), halo = useRef();
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uGlow: { value: film.glow }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 uGlow; uniform float uTime;
      void main(){
        vec2 p = vUv - .5; float r = length(p) * 2., a = atan(p.y, p.x);
        float ring = exp(-pow((r - .56) * 26., 2.)) * .55 + exp(-pow((r - .56) * 7., 2.)) * .16;
        float rays = (.5 + .5 * sin(a * 23. + uTime * .2)) * (.5 + .5 * sin(a * 9. - uTime * .13)) * smoothstep(1., .5, r) * smoothstep(.4, .6, r) * .22;
        float disc = smoothstep(.57, .42, r) * .86; // a darker sky inside the ring, so the portrait reads
        gl_FragColor = vec4(uGlow * (ring + rays) * .7, disc);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }) => {
    const on = film.t > S.mind + 285;
    group.current.visible = on;
    if (!on) return;
    const t = still ? 0 : clock.elapsedTime, up = 1 - film.landing, g = glasses.current;
    material.uniforms.uTime.value = t;
    g.position.set(REST.x, REST.y + up * 4.5, REST.z + up * 2.6);
    g.rotation.set(up * -.9, up * 5.2, up * .4);
    g.scale.setScalar(FIT * (1 + up * .9));
    g.visible = film.settle < .6; // the photo is wearing its own pair
    halo.current.rotation.z = t * .02;
  });
  return (
    <group ref={group} position={PLACE.finale}>
      <Portrait image={image} />
      <group ref={glasses}><Glasses lens={.07} frame={.7} /></group>
      <mesh ref={halo} material={material} position={[0, 2.1, -4]} scale={small ? 14 : 16}><planeGeometry /></mesh>
      <Water position={[0, -2.35, -6]} size={150} high={high} fade={t => MathUtils.smoothstep(t, S.finale - 65, S.finale - 5)} />
      <Mist position={[0, -.6, -8]} scale={[60, 9]} strength={.34} seed={11} />
    </group>
  );
}
