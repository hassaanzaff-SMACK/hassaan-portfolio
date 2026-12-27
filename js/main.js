// Page behaviour: content from config, navigation, scroll animation and hover effects.
(async () => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  gsap.registerPlugin(ScrollTrigger);

  /* Content from js/config.js */
  $$('[data-email]').forEach(a => { a.href = 'mailto:' + SITE.email; });
  if (/^https:\/\//.test(SITE.github)) $$('[data-github]').forEach(a => { a.href = SITE.github; a.hidden = false; });
  SITE.projects.forEach(p => {
    const box = $(`.projects[data-kind="${p.kind}"]`);
    if (!box) return;
    const el = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'), links = document.createElement('div');
    el.className = 'project';
    links.className = 'project-links';
    b.textContent = p.name; s.textContent = p.about;
    [[p.link, p.kind === 'game' ? 'Play it' : 'Visit site'], [p.code, 'View code']].forEach(([url, label]) => {
      if (!/^https?:\/\//.test(url || '')) return;
      const a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn'; a.textContent = label;
      a.setAttribute('aria-label', `${label}: ${p.name}`);
      links.append(a);
    });
    el.append(b, s, links); box.append(el);
  });
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(SITE.email); $('#copied').textContent = 'Copied ' + SITE.email; }
    catch { $('#copied').textContent = SITE.email; }
  });

  /* Smooth scrolling and navigation */
  const lenis = still ? null : new Lenis({ lerp: .09 });
  if (lenis) lenis.on('scroll', ScrollTrigger.update);
  const go = target => lenis ? lenis.scrollTo(target, { duration: 1.8 }) : (typeof target === 'number' ? scrollTo(0, target) : target.scrollIntoView());
  const header = $('.nav'), menu = $('#menu');
  const setMenu = open => {
    header.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); setMenu(false);
    const t = $(a.getAttribute('href'));
    history.replaceState(null, '', a.getAttribute('href'));
    go(t);
    t.tabIndex = -1; t.focus({ preventScroll: true });
  }));
  $$('main section[id]').forEach(s => ScrollTrigger.create({
    trigger: s, start: 'top 50%', end: 'bottom 50%',
    onToggle: ({ isActive }) => {
      const id = s.id === 'websites' ? 'work' : s.id, link = $(`nav a[href="#${id}"]`);
      if (link) link.classList.toggle('on', isActive);
    },
  }));
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });

  /* Particles need the fonts and the portrait before they can be shaped */
  const portrait = new Image();
  portrait.src = PORTRAIT;
  await Promise.all([portrait.decode(), document.fonts.load('900 100px "Red Hat Display"')]).catch(() => {});
  let world = null;
  try { world = createScene({ still, portrait }); }
  catch (err) { console.warn('WebGL is not available, showing the page without particles.', err); }

  const steps = $$('.steps li'), marks = $$('.mark');
  steps.forEach((li, i) => li.firstElementChild.addEventListener('click', () => go(marks[i].getBoundingClientRect().top + scrollY + 2)));
  const setStep = n => steps.forEach((li, i) => li.classList.toggle('on', i === n));

  if (world) {
    let step = 0;
    world.onStep = P => {
      const n = Math.min(2, Math.max(0, Math.round(P) - 5));
      if (n !== step) setStep(step = n);
    };
    gsap.ticker.add((time, ms) => { if (lenis) lenis.raf(time * 1000); world.frame(time, Math.min(ms / 1000, .1)); });
    gsap.ticker.lagSmoothing(0);
    addEventListener('resize', () => world.resize());
    ScrollTrigger.addEventListener('refresh', () => world.measure());
  } else {
    if (lenis) gsap.ticker.add(time => lenis.raf(time * 1000));
    marks.forEach((m, i) => ScrollTrigger.create({ trigger: m, start: 'top 40%', onEnter: () => setStep(i), onLeaveBack: () => setStep(Math.max(0, i - 1)) }));
  }

  /* Tool tiles light up their own orbit */
  $$('.tile').forEach(t => {
    const on = () => world && world.focus(+t.dataset.focus), off = () => world && world.focus(-1);
    t.addEventListener('pointerenter', on); t.addEventListener('focus', on); t.addEventListener('click', on);
    t.addEventListener('pointerleave', off); t.addEventListener('blur', off);
  });

  if (still) return;

  /* Opening */
  if (world) gsap.to(world.uniforms.uIntro, { value: 1, duration: 3, ease: 'power2.inOut' });
  gsap.from('.nav > a, .menu, nav', { y: -40, autoAlpha: 0, duration: 1.2, delay: .8, stagger: .1, ease: 'power3.out', clearProps: 'all' });
  gsap.from('.hero-foot > *', { y: 50, autoAlpha: 0, duration: 1.3, delay: 1.9, stagger: .15, ease: 'power3.out' });
  gsap.to('.hero-foot', { y: -70, autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '25% top', scrub: true } });

  /* Headlines rise word by word */
  $$('.reveal').forEach(h => {
    const words = h.textContent.split(' ');
    h.textContent = '';
    words.forEach((w, i) => {
      const o = document.createElement('span'), s = document.createElement('span');
      o.className = 'w'; s.textContent = w; o.append(s);
      h.append(o, i < words.length - 1 ? ' ' : '');
    });
    gsap.from(h.querySelectorAll('.w > span'), {
      yPercent: 115, rotate: 5, duration: 1.3, stagger: .09, ease: 'power4.out',
      scrollTrigger: { trigger: h, start: 'top 82%', toggleActions: 'play none none reverse' },
    });
  });
  $$('.about-text > p, .traits li, .panel .inner > p, .contact .stage > p, .actions').forEach(el => gsap.from(el, {
    y: 44, autoAlpha: 0, duration: 1.1, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' },
  }));
  gsap.from('.tile', {
    z: -500, rotateX: 45, autoAlpha: 0, duration: 1.4, stagger: .1, ease: 'power3.out', clearProps: 'transform',
    scrollTrigger: { trigger: '.tiles', start: 'top 85%', toggleActions: 'play none none reverse' },
  });

  /* Each section leaves in its own way */
  const exits = { slide: { xPercent: 45, autoAlpha: 0 }, zoom: { scale: 1.7, autoAlpha: 0 }, tilt: { rotateX: -50, yPercent: -30, autoAlpha: 0 } };
  $$('[data-exit]').forEach(s => gsap.to(s.querySelector('.inner'), {
    ...exits[s.dataset.exit], ease: 'power1.in',
    scrollTrigger: { trigger: s, start: 'bottom 98%', end: 'bottom 45%', scrub: true },
  }));
  gsap.from('.path .stage > *', { y: 120, autoAlpha: 0, stagger: .1, ease: 'none', scrollTrigger: { trigger: '.path', start: 'top 60%', end: 'top 5%', scrub: true } });

  /* Hover: magnetic buttons, tilting glass */
  if (fine) {
    $$('.btn').forEach(b => {
      const x = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .25); y((e.clientY - r.top - r.height / 2) * .35); });
      b.addEventListener('pointerleave', () => { x(0); y(0); });
    });
    $$('.tile').forEach(t => {
      t.addEventListener('pointermove', e => {
        const r = t.getBoundingClientRect(), a = (e.clientX - r.left) / r.width, b = (e.clientY - r.top) / r.height;
        t.style.setProperty('--mx', a * 100 + '%'); t.style.setProperty('--my', b * 100 + '%');
        gsap.to(t, { rotateY: (a - .5) * 16, rotateX: (.5 - b) * 16, transformPerspective: 700, duration: .5, overwrite: 'auto' });
      });
      t.addEventListener('pointerleave', () => gsap.to(t, { rotateX: 0, rotateY: 0, duration: .9, ease: 'power3.out', overwrite: 'auto' }));
    });
  }

  ScrollTrigger.refresh();
  if (location.hash && $(location.hash)) (lenis ? lenis.scrollTo($(location.hash), { immediate: true, force: true }) : go($(location.hash)));
})();
