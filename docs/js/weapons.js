/** zooms: scope magnifications; guns without them aim over the shoulder at `fov`. from: level that unlocks the gun in the shop. */
export const WEAPONS = {
  rifle: { name: 'Hunting rifle', cal: '.308', mag: 5, wait: 1, hurt: 110, head: 300, reload: 1.9, kick: .035, fov: 34, zooms: [4], bolt: true, spread: .012, range: 450, cost: 0, from: 1, about: 'Bolt-action all-rounder' },
  shotgun: { name: 'Pump shotgun', cal: '12ga', mag: 6, wait: .8, hurt: 26, head: 40, pellets: 9, reload: 2.2, kick: .05, fov: 42, zooms: [], bolt: true, spread: .034, range: 70, cost: 2400, from: 3, about: 'Devastating up close' },
  ak: { name: 'AK-74', cal: '5.45', mag: 30, wait: .11, hurt: 40, head: 130, reload: 1.9, kick: .014, fov: 38, zooms: [], auto: true, spread: .02, range: 260, cost: 3200, from: 4, about: 'Automatic, hits hard, kicks more' },
  ar15: { name: 'AR-15', cal: '5.56', mag: 30, wait: .1, hurt: 36, head: 120, reload: 1.7, kick: .01, fov: 36, zooms: [], auto: true, spread: .014, range: 300, cost: 3800, from: 5, about: 'Automatic, fast and steady' },
  double: { name: 'Double rifle', cal: '.470', mag: 2, wait: .35, hurt: 340, head: 800, reload: 2.4, kick: .07, fov: 38, zooms: [], spread: .012, range: 260, cost: 6500, from: 7, about: 'Two huge shots for elephant and rhino' },
  dmr: { name: 'Marksman rifle', cal: '.308', mag: 10, wait: .28, hurt: 95, head: 280, reload: 2, kick: .024, fov: 34, zooms: [4, 8], spread: .012, range: 450, cost: 8000, from: 9, about: 'Fast follow-up shots at long range' },
  sniper: { name: 'Sniper rifle', cal: '.338', mag: 5, wait: 1.25, hurt: 260, head: 900, reload: 2.4, kick: .05, fov: 34, zooms: [6, 10, 16], bolt: true, spread: .016, range: 450, cost: 13000, from: 12, about: 'Longest scope, one-shot power' }
};
/** Parts bought once per gun. Each gun carries one part per slot. */
export const MODS = {
  sight: { slot: 'scope', name: '2x combat sight', about: 'Quick, clear aim at close range', cost: 400, from: 2, zooms: () => [2], fits: ['shotgun', 'ak', 'ar15', 'double'] },
  mid: { slot: 'scope', name: '4x to 8x hunting scope', about: 'Two zoom levels', cost: 1100, from: 3, zooms: () => [4, 8], fits: ['rifle', 'ak', 'ar15', 'double'] },
  long: { slot: 'scope', name: 'Long-range scope', about: 'Reaches the farthest targets', cost: 2200, from: 5, zooms: k => k === 'sniper' ? [8, 16, 24] : k === 'dmr' ? [4, 8, 16] : [4, 8, 12], fits: ['rifle', 'ak', 'ar15', 'dmr', 'sniper'] },
  heat: { slot: 'scope', name: 'Thermal scope', about: 'Animals and poachers glow white, so they are easy to spot', cost: 6000, from: 9, zooms: () => [3, 8], fits: ['rifle', 'ak', 'ar15', 'dmr', 'sniper'] },
  quiet: { slot: 'muzzle', name: 'Suppressor', about: 'Shots scare animals within 28 m instead of 95 m', cost: 1600, from: 4, fits: ['rifle', 'shotgun', 'ak', 'ar15', 'dmr', 'sniper'] },
  brake: { slot: 'muzzle', name: 'Muzzle brake', about: '45% less recoil, but shots carry a third further', cost: 900, from: 4, fits: ['rifle', 'ak', 'ar15', 'double', 'dmr', 'sniper'] },
  bipod: { slot: 'rest', name: 'Bipod', about: '70% less sway and half the recoil while lying down', cost: 1200, from: 5, fits: ['rifle', 'ar15', 'dmr', 'sniper'] }
};
export const SLOTS = { scope: 'Scope', muzzle: 'Muzzle', rest: 'Rest' }, ZEROS = [50, 100, 200, 300];
export const modsFor = k => Object.keys(MODS).filter(m => !MODS[m].fits || MODS[m].fits.includes(k));
export const UPGRADES = {
  mate: { name: 'Safari guide', about: 'Follows, holds, spots game and covers you on command. Rides in the truck and shoots poachers and attacking animals', cost: 2500, from: 4 },
  armor: { name: 'Body armor', about: 'All attacks hurt you 25% less', cost: 3000, from: 5 }
};
/** Guns the gang carries, by how many gangs have been beaten so far. They drop what they carry. */
export const LOADOUTS = [
  ['ak', 'shotgun', 'ak', 'ak', 'ak', 'shotgun'],
  ['ak', 'dmr', 'shotgun', 'ar15', 'ak', 'ak'],
  ['ak', 'double', 'dmr', 'ar15', 'shotgun', 'sniper'],
  ['ak', 'sniper', 'dmr', 'double', 'ar15', 'shotgun']
];
/** How gunmen use each gun. */
export const TACTICS = { ak: { range: 13, burst: 3, rest: 1.3, dmg: 5, aim: 1 }, ar15: { range: 16, burst: 3, rest: 1.2, dmg: 5, aim: 1.05 }, shotgun: { range: 8, burst: 1, rest: 1.7, dmg: 11, aim: .8 }, double: { range: 17, burst: 1, rest: 2.6, dmg: 14, aim: .8 }, dmr: { range: 26, burst: 1, rest: 1.9, dmg: 9, aim: 1.15 }, sniper: { range: 34, burst: 1, rest: 3, dmg: 15, aim: 1.2 } };
