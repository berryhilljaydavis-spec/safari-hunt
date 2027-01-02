// Game controllers: Xbox, PlayStation and MFi pads, including ones paired with an iPhone.
const DEAD = .16, stick = (x = 0, y = 0) => { const m = Math.hypot(x, y); if (m < DEAD) return [0, 0]; const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m; return [x * k, y * k]; };
/** Buttons in the browser's standard order. */
const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 };
export function createPad() {
  const pad = { on: false, move: [0, 0], look: [0, 0], held: {}, hit: {}, gone: {}, used: 0,
    poll() {
      const g = [...(navigator.getGamepads?.() || [])].find(p => p?.connected && p.buttons.length > 9); pad.hit = {}; pad.gone = {}; if (!g) { if (pad.on) { pad.on = false; for (const k in pad.held) if (pad.held[k]) pad.gone[k] = true; pad.held = {}; pad.move = [0, 0]; pad.look = [0, 0]; } return pad; }
      pad.on = true; pad.g = g; for (const [k, i] of Object.entries(B)) { const b = g.buttons[i], v = !!b && (b.pressed || b.value > .35); if (v && !pad.held[k]) pad.hit[k] = true; if (!v && pad.held[k]) pad.gone[k] = true; pad.held[k] = v; }
      pad.move = stick(g.axes[0], g.axes[1]); pad.look = stick(g.axes[2], g.axes[3]); if (Object.keys(pad.hit).length || pad.move[0] || pad.move[1] || pad.look[0] || pad.look[1]) pad.used = performance.now(); return pad;
    },
    /** Shakes the pad, or taps the phone where the browser allows it. */
    rumble(strong, ms, weak = strong * .6) { if (pad.on && performance.now() - pad.used < 20000) { try { const v = pad.g.vibrationActuator; v?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch {} } else try { navigator.vibrate?.(Math.round(ms * Math.min(1, strong + .2))); } catch {} }
  };
  return pad;
}
