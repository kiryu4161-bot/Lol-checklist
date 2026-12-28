// Gebäude, Mauern, Brücken: statische Hülle -> bei Schaden Zerlegung in Bauteile mit Statik
import * as THREE from 'three';
import { W, dec, hBase, inPoly, rnd } from './world.js';
import { L, cityMaterial } from './textures.js';
const CH = 512, CELL = 64;
const lin = h => { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; };
const WALLC = ['#f6f3ea', '#efe6d0', '#ebdfc4', '#e4d5c0', '#f3f0ea', '#ddd4c6', '#d9dcd6', '#e6d3b8', '#dccabc', '#fbf9f3', '#d3d7d9', '#e9dfc2'].map(lin);
const OLDC = ['#ece0c4', '#dfc8a6', '#cfae96', '#eee8da', '#c6ccbe', '#d6b9a8', '#e6d6ac', '#d1c6b5'].map(lin);
const ROOFC = ['#a5674f', '#935640', '#a96d52', '#855243', '#7a5546', '#6d5a50', '#5c5856', '#9c6750'].map(lin);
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
const T = [[2.8, 2.9, L.HOUSE, L.HOUSE, L.PLASTER, 100, 1100], [2.7, 2.6, L.ALT, L.FACH, L.FACHP, 80, 900], [3.1, 2.7, L.ALT, L.ALT, L.PLASTER, 120, 1200], [3.6, 4.6, L.GEW, L.GEW, L.METAL, 90, 900], [5.5, 6, L.IND, L.IND, L.METAL, 70, 500], [5.2, 4, L.STONE, L.CHURCH, L.STONE, 240, 1700], [2.6, 3.2, L.GARAGE, L.PLASTER, L.PLASTER, 80, 1000], [2.9, 3.2, L.WOOD, L.WOOD, L.WOOD, 45, 500], [2.8, 4.4, L.BLOCK, L.BLOCK, L.PLASTER, 130, 1200], [2.6, 4, L.METAL, L.METAL, L.METAL, 40, 500], [4, 4, L.METAL, L.METAL, L.METAL, 90, 600]];
// Fassadenvarianten je Haus
function styleOf(b) { if (b.S) return b.S; const S = [...T[b.t]], r = rnd(b.id, 77), n = b.R?.length && b.R.every(q => q.flat); if (b.t === 0) { const v = n ? L.MODERN : r < .36 ? L.HOUSE : r < .68 ? L.HOUSE2 : r < .88 ? L.HOUSE3 : L.ALT3; S[2] = S[3] = v; if (v === L.HOUSE2 || v === L.MODERN) S[1] = 3.6; } else if (b.t === 2) { const v = r < .3 ? L.ALT : r < .66 ? L.ALT2 : r < .84 ? L.ALT3 : L.HOUSE3; S[2] = S[3] = v; } else if (b.t === 1) S[2] = r < .4 ? L.ALT3 : r < .7 ? L.ALT2 : L.FACH; return b.S = S; }
const HALF = [[-100, -18], [77, 51]]; // Rathaus und Alte Post: Fachwerk
let blocked = () => false; export const setBlocked = f => blocked = f;

export function initBuilding(e, id) {
  const [t, ox, oz, gz, v, roofs, walls, foot, rc, name] = e, b = { id, t, ox, oz, gz: gz / 20, v, roofs, walls, name: name || '', state: 0, pts: new Float32Array(foot.length * 2) }, p = b.pts, n = p.length;
  foot.forEach((k, i) => { p[i * 2] = v[k * 3] / 20 + ox; p[i * 2 + 1] = v[k * 3 + 1] / 20 + oz; }); let mz = 0; for (let i = 2; i < v.length; i += 3) mz = Math.max(mz, v[i]); b.h = mz / 20;
  let x = 0, z = 0; for (let i = 0; i < n; i += 2) { x += p[i]; z += p[i + 1]; } b.x = x / (n / 2); b.z = z / (n / 2);
  let best = 1e18; for (let i = 0; i < n; i += 2) {   // kleinstes umschließendes Rechteck
    const dx = p[(i + 2) % n] - p[i], dz = p[(i + 3) % n] - p[i + 1], l = Math.hypot(dx, dz); if (l < .4) continue; const ux = dx / l, uz = dz / l;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let k = 0; k < n; k += 2) { const u = p[k] * ux + p[k + 1] * uz, w = -p[k] * uz + p[k + 1] * ux; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, w); b1 = Math.max(b1, w); }
    const A = (a1 - a0) * (b1 - b0); if (A < best) { best = A; const u = (a0 + a1) / 2, w = (b0 + b1) / 2; b.ux = ux; b.uz = uz; b.hu = (a1 - a0) / 2; b.hv = (b1 - b0) / 2; b.cx = u * ux - w * uz; b.cz = u * uz + w * ux; }
  }
  if (b.ux === undefined) { b.ux = 1; b.uz = 0; b.hu = b.hv = 2; b.cx = b.x; b.cz = b.z; } if (b.hv > b.hu) { const u = b.ux; b.ux = -b.uz; b.uz = u; [b.hu, b.hv] = [b.hv, b.hu]; } b.hu += .05; b.hv += .05; b.r = Math.hypot(b.hu, b.hv);
  if (HALF.some(q => Math.hypot(q[0] - ox, q[1] - oz) < 4)) b.t = 1; const r = rnd(id, 5); b.col = t === 2 || t === 8 ? OLDC[r * 8 | 0] : t === 5 ? lin('#efe6d6') : t === 1 ? WHITE : t === 4 || t === 10 ? lin(['#dfe3e6', '#c4cfd8', '#e8e4da', '#b8c4be'][r * 4 | 0]) : WALLC[r * 12 | 0]; b.tower = t === 5 && b.hu * b.hv * 4 < 110 && b.h > 16;
  if (rc) { b.rc = [rc >> 16 & 255, rc >> 8 & 255, rc & 255]; } else b.rc = [[150, 96, 78], [132, 84, 68], [108, 92, 84], [92, 88, 88], [160, 108, 86]][rnd(id, 8) * 5 | 0]; return b;
}
const tint = (c, m) => c.map(q => Math.min(255, Math.pow(q / 255, 2.2) / m * 255 | 0));
export function place(b) {                          // Geschosse und Dachebenen, erst bei Bedarf
  if (b.y0 !== undefined) return; let s = 0, m = 1e9, M = -1e9; const n = b.pts.length, V = b.v; for (let i = 0; i < n; i += 2) { const h = hBase(b.pts[i], b.pts[i + 1]); s += h; m = Math.min(m, h); M = Math.max(M, h); }
  const P = b.P = []; for (let i = 0; i < V.length; i += 3) P.push([V[i] / 20 + b.ox, V[i + 2] / 20 + b.gz, V[i + 1] / 20 + b.oz]);
  b.ymin = Math.min(m, b.gz) - .7; const eav = []; b.R = [];
  for (const f of b.roofs) { const q = f.map(i => P[i]), nn = newell(q); if (Math.abs(nn[1]) < .02) continue; if (nn[1] < 0) nn.forEach((_, i) => nn[i] *= -1); let ar = 0; for (let i = 0; i < q.length; i++) { const a = q[i], c = q[(i + 1) % q.length]; ar += a[0] * c[2] - c[0] * a[2]; } ar = Math.abs(ar / 2); eav.push([Math.min(...q.map(a => a[1])), ar]); b.R.push({ f, q, n: nn, ar, c: q[0], flat: nn[1] > .992, y: (x, z) => q[0][1] - (nn[0] * (x - q[0][0]) + nn[2] * (z - q[0][2])) / nn[1] }); }
  eav.sort((a, c) => a[0] - c[0]); const tot = eav.reduce((a, c) => a + c[1], 0); let k = 0, e = b.gz + 3; for (const [y, a] of eav) { k += a; if (k >= tot * .4) { e = y; break; } }
  b.y0 = Math.min(s / (n / 2) * .8 + M * .2 + .1, e - 1.9); b.y0 = Math.max(b.y0, b.gz - .2); if (b.fixY !== undefined) { b.y0 = b.fixY; e = Math.max(e, b.y0 + 3.1); } b.eave = Math.max(1.6, e - b.y0); b.fl = Math.max(1, Math.round(b.eave / T[b.t][0])); b.fh = b.eave / b.fl; b.h = Math.max(...P.map(p => p[1])) - b.y0;
  // Dachüberstand: Außenkanten nach außen schieben
  const ov = b.t === 9 ? 0 : b.t === 6 ? .12 : b.t === 5 ? .25 : .45, sh = new Map(); for (const r of b.R) { if (r.flat && b.t !== 9) continue; const g = r.f; for (let i = 0; i < g.length; i++) { const A = P[g[i]], C = P[g[(i + 1) % g.length]], dx = C[0] - A[0], dz = C[2] - A[2], l = Math.hypot(dx, dz); if (l < .1) continue; let nx = dz / l, nz = -dx / l; const mx = (A[0] + C[0]) / 2, mz = (A[2] + C[2]) / 2; if (inPoly(r.xz ||= new Float32Array(r.q.flatMap(p => [p[0], p[2]])), mx + nx * .08, mz + nz * .08)) { nx = -nx; nz = -nz; } if (inPoly(b.pts, mx + nx * .2, mz + nz * .2) || b.R.some(o => o !== r && inPoly(o.xz ||= new Float32Array(o.q.flatMap(p => [p[0], p[2]])), mx + nx * .15, mz + nz * .15)) || blocked(b, mx + nx * .6, mz + nz * .6)) continue; for (const id of [g[i], g[(i + 1) % g.length]]) { const L = sh.get(id) || sh.set(id, []).get(id); if (!L.some(o => o[0] * nx + o[1] * nz > .95)) L.push([nx, nz]); } } }
  for (const r of b.R) r.o = r.f.map(id => { const p = P[id], L = sh.get(id); if (!L) return p; let x = p[0], z = p[2]; for (const o of L.slice(0, 2)) { x += o[0] * ov; z += o[1] * ov; } return [x, r.y(x, z), z]; });
  for (const r of b.R) { const st = r.n[1] < .5, d = b.rc, grey = Math.max(...d) - Math.min(...d) < 22; r.l = r.flat ? L.GRAVEL : b.t === 4 || b.t === 9 || b.t === 10 ? L.METAL : st && b.t === 5 || grey && Math.max(...d) < 95 ? L.SLATE : L.TILES; r.col = tint(d, r.flat ? .25 : r.l === L.METAL ? .48 : r.l === L.SLATE ? .2 : .36); const h = Math.hypot(r.n[0], r.n[2]), U = h > .05 ? [-r.n[2] / h, r.n[0] / h] : [b.ux, b.uz]; r.uv = p => { const a = p[0] - b.cx, c = p[2] - b.cz; return [(a * U[0] + c * U[1]) / 2.4, h > .05 ? p[1] / Math.max(h, .1) / 2.4 : (-a * U[1] + c * U[0]) / 2.4]; }; }
  // Wände in (Strecke, Höhe)
  b.W = []; let mxl = 0; for (const f of b.walls) { const q = f.map(i => P[i]); let a = 0, c = 0, l = 0; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const d = Math.hypot(q[i][0] - q[j][0], q[i][2] - q[j][2]); if (d > l) { l = d; a = i; c = j; } } if (l < .12) continue; const A = q[a], C = q[c], dx = (C[0] - A[0]) / l, dz = (C[2] - A[2]) / l, nn = newell(q); let nx = dz, nz = -dx; if (nx * nn[0] + nz * nn[2] < 0) { nx = -nx; nz = -nz; } const S = q.map(p => [(p[0] - A[0]) * dx + (p[2] - A[2]) * dz, p[1]]), w = { S, len: l, n: [nx, 0, nz], A, dx, dz, p: (s, y) => [A[0] + dx * s, y, A[2] + dz * s], k: Math.max(1, Math.round(l / styleOf(b)[1])), lo: Math.min(...S.map(p => p[1])), door: -1 }; b.W.push(w); if (l > mxl && w.lo < b.y0 + .5) { mxl = l; b.main = w; } }
  if (!b.market) extras(b);
  if (b.main && (b.t < 3 || b.t === 8 || b.t === 5 && !b.tower)) b.main.door = b.main.k >> 1;
}
function extras(b) { // Schornsteine und Balkone
  const X = b.extra = [], r0 = rnd(b.id, 31), steep = b.R.filter(r => !r.flat && r.n[1] > .5).sort((a, c) => c.ar - a.ar)[0]; if (b.t > 2 && b.t !== 8) return;
  const bx = (P, E, l, c, o = {}) => X.push({ A: P, E, uv: [[0, 0], [1, 0], [1, 1], [0, 1]], l, c, g: false, f: o.f || 0, hp: o.hp || 60, k: o.k });
  if (steep && b.t !== 8 && b.r > 5) for (let i = 0; i < (r0 > .6 ? 2 : 1); i++) { const q = steep.q, c = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[2] / q.length], [0, 0]), hi = q.reduce((m, p) => p[1] > m[1] ? p : m), t = .62, s = (i ? -1 : 1) * (.15 + r0 * .4) * b.hu, x = c[0] * (1 - t) + hi[0] * t + b.ux * s, z = c[1] * (1 - t) + hi[2] * t + b.uz * s; if (!inPoly(steep.xz ||= new Float32Array(q.flatMap(p => [p[0], p[2]])), x, z)) continue; const y = steep.y(x, z), h = .32; bx([[x - b.ux * h - b.uz * -h, y - .5, z - b.uz * h - b.ux * h], [x + b.ux * h - b.uz * -h, y - .5, z + b.uz * h - b.ux * h], [x + b.ux * h - b.uz * -h, y + 1.25, z + b.uz * h - b.ux * h], [x - b.ux * h - b.uz * -h, y + 1.25, z - b.uz * h - b.ux * h]], [-b.uz * h * 2, 0, b.ux * h * 2], b.id & 1 ? L.CONCRETE : L.PLASTER, lin(b.id & 1 ? '#a08a7c' : '#d8d2c6'), { f: b.fl + 1, k: 'r' }); }
  if ((b.t === 0 && r0 < .45 || b.t === 8) && b.fl > 1) { let w = null, bs = -9; for (const q of b.W) { if (q.len < 6 || q.lo > b.y0 + .5) continue; const m = q.p(q.len / 2, 0), s = q.n[2] * 3 + Math.min(4, q.len * .3) - (blocked(b, m[0] + q.n[0] * 3, m[2] + q.n[2] * 3) ? 20 : 0); if (s > bs) { bs = s; w = q; } } if (w && bs > 0) { const n = b.t === 8 ? Math.min(5, Math.floor(w.len / 7)) : 1, wd = Math.min(3.6, w.len * .5), P = (s, d, y) => { const p = w.p(s, y); return [p[0] + w.n[0] * d, y, p[2] + w.n[2] * d]; }; for (let i = 0; i < n; i++) for (let f = 1; f < b.fl; f++) { const c = w.len * (i + .5) / n, a = c - wd / 2, e = c + wd / 2, y = b.y0 + f * b.fh, D = 1.35, rl = b.t === 8 ? L.METAL : r0 < .2 ? L.WOOD : L.PLASTER, rc = b.t === 8 ? lin('#c3ccd0') : r0 < .2 ? WHITE : b.col, dn = [0, -.16, 0]; bx([P(a, 0, y), P(e, 0, y), P(e, D, y), P(a, D, y)], dn, L.CONCRETE, WHITE, { f }); bx([P(a, D, y), P(e, D, y), P(e, D, y + .95), P(a, D, y + .95)], [-w.n[0] * .08, 0, -w.n[2] * .08], rl, rc, { f }); for (const s of [a, e - .07]) bx([P(s, 0, y), P(s, D - .08, y), P(s, D - .08, y + .95), P(s, 0, y + .95)], [w.dx * .07, 0, w.dz * .07], rl, rc, { f }); } } }
}
function newell(q) { let x = 0, y = 0, z = 0; for (let i = 0; i < q.length; i++) { const a = q[i], c = q[(i + 1) % q.length]; x += (a[1] - c[1]) * (a[2] + c[2]); y += (a[2] - c[2]) * (a[0] + c[0]); z += (a[0] - c[0]) * (a[1] + c[1]); } return norm([x, y, z]); }
const band = (P, y0, y1) => clip(clip(P, 0, 1, -y0), 0, -1, y1), span = (P, a, c) => clip(clip(P, 1, 0, -a), -1, 0, c), big = P => P.length > 2 && area(P) > .02;
function regions(b, w) {                            // Wandfläche in Texturbereiche teilen
  if (w.reg) return w.reg; const S = styleOf(b), out = w.reg = [], { len, k } = w, y0 = b.y0, fh = b.fh, add = (P, l, ku, ou, ov, h = fh, base = y0) => { if (big(P)) out.push({ P, l, uv: p => [p[0] / len * ku - ou, (p[1] - base) / h - ov] }); };
  const lowP = clip(w.S, 0, -1, y0); if (big(lowP) && w.lo < y0 - .02) out.push({ P: lowP, l: L.CONCRETE, uv: p => [p[0] / 3, p[1] / 3], base: true }); let P = clip(w.S, 0, 1, -y0); if (!big(P)) return out;
  const top = s => { let m = -1e9; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; if (Math.min(a[0], c[0]) - .01 <= s && Math.max(a[0], c[0]) + .01 >= s) { const d = c[0] - a[0], y = Math.abs(d) < .02 ? Math.max(a[1], c[1]) : a[1] + (c[1] - a[1]) * (s - a[0]) / d; m = Math.max(m, y); } } return m; }, yr = Math.min(top(.03), top(len - .03), ...P.filter(p => p[1] > w.lo + .6 && p[1] > y0 + .5).map(p => p[1])), plain = len < S[1] * .5, pk = Math.max(1, len / 2.8);
  if (b.market && b.market.w === w) { // Marktfront: Glas, offener Eingang
    const h = Math.max(2.6, Math.min(yr - y0, 5)), g = band(P, -1e4, y0 + h), c = len / 2, F = (Q, l) => add(Q, l, k, 0, 0, h); F(span(g, -1, c - 1.7), L.GLASS); F(span(g, c + 1.7, len + 1), L.GLASS); F(clip(span(g, c - 1.7, c + 1.7), 0, 1, -(y0 + 2.8)), L.PLASTER); add(clip(P, 0, 1, -(y0 + h)), L.PLASTER, pk, 0, 0); return out;
  }
  if (w.lo > y0 + .6) {                             // Gaube oder Absatz über einem Nebendach
    const H = yr - w.lo; if (H > .9 && len > 1 && b.t !== 5 && b.t !== 6 && !plain) { const m = Math.max(1, Math.round(H / fh)), h = H / m; add(band(P, w.lo, yr), H < 2.1 ? S[3] === L.FACH ? L.FACH : S[3] : S[3], k, 0, 0, h, w.lo); add(clip(P, 0, 1, -yr), S[4], pk, 0, 0); } else add(P, S[4], pk, 0, 0); return out;
  }
  const m = plain ? 0 : Math.max(0, Math.floor((yr - y0) / fh + .12)), ye = m && Math.abs(y0 + m * fh - yr) < fh * .35 ? yr : y0 + m * fh, f2 = m ? (ye - y0) / m : fh;
  if (m) {
    if (b.tower) { add(band(P, y0, y0 + f2 * Math.max(0, m - 2)), L.STONE, k, 0, 0, f2); if (m > 1) add(band(P, y0 + f2 * (m - 2), y0 + f2 * (m - 1)), L.CLOCK, 1, 0, m - 2, f2); add(band(P, y0 + f2 * (m - 1), ye), L.CHURCH, Math.max(1, Math.round(len / 3.5)), 0, m - 1, f2); }
    else {
      const g = band(P, y0, y0 + f2), shop = w.shop, gl = b.market ? (b.market.w === w ? L.GLASS : L.PLASTER) : b.t === 5 ? (m === 1 ? L.CHURCH : S[2]) : b.t === 6 && !(len > 2 && len < 9) ? L.PLASTER : shop ? (b.id & 1 ? L.SHOP : L.SHOP2) : S[2], d = w.door;
      if (b.market && b.market.w === w) { const c = len / 2; add(span(g, 0, c - 1.7), gl, k, 0, 0, f2); add(span(g, c + 1.7, len), gl, k, 0, 0, f2); add(clip(span(g, c - 1.7, c + 1.7), 0, 1, -(y0 + 2.9)), L.PLASTER, pk, 0, 0); } else
      if (d >= 0) { const a = d / k * len, c = (d + 1) / k * len; add(span(g, 0, a), gl, k, 0, 0, f2); add(span(g, a, c), b.t === 5 ? L.PORTAL : L.DOOR, k, d, 0, f2); add(span(g, c, len), gl, k, 0, 0, f2); } else add(g, gl, k, 0, 0, f2);
      if (m > 1) add(band(P, y0 + f2, ye), S[3], k, 0, 1, f2);
    }
  }
  let G = clip(P, 0, 1, -ye); if (big(G)) {         // Giebel, mit Fenstern wenn Platz ist
    for (let yb = ye, n = 0; n < 3; n++) { const h = 2.5, C = band(G, yb + h * .78, yb + h * .82); if ((b.t > 2 && b.t !== 8) || !big(G) || plain || !C.length) break; const s0 = Math.min(...C.map(p => p[0])), s1 = Math.max(...C.map(p => p[0])), wn = Math.min(3, Math.floor((s1 - s0) / 2.5)); if (wn < 1 || top((s0 + s1) / 2) < yb + h) break; const c = (s0 + s1) / 2, a = c - wn * 1.15, e = c + wn * 1.15, Gb = band(G, yb, yb + h), l = b.t === 1 ? L.FACH : S[3]; out.push({ P: span(Gb, a, e), l, uv: p => [(p[0] - a) / 2.3, (p[1] - yb) / h] }); add(span(Gb, -1, a), S[4], pk, 0, 0); add(span(Gb, e, len + 1), S[4], pk, 0, 0); G = clip(G, 0, 1, -(yb + h)); yb += h; }
    if (big(G)) { if (b.t === 5 && !b.tower && len > 8 && top(len / 2) > ye + 5) { const c = len / 2, h = 3.6, y = ye + .3, Q = band(G, y, y + h); out.push({ P: span(Q, c - 1.8, c + 1.8), l: L.ROSE, uv: p => [(p[0] - c + 1.8) / 3.6, (p[1] - y) / h] }); add(span(Q, -1, c - 1.8), S[4], pk, 0, 0); add(span(Q, c + 1.8, len + 1), S[4], pk, 0, 0); add(clip(G, 0, -1, y), S[4], pk, 0, 0); add(clip(G, 0, 1, -y - h), S[4], pk, 0, 0); } else add(G, S[4], pk, 0, 0); }
  }
  return out;
}
const tri = P => { const t = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(q[0], q[1])), []); return t.length ? t : null; };
function cross3(b) { const r = b.R.length && b.tower ? b.P.reduce((m, p) => p[1] > m[1] ? p : m) : null; if (!r) return []; const [x, y, z] = r, g = (hx, y0, y1) => [[x - b.ux * hx - b.uz * .06, y0, z - b.uz * hx + b.ux * .06], [x + b.ux * hx - b.uz * .06, y0, z + b.uz * hx + b.ux * .06], [x + b.ux * hx - b.uz * .06, y1, z + b.uz * hx + b.ux * .06], [x - b.ux * hx - b.uz * .06, y1, z - b.uz * hx + b.ux * .06]]; const E = [b.uz * .12, 0, -b.ux * .12]; return [[g(.07, y - .3, y + 2.4), E], [g(.55, y + 1.45, y + 1.6), E]]; }
const GLASSY = new Set([L.HOUSE, L.FACH, L.ALT, L.GEW, L.IND, L.CHURCH, L.BLOCK, L.SHOP, L.SHOP2, L.GLASS, L.HOUSE2, L.HOUSE3, L.ALT2, L.ALT3, L.MODERN]), FLOORC = lin('#cfcfca'), UV1 = [[0, 0], [1, 0], [1, 1], [0, 1]], GOLD = lin('#8f7a45');
const posts = b => { const o = [], n = b.pts.length, st = Math.max(2, Math.ceil(n / 12) * 2); for (let i = 0; i < n; i += st) { const x = b.pts[i] * .96 + b.cx * .04, z = b.pts[i + 1] * .96 + b.cz * .04, r = b.R.find(r => inPoly(new Float32Array(r.q.flatMap(p => [p[0], p[2]])), x, z)), t = (r ? r.y(x, z) : b.y0 + b.eave) - .05, y = Math.min(hBase(x, z), b.y0) - .3; if (t > y + 1) o.push([[[x - .08, y, z - .08], [x + .08, y, z - .08], [x + .08, t, z - .08], [x - .08, t, z - .08]], [0, 0, .16]]); } return o; };
export function emit(b, o) {
  if (b.kind) return emitLinear(b, o); place(b);
  if (b.t !== 9) for (const w of b.W) for (const r of regions(b, w)) { const t = r.P.length > 3 ? tri(r.P) : [[0, 1, 2]]; if (t) o.poly(r.P.map(p => w.p(p[0], p[1])), w.n, r.P.map(r.uv), r.l, r.base ? GREY : b.col, t); }
  for (const r of b.R) { const t = tri(r.o.map(p => [p[0], p[2]])); if (t) o.poly(r.o.map(p => [p[0], p[1] + .03, p[2]]), r.n, r.o.map(r.uv), r.l, r.col, t); }
  if (b.floor) { const F = frame(b), t = tri(F.P); if (t) o.poly(F.P.map(q => F.w(...q, b.y0 + .02)), [0, 1, 0], F.P.map(q => [q[0] / 3, q[1] / 3]), L.PLASTER, FLOORC, t); const C = F.scale(F.P, -.3), ch = Math.min(b.eave - .05, 4.6); if (t) o.poly(C.map(q => F.w(...q, b.y0 + ch)), [0, -1, 0], C.map(q => [q[0] / 3, q[1] / 3]), L.PLASTER, WHITE, t); }
  for (const s of b.extra || []) prism(o, s.A, s.E, s.uv, s.l, s.l, s.l === L.SHELF || s.l === L.FREEZER ? L.METAL : s.l, s.c);
  if (b.t === 9) for (const [A, E] of posts(b)) prism(o, A, E, UV1, L.METAL, L.METAL, L.METAL, WHITE); for (const [A, E] of cross3(b)) prism(o, A, E, UV1, L.METAL, L.METAL, L.METAL, GOLD);
}
function frame(b) { const P = [], n = b.pts.length; for (let i = 0; i < n; i += 2) { const x = b.pts[i] - b.cx, z = b.pts[i + 1] - b.cz; P.push([x * b.ux + z * b.uz, -x * b.uz + z * b.ux]); } const { hu, hv } = b; return { P, w: (u, v, y) => [b.cx + u * b.ux - v * b.uz, y, b.cz + u * b.uz + v * b.ux], scale: (P, s) => P.map(([u, v]) => [u * Math.max(.5, hu + s) / hu, v * Math.max(.5, hv + s) / hv]) }; }
// ---------- Bauteile ----------
export function prism(o, A, E, uv, lA, lB, lS, col, off = [0, 0, 0]) { const cS = lS === lA || lS === L.METAL && lA !== L.TILES && lA !== L.SLATE ? col : WHITE;
  const a = A.map(p => sub(p, off)), c = a.map(p => [p[0] + E[0], p[1] + E[1], p[2] + E[2]]); let n = newell(a); if (dot(n, E) > 0) n = n.map(q => -q);
  o.poly(a, n, uv, lA, col); o.poly(c, n.map(q => -q), uv, lB, lB === lA ? col : WHITE); const m = a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length, s[2] + p[2] / a.length], [0, 0, 0]), el = Math.hypot(...E);
  for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], d = sub(q, p), l = Math.hypot(...d); if (l < .02) continue; let s = norm(cross(d, E)); if (dot(s, sub(p, m)) < 0) s = s.map(v => -v); o.poly([p, q, c[(i + 1) % a.length], c[i]], s, [[0, 0], [l / 2, 0], [l / 2, el / 2], [0, el / 2]], lS, cS); }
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
  const F = frame(b), S = T[b.t], y0 = b.y0, fh = b.fh, hp = S[5], de = S[6], th = b.t === 5 ? .5 : b.t === 4 ? .18 : .28, ar = area(F.P);
  const inner = b.t === 4 || b.t === 10 ? L.METAL : b.t === 5 ? L.STONE : b.t === 7 ? L.WOOD : L.INNER;
  if (b.t === 9) for (const [A, E] of posts(b)) mk(b, A, E, UV1, L.METAL, L.METAL, L.METAL, WHITE, 0, 'w', 40, 2500, true);
  else { let tot = 0; for (const w of b.W) for (const r of regions(b, w)) if (!r.base) tot += area(r.P) / (S[1] * fh); const m = Math.max(1, Math.ceil(tot / 130));
    for (const w of b.W) { const X = [-w.n[0] * th, 0, -w.n[2] * th], st = w.len / w.k * m; for (const r of regions(b, w)) { if (r.base) continue; const s0 = Math.min(...r.P.map(p => p[0])), s1 = Math.max(...r.P.map(p => p[0])), a = Math.min(...r.P.map(p => p[1])), c = Math.max(...r.P.map(p => p[1])), nf = Math.max(1, Math.round((c - a) / (fh * (m > 3 ? 2 : 1)))), ns = Math.max(1, Math.round((s1 - s0) / st)); for (let i = 0; i < ns; i++) { const C = span(r.P, s0 + (s1 - s0) * i / ns - (i ? 0 : 1), s0 + (s1 - s0) * (i + 1) / ns + (i < ns - 1 ? 0 : 1)); for (let j = 0; j < nf; j++) { const Q = nf === 1 ? C : band(C, a + (c - a) * j / nf - (j ? 0 : 1), a + (c - a) * (j + 1) / nf + (j < nf - 1 ? 0 : 1)); if (!big(Q)) continue; const lo = Math.min(...Q.map(p => p[1])), hi = Math.max(...Q.map(p => p[1])), f = Math.max(0, Math.min(b.fl, Math.floor(((lo + hi) / 2 - y0) / fh))), gr = lo < y0 + .15; mk(b, Q.map(p => w.p(p[0], p[1])), X, Q.map(r.uv), r.l, inner, L.CONCRETE, b.col, f, w.lo > y0 + .6 || f >= b.fl ? 'g' : 'w', hp, de, gr); } } } } }
  const inn = F.scale(F.P, -th * .9), cells = (P, sz, cb, pad = .6) => { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [u, v] of P) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const nu = Math.max(1, Math.round((u1 - u0) / sz)), nv = Math.max(1, Math.round((v1 - v0) / sz)), du = (u1 - u0) / nu, dv = (v1 - v0) / nv; for (let i = 0; i < nu; i++) { const C = nu === 1 ? P : clip(clip(P, 1, 0, -(u0 + i * du)), -1, 0, u0 + (i + 1) * du); if (C.length < 3) continue; for (let j = 0; j < nv; j++) { const D = nv === 1 ? C : clip(clip(C, 0, 1, -(v0 + j * dv)), 0, -1, v0 + (j + 1) * dv); if (D.length > 2 && area(D) > .15) cb(D); } } };
  const loc = p => [(p[0] - b.cx) * b.ux + (p[2] - b.cz) * b.uz, -(p[0] - b.cx) * b.uz + (p[2] - b.cz) * b.ux], roofY = (x, z) => { let m = -1; for (const r of b.R) if (inPoly(r.xz ||= new Float32Array(r.q.flatMap(p => [p[0], p[2]])), x, z)) m = Math.max(m, r.y(x, z)); return m; };
  if (b.t !== 9 && b.t !== 10 && !b.noSlab && !(b.t === 5 && !b.tower)) { const sz = Math.max(3, Math.sqrt(ar * b.fl / 75)); for (let f = 1; f <= b.fl; f++) { const y = y0 + f * fh; cells(inn, sz, D => { const c = D.reduce((s, q) => [s[0] + q[0] / D.length, s[1] + q[1] / D.length], [0, 0]), w = F.w(c[0], c[1], 0); if (roofY(w[0], w[2]) < y + .7) return; mk(b, D.map(q => F.w(...q, y)), [0, -.22, 0], D.map(q => [q[0] / 4, q[1] / 4]), b.t === 5 ? L.STONE : L.FLOOR, L.INNER, L.CONCRETE, WHITE, f, 's', hp * 1.3, de, false); }); } }
  const rz = Math.max(b.t === 5 ? 4 : 3, Math.sqrt(ar / 26)); for (const r of b.R) { const E = r.flat ? [0, -.24, 0] : r.n.map(q => -q * .16); if (r.n[1] < .45) { const y = r.o.map(p => p[1]), a = Math.min(...y), c = Math.max(...y), n = Math.max(1, Math.round((c - a) / 4)); let ax = Math.abs(r.n[0]) > Math.abs(r.n[2]) ? 2 : 0; const P = r.o.map(p => [p[ax], p[1]]), back = q => { const o = [0, q[1], 0]; o[ax] = q[0]; const ot = 2 - ax; o[ot] = r.c[ot] - (r.n[ax] * (q[0] - r.c[ax]) + r.n[1] * (q[1] - r.c[1])) / r.n[ot]; return o; }; for (let j = 0; j < n; j++) { const Q = n === 1 ? P : band(P, a + (c - a) * j / n, a + (c - a) * (j + 1) / n); if (big(Q)) { const A = Q.map(back); mk(b, A, E, A.map(r.uv), r.l, L.WOOD, L.WOOD, r.col, b.fl + 1 + j, 'r', hp * .55, 600, false); } } } else cells(r.o.map(loc), rz, D => { const A = D.map(([u, v]) => { const p = F.w(u, v, 0); p[1] = r.y(p[0], p[2]) + .03; return p; }); mk(b, A, E, A.map(r.uv), r.l, b.t === 4 ? L.METAL : L.WOOD, L.WOOD, r.col, b.fl + 1, 'r', hp * .55, r.flat ? de : 600, false); }); }
  for (const s of b.extra || []) mk(b, s.A, s.E, s.uv, s.l, s.l, s.l === L.SHELF || s.l === L.FREEZER ? L.METAL : s.l, s.c, s.f, s.k || 'x', s.hp, s.l === L.CONCRETE ? 1800 : 500, s.g);
  for (const [A, E] of cross3(b)) mk(b, A, E, UV1, L.METAL, L.METAL, L.METAL, GOLD, b.fl + 9, 'r', 40, 3000, false);
  if ((b.t < 3 || b.t === 8) && ar / (4 * b.hu * b.hv) > .8 && b.hv > 2.6) { // Innenwände
    const k = Math.max(1, Math.round(b.hu * 2 / 3.6)), a = b.hu - .35, wd = b.hv - .35; for (let f = 0; f < b.fl; f++) { const y = y0 + f * fh, c = y + fh - .24; for (let i = 0; i < k; i++) { const u = -a + 2 * a * i / k, v = -a + 2 * a * (i + 1) / k; mk(b, [F.w(u, 0, y), F.w(v, 0, y), F.w(v, 0, c), F.w(u, 0, c)], [b.uz * .14, 0, -b.ux * .14], UV1, L.INNER, L.INNER, L.CONCRETE, WHITE, f, 'i', hp * .5, 700, f === 0); } if (b.hu > 5) for (const s of [-1, 1]) { const x = s * b.hu * .2; mk(b, [F.w(x, s * .2, y), F.w(x, s * wd, y), F.w(x, s * wd, c), F.w(x, s * .2, c)], [b.ux * .14, 0, b.uz * .14], UV1, L.INNER, L.INNER, L.CONCRETE, WHITE, f, 'i', hp * .5, 700, f === 0); } }
  }
}
// ---------- Mauern, Hecken, Brücken ----------
const linBox = (o, id) => { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (const s of o.segs) for (const [x, , z] of s.A) { a = Math.min(a, x); d = Math.max(d, x); c = Math.min(c, z); e = Math.max(e, z); } o.x = o.cx = (a + d) / 2; o.z = o.cz = (c + e) / 2; o.hu = (d - a) / 2 + .5; o.hv = (e - c) / 2 + .5; o.r = Math.hypot(o.hu, o.hv); o.ux = 1; o.uz = 0; o.id = id; o.state = 0; o.t = 9; o.fl = 1; };
export function initLinear() {
  const out = []; let id = 100000; const add = o => { linBox(o, id++); out.push(o); };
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
function emitLinear(b, o) { for (const s of b.segs) prism(o, s.A, s.E, s.uv, s.l, s.lb ?? s.l, s.lb ?? s.l, s.c || WHITE); }
function piecesLinear(b) { for (const s of b.segs) mk(b, s.A, s.E, s.uv, s.l, s.lb ?? s.l, s.lb ?? s.l, s.c || WHITE, s.f, 'l', s.hp || b.hp, b.dens, s.g); }

// ---------- Stadt ----------
export class City {
  constructor(scene, Q, ph, fx, arr) {
    Object.assign(this, { scene, Q, ph, fx }); this.all = []; this.grid = new Map(); this.chunks = new Map(); this.active = new Set(); this.queue = []; this.cash = 0; this.broken = 0;
    this.arr = arr; this.mat = cityMaterial(arr, THREE.DoubleSide); this.dmat = cityMaterial(arr, THREE.FrontSide); this.coll = new Set();
    this.debris = []; const N = this.N = Q.debris; this.VC = 132;
    const bm = this.bm = new THREE.BatchedMesh(N, N * this.VC, 0, this.dmat); bm.perObjectFrustumCulled = false; bm.frustumCulled = false; bm.sortObjects = false; bm.castShadow = true; bm.receiveShadow = true; scene.add(bm);
    const o = new Out(); prism(o, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 0, 0, 0, WHITE); const g = o.geo(true); this.slots = []; this.tops = [];
    for (let i = 0; i < N; i++) { const gi = bm.addGeometry(g, this.VC), ii = bm.addInstance(gi); bm.setVisibleAt(ii, false); this.slots.push({ gi, ii }); }
    this.M = new THREE.Matrix4(); this.one = new THREE.Vector3(1, 1, 1);
  }
  init(raw) { setBlocked((b, x, z) => { for (const o of this.query(x, z, x, z)) if (o !== b && o.pts && inPoly(o.pts, x, z)) return true; return false; }); raw.forEach((e, i) => this.add(initBuilding(e, i))); }
  place(b) { place(b); }
  addLinear(o) { linBox(o, 200000 + this.all.length); this.add(o); if (o.ch.mesh) { this.scene.remove(o.ch.mesh); o.ch.mesh.geometry.dispose(); o.ch.mesh = null; } }
  initLinear() { initLinear().forEach(o => this.add(o)); }
  add(b) {
    this.all.push(b); const r = b.r + 1, c = [], a = v => Math.floor(v / CELL); for (let j = a(b.z - r); j <= a(b.z + r); j++) for (let i = a(b.x - r); i <= a(b.x + r); i++) { const k = i * 1e4 + j; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(b); }
    const k = Math.floor(b.x / CH) * 1e3 + Math.floor(b.z / CH); let q = this.chunks.get(k); if (!q) this.chunks.set(k, q = { k, x: (Math.floor(b.x / CH) + .5) * CH, z: (Math.floor(b.z / CH) + .5) * CH, list: [] }); q.list.push(b); b.ch = q;
  }
  query(x0, z0, x1, z1) { const s = new Set(), a = v => Math.floor(v / CELL); for (let j = a(z0); j <= a(z1); j++) for (let i = a(x0); i <= a(x1); i++) for (const b of this.grid.get(i * 1e4 + j) || []) s.add(b); return s; }
  inside(x, z, pad = 0) { for (const b of this.query(x - pad, z - pad, x + pad, z + pad)) if (b.pts && (inPoly(b.pts, x, z) || pad && (inPoly(b.pts, x + pad, z) || inPoly(b.pts, x - pad, z) || inPoly(b.pts, x, z + pad) || inPoly(b.pts, x, z - pad)))) return true; return false; }
  buildChunk(q) {
    const o = new Out(); for (const b of q.list) if (!b.state) { b.v0 = o.l.length; emit(b, o); b.v1 = o.l.length; } else b.v0 = b.v1 = 0;
    q.mesh = new THREE.Mesh(o.geo(), this.cmat(q)); q.mesh.castShadow = q.mesh.receiveShadow = true; q.mesh.matrixAutoUpdate = false; q.mesh.geometry.computeBoundingSphere(); this.scene.add(q.mesh);
  }
  cmat(q) { if (!q.mat) { q.u = { ph: { value: this.far.t }, pr: { value: new THREE.Vector4(...this.far.r) }, pf: { value: this.far.t }, qr: { value: new THREE.Vector4(...this.far.r) } }; q.mat = cityMaterial(this.arr, THREE.DoubleSide, q.u); } return q.mat; }
  photos(x, z, load) { // scharfe Dachfotos für nahe Felder
    const R = this.Q.low ? 430 : 900; let job = null, jd = R; for (const q of this.chunks.values()) { if (!q.mesh) continue; const d = Math.hypot(Math.max(0, Math.abs(q.x - x) - 256), Math.max(0, Math.abs(q.z - z) - 256)); if (!q.pt && !q.pw && d < jd) { jd = d; job = q; } if (q.pt && d > R + 200) { q.u.ph.value = this.far.t; q.u.pr.value.set(...this.far.r); q.pt.dispose(); q.pt = null; } }
    if (job && !this.busy) { this.busy = job.pw = true; load(job.x - 256, job.z - 256, this.Q.low ? 1024 : 2048).then(im => { this.busy = job.pw = false; if (!im) return; const t = job.pt = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { im.close?.(); t.onUpdate = null; }; if (job.u) { job.u.ph.value = t; job.u.pr.value.set(job.x - 256, job.z - 256, 1 / 512, 1 / 512); } }); }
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
    if (!b.kind && b.t !== 9) { const o = new Out(), F = frame(b); for (const w of b.W) for (const r of regions(b, w)) if (r.base) { const t = tri(r.P); if (t) o.poly(r.P.map(p => w.p(p[0], p[1])), w.n, r.P.map(r.uv), r.l, GREY, t); } const t = tri(F.P); if (t) o.poly(F.P.map(q => F.w(...q, b.y0)), [0, 1, 0], F.P.map(q => [q[0] / 4, q[1] / 4]), L.FLOOR, WHITE, t); if (o.i.length) { b.found = o; b.fcol = this.ph.trimesh(o.p, o.i, { k: 'f', b }); } }
    for (let i = 0; i < p.length; i++) { const a = p[i]; for (let j = i + 1; j < p.length; j++) { const c = p[j]; if (a.lo[0] - e < c.hi[0] && a.hi[0] + e > c.lo[0] && a.lo[1] - e < c.hi[1] && a.hi[1] + e > c.lo[1] && a.lo[2] - e < c.hi[2] && a.hi[2] + e > c.lo[2]) { a.nb.push(c); c.nb.push(a); } } }
    if (!p.some(a => a.ground)) { const m = Math.min(...p.map(a => a.lo[1])); for (const a of p) if (a.lo[1] < m + .4) a.ground = true; }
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
      if (bad && (b.tower || b.h > b.hv * 3.1 && b.h > 11) && this.tops.length < 3) { const list = b.pieces.filter(p => p.alive && p.f > f); if (list.length > 6 && list.length < 260) { this.topple(b, list, f); this.fx.collapse(b); break; } }
      if (bad) { for (const p of b.pieces) if (p.alive && (p.f > f || p.f === f && p.kind !== 'w' || p.f === f && Math.random() < .6)) fall.push(p); this.fx.collapse(b); break; }
    }
    if (fall.length) { for (const p of fall) this.detach(p, null); b.dirty = true; b.again = true; }
  }
  crush(p, vel) { if (!p.alive) return; p.alive = false; this.onBreak?.(p); const b = p.b; b.dirty = true; b.hit = (b.hit || 0) + 1; this.ph.remove(p.col3); this.cash += p.vol * 900 + 60; this.broken++; this.fx.shatter(p.c, p.vol, vel); }
  shardsOf(p) { // Platte in unregelmäßige Stücke brechen
    const e1 = norm(sub(p.A[1], p.A[0])), nn = newell(p.A); const e2 = cross(nn, e1), o = p.A[0], to = q => { const d = sub(q, o); return [dot(d, e1), dot(d, e2)]; }, P = p.A.map(to), ar = area(P); if (ar < 1.6) return null;
    let I = [0, 1, 2], bd = 0; for (let i = 1; i < P.length - 1; i++) for (let j = i + 1; j < P.length; j++) { const q = Math.abs((P[i][0] - P[0][0]) * (P[j][1] - P[0][1]) - (P[j][0] - P[0][0]) * (P[i][1] - P[0][1])); if (q > bd) { bd = q; I = [0, i, j]; } } const [a, c, d] = I.map(i => P[i]), U = I.map(i => p.uv[i]), det = (c[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (c[1] - a[1]); if (Math.abs(det) < 1e-5) return null; const uv = q => { const s = ((q[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (q[1] - a[1])) / det, t = ((c[0] - a[0]) * (q[1] - a[1]) - (q[0] - a[0]) * (c[1] - a[1])) / det; return [0, 1].map(k => U[0][k] + (U[1][k] - U[0][k]) * s + (U[2][k] - U[0][k]) * t); };
    let L = [P]; const cuts = ar > 9 ? 3 : ar > 4 ? 2 : 1; for (let k = 0; k < cuts; k++) { const N = []; for (const q of L) { if (area(q) < .9) { N.push(q); continue; } const c0 = q.reduce((s, v) => [s[0] + v[0] / q.length, s[1] + v[1] / q.length], [0, 0]), an = Math.random() * 3.14, x = Math.cos(an), y = Math.sin(an), w = -(x * c0[0] + y * c0[1]) + (Math.random() - .5) * Math.sqrt(area(q)) * .35; for (const z of [clip(q, x, y, w), clip(q, -x, -y, -w)]) if (z.length > 2 && area(z) > .06) N.push(z); } L = N; }
    return L.length > 1 ? L.map(q => { const A = q.map(v => [0, 1, 2].map(k => o[k] + e1[k] * v[0] + e2[k] * v[1])), all = [...A, ...A.map(v => [v[0] + p.E[0], v[1] + p.E[1], v[2] + p.E[2]])], c = [0, 1, 2].map(k => all.reduce((s, v) => s + v[k], 0) / all.length), f = area(q) / ar; return { ...p, A, uv: q.map(uv), c, pts: new Float32Array(all.flatMap(v => sub(v, c))), vol: p.vol * f, mass: p.mass * f }; }) : null;
  }
  spawn(p, vel, spin) {
    let s = this.slots.pop(); if (!s) { let i = this.debris.findIndex(d => d.body.isSleeping()); if (i < 0) i = this.debris.findIndex(d => d.age > 6); if (i < 0) { this.fx.shatter(p.c, p.vol); return; } this.drop(i); s = this.slots.pop(); }
    const o = new Out(); prism(o, p.A, p.E, p.uv, p.lA, p.lB, p.lS, p.col, p.c); if (o.i.length > this.VC) { this.slots.push(s); this.fx.shatter(p.c, p.vol); return; }
    this.bm.setGeometryAt(s.gi, o.geo(true)); this.bm.setVisibleAt(s.ii, true); const body = this.ph.dynamic(p.c, p.pts, p.mass, { k: 'd' }), d = { ...s, body, mass: p.mass, vol: p.vol, age: 0, lv: 0, src: p }; this.ph.info.get(body.collider(0).handle).d = d; const j = () => Math.random() - .5;
    body.setLinvel(vel ? { x: vel[0] + j() * 1.2, y: vel[1] + j(), z: vel[2] + j() * 1.2 } : { x: j() * .5, y: -.3, z: j() * .5 }, true); body.setAngvel({ x: j() * spin * 2, y: j() * spin, z: j() * spin * 2 }, true); this.bm.setMatrixAt(s.ii, this.M.makeTranslation(...p.c)); this.debris.push(d); return d;
  }
  topple(b, list, f) { // Oberteil kippt als Ganzes und zerbricht beim Aufprall
    const n = list.length, c = [0, 0, 0]; let M = 0; for (const p of list) { M += p.mass; for (let k = 0; k < 3; k++) c[k] += p.c[k] * p.mass; } for (let k = 0; k < 3; k++) c[k] /= M; let dx = 0, dz = 0; for (const p of b.pieces) if (p.kind === 'w' && p.f === f) { const s = p.alive ? -1 : 1; dx += (p.c[0] - b.cx) * s; dz += (p.c[2] - b.cz) * s; } const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (l === 1 && !dx && !dz) dx = 1;
    const o = new Out(), W = this.ph.world, body = W.createRigidBody(this.ph.R.RigidBodyDesc.kinematicPositionBased().setTranslation(...c).setAngularDamping(.1).setCcdEnabled(true)); for (const p of list) { p.alive = false; this.onBreak?.(p); this.ph.remove(p.col3); prism(o, p.A, p.E, p.uv, p.lA, p.lB, p.lS, p.col, c); this.ph.reg(W.createCollider(this.ph.shape(p.pts).setTranslation(p.c[0] - c[0], p.c[1] - c[1], p.c[2] - c[2]).setMass(p.mass).setFriction(.8), body), { k: 'top' }); this.cash += p.vol * 900 + 60; } b.hit = (b.hit || 0) + n; b.dirty = true;
    const m = new THREE.Mesh(o.geo(), this.dmat); m.castShadow = m.receiveShadow = true; this.scene.add(m); const lo = Math.min(...list.map(p => p.lo[1])), H = Math.max(...list.map(p => p.hi[1])) - lo, hw = Math.min(b.hv, 5) * .8; this.tops.push({ body, m, list, c, t: 0, lv: null, b, dx, dz, H, kin: true, th: .02, w: .1, pv: [b.cx + dx * hw, lo, b.cz + dz * hw] }); this.fx.rumble({ x: c[0], y: c[1], z: c[2] }, 1);
  }
  untop(T, i) { const t = T.body.translation(), r = T.body.rotation(), l = T.body.linvel(), w = T.body.angvel(), q = new THREE.Quaternion(r.x, r.y, r.z, r.w), v = new THREE.Vector3(), tr = p => { v.set(p[0] - T.c[0], p[1] - T.c[1], p[2] - T.c[2]).applyQuaternion(q); return [v.x + t.x, v.y + t.y, v.z + t.z]; }; this.scene.remove(T.m); T.m.geometry.dispose(); this.ph.removeBody(T.body); this.tops.splice(i, 1); v.set(0, T.H * .5, 0).applyQuaternion(q); for (const k of [-.5, .1, .7]) { const P = { x: t.x + v.x * k, y: t.y + v.y * k, z: t.z + v.z * k }; this.ensure(P.x - 9, P.z - 9, P.x + 9, P.z + 9); setTimeout(() => this.blast(P, 6.5, 190), 30 + (k + .5) * 90); }
    const L = [...T.list].sort(() => Math.random() - .5); L.forEach((p, k) => { const A = p.A.map(tr), c = tr(p.c); v.set(...p.E).applyQuaternion(q); const E = [v.x, v.y, v.z], rx = c[0] - t.x, ry = c[1] - t.y, rz = c[2] - t.z, vel = [l.x + w.y * rz - w.z * ry, l.y + w.z * rx - w.x * rz, l.z + w.x * ry - w.y * rx].map(x => x * .8), all = [...A, ...A.map(a => [a[0] + E[0], a[1] + E[1], a[2] + E[2]])], Q = { ...p, A, E, c, pts: new Float32Array(all.flatMap(a => sub(a, c))) }; if (k < this.N * .45) this.spawn(Q, vel, 2); else this.fx.shatter(c, p.vol, vel); if (k % 5 === 0) this.fx.dust(c[0], c[1], c[2], 1, 5, 4); }); this.fx.rumble(t, 1.3); this.fx.kick(t, .9); }
  detach(p, vel, spin = 1) {
    if (!p.alive) return; p.alive = false; this.onBreak?.(p); const b = p.b; b.dirty = true; this.ph.remove(p.col3); this.cash += p.vol * 900 + 60; this.broken++;
    if (!b.hit) b.hit = 0; b.hit++;
    if (GLASSY.has(p.lA)) this.fx.glass(p.c, 4 + p.vol * 8); const S = (vel || Math.random() < .45) && this.slots.length > 25 ? this.shardsOf(p) : null; if (S) for (const q of S) { const k = vel ? [(q.c[0] - p.c[0]) * 1.4, (q.c[1] - p.c[1]) * 1.4, (q.c[2] - p.c[2]) * 1.4] : 0; this.spawn(q, vel ? [vel[0] + k[0], vel[1] + k[1], vel[2] + k[2]] : null, spin); } else this.spawn(p, vel, spin);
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
        if (dmg > p.hp * 2.6 && p.vol < 3) { p.alive = false; this.onBreak?.(p); b.dirty = true; b.hit = (b.hit || 0) + 1; this.ph.remove(p.col3); this.cash += p.vol * 900 + 60; this.broken++; this.fx.shatter(p.c, p.vol, w.map(q => q / l * sp)); } else this.hurt(p, dmg, [w[0] / l * sp, w[1] / l * sp + 2.5 * f, w[2] / l * sp]);
      }
    }
    this.tops.forEach((T, i) => { const t = T.body.translation(); if (Math.hypot(t.x - pos.x, t.y - pos.y, t.z - pos.z) < R + 7) T.t = 99; });
    for (const d of this.debris) { const t = d.body.translation(), x = t.x - pos.x, y = t.y - pos.y, z = t.z - pos.z, l = Math.hypot(x, y, z) || .01; if (l < R * 1.3) { const f = (1 - l / (R * 1.3)) * Math.min(14, power / 22); d.body.setLinvel({ x: x / l * f, y: y / l * f + f * .5, z: z / l * f }, true); } }
  }
  mesh(b) {
    b.dirty = false; if (!b.again) { const o = new Out(); if (b.found) { const f = b.found; o.p = [...f.p]; o.n = [...f.n]; o.u = [...f.u]; o.l = [...f.l]; o.c = [...f.c]; o.i = [...f.i]; } for (const p of b.pieces) if (p.alive) prism(o, p.A, p.E, p.uv, p.lA, p.lB, p.lS, p.col); if (b.m) { this.scene.remove(b.m); b.m.geometry.dispose(); } b.m = new THREE.Mesh(o.geo(), this.cmat(b.ch)); b.m.castShadow = b.m.receiveShadow = true; b.m.matrixAutoUpdate = false; this.scene.add(b.m); }
  }
  update(dt) {
    let n = 0; for (const b of this.active) { if (b.sup !== undefined && (b.sup -= dt) <= 0 && n < 3) { n++; b.sup = undefined; b.again = false; this.support(b); } if (b.dirty) { b.again = false; this.mesh(b); if (b.sup === undefined && b.hit) b.sup = .09; } }
    for (let i = this.tops.length - 1; i >= 0; i--) { const T = this.tops[i], t = T.body.translation(), r = T.body.rotation(), l = T.body.linvel(); T.t += dt; T.m.position.set(t.x, t.y, t.z); T.m.quaternion.set(r.x, r.y, r.z, r.w); const s = Math.hypot(l.x, l.y, l.z), up = 1 - 2 * (r.x * r.x + r.z * r.z); if (T.kin) { T.w += 21 / T.H * Math.sin(T.th + .03) * dt * 1.5; T.th += T.w * dt; const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(T.dz, 0, -T.dx), T.th), d = new THREE.Vector3(T.c[0] - T.pv[0], T.c[1] - T.pv[1], T.c[2] - T.pv[2]).applyQuaternion(q), P = { x: T.pv[0] + d.x, y: T.pv[1] + d.y - T.t * .35, z: T.pv[2] + d.z }; T.body.setTranslation(P, true); T.body.setRotation(q, true); if (T.th > .72) { T.kin = false; T.body.setBodyType(this.ph.R.RigidBodyType.Dynamic, true); T.body.setAngvel({ x: T.dz * T.w, y: 0, z: -T.dx * T.w }, true); const s = T.w * d.length(); T.body.setLinvel({ x: T.dx * s * Math.cos(T.th), y: -s * Math.sin(T.th), z: T.dz * s * Math.cos(T.th) }, true); } if (Math.random() < dt * 14) this.fx.dust(T.b.cx, T.pv[1], T.b.cz, 1, 5, 4); continue; }
      if (T.t > .5 && (up < .8 && T.lv !== null && T.lv - s > 2.6 || T.t > 12 || up < .12)) { this.untop(T, i); continue; } T.lv = s; if (Math.random() < dt * 9) this.fx.dust(T.b.cx, T.b.y0 + 3, T.b.cz, 1, 4, 3); }
    const M = this.M, q = this.q ||= new THREE.Quaternion(), v = this.v ||= new THREE.Vector3(); let imp = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i], b = d.body; d.age += dt; if (b.isSleeping()) continue; const t = b.translation(), r = b.rotation(), l = b.linvel(), s = Math.hypot(l.x, l.y, l.z);
      if (t.y < 300) { this.drop(i); continue; } M.compose(v.set(t.x, t.y, t.z), q.set(r.x, r.y, r.z, r.w), this.one); this.bm.setMatrixAt(d.ii, M);
      if (d.lv - s > 7 && d.vol > .22 && d.age > .12 && imp < 5 && !d.src.broke && this.slots.length > 30) { const w = d.src, qq = new THREE.Quaternion(r.x, r.y, r.z, r.w), tv = a => { v.set(a[0] - w.c[0], a[1] - w.c[1], a[2] - w.c[2]).applyQuaternion(qq); return [v.x + t.x, v.y + t.y, v.z + t.z]; }, A = w.A.map(tv); v.set(...w.E).applyQuaternion(qq); const S = this.shardsOf({ ...w, A, E: [v.x, v.y, v.z], c: [t.x, t.y, t.z] }); if (S) { imp++; this.drop(i); this.fx.impact(t, d.vol, 6); for (const g of S) { g.broke = true; this.spawn(g, [l.x, l.y + 1, l.z], 3); } continue; } }
      if (d.lv - s > 3.2 && imp < 5) { imp++; const e = d.mass * (d.lv - s); this.fx.impact(t, d.vol, d.lv - s); if (d.age > .15) for (const o of this.near(t.x, t.z, 1.6)) if (o.state) for (const p of o.pieces) if (p.alive && Math.abs(p.c[0] - t.x) < 2.6 && Math.abs(p.c[2] - t.z) < 2.6 && p.c[1] < t.y + .8 && p.c[1] > t.y - 2.6) this.hurt(p, e * .012, [l.x * .3, -1, l.z * .3]); }
      d.lv = s;
    }
  }
  reset() { while (this.debris.length) this.drop(0); for (const T of this.tops.splice(0)) { this.scene.remove(T.m); T.m.geometry.dispose(); this.ph.removeBody(T.body); } for (const b of this.active) { if (b.m) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m = null; } if (b.fcol) this.ph.remove(b.fcol); for (const p of b.pieces) if (p.alive) this.ph.remove(p.col3); b.pieces = b.found = b.fcol = null; b.state = 0; b.hit = 0; b.sup = undefined; if (b.ch.mesh) { this.scene.remove(b.ch.mesh); b.ch.mesh.geometry.dispose(); b.ch.mesh = null; } } this.active.clear(); this.cash = this.broken = 0; }
}
