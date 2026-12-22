// The phone: asks for motion access, streams controls to the TV, and draws what the TV tells it to.
import { Motion, Swing, Stroke } from './motion.js';
import { joinRoom } from './net.js';
import { unlock, sfx } from './audio.js';
import { fresh } from './fresh.js';

const $ = id => document.getElementById(id), app = $('app'), M = new Motion(), W = new Swing(), S = new Stroke();
const store = { get pid() { try { return localStorage.cqPid ||= Math.random().toString(36).slice(2) + Date.now().toString(36); } catch { return this.tmp ||= Math.random().toString(36).slice(2); } }, get avatar() { try { return localStorage.cqAvatar; } catch {} }, get little() { try { return localStorage.cqLittle === '1'; } catch { return false; } }, get lefty() { try { return localStorage.cqLefty === '1'; } catch { return false; } }, set lefty(v) { try { localStorage.cqLefty = v ? '1' : '0'; } catch {} }, set little(v) { try { localStorage.cqLittle = v ? '1' : '0'; } catch {} }, set avatar(v) { try { localStorage.cqAvatar = v; } catch {} } };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const ic = t => el('span', { className: 'ic', textContent: t });
let flick = 0, peak = null, drag = { a: 0, w: 0 }, slides = {}, power = 0, net, ui = {}, key = '', fire = false, touch = { x: 0, y: 0, e: 0 }, lastAuto = 0, menu = false;
const send = m => net?.send(m), act = (a, v) => { if (ui.s !== 'play') M.facing(); sfx('pop'); buzz(20); send({ t: 'do', a, v }); };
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
  unlock(); await askMotion(); keepAwake(); setTimeout(() => M.facing(), 400);
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  overlay('Connecting to the TV…'); let tries = 0;
  net = joinRoom(code, () => ({ pid: store.pid, avatar: store.avatar, little: store.little, lefty: store.lefty }), {
    open() { tries = 0; key = ''; overlay(null); },
    lost(why) { tries++; overlay(why === 'peer-unavailable' ? `Can't find room ${code}. Is the TV on the join screen?` : 'Reconnecting to the TV…', tries > 1); },
    message(m) { if (m.t === 'ui') { ui = m.ui; if (S.on && ui.pad?.mode !== 'hold') S.drop(); render(); } else if (m.t === 'fx') feel(m.v); else if (m.t === 'center') { M.recenter(); touch = { x: 0, y: 0, e: 0 }; } },
  });
  setInterval(stream, 16);
}
function overlay(text, retry) { const n = $('net'); n.hidden = !text; n.replaceChildren(...(text ? [el('div', { style: 'font-size:48px', textContent: '📡' }), el('div', { textContent: text }), ...(retry ? [el('button', { className: 'quiet', textContent: 'Type a different code', onclick: () => location.replace(location.pathname + location.search.replace(/r=\w*/, 'r=')) })] : [])] : [])); }
async function askMotion() {
  // iPhones only allow this straight after a tap.
  try { await Promise.all([globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent].map(E => E?.requestPermission?.())); } catch {}
  addEventListener('deviceorientation', e => {
    const now = performance.now(); M.orient(e.alpha, e.beta, e.gamma, now);
    if (S.aim(M.dir, now)) { buzz(30); if (ui.pad?.through) strike(); else S.through = now; } // golf hits here; bowling waits for you to let go, but not for ever
  });
  addEventListener('devicemotion', e => {
    let a = e.acceleration, now = performance.now(), swing;
    if (a?.x != null) swing = M.accel(a.x, a.y, a.z, now);
    else if ((a = e.accelerationIncludingGravity)?.x != null) swing = M.accel(Math.max(0, Math.abs(Math.hypot(a.x, a.y, a.z) - 9.8)), 0, 0, now);
    if (ui.s === 'play') {
      const b = e.acceleration?.x != null ? e.acceleration : a, q = e.rotationRate, dt = Math.min(.1, Math.max(0, (now - (S.last || now)) / 1000)), grav = e.acceleration?.x == null ? 9.8 : 0, r = W.sample(now, a ? Math.abs(Math.hypot(b.x, b.y, b.z) - grav) : 0, q?.alpha != null ? { x: q.alpha, y: q.beta, z: q.gamma } : null, M.dir); S.last = now; if (e.acceleration?.x != null) M.shove(e.acceleration, e.accelerationIncludingGravity?.x != null ? e.accelerationIncludingGravity : null, dt); S.turn(q?.beta, dt);
      if (ui.ctl !== 'sport') { // adventures: any brisk move counts, and its peak says how hard and which way
        if (swing) flick = now; if (r) peak = { r, now }; const ok = peak && now - peak.now < 200;
        if (flick && (ok || now - flick > 260)) { flick = 0; send({ t: 'g', g: 'swing', ...(ok ? tidy(peak.r) : {}) }); peak = null; } return;
      }
      if (S.on && S.done && !ui.pad?.through && now - S.through > 300) strike();
      if (ui.pad?.mode === 'hold') return; if (W.whip && ui.pad?.mode === 'swing') send({ t: 'g', g: 'start' });
      if (r && ui.pad?.mode !== 'none') { send({ t: 'g', g: 'swing', ...tidy(r) }); buzz(25); }
    }
  });
}
async function keepAwake() { const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock(); unlock(); } else fire = false; }); }

// --- streaming -----------------------------------------------------------------------------------------
const tidy = r => ({ p: r2(r.p), w: r2(r.w), d: r2(r.d), v: r2(r.v), ago: Math.round(r.ago + (net?.delay || 0)) });
/** Finish a golf swing or let go of the ball. */
function strike() { const F = ui.pad?.full || 100; if (!S.on) return; S.drop(); fire = false; $('pad')?.classList.remove('down'); const K = ui.pad?.pace; if (S.top < 6 || K && S.pace < 70) return send({ t: 'g', g: 'cancel' }); send({ t: 'g', g: 'drop', p: r2(K ? Math.max(.05, Math.min(1, (S.pace - 90) / K)) : Math.min(1.3, S.top / F)), w: r2(twist()), d: 0, v: 0, ago: 0 }); }
// A little wobble is only human, so the first few degrees of wrist turn are free.
const twist = () => { const t = S.roll, a = Math.max(0, Math.abs(t) - 10) / 60; return Math.sign(t) * Math.min(1, a); };
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
function stream() {
  // Every game follows the hand, so the TV gets every reading.
  if (ui.s !== 'play') return; touch.e = Math.max(0, touch.e - (ui.ctl === 'sport' ? .016 : .0125)); const L = M.live, aiming = ui.pad?.mode === 'aim', clip = v => Math.max(-1, Math.min(1, v));
  send({ t: 'i', s: r2(L ? M.steer : touch.x), c: r2(L ? M.climb : touch.y), x: aiming ? r3(clip((L ? M.ax : 0) + touch.x)) : r2(L ? M.ax : touch.x), y: aiming ? r3(clip((L ? M.ay : 0) + touch.y)) : r2(L ? M.ay : touch.y), f: fire ? 1 : 0, e: r2(Math.max(M.energy, touch.e)), u: r2(M.up), v: L ? [...M.dir, ...M.screen].map(r3) : null, h: M.push.map(r2), ...(ui.ctl === 'sport' ? { ...(S.on ? { a: r2(Math.max(S.done ? 0 : S.angle / (ui.pad?.full || 100), drag.a)), w: r2(drag.a > S.angle / 100 ? drag.w : twist()) } : {}) } : {}) });
  const pow = $('pow'); if (pow) { power = ui.pad?.mode === 'hold' ? (S.on ? Math.max(S.angle / (ui.pad.full || 100), drag.a) : power * .9) : Math.max(W.speed, power - .012); pow.style.transform = `scaleX(${Math.min(1, power)})`; }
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
  const tile = m => { const b = el('button', { className: 'opt mission', onclick: () => act('mission', m.id) }, el('i', { textContent: m.icon }), m.name); b.style.background = m.color; return b; };
  if (ui.s === 'lobby') app.replaceChildren(top('Who are you?'), avatars(), el('div', { className: 'tabs' }, ...[[false, '🚀 Adventures'], [true, '🎾 Couch Sports']].map(([v, t]) => el('button', { textContent: t, className: sportsTab === v ? 'on' : '', onclick: () => { sportsTab = v; buzz(15); key = ''; render(); } }))), el('div', { className: 'scroll' }, ...(sportsTab ? [ui.missions.some(m => m.sport) ? el('div', { className: 'row sporty' }, ...ui.missions.filter(m => m.sport).map(tile)) : el('p', { className: 'say', textContent: 'The TV is running an older version without the sports. Refresh the page on the TV, then scan its new code.' })] : ui.missions.filter(m => !m.sport).map(tile)), ...(sportsTab ? [] : [el('button', { className: 'opt bookb', onclick: () => act('book') }, el('i', { textContent: '📖' }), el('span', {}, 'Monster Book', el('small', { textContent: ui.book + ' found' })))])), ...(sportsTab ? [] : [el('button', { className: 'quiet', textContent: ui.little ? 'Little helper is on. Turn off' : 'Phone for a toddler? Turn on little helper', onclick: () => setLittle(!ui.little) })]));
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
  else if (ui.s === 'setup') app.replaceChildren(top(`${ui.icon} ${ui.name}`), el('div', { className: 'scroll' }, ...ui.groups.flatMap(g => [el('h2', { textContent: g.label }), el('div', { className: 'row' }, ...g.opts.map(([id, icon, name, img]) => el('button', { className: 'opt' + (g.on === id ? ' on' : ''), onclick: () => { if (g.a === 'hand') store.lefty = id === 'L'; act(g.a, id); } }, img ? el('img', { src: img, alt: '' }) : el('i', { textContent: icon }), img ? `${icon} ${name}` : name)))])), el('button', { className: 'big', textContent: 'Start!', onclick: () => act('go') }), el('button', { className: 'quiet', textContent: 'Pick a different adventure', onclick: () => act('back') }));
  else if (ui.s === 'results') app.replaceChildren(el('div', { className: 'mid' }, el('div', { style: 'font-size:96px', textContent: ui.icon }), el('h1', { textContent: ui.title }), el('h2', { textContent: ui.sub || `You got ${ui.stars} ⭐` })), ...(ui.sub ? [el('button', { className: 'big', textContent: 'Play again', onclick: () => act('rematch') })] : []), el('button', { className: ui.sub ? 'opt' : 'big', style: ui.sub ? 'width:100%;flex:none' : '', textContent: ui.sub ? 'Play something else' : 'Next adventure!', onclick: () => act('back') }));
  else if (ui.s === 'play' && ui.ctl === 'sport') app.replaceChildren(top(ui.title, true), ...sport());
  else if (ui.s === 'play' && ['steer', 'aim', 'solo'].includes(ui.ctl)) {
    const pad = el('div', { id: 'pad' }, ic(ui.icon), ui.btn, ...(ui.ctl === 'aim' ? [] : [el('div', { className: 'level' }, el('i', { id: 'dot' }))]), el('small', { textContent: M.live ? ui.hint : ui.hint + ' · Slide your finger to move' }));
    const move = e => { const r = pad.getBoundingClientRect(); touch.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width * 2 - 1) * 1.25)); touch.y = Math.max(-1, Math.min(1, (1 - (e.clientY - r.top) / r.height * 2) * 1.25)); };
    pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); fire = true; pad.classList.add('down'); move(e); }; pad.onpointermove = e => fire && move(e);
    pad.onpointerup = pad.onpointercancel = () => { fire = false; pad.classList.remove('down'); if (ui.ctl !== 'aim') touch.x = touch.y = 0; };
    app.replaceChildren(top(ui.title, true), pad, ...(ui.ctl === 'aim' ? [el('button', { className: 'quiet', textContent: 'Aim feels off? Point at the middle of the TV and tap here', onclick: () => { M.recenter(); buzz(30); } })] : []));
  } else if (ui.s === 'play' && ui.ctl === 'moves') app.replaceChildren(top(ui.title, true), el('h2', { textContent: ui.hint }), ...ui.moves.map(m => el('button', { className: 'opt', onclick: () => act('move', m.id) }, el('i', { textContent: m.icon }), el('span', {}, m.label, el('small', { textContent: m.sub })))));
  else app.replaceChildren(...(ui.s === 'play' ? [top(ui.title || 'Couch Quest', true)] : []), el('div', { className: 'mid' }, el('h1', { textContent: ui.msg || 'Watch the TV!' })));
}
let sportsTab = false; // which half of the lobby this phone is looking at
/** Sports: sliders and buttons to line a shot up, and one big pad to grip while you swing. */
function sport() {
  const out = []; if (slides.turn !== ui.turn) slides = { turn: ui.turn }; if (ui.hint) out.push(el('p', { className: 'say', textContent: ui.hint }));
  for (const s of ui.sliders || []) {
    const knob = el('i'), track = el('div', { className: 'track' }, knob), put = v => { slides[s.a] = v; knob.style.left = (v + 1) * 50 + '%'; }; let sent = 0; put(slides[s.a] ?? s.v ?? 0);
    const move = (e, end) => { const r = track.getBoundingClientRect(); let v = Math.max(-1, Math.min(1, ((e.clientX - r.left - 26) / (r.width - 52)) * 2 - 1)); if (Math.abs(v) < .05) v = 0; put(v); if (end || performance.now() - sent > 50) { sent = performance.now(); send({ t: 'do', a: s.a, v: r2(v) }); } };
    track.onpointerdown = e => { track.setPointerCapture(e.pointerId); track.on = true; move(e); }; track.onpointermove = e => track.on && move(e); track.onpointerup = track.onpointercancel = e => { track.on = false; move(e, true); };
    out.push(el('div', { className: 'slide' }, el('b', { textContent: s.label }), track));
  }
  for (const r of ui.rows || []) out.push(el('div', { className: 'pills' }, ...r.opts.map(([v, label]) => el('button', { textContent: label, className: r.on === v ? 'on' : '', onclick: () => act(r.a, v) }))));
  const P = ui.pad; if (!P || P.mode === 'none') return [...out, el('div', { className: 'mid' }, el('div', { style: 'font-size:96px', textContent: P?.icon || '👀' }), el('h1', { textContent: P?.label || 'Watch the TV' }))];
  const pad = el('div', { id: 'pad', className: ui.sliders ? 'tight' : '' }, ic(P.icon), P.label, el('div', { className: 'bar' }, el('i', { id: 'pow' })), el('small', { textContent: P.tip || '' })); let from = null, swipe = null, at = 0, side = 0;
  pad.onpointerdown = e => {
    pad.setPointerCapture(e.pointerId); at = performance.now(); const r = pad.getBoundingClientRect(); side = e.clientX > r.left + r.width / 2 ? 1 : -1; from = swipe = [e.clientX, e.clientY]; fire = true; drag = { a: 0, w: 0 }; pad.classList.add('down'); buzz(15);
    if (P.mode === 'hold') { S.keep = !P.through; S.grab(); send({ t: 'g', g: 'hold' }); } else if (P.mode === 'swing') send({ t: 'g', g: 'tap', ago: Math.round(net?.delay || 0) }); else if (P.mode === 'jump') send({ t: 'g', g: 'hold', ago: Math.round(net?.delay || 0) }); else if (P.mode === 'aim') { M.recenter(); touch.x = touch.y = 0; send({ t: 'g', g: 'hold' }); }
  };
  // No room to swing? Pull a finger down the pad to draw back, slide it sideways to curve, and let go.
  pad.onpointermove = e => { swipe = [e.clientX, e.clientY]; if (fire && P.mode === 'aim') { touch.x = (e.clientX - from[0]) / 170; touch.y = (from[1] - e.clientY) / 170; } if (fire && P.mode === 'hold') { const dx = e.clientX - from[0]; drag = { a: Math.max(0, Math.min(1.1, (e.clientY - from[1] - 14) / 210)), w: Math.sign(dx) * Math.min(1, Math.max(0, Math.abs(dx) - 25) / 130) }; } };
  pad.onpointercancel = () => { fire = false; pad.classList.remove('down'); if (P.mode === 'aim') send({ t: 'g', g: 'cancel' }); if (P.mode === 'hold') { S.drop(); send({ t: 'g', g: 'cancel' }); } };
  pad.onpointerup = () => {
    if (!fire) return; fire = false; pad.classList.remove('down');
    if (P.mode === 'aim' || P.mode === 'jump') return send({ t: 'g', g: P.mode === 'aim' ? 'drop' : 'let', ago: Math.round(net?.delay || 0) });
    if (P.mode === 'blade') { const dx = swipe[0] - from[0], dy = from[1] - swipe[1], n = Math.hypot(dx, dy), ms = performance.now() - at; if (n > 45 && ms < 450) { buzz(25); send({ t: 'g', g: 'swipe', p: r2(Math.max(.25, Math.min(1, n / ms * .55))), d: r2(dx / n), v: r2(dy / n), w: 0, ago: Math.round(net?.delay || 0) }); } return; }
    if (P.mode === 'box') { if (performance.now() - at < 220) send({ t: 'g', g: 'tap', d: side }); return; } if (P.mode !== 'hold' || !S.on) return;
    if (drag.a > .04 && drag.a * 100 > S.top * .6) { S.drop(); send({ t: 'g', g: 'drop', p: r2(drag.a), w: r2(drag.w), d: 0, v: 0, ago: 0 }); } else if (P.through && !S.coming) { S.drop(); send({ t: 'g', g: 'cancel' }); } else strike();
  };
  return [...out, pad];
}
function showMenu() {
  key = ''; const close = () => { key = ''; render(); };
  app.replaceChildren(el('div', { className: 'mid' }, el('h1', { textContent: 'Menu' }), el('button', { className: 'big', textContent: 'Keep playing', onclick: close }), ...(ui.swap ? [el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => { act('swap'); close(); } }, el('i', { textContent: '🔄' }), 'Switch seats')] : []), el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => { M.recenter(); M.facing(); close(); } }, el('i', { textContent: '🎯' }), 'Reset my aim'), ...(ui.ctl === 'sport' ? [el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => { act('retune'); close(); } }, el('i', { textContent: '⏱️' }), 'Set the timing again')] : []), el('button', { className: 'opt', style: 'width:100%;flex:none', onclick: () => act('quit') }, el('i', { textContent: '🏠' }), ui.ctl === 'sport' ? 'Stop this game' : 'Stop this adventure')));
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
fresh(() => !net);
