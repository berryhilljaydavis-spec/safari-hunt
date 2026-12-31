import { WEAPONS, UPGRADES, MODS } from './weapons.js?v=5';

const KEY = 'safari-save', BIG = ['lion', 'leopard', 'elephant', 'rhino', 'buffalo'];
const fresh = () => ({ v: 1, points: 0, xp: 0, guns: ['rifle'], up: [], mods: {}, gun: 'rifle', last: null, species: [], done: [], stats: { kills: 0, heads: 0, far: 0, raids: 0, foes: 0, trucks: 0, fords: 0 }, look: 1, assist: true });
export const REWARDS = [
  { id: 'k1', name: 'First kill', goal: 1, of: p => p.stats.kills, pts: 100 }, { id: 'k10', name: '10 animals', goal: 10, of: p => p.stats.kills, pts: 250 }, { id: 'k25', name: '25 animals', goal: 25, of: p => p.stats.kills, pts: 500 }, { id: 'k50', name: '50 animals', goal: 50, of: p => p.stats.kills, pts: 1000 }, { id: 'k100', name: '100 animals', goal: 100, of: p => p.stats.kills, pts: 2000 },
  { id: 'h5', name: '5 headshots', goal: 5, of: p => p.stats.heads, pts: 300 }, { id: 'h25', name: '25 headshots', goal: 25, of: p => p.stats.heads, pts: 1000 },
  { id: 'd100', name: 'Kill from 100 m', goal: 100, of: p => p.stats.far, pts: 250, unit: ' m' }, { id: 'd200', name: 'Kill from 200 m', goal: 200, of: p => p.stats.far, pts: 750, unit: ' m' },
  { id: 's5', name: '5 species', goal: 5, of: p => p.species.length, pts: 400 }, { id: 's10', name: '10 species', goal: 10, of: p => p.species.length, pts: 900 }, { id: 's17', name: 'All 17 species', goal: 17, of: p => p.species.length, pts: 3000 },
  { id: 'big5', name: 'The Big Five', goal: 5, of: p => BIG.filter(k => p.species.includes(k)).length, pts: 1500 },
  { id: 'r1', name: 'Beat a poacher gang', goal: 1, of: p => p.stats.raids, pts: 300, gun: 'ar15' }, { id: 'r3', name: 'Beat 3 poacher gangs', goal: 3, of: p => p.stats.raids, pts: 1200 },
  { id: 't1', name: 'Blow up a poacher truck', goal: 1, of: p => p.stats.trucks, pts: 400 }, { id: 'f1', name: 'Clear a river crossing', goal: 1, of: p => p.stats.fords, pts: 400 }, { id: 'f5', name: 'Clear 5 river crossings', goal: 5, of: p => p.stats.fords, pts: 1200 },
  { id: 'g3', name: 'Own 3 guns', goal: 3, of: p => p.guns.length, pts: 300 }, { id: 'g7', name: 'Own every gun', goal: Object.keys(WEAPONS).length, of: p => p.guns.length, pts: 1500 }
];
/** XP needed to reach level n. */
export const xpFor = n => 150 * n * (n - 1);
export const MAX_LEVEL = 30;

export function createProgress(store, tell) {
  let p = fresh();
  try {
    const s = JSON.parse(store.get(KEY) || 'null');
    if (s && s.v === 1) { p = { ...p, ...s, stats: { ...p.stats, ...s.stats } }; p.guns = p.guns.filter(k => WEAPONS[k]); if (p.up.includes('scope')) p.mods.rifle ||= { own: ['long'], scope: 'long' }; p.up = p.up.filter(k => UPGRADES[k]); if (!p.guns.includes('rifle')) p.guns.unshift('rifle'); if (!p.guns.includes(p.gun)) p.gun = 'rifle'; if (!p.guns.includes(p.last)) p.last = null; }
  } catch {}
  const o = {
    p,
    save() { store.set(KEY, JSON.stringify(p)); },
    get level() { let n = 1; while (n < MAX_LEVEL && p.xp >= xpFor(n + 1)) n++; return n; },
    /** Share of the current level completed, 0 to 1. */
    get step() { const n = o.level; return n >= MAX_LEVEL ? 1 : (p.xp - xpFor(n)) / (xpFor(n + 1) - xpFor(n)); },
    get maxHp() { return 100 + 5 * (o.level - 1); },
    get power() { return 1 + .03 * (o.level - 1); },
    get quick() { return Math.max(.6, 1 - .015 * (o.level - 1)); },
    owns: k => p.guns.includes(k), has: k => p.up.includes(k),
    /** Parts owned and fitted for a gun. */
    kit: k => p.mods[k] ||= { own: [] },
    fitted: (k, slot) => p.mods[k]?.[slot] || '',
    zooms: k => { const m = o.fitted(k, 'scope'); return m ? MODS[m].zooms(k) : WEAPONS[k].zooms; },
    fit(k, m) { const q = o.kit(k), s = MODS[m].slot; q[s] = q[s] === m ? '' : m; o.save(); },
    modBlock: (k, m) => o.level < MODS[m].from ? `Reach level ${MODS[m].from}` : p.points < MODS[m].cost ? `${(MODS[m].cost - p.points).toLocaleString('en')} more points needed` : '',
    buyMod(k, m) { if (o.kit(k).own.includes(m) || o.modBlock(k, m)) return false; p.points -= MODS[m].cost; o.kit(k).own.push(m); o.kit(k)[MODS[m].slot] = m; o.save(); return true; },
    gain(points, xp = 0) {
      const was = o.level; p.points += points; p.xp += xp; const now = o.level;
      for (let n = was + 1; n <= now; n++) { const pts = 100 * n; p.points += pts; const open = Object.entries({ ...WEAPONS, ...UPGRADES }).filter(([k, w]) => w.from === n && !o.owns(k) && !o.has(k)).map(([, w]) => w.name); tell('level', `Level ${n}`, `+${pts} points, tougher and stronger${open.length ? `. Shop: ${open.join(', ')}` : ''}`); }
      o.check();
    },
    addGun(k) { if (o.owns(k)) return false; p.guns.push(k); o.check(); return true; },
    check() {
      for (const r of REWARDS) if (!p.done.includes(r.id) && r.of(p) >= r.goal) { p.done.push(r.id); p.points += r.pts; const won = r.gun && !o.owns(r.gun); if (won) p.guns.push(r.gun); tell('reward', r.name, `+${r.pts} points${won ? ` and the ${WEAPONS[r.gun].name} is yours to keep` : ''}`); }
      o.save();
    },
    /** Returns why something cannot be bought, or '' when it was. */
    buy(k) {
      const w = WEAPONS[k] || UPGRADES[k]; if (o.owns(k) || o.has(k)) return 'Owned'; if (o.level < w.from) return `Reach level ${w.from}`; if (p.points < w.cost) return `${w.cost - p.points} more points needed`;
      p.points -= w.cost; (WEAPONS[k] ? p.guns : p.up).push(k); o.check(); return '';
    }
  };
  return o;
}
