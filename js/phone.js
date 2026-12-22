// The phone: asks for motion access, streams controls to the TV, and draws what the TV tells it to.
import { Motion } from './motion.js';
import { joinRoom } from './net.js';
import { unlock, sfx } from './audio.js';

const $ = id => document.getElementById(id), app = $('app'), M = new Motion();
const store = { get pid() { try { return localStorage.cqPid ||= Math.random().toString(36).slice(2) + Date.now().toString(36); } catch { return this.tmp ||= Math.random().toString(36).slice(2); } }, get avatar() { try { return localStorage.cqAvatar; } catch {} }, get little() { try { return localStorage.cqLittle === '1'; } catch { return false; } }, set little(v) { try { localStorage.cqLittle = v ? '1' : '0'; } catch {} }, set avatar(v) { try { localStorage.cqAvatar = v; } catch {} } };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const ic = t => el('span', { className: 'ic', textContent: t });
let net, ui = {}, key = '', fire = false, touch = { x: 0, y: 0, e: 0 }, lastAuto = 0, menu = false;
const send = m => net?.send(m), act = (a, v) => { sfx('pop'); buzz(20); send({ t: 'do', a, v }); };
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

// --- joining ---------------------------------------------------------------------------------------
function joinScreen(code = new URLSearchParams(location.search).get('r') || '') {
  const input = el('input', { value: code, maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'CODE' }); input.setAttribute('aria-label', 'Room code');
  const msg = el('div', { textContent: !isSecureContext ? 'This page is not on https, so motion is off. You can still play by touch.' : code ? 'Tap Join, then allow motion so the TV can feel you move.' : 'Type the four letters on the TV.' });
  const go = el('button', { className: 'big', textContent: 'Join!', onclick: () => { const c = input.value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { msg.textContent = 'The code is four letters. Look on the TV!'; return; } start(c); } });
  input.onkeydown = e => { if (e.key === 'Enter') go.click(); };
  app.replaceChildren(el('div', { className: 'mid' }, el('h1', { textContent: 'Couch Quest' }), input, msg, go));
}
async function start(code) {
  unlock(); await askMotion(); keepAwake();
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  overlay('Connecting to the TV…'); let tries = 0;
  net = joinRoom(code, () => ({ pid: store.pid, avatar: store.avatar, little: store.little }), {
    open() { tries = 0; key = ''; overlay(null); },
    lost(why) { tries++; overlay(why === 'peer-unavailable' ? `Can't find room ${code}. Is the TV on the join screen?` : 'Reconnecting to the TV…', tries > 1); },
    message(m) { if (m.t === 'ui') { ui = m.ui; render(); } else if (m.t === 'fx') feel(m.v); else if (m.t === 'center') { M.recenter(); touch = { x: 0, y: 0, e: 0 }; } },
  });
  setInterval(stream, 33);
}
function overlay(text, retry) { const n = $('net'); n.hidden = !text; n.replaceChildren(...(text ? [el('div', { style: 'font-size:48px', textContent: '📡' }), el('div', { textContent: text }), ...(retry ? [el('button', { className: 'quiet', textContent: 'Type a different code', onclick: () => location.replace(location.pathname + location.search.replace(/r=\w*/, 'r=')) })] : [])] : [])); }
async function askMotion() {
  // iPhones only allow this straight after a tap.
  try { await Promise.all([globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent].map(E => E?.requestPermission?.())); } catch {}
  addEventListener('deviceorientation', e => M.orient(e.alpha, e.beta, e.gamma, performance.now()));
  addEventListener('devicemotion', e => {
    let a = e.acceleration, now = performance.now(), swing;
    if (a?.x != null) swing = M.accel(a.x, a.y, a.z, now);
    else if ((a = e.accelerationIncludingGravity)?.x != null) swing = M.accel(Math.max(0, Math.abs(Math.hypot(a.x, a.y, a.z) - 9.8)), 0, 0, now);
    if (swing) send({ t: 'g', g: 'swing' });
  });
}
async function keepAwake() { const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock(); unlock(); } else fire = false; }); }

// --- streaming -----------------------------------------------------------------------------------------
const r2 = v => Math.round(v * 100) / 100;
function stream() {
  if (ui.s !== 'play') return; touch.e = Math.max(0, touch.e - .025); const L = M.live;
  send({ t: 'i', s: r2(L ? M.steer : touch.x), c: r2(L ? M.climb : touch.y), x: r2(L ? M.ax : touch.x), y: r2(L ? M.ay : touch.y), f: fire ? 1 : 0, e: r2(Math.max(M.energy, touch.e)), u: r2(M.up) });
  const dot = $('dot'); if (dot) dot.style.transform = `translateX(${(L ? M.steer : touch.x) * 28}vw)`;
  if (fire && ui.auto && !ui.prompt && performance.now() - lastAuto > (ui.auto === 'pew' ? 170 : 320)) { lastAuto = performance.now(); sfx(ui.auto); buzz(12); }
}
function feel(v) { const F = { hit: ['pop', 30], star: ['star', 40], bump: ['oops', [80, 40, 120]], pop: ['tick', 25], ready: ['shield', [40, 30, 40]], shield: ['shield', 90] }[v]; if (F) { sfx(F[0]); buzz(F[1]); } }

/** A button that needs a one second hold, so toddlers can't wander into menus. */
function holdButton(text, done, className = '') {
  const b = el('button', { textContent: text, className }); let t; const stop = () => { clearTimeout(t); b.classList.remove('holding'); };
  b.onpointerdown = () => { b.classList.add('holding'); t = setTimeout(() => { stop(); buzz(40); done(); }, 1000); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; return b;
}
const setLittle = v => { store.little = v; act('little', v); };
const avatars = () => el('div', { className: 'avs' }, ...ui.avatars.map(([a, taken]) => el('button', { textContent: a, disabled: taken, className: a === ui.me.avatar ? 'on' : '', onclick: () => act('avatar', a) })));
// --- drawing ----------------------------------------------------------------------------------------------
function render() {
  if (ui.me) { store.avatar = ui.me.avatar; document.body.style.setProperty('--me', ui.color || ui.me.color); }
  drawPrompt(); const { prompt, meter, ...rest } = ui, k = JSON.stringify(rest); if (k === key) return; key = k; fire = false; menu = false;
  const top = (title, menuBtn) => { const i = el('i', { textContent: ui.me.avatar }); i.style.background = ui.me.color; return el('div', { className: 'top' }, i, el('h2', { textContent: title }), ...(menuBtn ? [holdButton('Hold for menu', showMenu)] : [])); };
  if (ui.s === 'lobby') app.replaceChildren(top('Who are you?'), avatars(), el('h2', { textContent: 'Pick an adventure' }), el('div', { className: 'scroll' }, ...ui.missions.map(m => { const b = el('button', { className: 'opt mission', onclick: () => act('mission', m.id) }, el('i', { textContent: m.icon }), m.name); b.style.background = m.color; return b; }), el('button', { className: 'opt bookb', onclick: () => act('book') }, el('i', { textContent: '📖' }), el('span', {}, 'Monster Book', el('small', { textContent: ui.book + ' found' })))), el('button', { className: 'quiet', textContent: ui.little ? 'Little helper is on. Turn off' : 'Phone for a toddler? Turn on little helper', onclick: () => setLittle(!ui.little) }));
  else if (ui.s === 'book') { // keep the scroll position while pages turn
    const at = app.querySelector('.scroll.pages')?.scrollTop || 0, list = el('div', { className: 'scroll pages' }, el('div', { className: 'dex' }, ...ui.dex.map(([id, name, img]) => el('button', { className: (name ? '' : 'unknown') + (ui.page === id ? ' on' : ''), onclick: () => act('page', id) }, el('img', { src: img, alt: '' }), name || '???'))));
    app.replaceChildren(top(`Monster Book · ${ui.count}`), list, el('button', { className: 'big', textContent: 'Close the book', onclick: () => act('back') })); list.scrollTop = at;
  }
  else if (ui.s === 'helper') app.replaceChildren(top('Little helper'), avatars(), el('div', { className: 'mid' }, el('div', { style: 'font-size:140px;line-height:1.1', textContent: ui.me.avatar }), el('h1', { textContent: 'Ready!' })), holdButton('Hold to turn off little helper', () => setLittle(false), 'quiet'));
  else if (ui.s === 'play' && ui.ctl === 'little') {
    // Any touch anywhere does something. No reading, no aiming.
    const pad = el('div', { id: 'pad' }, ic(ui.icon)); const held = new Set();
    pad.onpointerdown = e => { held.add(e.pointerId); fire = true; touch.e = Math.min(1, touch.e + .3); pad.classList.add('down'); send({ t: 'g', g: 'tap' }); if (!ui.auto) sfx('pop'); buzz(20); };
    pad.onpointerup = pad.onpointercancel = e => { held.delete(e.pointerId); if (!held.size) { fire = false; pad.classList.remove('down'); } };
    app.replaceChildren(top('', true), pad);
  }
  else if (ui.s === 'setup') app.replaceChildren(top(`${ui.icon} ${ui.name}`), el('div', { className: 'scroll' }, ...ui.groups.flatMap(g => [el('h2', { textContent: g.label }), el('div', { className: 'row' }, ...g.opts.map(([id, icon, name, img]) => el('button', { className: 'opt' + (g.on === id ? ' on' : ''), onclick: () => act(g.a, id) }, img ? el('img', { src: img, alt: '' }) : el('i', { textContent: icon }), img ? `${icon} ${name}` : name)))])), el('button', { className: 'big', textContent: 'Start!', onclick: () => act('go') }), el('button', { className: 'quiet', textContent: 'Pick a different adventure', onclick: () => act('back') }));
  else if (ui.s === 'results') app.replaceChildren(el('div', { className: 'mid' }, el('div', { style: 'font-size:96px', textContent: ui.icon }), el('h1', { textContent: ui.title }), el('h2', { textContent: `You got ${ui.stars} ⭐` })), el('button', { className: 'big', textContent: 'Next adventure!', onclick: () => act('back') }));
  else if (ui.s === 'play' && ['steer', 'aim', 'solo'].includes(ui.ctl)) {
    const pad = el('div', { id: 'pad' }, ic(ui.icon), ui.btn, ...(ui.ctl === 'aim' ? [] : [el('div', { className: 'level' }, el('i', { id: 'dot' }))]), el('small', { textContent: M.live ? ui.hint : ui.hint + ' · Slide your finger to move' }));
    const move = e => { const r = pad.getBoundingClientRect(); touch.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width * 2 - 1) * 1.25)); touch.y = Math.max(-1, Math.min(1, (1 - (e.clientY - r.top) / r.height * 2) * 1.25)); };
    pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); fire = true; pad.classList.add('down'); move(e); }; pad.onpointermove = e => fire && move(e);
    pad.onpointerup = pad.onpointercancel = () => { fire = false; pad.classList.remove('down'); if (ui.ctl !== 'aim') touch.x = touch.y = 0; };
    app.replaceChildren(top(ui.title, true), pad, ...(ui.ctl === 'aim' ? [el('button', { className: 'quiet', textContent: 'Aim feels off? Point at the middle of the TV and tap here', onclick: () => { M.recenter(); buzz(30); } })] : []));
  } else if (ui.s === 'play' && ui.ctl === 'moves') app.replaceChildren(top(ui.title, true), el('h2', { textContent: ui.hint }), ...ui.moves.map(m => el('button', { className: 'opt', onclick: () => act('move', m.id) }, el('i', { textContent: m.icon }), el('span', {}, m.label, el('small', { textContent: m.sub })))));
  else app.replaceChildren(...(ui.s === 'play' ? [top(ui.title || 'Couch Quest', true)] : []), el('div', { className: 'mid' }, el('h1', { textContent: ui.msg || 'Watch the TV!' })));
}
function showMenu() {
  key = ''; const close = () => { key = ''; render(); };
  app.replaceChildren(el('div', { className: 'mid' }, el('h1', { textContent: 'Menu' }), el('button', { className: 'big', textContent: 'Keep playing', onclick: close }), ...(ui.swap ? [el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => { act('swap'); close(); } }, el('i', { textContent: '🔄' }), 'Switch seats')] : []), el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => { M.recenter(); close(); } }, el('i', { textContent: '🎯' }), 'Reset my aim'), el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => act('quit') }, el('i', { textContent: '🏠' }), 'Stop this adventure')));
  key = JSON.stringify((({ prompt, meter, ...r }) => r)(ui));
}
let promptKey = '';
function drawPrompt() {
  const p = ui.s === 'play' && ui.prompt, box = $('prompt'), k = p ? p.g + p.label : ''; box.hidden = !p;
  if (k !== promptKey) { promptKey = k; fire = false; $('pad')?.classList.remove('down'); if (p) { box.className = p.g === 'done' ? 'done' : 'g-' + p.g; box.replaceChildren(el('div', { className: 'fill' }), ic(p.icon), p.label, ...(p.g === 'done' ? [] : [el('small', { textContent: 'Hold on tight! (Tapping works too)' })])); if (p.g !== 'done') buzz([60, 50, 60]); } }
  if (p) box.firstChild.style.transform = `scaleY(${ui.meter || 0})`;
}
// Tapping counts as the move, so little hands and phones without motion can always play.
$('prompt').onpointerdown = () => { if (!ui.prompt || ui.prompt.g === 'done') return; touch.e = Math.min(1, touch.e + .5); buzz(15); send({ t: 'g', g: 'tap' }); };
document.addEventListener('contextmenu', e => e.preventDefault());
joinScreen();
