// Bäume und parkende Autos, kachelweise nachgeladen
import * as THREE from 'three';
import { W, TS, tileAt, landAt, hAt, hBase, rnd, dec, inPoly } from './world.js';
import { night } from './textures.js';
import { PROPS, propData, POI } from './landmarks.js';
import { parkedGeo, parkedMat, CARC, rideY } from './vehicles.js';
const HT = [16.6, 10.6, 1.9];
export class Scenery {
  constructor(scene, ph, Q, city, fl) { Object.assign(this, { scene, ph, Q, city, fl }); this.t = new Map(); this.mat = fl.mat; this.near = new Set(); this.fall = []; this.o = new THREE.Object3D(); this.c = new THREE.Color(); }
  data(t) {
    if (this.t.has(t)) return this.t.get(t); const X = W.x0 + t % W.nx * TS, Z = W.z0 + (t / W.nx | 0) * TS, D = { X, Z, trees: [], cars: [], m: [], lod: -1 }, tr = W.tTrees[t], C = W.cell;
    const fo = (POI.fountains || []).filter(f => Math.abs(f[1] - X - 128) < 140 && Math.abs(f[2] - Z - 128) < 140), add = (x, z, k, s) => fo.some(f => Math.hypot(f[1] - x, f[2] - z) < (f[3] ? 7 : 3.2)) || D.trees.push({ x, z, k, s, y: hBase(x, z) - .1, r: rnd(x * 10, z * 10) * 6.28, i: 0 });
    const i0 = (X - W.x0) / C, j0 = (Z - W.z0) / C; // gemessene Baumstandorte und Höhen
    for (let j = 0; j < TS / C; j++) for (let i = 0; i < TS / C; i++) { const q = ((j0 + j) * W.lw + i0 + i) * 4, k = W.tree[q + 2]; if (!k) continue; const h = W.tree[q] / 5, o = W.tree[q + 1]; add(X + i * C + (o >> 4) + .5, Z + j * C + (o & 15) + .5, k - 1, h / HT[k - 1]); }
    const car = (x, z, a) => { if (this.city.inside(x, z, 1.6)) return; const r = rnd(x * 7, z * 7); D.cars.push({ x, z, a, k: r < .42 ? 'klein' : r < .74 ? 'kombi' : r < .85 ? 'suv' : r < .92 ? 'pickup' : r < .96 ? 'muscle' : 'sport', c: CARC[rnd(z * 5, x * 3) * 10 | 0], gone: false }); };
    for (const r of W.tRoads[t]) if (r.k === 5 && r.n >= 0) for (let i = 0; i < r.p.length - 2; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], l = Math.hypot(dx, dz); for (let s = 9; s < l - 9; s += 13) { const x = r.p[i] + dx * s / l, z = r.p[i + 1] + dz * s / l, q = rnd(x * 9, z * 9); if (q > .34 || tileAt(x, z) !== t) continue; const e = q < .17 ? 1 : -1, o = r.w / 2 + .35; car(x - dz / l * o * e, z + dx / l * o * e, Math.atan2(dx, dz) + (e > 0 ? Math.PI : 0)); } }
    for (const a of W.tAreas[t]) if (a.c === 13) { const p = a.r[0]; let b = 0, ux = 1, uz = 0; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (l > b) { b = l; ux = (p[i + 2] - p[i]) / l; uz = (p[i + 3] - p[i + 1]) / l; } } let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < p.length; i += 2) { const u = p[i] * ux + p[i + 1] * uz, v = -p[i] * uz + p[i + 1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } if (u1 - u0 > 260 || v1 - v0 > 200) continue; let row = 0; for (let v = v0 + 2.6; v < v1 - 1.8; v += row++ & 1 ? 5.2 : 10.5) for (let u = u0 + 1.6; u < u1 - 1.4; u += 2.7) { const x = u * ux - v * uz, z = u * uz + v * ux; if (rnd(x * 3, z * 3) < .42 && tileAt(x, z) === t && inPoly(p, x, z) && !this.road(t, x, z, 1.4)) car(x, z, Math.atan2(-uz, ux) + (rnd(z, x) < .5 ? Math.PI : 0)); } }
    D.props = propData(t).filter(q => q.k !== 'lamp' || !this.city.inside(q.x, q.z, .5)); this.t.set(t, D); return D;
  }
  road(t, x, z, m) { for (const r of W.tRoads[t]) { const p = r.p; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], s = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[i] - dx * s, z - p[i + 1] - dz * s) < r.w / 2 + m) return true; } } return false; }
  build(t, lod) {
    const D = this.data(t); this.clear(D); D.lod = lod; const o = this.o;
    for (let k = 0; k < 3; k++) { if (lod === 2 && k === 2) continue; const L = D.trees.filter(q => q.k === k && !q.dead); if (!L.length) continue; const m = new THREE.InstancedMesh(lod ? this.fl.far[k] : this.fl.near[k], lod ? this.fl.fmat : this.mat, L.length); L.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.r, 0); const sw = q.k === 0 ? .35 + q.s * .6 : .3 + q.s * .72; o.scale.set(sw, q.s, sw); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = .8 + rnd(q.x, q.z) * .45, y = rnd(q.z, q.x) * .28; m.setColorAt(i, this.c.setRGB(v * (.74 + y), v * .88, v * .84)); q.i = i; q.m = m; }); m.castShadow = !lod; m.receiveShadow = !lod; m.computeBoundingSphere(); this.scene.add(m); D.m.push(m); }
    if (lod < 2) this.addProps(D, lod);
    if (lod < 2) for (const k of ['klein', 'kombi', 'suv', 'pickup', 'muscle', 'sport']) { const L = D.cars.filter(q => q.k === k && !q.gone); if (!L.length) continue; const m = new THREE.InstancedMesh(parkedGeo(k), parkedMat, L.length); L.forEach((q, i) => { this.pose(q, o); m.setMatrixAt(i, o.matrix); m.setColorAt(i, this.c.set(q.c)); q.i = i; q.m = m; }); m.castShadow = !lod; m.receiveShadow = !lod; m.computeBoundingSphere(); this.scene.add(m); D.m.push(m); }
  }
  addProps(D, lod) { const by = {}; for (const q of D.props) if (!q.gone && (lod < 1 || q.k === 'lamp' || q.k === 'mast' || q.k === 'pole' || q.k === 'umbrella')) (by[q.k] ||= []).push(q); for (const k in by) { const L = by[k], o = this.o, m = new THREE.InstancedMesh(this['g_' + k] ||= PROPS[k](), this.pmat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1, side: THREE.DoubleSide }), L.length); if (!this.pmat.onb) { this.pmat.onb = 1; this.pmat.onBeforeCompile = z => { z.uniforms.nt = night; z.fragmentShader = z.fragmentShader.replace('#include <common>', '#include <common>\nuniform float nt;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vColor.r>.97&&vColor.g>.8&&vColor.g<.95&&vColor.b>.5&&vColor.b<.72) totalEmissiveRadiance+=vec3(1.,.74,.4)*nt*7.;'); }; } L.forEach((q, i) => { o.position.set(q.x, hAt(q.x, q.z), q.z); o.rotation.set(0, q.a, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); q.i = i; q.m = m; }); m.castShadow = !lod; m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); D.m.push(m); } }
  knock(x, z, r, v, fx) { this.around(x, z, r, q => { if (q.gone || q.k === 'mast' && r < 4 || Math.hypot(q.x - x, q.z - z) > r) return; q.gone = true; this.hide(q); const y = hAt(q.x, q.z); for (let i = 0; i < 3; i++) fx.chunk(q.x, y + .4 + i * .5, q.z, [v.x * .8 + Math.random() * 3 - 1.5, 3 + Math.random() * 3, v.z * .8 + Math.random() * 3 - 1.5], .18 + Math.random() * .2); fx.thud({ x: q.x, y, z: q.z }, .5); }, 'props'); }
  pose(q, o) { const s = Math.sin(q.a), c = Math.cos(q.a), y = (a, b) => hBase(q.x + s * a + c * b, q.z + c * a - s * b), f = y(1.3, 0), r = y(-1.3, 0), l = y(0, .8), e = y(0, -.8); o.rotation.set(-Math.atan2(f - r, 2.6), q.a, Math.atan2(l - e, 1.6), 'YXZ'); o.position.set(q.x, (f + r) / 2 + rideY(q.k), q.z); o.scale.set(1, 1, 1); o.updateMatrix(); }
  clear(D) { for (const m of D.m) { this.scene.remove(m); m.dispose(); } D.m = []; D.lod = -1; for (const q of D.trees) q.m = null; for (const q of D.cars) q.m = null; for (const q of D.props) q.m = null; }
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
    const b = this.ph.dynamic([q.x, q.y + h / 2 + .1, q.z], P, 500 * q.s, { k: 'log' }), l = Math.hypot(v.x, v.z) || 1, m = new THREE.Mesh(this.fl.near[q.k], this.mat), w = new THREE.Group(); m.scale.setScalar(q.s); m.position.y = -h / 2; m.castShadow = true; w.add(m); this.scene.add(w);
    b.setAngvel({ x: v.z / l * 1.3, y: 0, z: -v.x / l * 1.3 }, true); b.setLinvel({ x: v.x * .3, y: 1, z: v.z * .3 }, true); b.setAngularDamping(.7); this.fall.push({ m: w, b });
  }
  sync() { for (const o of this.fall) if (!o.b.isSleeping()) { const t = o.b.translation(); o.m.position.set(t.x, t.y, t.z); o.m.quaternion.copy(o.b.rotation()); } }
  reset() { for (const o of this.fall) { this.scene.remove(o.m); this.ph.removeBody(o.b); } this.fall = []; for (const q of this.near) { this.ph.remove(q.col); q.col = null; } this.near.clear(); for (const D of this.t.values()) { this.clear(D); D.trees.forEach(q => q.dead = false); D.cars.forEach(q => q.gone = false); D.props.forEach(q => q.gone = false); } }
}
