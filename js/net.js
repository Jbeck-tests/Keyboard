// Phone <-> TV link. Uses WebRTC data channels, so once paired, controls travel directly
// between the devices; the PeerJS broker is only used to introduce them to each other.
const PREFIX = 'couchquest-v1-';
const LETTERS = 'ABCDEFGHJKMNPRSTVWXYZ';
const Peer = () => window.peerjs?.Peer || window.Peer;

function options() {
  const b = new URLSearchParams(location.search).get('broker'); // ?broker=host:port for a private broker
  if (!b) return { debug: 1 };
  const [host, port] = b.split(':');
  return { host, port: +port || 443, path: '/', secure: !port, debug: 1 };
}
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), n => LETTERS[n % LETTERS.length]).join('');

/** TV side. handlers: ready(code), hello(link, pid, data), message(link, data), closed(link), error(text) */
export function hostRoom(handlers) {
  let code = sessionStorage.cqCode || newCode(), tries = 0, peer;
  const open = () => {
    peer = new (Peer())(PREFIX + code, options());
    const mine = peer;
    peer.on('open', () => { tries = 0; sessionStorage.cqCode = code; handlers.ready(code); });
    peer.on('connection', conn => {
      const link = { pid: null, send: m => { if (conn.open) conn.send(m); }, close: () => conn.close() };
      conn.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'hello') { link.pid = String(m.pid).slice(0, 40); handlers.hello(link, link.pid, m); }
        else if (link.pid) handlers.message(link, m);
      });
      conn.on('close', () => handlers.closed(link));
      conn.on('error', () => handlers.closed(link));
    });
    // Losing the broker does not hurt phones already paired; reconnect so new ones can join.
    peer.on('disconnected', () => setTimeout(() => { if (mine === peer && !mine.destroyed) mine.reconnect(); }, 2000));
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { peer.destroy(); code = newCode(); setTimeout(open, 200); }
      else if (e.type !== 'peer-unavailable') {
        handlers.error(e.type);
        if (peer.destroyed) setTimeout(open, Math.min(15000, 1500 * 2 ** tries++));
      }
    });
  };
  open();
}

/** Phone side. handlers: open(), lost(reason), message(data). Keeps retrying until stop(). */
export function joinRoom(code, hello, handlers) {
  let peer, conn, timer, stopped = false, lastHeard = 0, attempt = 0, asked = 0, trip = 30;
  const retry = why => {
    if (stopped) return;
    clearTimeout(timer); handlers.lost(why);
    try { peer?.destroy(); } catch {}
    peer = conn = null;
    timer = setTimeout(start, Math.min(5000, 700 + 600 * attempt++));
  };
  function start() {
    if (stopped) return;
    const p = peer = new (Peer())(options());
    timer = setTimeout(() => p === peer && retry('slow'), 14000);
    p.on('open', () => {
      if (p !== peer) return;
      const c = conn = p.connect(PREFIX + code, { serialization: 'json', reliable: true });
      c.on('open', () => { clearTimeout(timer); attempt = 0; lastHeard = Date.now(); c.send({ t: 'hello', ...hello() }); handlers.open(); });
      c.on('data', m => { lastHeard = Date.now(); if (m?.t === 'pong' && asked) { trip += (Math.min(300, performance.now() - asked) - trip) * .35; asked = 0; } handlers.message(m); });
      c.on('close', () => c === conn && retry('closed'));
    });
    p.on('error', e => p === peer && retry(e.type));
  }
  start();
  const beat = setInterval(() => {
    if (!conn?.open) return;
    asked = performance.now(); conn.send({ t: 'ping' });
    if (Date.now() - lastHeard > 7000) retry('silent');
  }, 1500);
  return { /** ms for a message to reach the TV */ get delay() { return trip / 2; }, send: m => { if (conn?.open && conn.dataChannel?.bufferedAmount < 20000) conn.send(m); }, stop() { stopped = true; clearInterval(beat); clearTimeout(timer); peer?.destroy(); } };
}
