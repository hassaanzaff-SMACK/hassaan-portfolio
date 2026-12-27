// A loss landscape. Drop a ball and it finds its way down, just as a model learns.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Object3D, PlaneGeometry, ShaderMaterial } from 'three';
import { PLACE, SCENES, film, still } from '../film';
import { actions, onControl } from '../store';
import { Mist, fogColor } from './Atmosphere';

const { sin, cos, exp } = Math;
const ease = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
export function height(x, z) {
  const r2 = x * x + z * z;
  const h = 1.25 * sin(.38 * x + .6) * cos(.33 * z - .4) + .8 * sin(.21 * x - .5 * z) + 7 * r2 / (r2 + 260)
    - 5 * exp(-r2 / 38) - 3 * exp(-((x - 10) ** 2 + (z + 3) ** 2) / 16);
  // A canyon at the back lets the camera fly out.
  const canyon = exp(-x * x / 46) * ease((-z - 7) / 12);
  return h + (-2.4 - h) * canyon;
}

const BALLS = 7, TRAIL = 46, R = .3;
const COLORS = ['#ffcf6b', '#ff7a5c', '#fff1d6', '#ffcf6b', '#7df5cf', '#ff7a5c', '#fff1d6'].map(c => new Color(c));

export default function Descent() {
  const group = useRef(), balls = useRef();
  const dummy = useMemo(() => new Object3D(), []);
  const { ground, coarse, material } = useMemo(() => {
    const terrain = cells => {
      const g = new PlaneGeometry(92, 92, cells, cells).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
      g.computeVertexNormals();
      return g;
    };
    const ground = terrain(200), coarse = terrain(44); // the coarse copy only answers clicks
    const material = new ShaderMaterial({
      uniforms: { uFog: { value: fogColor }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vP, vN, vV; void main(){ vP = position; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vP, vN, vV; uniform vec3 uFog; uniform float uTime;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV); float h = vP.y;
          vec3 c = mix(vec3(.95,.42,.1), vec3(.05,.33,.3), smoothstep(-4.4, -1.4, h));
          c = mix(c, vec3(.02,.13,.17), smoothstep(-1., 3.5, h));
          c = mix(c, vec3(.32,.6,.62), smoothstep(5., 9., h));
          vec3 l = normalize(vec3(.5, .55, -.55));
          float dif = max(dot(n, l), 0.);
          float spec = pow(max(dot(n, normalize(l + v)), 0.), 60.);
          vec3 col = c * (.2 + dif * 1.1) + vec3(1.,.85,.6) * spec * .16;
          col += vec3(.3,.9,.75) * pow(1. - max(dot(n, v), 0.), 4.) * .22;
          float g = h * 1.6, w = fwidth(g), line = 1. - smoothstep(w * .6, w * 1.7, abs(fract(g - .5) - .5));
          col += mix(vec3(1.,.6,.2), vec3(.25,.85,.72), smoothstep(-4., 0., h)) * line * .55;
          float ring = fract(h * .16 + uTime * .12); col += vec3(1.,.75,.35) * smoothstep(.97, 1., ring) * .22;
          col += vec3(1.,.5,.12) * exp(-dot(vP.xz, vP.xz) / 9.) * .7;
          col *= .74;
          col = mix(col, uFog, 1. - exp(-pow(length(vV) * .021, 2.)));
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { ground, coarse, material };
  }, []);

  const trail = useMemo(() => {
    const g = new BufferGeometry(), n = BALLS * TRAIL, age = new Float32Array(n), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { age[i] = (i % TRAIL) / TRAIL; COLORS[Math.floor(i / TRAIL)].toArray(col, i * 3); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aAge', new BufferAttribute(age, 1));
    g.setAttribute('aCol', new BufferAttribute(col, 3));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uScale: { value: 900 } },
      vertexShader: `attribute float aAge; attribute vec3 aCol; uniform float uScale; varying vec3 vC; varying float vA;
        void main(){ vC = aCol; vA = pow(1. - aAge, 1.6); vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = (.12 + vA * .4) * uScale / -mv.z; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC, exp(-d * d * 4.) * vA * .5); }`,
    });
    return { g, m };
  }, []);
  useEffect(() => () => { ground.dispose(); coarse.dispose(); material.dispose(); trail.g.dispose(); trail.m.dispose(); }, [ground, coarse, material, trail]);

  const sim = useMemo(() => {
    const list = Array.from({ length: BALLS }, () => ({ x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, rest: 0 }));
    const p = trail.g.attributes.position.array;
    let next = 0;
    const drop = (x, z) => {
      const i = next, b = list[i];
      next = (next + 1) % BALLS;
      Object.assign(b, { x, z, y: height(x, z) + 5, vx: 0, vz: 0, vy: 0, rest: 0 });
      for (let k = 0; k < TRAIL; k++) p.set([b.x, b.y, b.z], (i * TRAIL + k) * 3);
    };
    const scatter = () => { const a = Math.random() * Math.PI * 2, r = 7 + Math.random() * 6; drop(cos(a) * r, sin(a) * r * .8); };
    for (let i = 0; i < BALLS; i++) scatter();
    return { list, drop, scatter };
  }, [trail]);
  useEffect(() => { actions.drop = sim.scatter; return () => { actions.drop = () => {}; }; }, [sim]);
  useEffect(() => { COLORS.forEach((c, i) => balls.current.setColorAt(i, c)); balls.current.instanceColor.needsUpdate = true; }, []);

  const start = SCENES[3].start;
  useFrame(({ clock, size, gl }, dt) => {
    const on = film.t > start - 75 && film.t < SCENES[4].start + 5;
    group.current.visible = on;
    if (!on) return;
    material.uniforms.uTime.value = still ? 0 : clock.elapsedTime;
    trail.m.uniforms.uScale.value = size.height * gl.getPixelRatio() * 1.2;
    const steps = 3, h = Math.min(dt, .04) / steps, e = .05, tp = trail.g.attributes.position;
    sim.list.forEach((b, i) => {
      for (let s = 0; s < steps; s++) {
        const floor = height(b.x, b.z) + R;
        if (b.y > floor + .02) { b.vy -= 22 * h; b.y = Math.max(floor, b.y + b.vy * h); }
        else {
          b.vx -= (height(b.x + e, b.z) - height(b.x - e, b.z)) / (2 * e) * 7 * h;
          b.vz -= (height(b.x, b.z + e) - height(b.x, b.z - e)) / (2 * e) * 7 * h;
          const f = exp(-.75 * h);
          b.vx *= f; b.vz *= f;
          b.x += b.vx * h; b.z += b.vz * h; b.y = height(b.x, b.z) + R;
        }
      }
      // A ball that has settled is dropped again so the slope never goes quiet.
      if (Math.hypot(b.vx, b.vz) < .12 && b.vy !== 0) b.rest += dt;
      if (b.rest > 5 + i && !still) { sim.list[i].rest = 0; const a = Math.random() * 6.28; Object.assign(b, { x: cos(a) * 11, z: sin(a) * 9, vx: 0, vz: 0, vy: 0 }); b.y = height(b.x, b.z) + 5; for (let k = 0; k < TRAIL; k++) tp.array.set([b.x, b.y, b.z], (i * TRAIL + k) * 3); }
      const o = i * TRAIL * 3;
      tp.array.copyWithin(o + 3, o, o + (TRAIL - 1) * 3);
      tp.array[o] = b.x; tp.array[o + 1] = b.y; tp.array[o + 2] = b.z;
      dummy.position.set(b.x, b.y, b.z); dummy.updateMatrix(); balls.current.setMatrixAt(i, dummy.matrix);
    });
    tp.needsUpdate = true; balls.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group} position={PLACE.descent}>
      <mesh geometry={ground} material={material} />
      <mesh geometry={coarse} visible={false}
        onClick={e => {
          if (film.t < start - 20 || film.t > start + 170 || onControl(e)) return;
          const p = group.current.worldToLocal(e.point.clone());
          sim.drop(p.x, p.z);
        }} />
      <instancedMesh ref={balls} args={[undefined, undefined, BALLS]} frustumCulled={false}>
        <sphereGeometry args={[R, 24, 18]} />
        <meshPhysicalMaterial roughness={.15} clearcoat={1} envMapIntensity={1.4} emissive="#ff9a3c" emissiveIntensity={.35} />
      </instancedMesh>
      <points geometry={trail.g} material={trail.m} frustumCulled={false} />
      <Mist position={[0, 7, -30]} scale={[100, 22]} strength={.3} seed={5} />
    </group>
  );
}
