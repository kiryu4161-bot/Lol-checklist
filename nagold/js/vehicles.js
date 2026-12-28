// Autos, LKW, Monstertruck, Panzer
import * as THREE from 'three';
import { RAPIER } from './physics.js';
import { hAt } from './world.js';
export const TYPES = {
  klein: { name: 'Kleinwagen', w: .86, h: .5, l: 1.95, mass: 1100, F: 8200, vmax: 42, r: .31, wx: .76, wz: 1.22, steer: .6, hp: 100 },
  kombi: { name: 'Kombi', w: .92, h: .5, l: 2.35, mass: 1500, F: 12500, vmax: 52, r: .33, wx: .8, wz: 1.42, steer: .55, hp: 120 },
  sport: { name: 'Sportwagen', w: .98, h: .4, l: 2.2, mass: 1350, F: 21000, vmax: 78, r: .34, wx: .86, wz: 1.32, steer: .5, hp: 110, grip: 3.2 },
  truck: { name: 'LKW', w: 1.25, h: 1.1, l: 3.9, mass: 9500, F: 72000, vmax: 32, r: .52, wx: 1.08, wz: 2.5, steer: .5, hp: 420 },
  monster: { name: 'Monstertruck', w: 1.15, h: .6, l: 2.4, mass: 4200, F: 52000, vmax: 40, r: .86, wx: 1.35, wz: 1.65, steer: .5, hp: 380, lift: .75 },
  tank: { name: 'Panzer', w: 1.75, h: .75, l: 3.4, mass: 42000, F: 300000, vmax: 17, r: .42, wx: 1.45, wz: 2.6, steer: 0, hp: 3000, tank: true },
};
export const CARC = ['#d8d8d6', '#1d2126', '#8f969c', '#2c4468', '#a3231f', '#efefec', '#4a5a4c', '#5b5f66', '#c7a13a', '#30587a'];
const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x555555 }), imat = mat, wmat = new THREE.MeshLambertMaterial({ vertexColors: true });
function merge(list) { const P = [], N = [], C = []; for (let [g, col, x = 0, y = 0, z = 0, ry = 0] of list) { g = g.index ? g.toNonIndexed() : g; if (ry) g.rotateY(ry); g.translate(x, y, z); const c = new THREE.Color(col), p = g.attributes.position; P.push(...p.array); N.push(...g.attributes.normal.array); for (let i = 0; i < p.count; i++) C.push(c.r, c.g, c.b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; }
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
function profile(pts, w, bev = .06) { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -w / 2 + bev); g.rotateY(-Math.PI / 2); return g; }
const wheelG = (r, w) => { const t = new THREE.CylinderGeometry(r, r, w, 16); t.rotateZ(Math.PI / 2); const h = new THREE.CylinderGeometry(r * .58, r * .58, w + .02, 8); h.rotateZ(Math.PI / 2); return merge([[t, '#17181a'], [h, '#a9adb1']]); };
const bodies = {}, W = '#ffffff', GL = '#1a242c';
export function bodyGeo(k) {                        // weiß = Lackfarbe
  if (bodies[k]) return bodies[k]; const T = TYPES[k], l = T.l, L = [];
  if (k === 'tank') { L.push([profile([[-3.4, .1], [-3.1, -.55], [2.9, -.55], [3.4, .05], [2.6, .5], [-3.2, .55]], 2.3), '#5d6345'], [box(3.3, .12, 6.4), '#555b3f', 0, .5, -.1]); for (const s of [-1, 1]) { L.push([profile([[-3.2, .25], [-3.3, -.35], [-2.6, -.82], [2.6, -.82], [3.3, -.3], [3.1, .3]], .62), '#24251f', s * 1.42, 0, 0]); for (let i = 0; i < 6; i++) { const c = new THREE.CylinderGeometry(.36, .36, .7, 12); c.rotateZ(Math.PI / 2); L.push([c, '#4a4f38', s * 1.42, -.4, -2.3 + i * .92]); } } }
  else if (k === 'truck') L.push([box(1.1, .35, 7.4), '#2a2c30', 0, -.75, 0], [profile([[-.9, -.8], [.95, -.8], [1.0, .1], [.75, 1.25], [-.9, 1.3]], 2.4), W, 0, 0, 2.85], [box(2.2, .7, .1), GL, 0, .62, 3.73], [box(2.44, .6, .8), GL, 0, .62, 3.2], [box(2.5, 2.5, 5.3), '#e9e7e0', 0, .75, -1.1], [box(2.52, .3, 5.32), W, 0, 1.3, -1.1], [box(2.3, .25, .12), '#33363a', 0, -.6, 3.88]);
  else {
    const h = T.h, low = -h * .8, c = k === 'sport' ? [[-1.5, h * .55], [-.95, h + .42], [.05, h + .44], [.95, h * .45]] : k === 'klein' ? [[-l + .15, h * .6], [-l + .4, h + .55], [.25, h + .58], [.95, h * .6]] : k === 'kombi' ? [[-l + .12, h * .6], [-l + .45, h + .5], [.2, h + .54], [1.0, h * .6]] : [[-.9, h * .7], [-.75, h + .75], [.55, h + .75], [1.05, h * .7]];
    const hood = k === 'sport' ? .3 : .55; L.push([profile([[-l + .05, low], [l - .05, low], [l, 0], [l - .12, h * hood], [1.0, h * .72], [-l + .1, h * .78], [-l, h * .2]], T.w * 2, .08), W], [profile(c, T.w * 2 - .22, .1), W]);
    const g = c.map(([z, y], i) => [z + (i < 2 ? .16 : -.16) * (i === 1 || i === 2 ? .3 : 1), y - (i === 1 || i === 2 ? .09 : -.05)]); L.push([profile(g, T.w * 2 - .16, .02), GL]); const sh = (a, b, s) => { const A = c[a], B = c[b], d = Math.hypot(A[0] - B[0], A[1] - B[1]), q = box(T.w * 2 - .42, d * .82, .04); q.rotateX(-Math.atan2(B[0] - A[0], B[1] - A[1]) * -1); return [q, GL, 0, (A[1] + B[1]) / 2 + .03, (A[0] + B[0]) / 2 + s * .1]; }; L.push(sh(0, 1, -1), sh(3, 2, 1));
    for (const s of [-1, 1]) { L.push([box(.34, .14, .06), '#fff7dc', s * (T.w - .3), h * .18, l - .02], [box(.3, .14, .06), '#a01712', s * (T.w - .28), h * .34, -l + .02], [box(.16, .12, .1), '#22252a', s * (T.w + .04), h * .85, .75]); }
    L.push([box(.5, .12, .03), '#f4f4f0', 0, -h * .35, l + .015], [box(.5, .12, .03), '#f4f4f0', 0, -h * .2, -l - .015]); if (k === 'monster') L.push([box(1.2, .25, 3.6), '#26282b', 0, -.65, 0], [box(1.9, .18, .16), '#d8b13c', 0, h + .95, 0]); if (k === 'sport') L.push([box(1.6, .05, .32), W, 0, h * 1.35, -l + .22], [box(.06, .25, .1), '#222', .5, h, -l + .22], [box(.06, .25, .1), '#222', -.5, h, -l + .22]);
  }
  return bodies[k] = merge(L);
}
const parked = {};
export function parkedGeo(k) { if (parked[k]) return parked[k]; const T = TYPES[k], g = [bodyGeo(k)], w = wheelG(T.r, .22), P = [...g[0].attributes.position.array], N = [...g[0].attributes.normal.array], C = [...g[0].attributes.color.array]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = w.clone().translate(sx * T.wx, -T.h * .8 + .02, sz * T.wz); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); C.push(...q.attributes.color.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return parked[k] = o; }
export const parkedMat = imat, rideY = k => { const T = TYPES[k]; return T.h * .8 + T.r + .0 + (T.lift || 0) + (k === 'truck' ? .1 : 0) + (k === 'tank' ? .22 : 0); };

export class Vehicles {
  constructor(scene, ph, fx, city) { Object.assign(this, { scene, ph, fx, city }); this.list = []; }
  spawn(k, x, y, z, a, col, sleep) {
    const T = TYPES[k], g = new THREE.Group(), body = this.ph.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }).setLinearDamping(.06).setAngularDamping(k === 'tank' ? 2.5 : 1.1).setCcdEnabled(true).setSleeping(!!sleep));
    const v = { k, T, g, body, hp: T.hp, wheels: [], sp: 0, st: 0, col, idle: 0, turret: 0, pitch: 0, fire: 0 };
    const top = k === 'truck' ? 1.6 : k === 'tank' ? .6 : T.h * .8, c = RAPIER.ColliderDesc.cuboid(T.w, (top + T.h * .62) / 2, T.l).setTranslation(0, (top - T.h * .62) / 2, 0).setMassProperties(T.mass, { x: 0, y: -T.h * .9, z: 0 }, { x: T.mass * (T.l ** 2 + T.h ** 2) / 3, y: T.mass * (T.l ** 2 + T.w ** 2) / 3, z: T.mass * (T.w ** 2 + T.h ** 2) / 2.2 }, { x: 0, y: 0, z: 0, w: 1 }).setFriction(.35).setRestitution(.1);
    this.ph.reg(this.ph.world.createCollider(c, body), { k: 'v', v });
    if (k !== 'tank' && k !== 'truck') this.ph.reg(this.ph.world.createCollider(RAPIER.ColliderDesc.cuboid(T.w * .8, .28, T.l * .45).setTranslation(0, T.h * .8 + .28, -.2).setMass(0), body), { k: 'v', v });
    const m = v.mat = new THREE.MeshPhongMaterial({ vertexColors: true, color: k === 'tank' ? '#ffffff' : col, shininess: k === 'tank' ? 10 : 90, specular: 0x555555 }); v.mesh = new THREE.Mesh(bodyGeo(k), m); v.mesh.castShadow = true; g.add(v.mesh);
    const c2 = v.ctl = this.ph.world.createVehicleController(body); c2.indexUpAxis = 1; c2.setIndexForwardAxis = 2;
    const rows = k === 'tank' ? [-1, -.33, .33, 1] : k === 'truck' ? [-1, -.55, 1] : [-1, 1]; const wg = k === 'tank' ? null : wheelG(T.r, k === 'monster' ? .7 : k === 'truck' ? .36 : .24), rest = .3 + (T.lift || 0) * .8;
    for (const rz of rows) for (const sx of [-1, 1]) { const i = c2.numWheels(), cy = -T.h * .8 + .28; c2.addWheel({ x: sx * T.wx, y: cy, z: rz * T.wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, rest, T.r); c2.setWheelSuspensionStiffness(i, k === 'monster' ? 16 : 34); c2.setWheelSuspensionCompression(i, 3.4); c2.setWheelSuspensionRelaxation(i, 4.2); c2.setWheelMaxSuspensionForce(i, T.mass * 60); c2.setWheelMaxSuspensionTravel(i, .3 + (T.lift || 0) * .4); c2.setWheelFrictionSlip(i, T.grip || 2.4); c2.setWheelSideFrictionStiffness(i, k === 'tank' ? .5 : 1); let o = null; if (wg) { o = new THREE.Mesh(wg, wmat); o.castShadow = true; g.add(o); } v.wheels.push({ i, o, sx, rz, cy, front: rz > 0, x: sx * T.wx, z: rz * T.wz }); }
    if (k === 'tank') { const tu = v.tu = new THREE.Group(); tu.position.set(0, .6, -.2); const tb = new THREE.Mesh(merge([[profile([[-1.9, 0], [1.5, 0], [1.9, .35], [1.1, .8], [-1.7, .8], [-2.1, .4]], 2.5, .12), '#626849'], [new THREE.CylinderGeometry(.35, .38, .25, 12), '#4d5239', -.5, .9, -.3], [box(.9, .5, .7), '#50563c', 0, .4, 1.6]]), wmat); tb.castShadow = true; tu.add(tb); const ba = v.ba = new THREE.Group(); ba.position.set(0, .45, 1.6); const cy = new THREE.CylinderGeometry(.09, .12, 4.4, 12); cy.rotateX(Math.PI / 2); const br = new THREE.CylinderGeometry(.15, .15, .5, 12); br.rotateX(Math.PI / 2); const bm = new THREE.Mesh(merge([[cy, '#565b40', 0, 0, 2.2], [br, '#3a3e2c', 0, 0, 4.3]]), wmat); bm.castShadow = true; ba.add(bm); tu.add(ba); g.add(tu); }
    this.scene.add(g); this.list.push(v); this.sync(v); return v;
  }
  remove(v) { this.scene.remove(v.g); v.mat.dispose(); this.ph.world.removeVehicleController(v.ctl); this.ph.removeBody(v.body); this.list.splice(this.list.indexOf(v), 1); }
  sync(v) { const t = v.body.translation(), r = v.body.rotation(); v.g.position.set(t.x, t.y, t.z); v.g.quaternion.set(r.x, r.y, r.z, r.w); for (const w of v.wheels) if (w.o) { const s = v.ctl.wheelSuspensionLength(w.i) ?? .3; w.o.position.set(w.x, w.cy - s, w.z); w.o.rotation.set(0, v.ctl.wheelSteering(w.i) || 0, 0); w.o.rotateX(w.rot = (w.rot || 0) + v.sp / v.T.r * .016); } }
  damage(v, d) { if (v.dead) return; v.hp -= d; if (v.hp <= 0) { v.hp = 0; this.explode?.(v); } }
  drive(v, inp, h) {                                // Eingabe → Räder
    const T = v.T, c = v.ctl, sp = v.sp, dead = v.dead; v.push = !dead && inp.thr && Math.abs(sp) < 2 ? (v.push || 0) + h : 0; v.thr = inp.thr; let F = 0, B = 0, thr = inp.thr;
    if (dead) thr = 0; if (thr > 0) { if (sp < -1.5) B = 1; else F = Math.max(0, 1 - sp / T.vmax); } else if (thr < 0) { if (sp > 1.5) B = 1; else F = -.6 * Math.max(0, 1 + sp / (T.vmax * .35)); } if (inp.boost) F *= 1.6;
    const st = T.steer / (1 + Math.abs(sp) * .045), n = v.wheels.length; v.st += (inp.st * st - v.st) * Math.min(1, h * 9);
    for (const w of v.wheels) { let f = F * T.F / n; if (v.tu) { f += -inp.st * w.sx * T.F / n * .0; c.setWheelBrake(w.i, B * T.mass * .03 + (thr ? 0 : T.mass * .02)); } else { c.setWheelSteering(w.i, w.front ? v.st : 0); c.setWheelBrake(w.i, B * T.mass * .075 + (inp.brake ? T.mass * (w.front ? .03 : .09) : 0) + (thr || inp.brake ? 0 : T.mass * .0015)); c.setWheelFrictionSlip(w.i, inp.brake && !w.front ? 1.1 : (T.grip || 2.4)); } c.setWheelEngineForce(w.i, f); }
    if (v.tu && this.grounded(v)) { const a = v.body.angvel(), y = inp.st * 1.15, r = v.body.rotation(); v.body.setAngvel({ x: a.x, y: a.y + (y - a.y) * .18, z: a.z }, true); }
    if (!dead && !this.grounded(v)) { const r = v.g.quaternion, q = new THREE.Vector3(1, 0, 0).applyQuaternion(r), a = v.body.angvel(), k = 1.6 * h; v.body.setAngvel({ x: a.x + q.x * thr * k, y: a.y + inp.st * k, z: a.z + q.z * thr * k }, true); }
  }
  grounded(v) { let n = 0; for (const w of v.wheels) if (v.ctl.wheelIsInContact(w.i)) n++; return n >= 2; }
  pre(h, cur) {                                     // vor jedem Physikschritt
    const f = new THREE.Vector3();
    for (const v of this.list) {
      if (!v.body.isEnabled()) continue; if (v !== cur) { if (v.body.isSleeping()) continue; const l = v.body.linvel(), a = v.body.angvel(); if (Math.hypot(l.x, l.y, l.z) < .25 && Math.hypot(a.x, a.y, a.z) < .25) { v.idle += h; if (v.idle > 1) { v.body.sleep(); continue; } } else v.idle = 0; for (const w of v.wheels) { v.ctl.setWheelEngineForce(w.i, 0); v.ctl.setWheelBrake(w.i, v.T.mass * .012); } }
      v.ctl.updateVehicle(h, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, c => c.parent()?.handle !== v.body.handle);
      const l = v.body.linvel(); f.set(0, 0, 1).applyQuaternion(v.g.quaternion.copy(v.body.rotation())); v.sp = l.x * f.x + l.y * f.y + l.z * f.z; const T = v.T, top = v.k === 'truck' ? 1.65 : v.tu ? 1.3 : T.h * .8 + .5, bot = T.h * .5; let L = l; if (v.push > .4) { v.push = 0; const s = v.thr * 9; L = { x: f.x * s, y: 0, z: f.z * s, kick: true }; }
      this.ram(v.body, L, T.mass, [T.w + .1, (top + bot) / 2, T.l + .1], h, v, (top - bot) / 2);
    }
  }
  ram(body, l, mass, half, h, v, oy = 0) {                  // Durchbrechen statt Abprallen
    const s = Math.hypot(l.x, l.y, l.z); if (s < (v ? 1 : 5)) return; const hard = s > (v?.tu || mass > 4000 ? 1.2 : 3.2); const t = body.translation(), k = h * 3 + .3 / s, p = { x: t.x + l.x * k, y: t.y + oy + l.y * k, z: t.z + l.z * k }; let en = .5 * mass * s * s, act = false, loss = 1;
    this.city.ensure(p.x - 5, p.z - 5, p.x + 5, p.z + 5); const hit = [];
    this.ph.overlaps(p, body.rotation(), half, i => { if (i.k === 'b' && !act && hard) { hit.push(i); act = true; } else if (i.k === 'p') hit.push(i); else if (i.k === 't' || i.k === 'f' && v || i.k === 'd') hit.push(i); }, body);
    for (const i of hit) { if (i.k !== 'f' && !hard) continue; if (i.k === 'b') { this.city.activate(i.b); continue; } if (i.k === 't') { const c = 9000; if (en > c) { en -= c; this.onTree?.(i.t, l); loss *= .96; } continue; } if (i.k === 'f') { const need = i.b.y0 + .06 - (t.y - rideY(v.k)); if (need > .1 && need < 1.3) body.setTranslation({ x: t.x, y: t.y + Math.min(need, l.kick ? .7 : .14), z: t.z }, true); continue; }
      if (i.k === 'd') { const d = i.d, c = d.mass * 45; if (en > c && d.mass > 120 && d.age > .05) { en -= c; loss *= .985; const w = d.body.translation(), n = this.city.debris.indexOf(d); if (n >= 0) { this.fx.shatter([w.x, w.y, w.z], d.vol, [l.x * .6, 2, l.z * .6]); this.city.drop(n); } } continue; }
      const q = i.p, c = q.hp * (q.b.kind === 'bridge' ? 9000 : 420); if (q.b.kind === 'bridge' && q.f < 2) continue; if (q.kind === 's' && q.f === 0) continue; if (en > c) { en -= c * .8; loss *= 1 - Math.min(.35, c * .8 / (.5 * mass * s * s)); const bv = [l.x * .7, 2, l.z * .7]; if (q.mass > mass * .2 || Math.random() < .4) this.city.crush(q, bv); else this.city.detach(q, [l.x * .75 + (Math.random() - .5) * 2, l.y + Math.random() * 2.5, l.z * .75 + (Math.random() - .5) * 2], 4); this.fx.dust(...q.c, 2, 1.8); this.fx.thud({ x: q.c[0], y: q.c[1], z: q.c[2] }, .7); if (v && !v.tu) this.damage(v, 2.2 * 1500 / mass * (q.b.t === 5 ? 3 : 1)); } }
    if (loss < 1 && !l.kick) body.setLinvel({ x: l.x * loss, y: l.y, z: l.z * loss }, true);
  }
  update(dt, cam) {
    for (const v of [...this.list]) { const t = v.body.translation(), d = Math.hypot(t.x - cam.x, t.z - cam.z); if (t.y < hAt(t.x, t.z) - 12) { v.body.setTranslation({ x: t.x, y: hAt(t.x, t.z) + 2, z: t.z }, true); v.body.setLinvel({ x: 0, y: 0, z: 0 }, true); } const on = d < 330; if (v.body.isEnabled() !== on) v.body.setEnabled(on); v.g.visible = d < 900; if (!on) continue; if (!v.body.isSleeping()) this.sync(v);
      if (v.hp < v.T.hp * .35 || v.dead && v.burn > 0) { v.burn = (v.burn ?? 14) - dt; if (Math.random() < dt * 14) { const t = v.g.position, c = .12 * this.fx.light + .03; this.fx.smoke.add(t.x, t.y + 1, t.z, Math.random() - .5, 2.4, Math.random() - .5, 2.5, .8, 3.2, c, c, c, .5, -.4); if (v.hp < v.T.hp * .15) this.fx.fire.add(t.x, t.y + .8, t.z + (Math.random() - .5), 0, 2, 0, .5, 1, .4, 1, .5, .15, .8); } if (!v.dead && v.hp < v.T.hp * .15) this.damage(v, dt * v.T.hp * .05); } }
  }
}
