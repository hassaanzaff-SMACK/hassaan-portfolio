// WebGL scene: backdrop, lens and particles. One world unit equals one CSS pixel at z = 0.
window.createScene = function ({ still, portrait }) {
  const canvas = document.getElementById('gl');
  const h1 = document.getElementById('name');
  const photo = document.getElementById('photo'), img = photo.firstElementChild;
  const stops = [...document.querySelectorAll('[data-shape]')];
  const LAST = stops.length - 1;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const camera = new THREE.PerspectiveCamera(45, 1, 10, 8000);
  const scene = new THREE.Scene();
  renderer.autoClear = false;

  const COUNT = innerWidth < 820 ? 13000 : 30000;
  const U = {
    uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(9999, 9999) },
    uDisc: { value: new THREE.Vector3(9999, 0, 1) }, uFill: { value: 1 }, uRing: { value: 1 }, uHide: { value: 1 },
    uGlow: { value: new THREE.Vector3() },
    uMix: { value: 0 }, uIntro: { value: still ? 1 : 0 },
    uOffA: { value: new THREE.Vector3() }, uOffB: { value: new THREE.Vector3() },
    uScA: { value: 1 }, uScB: { value: 1 },
    uRotA: { value: new THREE.Vector2() }, uRotB: { value: new THREE.Vector2() },
    uIdleA: { value: 1 }, uIdleB: { value: 1 },
    uClick: { value: new THREE.Vector3(0, 0, 9) },
    uFocus: { value: -1 }, uFocusOn: { value: 0 }, uCamZ: { value: 1000 }, uSize: { value: 2 },
  };

  /* Backdrop: night on one side of the lens, crimson light on the other */
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform vec2 uRes, uMouse; uniform float uDpr, uFill, uRing, uTime; uniform vec3 uDisc, uGlow;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 p = gl_FragCoord.xy / uDpr - uRes * .5;
        vec2 q = p / uRes;
        float m = min(uRes.x, uRes.y);
        vec3 night = mix(vec3(.022,.027,.075), vec3(.055,.065,.18), smoothstep(-.6,.6, q.y - q.x * .5));
        night += vec3(.12,.11,.36) * exp(-pow(length(p - uGlow.xy) / (m * .55), 2.)) * uGlow.z;
        night += vec3(.10,.07,.20) * exp(-pow(length(p - uMouse) / (m * .28), 2.));
        vec3 light = mix(vec3(.40,.065,.125), vec3(.57,.115,.185), smoothstep(-.55,.55, q.x + q.y * .35));
        light += vec3(.13,.07,.05) * exp(-pow(length(q - vec2(.52,.3)) / .42, 2.));
        light += vec3(.10,.03,.03) * exp(-pow(length(p - uMouse) / (m * .3), 2.));
        float d = length(p - uDisc.xy) - uDisc.z;
        vec3 c = mix(night, light, (1. - smoothstep(-1., 1., d)) * uFill);
        c += vec3(1.,.82,.72) * (exp(-abs(d) * .9) * .75 + exp(-abs(d) * .035) * .11) * uRing;
        c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .028;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  backdrop.frustumCulled = false;
  scene.add(backdrop);

  /* Particles: blend from shape A to shape B on the GPU */
  const geo = new THREE.BufferGeometry();
  const seed = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) { seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random(); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = i % 4; }
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aTo, aColA, aColB; attribute vec4 aSeed;
      uniform vec2 uRes, uMouse, uRotA, uRotB; uniform vec3 uOffA, uOffB, uClick, uDisc;
      uniform float uTime, uMix, uIntro, uScA, uScB, uIdleA, uIdleB, uDpr, uHide, uFill, uFocus, uFocusOn, uCamZ, uSize;
      varying vec3 vCol; varying float vA;
      vec3 turn(vec3 p, vec2 r){
        float c = cos(r.x), s = sin(r.x); p.xz = mat2(c, -s, s, c) * p.xz;
        c = cos(r.y); s = sin(r.y); p.yz = mat2(c, s, -s, c) * p.yz; return p;
      }
      void main(){
        float m = clamp(uMix * 1.55 - aSeed.x * .55, 0., 1.); m = m * m * (3. - 2. * m);
        vec3 p = mix(turn(position * uScA, uRotA) + uOffA, turn(aTo * uScB, uRotB) + uOffB, m);
        float burst = sin(m * 3.14159);
        // Mid-change the cloud swirls outward and rushes the camera.
        p += burst * uRes.y * vec3(
          .17 * sin(p.y * .007 + aSeed.y * 6.28 + uTime * .4),
          .17 * cos(p.x * .006 + aSeed.x * 6.28),
          aSeed.z * .75 - .2);
        p += mix(uIdleA, uIdleB, m) * vec3(sin(uTime * (.5 + aSeed.x) + aSeed.y * 40.), cos(uTime * (.6 + aSeed.y) + aSeed.x * 40.), 0.);
        vCol = mix(aColA, aColB, m);
        vA = .82;

        // A few drift free as dust.
        if (aSeed.z > .965) {
          float t = uTime * (4. + aSeed.x * 10.);
          p = vec3((aSeed.x - .5) * 1.5, mod(aSeed.y + t / uRes.y, 1.) * 1.3 - .65, (fract(aSeed.z * 731.) - .55) * .9) * vec3(uRes, uRes.y);
          vA = .3 + .3 * sin(uTime + aSeed.y * 30.);
        }

        // Opening: gather from a wide spiral.
        float g = clamp(uIntro * 1.6 - aSeed.y * .6, 0., 1.); g = 1. - pow(1. - g, 4.);
        float a = aSeed.x * 6.283 + (1. - g) * 2.5, r = uRes.x * (.35 + aSeed.z * .6);
        p = mix(vec3(cos(a) * r, sin(a) * r * .6, aSeed.y * 500.), p, g);

        vec2 toMouse = p.xy - uMouse; float dm = length(toMouse);
        p.xy += toMouse / (dm + 1.) * exp(-dm * dm / 9000.) * 46.;
        if (uClick.z < 4.) {
          vec2 tc = p.xy - uClick.xy; float dc = length(tc), k = (dc - uClick.z * 850.) / 80.;
          float wave = exp(-k * k) * exp(-uClick.z * 1.7);
          p += vec3(tc / (dc + 1.) * 70., 160.) * wave; vCol += wave * .5;
        }

        float inside = 1. - smoothstep(-3., 3., length(p.xy - uDisc.xy) - uDisc.z);
        vA *= 1. - inside * uHide;
        // Keep the footer text clear in the contact section.
        vA *= mix(1., smoothstep(-uRes.y * .5 + 80., -uRes.y * .5 + 170., p.y * uCamZ / max(uCamZ - p.z, 1.)), uFill * (1. - uHide));
        float mine = 1. - step(.5, abs(aSeed.w - uFocus));
        vCol *= 1. + uFocusOn * (mine * 1.1 - (1. - mine) * .72);

        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uSize * (.65 + aSeed.y * .8) * (1. + burst * .5 + uFocusOn * mine * .5) * uDpr * uCamZ / max(-mv.z, 1.), 16. * uDpr);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        gl_FragColor = vec4(vCol, vA * smoothstep(.5, .15, d));
      }`,
  }));
  points.frustumCulled = false;
  scene.add(points);

  /* Light trail that follows the pointer */
  const TRAIL = 70, trailPos = new Float32Array(TRAIL * 3).fill(9999), trailAge = new Float32Array(TRAIL);
  for (let i = 0; i < TRAIL; i++) trailAge[i] = i / TRAIL;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('aAge', new THREE.BufferAttribute(trailAge, 1));
  const trail = new THREE.Points(trailGeo, new THREE.ShaderMaterial({
    uniforms: { uDpr: U.uDpr }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aAge; uniform float uDpr; varying float vA;
      void main(){ vA = pow(1. - aAge, 2.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (2. + vA * 9.) * uDpr; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., .62, .6, exp(-d * d * 4.) * vA * .32); }`,
  }));
  trail.frustumCulled = false;
  trail.visible = !still;
  scene.add(trail);

  /* Layout */
  let W = 0, H = 0, tops = [], shapes = [], pair = -1, dprCap = 1.75, small = false;
  // Which side of the screen each shape sits on (1 right, -1 left).
  const SIDE = { gamepad: -1, code: 1, orbits: -1, network: 1, loop: 1, candles: 1, galaxy: 0 };
  const attr = a => new THREE.BufferAttribute(a, 3);

  function setShape(i, data) {
    ['pos', 'col'].forEach(k => {
      if (shapes[i]) { shapes[i][k].array.set(data[k]); shapes[i][k].needsUpdate = true; }
    });
    if (!shapes[i]) shapes[i] = { pos: attr(data.pos), col: attr(data.col), type: stops[i].dataset.shape };
  }
  stops.forEach((s, i) => { if (i > 1) setShape(i, Shapes[s.dataset.shape](COUNT)); });

  function measure() {
    tops = stops.map(s => s.getBoundingClientRect().top + scrollY);
  }
  function resize() {
    const widthChanged = innerWidth !== W;
    W = innerWidth; H = canvas.clientHeight || innerHeight; small = W < 820;
    const dpr = Math.min(devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.position.z = H / 2 / Math.tan(Math.PI / 8); camera.updateProjectionMatrix();
    U.uRes.value.set(W, H); U.uDpr.value = dpr; U.uCamZ.value = camera.position.z; U.uSize.value = small ? 1.7 : 2.3;
    if (widthChanged || !shapes[0]) {
      h1.style.fontSize = '100px';
      h1.style.fontSize = Math.min((h1.parentElement.clientWidth) / h1.offsetWidth * 100, H * .5) + 'px';
      setShape(0, Shapes.name(COUNT, h1));
      setShape(1, Shapes.portrait(COUNT, portrait, photo.offsetWidth, photo.offsetHeight));
    }
    measure();
  }

  /* Pointer */
  const mouse = { x: 0, y: 0, on: false };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; } });
  document.documentElement.addEventListener('pointerleave', () => { mouse.on = false; });
  addEventListener('pointerdown', e => { if (!still) U.uClick.value.set(e.clientX - W / 2, H / 2 - e.clientY, 0); });

  function place(i, t, off, rot) {
    const type = shapes[i].type;
    rot.set(0, 0);
    if (i < 2) { // locked to the element on the page
      const r = (i ? photo : h1).getBoundingClientRect();
      off.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - r.height / 2, 0);
      return [1, i ? 1 : .9];
    }
    const s = SIDE[type], px = mouse.on ? (mouse.x / W - .5) : 0;
    const path = type === 'network' || type === 'loop' || type === 'candles';
    off.set(small ? 0 : s * W * (path ? .27 : .25), small ? H * (path ? .16 : .22) : 0, 0);
    rot.set(Math.sin(t * .45) * .42 + px * .7, .12);
    if (type === 'network') rot.set(t * .16 + px, .2);
    if (type === 'orbits') rot.set(t * .28 + px, .35);
    if (type === 'galaxy') { rot.set(-t * .1 + px * .4, .75); off.set(0, 0, 0); return [Math.max(W, H) * .36, 3]; }
    return [small ? Math.min(W * .36, H * .22) : Math.min(W * (path ? .165 : .21), H * .4), 2.2];
  }

  /* Frame */
  let P = null, split = null, pSplit = .45, slow = 0, reduced = false;
  const api = { onStep() {}, uniforms: U, resize, measure, focus: k => { if (k >= 0) U.uFocus.value = k; focusGoal = k >= 0 ? 1 : 0; } };
  let focusGoal = 0;

  api.frame = function (time, dt) {
    const t = still ? 0 : time, y = scrollY;
    let goal = 0;
    for (let k = 1; k <= LAST; k++) goal += clamp((y - tops[k] + H * .95) / (H * .8));
    if (P === null) P = goal;
    P = still ? goal : lerp(P, goal, 1 - Math.exp(-dt * 5));
    if (Math.abs(P - goal) < .0005) P = goal;

    const i = Math.min(Math.floor(P), LAST - 1);
    if (i !== pair) {
      pair = i;
      geo.setAttribute('position', shapes[i].pos); geo.setAttribute('aColA', shapes[i].col);
      geo.setAttribute('aTo', shapes[i + 1].pos); geo.setAttribute('aColB', shapes[i + 1].col);
    }
    U.uMix.value = P - i; U.uTime.value = t;
    [U.uScA.value, U.uIdleA.value] = place(i, t, U.uOffA.value, U.uRotA.value);
    [U.uScB.value, U.uIdleB.value] = place(i + 1, t, U.uOffB.value, U.uRotB.value);
    if (still) U.uIdleA.value = U.uIdleB.value = 0;
    U.uClick.value.z += dt;
    U.uFocusOn.value = lerp(U.uFocusOn.value, focusGoal * (shapes[Math.round(P)].type === 'orbits' ? 1 : 0), .12);

    const m = U.uMouse.value;
    if (mouse.on && !still) {
      const tx = mouse.x - W / 2, ty = H / 2 - mouse.y;
      if (m.x > 9000) m.set(tx, ty);
      m.x = lerp(m.x, tx, .16); m.y = lerp(m.y, ty, .16);
    } else m.set(9999, 9999);
    trailPos.copyWithin(3, 0, (TRAIL - 1) * 3);
    trailPos[0] = m.x; trailPos[1] = m.y; trailPos[2] = 0;
    trailGeo.attributes.position.needsUpdate = true;

    const g = U.uGlow.value;
    g.set(lerp(U.uOffA.value.x, U.uOffB.value.x, ease(P - i)), lerp(U.uOffA.value.y, U.uOffB.value.y, ease(P - i)), .8);

    /* The lens. Hero: follows the cursor. Photo: reveals the real picture. Contact: floods the screen. */
    const D = U.uDisc.value;
    const want = mouse.on ? clamp(mouse.x, W * .06, W * .94) : W * (.47 + .07 * Math.sin(t * .6));
    split = split === null ? want : lerp(split, want, 1 - Math.exp(-dt * 4));
    const r = photo.getBoundingClientRect();
    const over = mouse.on && mouse.x > r.left && mouse.x < r.right && mouse.y > r.top && mouse.y < r.bottom;
    pSplit = lerp(pSplit, over ? (mouse.x - r.left) / r.width : still ? .3 : .34 + .2 * Math.sin(t * .5), 1 - Math.exp(-dt * 4));

    U.uFill.value = 0; U.uRing.value = 0; U.uHide.value = 0;
    const seen = clamp((P - .72) / .28) * clamp((1.35 - P) / .3);
    if (P < .5) {
      const R = Math.max(W, H) * .95, push = clamp(y / (H * .7)) + (1 - U.uIntro.value);
      D.set(split + push * W * 1.15 + R - W / 2, H * .04, R);
      U.uFill.value = 1; U.uRing.value = 1; U.uHide.value = 1;
      const b = h1.getBoundingClientRect();
      h1.style.clipPath = `circle(${R}px at ${D.x + W / 2 - b.left}px ${H / 2 - D.y - b.top}px)`;
    } else if (P < 2) {
      const R = r.height * .82, cx = r.left + pSplit * r.width + R;
      D.set(cx - W / 2, H / 2 - r.top - r.height / 2, R);
      U.uRing.value = seen * .35;
      img.style.clipPath = `circle(${R}px at ${cx - r.left}px 50%)`;
    } else if (P > LAST - 1) {
      const k = clamp((P - LAST + 1 - .25) / .75);
      D.set(0, -H * .55, k * k * Math.hypot(W, H) * 1.2);
      U.uFill.value = k > 0 ? 1 : 0; U.uRing.value = k > 0 ? 1 : 0;
    }
    img.style.opacity = seen;
    h1.style.visibility = P < .5 ? '' : 'hidden';

    api.onStep(P);
    renderer.render(scene, camera);

    // Protect the frame rate: drop resolution first, then particle count.
    if (dt > .024 && dt < .2) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 50) {
      slow = 0;
      if (dprCap > 1) { dprCap = 1; resize(); }
      else if (!reduced) { reduced = true; geo.setDrawRange(0, Math.floor(COUNT * .55)); }
    }
  };

  resize();
  return api;
};
