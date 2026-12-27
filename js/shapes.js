// Every form the particles can take. Each builder returns { pos, col }: N points, xyz and rgb.
// "name" and "portrait" are in screen pixels so they line up with the page; the rest fit in a -1..1 box.
window.Shapes = (() => {
  const { random, sin, cos, PI, sqrt, floor } = Math;
  const TAU = PI * 2;
  const CREAM = [1, .91, .82], ROSE = [1, .38, .47], CRIMSON = [.82, .16, .27], VIOLET = [.46, .47, 1], SKY = [.62, .74, 1];
  const rnd = (a, b) => a + random() * (b - a);
  const pick = list => list[floor(random() * list.length)];

  function build(n, fn) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [p, c] = fn(i), g = rnd(.7, 1.1);
      pos.set(p, i * 3);
      col.set([c[0] * g, c[1] * g, c[2] * g], i * 3);
    }
    return { pos, col };
  }

  // Draw on a hidden canvas and return the coordinates of every painted pixel.
  function pixels(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = x.strokeStyle = '#fff';
    draw(x);
    const d = x.getImageData(0, 0, w, h).data, out = [];
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 128) out.push([i % w, floor(i / w)]);
    return out;
  }

  // Hollow sphere point
  function ball(cx, cy, cz, r) {
    const u = rnd(-1, 1), a = rnd(0, TAU), s = sqrt(1 - u * u);
    return [cx + r * s * cos(a), cy + r * u, cz + r * s * sin(a)];
  }

  function name(n, el) {
    const w = Math.ceil(el.offsetWidth), h = Math.ceil(el.offsetHeight);
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
    const pts = pixels(w, Math.ceil(h * 1.1), x => {
      x.font = `900 ${fs}px ${cs.fontFamily}`;
      const m = x.measureText(el.textContent);
      const a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
      x.fillText(el.textContent, 0, (h - a - d) / 2 + a);
    });
    return build(n, () => {
      const p = pick(pts);
      return [[p[0] + random() - w / 2, h / 2 - p[1] - random(), rnd(-14, 14)],
        random() < .14 ? ROSE : random() < .1 ? SKY : CREAM];
    });
  }

  // Rough outline of Hassaan, traced in pixels on the original 863 x 1152 photo, so the backdrop is left out.
  const OUTLINE = [[470,165],[520,205],[558,250],[560,350],[568,375],[562,430],[545,440],[525,490],[530,525],[590,570],
    [720,615],[745,660],[775,800],[793,940],[790,1040],[770,1090],[700,1110],[715,1152],[155,1152],[165,1080],[140,1060],
    [107,900],[115,760],[150,620],[290,570],[362,520],[365,485],[345,445],[325,440],[314,385],[335,365],[317,290],
    [335,225],[390,185],[430,175]].map(([x, y]) => [(x - 34) / 829, (y - 120) / 1032]);

  function portrait(n, img, w, h) {
    const W = img.width, H = img.height, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.beginPath();
    OUTLINE.forEach(([a, b]) => x.lineTo(a * W, b * H));
    x.clip();
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;
    return build(n, () => {
      // Brighter pixels are more likely to receive a particle, which is what draws the face.
      let px = 0, py = 0, i = 0, l = 0;
      for (let t = 0; t < 60; t++) {
        px = floor(random() * W); py = floor(random() * H); i = (py * W + px) * 4;
        l = (d[i] * .4 + d[i + 1] * .45 + d[i + 2] * .15) / 255;
        if (d[i + 3] > 128 && random() < .1 + l * 1.2) break;
      }
      const lift = v => Math.pow(v / 255, .62) * 1.15; // keeps the dark suit visible on the dark page
      return [[((px + random()) / W - .5) * w, (.5 - (py + random()) / H) * h, l * 40 - 20],
        [lift(d[i]), lift(d[i + 1]), lift(d[i + 2])]];
    });
  }

  function gamepad(n) {
    const body = pixels(400, 280, x => {
      x.beginPath();
      x.moveTo(110, 40);
      x.bezierCurveTo(150, 30, 160, 55, 200, 55);
      x.bezierCurveTo(240, 55, 250, 30, 290, 40);
      x.bezierCurveTo(360, 55, 385, 160, 380, 225);
      x.bezierCurveTo(375, 275, 325, 270, 300, 225);
      x.bezierCurveTo(280, 190, 260, 180, 200, 180);
      x.bezierCurveTo(140, 180, 120, 190, 100, 225);
      x.bezierCurveTo(75, 270, 25, 275, 20, 225);
      x.bezierCurveTo(15, 160, 40, 55, 110, 40);
      x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.fillRect(98, 72, 20, 60); x.fillRect(78, 92, 60, 20);
      [[292, 72], [292, 124], [266, 98], [318, 98]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 13, 0, TAU); x.fill(); });
      [[155, 145], [245, 145]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 24, 0, TAU); x.fill(); });
    });
    const at = (x, y, z) => [(x - 200) / 185, (140 - y) / 185, z];
    const keys = [[292, 72, ROSE], [292, 124, SKY], [266, 98, VIOLET], [318, 98, CREAM]];
    return build(n, () => {
      const r = random();
      if (r < .16) { // four face buttons
        const [x, y, c] = pick(keys), a = rnd(0, TAU), q = sqrt(random()) * 11;
        return [at(x + cos(a) * q, y + sin(a) * q, .2), c];
      }
      if (r < .27) { // thumbsticks
        const x = pick([155, 245]), a = rnd(0, TAU), q = random() < .5 ? 19 : sqrt(random()) * 19;
        return [at(x + cos(a) * q, 145 + sin(a) * q, .27), CREAM];
      }
      if (r < .34) { // d-pad
        const long = rnd(-27, 27), short = rnd(-8, 8), v = random() < .5;
        return [at(108 + (v ? short : long), 102 + (v ? long : short), .2), CREAM];
      }
      const p = pick(body);
      return [at(p[0], p[1], pick([-1, 1]) * rnd(.09, .14)), random() < .72 ? VIOLET : ROSE];
    });
  }

  function code(n) {
    const pts = pixels(520, 300, x => {
      x.lineWidth = 34; x.lineCap = x.lineJoin = 'round';
      [[[140, 60], [45, 150], [140, 240]], [[380, 60], [475, 150], [380, 240]], [[300, 35], [220, 265]]].forEach(l => {
        x.beginPath(); l.forEach(p => x.lineTo(...p)); x.stroke();
      });
    });
    return build(n, () => {
      const p = pick(pts), x = p[0], mid = x > 200 && x < 320;
      return [[(x + random() - 260) / 230, (150 - p[1] - random()) / 230, (random() < .7 ? pick([-1, 1]) : rnd(-1, 1)) * .13],
        mid ? CREAM : x < 200 ? ROSE : VIOLET];
    });
  }

  // Four orbits around a core. Orbit = index % 4, which the shader uses to light up one tool.
  function orbits(n) {
    const cols = [ROSE, SKY, CREAM, VIOLET];
    return build(n, i => {
      const k = i % 4, c = cols[k];
      if (random() < .2) return [ball(0, 0, 0, .24), c];
      const R = .48 + k * .18, tilt = -.5 + k * .42, moon = k * 1.9;
      if (random() < .28) {
        const p = ball(cos(moon) * R, 0, sin(moon) * R, .075);
        return [[p[0], p[1] * cos(tilt) - p[2] * sin(tilt), p[1] * sin(tilt) + p[2] * cos(tilt)], c];
      }
      const a = rnd(0, TAU), r = R + rnd(-.012, .012), z = sin(a) * r;
      return [[cos(a) * r, -z * sin(tilt), z * cos(tilt)], c];
    });
  }

  function network(n) {
    const layers = [4, 6, 6, 3].map((m, l) => Array.from({ length: m }, (_, i) => {
      const a = i / m * TAU + l * .5, r = m === 6 ? .72 : .5;
      return [(l - 1.5) * .62, cos(a) * r, sin(a) * r];
    }));
    return build(n, () => {
      if (random() < .42) {
        const l = floor(random() * 4);
        return [ball(...pick(layers[l]), .085), [ROSE, VIOLET, SKY, CREAM][l]];
      }
      const l = floor(random() * 3), a = pick(layers[l]), b = pick(layers[l + 1]), t = random();
      return [a.map((v, i) => v + (b[i] - v) * t), t < .5 ? VIOLET : CRIMSON];
    });
  }

  function loop(n) {
    return build(n, () => {
      const t = rnd(0, TAU), a = rnd(0, TAU), r = .13 * (random() < .8 ? 1 : random());
      const nx = cos(t), ny = 1.1 * cos(2 * t), l = Math.hypot(nx, ny);
      return [[sin(t) - ny / l * cos(a) * r, sin(2 * t) * .55 + nx / l * cos(a) * r, cos(t) * .22 + sin(a) * r],
        cos(t) > 0 ? ROSE : VIOLET];
    });
  }

  function candles(n) {
    const move = [.16, .2, -.12, .22, -.16, -.08, .26, .2, -.14, .3, .22];
    let y = -.62;
    const bars = move.map((m, i) => { const o = y; y += m; return [(i - 5) * .19, Math.min(o, y), Math.max(o, y), m > 0]; });
    return build(n, () => {
      const [x, lo, hi, up] = pick(bars), c = up ? CREAM : CRIMSON;
      if (random() < .16) return [[x + rnd(-.006, .006), rnd(lo - .12, hi + .12), rnd(-.006, .006)], c];
      const f = floor(random() * 3), s = pick([-1, 1]) * .062, u = rnd(-.062, .062);
      return [f === 0 ? [x + s, rnd(lo, hi), u] : f === 1 ? [x + u, rnd(lo, hi), s] : [x + u, pick([lo, hi]), rnd(-.062, .062)], c];
    });
  }

  function galaxy(n) {
    return build(n, i => {
      const r = .5 + .55 * random(), a = r * 5.2 + (i % 3) * TAU / 3 + rnd(-.32, .32);
      return [[cos(a) * r * 1.9, rnd(-.06, .06) * (1.3 - r), sin(a) * r * 1.9], CREAM];
    });
  }

  return { name, portrait, gamepad, code, orbits, network, loop, candles, galaxy };
})();
