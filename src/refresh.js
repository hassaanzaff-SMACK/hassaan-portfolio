// How many times a second this screen can draw. Timed before the 3D world starts, while frames are cheap.
export const screenRate = { hz: 60 };

const gaps = [];
let last = 0;
const probe = now => {
  if (last) gaps.push(now - last);
  last = now;
  if (gaps.length < 24) return requestAnimationFrame(probe);
  gaps.sort((a, b) => a - b);
  screenRate.hz = Math.min(240, Math.max(30, Math.round(1000 / gaps[7])));
};
requestAnimationFrame(probe);

// Fast screens must stay above 90 frames a second. Others should keep up with the screen itself.
export const goalRate = () => screenRate.hz >= 99 ? 96 : screenRate.hz * .85;
