// Permits, skills, supplies and the numbers behind the economy.
import { SPECIES } from './species.js?v=6';

export const PERMITS = [
  { tier: 1, name: 'Plains Game Permit', rep: 0, clean: 0, cost: 0, kinds: ['impala', 'warthog', 'zebra', 'wildebeest', 'ostrich', 'baboon'] },
  { tier: 2, name: 'Specialist and River Permit', rep: 120, clean: 6, cost: 600, kinds: ['kudu', 'giraffe', 'cheetah', 'crocodile', 'hyena'] },
  { tier: 3, name: 'Predator and Dangerous Game Permit', rep: 350, clean: 16, cost: 1800, kinds: ['leopard', 'lion', 'hippo', 'buffalo'] },
  { tier: 4, name: 'Master Big Five Permit', rep: 750, clean: 32, cost: 4500, kinds: ['rhino', 'elephant'] }
];
export const tierOf = kind => PERMITS.find(p => p.kinds.includes(kind)).tier;

export const TREES = {
  stalker: { name: 'Stalker', skills: {
    quiet: { name: 'Soft step', max: 3, about: r => `You make ${12 * r}% less noise` },
    scent: { name: 'Downwind', max: 3, about: r => `Animals smell you from ${15 * r}% closer in` },
    low: { name: 'Low crawl', max: 3, about: r => `Crouch and crawl ${15 * r}% faster` },
    lungs: { name: 'Deep breath', max: 3, about: r => `Hold your breath ${25 * r}% longer` } } },
  tracker: { name: 'Tracker', skills: {
    trail: { name: 'Cold trail', max: 3, about: r => `Tracks and blood last ${50 * r}% longer` },
    read: { name: 'Sign reader', max: 3, about: r => ['', 'Hunter Sense names the animal', 'Also shows how old the sign is', 'Hunter Sense recharges twice as fast'][r] },
    eye: { name: 'Trophy eye', max: 3, about: r => ['', 'Binoculars estimate the medal', 'Also estimate the weight', 'Also show the exact score and age'][r] },
    wind: { name: 'Wind cone', max: 1, about: () => 'The map shows where your scent is drifting' } } },
  marksman: { name: 'Marksman', skills: {
    steady: { name: 'Steady hands', max: 3, about: r => `${15 * r}% less scope sway` },
    hands: { name: 'Fast reload', max: 3, about: r => `Reload ${8 * r}% faster` },
    drop: { name: 'Drop reader', max: 1, about: () => 'The scope marks where the bullet will land' },
    vital: { name: 'Clean kill', max: 3, about: r => `${10 * r}% more pay for vital hits` } } }
};
export const SKILLS = Object.assign({}, ...Object.values(TREES).map(t => t.skills));

/** Ammunition by caliber. `pen` is the penetration class: 1 stops in light game, 5 reaches an elephant's heart. */
export const CALIBERS = {
  '.308': { name: '.308 Winchester', v: 820, pen: 3, drift: 1, cost: 4 }, '12ga': { name: '12 gauge', v: 400, pen: 1, drift: 2, cost: 3 }, '5.45': { name: '5.45 mm', v: 880, pen: 1, drift: 1.3, cost: 2 },
  '5.56': { name: '5.56 mm', v: 930, pen: 1, drift: 1.3, cost: 2 }, '.470': { name: '.470 Nitro', v: 650, pen: 5, drift: .8, cost: 14 }, '.338': { name: '.338 Lapua', v: 905, pen: 4, drift: .65, cost: 12 }
};
export const ROUNDS = {
  soft: { name: 'Soft-Point', about: 'All-round hunting bullet', pen: 0, hurt: 1, bleed: 1, cost: 1 },
  hollow: { name: 'Hollow-Point', about: '30% more damage and heavier bleeding, but goes less deep', pen: -1, hurt: 1.3, bleed: 1.5, cost: 1.6 },
  solid: { name: 'Solid AP', about: 'Goes two classes deeper for thick-skinned game. Beats body armor and does 3x damage to trucks', pen: 2, hurt: .95, bleed: .7, cost: 2.5 }
};
export const PACK = { '12ga': 15, '5.45': 60, '5.56': 60, '.308': 20, '.338': 10, '.470': 10 };

export const ITEMS = {
  bandage: { name: 'Field bandage', about: 'Stops bleeding and restores 35 health', cost: 60, max: 6 },
  scent: { name: 'Scent eliminator', about: 'Animals smell you from 60% closer in for 3 minutes', cost: 90, max: 5 },
  fuel: { name: 'Jerrycan', about: 'Adds half a tank anywhere', cost: 120, max: 3 },
  repair: { name: 'Repair kit', about: 'Fixes the truck anywhere', cost: 150, max: 3 },
  grunt: { name: 'Plains Grunt call', about: 'Draws in impala, zebra, wildebeest, warthog, kudu and giraffe', cost: 350, once: true, lures: ['impala', 'zebra', 'wildebeest', 'warthog', 'kudu', 'giraffe', 'ostrich'] },
  distress: { name: 'Predator Distress call', about: 'Draws in lion, leopard, hyena and cheetah. Be ready', cost: 700, once: true, lures: ['lion', 'leopard', 'hyena', 'cheetah'] },
  biggame: { name: 'Big Game Call', about: 'Draws in buffalo, elephant, rhino and hippo. Be ready', cost: 1100, once: true, lures: ['buffalo', 'elephant', 'rhino', 'hippo'] },
  glass: { name: '12x binoculars', about: 'Twice the zoom of your standard pair', cost: 800, once: true },
  ranger: { name: 'Rangefinder', about: 'Shows distance in every scope and binoculars', cost: 500, once: true }
};
export const CALLS = ['grunt', 'distress', 'biggame'];

export const MEDALS = [['Diamond', 93, 2.6], ['Gold', 78, 1.8], ['Silver', 55, 1.25], ['Bronze', 0, .8]];
export const medalOf = score => MEDALS.find(m => score >= m[1]);

/** What a harvest is worth. Returns the pay, experience, reputation and a list of reasons. */
export function appraise(a, k, prog) {
  const s = SPECIES[a.kind], t = a.trophy, [medal, , mult] = medalOf(t.score), notes = [], allowed = tierOf(a.kind) <= prog.p.permit, excused = k.defence || a.herd.ford || a.rogue;
  let integrity = k.by !== 'hunter' ? 0 : 100;
  if (integrity) {
    if (!k.vital) { integrity -= 35; notes.push(['No vital organ hit', -35]); } if (k.shots > 1) { const n = Math.min(30, (k.shots - 1) * 8); integrity -= n; notes.push([`${k.shots} shots`, -n]); }
    if (k.pen < s.hide) { integrity -= 30; notes.push(['Bullet too light for this animal', -30]); } if (k.time > 20) { const n = Math.min(25, Math.round((k.time - 20) / 4) + 5); integrity -= n; notes.push([`Took ${Math.round(k.time)} seconds to die`, -n]); }
    integrity = Math.max(5, integrity);
  } else notes.push([k.by === 'guide' ? 'Shot by your guide' : k.by === 'truck' ? 'Hit by the truck' : 'Killed by the explosion', -100]);
  const clean = integrity >= 70, rare = t.coat ? 2.5 : 1, quick = k.by === 'hunter' && k.time < 2 ? .15 : 0, far = k.dist > 100 ? Math.min(.5, (k.dist - 100) / 400) : 0, vital = k.vital ? prog.rank('vital') * .1 : 0;
  let pay = Math.round(s.pts * 1.1 * mult * rare * (.25 + .75 * integrity / 100) * (1 + quick + far + vital)), xp = Math.round(s.pts * .5 * (.3 + .7 * integrity / 100)), rep = clean ? 3 + tierOf(a.kind) * 2 + (medal === 'Gold' ? 4 : medal === 'Diamond' ? 10 : 0) : integrity >= 40 ? 1 : -4;
  if (!allowed && !excused) { rep = -12 * tierOf(a.kind); pay = -Math.round(s.pts * .5); xp = 0; notes.push([`No ${PERMITS[tierOf(a.kind) - 1].name}`, 0]); }
  else if (excused && !allowed) notes.push([a.herd.ford ? 'Crossing control, no permit needed' : a.rogue ? 'Contract animal, no permit needed' : 'Self-defence, no permit needed', 0]);
  return { medal, integrity, clean, pay, xp, rep, notes, allowed: allowed || excused, quick, far };
}
