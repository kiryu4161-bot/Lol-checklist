// Bäume und parkende Autos, kachelweise nachgeladen
import * as THREE from 'three';
import { W, TS, tileAt, landAt, hAt, hBase, rnd, dec, inPoly } from './world.js';
import { parkedGeo, parkedMat, CARC, rideY } from './vehicles.js';
function col(g, f) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const q = new THREE.Color(f(p.getY(i), i)); c.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; }
function join(a) { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, new THREE.Float32BufferAttribute(a.flatMap(g => [...g.attributes[k].array]), 3)); return o; }
const cone = (r, h, y, n, c1, c2) => col(new THREE.ConeGeometry(r, h, n, 1, true).translate(0, y, 0), v => v > y ? c2 : c1), trunk = (r, h, n = 5) => col(new THREE.CylinderGeometry(r * .7, r, h, n, 1, true).translate(0, h / 2, 0), () => '#5a4331');
function blob(r, d, x, y, z, sy, c1, c2) { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .82 + rnd(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50 + p.getZ(i) * 90)) * .36; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sy, p.getZ(i) * k); } g.computeVertexNormals(); g.translate(x, y, z); return col(g, v => v > y ? c2 : c1); }
const G = [ // Fichte, Laubbaum, Strauch  (nah / fern), Höhe ~ 1 Einheit = 1 m
  [join([trunk(.28, 4), cone(3.1, 6.5, 5.2, 8, '#1f3a22', '#2f5230'), cone(2.4, 6, 9, 8, '#24432a', '#365c36'), cone(1.55, 6, 13, 7, '#2a4c2f', '#416b3f')]), cone(2.7, 14.5, 8.4, 5, '#223f26', '#355a35')],
  [join([trunk(.32, 4.6, 6), blob(3.1, 1, 0, 6.6, 0, .85, '#41622c', '#6b8c3e'), blob(2.1, 1, 1.5, 8.2, .8, .85, '#4a6d30', '#789a46'), blob(1.9, 1, -1.5, 7.9, -.9, .9, '#46692e', '#71933f')]), blob(3.4, 0, 0, 6.6, 0, .95, '#48692f', '#6d8d40')],
  [blob(1.5, 1, 0, .8, 0, .75, '#46642f', '#69873f'), blob(1.4, 0, 0, .8, 0, .75, '#46642f', '#69873f')]];
const HT = [15, 9, 1.8];
export class Scenery {
  constructor(scene, ph, Q, city) { Object.assign(this, { scene, ph, Q, city }); this.t = new Map(); this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.near = new Set(); this.fall = []; this.o = new THREE.Object3D(); this.c = new THREE.Color(); }
  data(t) {
    if (this.t.has(t)) return this.t.get(t); const X = W.x0 + t % W.nx * TS, Z = W.z0 + (t / W.nx | 0) * TS, D = { X, Z, trees: [], cars: [], m: [], lod: -1 }, tr = W.tTrees[t], C = W.cell;
    const add = (x, z, k, s) => D.trees.push({ x, z, k, s, y: hBase(x, z) - .15, r: rnd(x * 10, z * 10) * 6.28, i: 0 });
    for (let i = 0; i < tr.length; i += 2) add(tr[i], tr[i + 1], 1, .7 + rnd(i, t) * .5);
    for (let j = 0; j < TS / C; j++) for (let i = 0; i < TS / C; i++) {
      const c = landAt(X + (i + .5) * C, Z + (j + .5) * C), a = X / C + i, b = Z / C + j, r = rnd(a, b), x = X + (i + .1 + rnd(a, b + 7e3) * .8) * C, z = Z + (j + .1 + rnd(a + 7e3, b) * .8) * C;
      if (c === 5 && r < .74) add(x, z, rnd(b, a) < .74 ? 0 : 1, .75 + r * .8); else if (c === 6 && r < .45) add(x, z, r < .1 ? 1 : 2, .6 + r); else if (c === 4 && r < .3) add(x, z, 1, .42 + r * .5); else if (c === 7 && r < .16 && !this.city.inside(x, z, 2) && !this.road(t, x, z, 3)) add(x, z, r < .045 ? 1 : r < .055 ? 0 : 2, r < .055 ? .55 + r * 4 : .5 + r * 3);
    }
    const car = (x, z, a) => { if (this.city.inside(x, z, 1.6)) return; const r = rnd(x * 7, z * 7); D.cars.push({ x, z, a, k: r < .5 ? 'klein' : r < .93 ? 'kombi' : 'sport', c: CARC[rnd(z * 5, x * 3) * 10 | 0], gone: false }); };
    for (const r of W.tRoads[t]) if (r.k === 5 && r.n >= 0) for (let i = 0; i < r.p.length - 2; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], l = Math.hypot(dx, dz); for (let s = 9; s < l - 9; s += 13) { const x = r.p[i] + dx * s / l, z = r.p[i + 1] + dz * s / l, q = rnd(x * 9, z * 9); if (q > .34 || tileAt(x, z) !== t) continue; const e = q < .17 ? 1 : -1, o = r.w / 2 + .35; car(x - dz / l * o * e, z + dx / l * o * e, Math.atan2(dx, dz) + (e > 0 ? Math.PI : 0)); } }
    for (const a of W.tAreas[t]) if (a.c === 13) { const p = a.r[0]; let b = 0, ux = 1, uz = 0; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (l > b) { b = l; ux = (p[i + 2] - p[i]) / l; uz = (p[i + 3] - p[i + 1]) / l; } } let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < p.length; i += 2) { const u = p[i] * ux + p[i + 1] * uz, v = -p[i] * uz + p[i + 1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } if (u1 - u0 > 260 || v1 - v0 > 200) continue; let row = 0; for (let v = v0 + 2.6; v < v1 - 1.8; v += row++ & 1 ? 5.2 : 10.5) for (let u = u0 + 1.6; u < u1 - 1.4; u += 2.7) { const x = u * ux - v * uz, z = u * uz + v * ux; if (rnd(x * 3, z * 3) < .42 && tileAt(x, z) === t && inPoly(p, x, z) && !this.road(t, x, z, 1.4)) car(x, z, Math.atan2(-uz, ux) + (rnd(z, x) < .5 ? Math.PI : 0)); } }
    this.t.set(t, D); return D;
  }
  road(t, x, z, m) { for (const r of W.tRoads[t]) { const p = r.p; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], s = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[i] - dx * s, z - p[i + 1] - dz * s) < r.w / 2 + m) return true; } } return false; }
  build(t, lod) {
    const D = this.data(t); this.clear(D); D.lod = lod; const o = this.o;
    for (let k = 0; k < 3; k++) { if (lod === 2 && k === 2) continue; const L = D.trees.filter(q => q.k === k && !q.dead); if (!L.length) continue; const m = new THREE.InstancedMesh(G[k][lod ? 1 : 0], this.mat, L.length); L.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.r, 0); o.scale.set(q.s, q.s * (.9 + q.r * .035), q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = .82 + rnd(q.x, q.z) * .4; m.setColorAt(i, this.c.setRGB(v, v, v * .95)); q.i = i; q.m = m; }); m.castShadow = !lod; m.computeBoundingSphere(); this.scene.add(m); D.m.push(m); }
    if (lod < 2) for (const k of ['klein', 'kombi', 'sport']) { const L = D.cars.filter(q => q.k === k && !q.gone); if (!L.length) continue; const m = new THREE.InstancedMesh(parkedGeo(k), parkedMat, L.length); L.forEach((q, i) => { this.pose(q, o); m.setMatrixAt(i, o.matrix); m.setColorAt(i, this.c.set(q.c)); q.i = i; q.m = m; }); m.castShadow = !lod; m.computeBoundingSphere(); this.scene.add(m); D.m.push(m); }
  }
  pose(q, o) { const s = Math.sin(q.a), c = Math.cos(q.a), y = (a, b) => hBase(q.x + s * a + c * b, q.z + c * a - s * b), f = y(1.3, 0), r = y(-1.3, 0), l = y(0, .8), e = y(0, -.8); o.rotation.set(-Math.atan2(f - r, 2.6), q.a, Math.atan2(l - e, 1.6), 'YXZ'); o.position.set(q.x, (f + r) / 2 + rideY(q.k), q.z); o.scale.set(1, 1, 1); o.updateMatrix(); }
  clear(D) { for (const m of D.m) { this.scene.remove(m); m.dispose(); } D.m = []; D.lod = -1; for (const q of D.trees) q.m = null; for (const q of D.cars) q.m = null; }
  hide(q) { if (q.m) { q.m.setMatrixAt(q.i, new THREE.Matrix4().makeScale(0, 0, 0)); q.m.instanceMatrix.needsUpdate = true; } }
  update(x, z, n = 1) {
    const R = this.Q.trees, ci = Math.floor((x - W.x0) / TS), cj = Math.floor((z - W.z0) / TS); let best = -1, bd = 1e9, bl = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= W.nx || b >= W.nz) continue; const t = b * W.nx + a, d = Math.max(Math.abs(i), Math.abs(j)), l = d <= 1 ? 0 : d <= 2 ? 1 : 2, D = this.t.get(t); if (D && (D.lod === l || D.lod >= 0 && D.lod < l && d <= 2 + D.lod)) continue; if (d < bd) { bd = d; best = t; bl = l; } }
    if (best >= 0) { this.build(best, bl); if (n > 1) this.update(x, z, n - 1); }
    for (const [t, D] of this.t) if (D.lod >= 0 && Math.max(Math.abs(t % W.nx - ci), Math.abs((t / W.nx | 0) - cj)) > R + 1) this.clear(D);
  }
  around(x, z, r, f, what = 'trees') { const s = new Set([tileAt(x - r, z - r), tileAt(x + r, z - r), tileAt(x - r, z + r), tileAt(x + r, z + r)]); for (const t of s) if (t >= 0) for (const q of this.data(t)[what]) if (Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) f(q); }
  colliders(x, z) {                                 // Stämme nur in der Nähe
    for (const q of this.near) if (Math.hypot(q.x - x, q.z - z) > 70) { this.ph.remove(q.col); q.col = null; this.near.delete(q); }
    this.around(x, z, 45, q => { if (!q.col && !q.dead && q.k < 2) { q.col = this.ph.hull(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 5, -1, 1, 5, -1, 1, 5, 1, -1, 5, 1].map((v, i) => i % 3 === 1 ? v * q.s : v * .27 * q.s)), [q.x, q.y, q.z], { k: 't', t: q }); this.near.add(q); } });
  }
  fell(q, v) {
    if (q.dead) return; q.dead = true; this.hide(q); if (q.col) { this.ph.remove(q.col); q.col = null; this.near.delete(q); } if (q.k === 2) return;
    if (this.fall.length > (this.Q.low ? 12 : 40)) { const o = this.fall.shift(); this.scene.remove(o.m); this.ph.removeBody(o.b); }
    const h = HT[q.k] * q.s, r = .28 * q.s, hw = q.k ? 1.3 * q.s : .8 * q.s, P = new Float32Array([-r, -h / 2, -r, r, -h / 2, -r, r, -h / 2, r, -r, -h / 2, r, -hw, h * .12, -hw, hw, h * .12, -hw, hw, h * .12, hw, -hw, h * .12, hw, 0, h / 2, 0]);
    const b = this.ph.dynamic([q.x, q.y + h / 2 + .1, q.z], P, 500 * q.s, { k: 'log' }), l = Math.hypot(v.x, v.z) || 1, m = new THREE.Mesh(G[q.k][0], this.mat), w = new THREE.Group(); m.scale.setScalar(q.s); m.position.y = -h / 2; m.castShadow = true; w.add(m); this.scene.add(w);
    b.setAngvel({ x: v.z / l * 1.3, y: 0, z: -v.x / l * 1.3 }, true); b.setLinvel({ x: v.x * .3, y: 1, z: v.z * .3 }, true); b.setAngularDamping(.7); this.fall.push({ m: w, b });
  }
  sync() { for (const o of this.fall) if (!o.b.isSleeping()) { const t = o.b.translation(); o.m.position.set(t.x, t.y, t.z); o.m.quaternion.copy(o.b.rotation()); } }
  reset() { for (const o of this.fall) { this.scene.remove(o.m); this.ph.removeBody(o.b); } this.fall = []; for (const q of this.near) { this.ph.remove(q.col); q.col = null; } this.near.clear(); for (const D of this.t.values()) { this.clear(D); D.trees.forEach(q => q.dead = false); D.cars.forEach(q => q.gone = false); } }
}
