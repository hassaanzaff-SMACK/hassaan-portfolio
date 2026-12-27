// The film finish: glow, edge smoothing, tone, vignette and grain.
// The glow is built at a quarter of the size and below, so it costs very little.
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Camera, HalfFloatType, LinearFilter, Mesh, RGBAFormat, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type, Vector2, WebGLRenderTarget } from 'three';
import { film, still } from '../film';

const vertexShader = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms, fragmentShader) => new ShaderMaterial({ vertexShader, fragmentShader: `varying vec2 vUv; ${fragmentShader}`, uniforms, depthTest: false, depthWrite: false });
const STEPS = 5;

export default function Finish({ samples = 0 }) {
  const gl = useThree(s => s.gl), size = useThree(s => s.size), dpr = useThree(s => s.viewport.dpr);

  const kit = useMemo(() => {
    const scene = new Scene(), camera = new Camera(), geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const quad = new Mesh(geometry);
    quad.frustumCulled = false;
    scene.add(quad);
    const four = (map, body) => `uniform sampler2D ${map}; uniform vec2 uPixel; void main(){
      vec3 c = texture2D(${map}, vUv + uPixel * vec2(-1., -1.)).rgb + texture2D(${map}, vUv + uPixel * vec2(1., -1.)).rgb
             + texture2D(${map}, vUv + uPixel * vec2(-1., 1.)).rgb + texture2D(${map}, vUv + uPixel * vec2(1., 1.)).rgb; c *= .25; ${body} }`;
    return {
      scene, camera, geometry, quad,
      // Keep only what is bright enough to glow.
      bright: pass({ uMap: { value: null }, uPixel: { value: new Vector2() } }, four('uMap', 'float l = dot(c, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(min(c, 12.) * smoothstep(.75, 1.05, l), 1.);')),
      down: pass({ uMap: { value: null }, uPixel: { value: new Vector2() } }, four('uMap', 'gl_FragColor = vec4(c, 1.);')),
      up: pass({ uMap: { value: null }, uWide: { value: null }, uPixel: { value: new Vector2() } }, `uniform sampler2D uWide; ${four('uMap', '').replace(/void main[\s\S]*/, '')}
        void main(){
          vec3 w = texture2D(uWide, vUv).rgb * .25;
          w += .125 * (texture2D(uWide, vUv + uPixel * vec2(1., 0.)).rgb + texture2D(uWide, vUv - uPixel * vec2(1., 0.)).rgb + texture2D(uWide, vUv + uPixel * vec2(0., 1.)).rgb + texture2D(uWide, vUv - uPixel * vec2(0., 1.)).rgb);
          w += .0625 * (texture2D(uWide, vUv + uPixel).rgb + texture2D(uWide, vUv - uPixel).rgb + texture2D(uWide, vUv + uPixel * vec2(1., -1.)).rgb + texture2D(uWide, vUv + uPixel * vec2(-1., 1.)).rgb);
          gl_FragColor = vec4(mix(texture2D(uMap, vUv).rgb, w, .72), 1.);
        }`),
      grade: pass({ uMap: { value: null }, uGlow: { value: null }, uPixel: { value: new Vector2() }, uSeed: { value: 0 }, uGrain: { value: .035 } }, `
        uniform sampler2D uMap, uGlow; uniform vec2 uPixel; uniform float uSeed, uGrain;
        float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
        vec3 tap(vec2 o){ vec3 c = texture2D(uMap, vUv + o * uPixel).rgb; return c / (1. + luma(c)); }
        void main(){
          // Smooth stair-stepped edges along their own direction.
          vec3 m = tap(vec2(0.));
          float M = luma(m), a = luma(tap(vec2(-1., 1.))), b = luma(tap(vec2(1., 1.))), c = luma(tap(vec2(-1., -1.))), d = luma(tap(vec2(1., -1.)));
          float lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d)));
          // Particles are not edges: skip a dot brighter than its neighbours, or a pixel with just one bright corner.
          float top = max(max(a, b), max(c, d)), low = min(min(a, b), min(c, d));
          bool speck = M > top * 1.04 || (a + b + c + d - top - low) * .5 - low < (top - low) * .22;
          if (!speck && hi - lo > max(.03, hi * .12)) {
            vec2 way = vec2((c + d) - (a + b), (a + c) - (b + d));
            way = clamp(way / (min(abs(way.x), abs(way.y)) + max((a + b + c + d) * .03, .008)), -6., 6.);
            vec3 near = .5 * (tap(way * -.1667) + tap(way * .1667));
            vec3 wide = near * .5 + .25 * (tap(way * -.5) + tap(way * .5));
            float w = luma(wide);
            m = w < lo || w > hi ? near : wide;
          }
          vec3 col = m / max(1. - luma(m), .02) + texture2D(uGlow, vUv).rgb * .75;
          col *= smoothstep(.8, .176, distance(vUv, vec2(.5)) * .94);
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float grain = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - .5;
          gl_FragColor.rgb += grain * uGrain;
        }`),
    };
  }, []);
  useEffect(() => () => { kit.geometry.dispose(); [kit.bright, kit.down, kit.up, kit.grade].forEach(m => m.dispose()); }, [kit]);

  const targets = useMemo(() => {
    const w = Math.max(1, Math.floor(size.width * dpr)), h = Math.max(1, Math.floor(size.height * dpr));
    // A packed colour format, half the memory of the usual one, wherever the device can draw to it.
    const packed = gl.extensions.has('EXT_color_buffer_float');
    const make = (x, y, extra) => new WebGLRenderTarget(Math.max(1, x), Math.max(1, y), {
      type: packed ? UnsignedInt101111Type : HalfFloatType, format: packed ? RGBFormat : RGBAFormat,
      minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false, ...extra,
    });
    const steps = n => Array.from({ length: n }, (_, i) => make(w >> (i + 2), h >> (i + 2)));
    return { frame: make(w, h, { depthBuffer: true, samples }), down: steps(STEPS), up: steps(STEPS - 1) };
  }, [gl, size.width, size.height, dpr, samples]);
  useEffect(() => () => [targets.frame, ...targets.down, ...targets.up].forEach(t => t.dispose()), [targets]);

  // Priority 1 hands drawing over to this component.
  useFrame(({ scene, camera }) => {
    const { frame, down, up } = targets, { quad } = kit;
    const draw = (material, to) => { quad.material = material; gl.setRenderTarget(to); gl.render(kit.scene, kit.camera); };
    const from = (material, t, reach) => { material.uniforms.uMap.value = t.texture; material.uniforms.uPixel.value.set(reach / t.width, reach / t.height); };
    gl.setRenderTarget(frame);
    gl.render(scene, camera);
    from(kit.bright, frame, 1); draw(kit.bright, down[0]);
    for (let i = 1; i < STEPS; i++) { from(kit.down, down[i - 1], 1); draw(kit.down, down[i]); }
    for (let i = STEPS - 2; i >= 0; i--) {
      const wide = i === STEPS - 2 ? down[STEPS - 1] : up[i + 1];
      kit.up.uniforms.uMap.value = down[i].texture; kit.up.uniforms.uWide.value = wide.texture;
      kit.up.uniforms.uPixel.value.set(1 / wide.width, 1 / wide.height);
      draw(kit.up, up[i]);
    }
    from(kit.grade, frame, 1);
    kit.grade.uniforms.uGlow.value = up[0].texture;
    kit.grade.uniforms.uSeed.value = still || film.settle === 1 ? 0 : Math.random() * 100;
    kit.grade.uniforms.uGrain.value = .035 - film.settle * .025; // almost clean over the finished photo
    draw(kit.grade, null);
  }, 1);
  return null;
}
