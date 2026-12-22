// Slices a triangle mesh in two along a plane through its middle, and closes both halves with a flat face.
// Plain arrays in and out, so it can be tested without a browser.
/** n: the plane's normal. Returns [above, below], each { position, normal, uv, cap: { position, normal } }. */
export function cleave({ position: P, normal: N, uv: U, index }, n) {
  const count = index ? index.length : P.length / 3, at = i => { const k = index ? index[i] : i; return { p: [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], n: [N[k * 3], N[k * 3 + 1], N[k * 3 + 2]], u: U ? [U[k * 2], U[k * 2 + 1]] : [0, 0] }; }, side = v => v.p[0] * n[0] + v.p[1] * n[1] + v.p[2] * n[2];
  const mix = (a, b, t) => ({ p: a.p.map((x, i) => x + (b.p[i] - x) * t), n: a.n.map((x, i) => x + (b.n[i] - x) * t), u: a.u.map((x, i) => x + (b.u[i] - x) * t) }), out = [0, 1].map(() => ({ position: [], normal: [], uv: [], cap: { position: [], normal: [] } })), rims = [];
  const put = (o, ...tri) => { for (const v of tri) { o.position.push(...v.p); o.normal.push(...v.n); o.uv.push(...v.u); } };
  for (let i = 0; i < count; i += 3) {
    const T = [at(i), at(i + 1), at(i + 2)], d = T.map(side), up = d.map(v => v >= 0), n1 = up.filter(Boolean).length; if (n1 === 3 || n1 === 0) { put(out[n1 ? 0 : 1], ...T); continue; }
    // One corner is alone on its side: cut the two edges that lead to it.
    const k = up.findIndex(v => v === (n1 === 1)), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3], ab = mix(a, b, d[k] / (d[k] - d[(k + 1) % 3])), ac = mix(a, c, d[k] / (d[k] - d[(k + 2) % 3])), solo = n1 === 1 ? 0 : 1; put(out[solo], a, ab, ac); put(out[1 - solo], ab, b, c, ab, c, ac); rims.push(solo ? [ac.p, ab.p] : [ab.p, ac.p]);
  }
  if (rims.length) { const mid = [0, 1, 2].map(i => rims.reduce((s, r) => s + r[0][i] + r[1][i], 0) / rims.length / 2), to = n.map(v => -v); for (const [a, b] of rims) { out[0].cap.position.push(...mid, ...b, ...a); out[1].cap.position.push(...mid, ...a, ...b); for (let i = 0; i < 3; i++) { out[0].cap.normal.push(...to); out[1].cap.normal.push(...n); } } }
  return out;
}
