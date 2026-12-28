// Gebäude, Mauern, Brücken: statische Hülle -> bei Schaden Zerlegung in Bauteile mit Statik
import * as THREE from 'three';
import { W, dec, hBase, inPoly, rnd } from './world.js';
import { L, cityMaterial } from './textures.js';
const CH = 512, CELL = 64;
const lin = h => { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; };
const WALLC = ['#fbf6ea', '#f3e6c4', '#f0dcae', '#ead0b0', '#f6f2ec', '#e6d9c8', '#dfe3da', '#f1cfa6', '#e8c9b4', '#fffdf6', '#d9dfe3', '#efe2b4'].map(lin);
const OLDC = ['#f4e3bd', '#e9c79a', '#d9a988', '#f3ecda', '#c9d3c0', '#e2b9a2', '#efd9a0', '#d7c8b2'].map(lin);
const ROOFC = ['#a8503a', '#96452f', '#b45f43', '#8a4636', '#7b4a3c', '#6b5148', '#55504e', '#a35a42'].map(lin);
const WHITE = [255, 255, 255], GREY = lin('#c9c5bd');

export class Out {
  constructor() { this.p = []; this.n = []; this.u = []; this.l = []; this.c = []; this.i = []; }
  poly(pts, n, uv, layer, col, tris) {
    const b = this.l.length, m = pts.length;
    for (let k = 0; k < m; k++) { const q = pts[k]; this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[k][0], uv[k][1]); this.l.push(layer); this.c.push(col[0], col[1], col[2]); }
    const t = tris || Array.from({ length: m - 2 }, (_, k) => [0, k + 1, k + 2]);
    for (const [a, c, d] of t) {
      const A = pts[a], B = pts[c], C = pts[d], x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], u = C[0] - A[0], v = C[1] - A[1], w = C[2] - A[2];
      (y * w - z * v) * n[0] + (z * u - x * w) * n[1] + (x * v - y * u) * n[2] >= 0 ? this.i.push(b + a, b + c, b + d) : this.i.push(b + a, b + d, b + c);
    }
  }
  geo(flat) {
    const g = new THREE.BufferGeometry(); let { p, n, u, l, c, i } = this;
    if (flat) { const P = [], N = [], U = [], Y = [], C = []; for (const k of i) { P.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]); N.push(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]); U.push(u[k * 2], u[k * 2 + 1]); Y.push(l[k]); C.push(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]); } p = P; n = N; u = U; l = Y; c = C; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(u), 2));
    g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(l), 1)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c), 3, true));
    if (!flat) g.setIndex(l.length > 65535 ? new THREE.BufferAttribute(new Uint32Array(i), 1) : new THREE.BufferAttribute(new Uint16Array(i), 1));
    return g;
  }
}
const clip = (P, a, b, c) => {                     // Sutherland-Hodgman, behält a*u+b*v+c>=0
  const o = []; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], d = a * p[0] + b * p[1] + c, e = a * q[0] + b * q[1] + c; if (d >= 0) o.push(p); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const t = d / (d - e); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return o;
};
const area = P => { let s = 0; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Haustypen: [Geschosshöhe, Fensterabstand, EG-Textur, OG-Textur, Giebel, HP, Dichte]
const T = [[2.9, 2.9, L.HOUSE, L.HOUSE, L.PLASTER, 100, 1100], [2.8, 2.7, L.ALT, L.FACH, L.FACHP, 80, 900], [3.2, 2.7, L.ALT, L.ALT, L.PLASTER, 120, 1200], [3.6, 4.6, L.GEW, L.GEW, L.METAL, 90, 900], [5.5, 6, L.IND, L.IND, L.METAL, 70, 500], [5.5, 4, L.STONE, L.CHURCH, L.STONE, 240, 1700], [2.8, 3.2, L.GARAGE, L.PLASTER, L.PLASTER, 80, 1000], [2.8, 3.2, L.WOOD, L.WOOD, L.WOOD, 45, 500], [2.8, 4.4, L.BLOCK, L.BLOCK, L.PLASTER, 130, 1200]];

export function initBuilding(e, id) {
  const b = { id, t: e[0], rs: e[1], eave: e[2] / 10, rh: e[3] / 10, name: W.names[e[4]], pts: dec(e[5], 10), state: 0 }, p = b.pts, n = p.length;
  let x = 0, z = 0; for (let i = 0; i < n; i += 2) { x += p[i]; z += p[i + 1]; } b.x = x / (n / 2); b.z = z / (n / 2);
  let best = 1e18; for (let i = 0; i < n; i += 2) {   // kleinstes umschließendes Rechteck
    const dx = p[(i + 2) % n] - p[i], dz = p[(i + 3) % n] - p[i + 1], l = Math.hypot(dx, dz); if (l < .5) continue; const ux = dx / l, uz = dz / l;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let k = 0; k < n; k += 2) { const u = p[k] * ux + p[k + 1] * uz, v = -p[k] * uz + p[k + 1] * ux; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    const A = (a1 - a0) * (b1 - b0); if (A < best) { best = A; const u = (a0 + a1) / 2, v = (b0 + b1) / 2; b.ux = ux; b.uz = uz; b.hu = (a1 - a0) / 2; b.hv = (b1 - b0) / 2; b.cx = u * ux - v * uz; b.cz = u * uz + v * ux; }
  }
  if (b.hv > b.hu) { const u = b.ux; b.ux = -b.uz; b.uz = u; [b.hu, b.hv] = [b.hv, b.hu]; }
  b.r = Math.hypot(b.hu, b.hv); b.h = b.eave + b.rh; const S = T[b.t]; b.fl = Math.max(1, Math.round(b.eave / S[0])); b.fh = b.eave / b.fl;
  const r = rnd(id, 5), q = rnd(id, 8); b.col = b.t === 2 || b.t === 8 ? OLDC[r * 8 | 0] : b.t === 5 ? lin('#e9dcc6') : b.t === 1 ? WHITE : b.t === 4 ? lin(['#dfe3e6', '#c4cfd8', '#e8e4da', '#b8c4be'][r * 4 | 0]) : WALLC[r * 12 | 0]; b.rcol = b.t === 5 ? lin('#6d4a3e') : ROOFC[q * (b.t === 1 ? 5 : 8) | 0];
  return b;
}
export function place(b) {                          // Höhe erst bei Bedarf
  if (b.y0 !== undefined) return; let s = 0, m = 1e9, M = -1e9; const n = b.pts.length;
  for (let i = 0; i < n; i += 2) { const h = hBase(b.pts[i], b.pts[i + 1]); s += h; m = Math.min(m, h); M = Math.max(M, h); }
  b.y0 = s / (n / 2) * .8 + M * .2 + .1; b.ymin = m - .8;
}
function frame(b) {
  const P = [], n = b.pts.length; for (let i = 0; i < n; i += 2) { const x = b.pts[i] - b.cx, z = b.pts[i + 1] - b.cz; P.push([x * b.ux + z * b.uz, -x * b.uz + z * b.ux]); }
  const { hu, hv, rh, rs } = b, d = hu - hv, w = (u, v, y) => [b.cx + u * b.ux - v * b.uz, y, b.cz + u * b.uz + v * b.ux];
  const H = rs === 1 ? (u, v) => rh * (1 - Math.abs(v) / hv) : rs === 2 ? (u, v) => rh * Math.min(1 - Math.abs(v) / hv, (hu - Math.abs(u)) / hv) : rs === 4 ? (u, v) => rh * (1 - Math.max(Math.abs(u) / hu, Math.abs(v) / hv)) : () => 0;
  const reg = rs === 1 ? [[[0, 1, 0]], [[0, -1, 0]]] : rs === 2 ? [[[0, 1, 0], [-1, 1, d], [1, 1, d]], [[0, -1, 0], [-1, -1, d], [1, -1, d]], [[1, -1, -d], [1, 1, -d]], [[-1, -1, -d], [-1, 1, -d]]] : rs === 4 ? [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => a ? [[a / hu, 1 / hv, 0], [a / hu, -1 / hv, 0]] : [[1 / hu, c / hv, 0], [-1 / hu, c / hv, 0]]) : [[]];
  const o = rs ? (b.t === 6 || b.r < 5 ? .2 : .5) : 0, scale = (P, s) => P.map(([u, v]) => [u * (hu + s) / hu, v * (hv + s) / hv]);
  return { P, w, H, reg, over: scale(P, o), scale };
}
// Wände als Liste {a,b (uv), k Fensterachsen, n (Welt-Normale)}
function edges(b, F) {
  const sp = T[b.t][1]; let mx = 0, me = 0; const E = F.P.map((a, i) => { const c = F.P[(i + 1) % F.P.length], du = c[0] - a[0], dv = c[1] - a[1], len = Math.hypot(du, dv) || .01; if (len > mx) { mx = len; me = i; } const nu = dv / len, nv = -du / len; return { a, c, len, k: Math.max(1, Math.round(len / sp)), plain: len < sp * .55, n: [nu * b.ux - nv * b.uz, 0, nu * b.uz + nv * b.ux], nu, nv }; });
  E[me].door = b.t === 0 || b.t === 1 || b.t === 2 || b.t === 8 ? E[me].k >> 1 : -1; return E;
}
const layerOf = (b, e, f, i) => { const S = T[b.t]; if (e.plain) return S[4]; if (f === 0) { if (b.t === 6 && !(e.len > 2 && e.len < 9)) return L.PLASTER; if (i >= 0 && e.door === i) return L.DOOR; if ((b.t === 1 || b.t === 2) && b.id % 3 === 0 && e.door >= 0) return L.SHOP; return S[2]; } return S[3]; };
const lerp = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
function gable(b, F, e, ts) {                       // Giebelteile zwischen Parametern ts
  if (!b.rs) return []; const cut = [...ts]; if (e.a[1] * e.c[1] < 0) cut.push(e.a[1] / (e.a[1] - e.c[1])); if (b.rs !== 1) cut.push(.5); cut.sort((x, y) => x - y); const o = [];
  for (let i = 0; i < cut.length - 1; i++) { if (cut[i + 1] - cut[i] < 1e-3) continue; const p = lerp(e.a, e.c, cut[i]), q = lerp(e.a, e.c, cut[i + 1]), h = Math.max(0, F.H(...p)), g = Math.max(0, F.H(...q)); if (Math.max(h, g) > .15) o.push([p, q, h, g, cut[i], cut[i + 1]]); } return o;
}
const roofUV = (b, F, p) => { if (!b.rs) return p.map(([u, v]) => [u / 4, v / 4]); const g = b.rh / b.hv, s = Math.hypot(1, g); return p.map(([u, v]) => b.rs === 1 || p.reduce((m, q) => m + Math.abs(q[1]) / b.hv - Math.abs(q[0]) / b.hu, 0) > 0 ? [u / 2.2, -Math.abs(v) * s / 2.2] : [v / 2.2, -Math.abs(u) * s / 2.2]); };

export function emit(b, o) {
  if (b.kind) return emitLinear(b, o); place(b);
  const F = frame(b), S = T[b.t], y0 = b.y0, y1 = y0 + b.eave;
  const wall = (e, t0, t1, a, c, u0, u1, v1, l, col) => { const p = lerp(e.a, e.c, t0), q = lerp(e.a, e.c, t1); o.poly([F.w(...p, a), F.w(...q, a), F.w(...q, c), F.w(...p, c)], e.n, [[u0, 0], [u1, 0], [u1, v1], [u0, v1]], l, col); };
  for (const e of edges(b, F)) {
    wall(e, 0, 1, b.ymin, y0, 0, e.len / 3, (y0 - b.ymin) / 3, L.CONCRETE, GREY);
    const g = y0 + b.fh, k = e.k; if (e.door >= 0 && !e.plain) { const d = e.door, l = layerOf(b, e, 0, -1); if (d) wall(e, 0, d / k, y0, g, 0, d, 1, l, b.col); wall(e, d / k, (d + 1) / k, y0, g, 0, 1, 1, L.DOOR, b.col); if (d < k - 1) wall(e, (d + 1) / k, 1, y0, g, d + 1, k, 1, l, b.col); } else wall(e, 0, 1, y0, g, 0, k, 1, layerOf(b, e, 0, -1), b.col);
    if (b.fl > 1) wall(e, 0, 1, g, y1, 0, k, b.fl - 1, layerOf(b, e, 1), b.col);
    for (const [p, q, h, i, s, t] of gable(b, F, e, [0, 1])) { const P = [F.w(...p, y1), F.w(...q, y1), F.w(...q, y1 + i), F.w(...p, y1 + h)], U = [[s * k, 0], [t * k, 0], [t * k, i / b.fh], [s * k, h / b.fh]]; o.poly(P, e.n, U, S[4], b.col); }
  }
  for (const R of F.reg) {
    let P = F.over; for (const h of R) P = clip(P, ...h); if (P.length < 3 || area(P) < .1) continue;
    const pts = P.map(([u, v]) => F.w(u, v, y1 + F.H(u, v) + (b.rs ? .06 : .02))), c2 = P.map(q => new THREE.Vector2(q[0], q[1])); let tr = THREE.ShapeUtils.triangulateShape(c2, []); if (!tr.length) continue;
    let n = [0, 1, 0]; if (b.rs) { const [i, j, k] = tr.reduce((m, t) => { const A = area(t.map(q => P[q])); return A > m[0] ? [A, t] : m; }, [0, tr[0]])[1]; n = norm(cross(sub(pts[j], pts[i]), sub(pts[k], pts[i]))); if (n[1] < 0) n = n.map(q => -q); }
    o.poly(pts, n, roofUV(b, F, P), b.rs ? L.TILES : L.GRAVEL, b.rs ? b.rcol : WHITE, tr);
  }
}
// ---------- Bauteile ----------
export function prism(o, A, E, uv, lA, lB, lS, col, off = [0, 0, 0]) {
  const a = A.map(p => sub(p, off)), c = a.map(p => [p[0] + E[0], p[1] + E[1], p[2] + E[2]]); let n = norm(cross(sub(a[1], a[0]), sub(a[2], a[0]))); if (dot(n, E) > 0) n = n.map(q => -q);
  o.poly(a, n, uv, lA, col); o.poly(c, n.map(q => -q), uv, lB, lB === lA ? col : WHITE); const m = a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length, s[2] + p[2] / a.length], [0, 0, 0]), el = Math.hypot(...E);
  for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], d = sub(q, p), l = Math.hypot(...d); if (l < .02) continue; let s = norm(cross(d, E)); if (dot(s, sub(p, m)) < 0) s = s.map(v => -v); o.poly([p, q, c[(i + 1) % a.length], c[i]], s, [[0, 0], [l / 2, 0], [l / 2, el / 2], [0, el / 2]], lS, WHITE); }
}
function mk(b, A, E, uv, lA, lB, lS, col, f, kind, hp, dens, ground) {
  if (A.length > 9) A = A.filter((_, i) => i % Math.ceil(A.length / 9) === 0), uv = A.map(p => [p[0] / 3, p[2] / 3]);
  const all = [...A, ...A.map(p => [p[0] + E[0], p[1] + E[1], p[2] + E[2]])], c = [0, 0, 0]; for (const p of all) for (let k = 0; k < 3; k++) c[k] += p[k] / all.length;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of all) { const x = p[0] - b.cx, z = p[2] - b.cz, q = [x * b.ux + z * b.uz, p[1], -x * b.uz + z * b.ux]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } }
  let ar = 0; for (let i = 1; i < A.length - 1; i++) ar += Math.hypot(...cross(sub(A[i], A[0]), sub(A[i + 1], A[0]))) / 2; const vol = ar * Math.hypot(...E); if (vol < .003) return;
  b.pieces.push({ b, A, E, uv, lA, lB, lS, col, f, kind, hp, vol, mass: vol * dens, ground, c, lo, hi, nb: [], alive: true });
}
export function makePieces(b) {
  b.pieces = []; if (b.kind) return piecesLinear(b); place(b);
  const F = frame(b), S = T[b.t], E = edges(b, F), y0 = b.y0, y1 = y0 + b.eave, hp = S[5], de = S[6], th = b.t === 5 ? .55 : b.t === 4 ? .18 : .3;
  const inner = b.t === 4 ? L.METAL : b.t === 5 ? L.STONE : b.t === 7 ? L.WOOD : L.INNER, tot = E.reduce((s, e) => s + e.k, 0) * b.fl, m = Math.max(1, Math.ceil(tot / 130));
  for (const e of E) {
    const ts = [0]; for (let i = m; i < e.k; i += m) ts.push(i / e.k); if (e.door > 0) for (const d of [e.door, e.door + 1]) if (d < e.k && !ts.includes(d / e.k)) ts.push(d / e.k); ts.push(1); ts.sort((a, c) => a - c); const X = [-e.n[0] * th, 0, -e.n[2] * th];
    for (let f = 0; f < b.fl; f++) for (let i = 0; i < ts.length - 1; i++) { if (ts[i + 1] - ts[i] < 1e-4) continue; const p = lerp(e.a, e.c, ts[i]), q = lerp(e.a, e.c, ts[i + 1]), a = y0 + f * b.fh, c = a + b.fh, d = f === 0 && e.door >= 0 && !e.plain && Math.abs(ts[i] * e.k - e.door) < .01 && ts[i + 1] * e.k - e.door < 1.01, u0 = d ? 0 : ts[i] * e.k, u1 = d ? 1 : ts[i + 1] * e.k; mk(b, [F.w(...p, a), F.w(...q, a), F.w(...q, c), F.w(...p, c)], X, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], d ? L.DOOR : layerOf(b, e, f, -1), inner, L.CONCRETE, b.col, f, 'w', hp, de, f === 0); }
    for (const [p, q, h, i, s, t] of gable(b, F, e, ts)) { let A = [F.w(...p, y1), F.w(...q, y1), F.w(...q, y1 + i), F.w(...p, y1 + h)], U = [[s * e.k, 0], [t * e.k, 0], [t * e.k, i / b.fh], [s * e.k, h / b.fh]]; if (i < .05) { A.splice(2, 1); U.splice(2, 1); } else if (h < .05) { A.pop(); U.pop(); } mk(b, A, X, U, S[4], inner, L.CONCRETE, b.col, b.fl, 'g', hp * .8, de, false); }
  }
  const ar = area(F.P), box = 4 * b.hu * b.hv, inn = F.scale(F.P, -th * .9), cells = (P, sz, cb) => { const nu = Math.max(1, Math.round(2 * b.hu / sz)), nv = Math.max(1, Math.round(2 * b.hv / sz)), du = (2 * b.hu + 1.2) / nu, dv = (2 * b.hv + 1.2) / nv; for (let i = 0; i < nu; i++) { let C = clip(clip(P, 1, 0, b.hu + .6 - i * du), -1, 0, -(b.hu + .6) + (i + 1) * du); if (C.length < 3) continue; for (let j = 0; j < nv; j++) { const D = clip(clip(C, 0, 1, b.hv + .6 - j * dv), 0, -1, -(b.hv + .6) + (j + 1) * dv); if (D.length > 2 && area(D) > .25) cb(D); } } };
  const sz = Math.max(3, Math.sqrt(ar * b.fl / 80));
  if (b.fl > 1 || b.rs !== 4) for (let f = 1; f <= b.fl; f++) { const flat = f === b.fl && !b.rs, y = y0 + f * b.fh + (flat ? .02 : 0); if (f === b.fl && b.t === 6 && b.rs) continue; cells(inn, sz, D => mk(b, D.map(q => F.w(...q, y)), [0, -.24, 0], D.map(q => [q[0] / 4, q[1] / 4]), flat ? L.GRAVEL : b.t === 5 ? L.STONE : L.FLOOR, b.t === 4 ? L.METAL : L.INNER, L.CONCRETE, WHITE, f, 's', hp * 1.3, de, false)); }
  if (b.rs) { const rz = Math.max(3, Math.sqrt(ar / 26)); for (const R of F.reg) { let P = F.over; for (const h of R) P = clip(P, ...h); if (P.length > 2) cells(P, rz, D => mk(b, D.map(([u, v]) => F.w(u, v, y1 + F.H(u, v) + .06)), [0, -.2, 0], roofUV(b, F, D), L.TILES, L.WOOD, L.WOOD, b.rcol, b.fl + 1, 'r', hp * .55, 600, false)); } }
  if ((b.t < 3 || b.t === 8) && ar / box > .8 && b.hv > 2.6) { // Innenwände
    const k = Math.max(1, Math.round(b.hu * 2 / 3.6)), a = b.hu - .35, wd = b.hv - .35; for (let f = 0; f < b.fl; f++) { const y = y0 + f * b.fh, c = y + b.fh - .25; for (let i = 0; i < k; i++) { const u = -a + 2 * a * i / k, v = -a + 2 * a * (i + 1) / k; mk(b, [F.w(u, 0, y), F.w(v, 0, y), F.w(v, 0, c), F.w(u, 0, c)], [b.uz * .14, 0, -b.ux * .14], [[0, 0], [1, 0], [1, 1], [0, 1]], L.INNER, L.INNER, L.CONCRETE, WHITE, f, 'i', hp * .5, 700, f === 0); } if (b.hu > 5) for (const s of [-1, 1]) { const x = s * b.hu * .2; mk(b, [F.w(x, s * .2, y), F.w(x, s * wd, y), F.w(x, s * wd, c), F.w(x, s * .2, c)], [b.ux * .14, 0, b.uz * .14], [[0, 0], [1, 0], [1, 1], [0, 1]], L.INNER, L.INNER, L.CONCRETE, WHITE, f, 'i', hp * .5, 700, f === 0); } }
  }
}
// ---------- Mauern, Hecken, Brücken ----------
export function initLinear() {
  const out = []; let id = 100000;
  const add = o => { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (const s of o.segs) for (const [x, , z] of s.A) { a = Math.min(a, x); d = Math.max(d, x); c = Math.min(c, z); e = Math.max(e, z); } o.x = o.cx = (a + d) / 2; o.z = o.cz = (c + e) / 2; o.hu = (d - a) / 2 + .5; o.hv = (e - c) / 2 + .5; o.r = Math.hypot(o.hu, o.hv); o.ux = 1; o.uz = 0; o.id = id++; o.state = 0; o.t = 9; o.fl = 1; out.push(o); };
  const walk = (p, st, cb) => { for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz); if (l < .3) continue; const n = Math.max(1, Math.round(l / st)); for (let k = 0; k < n; k++) cb([p[i] + dx * k / n, p[i + 1] + dz * k / n], [p[i] + dx * (k + 1) / n, p[i + 1] + dz * (k + 1) / n], [-dz / l, dx / l], l / n); } };
  for (const [k, h10, e] of W.walls) {
    const h = h10 / 10, th = [.35, .9, .08, 1.1][k], ly = [L.CONCRETE, L.HEDGE, L.FENCE, L.STONE][k], o = { kind: 'wall', segs: [], hp: [110, 40, 20, 260][k], dens: [2e3, 200, 400, 2e3][k] };
    walk(dec(e, 10), 3, (a, c, n, l) => { const ya = hBase(...a), yb = hBase(...c), rows = h > 3 ? 2 : 1; for (let r = 0; r < rows; r++) { const s = r ? h / 2 : -.6, t = h * (r + 1) / rows; o.segs.push({ A: [[a[0] - n[0] * th / 2, ya + s, a[1] - n[1] * th / 2], [c[0] - n[0] * th / 2, yb + s, c[1] - n[1] * th / 2], [c[0] - n[0] * th / 2, yb + t, c[1] - n[1] * th / 2], [a[0] - n[0] * th / 2, ya + t, a[1] - n[1] * th / 2]], E: [n[0] * th, 0, n[1] * th], uv: [[0, 0], [l / 3, 0], [l / 3, h / rows / 3], [0, h / rows / 3]], l: ly, g: r === 0, f: r }); } });
    if (o.segs.length) add(o);
  }
  for (const [k, w10, , e] of W.bridges) {
    const w = w10 / 10 + (k <= 6 ? 2.6 : .4), p = dec(e, 10), o = { kind: 'bridge', segs: [], hp: 340, dens: 1400 }; let len = 0; walk(p, 6, (a, c, n, l) => len += l); if (len < 4) continue;
    const n0 = p.length, h0 = hBase(p[0], p[1]), h1 = hBase(p[n0 - 2], p[n0 - 1]); let s = 0, q = 0; const cnt = []; const H = (x, z, s) => Math.max(h0 + (h1 - h0) * s / len, hBase(x, z)) + .06;
    walk(p, 6, (a, c, n, l) => {
      const ya = H(...a, s), yb = H(...c, s + l), P = (r, d, y) => [r[0] + n[0] * d, y, r[1] + n[1] * d], end = s < .1 || s + l > len - .1; s += l;
      const gr = hBase(...a) - 1.7, tall = ya - gr; o.segs.push({ A: [P(a, -w / 2, ya), P(c, -w / 2, yb), P(c, w / 2, yb), P(a, w / 2, ya)], E: [0, -.6, 0], uv: [[0, 0], [l / 4, 0], [l / 4, w / 4], [0, w / 4]], l: k === 12 ? L.GRAVEL : k >= 8 ? L.FLOOR : L.ASPHALT, lb: L.CONCRETE, g: end || tall < 1.4, f: 1 });
      if (k !== 12) for (const d of [-w / 2, w / 2 - .2]) o.segs.push({ A: [P(a, d, ya), P(c, d, yb), P(c, d, yb + 1), P(a, d, ya + 1)], E: [n[0] * .2, 0, n[1] * .2], uv: [[0, 0], [l / 3, 0], [l / 3, .3], [0, .3]], l: k >= 8 ? L.WOOD : L.CONCRETE, g: false, f: 2, hp: 90 });
      if (q++ % 4 === 2 && tall > 3) { const m = 1, t = ya - .6; o.segs.push({ A: [P(a, -w / 2 + m, gr), P(a, w / 2 - m, gr), P(a, w / 2 - m, t), P(a, -w / 2 + m, t)], E: [n[1] * 1.2, 0, -n[0] * 1.2], uv: [[0, 0], [2, 0], [2, tall / 4], [0, tall / 4]], l: L.CONCRETE, g: true, f: 0, hp: 500 }); }
    }); add(o);
  }
  return out;
}
function emitLinear(b, o) { for (const s of b.segs) prism(o, s.A, s.E, s.uv, s.l, s.lb ?? s.l, s.lb ?? s.l, WHITE); }
function piecesLinear(b) { for (const s of b.segs) mk(b, s.A, s.E, s.uv, s.l, s.lb ?? s.l, s.lb ?? s.l, WHITE, s.f, 'l', s.hp || b.hp, b.dens, s.g); }

// ---------- Stadt ----------
export class City {
  constructor(scene, Q, ph, fx, arr) {
    Object.assign(this, { scene, Q, ph, fx }); this.all = []; this.grid = new Map(); this.chunks = new Map(); this.active = new Set(); this.queue = []; this.cash = 0; this.broken = 0;
    this.mat = cityMaterial(arr, THREE.DoubleSide); this.dmat = cityMaterial(arr, THREE.FrontSide); this.coll = new Set();
    this.debris = []; const N = this.N = Q.debris; this.VC = 132;
    const bm = this.bm = new THREE.BatchedMesh(N, N * this.VC, 0, this.dmat); bm.perObjectFrustumCulled = false; bm.frustumCulled = false; bm.sortObjects = false; bm.castShadow = true; bm.receiveShadow = true; scene.add(bm);
    const o = new Out(); prism(o, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 0, 0, 0, WHITE); const g = o.geo(true); this.slots = [];
    for (let i = 0; i < N; i++) { const gi = bm.addGeometry(g, this.VC), ii = bm.addInstance(gi); bm.setVisibleAt(ii, false); this.slots.push({ gi, ii }); }
    this.M = new THREE.Matrix4(); this.one = new THREE.Vector3(1, 1, 1);
  }
  init(raw) { raw.forEach((e, i) => this.add(initBuilding(e, i))); }
  initLinear() { initLinear().forEach(o => this.add(o)); }
  add(b) {
    this.all.push(b); const r = b.r + 1, c = [], a = v => Math.floor(v / CELL); for (let j = a(b.z - r); j <= a(b.z + r); j++) for (let i = a(b.x - r); i <= a(b.x + r); i++) { const k = i * 1e4 + j; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(b); }
    const k = Math.floor(b.x / CH) * 1e3 + Math.floor(b.z / CH); let q = this.chunks.get(k); if (!q) this.chunks.set(k, q = { k, x: (Math.floor(b.x / CH) + .5) * CH, z: (Math.floor(b.z / CH) + .5) * CH, list: [] }); q.list.push(b); b.ch = q;
  }
  query(x0, z0, x1, z1) { const s = new Set(), a = v => Math.floor(v / CELL); for (let j = a(z0); j <= a(z1); j++) for (let i = a(x0); i <= a(x1); i++) for (const b of this.grid.get(i * 1e4 + j) || []) s.add(b); return s; }
  inside(x, z, pad = 0) { for (const b of this.query(x - pad, z - pad, x + pad, z + pad)) if (b.pts && (inPoly(b.pts, x, z) || pad && (inPoly(b.pts, x + pad, z) || inPoly(b.pts, x - pad, z) || inPoly(b.pts, x, z + pad) || inPoly(b.pts, x, z - pad)))) return true; return false; }
  buildChunk(q) {
    const o = new Out(); for (const b of q.list) if (!b.state) { b.v0 = o.l.length; emit(b, o); b.v1 = o.l.length; } else b.v0 = b.v1 = 0;
    q.mesh = new THREE.Mesh(o.geo(), this.mat); q.mesh.castShadow = q.mesh.receiveShadow = true; q.mesh.matrixAutoUpdate = false; q.mesh.geometry.computeBoundingSphere(); this.scene.add(q.mesh);
  }
  stream(x, z, n = 1) {                             // Häuser nachladen
    const R = this.Q.view; let best = null, bd = R; for (const q of this.chunks.values()) { const d = Math.hypot(q.x - x, q.z - z); if (!q.mesh && d < bd) { bd = d; best = q; } if (q.mesh && d > R + 500) { this.scene.remove(q.mesh); q.mesh.geometry.dispose(); q.mesh = null; } }
    if (best) { this.buildChunk(best); if (n > 1) return this.stream(x, z, n - 1); } return !!best;
  }
  ensure(x0, z0, x1, z1, max = 1e9) {               // statische Kollision in Bereich
    for (const b of this.query(x0, z0, x1, z1)) if (!b.cdr && !b.state) { const o = new Out(); emit(b, o); b.cdr = this.ph.trimesh(o.p, o.i, { k: 'b', b }); this.coll.add(b); if (--max <= 0) return; }
  }
  ensureRay(o, d, len) { const st = CELL / 2; for (let s = 0; s < len; s += st) { const x = o.x + d.x * s, z = o.z + d.z * s; this.ensure(x - 4, z - 4, x + 4, z + 4); } }
  trim(x, z) { for (const b of this.coll) if (Math.hypot(b.x - x, b.z - z) > 420 + b.r) { this.ph.remove(b.cdr); b.cdr = null; this.coll.delete(b); } }
  activate(b) {
    if (b.state) return; b.state = 1; this.active.add(b); if (b.cdr) { this.ph.remove(b.cdr); b.cdr = null; this.coll.delete(b); }
    const m = b.ch.mesh; if (m && b.v1 > b.v0) { const P = m.geometry.attributes.position; P.array.fill(0, b.v0 * 3, b.v1 * 3); for (let i = b.v0; i < b.v1; i++) { P.array[i * 3] = b.x; P.array[i * 3 + 1] = b.y0 ?? hBase(b.x, b.z); P.array[i * 3 + 2] = b.z; } P.addUpdateRange(b.v0 * 3, (b.v1 - b.v0) * 3); P.needsUpdate = true; }
    makePieces(b); const p = b.pieces, e = .16; b.total = p.length;
    if (!b.kind) { const o = new Out(), F = frame(b); for (const g of edges(b, F)) o.poly([F.w(...g.a, b.ymin), F.w(...g.c, b.ymin), F.w(...g.c, b.y0), F.w(...g.a, b.y0)], g.n, [[0, 0], [g.len / 3, 0], [g.len / 3, 1], [0, 1]], L.CONCRETE, GREY); const c2 = F.P.map(q => new THREE.Vector2(q[0], q[1])); o.poly(F.P.map(q => F.w(...q, b.y0)), [0, 1, 0], F.P.map(q => [q[0] / 4, q[1] / 4]), L.FLOOR, WHITE, THREE.ShapeUtils.triangulateShape(c2, [])); b.found = o; b.fcol = this.ph.trimesh(o.p, o.i, { k: 'f', b }); }
    for (let i = 0; i < p.length; i++) { const a = p[i]; for (let j = i + 1; j < p.length; j++) { const c = p[j]; if (a.lo[0] - e < c.hi[0] && a.hi[0] + e > c.lo[0] && a.lo[1] - e < c.hi[1] && a.hi[1] + e > c.lo[1] && a.lo[2] - e < c.hi[2] && a.hi[2] + e > c.lo[2]) { a.nb.push(c); c.nb.push(a); } } }
    this.costs(b); for (const a of p) { a.base = a.cost; a.pts = new Float32Array([...a.A, ...a.A.map(q => [q[0] + a.E[0], q[1] + a.E[1], q[2] + a.E[2]])].flatMap(q => sub(q, a.c))); a.col3 = this.ph.hull(a.pts, a.c, { k: 'p', p: a }); }
    b.dirty = true;
  }
  costs(b) {                                        // Lastabtrag: „Entfernung“ jedes Teils zum Fundament
    const q = []; for (const p of b.pieces) { p.cost = 1e9; if (p.alive && p.ground) { p.cost = 0; q.push(p); } }
    for (let h = 0; h < q.length; h++) { const s = q[h]; s.inq = false; for (const n of s.nb) { if (!n.alive) continue; const w = n.lo[1] >= s.hi[1] - .35 ? .05 : n.hi[1] <= s.lo[1] + .35 ? 2.5 : 1, c = s.cost + w; if (c < n.cost - 1e-6) { n.cost = c; if (!n.inq) { n.inq = true; q.push(n); } } } }
  }
  support(b) {
    this.costs(b); const fall = []; for (const p of b.pieces) if (p.alive && p.cost > p.base + 1.7) fall.push(p);
    if (!b.kind && !fall.length) for (let f = 0; f < b.fl; f++) { // Geschoss zu schwach oder Schwerpunkt nicht mehr gestützt
      let n = 0, al = 0, mx = 0, mz = 0, M = 0; const S = []; for (const p of b.pieces) { if (p.kind === 'w' && p.f === f) { n++; if (p.alive) { al++; S.push(p); } } if (p.alive && p.f > f) { M += p.mass; mx += p.mass * p.c[0]; mz += p.mass * p.c[2]; } } if (!M || !n) continue; mx /= M; mz /= M;
      let bad = al / n < .42; if (!bad) for (let k = 0; k < 8 && !bad; k++) { const c = Math.cos(k * .785), s = Math.sin(k * .785); let m = -1e9; for (const p of S) m = Math.max(m, (p.c[0] - mx) * c + (p.c[2] - mz) * s); if (m < b.hv * .12) bad = true; }
      if (bad) { for (const p of b.pieces) if (p.alive && (p.f > f || p.f === f && p.kind !== 'w' || p.f === f && Math.random() < .6)) fall.push(p); this.fx.collapse(b, y => b.y0 + f * b.fh); break; }
    }
    if (fall.length) { for (const p of fall) this.detach(p, null); b.dirty = true; b.again = true; }
  }
  crush(p, vel) { if (!p.alive) return; p.alive = false; const b = p.b; b.dirty = true; b.hit = (b.hit || 0) + 1; this.ph.remove(p.col3); this.cash += p.vol * 900 + 60; this.broken++; this.fx.shatter(p.c, p.vol, vel); }
  detach(p, vel, spin = 1) {
    if (!p.alive) return; p.alive = false; const b = p.b; b.dirty = true; this.ph.remove(p.col3); this.cash += p.vol * 900 + 60; this.broken++;
    if (!b.hit) b.hit = 0; b.hit++;
    let s = this.slots.pop(); if (!s) { let i = this.debris.findIndex(d => d.body.isSleeping()); if (i < 0) i = this.debris.findIndex(d => d.age > 6); if (i < 0) { this.fx.shatter(p.c, p.vol); return; } this.drop(i); s = this.slots.pop(); }
    const o = new Out(); prism(o, p.A, p.E, p.uv, p.lA, p.lB, p.lS, p.col, p.c); if (o.i.length > this.VC) { this.slots.push(s); this.fx.shatter(p.c, p.vol); return; }
    this.bm.setGeometryAt(s.gi, o.geo(true)); this.bm.setVisibleAt(s.ii, true);
    const body = this.ph.dynamic(p.c, p.pts, p.mass, { k: 'd' }), d = { ...s, body, mass: p.mass, vol: p.vol, age: 0, lv: 0, c: p.c }; body.userDebris = d; this.ph.info.get(body.collider(0).handle).d = d;
    const j = () => (Math.random() - .5); body.setLinvel(vel ? { x: vel[0], y: vel[1], z: vel[2] } : { x: j() * .6, y: -.3, z: j() * .6 }, true); body.setAngvel({ x: j() * spin * 2, y: j() * spin, z: j() * spin * 2 }, true);
    this.bm.setMatrixAt(s.ii, this.M.makeTranslation(...p.c)); this.debris.push(d);
  }
  drop(i) { const d = this.debris[i]; this.bm.setVisibleAt(d.ii, false); this.ph.removeBody(d.body); this.slots.push({ gi: d.gi, ii: d.ii }); this.debris[i] = this.debris[this.debris.length - 1]; this.debris.pop(); }
  hurt(p, dmg, vel) { if (!p.alive) return false; p.hp -= dmg; if (p.hp <= 0) { this.detach(p, vel, 3); return true; } return false; }
  near(x, z, r) { const o = []; for (const b of this.query(x - r, z - r, x + r, z + r)) { const dx = x - b.cx, dz = z - b.cz, u = Math.abs(dx * b.ux + dz * b.uz) - b.hu, v = Math.abs(-dx * b.uz + dz * b.ux) - b.hv; if (Math.hypot(Math.max(u, 0), Math.max(v, 0)) < r) o.push(b); } return o; }
  blast(pos, R, power) {                            // Explosion auf alle Bauteile
    for (const b of this.near(pos.x, pos.z, R)) {
      if (!b.kind) { place(b); if (pos.y > b.y0 + b.h + R || pos.y < b.ymin - R) continue; } this.activate(b);
      const dx = pos.x - b.cx, dz = pos.z - b.cz, u = dx * b.ux + dz * b.uz, v = -dx * b.uz + dz * b.ux;
      for (const p of b.pieces) {
        if (!p.alive) continue; const a = Math.max(p.lo[0] - u, u - p.hi[0], 0), c = Math.max(p.lo[1] - pos.y, pos.y - p.hi[1], 0), e = Math.max(p.lo[2] - v, v - p.hi[2], 0), d = Math.hypot(a, c, e); if (d > R) continue;
        const f = 1 - d / R, w = [p.c[0] - pos.x, p.c[1] - pos.y, p.c[2] - pos.z], l = Math.hypot(...w) || 1, sp = Math.min(26, power * f * 9 / Math.sqrt(p.mass)) + 2, dmg = power * f * f * 1.6;
        if (dmg > p.hp * 2.6 && p.vol < 3) { p.alive = false; b.dirty = true; b.hit = (b.hit || 0) + 1; this.ph.remove(p.col3); this.cash += p.vol * 900 + 60; this.broken++; this.fx.shatter(p.c, p.vol, w.map(q => q / l * sp)); } else this.hurt(p, dmg, [w[0] / l * sp, w[1] / l * sp + 2.5 * f, w[2] / l * sp]);
      }
    }
    for (const d of this.debris) { const t = d.body.translation(), x = t.x - pos.x, y = t.y - pos.y, z = t.z - pos.z, l = Math.hypot(x, y, z) || .01; if (l < R * 1.3) { const f = (1 - l / (R * 1.3)) * Math.min(14, power / 22); d.body.setLinvel({ x: x / l * f, y: y / l * f + f * .5, z: z / l * f }, true); } }
  }
  mesh(b) {
    b.dirty = false; if (!b.again) { const o = new Out(); if (b.found) { const f = b.found; o.p = [...f.p]; o.n = [...f.n]; o.u = [...f.u]; o.l = [...f.l]; o.c = [...f.c]; o.i = [...f.i]; } for (const p of b.pieces) if (p.alive) prism(o, p.A, p.E, p.uv, p.lA, p.lB, p.lS, p.col); if (b.m) { this.scene.remove(b.m); b.m.geometry.dispose(); } b.m = new THREE.Mesh(o.geo(), this.mat); b.m.castShadow = b.m.receiveShadow = true; b.m.matrixAutoUpdate = false; this.scene.add(b.m); }
  }
  update(dt) {
    let n = 0; for (const b of this.active) { if (b.sup !== undefined && (b.sup -= dt) <= 0 && n < 3) { n++; b.sup = undefined; b.again = false; this.support(b); } if (b.dirty) { b.again = false; this.mesh(b); if (b.sup === undefined && b.hit) b.sup = .09; } }
    const M = this.M, q = this.q ||= new THREE.Quaternion(), v = this.v ||= new THREE.Vector3(); let imp = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i], b = d.body; d.age += dt; if (b.isSleeping()) continue; const t = b.translation(), r = b.rotation(), l = b.linvel(), s = Math.hypot(l.x, l.y, l.z);
      if (t.y < 300) { this.drop(i); continue; } M.compose(v.set(t.x, t.y, t.z), q.set(r.x, r.y, r.z, r.w), this.one); this.bm.setMatrixAt(d.ii, M);
      if (d.lv - s > 3.2 && imp < 5) { imp++; const e = d.mass * (d.lv - s); this.fx.impact(t, d.vol, d.lv - s); if (d.age > .15) for (const o of this.near(t.x, t.z, 1.6)) if (o.state) for (const p of o.pieces) if (p.alive && Math.abs(p.c[0] - t.x) < 2.6 && Math.abs(p.c[2] - t.z) < 2.6 && p.c[1] < t.y + .8 && p.c[1] > t.y - 2.6) this.hurt(p, e * .012, [l.x * .3, -1, l.z * .3]); }
      d.lv = s;
    }
  }
  reset() { while (this.debris.length) this.drop(0); for (const b of this.active) { if (b.m) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m = null; } if (b.fcol) this.ph.remove(b.fcol); for (const p of b.pieces) if (p.alive) this.ph.remove(p.col3); b.pieces = b.found = b.fcol = null; b.state = 0; b.hit = 0; b.sup = undefined; if (b.ch.mesh) { this.scene.remove(b.ch.mesh); b.ch.mesh.geometry.dispose(); b.ch.mesh = null; } } this.active.clear(); this.cash = this.broken = 0; }
}
