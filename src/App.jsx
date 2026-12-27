import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ABOUT, CHESS, DESCENT, DYNAMICS, FLAPPY, GOALS, HOCKEY, LUDO, ME, SKILLS, TOOLS } from './content';
import { GOAL_TIME, SKILL_TIME, buildTimeline, film, scrollToTime, still } from './film';
import { actions, set, useStore } from './store';
import { Button, Rise, Stage, Title } from './ui/Stage';
import { Cursor, Curtain, Header, Scrubber } from './ui/Chrome';

const World = lazy(() => import('./world/World'));
const hasWebGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

if (!hasWebGL) set({ world: false });

// If the 3D world cannot run, the page still reads as a normal site.
class Safe extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.error(e); set({ ready: true, world: false }); }
  render() { return this.state.failed ? <div className="fallback" /> : this.props.children; }
}

function LudoControls() {
  const die = useStore('die'), rolling = useStore('rolling'), world = useStore('world');
  return (
    <>
      <div className="mt-7 flex flex-wrap gap-3">
        {world && <Button strong onClick={() => actions.roll()} disabled={rolling}>Roll the die</Button>}
        <Button strong={!world} href={LUDO.live}>Play Ludo Deluxe</Button>
        <Button href={LUDO.code}>View code</Button>
      </div>
      <p role="status" className="mt-4 min-h-7 text-[15px]">{rolling ? 'Rolling' : die ? `You rolled ${die}. Red moves ${die} ${die === 1 ? 'square' : 'squares'}.` : ''}</p>
    </>
  );
}

// Text and buttons for a game: one button plays with the scene, the others leave the page.
function Game({ id, side, title, text, act, onAct, visit, links, children }) {
  const world = useStore('world');
  return (
    <Stage id={id} side={side}>
      <Title className="text-[clamp(38px,5.4vw,84px)]">{title}</Title>
      <Rise><p className="lead mt-6">{text}</p></Rise>
      <Rise delay={.35}>
        <div className="mt-7 flex flex-wrap gap-3">
          {world && <Button strong onClick={onAct}>{act}</Button>}
          <Button strong={!world} href={links.live}>{visit}</Button>
          {links.code && <Button href={links.code}>View code</Button>}
        </div>
        {children}
      </Rise>
    </Stage>
  );
}

function ChessNote() {
  return <p role="status" className="mt-4 min-h-7 text-[15px]">{useStore('chess')}</p>;
}

// A list that opens one item at a time as the film plays. Clicking an item flies to its moment.
function Steps({ name, items, times, go }) {
  const goal = useStore(name);
  return (
    <ol className="mt-6">
      {items.map((g, i) => (
        <li key={g.title} className={`goal ${goal === i ? 'on' : ''}`}>
          <button type="button" onClick={() => go(times[i])} className="wide" aria-current={goal === i ? 'step' : undefined}>{g.title}</button>
          <div><p>{g.text}</p></div>
        </li>
      ))}
    </ol>
  );
}

function CopyEmail() {
  const [note, setNote] = useState('Copy email');
  const copy = async () => {
    try { await navigator.clipboard.writeText(ME.email); setNote('Copied'); } catch { setNote(ME.email); }
  };
  return <Button onClick={copy} aria-live="polite">{note}</Button>;
}

export default function App() {
  const ready = useStore('ready') || !hasWebGL, world = useStore('world'), lenis = useRef(null);
  const go = t => scrollToTime(t, lenis.current);

  useEffect(() => {
    const tl = buildTimeline();
    let tick;
    if (!still) {
      const l = lenis.current = new Lenis({ lerp: .085 });
      l.on('scroll', ScrollTrigger.update);
      tick = time => l.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }
    return () => { tl.scrollTrigger?.kill(); tl.kill(); if (tick) gsap.ticker.remove(tick); lenis.current?.destroy(); lenis.current = null; };
  }, []);
  useEffect(() => { // Never leave a visitor stuck behind the curtain.
    const id = setTimeout(() => set({ ready: true }), 15000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!ready || still) return;
    const t = gsap.to(film, { intro: 1, duration: 3.4, delay: .3, ease: 'power3.out' });
    return () => t.kill();
  }, [ready]);

  return (
    <>
      {hasWebGL ? <Safe><Suspense fallback={null}><World /></Suspense></Safe> : <div className="fallback" />}
      <Curtain open={ready} />
      <Header go={go} />
      <main id="film" className="relative z-10 overflow-x-clip">
        <Stage id="opening">
          <Title as="h1" show={ready} className="text-[clamp(46px,8.2vw,136px)]">Hassaan Zafar</Title>
          <Rise delay={1.4}><p className="lead mt-6">Developer and Computer Science student. Scroll to see things through my glasses.</p></Rise>
        </Stage>

        <Stage id="lens">
          <Title className="text-[clamp(38px,5.4vw,84px)]">About me</Title>
          <Rise><p className="lead mt-6">{ABOUT}</p></Rise>
          <Rise delay={.35}><ul className="mt-7 flex flex-wrap gap-2" aria-label="Tools I use">{TOOLS.map(t => <li key={t} className="chip">{t}</li>)}</ul></Rise>
        </Stage>

        <Stage id="skills" side="right">
          <h2 className="wide text-2xl font-bold tracking-tight md:text-3xl">What I bring to a team</h2>
          <Steps name="skill" items={SKILLS} times={SKILL_TIME} go={go} />
        </Stage>

        <Stage id="ludo">
          <Title className="text-[clamp(38px,5.4vw,84px)]">Ludo Deluxe</Title>
          <Rise><p className="lead mt-6">My browser version of the classic. Play the computer at three skill levels, pass and play, or invite friends with a room code.</p></Rise>
          <Rise delay={.35}><LudoControls /></Rise>
        </Stage>

        <Stage id="descent" side="right">
          <Title className="text-[clamp(38px,5.4vw,84px)]">Descent</Title>
          <Rise><p className="lead mt-6">My interactive site about how machines learn. Models improve by rolling downhill towards fewer mistakes{world && ', just like these balls'}.</p></Rise>
          <Rise delay={.35}>
            <div className="mt-7 flex flex-wrap gap-3">
              {world && <Button strong onClick={() => actions.drop()}>Drop a ball</Button>}
              <Button strong={!world} href={DESCENT.live}>Visit Descent</Button>
              <Button href={DESCENT.code}>View code</Button>
            </div>
          </Rise>
        </Stage>

        <Game id="chess" title="Chess Deluxe" links={CHESS} act="Play the next move" onAct={() => actions.move()} visit="Play Chess Deluxe"
          text="Face a computer at four strengths, pass and play, or send a friend a private link and talk while you play.">
          <ChessNote />
        </Game>

        <Game id="flappy" side="right" title="Flappy Bird" links={FLAPPY} act="Flap" onAct={() => actions.flap()} visit="Play Flappy Bird"
          text="My take on the one-button classic. Pick a difficulty; from medium up, the pipes start moving too." />

        <Game id="hockey" title="Neon Hockey" links={HOCKEY} act="Hit the puck" onAct={() => actions.hit()} visit="Play Neon Hockey"
          text="Arcade air hockey under neon lights. Take on the computer or share the screen with a friend." />

        <Game id="heart" side="right" title="3D Dynamics" links={DYNAMICS} act="Scatter it" onAct={() => actions.scatter()} visit="Visit 3D Dynamics"
          text="A Three.js experiment: 30,000 particles swirl in from a spiral and settle into a glowing heart." />

        <Stage id="mind">
          <h2 className="wide text-2xl font-bold tracking-tight md:text-3xl">Where I'm heading</h2>
          <Steps name="goal" items={GOALS} times={GOAL_TIME} go={go} />
        </Stage>

        <Stage id="finale" side="right">
          <Title className="text-[clamp(38px,5.6vw,88px)]">Let's build something.</Title>
          <Rise><p className="lead mt-6">Have a game, a website or an AI idea in mind? Send me a message.</p></Rise>
          <Rise delay={.35}>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button strong href={`mailto:${ME.email}`}>Email me</Button>
              <CopyEmail />
              <Button href={ME.github}>GitHub</Button>
            </div>
          </Rise>
        </Stage>
      </main>
      <Scrubber go={go} />
      <Cursor />
    </>
  );
}
