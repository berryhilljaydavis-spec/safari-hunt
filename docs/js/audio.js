// Every sound is a recording from assets/snd, except the mixed 'big' rifle. Sources are listed in credits.html.
const FILES = 'rifle ar1 ar2 ak1 ak2 ak3 shotgun1 shotgun2 big far bolt pump reload_ar reload_bolt dry grab hit hit2 dirt1 dirt2 whiz fall step1 step2 step3 step4 step5 start idle mid high door horn crash clang hurt1 hurt2 hurt3 hurt4 savanna river forest fire heart night cicada wind wade1 wade2 wade3 breath boom sup lion1 lion2 lion3 hyena1 hyena2 leopard elephant1 elephant2 baboon1 baboon2 baboon3 crocodile hippo buffalo1 buffalo2 rhino zebra impala wildebeest warthog cash coins'.split(' ');
const LOOPS = { idle: 5.4, mid: 5.4, high: 5.4, savanna: 26, river: 22, forest: 24, fire: 11.8, heart: 3.9, night: 24, cicada: 20, wind: 18 };
const CALLS = { lion: [['lion1', 'lion3', 'lion2'], 1], hyena: [['hyena1', 'hyena2'], .9], leopard: [['leopard'], .9], elephant: [['elephant1', 'elephant2'], 1], baboon: [['baboon1', 'baboon2', 'baboon3'], .8], crocodile: [['crocodile'], .8], hippo: [['hippo'], .9], buffalo: [['buffalo1', 'buffalo2'], .8], rhino: [['rhino'], .8], zebra: [['zebra'], .7], impala: [['impala'], .6], wildebeest: [['wildebeest'], .6], warthog: [['warthog'], .7] };
let ac, out, lens, warp = 1, bus, mine, theirs, places, muted = false, hushed = false;
try { muted = localStorage.getItem('safari-muted') === '1'; } catch {}
const raw = {}, clips = {}, live = {}, ear = { x: 0, z: 0, fx: 0, fz: -1 }, pick = a => a[Math.random() * a.length | 0], rnd = (a, b) => a + Math.random() * (b - a);

/** Downloads in the background once the game itself has loaded. */
export async function preload() {
  const todo = [...FILES];
  await Promise.all([0, 1, 2, 3].map(async () => { for (let f; (f = todo.shift());) { try { const r = await fetch(`assets/snd/${f}.mp3?v=6`); if (r.ok) { raw[f] = await r.arrayBuffer(); decode(f); } } catch {} } }));
}
function decode(f) {
  if (!ac || !raw[f] || clips[f]) return; const data = raw[f]; delete raw[f];
  ac.decodeAudioData(data, b => {
    // MP3 decoders add a short silence that would make shots feel late.
    const d = b.getChannelData(0); let i = 0, top = 0; for (let k = 0; k < d.length; k += 7) top = Math.max(top, Math.abs(d[k])); while (i < d.length && Math.abs(d[i]) < top * .04) i++;
    clips[f] = { b, at: LOOPS[f] ? .1 : Math.max(0, i / b.sampleRate - .003) };
  }, () => {});
}
export function unlock() {
  try {
    if (!ac) {
      // Without this an iPhone on silent mode plays nothing.
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : .9;
      const c = ac.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 6; c.attack.value = .002; c.release.value = .18; lens = ac.createBiquadFilter(); lens.type = 'lowpass'; lens.frequency.value = 20000; out.connect(lens).connect(c).connect(ac.destination);
      bus = ac.createGain(); bus.connect(out); mine = motor(.5); theirs = motor(.5); places = { savanna: track('savanna', bus), river: track('river', bus), forest: track('forest', bus), fire: track('fire', bus), heart: track('heart', bus), night: track('night', bus), cicada: track('cicada', bus), wind: track('wind', bus) };
      Object.keys(raw).forEach(decode);
    }
    if (ac.state !== 'running') ac.resume();
  } catch {}
}
addEventListener('pointerup', () => { if (ac && ac.state !== 'running' && !document.hidden) unlock(); });
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; try { localStorage.setItem('safari-muted', muted ? 1 : 0); } catch {} if (out) out.gain.value = muted ? 0 : .9; return muted; }
export function suspend(s) { if (ac) s ? ac.suspend() : ac.resume(); }
/** Quiets the engine and surroundings while a menu is open. */
export function hush(on) { if (!ac || on === hushed) return; hushed = on; bus.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, .12); }
export function listen(x, z, fx, fz) { const l = Math.hypot(fx, fz) || 1; ear.x = x; ear.z = z; ear.fx = fx / l; ear.fz = fz / l; }
function place(p) { const x = p.x - ear.x, z = p.z - ear.z, d = Math.hypot(x, z); return { d, pan: d < 1 ? 0 : (z * ear.fx - x * ear.fz) / d * Math.min(.8, d / 12) }; }

/** o: v volume, rate, vary, at (world position), near (distance heard at full volume), delay, group and max voices in it. */
function play(name, o = {}) {
  const c = clips[name]; if (!c || ac.state !== 'running') return; let v = o.v ?? 1, t = ac.currentTime + (o.delay || 0), end;
  const s = ac.createBufferSource(), g = ac.createGain(), vary = o.vary ?? .04; s.buffer = c.b; s.playbackRate.value = warp * (o.rate || 1) * rnd(1 - vary, 1 + vary); s.connect(g); end = g;
  if (o.at) {
    const { d, pan } = place(o.at), near = o.near || 8; v *= near / Math.max(near, d); t += d / 343; if (v < .012) return;
    if (d > 12) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(900, 15000 * Math.exp(-d / 70)); end.connect(f); end = f; }
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; end.connect(p); end = p; }
  }
  g.gain.value = v; end.connect(out); s.start(t, c.at);
  const L = live[o.group || name] ||= [], me = { s, g }; L.push(me); s.onended = () => { const i = L.indexOf(me); if (i >= 0) L.splice(i, 1); end.disconnect(); };
  if (L.length > (o.max || 5)) { const q = L.shift(), n = ac.currentTime; q.g.gain.setTargetAtTime(0, n, .03); q.s.stop(n + .2); }
  return me;
}
function track(name, to) {
  const g = ac.createGain(); g.gain.value = 0; g.connect(to); let s;
  return { set(v, rate = 1, ease = .12) {
    if (!s && clips[name] && v > 0) { s = ac.createBufferSource(); s.buffer = clips[name].b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + LOOPS[name]; s.connect(g); s.start(0, .1 + Math.random() * LOOPS[name]); }
    const t = ac.currentTime; g.gain.setTargetAtTime(v, t, ease); if (s) s.playbackRate.setTargetAtTime(name === 'heart' ? rate : rate * warp, t, ease);
  } };
}
/** Three steady engine speeds blended by revs, which climb and drop through four gears. */
function motor(level) {
  const g = ac.createGain(), pan = ac.createStereoPanner?.(); g.gain.value = 0; pan ? g.connect(pan).connect(bus) : g.connect(bus);
  const idle = track('idle', g), mid = track('mid', g), high = track('high', g), tops = [0, 5, 10.5, 16.5, 26]; let gear = 1, since = null;
  return (on, speed, push = 0, at) => {
    const t = ac.currentTime; if (!on) { if (since !== null) { g.gain.setTargetAtTime(0, t, .15); since = null; } return; }
    if (since === null) { since = t; if (!at) play('start', { v: .55, vary: 0, delay: .35 }); }
    if (gear < 4 && speed > tops[gear]) gear++; else if (gear > 1 && speed < tops[gear - 1] - 1.2) gear--;
    const r = Math.min(1, speed < .4 ? push * .3 : .22 + .55 * Math.max(0, speed - tops[gear - 1]) / (tops[gear] - tops[gear - 1]) + push * .2), bump = r < .5 ? r * 2 : 2 - r * 2;
    idle.set(Math.max(0, 1 - r * 2), 1 + r * .5); mid.set(bump * .8, .82 + r * .4); high.set(Math.max(0, r * 2 - 1) * .75, .72 + r * .36);
    let v = level * (.55 + .45 * r); if (at) { const q = place(at); v *= 9 / Math.max(9, q.d); if (pan) pan.pan.setTargetAtTime(q.pan, t, .1); } else if (t - since < 2.6) v *= Math.max(0, (t - since - 1.6));
    g.gain.setTargetAtTime(v, t, .12);
  };
}
export function engine(on, speed, push) { if (ac) mine(on, speed, push); }
export function gangEngine(on, speed, at) { if (ac) theirs(on, speed, .4, at); }
/** Slow motion: everything drops in pitch and dulls, leaving the hunter's heartbeat. */
export function slowSound(on) {
  if (!ac) return; warp = on ? .5 : 1; lens.frequency.setTargetAtTime(on ? 1500 : 20000, ac.currentTime, on ? .12 : .3); places.heart.set(on ? .9 : 0, 1.15, .15); placeT = 0;
}
/** Loudness of the nearest fire, by its distance in metres. */
export function blaze(d) { if (ac) places.fire.set(d < 45 ? .9 * (6 / Math.max(6, d)) : 0, 1, .3); }
let placeT = 0;
/** river: metres to the water. wood: 0 in the open, 1 deep in brush. */
export function surroundings(river, wood, now = {}) {
  if (!ac || ac.currentTime < placeT) return; placeT = ac.currentTime + .25;
  const { night = 0, hot = 0, wind = 3, still = 1 } = now; places.savanna.set(.75 * (1 - wood * .7) * (1 - night) * still, 1, .8); places.forest.set(wood * .9 * (1 - night * .85) * still, 1, .8); places.night.set(.75 * night * still, 1, .8); places.cicada.set(.4 * hot * still, 1, .8); places.wind.set(Math.min(.8, .06 + wind * .075) * (1 - wood * .5), .9 + wind * .02, .8); places.river.set(.8 * Math.max(0, 1 - river / 55) ** 2, 1, .8);
}
const GUN = {
  rifle: () => play('rifle', { group: 'gun' }), sniper: () => { play('big', { group: 'gun', rate: 1.08 }); play('rifle', { v: .5, rate: .9, group: 'crack' }); }, double: () => play('big', { group: 'gun' }),
  dmr: () => play('ar2', { group: 'gun', rate: .86 }), shotgun: () => { play('shotgun1', { group: 'gun' }); play('shotgun2', { v: .6, group: 'crack' }); },
  ar15: () => { play('ar1', { v: .85, group: 'gun' }); play('ar2', { v: .35, group: 'tail', max: 3 }); }, ak: () => play(pick(['ak1', 'ak2', 'ak3']), { v: .9, group: 'gun' })
};
const RELOAD = { ar15: ['reload_ar', 3.1], ak: ['reload_ar', 3.1], dmr: ['reload_ar', 3.1], rifle: ['reload_bolt', 2.5], sniper: ['reload_bolt', 2.5], double: ['reload_bolt', 2.5] };
export const sfx = {
  shot(kind, quiet) { if (quiet) play('sup', { v: .5, group: 'gun', rate: { sniper: .85, rifle: .95, shotgun: .8 }[kind] || 1.1, max: 6 }); else GUN[kind]?.(); },
  boom(p) { play('boom', { at: p, near: 45, vary: .02, max: 2 }); play('crash', { v: .5, at: p, near: 20, rate: .7, delay: .15 }); },
  cycle(kind) { kind === 'shotgun' ? play('pump', { v: .6, rate: 1.15 }) : play('bolt', { v: .55, rate: kind === 'sniper' ? 1.35 : 1.7 }); },
  reload(kind, time) { if (kind === 'shotgun') { for (let i = 0; i < 3; i++) play('grab', { v: .4, rate: 1.5, delay: i * time / 4, group: 'load' }); play('pump', { v: .6, delay: time * .75 }); return; } const [f, len] = RELOAD[kind]; play(f, { v: .6, vary: 0, rate: Math.min(2.2, Math.max(.8, len / time)), group: 'load', max: 1 }); },
  enemy(p, kind) { const { d } = place(p), n = { shotgun: 'shotgun2', rifle: 'rifle', sniper: 'rifle', ar15: 'ar1' }[kind] || pick(['ak1', 'ak2', 'ak3']); play(n, { v: .8, at: p, near: 14, group: 'foe', max: 6 }); if (d > 15) play('far', { v: Math.min(.4, d / 90), at: p, near: 60, group: 'foefar', max: 4 }); },
  whiz() { play('whiz', { v: rnd(.15, .35), vary: .2 }); },
  dirt(p) { play(pick(['dirt1', 'dirt2']), { v: .6, at: p, near: 10, vary: .15 }); },
  hit(p) { play('hit', { at: p, near: 26, vary: .1 }); },
  clang() { play('clang', { v: .5, vary: .15 }); },
  crash() { play('crash', { v: .7, vary: .1, max: 2 }); play('clang', { v: .4, rate: .8, max: 2 }); },
  fell(p, size) { play('fall', { v: Math.min(1, .5 + size * .2), at: p, near: 22, rate: size > 2.5 ? .7 : 1, delay: .55 }); },
  groan(p) { play(pick(['hurt2', 'hurt4']), { v: .8, at: p, near: 18, rate: .9 }); },
  hurt() { play(pick(['hurt1', 'hurt2', 'hurt3', 'hurt4']), { v: .6, max: 1, group: 'hurt' }); },
  horn(p) { play('horn', { at: p, near: 60 }); }, door(p) { play('door', { v: .7, at: p }); },
  handle() { play('grab', { v: .5 }); }, rustle() { play('step2', { v: .4, rate: .8, group: 'step' }); }, pulse() { play('heart', { v: .8, vary: 0, max: 1 }); }, click() { play('dry', { v: .35 }); },
  coins() { play('coins', { v: .45 }); }, cash() { play('cash', { v: .6 }); },
  breath() { play('breath', { v: .45, vary: .03, max: 1 }); },
  shotFar(p) { play('far', { v: .5, at: p, near: 90, vary: .12 }); },
  step(run, wet, soft) { if (wet) { play('wade' + (1 + Math.random() * 3 | 0), { v: run ? .55 : .35, rate: run ? 1.1 : .95, vary: .12, group: 'step' }); return; } if (soft) run = false; play('step' + (1 + Math.random() * 5 | 0), { v: (run ? .5 : .28) * (soft ? .45 : 1), rate: run ? 1.12 : .95, vary: .1, group: 'step' }); },
  call(kind, p, v = 1) { const c = CALLS[kind]; if (c) play(pick(c[0]), { v: c[1] * v, at: p, near: 20, group: 'call', max: 4, vary: .06 }); },
  speaks: kind => kind in CALLS
};
export const audioState = () => ({ state: ac?.state, ready: Object.keys(clips).length, total: FILES.length, live: Object.fromEntries(Object.entries(live).filter(e => e[1].length).map(([k, v]) => [k, v.length])) });
