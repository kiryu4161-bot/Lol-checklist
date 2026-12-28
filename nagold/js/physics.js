// Dünne Hülle um Rapier (WASM-Physik)
import RAPIER from '../lib/rapier.js';
export { RAPIER };
export class Physics {
  static async create() { await RAPIER.init(); return new Physics(); }
  constructor() { this.R = RAPIER; this.world = new RAPIER.World({ x: 0, y: -14, z: 0 }); this.info = new Map(); this.acc = 0; this.alpha = 1; }
  reg(c, i) { this.info.set(c.handle, i); return c; }
  heightfield(n, h, size, x, z) { return this.reg(this.world.createCollider(RAPIER.ColliderDesc.heightfield(n, n, h, { x: size, y: 1, z: size }).setTranslation(x, 0, z).setFriction(1)), { k: 'g' }); }
  trimesh(p, i, info) { return this.reg(this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(p), new Uint32Array(i)).setFriction(.8)), info); }
  shape(pts) { const d = RAPIER.ColliderDesc.convexHull(pts); if (d) return d; let a = .1, b = .1, c = .1; for (let i = 0; i < pts.length; i += 3) { a = Math.max(a, Math.abs(pts[i])); b = Math.max(b, Math.abs(pts[i + 1])); c = Math.max(c, Math.abs(pts[i + 2])); } return RAPIER.ColliderDesc.cuboid(a, b, c); }
  hull(pts, c, info) { return this.reg(this.world.createCollider(this.shape(pts).setTranslation(c[0], c[1], c[2]).setFriction(.8)), info); }
  dynamic(c, pts, mass, info) {
    const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c[0], c[1], c[2]).setAngularDamping(.4).setLinearDamping(.05));
    this.reg(this.world.createCollider(this.shape(pts).setMass(mass).setFriction(.75).setRestitution(.05), b), info); return b;
  }
  remove(c) { if (!c) return; this.info.delete(c.handle); this.world.removeCollider(c, true); }
  removeBody(b) { for (let i = 0; i < b.numColliders(); i++) this.info.delete(b.collider(i).handle); this.world.removeRigidBody(b); }
  ray(o, d, max, notBody, notCol) {
    const h = this.world.castRayAndGetNormal(new RAPIER.Ray(o, d), max, true, undefined, undefined, notCol, notBody); if (!h) return null;
    return { t: h.timeOfImpact, n: h.normal, col: h.collider, i: this.info.get(h.collider.handle) || {} };
  }
  overlaps(pos, rot, half, cb, notBody) { const s = new RAPIER.Cuboid(half[0], half[1], half[2]), o = []; this.world.intersectionsWithShape(pos, rot, s, c => { o.push(c); return o.length < 60; }, undefined, undefined, undefined, notBody); for (const c of o) cb(this.info.get(c.handle) || {}, c); }
  step(dt, pre) { this.acc = Math.min(this.acc + dt, .05); const h = 1 / 60; let n = 0; while (this.acc >= h - 1e-6 && n < 3) { this.acc -= h; n++; pre(h); this.world.timestep = h; this.world.step(); } this.alpha = Math.min(1, this.acc / h); }
}
