import { WEAPONS, UPGRADES, MODS } from './weapons.js?v=6';
import { PERMITS, SKILLS, CALIBERS, ROUNDS, PACK, ITEMS, tierOf } from './career.js?v=6';

const KEY = 'safari-save', BIG = ['lion', 'leopard', 'elephant', 'rhino', 'buffalo'];
const fresh = () => ({
  v: 2, points: 150, xp: 0, guns: ['rifle'], up: [], mods: {}, gun: 'rifle', last: null, species: [], done: [], stats: { kills: 0, heads: 0, far: 0, raids: 0, foes: 0, trucks: 0, fords: 0, harvests: 0, clean: 0, vitals: 0, gold: 0, jobs: 0 }, look: 1, assist: true,
  rep: 0, permit: 1, skills: {}, sp: 0, items: { bandage: 2, scent: 1 }, ammo: { '.308': { soft: 40, hollow: 0, solid: 5 } }, load: {}, zero: {}, mastery: {}, best: {}, jobs: [], story: 0, day: 1, hour: 7.2, fuel: 100, truck: 100,
  gfx: 'auto', killcam: true, map: true
});
const S = f => p => p.stats[f];
export const REWARDS = [
  { id: 'k1', name: 'First kill', goal: 1, of: S('kills'), pts: 50 }, { id: 'k10', name: '10 animals', goal: 10, of: S('kills'), pts: 100 }, { id: 'k25', name: '25 animals', goal: 25, of: S('kills'), pts: 250 }, { id: 'k50', name: '50 animals', goal: 50, of: S('kills'), pts: 500 }, { id: 'k100', name: '100 animals', goal: 100, of: S('kills'), pts: 1000 },
  { id: 'c5', name: '5 clean harvests', goal: 5, of: S('clean'), pts: 150 }, { id: 'c20', name: '20 clean harvests', goal: 20, of: S('clean'), pts: 500 }, { id: 'c60', name: '60 clean harvests', goal: 60, of: S('clean'), pts: 1500 },
  { id: 'v10', name: '10 heart or brain shots', goal: 10, of: S('vitals'), pts: 300 }, { id: 'gold1', name: 'First Gold trophy', goal: 1, of: S('gold'), pts: 300 }, { id: 'gold10', name: '10 Gold trophies', goal: 10, of: S('gold'), pts: 1500 },
  { id: 'h5', name: '5 headshots', goal: 5, of: S('heads'), pts: 150 }, { id: 'h25', name: '25 headshots', goal: 25, of: S('heads'), pts: 500 }, { id: 'd100', name: 'Kill from 100 m', goal: 100, of: S('far'), pts: 150, unit: ' m' }, { id: 'd200', name: 'Kill from 200 m', goal: 200, of: S('far'), pts: 500, unit: ' m' },
  { id: 's5', name: '5 species', goal: 5, of: p => p.species.length, pts: 200 }, { id: 's10', name: '10 species', goal: 10, of: p => p.species.length, pts: 500 }, { id: 's17', name: 'All 17 species', goal: 17, of: p => p.species.length, pts: 2000 }, { id: 'big5', name: 'The Big Five', goal: 5, of: p => BIG.filter(k => p.species.includes(k)).length, pts: 1500 },
  { id: 'r1', name: 'Beat a poacher gang', goal: 1, of: S('raids'), pts: 200, gun: 'ar15' }, { id: 'r3', name: 'Beat 3 poacher gangs', goal: 3, of: S('raids'), pts: 600 }, { id: 't1', name: 'Blow up a poacher truck', goal: 1, of: S('trucks'), pts: 200 }, { id: 'f1', name: 'Clear a river crossing', goal: 1, of: S('fords'), pts: 200 }, { id: 'f5', name: 'Clear 5 river crossings', goal: 5, of: S('fords'), pts: 600 },
  { id: 'j5', name: 'Finish 5 contracts', goal: 5, of: S('jobs'), pts: 500 }, { id: 'g3', name: 'Own 3 guns', goal: 3, of: p => p.guns.length, pts: 200 }, { id: 'g7', name: 'Own every gun', goal: Object.keys(WEAPONS).length, of: p => p.guns.length, pts: 1500 }
];
/** XP needed to reach level n. */
export const xpFor = n => 220 * n * (n - 1);
export const MAX_LEVEL = 40;
const oldXp = n => 150 * n * (n - 1);

/** Carries a version 1 save over: guns, points, level and parts stay, and the level decides the starting permit and skill points. */
function upgrade(s) {
  const p = { ...fresh(), ...s, v: 2, stats: { ...fresh().stats, ...s.stats }, mods: s.mods || {} }; let n = 1; while (n < 30 && s.xp >= oldXp(n + 1)) n++; const part = n < 30 ? (s.xp - oldXp(n)) / (oldXp(n + 1) - oldXp(n)) : 0;
  p.xp = Math.round(xpFor(n) + part * (xpFor(n + 1) - xpFor(n))); p.sp = n - 1; p.permit = n >= 10 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : 1; p.rep = PERMITS[p.permit - 1].rep; p.stats.clean = PERMITS[p.permit - 1].clean; if (p.up.includes('scope')) p.mods.rifle ||= { own: ['long'], scope: 'long' };
  for (const k of p.guns) if (WEAPONS[k]) { const c = p.ammo[WEAPONS[k].cal] ||= { soft: 0, hollow: 0, solid: 0 }, own = p.mods[k]?.own || [], pack = PACK[WEAPONS[k].cal]; c.soft += pack * 2; if (own.includes('hunt')) c.hollow += pack * 3; if (own.includes('pierce')) c.solid += pack * 3; }
  p.moved = true; return p;
}

export function createProgress(store, tell) {
  let p = fresh();
  try {
    const s = JSON.parse(store.get(KEY) || 'null');
    if (s?.v === 1) { store.set(KEY + '-v1', JSON.stringify(s)); p = upgrade(s); } else if (s?.v === 2) { const f = fresh(); p = { ...f, ...s, stats: { ...f.stats, ...s.stats } }; }
    p.guns = p.guns.filter(k => WEAPONS[k]); p.up = p.up.filter(k => UPGRADES[k]); if (!p.guns.includes('rifle')) p.guns.unshift('rifle'); if (!p.guns.includes(p.gun)) p.gun = 'rifle'; if (!p.guns.includes(p.last)) p.last = null;
    for (const m of Object.values(p.mods)) { m.own = m.own.filter(k => MODS[k]); delete m.ammo; for (const s of ['scope', 'muzzle', 'rest']) if (m[s] && !MODS[m[s]]) m[s] = ''; }
  } catch { p = fresh(); }
  const box = k => p.ammo[WEAPONS[k].cal] ||= { soft: 0, hollow: 0, solid: 0 };
  const o = {
    p,
    save() { store.set(KEY, JSON.stringify(p)); },
    get level() { let n = 1; while (n < MAX_LEVEL && p.xp >= xpFor(n + 1)) n++; return n; },
    /** Share of the current level completed, 0 to 1. */
    get step() { const n = o.level; return n >= MAX_LEVEL ? 1 : (p.xp - xpFor(n)) / (xpFor(n + 1) - xpFor(n)); },
    get maxHp() { return 100 + 3 * (o.level - 1); },
    rank: k => p.skills[k] || 0,
    learn(k) { if (p.sp < 1 || o.rank(k) >= SKILLS[k].max) return false; p.sp--; p.skills[k] = o.rank(k) + 1; o.save(); return true; },
    /** Mastery of one gun, 0 to 5, earned by using it. */
    mastery: k => Math.min(5, Math.floor(Math.sqrt((p.mastery[k] || 0) / 12))),
    practise(k, n) { const was = o.mastery(k); p.mastery[k] = (p.mastery[k] || 0) + n; const now = o.mastery(k); if (now > was) tell('reward', `${WEAPONS[k].name} mastery ${now}`, 'Steadier aim and faster reloads'); },
    quick: k => (1 - .08 * o.rank('hands')) * (1 - .04 * o.mastery(k)),
    steady: k => (1 - .15 * o.rank('steady')) * (1 - .05 * o.mastery(k)),
    owns: k => p.guns.includes(k), has: k => p.up.includes(k),
    // Supplies
    count: k => p.items[k] || 0,
    use(k) { if (!o.count(k)) return false; if (!ITEMS[k].once) p.items[k]--; o.save(); return true; },
    round: k => p.load[k] || 'soft', rounds: (k, t = o.round(k)) => box(k)[t] || 0, load(k, t) { p.load[k] = t; o.save(); },
    spend(k, t, n) { box(k)[t] = Math.max(0, o.rounds(k, t) - n); }, stock(k, t, n) { box(k)[t] = o.rounds(k, t) + n; },
    ammoCost: (k, t) => Math.round(CALIBERS[WEAPONS[k].cal].cost * ROUNDS[t].cost * PACK[WEAPONS[k].cal]),
    buyAmmo(k, t) { const c = o.ammoCost(k, t); if (p.points < c) return false; p.points -= c; o.stock(k, t, PACK[WEAPONS[k].cal]); o.save(); return true; },
    itemBlock(k) { const i = ITEMS[k]; return i.once && o.count(k) ? 'Owned' : o.count(k) >= (i.max || 1) ? 'Full' : p.points < i.cost ? `${i.cost} points` : ''; },
    buyItem(k) { if (o.itemBlock(k)) return false; p.points -= ITEMS[k].cost; p.items[k] = o.count(k) + 1; o.save(); return true; },
    // Permits and reputation
    may: kind => tierOf(kind) <= p.permit,
    /** What still stands between the hunter and the next permit. */
    permitNeeds() { const n = PERMITS[p.permit]; if (!n) return null; const out = []; if (p.rep < n.rep) out.push(`${n.rep - p.rep} more reputation`); if (p.stats.clean < n.clean) out.push(`${n.clean - p.stats.clean} more clean harvests`); if (p.points < n.cost) out.push(`${(n.cost - p.points).toLocaleString('en')} more points`); return { next: n, out }; },
    buyPermit() { const n = o.permitNeeds(); if (!n || n.out.length) return false; p.points -= n.next.cost; p.permit++; o.save(); return true; },
    honour(n) { p.rep = Math.max(0, p.rep + n); },
    // Gun parts
    kit: k => p.mods[k] ||= { own: [] },
    fitted: (k, slot) => p.mods[k]?.[slot] || '',
    zooms: k => { const m = o.fitted(k, 'scope'); return m ? MODS[m].zooms(k) : WEAPONS[k].zooms; },
    fit(k, m) { const q = o.kit(k), s = MODS[m].slot; q[s] = q[s] === m ? '' : m; o.save(); },
    zeroOf: k => p.zero[k] || 100, setZero(k, n) { p.zero[k] = n; o.save(); },
    modBlock: (k, m) => o.level < MODS[m].from ? `Reach level ${MODS[m].from}` : p.points < MODS[m].cost ? `${(MODS[m].cost - p.points).toLocaleString('en')} more points needed` : '',
    buyMod(k, m) { if (o.kit(k).own.includes(m) || o.modBlock(k, m)) return false; p.points -= MODS[m].cost; o.kit(k).own.push(m); o.kit(k)[MODS[m].slot] = m; o.save(); return true; },
    gain(points, xp = 0) {
      const was = o.level; p.points = Math.max(0, p.points + points); p.xp += xp; const now = o.level;
      for (let n = was + 1; n <= now; n++) { p.sp++; p.points += 40 * n; const open = Object.entries({ ...WEAPONS, ...UPGRADES }).filter(([k, w]) => w.from === n && !o.owns(k) && !o.has(k)).map(([, w]) => w.name); tell('level', `Level ${n}`, `+1 skill point and ${40 * n} points${open.length ? `. Shop: ${open.join(', ')}` : ''}`); }
      o.check();
    },
    addGun(k) { if (o.owns(k)) return false; p.guns.push(k); o.stock(k, 'soft', PACK[WEAPONS[k].cal]); o.check(); return true; },
    check() {
      for (const r of REWARDS) if (!p.done.includes(r.id) && r.of(p) >= r.goal) { p.done.push(r.id); p.points += r.pts; const won = r.gun && !o.owns(r.gun); if (won) { p.guns.push(r.gun); o.stock(r.gun, 'soft', PACK[WEAPONS[r.gun].cal]); } tell('reward', r.name, `+${r.pts} points${won ? ` and the ${WEAPONS[r.gun].name} is yours to keep` : ''}`); }
      o.save();
    },
    /** Returns why something cannot be bought, or '' when it was. */
    buy(k) {
      const w = WEAPONS[k] || UPGRADES[k]; if (o.owns(k) || o.has(k)) return 'Owned'; if (o.level < w.from) return `Reach level ${w.from}`; if (p.points < w.cost) return `${w.cost - p.points} more points needed`;
      p.points -= w.cost; if (WEAPONS[k]) { p.guns.push(k); o.stock(k, 'soft', PACK[w.cal]); } else p.up.push(k); o.check(); return '';
    }
  };
  return o;
}
