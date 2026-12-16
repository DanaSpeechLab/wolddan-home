// localStorage 래퍼. 저장이 막혀도 메모리 상태로 계속 돈다.
const KEY = 'ai4hs-game-v1';
const fresh = () => ({ v: 1, last: '', done: {}, m: {} });
let mem = fresh();
let ok = true;

export function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && typeof s === 'object' && s.v === 1) {
        mem = fresh();
        mem.last = typeof s.last === 'string' ? s.last : '';
        mem.done = s.done && typeof s.done === 'object' ? s.done : {};
        mem.m = s.m && typeof s.m === 'object' ? s.m : {};
      }
    }
  } catch (e) { ok = false; mem = fresh(); }
  return mem;
}

export function save() {
  try { window.localStorage.setItem(KEY, JSON.stringify(mem)); }
  catch (e) { ok = false; }
}

export const state = () => mem;
export function mstate(id) {
  if (!mem.m[id] || typeof mem.m[id] !== 'object') mem.m[id] = {};
  return mem.m[id];
}
export function isDone(id) { return !!mem.done[id]; }
export function setDone(id) { mem.done[id] = true; save(); }
export function setLast(h) { mem.last = h; save(); }
export function hasProgress() { return Object.keys(mem.done).length > 0 || Object.keys(mem.m).length > 0; }
export function reset() {
  mem = fresh();
  try { window.localStorage.removeItem(KEY); } catch (e) { ok = false; }
}
export const storageOK = () => ok;
