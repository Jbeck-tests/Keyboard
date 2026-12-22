// Browsers keep old copies of a site's files for a while. On opening, compare them with the live ones and reload if they changed.
export async function fresh(idle, extra = []) {
  try {
    const last = +(sessionStorage.cqFresh || 0); if (Date.now() - last < 120000) return;
    const mine = u => u.startsWith(location.origin) && !u.includes('/vendor/') && u.endsWith('.js');
    const loaded = performance.getEntriesByType('resource').map(r => r.name.split('?')[0]).filter(mine), urls = [...new Set([location.origin + location.pathname, ...loaded, ...extra.map(u => new URL(u, document.baseURI).href)])];
    const changed = await Promise.all(urls.map(async u => {
      const old = await fetch(u, { cache: 'force-cache' }).then(r => r.text()), now = await fetch(u, { cache: 'no-cache' }); return now.ok && await now.text() !== old;
    }));
    if (changed.some(Boolean) && idle()) { sessionStorage.cqFresh = Date.now(); location.reload(); }
  } catch {} // offline or blocked: carry on with what we have
}
