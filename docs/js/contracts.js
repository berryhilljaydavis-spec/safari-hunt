// The camp's contract board: a story of set missions plus three fresh jobs a day.
import { SPECIES } from './species.js?v=6';
import { tierOf, PERMITS } from './career.js?v=6';
import { FORDS } from './world.js?v=6';

const TIMES = { dawn: ['at dawn', 5, 8.5], day: ['in daylight', 8.5, 17], dusk: ['at dusk', 17, 20], night: ['at night', 20, 5] };
export const inTime = (k, h) => { const [, a, b] = TIMES[k]; return a < b ? h >= a && h < b : h >= a || h < b; };
export const STORY = [
  { id: 's1', title: 'Camp meat', text: 'Harvest 2 impala cleanly for the camp kitchen', type: 'harvest', kind: 'impala', clean: true, n: 2, pay: 250, xp: 80, rep: 15 },
  { id: 's2', title: 'Clear the camp crossing', text: 'Shoot every crocodile at the camp crossing', type: 'ford', ford: 0, n: 1, pay: 350, xp: 150, rep: 20 },
  { id: 's3', title: 'The north ford syndicate', text: 'A poacher gang is working near the north crossing. Go there and beat them', type: 'gang', at: [FORDS[1].x - 34, FORDS[1].z], n: 1, pay: 900, xp: 300, rep: 40, tier: 2 },
  { id: 's4', title: 'The grey ghost', text: 'Harvest a Gold or better kudu at dawn with a heart or lung shot', type: 'harvest', kind: 'kudu', medal: 78, time: 'dawn', vital: ['heart', 'lungs'], n: 1, pay: 1800, xp: 450, rep: 60, tier: 2 },
  { id: 's5', title: 'Rogue buffalo', text: 'A rogue buffalo is attacking rangers across the river. Stop it', type: 'rogue', kind: 'buffalo', n: 1, pay: 2200, xp: 600, rep: 70, tier: 3 },
  { id: 's6', title: 'Night of the leopard', text: 'Harvest a leopard at night, cleanly', type: 'harvest', kind: 'leopard', time: 'night', clean: true, n: 1, pay: 3200, xp: 800, rep: 90, tier: 3 },
  { id: 's7', title: 'The old tusker', text: 'Harvest an elder elephant with a brain or heart shot', type: 'harvest', kind: 'elephant', age: 'Elder', vital: ['brain', 'heart'], n: 1, pay: 9000, xp: 2000, rep: 150, tier: 4 }
];
/** Same three jobs all day for the same save, different the next day. */
export function daily(p) {
  let s = (p.day * 7919 + 13) % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647, pick = a => a[r() * a.length | 0]; for (let i = 0; i < 4; i++) r(); const kinds = PERMITS.filter(q => q.tier <= p.permit).flatMap(q => q.kinds), used = new Set(), out = [];
  for (let i = 0; i < 3; i++) {
    let kind; do kind = pick(kinds); while (used.has(kind)); used.add(kind); const S = SPECIES[kind], style = r(), t = tierOf(kind), c = { id: `d${p.day}-${i}`, type: 'harvest', kind, n: 1, day: p.day }; let m = 1, bits = '';
    if (style < .3) { c.n = S.dmg ? 2 : 3; m = c.n * .8; } else if (style < .55) { c.time = pick(['dawn', 'dusk', 'night']); bits = ` ${TIMES[c.time][0]}`; m = 1.3; } else if (style < .8) { c.vital = ['heart', 'lungs']; bits = ' with a heart or lung shot'; m = 1.2; } else { c.medal = 55; bits = ', Silver or better'; m = 1.5; }
    c.clean = true; c.title = `${S.name} ${c.n > 1 ? 'cull' : 'request'}`; c.text = `Cleanly harvest ${c.n > 1 ? `${c.n} ${S.name.toLowerCase()}` : `${/^[aeiou]/i.test(S.name) ? 'an' : 'a'} ${S.name.toLowerCase()}`}${bits}`; c.pay = Math.round(S.pts * 1.6 * m / 10) * 10 + 40 * t; c.xp = Math.round(S.pts * .5 * m); c.rep = 5 + t * 4; out.push(c);
  } return out;
}
/** Jobs on offer and in hand. `tell` announces finished work. */
export function createContracts(prog, hours, tell) {
  const p = prog.p, o = {
    get story() { return STORY[p.story] || null; },
    offers() { const s = o.story, have = id => p.jobs.some(j => j.id === id); return [s, ...daily(p)].filter(c => c && !have(c.id) && !(p.doneJobs || []).includes(c.id)); },
    blocked: c => p.jobs.length >= 3 ? 'Finish a contract first' : c.tier > p.permit ? `Needs the ${PERMITS[c.tier - 1].name}` : '',
    take(c) { if (o.blocked(c)) return false; p.jobs.push({ ...c, got: 0 }); prog.save(); return true; },
    drop(id) { p.jobs = p.jobs.filter(j => j.id !== id); prog.save(); },
    /** Counts one event towards matching jobs. */
    event(type, e = {}) {
      for (const j of [...p.jobs]) {
        if (j.type !== type) continue; if (type === 'ford' && j.ford !== e.ford) continue; if (type === 'harvest' && (j.kind !== e.kind || (j.clean && !e.clean) || (j.medal && e.score < j.medal) || (j.age && j.age !== e.age) || (j.vital && !j.vital.includes(e.vital)) || (j.time && !inTime(j.time, e.hour)))) continue;
        j.got++; if (j.got < j.n) { tell('reward', j.title, `${j.got} of ${j.n} done`); continue; } p.jobs = p.jobs.filter(k => k !== j); (p.doneJobs ||= []).push(j.id); if (p.doneJobs.length > 40) p.doneJobs.shift(); if (j.id === STORY[p.story]?.id) p.story++; p.stats.jobs++; prog.honour(j.rep); prog.gain(j.pay, j.xp); tell('reward', `Contract done: ${j.title}`, `+${j.pay.toLocaleString('en')} points, +${j.rep} reputation`);
      } prog.save();
    },
    /** Places to point at on the map and compass. */
    marks: animals => p.jobs.flatMap(j => j.type === 'ford' ? [{ x: FORDS[j.ford].x, z: FORDS[j.ford].z }] : j.type === 'gang' ? [{ x: j.at[0], z: j.at[1] }] : j.type === 'rogue' ? animals.all.filter(a => a.rogue && !a.taken).map(a => ({ x: a.p.x, z: a.p.z })) : [])
  }; return o;
}
