let ac, out, eng, muted = false;
try { muted = localStorage.getItem('safari-muted') === '1'; } catch {}
let noiseBuf;
export function unlock() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g).connect(out); o.start(); o2.start(); eng = { o, o2, f, g };
      const w = ac.createBufferSource(), wf = ac.createBiquadFilter(), wg = ac.createGain(); w.buffer = noiseBuf; w.loop = true; wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = .4; wg.gain.value = .018; w.connect(wf).connect(wg).connect(out); w.start();
    }
    if (ac.state !== 'running') ac.resume();
  } catch {}
}
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; try { localStorage.setItem('safari-muted', muted ? 1 : 0); } catch {} if (out) out.gain.value = muted ? 0 : .8; return muted; }
export function suspend(s) { if (ac) s ? ac.suspend() : ac.resume(); }
export function engine(on, speed) {
  if (!eng) return; const t = ac.currentTime, f = 32 + speed * 3.4;
  eng.o.frequency.setTargetAtTime(f, t, .08); eng.o2.frequency.setTargetAtTime(f * .5, t, .08); eng.f.frequency.setTargetAtTime(180 + speed * 22, t, .1); eng.g.gain.setTargetAtTime(on ? .09 + speed * .003 : 0, t, .1);
}
function burst(len, from, to, vol, type = 'lowpass', q = .7, delay = 0) {
  if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + delay;
  s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
}
function tone(type, a, b, len, vol, delay = 0) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay; o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len);
  g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.05, len / 4)); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
export const sfx = {
  shot() { burst(.16, 7000, 700, 1); burst(1.5, 1100, 90, .55); tone('sine', 150, 38, .28, .8); },
  ar() { burst(.07, 6500, 1200, .7); burst(.35, 1500, 160, .28); tone('sine', 190, 60, .09, .45); },
  blast() { burst(.2, 5000, 400, 1); burst(1.6, 800, 70, .7); tone('sine', 120, 30, .35, .9); },
  buy() { tone('triangle', 660, 660, .12, .2); tone('triangle', 990, 990, .3, .2, .1); },
  level() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .28, .2, i * .1)); },
  pickup() { burst(.06, 2600, 1500, .3, 'bandpass', 3); tone('triangle', 440, 660, .15, .2, .05); },
  enemy(d) { const v = Math.max(.12, .75 - d * .011); burst(.08, 4200 - d * 40, 700, v * .8); burst(.5, 900, 110, v * .5); tone('sine', 150, 55, .1, v * .4); },
  horn() { for (const f of [310, 392]) { tone('sawtooth', f, f * .99, .35, .1); tone('sawtooth', f, f * .99, .7, .1, .45); } },
  bolt() { burst(.05, 3500, 2000, .22, 'bandpass', 3); burst(.06, 2600, 1500, .25, 'bandpass', 3, .13); },
  empty() { burst(.04, 3000, 2000, .2, 'bandpass', 4); },
  hit() { tone('sine', 190, 70, .12, .4, .05); },
  kill() { tone('triangle', 523, 523, .2, .2, .15); tone('triangle', 784, 784, .4, .2, .27); },
  hurt() { burst(.2, 900, 200, .6); tone('sawtooth', 130, 70, .25, .25); },
  crash() { burst(.3, 1600, 150, .6); tone('sine', 90, 40, .3, .6); },
  door() { burst(.08, 700, 200, .5); tone('sine', 110, 60, .12, .4); },
  call(kind) {
    if (kind === 'hyena') { for (let i = 0; i < 6; i++) tone('triangle', 480 + (i % 2) * 180, 820 - i * 40, .13, .16, i * .16); return; }
    if (kind === 'elephant') { tone('sawtooth', 380, 720, .8, .14); tone('square', 570, 1050, .8, .05); return; }
    if (kind === 'crocodile') { burst(.7, 500, 160, .6); burst(.5, 2500, 500, .4); return; }
    if (kind === 'baboon') { for (let i = 0; i < 3; i++) { tone('sawtooth', 300, 150, .16, .16, i * .3); burst(.14, 900, 400, .3, 'bandpass', 2, i * .3); } return; }
    const low = kind === 'lion' ? 105 : kind === 'leopard' ? 140 : 80; tone('sawtooth', low, low * .55, 1.1, .3); burst(1.2, 520, 140, .55); tone('sawtooth', low * 1.1, low * .5, .7, .2, .6);
  }
};
