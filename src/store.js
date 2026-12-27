// Small bridge between the 3D scenes and the page around them.
import { useSyncExternalStore } from 'react';

let state = { ready: false, world: true, die: null, rolling: false, goal: 0, chapter: 'opening' };
const listeners = new Set();
export const set = patch => {
  if (Object.keys(patch).every(k => state[k] === patch[k])) return;
  state = { ...state, ...patch };
  listeners.forEach(f => f());
};
const subscribe = f => { listeners.add(f); return () => listeners.delete(f); };
export const useStore = key => useSyncExternalStore(subscribe, () => state[key]);

// Filled in by the scenes, called by buttons on the page.
export const actions = { roll() {}, drop() {} };

// True when a click landed on a real control rather than the world behind it.
export const onControl = e => !!(e.nativeEvent || e).target?.closest?.('a, button');
