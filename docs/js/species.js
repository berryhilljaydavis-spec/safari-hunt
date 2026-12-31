import { THICKETS } from './world.js?v=4';

/** fear: runs from hunters. aggro: attacks on sight within this range. charge: attacks when crowded or wounded. */
export const SPECIES = {
  impala: { name: 'Impala', pts: 50, hp: 60, walk: 1.2, run: 13, fear: 26 },
  zebra: { name: 'Zebra', pts: 60, hp: 110, walk: 1.3, run: 13, fear: 24 },
  wildebeest: { name: 'Wildebeest', pts: 60, hp: 120, walk: 1.2, run: 12, fear: 24 },
  warthog: { name: 'Warthog', pts: 70, hp: 80, walk: 1.2, run: 10, fear: 20 },
  baboon: { name: 'Baboon', pts: 90, hp: 70, walk: 1.3, run: 9.5, fear: 15 },
  ostrich: { name: 'Ostrich', pts: 80, hp: 80, walk: 1.5, run: 15, fear: 28 },
  giraffe: { name: 'Giraffe', pts: 100, hp: 240, walk: 1.5, run: 11, fear: 22 },
  kudu: { name: 'Kudu', pts: 120, hp: 120, walk: 1.2, run: 13, fear: 32 },
  hyena: { name: 'Hyena', pts: 120, hp: 90, walk: 1.5, run: 9.6, aggro: 30, dmg: 8, reach: 1.7, danger: 'Hyena pack' },
  buffalo: { name: 'Buffalo', pts: 200, hp: 300, walk: 1.1, run: 10, charge: 13, dmg: 28, reach: 2.4, ram: 7, danger: 'Buffalo' },
  crocodile: { name: 'Crocodile', pts: 220, hp: 170, walk: .8, run: 9.5, aggro: 17, dmg: 34, reach: 2.6, danger: 'Crocodile' },
  hippo: { name: 'Hippo', pts: 220, hp: 340, walk: .9, run: 8.5, charge: 13, dmg: 38, reach: 2.7, ram: 8, danger: 'Hippo' },
  cheetah: { name: 'Cheetah', pts: 250, hp: 90, walk: 1.5, run: 18, fear: 34 },
  lion: { name: 'Lion', pts: 300, hp: 190, walk: 1.2, run: 10.5, aggro: 28, dmg: 17, reach: 2, danger: 'Lion pride' },
  leopard: { name: 'Leopard', pts: 300, hp: 120, walk: 1.3, run: 11, aggro: 15, dmg: 18, reach: 1.8, danger: 'Leopard', stalk: true },
  rhino: { name: 'Rhino', pts: 350, hp: 420, walk: 1, run: 11, charge: 18, dmg: 40, reach: 2.9, ram: 12, danger: 'Rhino' },
  elephant: { name: 'Elephant', pts: 400, hp: 560, walk: 1.2, run: 9.5, charge: 16, dmg: 48, reach: 3.6, ram: 14, danger: 'Elephant' }
};
export const HERDS = [
  ['impala', 11, -45, 55, 14], ['zebra', 9, 45, -45, 14], ['wildebeest', 12, -30, -110, 18], ['giraffe', 5, -95, 15, 16], ['warthog', 4, 38, 42, 6],
  ['elephant', 5, -150, -80, 15], ['buffalo', 9, 30, 150, 14], ['lion', 5, -120, 110, 9], ['hyena', 6, 25, -190, 8], ['ostrich', 5, -200, 30, 12],
  ['kudu', 5, -80, -190, 12], ['rhino', 2, -210, -170, 9], ['cheetah', 3, -190, 180, 7], ['hippo', 4, 'r', -70, 7], ['hippo', 4, 'r', 130, 7],
  ['lion', 4, 200, -40, 9], ['zebra', 8, 210, 80, 16], ['hyena', 6, 220, 170, 8], ['impala', 10, 190, -150, 15], ['elephant', 3, 240, 30, 12], ['rhino', 1, 230, -190, 5], ['wildebeest', 9, 140, 250, 14], ['giraffe', 4, 250, -100, 12],
  ...THICKETS.flatMap((t, i) => [['baboon', 8 + i % 3 * 2, t.x + t.r * .4, t.z - t.r * .3, 11], ['leopard', i % 2 ? 2 : 1, t.x - t.r * .35, t.z + t.r * .3, 9]]),
  ...[-230, -160, -110, -30, 5, 45, 85, 180, 240].map(z => ['crocodile', 1, 'r', z, 9])
];
