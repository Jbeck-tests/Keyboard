// The TV: lobby, player list, game loop. Phones are thin remotes that draw whatever ui() says.
import { THREE, V, clamp, damp, emoji, hud } from './kit.js';
import { DINOS, starship, trex } from './models.js';
import { DEX, ROSTER, STARTERS, TYPES, portrait } from './monsters.js';
import { hostRoom } from './net.js';
import { unlock, sfx, music, say, gentleSounds } from './audio.js';
import qrcode from '../vendor/qrcode.min.js';
import { Space } from './space.js';
import { Dino } from './dino.js';
import { Battle } from './battle.js';
import { Gfx } from './gfx.js';
import { fresh } from './fresh.js';
import { loadAll, need } from './assets.js';
import { Valley, cx, slope } from './valley.js';
import { Particles } from './kit.js';
import { CAST, CAST_FILES } from './sports/athlete.js';
import { best } from './sports/common.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ff6b57', '#38b6ff', '#6fdc74', '#ffc22e'], AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦄', '🐵', '🐯', '🐙', '🐰', '🐲', '🐱', '🤖'];
const MISSIONS = {
  space: { cls: Space, name: 'Star Patrol', icon: '🚀', color: '#9db8ff', text: 'One flies, one blasts. Stop Captain Grumble!', roles: [['pilot', '🧑‍🚀', 'Pilot'], ['gunner', '💥', 'Gunner']], hint: 'Pilot tilts to fly and flicks to barrel roll. Gunners point at the TV. Dodge the laser!' },
  dino: { cls: Dino, name: 'Dino Ride', icon: '🦖', color: '#8fe08a', text: 'Hop on a dinosaur and outrun the volcano!', roles: [['driver', '🦖', 'Driver'], ['feeder', '🍉', 'Fruit tosser']], hint: 'Jump and duck for real! Flick to hop, swing to throw fruit, and steer away from falling rocks.' },
  battle: { cls: Battle, name: 'Monster Arena', icon: '⚡', color: '#ffb38a', text: 'Shake, swing and befriend wild monsters!', roles: null, hint: 'Your monster copies your phone. Swing to attack, and jump, lean or swing back when they do!' },
  tennis: { file: 'tennis', name: 'Tennis', icon: '🎾', color: '#d7ec5a', hint: 'Swing as the ring closes on the ball. Your timing steers it, your speed drives it.', len: [['1', '1 game'], ['2', 'First to 2'], ['3', 'First to 3'], ['target', 'Target practice', 'Twelve balls each. Land them on the target: your timing aims, your swing speed sets how deep they go.']] },
  bowling: { file: 'bowling', name: 'Bowling', icon: '🎳', color: '#ff9ec0', hint: 'Line up the dots, hold the pad, swing your arm and let go. Turn your wrist to hook it.', len: [['3', '3 frames'], ['5', '5 frames'], ['10', '10 frames'], ['spares', 'Spare practice', 'Eight tricky racks, one ball at each. Clear them all!']] },
  golf: { file: 'golf', name: 'Golf', icon: '⛳', color: '#8fdc9a', hint: 'Point the phone at the floor. Draw back to the mark on the bar, then swing through.', len: [['1', '1 hole'], ['3', '3 holes'], ['putt', 'Putting practice', 'Eight putts, each a little further out. How many can you hole?'], ['pin', 'Closest to the pin', 'Five shots at the flag. The nearer it stops, the more it scores.']] },
  baseball: { file: 'baseball', name: 'Baseball', icon: '⚾', color: '#ffc68a', hint: 'Hold the phone up like a bat. Swing as the ring closes, and let the wild ones go.', len: [['derby', 'Home run derby'], ['1', '1 inning'], ['3', '3 innings']] },
  boxing: { file: 'boxing', name: 'Boxing', icon: '🥊', color: '#ff9384', hint: 'Punch with the phone. When a ring closes on their glove, guard with your thumb or lean.', len: [['1', '1 round'], ['3', '3 rounds'], ['mitts', 'Mitt work', 'A minute with the coach. Throw the punch they call before the ring closes, and lean when they swing.']] },
  swords: { file: 'swords', name: 'Sword Duel', icon: '⚔️', color: '#a9c4ff', hint: 'Your phone is the sword. Slash to push them off the edge. Hold your thumb and turn the blade across theirs to block.', len: [['3', 'Best of 3'], ['5', 'Best of 5'], ['slice', 'Speed slice', 'Fruit flies up, an arrow appears. The first to cut that way gets the point.']] },
  archery: { file: 'archery', name: 'Archery', icon: '🏹', color: '#ffd98a', solo: true, hint: 'Hold the pad to draw. Point the phone to aim, wait for the sight to settle, and let go.', len: [['12', '12 arrows'], ['6', '6 arrows'], ['moving', 'Moving targets', 'Ten arrows, and nothing holds still. The far ones are worth more. Aim ahead of them.']] },
  hoops: { file: 'hoops', name: 'Basketball', icon: '🏀', color: '#ffb27a', hint: 'Hold the pad to jump, then flick your wrist at the top to shoot.', len: [['three', '3-point contest'], ['world', 'Around the world', 'Seven spots. Make the shot to move on. First to make all seven wins.']] },
  pong: { file: 'pong', name: 'Table Tennis', icon: '🏓', color: '#9be0d2', hint: 'Small swings as the ring closes. Early or late steers it into the corners. Roll your wrist for spin.', len: [['7', 'First to 7'], ['11', 'Full game to 11'], ['return', 'Return challenge', 'Keep them coming back, faster and faster. Knock over the cans for extra points.']] },
  disc: { file: 'disc', name: 'Disc Golf', icon: '🥏', color: '#c8f08a', solo: true, hint: 'Aim, tip the disc to curve it round the trees, hold the pad, draw back to the mark and fling it.', len: [['3', '3 holes'], ['1', '1 hole'], ['putt', 'Putting practice', 'Eight putts from further and further out. Straight into the chains.']] },
};
const sporty = () => !!MISSIONS[G.pick]?.file, sport = (() => { try { return { level: '1', len: {}, ...JSON.parse(localStorage.cqSport || '{}') }; } catch { return { level: '1', len: {} }; } })(), LEVELS = [['0', 'Friendly'], ['1', 'Pro'], ['2', 'Champion']];
const lenOf = id => MISSIONS[id].len.find(o => o[0] === lengthOf(id)) || MISSIONS[id].len[0], lengthOf = id => sport.len[id] || MISSIONS[id].len[id === 'bowling' || id === 'golf' || id === 'tennis' ? 1 : 0][0], saveSport = () => { try { localStorage.cqSport = JSON.stringify(sport); } catch {} }; const castPic = id => `assets/portraits/cast_${id}.webp`;
const G = { state: 'title', players: [], pick: null, dino: 'trex', mission: null, paused: false, stars: 0, last: null, fresh: [], page: null };
let gentle = true; try { gentle = localStorage.cqPace !== 'big'; } catch {}
let album = []; try { album = JSON.parse(localStorage.cqAlbum || '[]'); } catch {}
if (!Array.isArray(album)) album = [];
// --- the monster book. An id with a star after it is the rare sparkly one.
const owned = id => STARTERS.includes(id) || album.includes(id), shiny = id => album.includes(id + '*'), found = () => ROSTER.filter(m => owned(m.id)).length;
function befriend(F, sparkle) { for (const k of sparkle ? [F.id, F.id + '*'] : [F.id]) if (!album.includes(k)) album.push(k); G.fresh.push(F.id); try { localStorage.cqAlbum = JSON.stringify(album); } catch {} return found(); }
/** Two wild monsters and a boss. New ones come first, the easiest before the toughest. */
function pickWild() {
  const ask = new URLSearchParams(location.search).get('wild'); if (ask) return ask.split(',').map(k => ({ id: k.replace('*', ''), sparkle: k.endsWith('*') })).filter(w => DEX[w.id]);
  const some = (list, n) => { const fresh = list.filter(m => !owned(m.id)).slice(0, n + 2), old = list.filter(m => owned(m.id)).sort((a, b) => shiny(a.id) - shiny(b.id) || Math.random() - .5), out = []; while (out.length < n) out.push(fresh.length ? fresh.splice(Math.random() * fresh.length | 0, 1)[0] : old.shift()); return out; };
  return [...some(ROSTER.filter(m => !m.boss), 2), ...some(ROSTER.filter(m => m.boss), 1)].map(m => ({ id: m.id, sparkle: !shiny(m.id) && Math.random() < (owned(m.id) ? .6 : .12) }));
}

// --- renderer ----------------------------------------------------------------------------------
const gfx = new Gfx($('view')), renderer = gfx.renderer, QUAL = ['Fastest', 'Fast', 'High', 'Ultra'], qs = new URLSearchParams(location.search);
let quality = 'auto', wasLevel = 3; try { quality = localStorage.cqGfx || 'auto'; wasLevel = +(localStorage.cqLevel ?? 3); } catch {}
if (qs.has('q')) quality = qs.get('q');
gfx.fixed = quality !== 'auto'; gfx.setLevel(clamp(gfx.fixed ? +quality : wasLevel, 0, 3) | 0);
gfx.onLevel = n => { try { localStorage.cqLevel = n; } catch {} showQuality(); };
const showQuality = () => { $('gfx').textContent = 'Graphics: ' + (gfx.fixed ? QUAL[gfx.level] : `Auto (${QUAL[gfx.level]})`); };
function resize() { gfx.size(innerWidth, innerHeight); for (const s of [home, G.mission]) if (s) { s.camera.aspect = innerWidth / innerHeight; s.camera.updateProjectionMatrix(); } }

// --- lobby diorama ---------------------------------------------------------------------------------
let home = null;
function makeHome() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .1, 1200); scene.add(camera);
  const land = new Valley(gfx, scene, { sun: [-46, 34, -20] }), fx = new Particles(scene), rex = trex(); scene.add(rex.root); const ship = starship(); ship.scale.setScalar(.8); ship.traverse(o => o.castShadow = false); scene.add(ship); const riders = [], look = gfx.lookNow; let t = 0, z = 0, step = 0;
  return { scene, camera, wake() { gfx.look(look); }, tick(dt) {
    t += dt; z -= dt * 5.2; const roar = Math.max(0, Math.sin(t * .5) - .9) * 10, lobby = G.state !== 'title', r = rex.root; r.position.set(cx(z), 0, z); r.rotation.y = Math.atan(-slope(z)); rex.pose(t * .62, .8, roar); const st = Math.floor(t * .62 * 9 / Math.PI); if (st !== step) { step = st; fx.dust(r.position.clone().add(V(st % 2 ? 1.3 : -1.3, .3, 0)), 1.5); }
    const c = r.position; camera.position.set(cx(z - 17) - 7.5, 4.6 + Math.sin(t * .3) * .5, z - 17); camera.lookAt(c.x, lobby ? 5.4 : 5.8, c.z - 1); camera.translateX(lobby ? -5.4 : -4.4); if (lobby) camera.translateZ(3.5);
    ship.position.set(c.x + Math.sin(t * .4) * 26 + 6, 19 + Math.sin(t * 1.1) * 1.5, z + 26 + Math.cos(t * .4) * 14); ship.rotation.set(0, -t * .4 + Math.PI * 1.5, Math.sin(t * .4 + 1) * -.4);
    land.update(dt, r.position, fx, 0); fx.update(dt);
    G.players.forEach((p, i) => { const k = p.avatar + p.color; if (riders[i]?.k !== k) { if (riders[i]) rex.root.remove(riders[i].s); const s = emoji(p.avatar, 1.9, p.color); s.position.set(...rex.seat[i]); s.position.y += .6; rex.root.add(s); riders[i] = { k, s }; } }); while (riders.length > G.players.length) rex.root.remove(riders.pop().s);
  } };
}

// --- players ------------------------------------------------------------------------------------------
function addPlayer(pid, link, want, little = false) {
  let p = G.players.find(p => p.pid === pid);
  if (p) { if (p.link && p.link !== link) p.link.close(); p.link = link; p.away = false; p.seen = performance.now(); p.sent = ''; return p; }
  if (G.players.length >= 4) return null;
  const slot = [0, 1, 2, 3].find(s => !G.players.some(q => q.slot === s)), free = AVATARS.filter(a => !G.players.some(q => q.avatar === a));
  p = { pid, link, slot, color: COLORS[slot], avatar: free.includes(want) ? want : free[slot % free.length], role: null, who: CAST.find((c, i) => i >= slot && !G.players.some(q => q.who === c.id)).id, little, burst: 0, monster: STARTERS[slot], stars: 0, energy: 0, up: 0, seen: performance.now(), sent: '' };
  resetInput(p); G.players.push(p); G.players.sort((a, b) => a.slot - b.slot);
  if (G.mission) { if (G.mission instanceof Battle || sporty()) p.waiting = true; else p.role = MISSIONS[G.pick].roles[1][0]; } else if (G.pick) assignRoles();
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
  else if (m.t === 'i') { [p.tst, p.tcl, p.tax, p.tay] = [num(m.s), num(m.c), num(m.x), num(m.y)]; p.fire = p.held = !!m.f; p.energy = num(m.e, 0); p.up = num(m.u); { const V = Array.isArray(m.v) && m.v.length >= 3 ? m.v.slice(0, 6).map(v => num(v)) : null; p.vec = V?.slice(0, 3) || null; p.face = V?.length === 6 ? V.slice(3) : null; p.push = Array.isArray(m.h) ? [0, 1, 2].map(i => num(m.h[i])) : null; } p.back = m.a == null ? null : num(m.a, 0, 1.3); p.twist = num(m.w); }
  else if (m.t === 'g') { if (p.little) p.burst = .5; if (G.state === 'play' && !G.paused && !p.waiting) G.mission?.gesture(p, { g: ['tap', 'swing', 'start', 'hold', 'drop', 'cancel', 'let', 'swipe'].includes(m.g) ? m.g : 'tap', ...(m.p != null ? { p: num(m.p, 0, 1.6), w: num(m.w), d: num(m.d), v: num(m.v), ago: num(m.ago, 0, 400) } : { d: num(m.d), ago: num(m.ago, 0, 400) }) }); }
  else if (m.t === 'do') act(p, m.a, m.v);
}
function act(p, a, v) {
  if (a === 'avatar' && AVATARS.includes(v) && !G.players.some(q => q !== p && q.avatar === v)) { p.avatar = v; sfx('pop'); }
  else if (a === 'hand') { p.lefty = v === 'L'; sfx('pop'); }
  else if (a === 'little') { p.little = !!v; assignRoles(); sfx('pop'); }
  else if (a === 'mission' && MISSIONS[v] && G.state === 'lobby') choose(v);
  else if (a === 'role') { setRole(p, v); sfx('pop'); }
  else if (a === 'who' && CAST.some(c => c.id === v) && !G.players.some(q => q !== p && q.who === v)) { p.who = v; sfx('pop'); }
  else if (a === 'len' && sporty() && MISSIONS[G.pick].len.some(o => o[0] === v)) { sport.len[G.pick] = v; saveSport(); sfx('pop'); }
  else if (a === 'level' && LEVELS.some(o => o[0] === v)) { sport.level = v; saveSport(); sfx('pop'); }
  else if (a === 'dino' && DINOS[v]) { G.dino = v; sfx('pop'); say(DINOS[v].say); }
  else if (a === 'monster' && DEX[v] && owned(v)) { p.monster = v; sfx('chirp'); say(DEX[v].name + '!'); }
  else if (a === 'book' && G.state === 'lobby') book();
  else if (a === 'page' && G.state === 'book' && DEX[v]) page(v);
  else if (a === 'go' && G.state === 'setup') play();
  else if (a === 'rematch' && G.state === 'results' && sporty()) { G.state = 'setup'; play(); }
  else if (a === 'back' && (G.state === 'setup' || G.state === 'results' || G.state === 'book')) lobby();
  else if (a === 'quit' && G.state === 'play') lobby();
  else if (a === 'retune' && G.state === 'play' && G.mission) G.mission.wantTune = true;
  else if (a === 'swap' && G.state === 'play') swapSeats();
  else if (G.state === 'play' && G.mission && !p.waiting) G.mission.action(p, a, v);
  draw();
}
function uiFor(p) {
  const base = { me: { avatar: p.avatar, color: p.color } };
  if (G.state === 'title') return { ...base, s: 'wait', msg: 'Press "Let\'s go!" on the TV' };
  const kid = p.little && !(G.state !== 'lobby' && MISSIONS[G.pick]?.file), helper = kid && G.players.some(q => !q.little); // someone bigger is here to run the menus
  if (helper && G.state !== 'play') return { ...base, s: 'helper', avatars: AVATARS.map(a => [a, G.players.some(q => q !== p && q.avatar === a)]) };
  if (G.state === 'lobby') return { ...base, little: p.little, s: 'lobby', book: `${found()} of ${ROSTER.length}`, avatars: AVATARS.map(a => [a, G.players.some(q => q !== p && q.avatar === a)]), missions: Object.entries(MISSIONS).map(([id, m]) => ({ id, icon: m.icon, name: m.name, color: m.color, sport: !!m.file })) };
  if (G.state === 'book') return { ...base, s: 'book', count: `${found()} of ${ROSTER.length}`, page: G.page, dex: ROSTER.map(m => owned(m.id) ? [m.id, m.name, portrait(m.id, shiny(m.id))] : [m.id, '', portrait(m.id)]) };
  if (G.state === 'setup') { const M = MISSIONS[G.pick]; return { ...base, s: 'setup', name: M.name, icon: M.icon, groups: [
    M.file && { a: 'who', label: 'Who are you?', on: p.who, opts: CAST.filter(c => !G.players.some(q => q !== p && q.who === c.id)).map(c => [c.id, '', c.name, castPic(c.id)]) }, M.file && p.link && { a: 'hand', label: 'Which hand?', on: p.lefty ? 'L' : 'R', opts: [['R', '👉', 'Right-handed'], ['L', '👈', 'Left-handed']] }, M.file && { a: 'len', label: 'Which game?', on: lengthOf(G.pick), opts: M.len.map(([k, n]) => [k, M.icon, n]) }, M.file && G.pick !== 'golf' && { a: 'level', label: 'How hard?', on: sport.level, opts: LEVELS.map(([k, n], i) => [k, '🙂😎🏆'.match(/./gu)[i], n]) }, M.roles && { a: 'role', label: 'Your job', on: p.role, opts: M.roles }, G.pick === 'dino' && { a: 'dino', label: 'Our dinosaur', on: G.dino, opts: Object.entries(DINOS).map(([k, d]) => [k, d.icon, d.name]) }, G.pick === 'battle' && { a: 'monster', label: 'Your monster', on: p.monster, opts: ROSTER.filter(m => owned(m.id)).map(m => [m.id, m.shot, m.name, portrait(m.id, shiny(m.id))]) }].filter(Boolean) }; }
  if (G.state === 'results') return { ...base, s: 'results', icon: G.last.icon, stars: p.stars, title: G.last.title, sub: G.last.lines?.get(p) || G.last.sub || '' };
  if (p.waiting) return { ...base, s: 'play', ctl: 'wait', msg: 'You can join the next game. Cheer them on!' };
  const m = G.mission; let u = m.showing ? m.showUi(p) : m.tuning ? m.tuneUi(p) : m.ui(p), prompt = m.prompt ? { g: m.prompt.g, label: m.prompt.label, icon: m.prompt.icon } : u.prompt;
  if (kid) { const [icon, auto] = { space: ['💥', 'pew'], dino: ['🍉', 'toss'], battle: [p.b?.m.M.shot, ''] }[G.pick] || [MISSIONS[G.pick].icon, '']; u = { ctl: 'little', icon, auto, color: u.color }; if (!m.prompt) prompt = null; }
  if (prompt && m.prompt && m.prompt.g !== 'shake' && m.did?.has(p)) prompt = { g: 'done', label: 'Great!', icon: '✅' };
  return { ...base, s: 'play', swap: !!MISSIONS[G.pick].roles && G.players.filter(q => !q.little).length > 1, ...u, prompt: prompt || null, meter: m.prompt?.frac != null ? +m.prompt.frac.toFixed(2) : u.meter != null ? +u.meter.toFixed(2) : null };
}
function sync() { for (const p of G.players) { if (!p.link || p.away) continue; const j = JSON.stringify(uiFor(p)); if (j !== p.sent) { p.sent = j; p.link.send({ t: 'ui', ui: JSON.parse(j) }); } } }

// --- screens -------------------------------------------------------------------------------------------------
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
function face(p, label) { const i = el('i', '', p.avatar); i.style.background = p.color; return el('div', '', i, label); }
const pic = (id, label) => { const i = el('img'); i.src = portrait(id, shiny(id)); i.alt = ''; return el('div', 'pic', i, el('b', '', label)); };
const castFace = id => { const c = CAST.find(c => c.id === id), i = el('img'); i.src = castPic(id); i.alt = ''; return el('div', 'pic', i, el('b', '', c.name)); };
function drawBook() {
  $('bookCount').textContent = `${found()} of ${ROSTER.length} found`; const P = DEX[G.page], ok = P && owned(P.id);
  $('bookGrid').replaceChildren(...ROSTER.map(m => { const c = pic(m.id, owned(m.id) ? m.name : '???'); c.className = `pic mon${owned(m.id) ? '' : ' unknown'}${shiny(m.id) ? ' shiny' : ''}${G.page === m.id ? ' open' : ''}`; c.style.setProperty('--c', TYPES[m.type].color); c.onclick = () => page(m.id); return c; }));
  $('bookText').textContent = P ? ok ? `${P.shot} ${P.name}: ${P.about}` : `${P.shot} Who could this be? Find it in the Monster Arena!` : 'Tap a monster on your phone to meet it!';
}
function book() { G.state = 'book'; G.page = null; sfx('go'); say(found() === ROSTER.length ? 'Your monster book is full! You found them all!' : `Your monster book! You found ${found()} monsters. ${ROSTER.length - found()} are still hiding.`); draw(); }
function page(id) { G.page = id; const m = DEX[id]; sfx('chirp'); say(owned(id) ? `${m.name}! ${m.about}` : 'Who could this be?'); draw(); }
let scoreKey = '';
function draw() {
  for (const id of ['title', 'lobby', 'setup', 'results', 'book']) $(id).hidden = G.state !== id; $('paused').hidden = !G.paused;
  const playing = G.state === 'play'; $('scores').hidden = !playing || sporty(); document.body.classList.toggle('sporty', playing && sporty()); $('mini').hidden = !playing || !room; $('mini').textContent = 'Join: ' + room;
  if (G.state === 'lobby') { $('crew').replaceChildren(...G.players.map(p => face(p, p.link ? 'Ready!' : 'Keyboard')), ...(G.players.length < 4 ? [Object.assign(el('div', 'empty', el('i', '', '📱'), G.players.length ? 'Room for more' : 'Waiting…'))] : [])); $('note').textContent = G.players.length ? 'Pick an adventure on your phone!' : 'No phone handy? Press K to play with a keyboard and mouse.'; }
  if (G.state === 'setup') { const M = MISSIONS[G.pick]; $('setupTitle').textContent = `${M.icon} ${M.name}`; $('setupHint').textContent = M.file ? `${lenOf(G.pick)[2] || M.hint}\n${lenOf(G.pick)[1]}${G.pick === 'golf' || lenOf(G.pick)[2] ? '' : M.solo ? ' · ' + LEVELS[sport.level][1] : ' · Computer players: ' + LEVELS[sport.level][1]}` : M.hint; $('pace').hidden = !!M.file; $('back').textContent = M.file ? 'Pick a different game' : 'Pick a different adventure'; $('setupCrew').replaceChildren(...G.players.map(p => M.roles ? face(p, p.little ? 'Little helper' : M.roles.find(r => r[0] === p.role)?.[2] || '') : M.file ? face(p, castFace(p.who)) : face(p, pic(p.monster, DEX[p.monster].name))), ...(G.pick === 'dino' ? [(() => { const i = el('i', '', DINOS[G.dino].icon); i.style.background = '#fff6df'; return el('div', '', i, 'Riding: ' + DINOS[G.dino].name); })()] : [])); }
  if (G.state === 'results') { $('resTitle').textContent = G.last.title; $('resStars').textContent = G.last.lines ? G.last.sub : `${G.last.stars} team stars ⭐${G.last.best ? ' · New record!' : ''}`; $('again').textContent = G.last.lines ? 'Play something else' : 'Next adventure!'; $('resCrew').replaceChildren(...G.players.map(p => face(p, G.last.lines?.get(p) || p.stars + ' ⭐'))); $('resAlbum').replaceChildren(...G.fresh.map(id => pic(id, DEX[id].name)), ...(G.fresh.length ? [el('div', 'count', `${found()} of ${ROSTER.length} monsters found`)] : [])); }
  if (G.state === 'book') drawBook(); $('bookBtn').textContent = `📖 Monster Book · ${found()} of ${ROSTER.length}`; }
function drawScores() { const k = G.players.map(p => p.avatar + p.stars + p.away).join(); if (k === scoreKey) return; scoreKey = k; $('scores').replaceChildren(...G.players.map(p => { const i = el('i', '', p.avatar); i.style.background = p.color; return el('div', p.away ? 'away' : '', i, String(p.stars) + ' ⭐'); })); }
function endMission() { if (G.mission) { G.mission.dispose(); G.mission = null; home?.wake(); } G.paused = false; G.players = G.players.filter(p => !p.away); G.players.forEach(p => { p.waiting = false; p.rider = p.fruit = null; }); }
function lobby() { endMission(); drawCards(); G.state = 'lobby'; G.fresh = []; G.pick = null; music('lobby'); draw(); }
function choose(id) { G.pick = id; G.state = 'setup'; assignRoles(); const M = MISSIONS[id]; sfx('go'); say(`${M.name}! ${M.hint}`); draw(); }
/** The most team stars this TV has seen in an adventure. */
function record(id, n) { try { const b = JSON.parse(localStorage.cqBest || '{}'), was = b[id] || 0; if (n > was) { b[id] = n; localStorage.cqBest = JSON.stringify(b); } return was > 0 && n > was; } catch { return false; } }
let waking = false; const lengthOf_ = id => MISSIONS[id].file ? lengthOf(id) : null;
async function play() {
  if (waking) return; let wild = [];
  if (G.pick === 'battle') { // most monsters arrive in the background; wait for the ones this battle needs
    wild = pickWild(); waking = true; $('go').textContent = 'Waking the monsters…'; const ready = await need([...new Set([...wild.map(w => w.id), ...G.players.map(p => p.monster)])]); waking = false; $('go').textContent = 'Start!'; if (G.state !== 'setup') return;
    wild = wild.filter(w => ready.includes(w.id)); if (!wild.length) wild = STARTERS.slice(0, 3).map(id => ({ id, sparkle: false })); G.players.forEach(p => { if (!ready.includes(p.monster)) p.monster = STARTERS[p.slot]; });
  }
  if (sporty()) { waking = true; $('go').textContent = 'Setting up…'; try { const id = G.pick, [mod] = await Promise.all([import(`./sports/${MISSIONS[id].file}.js`), need(CAST_FILES)]); await mod.load(); MISSIONS[id].cls = mod.default; } catch (e) { console.error(e); $('setupHint').textContent = 'Could not load this one. Check the internet and press Start again.'; return; } finally { waking = false; $('go').textContent = 'Start!'; } if (G.state !== 'setup') return; }
  endMission(); G.fresh = []; if (!G.players.length) addKeyboard(); G.state = 'play'; G.stars = 0; G.players.forEach(p => { p.stars = 0; resetInput(p); p.link?.send({ t: 'center' }); });
  const M = MISSIONS[G.pick], team = { stars: 0 };
  G.mission = new M.cls({ gfx, get players() { return G.players.filter(p => !p.away && !p.waiting); }, choice: G.dino, gentle, sfx, say, team, fx: (p, v) => p.link?.send({ t: 'fx', v }), sport: { level: +sport.level, len: lengthOf_(G.pick) }, wild, album: befriend, owned, shiny, found,
    finish: (icon, title, more = {}) => { G.last = { icon, title, stars: team.stars, best: !more.lines && record(G.pick, team.stars), ...more }; endMission(); G.state = 'results'; music('lobby'); draw(); } });
  gentleSounds(gentle && !sporty()); music(M.cls.music); resize(); G.mission.start(); draw();
}

// --- keyboard + mouse stand-in player --------------------------------------------------------------------------
const keys = new Set(); let kb = null;
function addKeyboard() { kb = addPlayer('keyboard', null, '🤖') || kb; draw(); }
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); keys.add(k);
  if (k === 'k' && G.state !== 'title' && !G.players.includes(kb)) { unlock(); addKeyboard(); }
  if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  if (k === 'escape' && (G.state === 'play' || G.state === 'book')) lobby();
  if (kb && G.players.includes(kb) && G.state === 'play') { if (k === ' ') { e.preventDefault(); kb.energy = Math.min(1, kb.energy + .45); G.mission?.gesture(kb, { g: 'hold', key: true }); } if ('123'.includes(k)) G.mission?.action(kb, 'move', +k - 1); }
});
const letGo = () => { if (kb && G.state === 'play') G.mission?.gesture(kb, { g: 'drop', key: true }); };
addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); if (e.key === ' ' && sporty()) letGo(); }); addEventListener('blur', () => keys.clear());
addEventListener('pointermove', e => { if (kb) { kb.tax = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); kb.tay = clamp(1 - e.clientY / innerHeight * 2, -1, 1); } });
addEventListener('pointerdown', () => { if (kb && G.state === 'play') { kb.mouse = true; G.mission?.gesture(kb, { g: 'hold', key: true }); } }); addEventListener('pointerup', () => { if (kb) { kb.mouse = false; if (sporty()) letGo(); } });

// --- boot -----------------------------------------------------------------------------------------------------------
let room = '';
const joinUrl = () => { const u = new URL('phone.html', location.href); u.search = ''; u.searchParams.set('r', room); const b = new URLSearchParams(location.search).get('broker'); if (b) u.searchParams.set('broker', b); return u.href; };
hostRoom({
  ready(code) { room = code; $('code').textContent = code; const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); const svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); $('qr').innerHTML = $('qr2').innerHTML = svg; draw(); },
  hello(link, pid, m) { const p = addPlayer(pid, link, m.avatar, !!m.little); if (p) p.lefty = !!m.lefty; if (!p) link.send({ t: 'ui', ui: { s: 'wait', msg: 'This room already has four players.' } }); draw(); },
  message(link, m) { const p = G.players.find(p => p.link === link); if (p) onMessage(p, m); },
  closed(link) { const p = G.players.find(p => p.link === link); if (p) removePlayer(p); },
  error(type) { if (!room) { $('code').textContent = '…'; $('note').textContent = `Can't reach the pairing service (${type}). Check the internet connection. Still trying…`; } },
});
function drawCards() { for (const [box, on] of [['cards', false], ['sports', true]]) $(box).replaceChildren(...Object.entries(MISSIONS).filter(([, m]) => !!m.file === on).map(([id, m]) => { const b = el('button', 'card', el('i', '', m.icon), el('b', '', m.name), el('span', '', m.text || best(id))); b.style.setProperty('--c', m.color); b.onclick = () => choose(id); return b; })); }
drawCards();
$('sportsBtn').onclick = () => { const on = $('lobby').classList.toggle('onlysports'); $('sportsBtn').textContent = on ? '◀ All games' : 'Couch Sports'; sfx('pop'); };
$('begin').onclick = () => { unlock(); document.documentElement.requestFullscreen?.().catch(() => {}); navigator.wakeLock?.request('screen').catch(() => {}); say('Welcome to Couch Quest! Scan the code with your phone to join.'); lobby(); };
const pace = () => { $('pace').textContent = gentle ? 'Pace: little kids (tap for big kids)' : 'Pace: big kids (tap for little kids)'; };
$('pace').onclick = () => { gentle = !gentle; try { localStorage.cqPace = gentle ? 'little' : 'big'; } catch {} pace(); }; pace();
$('gfx').onclick = () => { const o = ['auto', '3', '2', '1', '0'], n = o[(o.indexOf(String(quality)) + 1) % o.length]; quality = n; gfx.fixed = n !== 'auto'; gfx.setLevel(gfx.fixed ? +n : gfx.level); try { localStorage.cqGfx = n; } catch {} showQuality(); }; showQuality();
$('go').onclick = play; $('back').onclick = $('again').onclick = $('bookBack').onclick = lobby; $('bookBtn').onclick = book;
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.state !== 'title') navigator.wakeLock?.request('screen').catch(() => {}); });

let prev = performance.now(), syncAt = 0;
function step(dt) {
  if (kb && G.players.includes(kb)) { const ax = (a, b, c, d) => (keys.has(b) || keys.has(d) ? 1 : 0) - (keys.has(a) || keys.has(c) ? 1 : 0); kb.tst = ax('arrowleft', 'arrowright', 'a', 'd'); kb.tcl = ax('arrowdown', 'arrowup', 's', 'w'); kb.fire = kb.held = !!kb.mouse || keys.has(' '); kb.energy = Math.max(0, kb.energy - dt * 1.2); }
  for (const p of G.players) { p.steer = damp(p.steer, p.tst, 14, dt); p.climb = damp(p.climb, p.tcl, 12, dt); p.ax = damp(p.ax, p.tax, 18, dt); p.ay = damp(p.ay, p.tay, 18, dt); }
  if (!sporty()) for (const p of G.players) if (p.little) { if (p.energy > .45) p.burst = Math.max(p.burst, .2); if (p.burst > 0) p.burst -= dt; p.fire = p.held || p.burst > 0; }
  G.mission.tick(dt * (gentle && !sporty() ? .8 : 1));
}
function frame(now) {
  const raw = Math.max(0, now - prev) / 1000, dt = Math.min(.05, raw); prev = now;
  for (const p of G.players) if (p.link && !p.away && now - p.seen > 6000) removePlayer(p);
  if (G.state === 'play' && G.mission) {
    const pause = G.players.length > 0 && G.players.every(p => p.away); if (pause !== G.paused) { G.paused = pause; draw(); }
    if (!G.paused) step(dt); drawScores();
  }
  if (!G.mission) home?.tick(dt);
  const s = G.mission || home; if (s) gfx.render(s.scene, s.camera, now / 1000, s.split);
  if (s) gfx.pace(raw); // drops detail, not frames, on slow TVs and laptops
  if (now > syncAt) { syncAt = now + 90; sync(); }
  requestAnimationFrame(frame);
}
addEventListener('resize', resize); resize(); draw(); $('begin').disabled = true;
loadAll(k => { $('begin').textContent = `Waking the dinosaurs… ${Math.round(k * 100)}%`; }).then(() => new Promise(r => setTimeout(r, 30))).then(() => { home = makeHome(); resize(); $('begin').disabled = false; $('begin').textContent = "Let's go!"; document.body.classList.add('ready'); prev = performance.now(); (async () => { for (const m of ROSTER) await need([m.id]); })(); }).catch(e => { console.error(e); $('begin').textContent = 'Could not load. Check the internet and refresh.'; });
requestAnimationFrame(frame);
fresh(() => G.state === 'title', Object.values(MISSIONS).filter(m => m.file).map(m => `js/sports/${m.file}.js`));
if (new URLSearchParams(location.search).has('debug')) window.cq = { home: () => home, G, step, renderer, act, keys, addKeyboard, choose, play, lobby, onMessage, sport, book, page, gfx, render: () => gfx.render(G.mission.scene, G.mission.camera, 1, G.mission.split) };
