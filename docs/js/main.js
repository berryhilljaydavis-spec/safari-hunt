import * as THREE from '../lib/three.module.min.js';
import { buildWorld, loadFlora, ground, riverX, riverDist, riverBar, fordAt, FORDS, collide, boom, addCollider, cover, THICKETS, WATER, lerp, BOUND, blocked } from './world.js?v=6';
import { SUN, time, reach, peek, push as pressed, air, contactMaterial, loadScenery } from './materials.js?v=6';
import { loadAnimals, loadGear, models, progress } from './assets.js?v=6';
import { buildOstrich } from './ostrich.js?v=6';
import { createAnimals, turn } from './animals.js?v=6';
import { SPECIES } from './species.js?v=6';
import { buildHuman, buildTruck, buildGun, buildStall } from './actors.js?v=6';
import { WEAPONS, UPGRADES, MODS, SLOTS, modsFor, ZEROS } from './weapons.js?v=6';
import { createProgress, REWARDS, xpFor, MAX_LEVEL } from './progress.js?v=6';
import { gunPictures } from './pictures.js?v=6';
import { createPoachers } from './poachers.js?v=6';
import { createSidekick } from './sidekick.js?v=6';
import { createPost } from './post.js?v=6';
import { appraise, medalOf, tierOf, PERMITS, ITEMS, CALLS, ROUNDS } from './career.js?v=6';
import { trace as wound, penOf, injure, VITAL, ZONES, organsOf } from './anatomy.js?v=6';
import { wind, blow, makeBullet, advance, foresee, dropAt, createSigns, createVultures, presence, smells, heading } from './hunt.js?v=6';
import { createContracts } from './contracts.js?v=6';
import { createDay, clockText as hourText, phaseName } from './env.js?v=6';
import { createKillCam } from './killcam.js?v=6';
import { createPad } from './pad.js?v=6';
import { createStudio } from './trophy.js?v=6';
import { createPages, CAMP, BOOK } from './ui.js?v=6';
import { createEffects } from './effects.js?v=6';
import { sfx, slowSound, blaze, engine, gangEngine, surroundings, listen, hush, preload, audioState, unlock, toggleMute, isMuted, suspend } from './audio.js?v=6';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), V = THREE.Vector3;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#d9c9ab', 60, 460);
const camera = new THREE.PerspectiveCamera(60, 1, .15, 1000);
const hemi = new THREE.HemisphereLight('#c9dcf2', '#a08a66', 2.1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2bd', 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 190 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .06;
scene.add(sun, sun.target);

progress.on = k => { $('go').textContent = `Loading ${Math.round(k * 100)}%`; };
try {
  const [hair] = await Promise.all([loadAnimals([...Object.keys(SPECIES), 'lioness']), loadGear(), loadScenery(), loadFlora()]); models.ostrich = buildOstrich(hair);
} catch (e) { console.error(e); $('go').textContent = 'Loading failed. Tap to retry'; $('go').disabled = false; $('go').onclick = () => location.reload(); throw e; }
const world = buildWorld(scene), animals = createAnimals(scene), hunter = buildHuman('hunter', ['rifle']), truck = buildTruck();
const raid = createPoachers(scene), mate = createSidekick(scene), fx = createEffects(scene); scene.add(hunter.root, truck.root);
const STALL = { x: -3.6, z: 7.6 }, stall = buildStall(); stall.position.set(STALL.x, ground(STALL.x, STALL.z), STALL.z); stall.rotation.y = 2.75; scene.add(stall); addCollider(STALL.x, STALL.z, 1.3);
{ // Ambient reflections come from the same sky the player sees.
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), floor = new THREE.Mesh(new THREE.CircleGeometry(650, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8a6a3e' })); floor.position.y = -20;
  s.add(world.sky, floor); scene.environment = pm.fromScene(s, 0, 1, 900).texture; scene.environmentIntensity = .7; scene.add(world.sky); pm.dispose();
}
const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), contactMaterial(), animals.all.length + 10); blobs.frustumCulled = false; scene.add(blobs);
const slot = new THREE.Object3D(), upv = new THREE.Vector3(0, 1, 0), tn = new THREE.Vector3(), spinQ = new THREE.Quaternion();
/** Soft contact shadows under everything that moves. */
function contact() {
  let n = 0; const put = (x, z, yaw, w, l) => { tn.set(ground(x - .7, z) - ground(x + .7, z), 1.4, ground(x, z - .7) - ground(x, z + .7)).normalize(); slot.position.set(x, ground(x, z) + .045, z); slot.quaternion.setFromUnitVectors(upv, tn).multiply(spinQ.setFromAxisAngle(upv, yaw)); slot.scale.set(w, 1, l); slot.updateMatrix(); blobs.setMatrixAt(n++, slot.matrix); };
  for (const a of animals.all) if (a.root.visible && a.p.distanceToSquared(camera.position) < 14400 && !(a.kind === 'crocodile' && a.p.y < WATER)) put(a.p.x, a.p.z, a.yaw, a.radius * 1.3 * a.scale, a.length * .5 * a.scale);
  put(car.p.x, car.p.z, car.yaw, 1.45, 2.7); if (!game.driving) put(man.p.x, man.p.z, 0, .5, .5); if (raid.truck.root.visible) put(raid.car.p.x, raid.car.p.z, raid.car.yaw, 1.4, 2.8); for (const g of raid.gang) if (g.on && !g.aboard) put(g.p.x, g.p.z, 0, .5, .5); if (mate.on && !mate.aboard) put(mate.p.x, mate.p.z, 0, .5, .5); blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
}
let dustT = 0;
/** Dust from wheels and hooves, smoke from a damaged truck, and the camp fire. */
function trails(dt) {
  if ((dustT -= dt) > 0) return; dustT = .05; const v = Math.abs(car.v), F = game.focus, wheel = (c, a) => { for (const s of [.8, -.8]) { const x = c.p.x - Math.sin(c.yaw) * 1.6 + Math.cos(c.yaw) * s, z = c.p.z - Math.cos(c.yaw) * 1.6 - Math.sin(c.yaw) * s; if (riverDist(x, z) < 11) fx.splash(x, z, 1.2); else fx.dust(x, z, 1 + a * .07, Math.min(.34, a * .016)); } };
  if (game.driving && v > 4) wheel(car, v); if (raid.truck.root.visible && Math.abs(raid.car.v) > 4) wheel(raid.car, Math.abs(raid.car.v));
  if (!game.driving && man.speed > 1 && riverDist(man.p.x, man.p.z) < 9 && Math.random() < .3) fx.splash(man.p.x, man.p.z, .7); else if (!game.driving && man.speed > 5 && Math.random() < .16) fx.dust(man.p.x, man.p.z, .35, .16);
  for (const a of animals.all) if (a.speed > 6 && !a.dead && a.p.distanceToSquared(camera.position) < 3600) { if (a.kind === 'crocodile' && riverDist(a.p.x, a.p.z) < 11) { if (Math.random() < .3) fx.splash(a.p.x, a.p.z, .9); } else if (Math.random() < .16) fx.dust(a.p.x, a.p.z, .6, .22); }
  let near = Math.hypot(F.x - fire.x, F.z - fire.z); if (near < 90) fx.burn(fire.x + (Math.random() - .5) * .3, ground(fire.x, fire.z) + .25, fire.z + (Math.random() - .5) * .3, .55);
  if (raid.truck.root.visible) { const c = raid.car, s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = c.p.x + s * 1.7, z = c.p.z + k * 1.7, y = c.p.y + 1.1, d = Math.hypot(F.x - x, F.z - z), left = raid.hp / raid.full; if (d < 260) { if (raid.wrecked) { fx.burn(x - s * 1.5, y - .3, z - k * 1.5, 1.5, 1); fx.burn(x, y - .2, z, 1, 1); near = Math.min(near, d * .6); } else if (raid.fuse) { fx.burn(x, y, z, .9, 1); near = Math.min(near, d); } else if (left < .65 && Math.random() < 1 - left) fx.smoke(x, y, z, .8, left < .45 ? 1 : 0); } }
  blaze(near);
}

const man = { p: hunter.root.position, yaw: 0, speed: 0, phase: 0, hp: 100, max: 100, calm: 0, y: 0, vx: 0, vz: 0, turn: 0 };
const car = { p: truck.root.position, yaw: 0, v: 0, steer: 0, spin: 0, vy: 0, y: 0, pitch: 0, roll: 0 };
const cam = { yaw: 0, pitch: .1, dist: 4, fov: 60, idle: 9, shake: 0, kick: 0, side: 0 };
const RAID = 7, RANGE = 14;
const prog = createProgress(store, (kind, title, text) => toast(kind, title, text)), P0 = prog.p;
const gun = { kind: 'rifle', mags: {}, wait: 0, reload: 0, aim: false, fire: false, tap: false, zoom: 0, scoped: false, loan: null, before: null, get spec() { return WEAPONS[gun.kind]; }, get zooms() { return prog.zooms(gun.kind); }, get ammo() { return gun.mags[gun.kind] ?? gun.spec.mag; }, set ammo(n) { gun.mags[gun.kind] = n; } };
const input = { x: 0, y: 0, keys: {} };
let mode = 'menu', score = 0, kills = 0, bag = new Map(), best = +store.get('safari-best') || 0, clock = 0;

/** The hunter's own state beyond health: how he stands, how tired he is and what is fixed for the moment. */
const body = { stance: 0, breath: 100, winded: 0, hold: false, bleed: 0, scentT: 0, senseT: 0, glass: false };
const fire = { x: -6.5, z: 4 }, day = createDay({ scene, renderer, sun, sky: hemi, truck, hunter, fire }), film = createKillCam(scene), pad = createPad(), studio = createStudio(renderer);
const env = { get hour() { return day.hour; }, set hour(h) { day.hour = h; }, get night() { return air.uNight.value; }, get dusk() { return day.hour > 17.6 && day.hour < 20; } }, signs = createSigns(scene, () => clock), vultures = createVultures(scene), board = createContracts(prog, () => env.hour, (k, t, x) => toast(k, t, x)), bullets = [];
const gaze = new V();
const game = {
  seen: 1, loud: 0, get dusk() { return env.dusk; }, cover: p => cover(p.x, p.z), facing: p => { camera.getWorldDirection(gaze); const x = p.x - camera.position.x, z = p.z - camera.position.z, d = Math.hypot(x, z) || 1; return (x * gaze.x + z * gaze.z) / d; },
  smell: (a, dx, dz, d) => smells(a, dx, dz, d, (1 - .15 * prog.rank('scent')) * (body.scentT > 0 ? .4 : 1)), winded(a) { if (clock > (game.windT || 0) && !body.camp) { game.windT = clock + 20; say(`The ${a.spec.name.toLowerCase()} caught your scent. The wind is blowing ${heading(wind.a)}`, 'bad'); } },
  bluff(a) { sfx.call('elephant', a.p, 1.4); say('Mock charge. Back away slowly', 'bad'); cam.shake = .3; },
  sign(a) { const life = 260 * (1 + .5 * prog.rank('trail')); if (a.bleed > .4) signs.put(a.p.x + (Math.random() - .5) * .3, a.p.z + (Math.random() - .5) * .3, Math.random() * 6, 'blood', .16 + Math.min(.5, a.bleed * .05), life, a); signs.put(a.p.x, a.p.z, a.yaw, a.spec.track, Math.min(.5, .12 + a.length * .05), life, a); },
  died(a, by) { fell(a, by); },
  driving: false, speed: 0, zoom: 0, over: true, focus: man.p,
  hurt(n, a) {
    if (mode !== 'play' || clock - bitten < .4) return; bitten = clock; if (prog.has('armor')) n *= .75; man.hp -= n; man.calm = 7; if (n > 9 && Math.random() < .45 && !game.driving) { if (!body.bleed) say('You are bleeding. Use a bandage', 'bad'); body.bleed = Math.min(3, body.bleed + 1); } cam.shake = .5; pad.rumble(1, 260); sfx.hurt(); $('hurt').style.opacity = 1; setTimeout(() => $('hurt').style.opacity = 0, 140);
    if (man.hp <= 0) end(a);
  },
  ramTruck(n, a) { sfx.crash(); cam.shake = .6; const dx = car.p.x - a.p.x, dz = car.p.z - a.p.z, d = Math.hypot(dx, dz) || 1; car.p.x += dx / d * .9; car.p.z += dz / d * .9; car.v *= .3; P0.truck = Math.max(0, P0.truck - n); man.hp = Math.max(5, man.hp - n); man.calm = 6; say(`${a.spec.name} rammed the truck`, 'bad'); },
  shot(n) { if (game.driving) { sfx.clang(); n *= .5; } game.hurt(n, POACHER); },
  miss(p) { if (Math.random() < .5) { p.y = ground(p.x, p.z); fx.strike(p, 'earth'); sfx.dirt(p); } }, mate,
  mateDown(down) { say(down ? 'Guide down. He will be back up in 20 seconds' : 'Your guide is back up', down ? 'bad' : 'good'); },
  mateHit(foe, at) {
    fx.strike(at, 'blood'); sfx.hit(at); const who = foe.who, dead = who.spec ? who.damage(34, 'guide', game) : who.damage(26); if (!dead) return; sfx.fell(at, 1);
    if (who.spec) say(`Your guide shot a ${who.spec.name.toLowerCase()}`, 'good'); else foeDown(at, 100, 'Guide got a poacher');
  },
  /** An exploding truck hurts everything within 10 m. */
  blast(p) {
    fx.boom(p); sfx.boom(p); const near = q => Math.max(0, 1 - Math.hypot(q.x - p.x, q.z - p.z) / 10), at = new V(); cam.shake = Math.max(cam.shake, 2.2 * Math.max(0, 1 - game.focus.distanceTo(p) / 70)); P0.stats.trucks++; award(150, 60); say('Truck destroyed +150', 'good');
    for (const g of raid.alive) { g.where(at); const k = g.aboard ? 1 : near(at); if (k && g.damage(320 * k, true)) foeDown(at, 150, 'Poacher blown up'); }
    for (const a of animals.all) if (!a.dead) { const k = near(a.p); if (k) a.damage(500 * k, 'blast', game); } const k = near(game.focus); if (k) game.hurt(75 * k * (game.driving ? .5 : 1), POACHER); if (mate.on) { mate.where(at); mate.hurt(90 * near(at), game); } animals.noise(p, null, game, 170); prog.check();
  },
  dropped(kind, p) { drop(kind, p); },
  raidOver(won) {
    document.body.classList.remove('raid'); const back = gun.before; gun.before = null;
    if (won) { award(350, 200); board.event('gang'); prog.honour(10); man.hp = Math.min(man.max, man.hp + 40); say('Poachers defeated +350. Collect their guns', 'good'); sfx.coins(); P0.stats.raids++; prog.check(); } else say('You lost the poachers', 'good');
    gun.loan = null; if (!prog.owns(gun.kind)) equip(back || 'rifle'); hud();
  },
  warn(a) { if (warned > 0) return; warned = 6; say(`${a.spec.danger} nearby`, 'bad'); sfx.call(a.kind, a.p); },
  attacked(a) { warned = 5; say(a.herd.pack() ? `${a.spec.danger} attacking` : `${a.spec.name} attacking`, 'bad'); sfx.call(a.kind, a.p, 1.2); }
};
const POACHER = { spec: { name: 'Poacher' } };
let warned = 0, bitten = -9, raidT = 0;
const dressGun = () => hunter.dress(prog.fitted(gun.kind, 'scope'), prog.fitted(gun.kind, 'muzzle'));
function equip(k) {
  if (gun.kind === k && hunter.kind === k) return; if (prog.owns(gun.kind) && prog.owns(k) && gun.kind !== k) P0.last = gun.kind;
  gun.kind = k; gun.reload = 0; gun.wait = .4; gun.zoom = 0; aim(false); hunter.hold(k); dressGun(); sfx.handle(); if (prog.owns(k)) { P0.gun = k; prog.save(); } hud();
}
const spare = () => gun.loan && gun.kind !== gun.loan ? gun.loan : P0.last && P0.last !== gun.kind ? P0.last : P0.guns.find(k => k !== gun.kind);
function swap() { const k = spare(); if (k && mode === 'play' && !game.driving) equip(k); }
function startRaid() {
  raid.start(game.focus, P0.stats.raids); document.body.classList.add('raid'); const loan = !prog.owns('ar15'); gun.loan = loan ? 'ar15' : null;
  if (!gun.spec.auto) { gun.before = gun.kind; gun.lent = 90; equip('ar15'); gun.ammo = 30; } else gun.lent = 90;
  say(game.driving ? 'Poachers! Get out and fight, or drive away' : loan ? 'Poachers! Here is an AR-15. Hold Fire' : `Poachers! ${gun.spec.name} ready`, 'bad'); sfx.horn(raid.car.p); hud();
}
/** Points earned count towards this hunt's score and the balance spent at camp. */
function award(points, xp = 0) { score += points; prog.gain(points, xp); const m = prog.maxHp; if (m > man.max) { man.hp += m - man.max; man.max = m; } }

// Guns on the ground
const drops = [], ringMat = new THREE.MeshBasicMaterial({ color: '#ffd873', transparent: true, opacity: .8, depthWrite: false, fog: false }), ringGeo = new THREE.RingGeometry(.5, .6, 32).rotateX(-Math.PI / 2), beamGeo = new THREE.CylinderGeometry(.05, .05, 5, 8, 1, true).translate(0, 2.5, 0), beamMat = new THREE.MeshBasicMaterial({ color: '#ffd873', transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
function drop(kind, p) { const root = new THREE.Group(), g = buildGun(kind); g.position.y = .75; root.add(g, new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(beamGeo, beamMat)); root.children[1].position.y = .12; root.position.set(p.x, ground(p.x, p.z), p.z); scene.add(root); drops.push({ kind, root, g, t: 150 }); if (drops.length > 12) clearDrop(0); }
function clearDrop(i) { scene.remove(drops[i].root); drops.splice(i, 1); }
function moveDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i], p = d.root.position; d.g.rotation.y += dt * 1.4; d.g.position.y = .75 + Math.sin(clock * 2.5 + i) * .06; if ((d.t -= dt) < 0) { clearDrop(i); continue; }
    if (mode !== 'play' || game.driving || Math.hypot(p.x - man.p.x, p.z - man.p.z) > 1.7) continue;
    const w = WEAPONS[d.kind]; clearDrop(i); sfx.handle();
    if (prog.owns(d.kind)) { const pts = Math.max(75, Math.round(w.cost * .1)); award(pts); say(`Sold spare ${w.name} +${pts}`, 'good'); }
    else { prog.addGun(d.kind); toast('gun', w.name, `${w.about}. Added to your guns`); if (gun.loan === d.kind) gun.loan = null; }
    hud();
  }
}

function reset() {
  score = kills = 0; bag = new Map(); field.length = bullets.length = 0; signs.clear(); Object.assign(body, { stance: 0, breath: 100, winded: 0, hold: false, bleed: 0, scentT: 0, senseT: 0, glass: false, camp: true, callT: 0, lastSense: 0 }); stance(0); day.hour = P0.hour; day.lamp = false; film.stop(); setRogue(); man.max = prog.maxHp; man.hp = man.max; man.calm = man.vx = man.vz = man.speed = 0; raid.reset(); while (drops.length) clearDrop(0); raidT = 0; document.body.classList.remove('raid'); gun.mags = {}; gun.loan = gun.before = null; gun.kind = P0.gun; gun.zoom = 0; hunter.hold(gun.kind); dressGun(); focusEnd(); focus.left = focus.cool = 0; focusLabel(); gun.reload = gun.wait = 0; aim(false);
  car.p.set(2, 0, 2); car.yaw = -.5; car.v = 0; car.y = ground(2, 2); man.p.set(-1.5, 0, -1); man.yaw = cam.yaw = -.5; cam.pitch = .1;
  hunter.body.rotation.set(0, 0, 0); hunter.body.position.y = 0; animals.reset(); setDriving(false, true); mate.reset(prog.has('mate'), man.p); hud();
}
function start() { unlock(); reset(); mode = 'play'; game.over = false; document.body.className = 'play'; say(P0.stats.kills ? 'Welcome back. The camp shop is open' : 'Big game lives across the river. Clear a crossing to reach it'); }
function end(a) {
  mode = 'over'; game.over = true; aim(false); focusEnd(); bullets.length = 0; const lost = field.length, fee = Math.min(500, Math.round(P0.points * .1)); field.length = 0; P0.points -= fee; P0.hour = env.hour; prog.save(); man.hp = 0; stopInput(); if (score > best) { best = score; store.set('safari-best', best); }
  setTimeout(() => {
    $('title').textContent = a.spec.name === 'Blood loss' ? 'You bled out' : `Killed by a ${a.spec.name.toLowerCase()}`; $('sub').textContent = `Camp rescue cost ${fee} points${lost ? ` and you lost ${lost} ${lost === 1 ? 'trophy' : 'trophies'} from your field bag` : ''}. You keep your guns, level ${prog.level}, permits and records.`;
    $('how').hidden = true; $('go').textContent = 'Hunt again'; document.body.className = 'menu';
  }, 1500);
}
let sayT;
function say(t, cls = '') { const m = $('msg'); m.textContent = t; m.className = `on ${cls}`; clearTimeout(sayT); sayT = setTimeout(() => m.className = cls, 2800); }
function hud() {
  $('score').textContent = P0.points.toLocaleString('en'); $('lv').textContent = prog.level; $('xp').style.transform = `scaleX(${prog.step})`; { const k = spare(); $('swap').hidden = !k; if (k) $('swap').textContent = `Swap to ${WEAPONS[k].name}`; } $('species').textContent = field.length ? `Log, ${field.length} in bag` : 'Log'; $('hp').style.transform = `scaleX(${clamp(man.hp / man.max, 0, 1)})`; $('hpbar').classList.toggle('low', man.hp < man.max * .35);
  $('ammo').textContent = gun.reload > 0 ? 'Reloading' : `${gun.ammo} / ${spareRounds()} ${ROUNDS[prog.round(gun.kind)].name}`;
}
function aim(on) {
  gun.aim = on && !game.driving && mode === 'play'; $('aim').classList.toggle('on', gun.aim); document.body.classList.toggle('aiming', gun.aim); if (!gun.aim) { gun.scoped = body.hold = false; $('sense').firstElementChild.textContent = 'Sense'; cam.pull = null; document.body.classList.remove('scoped'); }
  $('zoom').hidden = !(gun.aim && gun.zooms.length > 1); $('zoom').textContent = `${gun.zooms[gun.zoom] || 1}x`; if (gun.aim && P0.assist && !matchMedia('(pointer:fine)').matches) settle();
}
function nextZoom(d = 1) { const n = gun.zooms.length; if (!gun.aim || n < 2) return; gun.zoom = (gun.zoom + d + n) % n; $('zoom').textContent = `${gun.zooms[gun.zoom]}x`; sfx.click(); }
/** Touch aim assist: raising the gun eases the sights onto a target that is already almost centred. */
const mark = new V();
function settle() {
  let best = null; const wide = gun.zooms.length ? 0 : .55, ox = man.p.x - Math.cos(cam.yaw) * wide, oz = man.p.z + Math.sin(cam.yaw) * wide, oy = man.p.y + 1.62;
  const test = (x, y, z, near) => { const dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz); if (d < 2 || d > near) return; const yaw = turn(0, Math.atan2(dx, dz) - cam.yaw, 9), pitch = -Math.atan2(y - oy, d) - cam.pitch, e = Math.hypot(yaw, pitch); if (e < .13 && (!best || e < best.e)) best = { yaw, pitch, e }; };
  for (const a of animals.all) if (!a.dead && a.root.visible) test(a.p.x, a.p.y + a.model.body[0] * a.scale, a.p.z, 230); for (const g of raid.alive) if (!g.sit) { g.where(mark); test(mark.x, mark.y + 1.25, mark.z, 120); }
  cam.pull = best && { yaw: best.yaw, pitch: best.pitch, t: 0 };
}

function setDriving(on, quiet) {
  if (!on && !quiet) {
    const s = Math.cos(car.yaw), c = -Math.sin(car.yaw); man.p.set(car.p.x + s * 1.9, 0, car.p.z + c * 1.9); collide(man.p, .35); man.yaw = car.yaw; car.v = 0;
  }
  game.driving = on; aim(false); gun.fire = gun.tap = false; game.focus = on ? car.p : man.p; document.body.classList.toggle('driving', on);
  if (on) { truck.tilt.add(hunter.root); hunter.root.position.set(.36, -.02, .02); hunter.root.rotation.set(0, 0, 0); cam.idle = 9; }
  else if (hunter.root.parent !== scene) { const { x, z } = man.p.x || man.p.z ? man.p : car.p; scene.add(hunter.root); man.p.set(x, ground(x, z), z); }
  man.y = null; if (!quiet) sfx.door(car.p); $('drive').textContent = on ? 'Get out' : 'Drive';
}
/** One button for whatever is at hand: leave the truck, harvest, or get in. */
function act() { if (mode !== 'play' || film.on) return; const a = carcass(); if (!game.driving && a) harvest(a); else toggleDrive(); }
const nearCar = () => Math.hypot(man.p.x - car.p.x, man.p.z - car.p.z) < 4.6;
function toggleDrive() { if (mode !== 'play') return; if (game.driving) { if (Math.abs(car.v) < 9) setDriving(false); else say('Slow down to get out'); } else if (nearCar()) setDriving(true); }

// Shooting
const ray = { o: new V(), d: new V() };
const trace = new THREE.Mesh(new THREE.BoxGeometry(.025, .025, 1), new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true })); trace.visible = false; scene.add(trace);
const tip = new V();
function cast(o, d, far, skip) {
  let hit = null; for (const a of animals.all) { if (a === skip) continue; const h = a.hit(o, d, .32); if (h && h.t < far && (!hit || h.t < hit.t)) hit = { ...h, a }; }
  const foe = raid.hit(o, d); if (foe && foe.g !== skip && foe.t < far && (!hit || foe.t < hit.t)) hit = { ...foe, foe: foe.g }; return hit;
}
function aimAt() {
  camera.getWorldDirection(ray.d); ray.o.copy(camera.position).addScaledVector(ray.d, cam.dist * .9); let far = gun.spec.range;
  for (let t = 0; t < far; t += t < 40 ? .5 : 1.5) { tip.copy(ray.o).addScaledVector(ray.d, t); if (tip.y < ground(tip.x, tip.z)) { far = t; break; } }
  for (let t = 0; t < far; t += 8) { const w = blocked(tip.copy(ray.o).addScaledVector(ray.d, t), ray.d, Math.min(8, far - t)); if (w !== null) { far = t + w; break; } }
  return { hit: cast(ray.o, ray.d, far), far };
}
/** Rounds of the chosen kind, loaded and spare. A borrowed gun comes with its own. */
const spareRounds = () => gun.loan === gun.kind && !prog.owns(gun.kind) ? gun.lent || 0 : prog.rounds(gun.kind);
function reload() {
  if (mode !== 'play' || game.driving || gun.reload > 0 || gun.ammo >= gun.spec.mag) return;
  if (!spareRounds()) { if (clock > (gun.dryT || 0)) { gun.dryT = clock + 3; sfx.click(); const other = Object.keys(ROUNDS).find(t => prog.rounds(gun.kind, t)); if (other) { prog.load(gun.kind, other); say(`Out of that round. Switched to ${ROUNDS[other].name}`, 'bad'); } else { say('Out of ammunition. Swap guns or buy more at camp', 'bad'); return; } } else return; }
  gun.reload = gun.spec.reload * prog.quick(gun.kind); gun.span = gun.reload; if (gun.scoped) aim(false); sfx.reload(gun.kind, gun.span); hud();
}
function refill() { const n = Math.min(gun.spec.mag - gun.ammo, spareRounds()); if (gun.loan === gun.kind && !prog.owns(gun.kind)) gun.lent -= n; else prog.spend(gun.kind, prog.round(gun.kind), n); gun.ammo += n; prog.save(); hud(); }
function shoot() {
  if (gun.wait > 0 || gun.reload > 0 || game.driving || body.glass) return;
  if (!gun.ammo) return reload();
  const W = gun.spec, auto = W.auto, muzzle = prog.fitted(gun.kind, 'muzzle'), quiet = muzzle === 'quiet', round = prog.round(gun.kind), kind = gun.kind, rest = prog.fitted(kind, 'rest') && body.stance === 2; gun.ammo--; gun.wait = W.wait; man.shotT = 1.2; sfx.shot(kind, quiet); pad.rumble(W.auto ? .35 : .85, W.auto ? 60 : 160); if (W.bolt && gun.ammo) setTimeout(() => { if (gun.kind === kind && gun.reload <= 0) sfx.cycle(kind); }, 330);
  const flash = hunter.gun.flash; flash.visible = !gun.scoped; flash.material.rotation = Math.random() * 6; setTimeout(() => flash.visible = false, 45); aimAt();
  const from = gun.scoped ? ray.o.clone().addScaledVector(ray.d, 1) : flash.getWorldPosition(new V()), loose = W.pellets ? W.spread : gun.aim ? 0 : W.spread * (.5 + man.speed * .12); if (!gun.scoped) fx.muzzle(from, ray.d);
  const shot = { hits: new Map(), left: W.pellets || 1, W, kind, round, from: man.p.clone(), vital: '' };
  for (let i = 0; i < shot.left; i++) { const d = ray.d.clone(); if (loose) d.add(tip.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(loose * 2)).normalize(); const b = makeBullet(ray.o, d, W.cal, gun.scoped ? prog.zeroOf(kind) : 50, { shot, range: W.range, share: W.pellets ? .75 : 1 }); if (i === 0 && !auto && !W.pellets && filming(b, shot)) continue; bullets.push(b); }
  trace.position.copy(from).addScaledVector(ray.d, 20); trace.lookAt(from); trace.scale.z = 40; trace.visible = !gun.scoped; trace.userData.t = .05;
  const back = W.kick * (muzzle === 'brake' ? .55 : 1) * (rest ? .5 : 1); cam.kick = Math.min(.08, cam.kick + back * (gun.scoped ? .45 : 1)); cam.shake = Math.max(cam.shake, auto ? .05 : .12); if (gun.aim) { cam.pitch -= back * .12; cam.yaw += (Math.random() - .5) * back * .15; }
  if (!auto || gun.ammo % 6 === 0) animals.noise(man.p, null, game, quiet ? 28 : muzzle === 'brake' ? 125 : 95); if (!gun.ammo) setTimeout(reload, 700); hud();
}
/** Hands a deciding shot to the bullet camera. Returns false for ordinary ones. */
function filming(b, shot) {
  if (!P0.killcam || raid.active || !gun.aim || animals.all.some(a => !a.dead && a.state === 'attack' && a.p.distanceTo(man.p) < 45)) return false;
  const path = [b.p.clone()], h = foresee(b, cast, b.range, path); if (!h?.a || h.a.herd.ford) return false; const w = wound(h.a, h.o, h.dir, h.t, h.head, penOf(shot.W, shot.round)), far = h.at.distanceTo(shot.from); if (w.deflected || far < 25 || !(VITAL.includes(w.zone) || far >= 120)) return false;
  document.body.classList.add('film'); film.play(path, h, w.hit, () => land(b, h), () => document.body.classList.remove('film')); return true;
}
function flyBullets(dt) { for (let i = bullets.length - 1; i >= 0; i--) { const b = bullets[i], h = advance(b, dt, cast); if (h) land(b, h); if (h || b.gone > b.range) bullets.splice(i, 1); } }
/** A bullet has reached something. */
function land(b, h) {
  const { shot } = b, W = shot.W, dist = h.at ? h.at.distanceTo(shot.from) : 0;
  if (h.land) { const water = riverDist(h.land.x, h.land.z) < 9 && h.land.y < WATER + .1; fx.strike(h.land, water ? 'water' : 'earth'); if (h.land.distanceTo(man.p) < 120) sfx.dirt(h.land); return; }
  const who = h.foe || h.a, solid = shot.round === 'solid';
  if (who.truck) { const n = W.hurt * ROUNDS[shot.round].hurt * (solid ? 3 : 1) * b.share; fx.strike(h.at, 'metal'); sfx.clang(); marker(false); if (!raid.fuse && raid.hp - n < raid.full * .3) say('The truck is on fire. Get back!', 'bad'); who.damage(n); return; }
  if (!who.spec) { fx.strike(h.at, 'blood'); sfx.hit(h.at); const dead = who.damage((h.head ? W.head : W.hurt) * ROUNDS[shot.round].hurt * b.share, solid); marker(dead, h.head); if (dead) { sfx.fell(h.at, 1); if (h.head) P0.stats.heads++; prog.practise(shot.kind, 2); foeDown(h.at, h.head ? 100 : 70, 'Poacher down'); } return; }
  const w = wound(who, h.o, h.dir, h.t, h.head, penOf(W, shot.round)); if (w.deflected) { fx.strike(h.at, 'earth'); sfx.dirt(h.at); } else { fx.strike(h.at, 'blood'); sfx.hit(h.at); }
  if (!shot.hits.has(who)) { shot.hits.set(who, 1); who.shots++; if (who.shots === 1) { who.hitAt = clock; who.firstDist = dist; who.calm = who.state !== 'attack'; } } who.gunUsed = shot.kind; who.roundUsed = shot.round;
  const dead = injure(who, W, shot.round, w, dist, game, b.share); marker(dead, w.zone === 'brain'); prog.practise(shot.kind, VITAL.includes(w.zone) ? 1 : .3); if (!dead) { animals.noise(man.p, who, game, 40); say(w.deflected ? 'Too light. The bullet bounced off' : w.zone === 'heart' ? 'Heart shot' : w.zone === 'lungs' ? 'Double lung shot. Give it a moment' : `${ZONES[w.zone]} hit. Follow the blood`, w.deflected ? 'bad' : VITAL.includes(w.zone) ? 'good' : ''); }
  if (solid && w.through && !b.skip) { const c = { ...b, p: h.at.clone(), was: h.at.clone(), v: b.v.clone().multiplyScalar(.7), skip: who }; bullets.push(c); }
}
/** Every animal death ends up here, whoever caused it. */
function fell(a, by) {
  sfx.fell(a.p, a.scale * 1.4); a.kill = { by: by === 'hunter' && !a.shots ? 'guide' : by, vital: a.vital, shots: a.shots, pen: a.pen, time: a.hitAt ? clock - a.hitAt : 0, dist: a.firstDist || 0, defence: a.defending && !a.calm, hour: env.hour, gun: a.gunUsed, round: a.roundUsed };
  if (a.kill.by === 'hunter') { kills++; if (kills % RAID === 0) raidT = 6; const S = P0.stats; S.kills++; S.far = Math.max(S.far, Math.floor(a.kill.dist)); if (a.vital === 'brain') S.heads++; if (a.vital === 'heart' || a.vital === 'brain') S.vitals++; prog.check(); say(`${a.spec.name} down${a.kill.dist > 60 ? ` at ${Math.round(a.kill.dist)} m` : ''}. Walk up and harvest it`, 'good'); }
}
/** Harvested trophies are carried in the field bag and paid for back at camp. */
const field = []; let inspecting = null;
const carcass = () => { if (game.driving) return null; let best = null, m = 99; for (const a of animals.all) if (a.dead && !a.taken && a.root.visible) { const d = a.p.distanceTo(man.p), reach = a.kind === 'crocodile' || a.kind === 'hippo' ? 13 : 2.2 + a.length * .5; if (d < reach && d < m) { m = d; best = a; } } return best; };
function harvest(a = carcass()) {
  if (!a || mode !== 'play') return; const v = appraise(a, a.kill, prog), t = a.trophy, b = P0.best[a.kind], S = P0.stats; a.taken = a.dead; bag.set(a.kind, (bag.get(a.kind) || 0) + 1); if (!P0.species.includes(a.kind)) P0.species.push(a.kind); S.harvests++; if (v.clean) S.clean++; if (v.medal === 'Gold' || v.medal === 'Diamond') S.gold++;
  const record = v.allowed && v.integrity > 0 && (!b || t.score > b.score); if (record) P0.best[a.kind] = { score: t.score, medal: v.medal, kg: t.kg, age: t.age, coat: t.coat, dist: Math.round(a.kill.dist), gun: a.kill.gun }; if (a.kill.by === 'hunter') prog.practise(a.kill.gun || gun.kind, 3);
  prog.honour(v.rep); prog.gain(v.pay < 0 ? v.pay : 0, v.xp); if (v.pay > 0) { field.push({ kind: a.kind, pay: v.pay, medal: v.medal }); score += v.pay; } board.event(a.rogue ? 'rogue' : 'harvest', { kind: a.kind, clean: v.clean, score: t.score, age: t.age, vital: a.vital, hour: a.kill.hour }); if (a.rogue) board.event('harvest', { kind: a.kind, clean: v.clean, score: t.score, age: t.age, vital: a.vital, hour: a.kill.hour });
  sfx.handle(); inspecting = { a, v, record }; hud(); inspect(inspecting);
}
function inspect(q) { studio.show(q.a); openSheet('inspect'); }
/** Sells the field bag and tops up the basics on reaching camp. */
function arrive() { if (field.length) { const n = field.reduce((t, f) => t + f.pay, 0), c = field.length; field.length = 0; prog.gain(n); sfx.cash(); toast('reward', `Field bag sold: ${c} ${c === 1 ? 'trophy' : 'trophies'}`, `+${n.toLocaleString('en')} points`); hud(); } if (prog.rounds('rifle', 'soft') < 15) { prog.stock('rifle', 'soft', 15 - prog.rounds('rifle', 'soft')); prog.save(); } P0.fuel = Math.max(P0.fuel, 35); P0.truck = Math.max(P0.truck, 40); }
function foeDown(at, pts, text) { const n = raid.alive.length; P0.stats.foes++; sfx.groan(at); award(pts, 40); say(`${text} +${pts}${n ? `. ${n} left` : ''}`, 'good'); }

// Field craft
const clockWay = p => { const a = turn(0, cam.yaw - Math.atan2(p.x - game.focus.x, p.z - game.focus.z), 9), h = Math.round(a / (Math.PI / 6)); return `${((h % 12) + 12) % 12 || 12} o'clock`; };
/** Hunter Sense: tracks, blood and nearby animals glow for a few seconds. */
function sense() {
  if (mode !== 'play' || game.driving || film.on) return; const wait = prog.rank('read') > 2 ? 6 : 12; if (clock < body.lastSense) { say(`Hunter Sense is ready in ${Math.ceil(body.lastSense - clock)} s`); return; } body.lastSense = clock + wait; body.senseT = 6; signs.pulse(); sfx.pulse(); pad.rumble(.2, 120);
  for (const a of animals.all) if (!a.dead && a.root.visible && a.p.distanceTo(man.p) < 75 && !(a.kind === 'crocodile' && riverDist(man.p.x, man.p.z) > 30)) a.spotted = Math.max(a.spotted || 0, clock + 6);
  const s = signs.near(man.p, 22), blood = signs.near(man.p, 40, q => q.kind === 'blood' && !q.who?.taken), q = blood || s; if (!q) { say('No fresh sign here'); return; } const r = prog.rank('read'), age = clock - q.born, way = q.who && !q.who.taken ? heading(Math.atan2(q.who.p.x - q.x, q.who.p.z - q.z)) : '';
  say(`${blood ? 'Blood' : 'Tracks'}${r && q.who ? ` from ${q.who.spec.name.toLowerCase()}` : ''}${r > 1 ? `, ${age < 60 ? 'under a minute' : `${Math.round(age / 60)} min`} old` : ''}${way ? `, heading ${way}` : ''}`, 'good');
}
function glass(on) { if (on && (mode !== 'play' || game.driving)) return; if (on) aim(false); body.glass = on; document.body.classList.toggle('glass', on); if (on) sfx.handle(); }
const fieldName = a => a.spec.name + (a.trophy.coat ? `, ${a.trophy.coat.toLowerCase()}` : '');
/** What the binoculars can tell about the animal in the middle of the view. */
function study() {
  const { hit } = aimAt(), a = hit?.a; if (!a || a.dead) { $('spy').textContent = ''; return; } a.spotted = clock + 60; const r = prog.rank('eye'), t = a.trophy, out = [fieldName(a)]; if (prog.count('ranger')) out.push(`${Math.round(hit.t)} m`); if (r) out.push(`about ${medalOf(t.score)}`); if (r > 1) out.push(`${Math.round(t.kg / 10) * 10 || t.kg} kg`); if (r > 2) out.push(`score ${t.score}, ${t.age.toLowerCase()}`); if (!prog.may(a.kind)) out.push('no permit'); $('spy').textContent = out.join(', ');
}
function changeRound() { const k = gun.kind, all = Object.keys(ROUNDS), now = prog.round(k); if (gun.loan === k && !prog.owns(k)) return say('You only have one kind of round for this gun'); let t = now; for (let i = 1; i < 4; i++) { const q = all[(all.indexOf(now) + i) % 3]; if (prog.rounds(k, q)) { t = q; break; } } if (t === now) return say('No other rounds for this gun. Buy some at camp'); prog.stock(k, now, gun.ammo); gun.ammo = 0; prog.load(k, t); gun.reload = 0; mode = 'play'; reload(); say(`${ROUNDS[t].name} loaded`); }
function bandage() { if (!body.bleed && man.hp >= man.max) return say('You are not hurt'); if (!prog.use('bandage')) return say('No bandages left. Buy more at camp', 'bad'); body.bleed = 0; man.hp = Math.min(man.max, man.hp + 35); sfx.handle(); say('Bandaged', 'good'); }
function callGame(k) { if (clock < body.callT) return say('Wait before calling again'); body.callT = clock + 20; const list = ITEMS[k].lures, near = animals.all.filter(a => !a.dead && list.includes(a.kind)).sort((a, b) => a.p.distanceToSquared(man.p) - b.p.distanceToSquared(man.p))[0]; sfx.call(k === 'distress' ? 'warthog' : near && sfx.speaks(near.kind) ? near.kind : k === 'biggame' ? 'buffalo' : 'wildebeest', man.p, .7); const n = animals.lure(list, man.p, k === 'grunt' ? 5 : 2); setTimeout(() => say(n ? `${n} ${n === 1 ? 'animal is' : 'animals are'} coming. Stay low and still` : 'Nothing answers', n ? 'good' : ''), 1600); }
function spotGame() { const near = animals.all.filter(a => !a.dead && a.kind !== 'crocodile' && a.p.distanceTo(game.focus) < 190).sort((a, b) => a.p.distanceToSquared(game.focus) - b.p.distanceToSquared(game.focus)).slice(0, 5); for (const a of near) a.spotted = clock + 60; const a = near.find(a => prog.may(a.kind)) || near[0]; say(a ? `Guide: ${a.spec.name} at ${clockWay(a.p)}, ${Math.round(a.p.distanceTo(game.focus))} m` : 'Guide: Nothing close. Let us move', 'good'); }
function gear() {
  const c = k => prog.count(k), out = [['bandage', `Bandage`, c('bandage'), bandage], ['glass', 'Binoculars', '', () => glass(!body.glass), game.driving], ['ammo', 'Change rounds', '', changeRound, game.driving], ['lamp', day.lamp ? 'Lamp off' : 'Lamp on', '', () => { day.lamp = !day.lamp; sfx.click(); }], ['scent', 'Scent spray', c('scent'), () => { if (!prog.use('scent')) return say('No scent eliminator left', 'bad'); body.scentT = 180; say('Your scent is hidden for 3 minutes', 'good'); }]];
  for (const [k, t] of [['grunt', 'Plains call'], ['distress', 'Predator call'], ['biggame', 'Big game call']]) if (c(k)) out.push([k, t, '', () => callGame(k), game.driving]);
  if (c('fuel')) out.push(['fuel', 'Add fuel', c('fuel'), () => { if (!game.driving && !nearCar()) return say('Go to the truck first'); prog.use('fuel'); P0.fuel = Math.min(100, P0.fuel + 50); say('Half a tank added', 'good'); }]); if (c('repair')) out.push(['repair', 'Repair truck', c('repair'), () => { if (!game.driving && !nearCar()) return say('Go to the truck first'); prog.use('repair'); P0.truck = 100; say('Truck repaired', 'good'); }]);
  if (mate.on) out.push(['order', mate.order === 'hold' ? 'Follow me' : 'Hold here', '', () => { mate.command(mate.order === 'hold' ? 'follow' : 'hold'); say(mate.order === 'hold' ? 'Guide: Holding here' : 'Guide: Right behind you', 'good'); }], ['spot', 'Spot game', '', spotGame], ['cover', mate.order === 'cover' ? 'Stop cover' : 'Cover me', '', () => { mate.command(mate.order === 'cover' ? 'follow' : 'cover'); say(mate.order === 'cover' ? 'Guide: I have you covered' : 'Guide: Understood', 'good'); }]); return out;
}
let wheelItems = [], wheelAt = -1;
function wheel(on) {
  if (on === document.body.classList.contains('wheel')) return; if (on && mode !== 'play') return; document.body.classList.toggle('wheel', on); stopInput(); if (!on) return; wheelItems = gear(); wheelAt = -1; const n = wheelItems.length, R = Math.min(innerHeight * .37, innerWidth * .36, 168);
  $('ring').innerHTML = wheelItems.map(([, t, c, , off], i) => { const a = i / n * 6.2832; return `<button data-gear="${i}" ${off ? 'disabled' : ''} style="left:${Math.sin(a) * R * (innerWidth > innerHeight ? 1.35 : 1)}px;top:${-Math.cos(a) * R}px">${t}${c === '' ? '' : `<b>${c}</b>`}</button>`; }).join('');
}
function useGear(i) { const g = wheelItems[i]; wheel(false); if (g && !g[4]) { g[3](); hud(); } }
/** The guide speaks up about danger, wind and weather. */
let chatT = 12;
function guideTalk(dt) {
  if (!mate.on || mate.down || raid.active || (chatT -= dt) > 0) return; chatT = 9; const F = game.focus, near = animals.all.filter(a => !a.dead && a.spec.dmg && a.kind !== 'crocodile' && a.p.distanceTo(F) < 75 && !(a.warned > clock)).sort((a, b) => a.p.distanceToSquared(F) - b.p.distanceToSquared(F))[0];
  if (near) { for (const b of near.herd.list) b.warned = clock + 90; near.spotted = clock + 30; say(`Guide: ${near.spec.name}${near.herd.list.length > 1 ? 's' : ''} at ${clockWay(near.p)}, ${Math.round(near.p.distanceTo(F))} m`, 'bad'); chatT = 20; } else if (wind.aim !== game.windWas && Math.abs(turn(0, wind.aim - (game.windWas ?? wind.aim), 9)) > .7) { say(`Guide: The wind is turning ${heading(wind.aim)}`); chatT = 30; } else if (env.dusk && !game.duskSaid) { game.duskSaid = true; say('Guide: Hippos come out at dusk. Keep away from the banks', 'bad'); } game.windWas = wind.aim; if (env.hour < 12) game.duskSaid = false;
}
/** Contract targets that have to exist in the world. */
function setRogue() { for (const a of animals.all) a.rogue = false; if (P0.jobs.some(j => j.type === 'rogue')) { const a = animals.all.find(a => a.kind === 'buffalo' && !a.dead); if (a) { a.rogue = true; a.trophy.age = 'Elder'; } } }
function missions() { const g = P0.jobs.find(j => j.type === 'gang'); if (g && !raid.active && raidT <= 0 && Math.hypot(game.focus.x - g.at[0], game.focus.z - g.at[1]) < 40) { say('The syndicate has seen you', 'bad'); startRaid(); } }
/** Sleeping in the tent moves the clock on. */
function rest(h) { if (h <= day.hour + .01) { P0.day++; P0.doneJobs = (P0.doneJobs || []).filter(id => !/^d/.test(id) || id.startsWith(`d${P0.day}`)); } day.hour = P0.hour = h; man.hp = man.max; body.bleed = 0; body.breath = 100; focus.cool = 0; focusLabel(); for (const a of animals.all) if (a.dead && !a.herd.ford) a.place(); signs.clear(); setRogue(); prog.save(); closeSheet(); say(`${hourText(h)}, day ${P0.day}`, 'good'); }

// River crossings
let barT = 0;
function fords() {
  for (const f of FORDS) if (!f.open && !animals.guards(f)) { f.open = true; P0.stats.fords++; award(150, 100); prog.honour(5); board.event('ford', { ford: f.i }); say(`${f.name} is clear +150. You can cross here`, 'good'); }
}
function bank(p, pad) {
  const f = riverBar(p, pad); if (!f || clock < barT) return !!f; barT = clock + 4;
  if (f === true) say('Too deep to cross here. Find a crossing on the map', 'bad'); else { const n = animals.guards(f); say(`${n} ${n === 1 ? 'crocodile holds' : 'crocodiles hold'} this crossing. Shoot ${n === 1 ? 'it' : 'them all'} to get through`, 'bad'); } return true;
}

// Slow motion
const FOCUS = 8, RECHARGE = 120, focus = { left: 0, cool: 0, shown: '' };
function focusStart() { if (mode !== 'play' || focus.left > 0) return; if (focus.cool > 0) { say(`Slow motion is ready in ${clockText(focus.cool)}`); return; } focus.left = FOCUS; document.body.classList.add('slowmo'); slowSound(true); focusLabel(); }
function focusEnd() { if (focus.left <= 0) return; focus.left = 0; focus.cool = RECHARGE; document.body.classList.remove('slowmo'); slowSound(false); focusLabel(); }
const clockText = s => { s = Math.ceil(s); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
function focusLabel() {
  const on = focus.left > 0, t = on ? String(Math.ceil(focus.left)) : focus.cool > 0 ? clockText(focus.cool) : 'Slow', k = on ? focus.left / FOCUS : 1 - focus.cool / RECHARGE, e = $('slow'), key = t + on; if (key === focus.shown) return; focus.shown = key; e.firstElementChild.textContent = t; e.style.setProperty('--k', k.toFixed(3)); e.classList.toggle('wait', focus.cool > 0); e.classList.toggle('on', on);
}
/** Counts down in real time and returns how fast the world should run. */
function runFocus(dt) { if (focus.left > 0) { if ((focus.left -= dt) <= 0) { focus.left = .01; focusEnd(); if (mode === 'play') sfx.click(); } } else if (focus.cool > 0) focus.cool = Math.max(0, focus.cool - dt); focusLabel(); return focus.left > 0 ? .27 : 1; }
function marker(dead) { const m = $('marker'); m.className = ''; void m.offsetWidth; m.className = dead ? 'on dead' : 'on'; }

// Input
const live = new Map(), stick = $('stick'), knob = $('knob');
function restStick() { stick.className = ''; knob.style.transform = ''; }
/** The circle never moves: the thumb is always measured from its centre, even when it lands a little off it. */
function push(x, y) {
  const b = stick.getBoundingClientRect(), R = b.width * .4; x -= b.left + b.width / 2; y -= b.top + b.height / 2; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; }
  const m = Math.min(1, d / R), dead = .14, g = m < dead ? 0 : ((m - dead) / (1 - dead)) ** 1.25 / m; input.x = x / R * g; input.y = -y / R * g; stick.className = m > .92 ? 'on fast' : 'on'; knob.style.transform = `translate(${x}px,${y}px)`;
}
const onStick = e => { const b = stick.getBoundingClientRect(); return b.width > 0 && Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < b.width * .85; };
/** Turn speed follows the magnification, and eases off while the sights are on a target. */
function look(dx, dy, touch) {
  let k = .0052 * P0.look * Math.tan(camera.fov * Math.PI / 360) / .577; if (touch) { const v = Math.hypot(dx, dy); k *= .8 + Math.min(.7, v * .035); if (P0.assist && gun.aim && $('cross').classList.contains('hot')) k *= .55; }
  cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k * .85, -.75, 1); cam.idle = 0; if (cam.pull && Math.hypot(dx, dy) > 3) cam.pull = null;
}
function stopInput() { live.clear(); input.x = input.y = 0; gun.fire = gun.tap = false; restStick(); }
$('pad').addEventListener('pointerdown', e => {
  if (film.on) { film.stop(); return; }
  if (e.pointerType === 'mouse') { if (mode === 'play') { if (document.pointerLockElement) { if (e.button === 2) aim(!gun.aim); else gun.fire = gun.tap = true; } else $('pad').requestPointerLock?.(); } return; }
  const left = onStick(e) && ![...live.values()].some(p => p.stick);
  live.set(e.pointerId, { stick: left, x: e.clientX, y: e.clientY });
  if (left) push(e.clientX, e.clientY);
});
addEventListener('pointermove', e => {
  if (document.pointerLockElement && e.pointerType === 'mouse') return look(e.movementX * .5, e.movementY * .5);
  const p = live.get(e.pointerId); if (!p) return;
  if (p.stick) push(e.clientX, e.clientY);
  else { look(e.clientX - p.x, e.clientY - p.y, true); p.x = e.clientX; p.y = e.clientY; }
});
const lift = e => { if (e.pointerType === 'mouse') gun.fire = false; const p = live.get(e.pointerId); if (!p) return; live.delete(e.pointerId); if (p.stick) { input.x = input.y = 0; restStick(); } if (p.fire) gun.fire = false; if (p.hold) body.hold = false; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
$('fire').addEventListener('pointerdown', e => { e.preventDefault(); gun.fire = gun.tap = true; live.set(e.pointerId, { fire: true, x: e.clientX, y: e.clientY }); });
$('aim').addEventListener('pointerdown', e => { e.preventDefault(); aim(!gun.aim); live.set(e.pointerId, { x: e.clientX, y: e.clientY }); }); $('zoom').addEventListener('pointerdown', () => nextZoom()); addEventListener('wheel', e => nextZoom(e.deltaY < 0 ? 1 : -1), { passive: true }); $('reload').addEventListener('pointerdown', reload); $('drive').addEventListener('pointerdown', act); $('swap').addEventListener('pointerdown', swap); $('slow').addEventListener('pointerdown', focusStart);
$('stance').addEventListener('pointerdown', () => nextStance()); $('gear').addEventListener('pointerdown', e => { e.preventDefault(); wheel(!document.body.classList.contains('wheel')); }); $('sense').addEventListener('pointerdown', e => { if (gun.scoped) { body.hold = true; live.set(e.pointerId, { hold: true }); } else if (body.glass) glass(false); else sense(); });
$('wheel').addEventListener('click', e => { const b = e.target.closest('[data-gear]'); if (b) useGear(+b.dataset.gear); else if (e.target.id !== 'ring') wheel(false); });
const nextStance = () => { if (mode === 'play' && !game.driving) { stance((body.stance + 1) % 3); sfx.rustle(); } };
addEventListener('touchend', unlock); addEventListener('pointerdown', unlock);
addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if (e.repeat) return; input.keys[e.code] = 1; if (e.code === 'KeyE') act(); if (e.code === 'KeyX') nextStance(); if (e.code === 'KeyV') sense(); if (e.code === 'KeyG') wheel(!document.body.classList.contains('wheel')); if (e.code === 'KeyN') glass(!body.glass); if (e.code === 'Tab') { e.preventDefault(); openSheet('journal'); } if (e.code === 'AltLeft') { e.preventDefault(); body.hold = true; } if (film.on) film.stop(); if (e.code === 'KeyR') reload(); if (e.code === 'KeyF') swap(); if (e.code === 'KeyC') focusStart(); if (e.code === 'KeyZ') nextZoom(); if (e.code === 'KeyI') openSheet('guns'); if (e.code === 'KeyB' && atCamp()) openSheet('shop'); if (e.code === 'KeyQ') aim(!gun.aim); if (e.code === 'Space' && mode === 'play') { e.preventDefault(); gun.fire = gun.tap = true; } });
addEventListener('keyup', e => { delete input.keys[e.code]; if (e.code === 'Space') gun.fire = false; if (e.code === 'AltLeft') body.hold = false; });
addEventListener('blur', () => { input.keys = {}; stopInput(); });
$('go').onclick = start;
const muteLabel = () => { document.querySelectorAll('.mute').forEach(b => b.textContent = isMuted() ? 'Sound off' : 'Sound on'); }; muteLabel();
document.querySelectorAll('.mute').forEach(b => b.onclick = () => { toggleMute(); muteLabel(); });
// Sheets: hunting log, guns and shop
const atCamp = () => mode === 'play' && !game.driving && !raid.active && Math.hypot(man.p.x - STALL.x, man.p.z - STALL.z) < RANGE;
let pics = null, sheet = '';
const bar = (label, v) => `<div class="stat"><span>${label}</span><i><b style="width:${Math.round(clamp(v, .06, 1) * 100)}%"></b></i></div>`;
function gunCard(k, shop) {
  const w = WEAPONS[k], own = prog.owns(k), z = prog.zooms(k), power = w.hurt * (w.pellets || 1), held = gun.kind === k, short = !own && (prog.level < w.from ? `Level ${w.from}` : '');
  return `<li class="card${held ? ' held' : ''}"><img src="${pics[k]}" alt=""><h3>${w.name}</h3><p>${w.about}</p>${bar('Power', Math.sqrt(power / 340))}${bar('Speed', Math.sqrt(.1 / w.wait))}${bar('Range', w.range / 450)}<p class="zoom">${z.length ? `Scope ${z.map(n => n + 'x').join(', ')}` : 'No scope'}, ${w.mag} rounds</p>${own ? `<button class="alt" data-bench="${k}">Upgrades</button>` : ''}<button data-${own ? 'use' : 'buy'}="${k}" ${held || short || (!own && P0.points < w.cost) ? 'disabled' : ''}>${held ? 'In your hands' : own ? 'Use' : short ? `Unlocks at level ${w.from}` : `Buy for ${w.cost.toLocaleString('en')}`}</button></li>`;
}
function modCard(k, m) {
  const M = MODS[m], q = prog.kit(k), own = q.own.includes(m), on = q[M.slot] === m, no = prog.modBlock(k, m), z = M.zooms?.(k), short = z ? `Zoom ${z.map(n => n + 'x').join(', ')}` : '';
  return `<li class="card up${on ? ' held' : ''}"><h3>${M.name}</h3><p>${M.about}</p>${short ? `<p class="zoom">${short}</p>` : ''}<button data-mod="${m}" ${!own && (no || !shopping) ? 'disabled' : ''}>${own ? on ? 'Remove' : 'Fit' : prog.level < M.from ? `Unlocks at level ${M.from}` : shopping ? `Buy for ${M.cost.toLocaleString('en')}` : `${M.cost.toLocaleString('en')} points at camp`}</button></li>`;
}
let bench = 'rifle', shopping = false;
const pictures = () => pics ||= gunPictures(renderer, Object.keys(WEAPONS), prog);
function openBench(k) { bench = k; $(sheet).classList.remove('open'); sheet = 'bench'; $('bench').classList.add('open'); $('bench').scrollTop = 0; fillSheet(); }
function upCard(k) { const u = UPGRADES[k], own = prog.has(k), low = prog.level < u.from; return `<li class="card up"><h3>${u.name}</h3><p>${u.about}</p><button data-buy="${k}" ${own || low || P0.points < u.cost ? 'disabled' : ''}>${own ? 'Owned' : low ? `Unlocks at level ${u.from}` : `Buy for ${u.cost.toLocaleString('en')}`}</button></li>`; }
const tab = { shop: 'shop', journal: 'log' }; let kindOpen = '';
const pages = createPages({ prog, board, studio, gunCard, upCard, pics: () => pictures(), env, bag: () => bag, muted: isMuted });
function fillSheet() {
  const n = prog.level; document.querySelectorAll('.purse').forEach(e => e.textContent = `${P0.points.toLocaleString('en')} points, level ${n}${P0.sp ? `, ${P0.sp} skill ${P0.sp === 1 ? 'point' : 'points'}` : ''}`);
  if (sheet === 'shop' || sheet === 'journal') { $(sheet + 'nav').innerHTML = pages.nav(sheet === 'shop' ? CAMP : BOOK, tab[sheet]); $(sheet + 'body').innerHTML = pages.page[tab[sheet]](tab[sheet] === 'guide' ? kindOpen : undefined); }
  if (sheet === 'bench') { $('benchname').textContent = `${WEAPONS[bench].name} upgrades`; $('benchpic').src = pictures()[bench]; $('parts').innerHTML = (prog.zooms(bench).length ? `<h3 class="part">Scope zero</h3><p class="lead">The bullet crosses the crosshair at this distance. Aim higher past it.</p><div class="row zeros">${ZEROS.map(z => `<button data-zero="${z}" class="${prog.zeroOf(bench) === z ? 'on' : ''}">${z} m</button>`).join('')}</div>` : '') + Object.entries(SLOTS).map(([s, name]) => { const c = modsFor(bench).filter(m => MODS[m].slot === s).map(m => modCard(bench, m)).join(''); return c && `<h3 class="part">${name}</h3><ul class="cards">${c}</ul>`; }).join(''); }
  if (sheet === 'guns') $('rack').innerHTML = P0.guns.map(k => gunCard(k)).join('');
  if (sheet === 'inspect') $('result').innerHTML = pages.harvest(inspecting);
}
function openSheet(id) { if (mode !== 'play' || film.on) return; wheel(false); glass(false); if (id === 'shop') { tab.shop = 'shop'; arrive(); } pictures(); shopping = id === 'shop'; mode = 'pause'; stopInput(); aim(false); document.exitPointerLock?.(); sheet = id; fillSheet(); document.body.classList.add('paused'); document.body.classList.toggle('table', id === 'inspect'); $(id).classList.add('open'); $(id).scrollTop = 0; }
function closeSheet() { if (mode === 'pause') mode = 'play'; document.body.classList.remove('paused', 'table'); if (sheet) $(sheet).classList.remove('open'); if (sheet === 'inspect') { studio.clear(); inspecting = null; } sheet = ''; hud(); }
$('log').onclick = () => openSheet('journal'); $('arms').onclick = () => openSheet('guns'); $('shopgo').onclick = () => { if (atCamp()) openSheet('shop'); };
document.addEventListener('click', e => { if (e.target.closest('.close')) closeSheet(); }); $('benchback').onclick = () => { $('bench').classList.remove('open'); sheet = shopping ? 'shop' : 'guns'; $(sheet).classList.add('open'); pictures(); fillSheet(); };
for (const id of ['shop', 'journal', 'guns', 'bench']) $(id).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.tab) { tab[sheet] = d.tab; kindOpen = ''; fillSheet(); $(sheet).scrollTop = 0; return; } if (d.kind !== undefined) { kindOpen = d.kind; fillSheet(); $(sheet).scrollTop = 0; return; }
  if (b.classList.contains('mute') && sheet === 'journal') { toggleMute(); fillSheet(); return; }
  if (d.bench) return openBench(d.bench); if (d.zero) { prog.setZero(bench, +d.zero); sfx.click(); return fillSheet(); }
  if (d.mod) { const m = d.mod; if (prog.kit(bench).own.includes(m)) { prog.fit(bench, m); sfx.handle(); } else if (shopping && prog.buyMod(bench, m)) sfx.cash(); else return; pics = null; if (bench === gun.kind) { gun.zoom = 0; dressGun(); } hud(); return fillSheet(); }
  if (d.use) { mode = 'play'; equip(d.use); closeSheet(); return; }
  if (d.ammo) { if (prog.buyAmmo(...d.ammo.split(':'))) sfx.cash(); } else if (d.item) { if (prog.buyItem(d.item)) sfx.cash(); } else if (d.truck) { const c = Math.round((100 - P0[d.truck]) * (d.truck === 'fuel' ? 1.2 : 1.5)); if (P0.points >= c) { P0.points -= c; P0[d.truck] = 100; prog.save(); sfx.cash(); } }
  else if (d.take) { const c = board.offers().find(c => c.id === d.take); if (c && board.take(c)) { sfx.coins(); setRogue(); } } else if (d.drop) { board.drop(d.drop); setRogue(); } else if (d.permit) { if (prog.buyPermit()) { sfx.cash(); toast('level', PERMITS[P0.permit - 1].name, `You may now hunt ${PERMITS[P0.permit - 1].kinds.map(k => SPECIES[k].name.toLowerCase()).join(', ')}`); } } else if (d.skill) { if (prog.learn(d.skill)) sfx.coins(); } else if (d.rest) return rest(+d.rest);
  else if (d.buy) { const why = prog.buy(d.buy); if (why) return; sfx.cash(); const k = d.buy; if (WEAPONS[k]) { mode = 'play'; equip(k); mode = 'pause'; } if (k === 'mate') { mate.reset(true, man.p); say('Your guide has joined you', 'good'); } } hud(); fillSheet();
});
$('journal').addEventListener('input', e => { const k = e.target.dataset.set; if (!k) return; P0[k] = e.target.type === 'checkbox' ? e.target.checked : k === 'look' ? +e.target.value : e.target.value; prog.save(); if (k === 'gfx') graphics(); if (k === 'map') document.body.classList.toggle('nomap', !P0.map); }); document.body.classList.toggle('nomap', !P0.map);
{ let at = null; const S = $('inspect'); S.addEventListener('pointerdown', e => { if (!e.target.closest('#result')) { at = [e.clientX, e.clientY]; studio.drag = true; } }); addEventListener('pointermove', e => { if (!at) return; studio.yaw -= (e.clientX - at[0]) * .01; studio.tilt = clamp(studio.tilt + (e.clientY - at[1]) * .006, -.1, 1.1); at = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { at = null; studio.drag = false; }); }
const toasts = []; let toastT = null;
function toast(kind, title, text) { toasts[kind === 'gun' ? 'unshift' : 'push']({ kind, title, text }); if (!toastT) nextToast(); }
function nextToast() { const t = toasts.shift(), e = $('toast'); if (!t) { toastT = null; e.className = ''; return; } e.innerHTML = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t.title; s.textContent = t.text; e.append(b, s); e.className = `on ${t.kind}`; sfx.coins(); hud(); toastT = setTimeout(() => { e.className = ''; toastT = setTimeout(nextToast, 250); }, 2900); }
document.addEventListener('visibilitychange', () => { suspend(document.hidden); if (document.hidden) { stopInput(); if (mode === 'play') $('log').onclick(); } });
const post = createPost(renderer, scene, camera);
/** Presets. Auto begins on High and steps down by itself on a phone that cannot keep up. */
const PRESET = { ultra: [3, 2, 4096, 1, true], high: [2, 2, 2048, 1, true], medium: [1.5, 1, 2048, .85, true], mobile: [1.25, 1, 1024, .7, false] }, best2 = post.quality;
function graphics() { const [r, q, sh, far, blades] = PRESET[P0.gfx] || PRESET.high; ratio = Math.min(devicePixelRatio || 1, r); renderer.setPixelRatio(ratio); post.quality = Math.min(q, best2); reach.value = far; world.blades(blades); if (sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); post.resize(); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); reticle(); wheel(false); }); graphics();

// Simulation
function drive(dt, thr, st) {
  const wade = car.p.y < WATER - .35, max = (wade ? 6 : 23) * (P0.fuel <= 0 ? .28 : 1) * (P0.truck < 40 ? .5 + P0.truck / 80 : 1), sp = Math.abs(car.v);
  if (thr > .05) car.v += (car.v < 0 ? 22 : 9.5 * (1 - sp / 27)) * thr * dt; else if (thr < -.05) car.v += (car.v > 0 ? 24 : 7) * thr * dt; else car.v -= Math.sign(car.v) * Math.min(sp, 4 * dt);
  if (car.v > max) car.v = lerp(car.v, max, dt * 4); car.v = Math.max(car.v, -7);
  P0.fuel = Math.max(0, P0.fuel - sp * dt * .012); if (P0.fuel < 12 && !(car.low > clock)) { car.low = clock + 60; say(P0.fuel <= 0 ? 'Out of fuel. The truck can only crawl' : 'Fuel is low', 'bad'); } car.steer = lerp(car.steer, st, Math.min(1, dt * 7)); car.yaw -= car.steer * dt * clamp(car.v / 6, -1, 1) * lerp(1.7, .95, sp / 23);
  car.p.x += Math.sin(car.yaw) * car.v * dt; car.p.z += Math.cos(car.yaw) * car.v * dt;
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw);
  for (const o of [1.35, -1.35]) { const q = { x: car.p.x + s * o, z: car.p.z + c * o }, x = q.x, z = q.z; if (collide(q, 1)) { car.p.x += q.x - x; car.p.z += q.z - z; if (sp > 6) { sfx.crash(); cam.shake = sp * .03; P0.truck = Math.max(0, P0.truck - sp * .25); pad.rumble(.7, 250); } car.v *= sp > 6 ? .25 : .9; } const u = q.x, w = q.z; if (bank(q, 1)) { car.p.x += q.x - u; car.p.z += q.z - w; car.v *= .8; } else if (q.x !== u || q.z !== w) { car.p.x += q.x - u; car.p.z += q.z - w; } }
  for (const a of animals.all) if (!a.dead) {
    const dx = a.p.x - car.p.x, dz = a.p.z - car.p.z; if (Math.abs(dx) + Math.abs(dz) > 9) continue;
    const f = dx * s + dz * c, r = dx * c - dz * s, R = a.radius * a.scale, over = Math.min(2.2 + R - Math.abs(f), 1 + R - Math.abs(r)); if (over <= 0) continue;
    if (a.spec.hp > 200) { car.p.x -= dx * .12; car.p.z -= dz * .12; if (sp > 4) { sfx.crash(); cam.shake = .4; if (a.spec.ram) a.provoke(); } car.v *= .3; }
    else { const k = Math.sign(r) || 1; a.p.x += c * k * over; a.p.z -= s * k * over; if (sp > 7) { sfx.hit(a.p); sfx.clang(); if (a.damage(sp * 9, 'truck', game)) say(`You ran over a ${a.spec.name.toLowerCase()}. No points`, 'bad'); car.v *= .8; } }
  }
}
function clashRaid() {
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw), sp = Math.abs(car.v);
  for (const g of raid.gang) if (g.on && !g.dead && !g.aboard) { const dx = g.p.x - car.p.x, dz = g.p.z - car.p.z, f = dx * s + dz * c, r = dx * c - dz * s, o = 1.25 - Math.abs(r); if (Math.abs(f) < 2.7 && o > 0) { if (sp > 6) { g.kill(); P0.stats.foes++; award(100, 60); sfx.crash(); say(`Ran over a poacher +100`, 'good'); hud(); } else { g.p.x += c * (Math.sign(r) || 1) * o; g.p.z -= s * (Math.sign(r) || 1) * o; } } }
  if (raid.truck.root.visible) { const q = raid.car.p, dx = car.p.x - q.x, dz = car.p.z - q.z, d = Math.hypot(dx, dz) || 1; if (d < 3.6) { car.p.x += dx / d * (3.6 - d); car.p.z += dz / d * (3.6 - d); if (sp > 5) { sfx.crash(); cam.shake = .5; } car.v *= .5; } }
}
function poseTruck(dt) {
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw), h = truck.wheels.map(w => { const { x, z } = w.h.position; return ground(car.p.x + x * c + z * s, car.p.z - x * s + z * c); });
  const y = (h[0] + h[1] + h[2] + h[3]) / 4, k = Math.min(1, dt * 12); car.y = lerp(car.y, y, k); car.p.y = car.y;
  car.pitch = lerp(car.pitch, Math.atan2((h[2] + h[3] - h[0] - h[1]) / 2, 2.75), k); car.roll = lerp(car.roll, Math.atan2((h[0] + h[2] - h[1] - h[3]) / 2, 1.68), k);
  truck.root.rotation.set(car.pitch, car.yaw, car.roll, 'YXZ'); const rough = Math.min(1, Math.abs(car.v) / 15);
  truck.tilt.position.y = Math.sin(clock * 19) * .012 * rough + (game.driving ? Math.sin(clock * 60) * .002 : 0); truck.tilt.rotation.z = -car.steer * car.v * .0028; car.spin += car.v * dt / truck.radius;
  truck.wheels.forEach((w, i) => { w.m.rotation.x = car.spin * w.side; if (i < 2) w.h.rotation.y = -car.steer * .5; });
}
/** Keeps the hunter from walking through a parked truck. */
function stance(n) { body.stance = n; $('stance').textContent = ['Stand', 'Crouch', 'Prone'][n]; }
function blockTruck(car) {
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw), dx = man.p.x - car.p.x, dz = man.p.z - car.p.z, f = dx * s + dz * c, r = dx * c - dz * s, of = 2.6 - Math.abs(f), or = 1.35 - Math.abs(r);
  if (of > 0 && or > 0) { if (or < of) { man.p.x += c * Math.sign(r) * or; man.p.z -= s * Math.sign(r) * or; } else { man.p.x += s * Math.sign(f) * of; man.p.z += c * Math.sign(f) * of; } }
}
function walk(dt, mx, my) {
  const mag = Math.min(1, Math.hypot(mx, my)), a = Math.atan2(-mx, my) + cam.yaw, deep = ground(man.p.x, man.p.z) < WATER - .45, ready = gun.aim || body.glass || gun.fire || (man.shotT = Math.max(0, (man.shotT || 0) - dt)) > 0, run = mag > .86 && !ready && !deep && my > -.5 && !body.winded && !body.stance; const low = [1, .55, .22][body.stance] * (body.stance ? 1 + .15 * prog.rank('low') : 1);
  const want = mag < .04 ? 0 : deep ? 1.9 * mag : gun.aim || body.glass ? 2.1 * mag * low : run ? 7 : Math.min(3.6, .8 + 3.2 * mag) * low, rate = 1 - Math.exp(-dt * (want ? run ? 5 : 8 : 11));
  man.vx = lerp(man.vx, Math.sin(a) * want, rate); man.vz = lerp(man.vz, Math.cos(a) * want, rate); man.speed = Math.hypot(man.vx, man.vz); if (man.speed < .03) man.speed = man.vx = man.vz = 0;
  // The body leans into turns instead of snapping round.
  const was = man.yaw, to = ready ? cam.yaw : want ? a : man.yaw, gap = turn(0, to - man.yaw, 9), cap = ready ? 14 : 8.5; man.yaw += clamp(gap * (1 - Math.exp(-dt * (ready ? 18 : 9))), -cap * dt, cap * dt); man.turn = lerp(man.turn, (man.yaw - was) / Math.max(dt, .001), Math.min(1, dt * 12));
  if (man.speed) { const x = man.p.x, z = man.p.z; man.p.x += man.vx * dt; man.p.z += man.vz * dt; if (collide(man.p, .35)) { const real = Math.hypot(man.p.x - x, man.p.z - z) / Math.max(dt, .001); if (real < man.speed) { const k = Math.max(.15, real / man.speed); man.vx *= k; man.vz *= k; man.speed *= k; } } }
  // One-thumb steering: the camera drifts round behind a hunter who walks sideways.
  if (cam.idle > .9 && !ready && man.speed > .5) cam.yaw -= mx * dt * 1.15;
  bank(man.p, 0); blockTruck(car); if (raid.truck.root.visible) blockTruck(raid.car); body.breath = clamp(body.breath + dt * (man.speed > 4.5 ? -5.5 : body.hold && gun.scoped ? -14 / (1 + .25 * prog.rank('lungs')) : 9), 0, 100); if (body.breath <= 0) { body.winded = 1; body.hold = false; } else if (body.breath > 30) body.winded = 0;
}
const foot = (x, z) => { const s = Math.sin(man.yaw), c = Math.cos(man.yaw); return ground(man.p.x + x * c + z * s, man.p.z - x * s + z * c) - man.p.y; };
function poseHunter(dt) {
  if (game.driving) { hunter.body.rotation.set(0, 0, 0); hunter.body.position.set(0, 0, 0); hunter.pose({ sit: true, look: car.steer * -.4 }, dt); hunter.root.visible = true; return; }
  const gy = ground(man.p.x, man.p.z); man.y = man.y === null ? gy : lerp(man.y, gy, Math.min(1, dt * 14)); man.p.y = man.y; hunter.root.rotation.set(0, man.yaw, 0); hunter.root.visible = film.on || !(gun.scoped || (body.glass && cam.dist < .6));
  if (mode === 'over') { const B = hunter.body, k = Math.min(1, dt * 6); hunter.pose({ speed: 0, x: 0, z: 1, pitch: .4 }, dt); B.rotation.x = lerp(B.rotation.x, -1.5, k); B.rotation.z = lerp(B.rotation.z, .2, k); B.position.y = lerp(B.position.y, .15, k); return; }
  const s = Math.sin(man.yaw), c = Math.cos(man.yaw), v = man.speed || 1, ready = gun.aim || gun.fire || man.shotT > 0;
  hunter.pose({ speed: man.speed, x: man.speed ? (man.vx * c - man.vz * s) / v : 0, z: man.speed ? (man.vx * s + man.vz * c) / v : 1, turn: man.turn, aim: ready, pitch: cam.pitch, look: turn(0, cam.yaw - man.yaw, 9), reload: gun.reload > 0 ? 1 - gun.reload / gun.span : null, kick: cam.kick, low: body.stance === 1 ? 1 : 0, flat: body.stance === 2 ? 1 : 0, foot, step: run => sfx.step(run, ground(man.p.x, man.p.z) < WATER, body.stance > 0) }, dt); { const f = hunter.st.flat || 0, B = hunter.body; B.rotation.set(1.42 * f, 0, 0); B.position.set(0, .16 * f, -.85 * f); }
}
const eye = new V(), at = new V(), fwd = new V();
function moveCamera(dt) {
  cam.idle += dt; if (cam.pull) { const q = cam.pull, k = Math.min(1 - q.t, dt / .16); q.t += k; cam.yaw += q.yaw * k; cam.pitch += q.pitch * k; if (q.t >= 1) cam.pull = null; } cam.kick *= Math.exp(-dt * 7); cam.shake *= Math.exp(-dt * 7); const D = game.driving, k = Math.min(1, dt * 9), tall = camera.aspect < 1;
  if (mode === 'menu') { const a = clock * .06 + 2.4; eye.set(car.p.x + Math.sin(a) * 9, car.p.y + 2.6, car.p.z + Math.cos(a) * 9); at.set(car.p.x, car.p.y + 1.5, car.p.z); camera.position.copy(eye); camera.lookAt(at); return; }
  if (D && cam.idle > 1.2) { cam.yaw = turn(cam.yaw, car.yaw + (car.v < -1 ? 0 : 0), dt * 2.4 * Math.min(1, Math.abs(car.v) / 4 + .25)); cam.pitch = lerp(cam.pitch, .2, dt * 1.5); }
  const lens = body.glass ? prog.count('glass') ? 12 : 6 : gun.aim && gun.zooms.length ? gun.zooms[gun.zoom] : 0, q9 = lens ? Math.min(1, dt * 14) : k; if (gun.scoped !== (lens > 0 && !body.glass && cam.dist < .6)) { gun.scoped = !gun.scoped; document.body.classList.toggle('scoped', gun.scoped); $('sense').firstElementChild.textContent = gun.scoped ? 'Breath' : 'Sense'; if (gun.scoped) reticle(); else body.hold = false; }
  cam.dist = lerp(cam.dist, D ? 8.6 + Math.abs(car.v) * .06 : lens ? 0 : gun.aim ? 1.7 : 3.7 + man.speed * .09, q9); cam.side = lerp(cam.side, D || lens ? 0 : gun.aim ? .55 : .75, q9); cam.fov = lerp(cam.fov, (D ? 62 + Math.abs(car.v) * .35 : lens ? (cam.dist < .6 ? 2 * Math.atan(.577 / lens) * 180 / Math.PI : 50) : gun.aim ? gun.spec.fov : 60 + clamp(man.speed - 4, 0, 3) * 1.6) * (tall && !lens ? 1.2 : 1), lens ? Math.min(1, dt * 18) : q9);
  const P = D ? car.p : man.p, sw = gun.scoped || body.glass ? .0013 * (1 + man.speed) * [1, .65, .4][body.stance] * prog.steady(gun.kind) * (body.hold ? .12 : 1) * (body.winded ? 2 : 1) * (body.stance === 2 && prog.fitted(gun.kind, 'rest') ? .3 : 1) : 0, p = cam.pitch - cam.kick + Math.sin(clock * 1.3) * sw, yw = cam.yaw + Math.sin(clock * .83 + 1) * sw * 1.3; fwd.set(Math.sin(yw) * Math.cos(p), -Math.sin(p), Math.cos(yw) * Math.cos(p));
  at.set(P.x - Math.cos(cam.yaw) * cam.side, P.y + (D ? 2.3 : 1.62 - .55 * (hunter.st.low || 0) - 1.15 * (hunter.st.flat || 0) + Math.abs(Math.sin(hunter.st.ph * 6.283)) * .025 * hunter.st.run), P.z + Math.sin(cam.yaw) * cam.side);
  let d = cam.dist; const flat = Math.hypot(fwd.x, fwd.z) || 1; d = boom(at, -fwd.x / flat, -fwd.z / flat, d * flat) / flat; cam.now = Math.min(d, lerp(cam.now ?? d, d, Math.min(1, dt * 4))); d = cam.now; for (let i = 0; i < 8; i++) { eye.copy(at).addScaledVector(fwd, -d); if (eye.y > ground(eye.x, eye.z) + .35) break; d *= .82; }
  eye.y = Math.max(eye.y, ground(eye.x, eye.z) + .3); const q = cam.shake * .12; eye.x += (Math.random() - .5) * q; eye.y += (Math.random() - .5) * q;
  peek.value = lens && cam.dist < .6 ? 48 : d * 1.05 + .2; // Grass near the lens would fill the whole scope.
  camera.position.copy(eye); camera.lookAt(at.copy(eye).add(fwd)); if (Math.abs(camera.fov - cam.fov) > .005) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
}

let sightT = 0; const mc = $('map'), mg = mc.getContext('2d'); let mapT = 0;
function drawMap() {
  const S = 220, R = 130, P = game.focus, k = S / 2 / R, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), to = (x, z) => { x -= P.x; z -= P.z; return [S / 2 - (x * c - z * s) * k, S / 2 - (x * s + z * c) * k]; };
  const edge = (wx, wz, c) => { let [x, y] = to(wx, wz); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy), m = S / 2 - 13; if (d > m) { x = S / 2 + dx / d * m; y = S / 2 + dy / d * m; } mg.fillStyle = c; mg.strokeStyle = '#241f12'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(x, y - 11); mg.lineTo(x + 9, y); mg.lineTo(x, y + 11); mg.lineTo(x - 9, y); mg.closePath(); mg.fill(); mg.stroke(); };
  mg.clearRect(0, 0, S, S); mg.save(); mg.beginPath(); mg.arc(S / 2, S / 2, S / 2, 0, 7); mg.clip(); mg.fillStyle = '#3a3420cc'; mg.fillRect(0, 0, S, S);
  mg.fillStyle = '#55702fcc'; for (const t of THICKETS) { mg.beginPath(); mg.arc(...to(t.x, t.z), t.r * k, 0, 7); mg.fill(); }
  mg.strokeStyle = '#5fb0b8'; mg.lineWidth = 20 * k; mg.beginPath(); for (let z = P.z - 190; z < P.z + 190; z += 8) mg.lineTo(...to(riverX(z), z)); mg.stroke();
  for (const f of FORDS) { let [x, y] = to(f.x, f.z); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy), m = S / 2 - 14; if (d > m) { x = S / 2 + dx / d * m; y = S / 2 + dy / d * m; } mg.fillStyle = f.open ? '#7fc75a' : '#e0562e'; mg.beginPath(); mg.arc(x, y, 13, 0, 7); mg.fill(); mg.fillStyle = '#fff'; mg.font = '700 19px sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(f.open ? '✓' : animals.guards(f), x, y + 1); }
  if (mate.on && !mate.aboard) { mate.where(at); const [x, y] = to(at.x, at.z); mg.fillStyle = mate.down ? '#8d8671' : '#5fb4ff'; mg.beginPath(); mg.arc(x, y, 6, 0, 7); mg.fill(); }
  if (prog.rank('wind')) { const q = turn(0, wind.a, 9), [cx, cy] = [S / 2, S / 2], ax = Math.sin(q), az = Math.cos(q), tip = w => to(P.x + Math.sin(q + w) * 75, P.z + Math.cos(q + w) * 75); mg.fillStyle = '#ffd34d40'; mg.beginPath(); mg.moveTo(cx, cy); mg.lineTo(...tip(-.3)); mg.lineTo(...tip(.3)); mg.fill(); }
  for (const a of animals.all) { if (a.dead ? a.taken : !(a.spotted > clock || a.state === 'attack' || a.shots || (a.p.distanceTo(P) < 42 && !a.spec.stalk))) continue; const [x, y] = to(a.p.x, a.p.z); if (Math.hypot(x - S / 2, y - S / 2) > S / 2 || ((a.kind === 'crocodile' || (a.kind === 'leopard' && cover(a.p.x, a.p.z) > .2)) && a.state !== 'attack' && !a.dead)) continue; mg.fillStyle = a.dead ? '#8d8671' : a.spec.dmg ? '#ff6a4d' : '#f3dfa2'; mg.beginPath(); mg.arc(x, y, a.state === 'attack' ? 6 : 4, 0, 7); mg.fill(); }
  for (const g of raid.alive) { const q = g.where(at); let [x, y] = to(q.x, q.z); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy), m = S / 2 - 9; if (d > m) { x = S / 2 + dx / d * m; y = S / 2 + dy / d * m; } mg.fillStyle = '#fff'; mg.beginPath(); mg.arc(x, y, 8, 0, 7); mg.fill(); mg.fillStyle = '#d3260c'; mg.beginPath(); mg.arc(x, y, 6, 0, 7); mg.fill(); }
  { let [x, y] = to(STALL.x, STALL.z); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy), m = S / 2 - 13; if (d > m) { x = S / 2 + dx / d * m; y = S / 2 + dy / d * m; } mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(x, y - 10); mg.lineTo(x + 10, y + 8); mg.lineTo(x - 10, y + 8); mg.fill(); }
  for (const q of board.marks(animals)) edge(q.x, q.z, '#ffd34d'); mg.fillStyle = '#ffd34d'; for (const q of drops) { const [x, y] = to(q.root.position.x, q.root.position.z); mg.fillRect(x - 5, y - 5, 10, 10); }
  if (!game.driving) { let [x, y] = to(car.p.x, car.p.z); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy), m = S / 2 - 12; if (d > m) { x = S / 2 + dx / d * m; y = S / 2 + dy / d * m; } mg.fillStyle = '#9fd36a'; mg.fillRect(x - 7, y - 7, 14, 14); }
  mg.restore(); mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(S / 2, S / 2 - 11); mg.lineTo(S / 2 + 8, S / 2 + 8); mg.lineTo(S / 2 - 8, S / 2 + 8); mg.fill();
}

// Compass, sight marks and name tags
const cc = $('compass'), cg = cc.getContext('2d'), NAMES = ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'];
function drawCompass() {
  const W = 560, H = 60, k = W / 2.5; cg.clearRect(0, 0, W, H); cg.textAlign = 'center'; cg.textBaseline = 'middle'; const put = (a, f) => { const x = W / 2 - turn(0, a - cam.yaw, 9) * k; if (x > 8 && x < W - 8) { cg.globalAlpha = Math.min(1, (W / 2 - Math.abs(x - W / 2)) / 70); f(x); } };
  cg.shadowColor = '#000a'; cg.shadowBlur = 5; for (let i = 0; i < 24; i++) put(i * Math.PI / 12, x => { const main = i % 3 === 0; cg.fillStyle = '#fff'; if (main) { cg.font = `700 ${i % 6 ? 20 : 27}px -apple-system,Helvetica,Arial`; cg.fillText(NAMES[i / 3], x, 20); } else cg.fillRect(x - 1, 14, 2, 12); });
  const P = game.focus, mk = (q, c, r = 6) => put(Math.atan2(q.x - P.x, q.z - P.z), x => { cg.fillStyle = c; cg.beginPath(); cg.arc(x, 46, r, 0, 7); cg.fill(); }); mk(STALL, '#fff', 5); for (const q of board.marks(animals)) mk(q, '#ffd34d', 7); for (const a of animals.all) if (!a.taken && (a.dead ? a.shots && a.dead < 400 : a.spotted > clock)) mk(a.p, a.dead ? '#b5ab90' : a.spec.dmg ? '#ff7a5c' : '#f3dfa2', 4); for (const g of raid.alive) mk(g.where(at), '#ff2a10', 6); cg.globalAlpha = 1;
  put(wind.a, x => { cg.fillStyle = '#9fd8ff'; cg.beginPath(); cg.moveTo(x, 34); cg.lineTo(x + 9, 52); cg.lineTo(x, 47); cg.lineTo(x - 9, 52); cg.fill(); }); cg.globalAlpha = 1; cg.fillStyle = '#ffd873'; cg.beginPath(); cg.moveTo(W / 2 - 6, 0); cg.lineTo(W / 2 + 6, 0); cg.lineTo(W / 2, 8); cg.fill(); $('clock').textContent = `${hourText(day.hour)}  Wind ${Math.round(wind.v)} m/s`;
  $('noise').style.transform = `scaleX(${clamp(game.loud / 30, .02, 1)})`; $('seen').style.transform = `scaleX(${clamp(game.seen / 1.35, .02, 1)})`; $('wind2').style.transform = `scaleX(${body.breath / 100})`; $('blood').hidden = !body.bleed; $('fuel').hidden = !game.driving; if (game.driving) $('fuel').textContent = `Fuel ${Math.round(P0.fuel)}%, truck ${Math.round(P0.truck)}%`;
}
const tc = $('tags'), tg = tc.getContext('2d'); let tagged = false;
function drawTags() {
  const list = film.on || mode !== 'play' ? [] : animals.all.filter(a => !a.dead && a.spotted > clock && a.root.visible), marks = mode === 'play' && !film.on && !gun.scoped ? board.marks(animals) : []; if (!list.length && !marks.length && !tagged) return; const W = innerWidth, H = innerHeight, D = Math.min(2, devicePixelRatio || 1); if (tc.width !== Math.round(W * D)) { tc.width = Math.round(W * D); tc.height = Math.round(H * D); } tg.setTransform(D, 0, 0, D, 0, 0); tg.clearRect(0, 0, W, H); tagged = list.length + marks.length > 0; tg.textAlign = 'center'; tg.shadowColor = '#000c'; tg.shadowBlur = 4;
  const tag = (p, h, text, color) => { at.copy(p); at.y += h; at.project(camera); if (at.z > 1 || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return; const x = (at.x * .5 + .5) * W, y = (.5 - at.y * .5) * H; tg.fillStyle = color; tg.beginPath(); tg.moveTo(x, y); tg.lineTo(x - 5, y - 7); tg.lineTo(x + 5, y - 7); tg.fill(); tg.font = '600 12px -apple-system,Helvetica,Arial'; tg.fillText(text, x, y - 12); };
  const names = body.glass || prog.rank('read') > 0; for (const a of list.sort((a, b) => a.p.distanceToSquared(camera.position) - b.p.distanceToSquared(camera.position)).slice(0, 14)) { const d = a.p.distanceTo(game.focus), sensed = a.spotted - clock <= 6; tag(a.p, a.model.body[0] * a.scale * 1.5 + .5, !sensed || names ? `${a.spec.name}${prog.count('ranger') ? ` ${Math.round(d)} m` : ''}` : '', a.spec.dmg ? '#ff9277' : '#ffe9a8'); } for (const q of marks) tag({ x: q.x, y: ground(q.x, q.z), z: q.z }, 4, `Contract ${Math.round(Math.hypot(q.x - game.focus.x, q.z - game.focus.z))} m`, '#ffd34d');
}
/** Draws the etched sight: a mil-dot cross with marks for where the bullet lands at each distance. */
const rc = $('etch'), rg = rc.getContext('2d'); let reach2 = [];
function reticle() {
  const H = Math.min(innerWidth, innerHeight), D = Math.min(3, devicePixelRatio || 1), S = rc.width = rc.height = Math.round(H * D); rc.style.width = rc.style.height = `${H}px`; if (!gun.zooms.length) return; const z = gun.zooms[gun.zoom] || gun.zooms[0], R = S / 2, pxPerRad = innerHeight * D / 2 / (.577 / z), g = rg, heat = prog.fitted(gun.kind, 'scope') === 'heat', ink = heat ? '#9dff9d' : '#0b0b0b'; g.clearRect(0, 0, S, S); g.translate(R, R); g.strokeStyle = g.fillStyle = ink; const line = (x1, y1, x2, y2, w) => { g.lineWidth = w * D; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { line(x * R * .03, y * R * .03, x * R * .5, y * R * .5, 1); if (y !== -1) line(x * R * .5, y * R * .5, x * R * .9, y * R * .9, 3.5); else line(0, -R * .5, 0, -R * .9, 1); } const mil = pxPerRad * .001, gap = mil * D < 9 ? 5 : 1; for (let i = 1; i * gap * mil < R * .5; i++) for (const s of [1, -1]) { g.beginPath(); g.arc(s * i * gap * mil, 0, 1.6 * D, 0, 7); g.fill(); }
  const b = makeBullet(new V(), new V(0, 0, 1), gun.spec.cal, prog.zeroOf(gun.kind)); b.drift = 0; reach2 = []; g.font = `700 ${11 * D}px -apple-system,Helvetica,Arial`; g.textBaseline = 'middle'; for (const d of [100, 200, 300, 400]) { const y = -dropAt(b, new V(0, 0, 1), d).y / d * pxPerRad; if (y > 7 * D && y < R * .6) { line(-R * .05, y, R * .05, y, 1.4); g.textAlign = 'left'; g.fillText(d / 100, R * .06, y); } } g.beginPath(); g.fillStyle = heat ? '#9dff9d' : '#c8200a'; g.arc(0, 0, 1.7 * D, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
}
/** With the Drop reader skill, a dot marks where a shot would land at the measured distance. */
function dropDot(t) { const e = $('drop'), show = gun.scoped && prog.rank('drop') && t < gun.spec.range && t > 20; e.hidden = !show; if (!show) return; const d = ray.d, b = makeBullet(new V(), d, gun.spec.cal, prog.zeroOf(gun.kind)), q = dropAt(b, d, t), z = gun.zooms[gun.zoom], k = innerHeight / 2 / (.577 / z) / t; e.style.transform = `translate(${-(q.x * d.z - q.z * d.x) * k}px,${-q.y * k}px)`; }

/** Reads a paired controller and turns it into the same actions as the touch buttons. */
function readPad(real) {
  const p = pad.poll(), h = p.hit; if (!p.on) return [0, 0];
  if (mode === 'menu' || mode === 'over') { if (h.a && !$('go').disabled && document.body.classList.contains('menu')) start(); return [0, 0]; } if (mode === 'pause') { if (h.b || h.menu || (h.a && sheet === 'inspect')) closeSheet(); if (h.lb || h.rb) { const T = sheet === 'shop' ? CAMP : sheet === 'journal' ? BOOK : null; if (T) { const i = T.findIndex(t => t[0] === tab[sheet]); tab[sheet] = T[(i + (h.rb ? 1 : T.length - 1)) % T.length][0]; fillSheet(); } } if (sheet) $(sheet).scrollTop += p.look[1] * real * 900 + p.move[1] * real * 900; return [0, 0]; }
  if (film.on) { if (h.a || h.b || h.rt) film.stop(); return [0, 0]; } if (document.body.classList.contains('wheel')) { const [x, y] = Math.hypot(...p.look) > .4 ? p.look : p.move, n = wheelItems.length; if (Math.hypot(x, y) > .5) { wheelAt = Math.round(((Math.atan2(x, -y) + 6.2832) % 6.2832) / 6.2832 * n) % n; document.querySelectorAll('#ring button').forEach((b, i) => b.classList.toggle('on', i === wheelAt)); } if (h.a || (p.gone.up && wheelAt >= 0)) useGear(wheelAt); else if (h.b) wheel(false); return [0, 0]; }
  const [lx, ly] = p.look, f = m => Math.sign(m) * Math.abs(m) ** 1.6; if (lx || ly) look(f(lx) * real * 560 * ($('cross').classList.contains('hot') && P0.assist ? .55 : 1), f(ly) * real * 430);
  if (h.lt) { glass(false); aim(true); } if (p.gone.lt) aim(false); if (h.rt) gun.fire = gun.tap = true; if (p.gone.rt) gun.fire = false; if (h.lb) body.hold = true; if (p.gone.lb) body.hold = false; if (h.rb) body.glass ? glass(false) : sense(); if (h.y) swap(); if (h.a) toggleDrive(); if (h.x) { const a = carcass(); if (a) harvest(a); else if (atCamp() && gun.ammo >= gun.spec.mag) openSheet('shop'); else reload(); } if (h.b) nextStance(); if (h.up) wheel(true); if (h.down) glass(!body.glass); if (h.left) nextZoom(-1); if (h.right) nextZoom(1); if (h.rs) focusStart(); if (h.menu) openSheet('journal'); if (h.view) openSheet('guns'); return [p.move[0], -p.move[1]];
}

function step(real) {
  const dt = real * (film.on ? .03 : document.body.classList.contains('wheel') ? .12 : 1) * (mode === 'play' || mode === 'over' ? runFocus(film.on ? 0 : real) : 1), own = film.on ? dt : dt < real ? real * .6 : dt; clock += dt; warned -= dt; const K = input.keys; let x = input.x, y = input.y; { const [u, w] = readPad(real); if (u || w) { x = u; y = w; } }
  if (K.KeyA || K.ArrowLeft) x = -1; if (K.KeyD || K.ArrowRight) x = 1; if (K.KeyW || K.ArrowUp) y = 1; if (K.KeyS || K.ArrowDown) y = -1; if (K.ShiftLeft && !game.driving) { x *= .6; y *= .6; }
  if (mode === 'play') {
    if (game.driving) drive(dt, Math.abs(y) < .1 ? 0 : clamp(y * 1.35, -1, 1), Math.abs(x) < .06 ? 0 : x), clashRaid(); else { walk(own, x, y); if (car.v) car.v = 0; } fords();
    gun.wait -= real; if (gun.reload > 0 && (gun.reload -= real) <= 0) { refill(); } if (raidT > 0 && (raidT -= dt) <= 0) { if (raid.active) raidT = 3; else startRaid(); } if (film.on) gun.tap = false; if (gun.fire || gun.tap) shoot(); gun.tap = false; day.hour += dt / 60; if (day.hour >= 24) { day.hour -= 24; P0.day++; } P0.hour = day.hour; if ((body.saveT = (body.saveT || 0) + real) > 20) { body.saveT = 0; prog.save(); } missions(); guideTalk(dt); if (game.driving && body.glass) glass(false);
    if ((man.calm -= dt) < 0 && man.hp < man.max) man.hp = Math.min(man.max, man.hp + 2 * dt); if (body.bleed > 0) { man.hp -= body.bleed * .9 * dt; man.calm = 1; if (man.hp <= 0) end({ spec: { name: 'Blood loss' } }); } body.scentT = Math.max(0, body.scentT - dt); body.senseT = Math.max(0, body.senseT - real); Object.assign(game, presence(man, body.stance, env.night, prog)); if (Math.hypot(game.focus.x, game.focus.z) < 20) { if (!body.camp) { body.camp = true; arrive(); } } else body.camp = false;
    $('hp').style.transform = `scaleX(${clamp(man.hp / man.max, 0, 1)})`; $('hpbar').classList.toggle('low', man.hp < man.max * .35); moveDrops(dt); { const c = atCamp(); if ($('shopgo').hidden === c) $('shopgo').hidden = !c; }
    { const c = !game.driving && carcass(), on = game.driving || nearCar(), t = game.driving ? 'Get out' : c ? 'Harvest' : 'Drive', e = $('drive'); e.hidden = !(on || c); if (e.textContent !== t) e.textContent = t; } game.zoom = body.glass ? prog.count('glass') ? 12 : 6 : gun.scoped ? gun.zooms[gun.zoom] : gun.aim ? 1.7 : 0; game.speed = game.driving ? Math.abs(car.v) : man.speed;
  }
  blow(dt); flyBullets(dt); signs.update(dt, 1 - env.night * .7); vultures.update(dt, animals.all.filter(a => a.dead > 6 && !a.taken && a.p.distanceTo(game.focus) < 260).slice(0, 2)); if (mode !== 'menu') { raid.update(dt, game); mate.update(dt, game, { man, yaw: cam.yaw, car, truck, driving: game.driving, low: body.stance > 0, raid, threats: threats() }); } animals.update(dt, game); poseTruck(dt); poseHunter(own); if (film.on) film.update(real, camera); else moveCamera(real); day.update(dt, { driving: game.driving, car, man, camera, low: .55 * (hunter.st.low || 0) + 1.15 * (hunter.st.flat || 0) }); day.specks.material.uniforms.uH.value = renderer.domElement.height; press(); drawTags(); if (mate.on && !mate.aboard) mate.root.visible = mate.p.distanceTo(camera.position) > 1.9; world.update(game.focus); time.value = clock; contact(); trails(dt); fx.update(dt, renderer.domElement.height);
  if (mode === 'play' && gun.aim && (sightT -= real) < 0) { sightT = .1; const { hit, far } = aimAt(), t = hit ? hit.t : far; $('cross').classList.toggle('hot', !!hit); document.body.classList.toggle('hot', !!hit); if (gun.scoped) $('dist').textContent = t >= gun.spec.range || !prog.count('ranger') ? '' : `${Math.round(t)} m`; dropDot(t); } else if (body.glass && (sightT -= real) < 0) { sightT = .15; study(); } else if (!gun.aim) { $('cross').classList.remove('hot'); document.body.classList.remove('hot'); }
  if (trace.visible && (trace.userData.t -= dt) < 0) trace.visible = false;
  { // Snap the shadow frustum to whole texels so edges do not shimmer.
    const S = 84 / 2048 * 8; sun.target.position.set(Math.round(game.focus.x / S) * S, Math.round(game.focus.y), Math.round(game.focus.z / S) * S); sun.position.copy(sun.target.position).addScaledVector(SUN, 95);
  } soundscape(dt); if ((mapT -= real) < 0) { mapT = .1; drawMap(); drawCompass(); }
}
/** Grass leans away from the nearest bodies. */
function press() {
  const Q = pressed.value, F = game.focus; Q[0].set(F.x, F.z, game.driving ? 2.1 : .95, game.driving ? 1 : .75); const near = animals.all.filter(a => a.root.visible && a.p.distanceToSquared(F) < 1600).sort((a, b) => a.p.distanceToSquared(camera.position) - b.p.distanceToSquared(camera.position)); for (let i = 1; i < 4; i++) { const a = near[i - 1]; if (a) Q[i].set(a.p.x, a.p.z, a.length * .55 * a.scale + .3, a.dead ? 1 : .8); else Q[i].w = 0; }
}
/** Whoever the sidekick should shoot at: poachers first, then animals attacking the hunter. */
function threats() {
  if (!mate.on) return []; const out = raid.alive.filter(g => !(g.aboard && g.sit)).map(g => g.asFoe ||= { who: g, h: 1.2, where: o => g.where(o) });
  if (!game.driving) for (const a of animals.all) if (!a.dead && (a.state === 'attack' || (mate.order === 'cover' && a.spec.dmg && ['warn', 'stalk', 'circle', 'mock'].includes(a.state))) && a.p.distanceToSquared(man.p) < 900) out.push(a.asFoe ||= { who: a, h: a.model.body[0] * a.scale, where: o => o.copy(a.p) });
  return out;
}
let callT = 4;
function soundscape(dt) {
  camera.getWorldDirection(ray.d); const f = game.focus; listen(camera.position.x, camera.position.z, ray.d.x, ray.d.z);
  engine(game.driving && mode === 'play', Math.abs(car.v), Math.abs(input.y)); gangEngine(raid.active && raid.state === 'drive', Math.abs(raid.car.v), raid.car.p); surroundings(riverDist(f.x, f.z), cover(f.x, f.z), { night: env.night, hot: air.uHot.value, wind: wind.v, still: body.hold && gun.scoped ? .25 : 1 }); if (body.winded && !body.puffed) sfx.breath(); body.puffed = body.winded; if (mode === 'play' && !raid.active && (body.farT = (body.farT ?? 70) - dt) < 0) { body.farT = 90 + Math.random() * 160; const a = Math.random() * 6.3; sfx.shotFar({ x: f.x + Math.sin(a) * 260, z: f.z + Math.cos(a) * 260 }); }
  // Undisturbed animals call now and then. Ambush hunters stay silent.
  if (mode === 'play' && (callT -= dt) < 0) { callT = 5 + Math.random() * 8; const near = animals.all.filter(a => !a.dead && a.state === 'idle' && !a.spec.stalk && a.kind !== 'crocodile' && sfx.speaks(a.kind) && a.p.distanceTo(f) < 130); if (near.length) { const a = near[Math.random() * near.length | 0]; sfx.call(a.kind, a.p, .8); } }
}
const warm = new Set(); let hot = false;
/** Living things glow through a thermal scope. */
function thermal(on) {
  if (on === hot) return; hot = on; post.heat = on; if (!warm.size) for (const r of [...animals.all.map(a => a.root), ...raid.gang.map(g => g.root), mate.root]) r.traverse(o => { if (o.isSkinnedMesh) for (const m of [o.material].flat()) warm.add(m); });
  for (const m of warm) { m.emissive.set(on ? '#ffffff' : '#000000'); m.emissiveIntensity = on ? 12 : 1; } document.body.classList.toggle('heat', on && !post.quality);
}
function draw() { post.slow = lerp(post.slow, focus.left > 0 ? 1 : 0, .12); if (post.slow < .01) post.slow = 0; post.lens = gun.scoped && !film.on; thermal(gun.scoped && !film.on && prog.fitted(gun.kind, 'scope') === 'heat'); post.render(); }
let last = 0, slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; hush(mode === 'pause'); if (mode === 'pause') { readPad(Math.min(raw, .05)); if (sheet === 'inspect') studio.draw(Math.min(raw, .05)); return; } if (raw <= 0) return;
  step(Math.min(raw, .05)); draw();
  // Drop resolution on phones that cannot hold a smooth frame rate.
  if (P0.gfx !== 'auto') return; slow = lerp(slow, raw, .02); if (Math.abs(slow - .0333) < .0012) return; // Low Power Mode holds every page at a steady 30.
  if (slow > .026 && post.quality > 1 && clock > 5) { post.quality = 1; slow = .018; }
  else if (slow > .026 && ratio > 1 && clock > 5) { ratio = Math.max(1, ratio - .25); renderer.setPixelRatio(ratio); if (ratio < 1.5) reach.value = .7; if (ratio <= 1 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); slow = .016; } else if (slow > .03 && post.quality && clock > 5) { post.quality = 0; world.blades(false); slow = .018; }
}
reset(); game.over = true; if (best) $('sub').textContent = `Best score: ${best}`;
if (new URLSearchParams(location.search).has('debug')) window.dbg = { day, film, pad, studio, sense, glass, wheel, useGear, get wheelItems() { return wheelItems; }, tab, rest, carcass, reticle, graphics, aim, reload, body, env, signs, board, field, harvest, bullets, land, wind, stance, arrive, organsOf, world, thermal, closeSheet, mate, riverX, fx, focus, focusStart, FORDS, fire, cast, openBench, P0, audioState, sfx, prog, drops, drop, swap, openSheet, look, nextZoom, hunter, atCamp, STALL, fillSheet, raid, startRaid, equip, get kills() { return kills; }, game, man, car, cam, gun, input, animals, step, setDriving, shoot, start, renderer, scene, camera, aimAt, get mode() { return mode; }, get score() { return score; }, render: draw, post };
renderer.setRenderTarget(post.target); renderer.compile(scene, camera); renderer.setRenderTarget(null); $('go').textContent = 'Start hunting'; $('go').disabled = false; preload();
requestAnimationFrame(t => { last = t; frame(t); });
