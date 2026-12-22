// The TV: lobby, player list, game loop. Phones are thin remotes that draw whatever ui() says.
import { THREE, V, clamp, damp, dispose, emoji, group, hud, rand, sky, sunlight, build, part, geo } from './kit.js';
import { DINOS, MONSTERS, FOES, starship, trex } from './models.js';
import { hostRoom } from './net.js';
import { unlock, sfx, music, say, gentleSounds } from './audio.js';
import qrcode from '../vendor/qrcode.min.js';
import { Space } from './space.js';
import { Dino } from './dino.js';
import { Battle } from './battle.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ff6b57', '#38b6ff', '#6fdc74', '#ffc22e'], AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦄', '🐵', '🐯', '🐙', '🐰', '🐲', '🐱', '🤖'];
const MISSIONS = {
  space: { cls: Space, name: 'Star Patrol', icon: '🚀', color: '#9db8ff', text: 'One flies, one blasts. Stop Captain Grumble!', roles: [['pilot', '🧑‍🚀', 'Pilot'], ['gunner', '💥', 'Gunner']], hint: 'Pilot tilts the phone to fly. Gunners point theirs at the TV.' },
  dino: { cls: Dino, name: 'Dino Ride', icon: '🦖', color: '#8fe08a', text: 'Hop on a dinosaur and outrun the volcano!', roles: [['driver', '🦖', 'Driver'], ['feeder', '🍉', 'Fruit tosser']], hint: 'Pick your dinosaur on a phone. Get ready to jump and duck for real!' },
  battle: { cls: Battle, name: 'Monster Arena', icon: '⚡', color: '#ffb38a', text: 'Shake, swing and befriend wild monsters!', roles: null, hint: 'Pick your monster on your phone!' },
};
const G = { state: 'title', players: [], pick: null, dino: 'trex', mission: null, paused: false, stars: 0, last: null };
let gentle = true; try { gentle = localStorage.cqPace !== 'big'; } catch {}
let album = []; try { album = JSON.parse(localStorage.cqAlbum || '[]'); } catch {}

// --- renderer ----------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
let ratio = Math.min(devicePixelRatio, 1.5);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); for (const s of [home, G.mission]) if (s) { s.camera.aspect = innerWidth / innerHeight; s.camera.updateProjectionMatrix(); } }

// --- lobby diorama ---------------------------------------------------------------------------------
const home = (() => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 1000); sky(scene, '#1d2f7a', '#7d5bc0', '#ffb27a'); scene.fog = new THREE.Fog('#c98a9c', 50, 170); sunlight(scene, { color: '#ffdcb0', intensity: 3, skyColor: '#b7b0ff', ground: '#4b6b3c', dir: [-20, 30, 24], area: 30 });
  const hill = new THREE.Mesh(geo.sphere(90, 64, 40), new THREE.MeshStandardMaterial({ color: '#57a85a', roughness: 1, flatShading: true })); hill.position.y = -90; hill.receiveShadow = true; scene.add(hill);
  const spin = group(scene, [0, -90, 0]), kinds = [() => [part(geo.cone(1.8, 5, 6), '#2f8f5a', [0, 3.2, 0]), part(geo.cone(1.3, 3.6, 6), '#3cae6c', [0, 5.2, 0]), part(geo.cyl(.35, .5, 2), '#74482c', [0, .6, 0])], () => [part(geo.ball(1), '#9b8fa6', [0, .3, 0])], () => [0, 1, 2, 3, 4].map(i => part(geo.cone(.4, 1.8, 4), '#7fd45c', [Math.cos(i * 1.25) * .5, .6, Math.sin(i * 1.25) * .5], [Math.sin(i * 1.25) * .8, 0, -Math.cos(i * 1.25) * .8]))].map(f => build(f()));
  for (let i = 0; i < 230; i++) { let x = rand(-34, 34); if (Math.abs(x) < 4.5) x += 9 * Math.sign(x || 1); const a = rand(6.283), th = x / 90, m = new THREE.Mesh(kinds[i % 3].geometry, kinds[i % 3].material); m.castShadow = true; const dir = V(Math.sin(th), Math.cos(th) * Math.cos(a), Math.cos(th) * Math.sin(a)); m.position.copy(dir).multiplyScalar(89.8); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir); m.scale.setScalar(rand(.7, 1.4)); spin.add(m); }
  const rex = trex(); scene.add(rex.root); const ship = starship(); scene.add(ship); const riders = []; let t = 0;
  return { scene, camera, tick(dt) {
    t += dt; spin.rotation.x += dt * .13; rex.pose(t * .95, 1, Math.max(0, Math.sin(t * .5) - .9) * 10); const lobby = G.state !== 'title';
    ship.position.set(Math.sin(t * .45) * 14 + 4, 11.5 + Math.sin(t * 1.1) * 1.5, -12 + Math.cos(t * .45) * 8); ship.rotation.set(0, -t * .45 + 1.57 + Math.PI, Math.sin(t * .9) * .3);
    camera.position.set(-15, 7.5, -17); camera.lookAt(0, lobby ? 5 : 6, 0); camera.translateX(lobby ? -9.5 : -6); if (lobby) { camera.translateZ(5); camera.translateY(2.2); } 
    G.players.forEach((p, i) => { const k = p.avatar + p.color; if (riders[i]?.k !== k) { if (riders[i]) rex.root.remove(riders[i].s); const s = emoji(p.avatar, 1.9, p.color); s.position.set(...rex.seat[i]); rex.root.add(s); riders[i] = { k, s }; } }); while (riders.length > G.players.length) rex.root.remove(riders.pop().s);
  } };
})();

// --- players ------------------------------------------------------------------------------------------
function addPlayer(pid, link, want, little = false) {
  let p = G.players.find(p => p.pid === pid);
  if (p) { if (p.link && p.link !== link) p.link.close(); p.link = link; p.away = false; p.seen = performance.now(); p.sent = ''; return p; }
  if (G.players.length >= 4) return null;
  const slot = [0, 1, 2, 3].find(s => !G.players.some(q => q.slot === s)), free = AVATARS.filter(a => !G.players.some(q => q.avatar === a));
  p = { pid, link, slot, color: COLORS[slot], avatar: free.includes(want) ? want : free[slot % free.length], role: null, little, burst: 0, monster: Object.keys(MONSTERS)[slot], stars: 0, energy: 0, up: 0, seen: performance.now(), sent: '' };
  resetInput(p); G.players.push(p); G.players.sort((a, b) => a.slot - b.slot);
  if (G.mission) { if (G.mission instanceof Battle) p.waiting = true; else p.role = MISSIONS[G.pick].roles[1][0]; } else if (G.pick) assignRoles();
  sfx('ring'); if (G.state === 'lobby') say(['Player one is ready!', 'Player two is ready!', 'Player three is ready!', 'Player four is ready!'][slot]); return p;
}
function resetInput(p) { p.steer = p.climb = p.ax = p.ay = p.energy = 0; p.tax = p.tay = p.tst = p.tcl = 0; p.fire = p.held = false; p.burst = 0; }
function removePlayer(p) { if (G.mission && G.state === 'play') { p.away = true; resetInput(p); } else { G.players = G.players.filter(q => q !== p); if (G.pick) assignRoles(); } draw(); }
// Little helpers never drive. If everyone is little, the game steers itself.
function assignRoles() { const r = MISSIONS[G.pick]?.roles; if (!r) return; G.players.forEach(p => { if (p.little || !r.some(x => x[0] === p.role)) p.role = r[1][0]; }); const big = G.players.find(p => !p.little); if (big && !G.players.some(p => p.role === r[0][0])) big.role = r[0][0]; }
function setRole(p, role) { const r = MISSIONS[G.pick]?.roles; if (p.little || !r?.some(x => x[0] === role)) return; if (role === r[0][0]) G.players.forEach(q => { if (q !== p) q.role = r[1][0]; }); p.role = role; assignRoles(); }
function swapSeats() { const r = MISSIONS[G.pick]?.roles; const big = G.players.filter(p => !p.little); if (!r || big.length < 2) return; const i = big.findIndex(p => p.role === r[0][0]); setRole(big[(i + 1) % big.length], r[0][0]); hud.callout('SWITCH SEATS!', '', 1.6); say('Switch seats!'); sfx('go'); }

// --- phone messages ---------------------------------------------------------------------------------------
const num = (v, lo = -1, hi = 1) => clamp(Number(v) || 0, lo, hi);
function onMessage(p, m) {
  p.seen = performance.now(); if (p.away) { p.away = false; p.sent = ''; draw(); }
  if (m.t === 'ping') p.link?.send({ t: 'pong' });
  else if (m.t === 'i') { [p.tst, p.tcl, p.tax, p.tay] = [num(m.s), num(m.c), num(m.x), num(m.y)]; p.fire = p.held = !!m.f; p.energy = num(m.e, 0); p.up = num(m.u); }
  else if (m.t === 'g') { if (p.little) p.burst = .5; if (G.state === 'play' && !G.paused && !p.waiting) G.mission?.gesture(p); }
  else if (m.t === 'do') act(p, m.a, m.v);
}
function act(p, a, v) {
  if (a === 'avatar' && AVATARS.includes(v) && !G.players.some(q => q !== p && q.avatar === v)) { p.avatar = v; sfx('pop'); }
  else if (a === 'little') { p.little = !!v; assignRoles(); sfx('pop'); }
  else if (a === 'mission' && MISSIONS[v] && G.state === 'lobby') choose(v);
  else if (a === 'role') { setRole(p, v); sfx('pop'); }
  else if (a === 'dino' && DINOS[v]) { G.dino = v; sfx('pop'); say(DINOS[v].say); }
  else if (a === 'monster' && MONSTERS[v]) { p.monster = v; sfx('chirp'); say(MONSTERS[v].name + '!'); }
  else if (a === 'go' && G.state === 'setup') play();
  else if (a === 'back' && (G.state === 'setup' || G.state === 'results')) lobby();
  else if (a === 'quit' && G.state === 'play') lobby();
  else if (a === 'swap' && G.state === 'play') swapSeats();
  else if (G.state === 'play' && G.mission && !p.waiting) G.mission.action(p, a, v);
  draw();
}
function uiFor(p) {
  const base = { me: { avatar: p.avatar, color: p.color } };
  if (G.state === 'title') return { ...base, s: 'wait', msg: 'Press "Let\'s go!" on the TV' };
  const helper = p.little && G.players.some(q => !q.little); // someone bigger is here to run the menus
  if (helper && G.state !== 'play') return { ...base, s: 'helper', avatars: AVATARS.map(a => [a, G.players.some(q => q !== p && q.avatar === a)]) };
  if (G.state === 'lobby') return { ...base, little: p.little, s: 'lobby', avatars: AVATARS.map(a => [a, G.players.some(q => q !== p && q.avatar === a)]), missions: Object.entries(MISSIONS).map(([id, m]) => ({ id, icon: m.icon, name: m.name, color: m.color })) };
  if (G.state === 'setup') { const M = MISSIONS[G.pick]; return { ...base, s: 'setup', name: M.name, icon: M.icon, groups: [
    M.roles && { a: 'role', label: 'Your job', on: p.role, opts: M.roles }, G.pick === 'dino' && { a: 'dino', label: 'Our dinosaur', on: G.dino, opts: Object.entries(DINOS).map(([k, d]) => [k, d.icon, d.name]) }, G.pick === 'battle' && { a: 'monster', label: 'Your monster', on: p.monster, opts: Object.entries(MONSTERS).map(([k, m]) => [k, m.icon, m.name]) }].filter(Boolean) }; }
  if (G.state === 'results') return { ...base, s: 'results', icon: G.last.icon, stars: p.stars, title: G.last.title };
  if (p.waiting) return { ...base, s: 'play', ctl: 'wait', msg: 'You can join the next battle. Cheer them on!' };
  const m = G.mission; let u = m.ui(p), prompt = m.prompt ? { g: m.prompt.g, label: m.prompt.label, icon: m.prompt.icon } : u.prompt;
  if (p.little && !p.waiting) { const [icon, auto] = { space: ['💥', 'pew'], dino: ['🍉', 'toss'], battle: [p.b?.m.M.shot, ''] }[G.pick]; u = { ctl: 'little', icon, auto, color: u.color }; if (!m.prompt) prompt = null; }
  if (prompt && m.prompt && m.prompt.g !== 'shake' && m.did?.has(p)) prompt = { g: 'done', label: 'Great!', icon: '✅' };
  return { ...base, s: 'play', swap: !!MISSIONS[G.pick].roles && G.players.filter(q => !q.little).length > 1, ...u, prompt: prompt || null, meter: m.prompt?.frac != null ? +m.prompt.frac.toFixed(2) : u.meter != null ? +u.meter.toFixed(2) : null };
}
function sync() { for (const p of G.players) { if (!p.link || p.away) continue; const j = JSON.stringify(uiFor(p)); if (j !== p.sent) { p.sent = j; p.link.send({ t: 'ui', ui: JSON.parse(j) }); } } }

// --- screens -------------------------------------------------------------------------------------------------
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
function face(p, label) { const i = el('i', '', p.avatar); i.style.background = p.color; return el('div', '', i, label); }
let scoreKey = '';
function draw() {
  for (const id of ['title', 'lobby', 'setup', 'results']) $(id).hidden = G.state !== id; $('paused').hidden = !G.paused;
  const playing = G.state === 'play'; $('scores').hidden = !playing; $('mini').hidden = !playing || !room; $('mini').textContent = 'Join: ' + room;
  if (G.state === 'lobby') { $('crew').replaceChildren(...G.players.map(p => face(p, p.link ? 'Ready!' : 'Keyboard')), ...(G.players.length < 4 ? [Object.assign(el('div', 'empty', el('i', '', '📱'), G.players.length ? 'Room for more' : 'Waiting…'))] : [])); $('note').textContent = G.players.length ? 'Pick an adventure on your phone!' : 'No phone handy? Press K to play with a keyboard and mouse.'; }
  if (G.state === 'setup') { const M = MISSIONS[G.pick]; $('setupTitle').textContent = `${M.icon} ${M.name}`; $('setupHint').textContent = M.hint; $('setupCrew').replaceChildren(...G.players.map(p => face(p, M.roles ? p.little ? 'Little helper' : M.roles.find(r => r[0] === p.role)?.[2] || '' : MONSTERS[p.monster].name)), ...(G.pick === 'dino' ? [(() => { const i = el('i', '', DINOS[G.dino].icon); i.style.background = '#fff6df'; return el('div', '', i, 'Riding: ' + DINOS[G.dino].name); })()] : [])); }
  if (G.state === 'results') { $('resTitle').textContent = G.last.title; $('resStars').textContent = `${G.last.stars} team stars ⭐`; $('resCrew').replaceChildren(...G.players.map(p => face(p, p.stars + ' ⭐'))); const pals = FOES.filter(f => album.includes(f.id)); $('resAlbum').textContent = pals.length ? 'Monster friends: ' + pals.map(f => f.icon + ' ' + f.name).join('   ') : ''; }
}
function drawScores() { const k = G.players.map(p => p.avatar + p.stars + p.away).join(); if (k === scoreKey) return; scoreKey = k; $('scores').replaceChildren(...G.players.map(p => { const i = el('i', '', p.avatar); i.style.background = p.color; return el('div', p.away ? 'away' : '', i, String(p.stars) + ' ⭐'); })); }
function endMission() { if (G.mission) { G.mission.dispose(); G.mission = null; } G.paused = false; G.players = G.players.filter(p => !p.away); G.players.forEach(p => { p.waiting = false; p.rider = null; }); }
function lobby() { endMission(); G.state = 'lobby'; G.pick = null; music('lobby'); draw(); }
function choose(id) { G.pick = id; G.state = 'setup'; assignRoles(); const M = MISSIONS[id]; sfx('go'); say(`${M.name}! ${M.hint}`); draw(); }
function play() {
  endMission(); if (!G.players.length) addKeyboard(); G.state = 'play'; G.stars = 0; G.players.forEach(p => { p.stars = 0; resetInput(p); p.link?.send({ t: 'center' }); });
  const M = MISSIONS[G.pick], team = { stars: 0 };
  G.mission = new M.cls({ get players() { return G.players.filter(p => !p.away && !p.waiting); }, choice: G.dino, gentle, sfx, say, team, fx: (p, v) => p.link?.send({ t: 'fx', v }), album: F => { if (!album.includes(F.id)) { album.push(F.id); try { localStorage.cqAlbum = JSON.stringify(album); } catch {} } },
    finish: (icon, title) => { G.last = { icon, title, stars: team.stars }; endMission(); G.state = 'results'; music('lobby'); draw(); } });
  gentleSounds(gentle); music(M.cls.music); resize(); G.mission.start(); draw();
}

// --- keyboard + mouse stand-in player --------------------------------------------------------------------------
const keys = new Set(); let kb = null;
function addKeyboard() { kb = addPlayer('keyboard', null, '🤖') || kb; draw(); }
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); keys.add(k);
  if (k === 'k' && G.state !== 'title' && !G.players.includes(kb)) { unlock(); addKeyboard(); }
  if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  if (k === 'escape' && G.state === 'play') lobby();
  if (kb && G.players.includes(kb) && G.state === 'play') { if (k === ' ') { e.preventDefault(); kb.energy = Math.min(1, kb.energy + .45); G.mission?.gesture(kb); } if ('123'.includes(k)) G.mission?.action(kb, 'move', +k - 1); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
addEventListener('pointermove', e => { if (kb) { kb.tax = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); kb.tay = clamp(1 - e.clientY / innerHeight * 2, -1, 1); } });
addEventListener('pointerdown', () => { if (kb && G.state === 'play') { kb.mouse = true; G.mission?.gesture(kb); } }); addEventListener('pointerup', () => { if (kb) kb.mouse = false; });

// --- boot -----------------------------------------------------------------------------------------------------------
let room = '';
const joinUrl = () => { const u = new URL('phone.html', location.href); u.search = ''; u.searchParams.set('r', room); const b = new URLSearchParams(location.search).get('broker'); if (b) u.searchParams.set('broker', b); return u.href; };
hostRoom({
  ready(code) { room = code; $('code').textContent = code; const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); const svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); $('qr').innerHTML = $('qr2').innerHTML = svg; draw(); },
  hello(link, pid, m) { const p = addPlayer(pid, link, m.avatar, !!m.little); if (!p) link.send({ t: 'ui', ui: { s: 'wait', msg: 'This room already has four players.' } }); draw(); },
  message(link, m) { const p = G.players.find(p => p.link === link); if (p) onMessage(p, m); },
  closed(link) { const p = G.players.find(p => p.link === link); if (p) removePlayer(p); },
  error(type) { if (!room) { $('code').textContent = '…'; $('note').textContent = `Can't reach the pairing service (${type}). Check the internet connection. Still trying…`; } },
});
$('cards').replaceChildren(...Object.entries(MISSIONS).map(([id, m]) => { const b = el('button', 'card', el('i', '', m.icon), el('b', '', m.name), el('span', '', m.text)); b.style.setProperty('--c', m.color); b.onclick = () => choose(id); return b; }));
$('begin').onclick = () => { unlock(); document.documentElement.requestFullscreen?.().catch(() => {}); navigator.wakeLock?.request('screen').catch(() => {}); say('Welcome to Couch Quest! Scan the code with your phone to join.'); lobby(); };
const pace = () => { $('pace').textContent = gentle ? 'Pace: little kids (tap for big kids)' : 'Pace: big kids (tap for little kids)'; };
$('pace').onclick = () => { gentle = !gentle; try { localStorage.cqPace = gentle ? 'little' : 'big'; } catch {} pace(); }; pace();
$('go').onclick = play; $('back').onclick = $('again').onclick = lobby;
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.state !== 'title') navigator.wakeLock?.request('screen').catch(() => {}); });

let prev = performance.now(), slow = 0, syncAt = 0;
function step(dt) {
  if (kb && G.players.includes(kb)) { const ax = (a, b, c, d) => (keys.has(b) || keys.has(d) ? 1 : 0) - (keys.has(a) || keys.has(c) ? 1 : 0); kb.tst = ax('arrowleft', 'arrowright', 'a', 'd'); kb.tcl = ax('arrowdown', 'arrowup', 's', 'w'); kb.fire = !!kb.mouse || keys.has(' '); kb.energy = Math.max(0, kb.energy - dt * 1.2); }
  for (const p of G.players) { p.steer = damp(p.steer, p.tst, 14, dt); p.climb = damp(p.climb, p.tcl, 12, dt); p.ax = damp(p.ax, p.tax, 18, dt); p.ay = damp(p.ay, p.tay, 18, dt); }
  for (const p of G.players) if (p.little) { if (p.energy > .45) p.burst = Math.max(p.burst, .2); if (p.burst > 0) p.burst -= dt; p.fire = p.held || p.burst > 0; }
  G.mission.tick(dt * (gentle ? .8 : 1));
}
function frame(now) {
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now;
  for (const p of G.players) if (p.link && !p.away && now - p.seen > 6000) removePlayer(p);
  if (G.state === 'play' && G.mission) {
    const pause = G.players.length > 0 && G.players.every(p => p.away); if (pause !== G.paused) { G.paused = pause; draw(); }
    if (!G.paused) step(dt); drawScores();
  }
  if (!G.mission) home.tick(dt);
  const s = G.mission || home; renderer.render(s.scene, s.camera);
  // Drop resolution on slow TVs and laptops instead of dropping frames.
  slow = raw > .028 && raw < .25 ? slow + 1 : Math.max(0, slow - .5); if (slow > 70 && ratio > .55) { ratio = Math.max(.55, ratio * .8); slow = 0; resize(); if (ratio < .8) renderer.shadowMap.enabled = false; }
  if (now > syncAt) { syncAt = now + 90; sync(); }
  requestAnimationFrame(frame);
}
addEventListener('resize', resize); resize(); draw(); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.cq = { G, step, renderer, act, keys, addKeyboard, choose, play, lobby, render: () => renderer.render(G.mission.scene, G.mission.camera) };
