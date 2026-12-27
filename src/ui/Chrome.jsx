// Fixed interface: opening curtain, header, chapter scrubber and cursor.
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CHAPTER_TIME, END, SCENES, chapterAt, film, still, touch } from '../film';
import { set, useStore } from '../store';
import { ME } from '../content';

export function Curtain({ open }) {
  return (
    <AnimatePresence>
      {!open && (
        <motion.div role="status" className="fixed inset-0 z-50 grid place-items-center bg-[#04090d]"
          exit={{ clipPath: 'inset(50% 0% 50% 0%)', transition: { duration: still ? 0 : 1.1, ease: [.76, 0, .24, 1] } }} initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}>
          <span className="sr-only">Loading</span>
          <svg viewBox="0 0 120 44" className="w-40" fill="none" stroke="#eaf6f4" strokeWidth="2" aria-hidden="true">
            <path className="draw" pathLength="1" d="M60 15 Q56 11 52 15 Q52 6 40 6 H20 Q6 6 7 20 Q8 38 24 38 H36 Q52 38 52 15 M60 15 Q64 11 68 15 Q68 6 80 6 H100 Q114 6 113 20 Q112 38 96 38 H84 Q68 38 68 15" />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Header({ go }) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-[max(5vw,20px)] py-5">
      <button type="button" onClick={() => go(0)} className="wide pointer-events-auto cursor-pointer py-2 text-lg font-extrabold tracking-tight">Hassaan</button>
      <a href={ME.github} target="_blank" rel="noopener noreferrer" className="pointer-events-auto py-2 text-[15px] underline-offset-4 hover:underline">GitHub</a>
    </header>
  );
}

// The film's own timeline doubles as navigation.
export function Scrubber({ go }) {
  const chapter = useStore('chapter'), head = useRef(null), list = useRef(null);
  useEffect(() => { // On phones the list is wider than the screen: keep the current chapter in view.
    const ul = list.current, li = ul?.querySelector('[aria-current]')?.parentElement;
    if (li) ul.scrollTo({ left: li.offsetLeft - (ul.clientWidth - li.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
  }, [chapter]);
  useEffect(() => {
    let id;
    const tick = () => {
      set({ chapter: chapterAt(film.t), skill: film.morph < 2.5 ? 0 : film.morph < 3.5 ? 1 : 2, goal: film.morph < 11.5 ? 0 : film.morph < 12.5 ? 1 : 2 });
      if (head.current) head.current.style.transform = `scaleX(${film.t / END})`;
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <nav aria-label="Chapters" className="fixed inset-x-0 bottom-0 z-30 bg-linear-to-t from-black/55 to-transparent px-[max(5vw,20px)] pt-8 pb-3">
      <div className="relative h-px bg-white/20"><i ref={head} className="absolute inset-0 origin-left bg-white" /></div>
      <ul ref={list} className="relative flex justify-between gap-5 overflow-x-auto [scrollbar-width:none]">
        {SCENES.map(s => (
          <li key={s.id}>
            <button type="button" onClick={() => go(CHAPTER_TIME[s.id])} aria-current={chapter === s.id ? 'true' : undefined}
              className={`cursor-pointer py-3 text-[13px] transition-opacity duration-500 hover:opacity-100 md:text-[15px] ${chapter === s.id ? 'font-semibold' : 'opacity-60'}`}>{s.label}</button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Cursor() {
  const ref = useRef(null);
  useEffect(() => {
    if (touch || still) return;
    let x = -99, y = -99, tx = -99, ty = -99, s = 1, id, control = false;
    const move = e => { control = !!e.target.closest?.('a, button'); tx = e.clientX; ty = e.clientY; if (x < 0) { x = tx; y = ty; } };
    const tick = () => {
      const hot = control || document.body.classList.contains('grab');
      x += (tx - x) * .18; y += (ty - y) * .18; s += ((hot ? 1.9 : 1) - s) * .15;
      if (ref.current) ref.current.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      id = requestAnimationFrame(tick);
    };
    addEventListener('pointermove', move); tick();
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(id); };
  }, []);
  if (touch || still) return null;
  return <i ref={ref} aria-hidden="true" className="pointer-events-none fixed -left-4 -top-4 z-40 size-8 rounded-full border border-white/80 shadow-[0_0_0_1px_rgb(0_0_0/.25)] will-change-transform" />;
}
