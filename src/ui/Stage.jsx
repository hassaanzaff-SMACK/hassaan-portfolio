// A stretch of the film with text pinned over it.
import { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { SCENES, still } from '../film';

const EASE = [.16, 1, .3, 1];

export function Stage({ id, side = 'left', children }) {
  const ref = useRef(null), { length } = SCENES.find(s => s.id === id), last = id === 'finale', first = id === 'opening';
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  // Progress runs over the scene plus one screen: in while arriving, out while leaving.
  const at = v => (v + 100) / (length + 100);
  const fade = useTransform(scrollYProgress, [at(-45), at(-5), at(length - 110), at(length - 80)], [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  const drift = useSpring(useTransform(scrollYProgress, [at(length - 115), at(length - 70)], [0, last ? 0 : -90]), { stiffness: 120, damping: 24 });
  return (
    <section ref={ref} id={id} style={{ height: `${length}vh` }} className="relative">
      <motion.div style={{ opacity: fade, y: still ? 0 : drift }}
        className={`sticky top-0 flex h-svh flex-col justify-end px-[max(5vw,20px)] pb-24 land:justify-center land:pb-0 ${side === 'right' ? 'land:items-end' : 'land:items-start'}`}>
        <div className="scrim relative w-full land:w-[42vw] land:max-w-[620px]">{children}</div>
      </motion.div>
    </section>
  );
}

// Headline whose words turn up from below, one after another.
export function Title({ as: Tag = 'h2', className = '', children, show = true }) {
  const words = children.split(' '), first = Tag === 'h1', M = motion[Tag];
  // The heading itself is watched: a word waiting below its mask counts as off screen.
  const play = still ? {} : { initial: 'down', ...(first ? { animate: show ? 'up' : 'down' } : { whileInView: 'up', viewport: { amount: .1 } }) };
  return (
    <M className={`title ${className}`} {...play}>
      {words.map((w, i) => (
        <span key={i}>
          <span className="inline-block overflow-clip pb-[.14em] -mb-[.14em] align-top">
            {still ? w : (
              <motion.span className="inline-block origin-bottom-left" variants={{ down: { y: '115%', rotate: 7 }, up: { y: 0, rotate: 0 } }}
                transition={{ duration: 1.3, delay: i * .09 + (first ? .9 : .05), ease: EASE }}>{w}</motion.span>
            )}
          </span>{i < words.length - 1 && ' '}
        </span>
      ))}
    </M>
  );
}

export function Rise({ children, delay = .2, className = '' }) {
  if (still) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 34, filter: 'blur(8px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ amount: .1 }} transition={{ duration: 1, delay, ease: EASE }}>{children}</motion.div>
  );
}

export function Button({ href, onClick, strong, children, ...rest }) {
  const cls = `btn ${strong ? 'btn-strong' : ''}`, tap = still ? {} : { whileHover: { y: -3 }, whileTap: { scale: .95 } };
  const web = href?.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return href
    ? <motion.a className={cls} href={href} {...web} {...tap} {...rest}>{children}</motion.a>
    : <motion.button type="button" className={cls} onClick={onClick} {...tap} {...rest}>{children}</motion.button>;
}
