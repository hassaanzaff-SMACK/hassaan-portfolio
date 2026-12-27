import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, Vector2, Vector3, Vector4, MathUtils } from 'three';
import { film, small, still } from '../film';
import { FORMS } from './shapes';

const COUNT = small ? 16000 : 42000;

const vertexShader = /* glsl */`
  attribute vec3 aTo, aColA, aColB; attribute vec3 aSeed;
  uniform vec3 uAtA, uAtB, uSpinA, uSpinB; // spin: yaw, tilt, scale
  uniform float uMix, uTime, uScale, uIntro, uPulse, uAspect, uBurst, uSettle;
  uniform vec2 uPointer, uPulseAt;
  varying vec3 vCol; varying float vA;
  vec3 turn(vec3 p, vec3 r){
    p *= r.z; float c = cos(r.x), s = sin(r.x); p.xz = mat2(c, -s, s, c) * p.xz;
    c = cos(r.y); s = sin(r.y); p.yz = mat2(c, s, -s, c) * p.yz; return p;
  }
  void main(){
    float m = clamp(uMix * 1.6 - aSeed.x * .6, 0., 1.); m = m * m * (3. - 2. * m);
    vec3 a = turn(position, uSpinA) + uAtA, b = turn(aTo, uSpinB) + uAtB;
    vec3 p = mix(a, b, m);
    float wild = sin(m * 3.14159), far = min(distance(uAtA, uAtB) * .06, 4.5) + 1.1;
    float w = aSeed.y * 6.283;
    p += wild * far * vec3(cos(w + m * 5. + uTime * .3) * (.4 + aSeed.z), sin(w + m * 5. + uTime * .3) * (.3 + aSeed.z * .8), (aSeed.z - .5) * 1.4);
    p += uBurst * (3. + aSeed.x * 7.) * normalize(vec3(cos(w), (aSeed.z - .5) * 1.8, sin(w)));
    float alive = 1. - uSettle; // the finished portrait holds perfectly still
    p += .02 * alive * vec3(sin(uTime * (.6 + aSeed.x) + w), cos(uTime * (.7 + aSeed.y) + w), sin(uTime * .8 + w * 2.));
    p = mix(uAtA + normalize(vec3(cos(w), aSeed.z - .5, sin(w))) * (14. + aSeed.x * 16.), p, uIntro);

    vec4 mv = viewMatrix * vec4(p, 1.);
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / max(clip.w, .001);
    vec2 d = (ndc - uPointer) * vec2(uAspect, 1.); float l = length(d);
    vec2 push = d / (l + .001) * exp(-l * l * 26.) * .11;
    d = (ndc - uPulseAt) * vec2(uAspect, 1.); l = length(d);
    float k = (l - uPulse * 1.5) / .16, wave = exp(-k * k) * exp(-uPulse * 1.6);
    push += d / (l + .001) * wave * .16;
    clip.xy += alive * push / vec2(uAspect, 1.) * clip.w;
    gl_Position = clip;

    float dist = -mv.z;
    vCol = mix(aColA, aColB, m) * (1. + wave * 2. * alive);
    vA = smoothstep(.3, 2.2, dist) * exp(-pow(dist * .017, 2.)) * mix(.8, .55 + .45 * sin(uTime * (1. + aSeed.z * 2.) + w * 3.), alive) * (1. - uSettle); // they fade as the photo takes over
    gl_PointSize = clamp((.022 + aSeed.y * .026) * (1. + wild * .5) * uScale / max(dist, .1), 1., 26.);
  }`;

const fragmentShader = /* glsl */`
  varying vec3 vCol; varying float vA; uniform float uGain;
  void main(){
    float d = length(gl_PointCoord - .5);
    if (d > .5) discard;
    gl_FragColor = vec4(vCol * uGain, vA * smoothstep(.5, .08, d) * .8);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const spinOf = (f, t, target) => {
  const time = still ? 0 : t;
  target.set((f.yaw || 0) + (f.spin || 0) * time + Math.sin(time * .5) * (f.sway || 0) + film.pointerSmooth.x * (f.spin || f.sway ? .25 : 0), f.tilt || 0, f.scale);
};

export default function Particles({ image }) {
  const { geometry, material, forms } = useMemo(() => {
    const forms = FORMS.map(f => {
      const d = f.make(COUNT, image);
      return { ...f, pos: new BufferAttribute(d.pos, 3), col: new BufferAttribute(d.col, 3) };
    });
    const geometry = new BufferGeometry(), seed = new Float32Array(COUNT * 3).map(() => Math.random());
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 3));
    geometry.setAttribute('position', forms[0].pos); geometry.setAttribute('aColA', forms[0].col);
    geometry.setAttribute('aTo', forms[1].pos); geometry.setAttribute('aColB', forms[1].col);
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: {
        uAtA: { value: new Vector3() }, uAtB: { value: new Vector3() }, uSpinA: { value: new Vector3() }, uSpinB: { value: new Vector3() },
        uMix: { value: 0 }, uGain: { value: 1 }, uTime: { value: 0 }, uScale: { value: 1 }, uIntro: { value: 0 }, uPulse: { value: 99 }, uAspect: { value: 1 }, uBurst: { value: 0 }, uSettle: { value: 0 },
        uPointer: { value: new Vector2(9, 9) }, uPulseAt: { value: new Vector2() },
      },
    });
    return { geometry, material, forms };
  }, [image]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  const pair = useMemo(() => ({ i: 0 }), []);
  useFrame(({ camera, size, gl, clock }, dt) => {
    const u = material.uniforms, t = clock.elapsedTime, i = Math.min(Math.floor(film.morph), forms.length - 2);
    if (i !== pair.i) {
      pair.i = i;
      geometry.setAttribute('position', forms[i].pos); geometry.setAttribute('aColA', forms[i].col);
      geometry.setAttribute('aTo', forms[i + 1].pos); geometry.setAttribute('aColB', forms[i + 1].col);
    }
    u.uMix.value = film.morph - i;
    u.uGain.value = MathUtils.lerp(forms[i].gain || 1, forms[i + 1].gain || 1, u.uMix.value);
    u.uAtA.value.copy(forms[i].at); u.uAtB.value.copy(forms[i + 1].at);
    spinOf(forms[i], t, u.uSpinA.value); spinOf(forms[i + 1], t, u.uSpinB.value);
    u.uTime.value = still ? 0 : t;
    u.uIntro.value = film.intro;
    u.uAspect.value = size.width / size.height;
    u.uScale.value = size.height * gl.getPixelRatio() / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2))) * (small ? 1.25 : 1);
    u.uSettle.value = film.settle;
    u.uBurst.value = film.burst * MathUtils.lerp(forms[i].burst ? 1 : 0, forms[i + 1].burst ? 1 : 0, u.uMix.value);
    film.pulse += dt;
    u.uPulse.value = film.pulse;
    if (film.pulseAt) u.uPulseAt.value.copy(film.pulseAt);
    if (film.hasPointer && !still) u.uPointer.value.copy(film.pointerSmooth); else u.uPointer.value.set(9, 9);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
