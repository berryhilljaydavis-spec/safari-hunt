import { THICKETS, FORDS } from './world.js?v=6';

/** hide: penetration class needed to reach the vitals. nose: metres it can smell you downwind. wary: how sharp its eyes and ears are.
 * fear: runs from hunters. aggro: attacks on sight within this range. charge: attacks when crowded or wounded. */
export const SPECIES = {
  impala: { name: 'Impala', hide: 1, nose: 60, wary: 1, kg: [40, 76], track: 'hoof', home: 'Open plains near water', habit: 'Herds bolt together. Approach upwind and low.', pts: 50, hp: 60, walk: 1.2, run: 13, fear: 26 },
  zebra: { name: 'Zebra', hide: 2, nose: 65, wary: 1, kg: [220, 340], track: 'hoof', home: 'Open plains', habit: 'Alert herds with good eyes. Stop when they look up.', pts: 60, hp: 110, walk: 1.3, run: 13, fear: 24 },
  wildebeest: { name: 'Wildebeest', hide: 2, nose: 60, wary: 1, kg: [170, 270], track: 'hoof', home: 'Open plains', habit: 'Large herds that run hard when one is hit.', pts: 60, hp: 120, walk: 1.2, run: 12, fear: 24 },
  warthog: { name: 'Warthog', hide: 1, nose: 70, wary: 0.9, kg: [50, 120], track: 'hoof', home: 'Grass near burrows', habit: 'Poor eyes, sharp nose.', pts: 70, hp: 80, walk: 1.2, run: 10, fear: 20 },
  baboon: { name: 'Baboon', hide: 1, nose: 35, wary: 1.2, kg: [15, 40], track: 'paw', home: 'Thick bush', habit: 'Troops bark to warn every animal nearby.', pts: 90, hp: 70, walk: 1.3, run: 9.5, fear: 15 },
  ostrich: { name: 'Ostrich', hide: 1, nose: 20, wary: 1.3, kg: [95, 145], track: 'paw', home: 'Dry plains', habit: 'Sees you from far off but barely smells you.', pts: 80, hp: 80, walk: 1.5, run: 15, fear: 28 },
  giraffe: { name: 'Giraffe', hide: 3, nose: 45, wary: 1.3, kg: [800, 1900], track: 'hoof', home: 'Acacia plains over the river', habit: 'Its height lets it see over cover.', pts: 100, hp: 240, walk: 1.5, run: 11, fear: 22 },
  kudu: { name: 'Kudu', hide: 2, nose: 105, wary: 1.7, kg: [190, 310], track: 'hoof', home: 'Bush edges over the river', habit: 'Extremely wary. Hunt from downwind or use a call.', pts: 120, hp: 120, walk: 1.2, run: 13, fear: 32 },
  hyena: { name: 'Hyena', hide: 2, nose: 80, wary: 0.8, kg: [45, 80], track: 'paw', home: 'Plains, day and night', habit: 'Packs turn on you when you come close.', pts: 120, hp: 90, walk: 1.5, run: 9.6, aggro: 30, dmg: 8, reach: 1.7, danger: 'Hyena pack' },
  buffalo: { name: 'Buffalo', hide: 4, nose: 75, wary: 0.8, kg: [500, 900], track: 'hoof', home: 'Grass over the river', habit: 'A wounded bull circles back to ambush you.', pts: 200, hp: 300, walk: 1.1, run: 10, charge: 13, dmg: 28, reach: 2.4, ram: 7, danger: 'Buffalo' },
  crocodile: { name: 'Crocodile', hide: 3, nose: 15, wary: 0.6, kg: [220, 750], track: 'paw', home: 'River and crossings', habit: 'Waits under water and strikes near the bank.', pts: 220, hp: 170, walk: .8, run: 9.5, aggro: 17, dmg: 34, reach: 2.6, danger: 'Crocodile' },
  hippo: { name: 'Hippo', hide: 4, nose: 35, wary: 0.7, kg: [1300, 3200], track: 'round', home: 'River', habit: 'Guards the bank fiercely at dusk.', pts: 220, hp: 340, walk: .9, run: 8.5, charge: 13, dmg: 38, reach: 2.7, ram: 8, danger: 'Hippo' },
  cheetah: { name: 'Cheetah', hide: 1, nose: 90, wary: 1.7, kg: [35, 65], track: 'paw', home: 'Open plains over the river', habit: 'Extremely wary and very fast.', pts: 250, hp: 90, walk: 1.5, run: 18, fear: 34 },
  lion: { name: 'Lion', hide: 3, nose: 80, wary: 0.7, kg: [130, 240], track: 'paw', home: 'Plains on both sides of the river', habit: 'Prides spread out to flank you.', pts: 300, hp: 190, walk: 1.2, run: 10.5, aggro: 28, dmg: 17, reach: 2, danger: 'Lion pride' },
  leopard: { name: 'Leopard', hide: 2, nose: 80, wary: 0.9, kg: [40, 85], track: 'paw', home: 'Thick bush', habit: 'Stalks you silently from cover.', pts: 300, hp: 120, walk: 1.3, run: 11, aggro: 15, dmg: 18, reach: 1.8, danger: 'Leopard', stalk: true },
  rhino: { name: 'Rhino', hide: 5, nose: 90, wary: 0.6, kg: [900, 2300], track: 'round', home: 'Plains over the river', habit: 'Nearly blind, with a superb nose. Charges fast.', pts: 350, hp: 420, walk: 1, run: 11, charge: 18, dmg: 40, reach: 2.9, ram: 12, danger: 'Rhino' },
  elephant: { name: 'Elephant', hide: 5, nose: 110, wary: 0.8, kg: [2800, 6500], track: 'round', home: 'Plains over the river', habit: 'The matriarch bluffs first. Back away when she does.', pts: 400, hp: 560, walk: 1.2, run: 9.5, charge: 16, dmg: 48, reach: 3.6, ram: 14, danger: 'Elephant' }
};
/** [kind, count, x, z, spread]. Elephant, rhino, buffalo, giraffe, kudu and cheetah live only across the river from camp. */
export const HERDS = [
  ['impala', 11, -45, 55, 14], ['zebra', 9, 45, -45, 14], ['wildebeest', 12, -20, -130, 18], ['warthog', 4, 36, 40, 6], ['ostrich', 5, -200, 5, 12],
  ['lion', 5, -120, 118, 9], ['hyena', 6, 15, -200, 8], ['impala', 10, -170, -70, 15], ['zebra', 8, -120, -170, 15], ['wildebeest', 9, -8, 172, 13], ['warthog', 4, -150, 15, 7], ['hyena', 5, -215, -130, 8],
  ['elephant', 5, 185, 25, 14], ['elephant', 3, 255, -60, 11], ['buffalo', 9, 172, -70, 13], ['giraffe', 5, 225, 95, 14], ['giraffe', 4, 258, -5, 11], ['kudu', 5, 165, -135, 11], ['kudu', 5, 190, 105, 11],
  ['rhino', 2, 235, -125, 9], ['rhino', 1, 212, -20, 6], ['cheetah', 3, 235, 50, 7], ['lion', 5, 162, 66, 9], ['hyena', 6, 168, 128, 8], ['zebra', 8, 200, -45, 14], ['impala', 10, 150, -30, 12], ['wildebeest', 9, 165, 262, 13],
  ['hippo', 4, 'r', -92, 7], ['hippo', 4, 'r', 92, 7],
  ...THICKETS.flatMap((t, i) => [['baboon', 7 + i % 3, t.x + t.r * .45, t.z - t.r * .3, 13], ['baboon', 5, t.x - t.r * .1, t.z + t.r * .55, 9], ['leopard', 1, t.x - t.r * .4, t.z + t.r * .2, 10], ['leopard', i % 2 ? 2 : 1, t.x + t.r * .2, t.z - t.r * .5, 9]]),
  ...FORDS.map((f, i) => ['crocodile', 5 + i, 'r', f.z, 8, f]),
  ...[-275, -245, -215, -192, -138, -112, -68, -48, 12, 38, 62, 88, 118, 184, 210, 240, 270].map(z => ['crocodile', 1, 'r', z, 9])
];
