// Sky, light shafts, mist and mirror water shared by every scene.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BackSide, Color, DataTexture, DataUtils, DoubleSide, HalfFloatType, LinearFilter, PlaneGeometry, RepeatWrapping, RGFormat, ShaderMaterial, Vector3 } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { film, still } from '../film';

// Cloud noise is worked out once into a small repeating texture, so each pixel costs one lookup.
// Red holds soft layered clouds, green a single smooth layer. It repeats every 32 units.
const noiseMap = (() => {
  const N = 256, SPAN = 32, data = new Uint16Array(N * N * 2);
  const grid = Float32Array.from({ length: 128 * 128 }, Math.random);
  const layer = (x, y, wrap) => {
    const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j);
    const g = (a, b) => grid[(b % wrap) * 128 + a % wrap];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = x / N * SPAN, q = y / N * SPAN, one = layer(p, q, SPAN), k = (y * N + x) * 2;
    data[k] = DataUtils.toHalfFloat(one * .55 + layer(p * 2, q * 2, SPAN * 2) * .3 + layer(p * 4, q * 4, SPAN * 4) * .15);
    data[k + 1] = DataUtils.toHalfFloat(one);
  }
  const t = new DataTexture(data, N, N, RGFormat, HalfFloatType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const NOISE = /* glsl */`
  uniform sampler2D uNoise;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ return texture2D(uNoise, p / 32.).g; }
  float fbm(vec2 p){ return texture2D(uNoise, p / 32.).r; }`;
// Things on this layer are left out of reflections.
export const HAZE = 1;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export const fogColor = new Color();

export function Sky() {
  const ref = useRef();
  const material = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uNoise: { value: noiseMap }, uLow: { value: film.low }, uHigh: { value: film.high }, uGlow: { value: film.glow }, uPower: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uLow, uHigh, uGlow; uniform float uPower, uTime; ${NOISE}
      void main(){
        vec3 d = normalize(vP);
        float band = exp(-pow((d.y - .02) * 3.2, 2.));
        vec3 c = mix(uLow, uHigh, band * .75);
        float cloud = fbm(d.xy * vec2(3., 6.) + vec2(uTime * .012, d.z * 2.));
        c += uHigh * smoothstep(.45, .85, cloud) * .28;
        float sun = max(dot(d, normalize(vec3(.12, .13, -1.))), 0.);
        c += uGlow * (pow(sun, 7.) * .26 + pow(sun, 60.) * .3) * uPower;
        c += (hash(gl_FragCoord.xy) - .5) * .006;
        gl_FragColor = vec4(c, 1.); ${OUT}
      }`,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ camera, scene, clock }) => {
    ref.current.position.copy(camera.position);
    material.uniforms.uPower.value = film.glowPower;
    material.uniforms.uTime.value = still ? 0 : clock.elapsedTime;
    fogColor.copy(film.low).lerp(film.high, .55);
    scene.fog.color.copy(fogColor);
  });
  return <mesh ref={ref} material={material} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[300, 48, 32]} /></mesh>;
}

// A soft shaft of light from above.
export function Beam({ position, rotation, radius = 3, height = 14, strength = .2 }) {
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { uNoise: { value: noiseMap }, uGlow: { value: film.glow }, uTime: { value: 0 }, uK: { value: strength } },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uGlow; uniform float uTime, uK; ${NOISE}
      void main(){
        float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.4);
        float dust = .65 + .5 * fbm(vec2(vUv.x * 9. + uTime * .05, vUv.y * 3. - uTime * .09));
        gl_FragColor = vec4(uGlow, soft * dust * smoothstep(0., .55, vUv.y) * smoothstep(1., .8, vUv.y) * uK); ${OUT}
      }`,
  }), [strength]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }) => { material.uniforms.uTime.value = still ? 0 : clock.elapsedTime; });
  return <mesh position={position} rotation={rotation} material={material} layers={HAZE}><coneGeometry args={[radius, height, 48, 1, true]} /></mesh>;
}

// Slow drifting fog bank.
export function Mist({ position, scale = [40, 10], strength = .16, seed = 0 }) {
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { uNoise: { value: noiseMap }, uCol: { value: film.high }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 uCol; uniform float uTime; ${NOISE}
      void main(){
        vec2 q = vUv - .5; float edge = smoothstep(.5, .1, abs(q.x)) * smoothstep(.5, .05, abs(q.y));
        float f = fbm(vUv * vec2(5., 2.2) + vec2(uTime * .035 + ${seed.toFixed(1)}, uTime * .01));
        gl_FragColor = vec4(uCol * 1.6, edge * smoothstep(.3, .8, f) * ${strength.toFixed(3)}); ${OUT}
      }`,
  }), [strength, seed]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }) => { material.uniforms.uTime.value = still ? 0 : clock.elapsedTime; });
  return <mesh position={position} scale={[...scale, 1]} material={material} renderOrder={1} layers={HAZE}><planeGeometry /></mesh>;
}

// Dark rippling water with true reflections. three.js only renders the mirror while it is on screen.
// fade(t) says how present the water is at a moment in the film; at zero the mirror pass is skipped.
export function Water({ position, size = 80, high, fade }) {
  const mirror = useMemo(() => {
    const shader = {
      name: 'Water',
      uniforms: { uNoise: { value: null }, color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uFade: { value: 1 }, uHalf: { value: size / 2 }, uFog: { value: null }, uEye: { value: null } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying vec2 vL;
        void main(){ vL = position.xy; vUv = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 color, uFog, uEye; uniform float uTime, uFade, uHalf; varying vec4 vUv; varying vec3 vW; varying vec2 vL; ${NOISE}
        void main(){
          vec2 r = vec2(noise(vW.xz * vec2(.9, 2.2) + uTime * .35), noise(vW.xz * vec2(1.1, 2.6) - uTime * .28 + 9.)) - .5;
          vec4 q = vUv; q.xy += r * .05 * q.w;
          vec3 m = texture2DProj(tDiffuse, q).rgb;
          vec3 v = normalize(uEye - vW); float fres = .22 + .7 * pow(1. - max(v.y, 0.), 3.);
          vec3 c = mix(color, m, fres);
          float dist = distance(uEye, vW);
          c = mix(c, uFog, 1. - exp(-pow(dist * .024, 2.)));
          gl_FragColor = vec4(c, uFade * smoothstep(1., .55, length(vL) / uHalf)); ${OUT}
        }`,
    };
    const res = high ? 512 : 320;
    const m = new Reflector(new PlaneGeometry(size, size), { textureWidth: res, textureHeight: res, clipBias: .003, multisample: 0, shader });
    // The ripples hide it: refresh the reflection every second frame.
    const reflect = m.onBeforeRender;
    let turn = 0;
    m.onBeforeRender = (...a) => { if (turn++ % 2 === 0) reflect.apply(m, a); };
    m.rotation.x = -Math.PI / 2;
    m.material.transparent = true;
    m.renderOrder = -5;
    m.material.uniforms.color.value = new Color('#04070a');
    m.material.uniforms.uNoise.value = noiseMap;
    m.material.uniforms.uFog.value = fogColor;
    m.material.uniforms.uEye.value = new Vector3();
    return m;
  }, [size, high]);
  useEffect(() => () => { mirror.geometry.dispose(); mirror.dispose(); }, [mirror]);
  useFrame(({ camera, clock }) => {
    const k = fade(film.t);
    mirror.visible = k > .01;
    mirror.material.uniforms.uFade.value = k;
    mirror.material.uniforms.uTime.value = still ? 0 : clock.elapsedTime;
    mirror.material.uniforms.uEye.value.copy(camera.position);
  });
  return <primitive object={mirror} position={position} />;
}
