// Partikel, Splitter, Licht, synthetischer Klang
import * as THREE from 'three';
import { hAt } from './world.js';
class Parts {
  constructor(scene, N, add) {
    this.N = N; this.i = 0; this.d = Array.from({ length: N }, () => ({ l: 0 })); const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(N * 3); this.C = new Float32Array(N * 4); this.S = new Float32Array(N);
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.C, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.S, 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 col; attribute float size; uniform float h; varying vec4 c; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(size*h/max(.5,-p.z),420.); }',
      fragmentShader: 'varying vec4 c; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(pow(c.rgb,vec3(2.2)),c.a*(1.-r)*(1.-r*.4)); }' });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = add ? 6 : 5; scene.add(this.o);
  }
  add(x, y, z, vx, vy, vz, l, s0, s1, r, g, b, a, grav = 0, drag = 1.5) { const p = this.d[this.i = (this.i + 1) % this.N]; Object.assign(p, { x, y, z, vx, vy, vz, l, L: l, s0, s1, r, g, b, a, grav, drag }); }
  update(dt) {
    for (let i = 0; i < this.N; i++) { const p = this.d[i]; if (p.l <= 0) { this.S[i] = 0; this.C[i * 4 + 3] = 0; continue; } p.l -= dt; const k = 1 - p.l / p.L, f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f - p.grav * dt; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      this.P[i * 3] = p.x; this.P[i * 3 + 1] = p.y; this.P[i * 3 + 2] = p.z; this.S[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); const c = i * 4; this.C[c] = p.r; this.C[c + 1] = p.g; this.C[c + 2] = p.b; this.C[c + 3] = p.a * Math.min(1, (1 - k) * 1.6); }
    for (const k of ['position', 'col', 'size']) this.g.attributes[k].needsUpdate = true;
  }
}
const R = (a = 1) => (Math.random() - .5) * 2 * a;
export class FX {
  constructor(scene, cam, Q) {
    this.cam = cam; this.low = Q.low; this.smoke = new Parts(scene, Q.low ? 700 : 2200, false); this.fire = new Parts(scene, Q.low ? 300 : 900, true); this.shake = 0; this.light = 1; this.fires = []; this.gt = 0; this.tc = new THREE.Color();
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffa550, 0, 70, 1.6); scene.add(l); return l; });
    const N = this.N = Q.low ? 180 : 600; this.ch = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .7, .8), new THREE.MeshLambertMaterial(), N); this.ch.frustumCulled = false; this.ch.castShadow = true; scene.add(this.ch); this.cd = Array.from({ length: N }, () => ({ s: 0 })); this.ci = 0; const c = new THREE.Color(); for (let i = 0; i < N; i++) this.ch.setColorAt(i, c.set(['#b9a994', '#a56a50', '#cfc6b6', '#8f877c', '#7a5438'][i % 5])); this.o = new THREE.Object3D(); this.budget = 0;
  }
  chunk(x, y, z, v, s) { const c = this.cd[this.ci = (this.ci + 1) % this.N]; Object.assign(c, { x, y, z, vx: v[0], vy: v[1], vz: v[2], s, a: R(3), b: R(3), w: R(9), l: 9 + Math.random() * 6, rest: false }); }
  dust(x, y, z, n, s, sp = 2, tone = .72) { const q = this.light; for (let i = 0; i < n; i++) { const t = (tone + R(.08)) * q; this.smoke.add(x + R(s * .4), y + R(s * .3), z + R(s * .4), R(sp), Math.random() * sp * .7, R(sp), 1.2 + Math.random() * 2, s * .5, s * 1.7, t, t * .94, t * .85, .5, -.15); } }
  shatter(c, vol, v = [0, 1, 0]) { const n = Math.min(this.low ? 3 : 8, 2 + vol * 5 | 0), s = Math.cbrt(vol / n) * .85; for (let i = 0; i < n; i++) this.chunk(c[0] + R(.8), c[1] + R(.8), c[2] + R(.8), [v[0] * (.5 + Math.random()) + R(3), v[1] * (.5 + Math.random()) + Math.random() * 5, v[2] * (.5 + Math.random()) + R(3)], s * (.6 + Math.random() * .8)); this.dust(...c, 2, 1.6 + Math.cbrt(vol)); }
  impact(t, vol, dv) { this.dust(t.x, t.y, t.z, Math.min(3, 1 + vol * 2 | 0), 1 + vol, 1.5); if (this.budget <= 0) { this.budget = .05; this.thud(t, Math.min(1, dv * vol / 8)); } }
  collapse(b) { for (let i = 0; i < (this.low ? 12 : 34); i++) this.dust(b.cx + R(b.hu), b.y0 + Math.random() * b.eave * .6, b.cz + R(b.hv), 1, 5 + b.r * .25, 4); this.rumble({ x: b.x, y: b.y0, z: b.z }, 1); this.kick({ x: b.x, y: b.y0, z: b.z }, .5); }
  kick(p, k) { const d = this.cam.position.distanceTo(p); this.shake = Math.min(1.2, this.shake + k * Math.max(0, 1 - d / 160)); }
  boom(p, r) {
    const m = this.low ? .4 : 1; for (let i = 0; i < 26 * m; i++) this.fire.add(p.x + R(r * .3), p.y + R(r * .25), p.z + R(r * .3), R(r * 1.4), R(r) + r * .5, R(r * 1.4), .3 + Math.random() * .45, r * .5, r * 1.1, 1, .5 + Math.random() * .3, .16, .9, 0, 3);
    for (let i = 0; i < 24 * m; i++) { const t = (.16 + Math.random() * .2) * this.light + .03; this.smoke.add(p.x + R(r * .4), p.y + Math.random() * r * .5, p.z + R(r * .4), R(r * .8), 1 + Math.random() * r * .7, R(r * .8), 2 + Math.random() * 3, r * .5, r * 1.6, t, t * .95, t * .9, .75, -.6, 1.3); }
    for (let i = 0; i < 16 * m; i++) this.fire.add(p.x, p.y, p.z, R(24), Math.random() * 20, R(24), .5 + Math.random() * .7, .28, .06, 1, .75, .3, 1, 14, .6);
    for (let i = 0; i < 8 * m; i++) this.chunk(p.x, p.y + .3, p.z, [R(9), 5 + Math.random() * 11, R(9)], .15 + Math.random() * .25);
    const l = this.lights.reduce((a, b) => a.intensity < b.intensity ? a : b); l.position.set(p.x, p.y + 1.5, p.z); l.intensity = 900 * r / 6; this.kick(p, .22 + r * .05); this.explosion(p, r);
  }
  shell(x, y, z, v) { this.chunk(x, y, z, v, .022); const c = this.cd[this.ci]; c.l = 3; c.br = true; this.ch.setColorAt(this.ci, this.tc.set('#d9a63e')); this.ch.instanceColor.needsUpdate = true; setTimeout(() => this.tone({ x, y, z }, .03, .08, 3600, 2800), 420); }
  crumb(x, y, z, v) { this.chunk(x, y, z, v, .05); this.cd[this.ci].l = 4; this.ch.setColorAt(this.ci, this.tc.set('#d8b27a')); this.ch.instanceColor.needsUpdate = true; }
  burn(p, r) { if (this.fires.length > (this.low ? 4 : 9)) this.fires.shift(); this.fires.push({ x: p.x, y: Math.max(p.y - r * .2, hAt(p.x, p.z) + .1), z: p.z, r: r * .22, l: 9 + Math.random() * 9, t: 0 }); }
  glass(c, n) { for (let i = 0; i < Math.min(n, this.low ? 5 : 12); i++) this.fire.add(c[0] + R(1), c[1] + R(1), c[2] + R(1), R(3), 1 + Math.random() * 2, R(3), .7 + Math.random() * .5, .05, .03, .55 * this.light, .68 * this.light, .72 * this.light, .8, 13, .2); if (this.gt <= 0) { this.gt = .09; const p = { x: c[0], y: c[1], z: c[2] }; this.noise(p, .4, .35, 'highpass', 5200, 7800, 1.2); for (let i = 0; i < 3; i++) this.tone(p, .05, .2 + Math.random() * .3, 2400 + Math.random() * 2600, 2200, 'sine'); } }
  click(k) { this.noise(null, .14, .05, 'bandpass', k ? 1500 : 2300, 900, 4); setTimeout(() => this.noise(null, .18, .06, 'bandpass', k ? 2600 : 1200, 700, 3), 110); }
  spark(p, n, tone, metal) { if (metal) { for (let i = 0; i < 9; i++) this.fire.add(p.x, p.y, p.z, n.x * 6 + R(7), n.y * 6 + R(7), n.z * 6 + R(7), .25 + Math.random() * .25, .07, .02, 1, .8, .45, 1, 12, 1); this.tone(p, .08, .12, 2600 + Math.random() * 900, 900, 'square'); return; } for (let i = 0; i < 5; i++) this.fire.add(p.x, p.y, p.z, n.x * 4 + R(4), n.y * 4 + R(4), n.z * 4 + R(4), .15 + Math.random() * .15, .1, .02, 1, .8, .4, 1, 9, 1); this.dust(p.x + n.x * .1, p.y + n.y * .1, p.z + n.z * .1, 2, .4, .8, tone); }
  update(dt) {
    this.smoke.update(dt); this.fire.update(dt); this.budget -= dt; this.gt -= dt; for (let i = this.fires.length - 1; i >= 0; i--) { const q = this.fires[i]; q.l -= dt; if (q.l <= 0) { this.fires.splice(i, 1); continue; } q.t += dt * (this.low ? 9 : 20); const k = Math.min(1, q.l / 4); while (q.t > 1) { q.t--; this.fire.add(q.x + R(q.r), q.y, q.z + R(q.r), R(.3), 1.6 + Math.random() * 1.6, R(.3), .5 + Math.random() * .4, .75 * k, .12, 1, .42 + Math.random() * .2, .1, .7, -1, .6); if (Math.random() < .3) { const c = .1 * this.light + .02; this.smoke.add(q.x + R(q.r), q.y + 1.2, q.z + R(q.r), R(.4), 2.2, R(.4), 3, .6, 3, c, c, c, .4, -.4, .4); } } } for (const l of this.lights) l.intensity = l.intensity < 1 ? 0 : l.intensity * Math.exp(-9 * dt); this.shake *= Math.exp(-4.5 * dt); const o = this.o;
    for (let i = 0; i < this.N; i++) { const c = this.cd[i]; if (c.s > 0) { c.l -= dt; if (c.l < 0) c.s = 0; else if (!c.rest) { c.vy -= 14 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt; c.b += c.w * .7 * dt; const h = hAt(c.x, c.z) + c.s * .3; if (c.y < h) { c.y = h; if (c.vy > -2) c.rest = true; c.vy *= -.28; c.vx *= .55; c.vz *= .55; c.w *= .5; } } } const s = c.s * Math.min(1, c.l); o.position.set(c.x || 0, c.y || -99, c.z || 0); o.rotation.set(c.a || 0, c.b || 0, 0); o.scale.setScalar(s || 1e-6); o.updateMatrix(); this.ch.setMatrixAt(i, o.matrix); } this.ch.instanceMatrix.needsUpdate = true;
  }
  // ---- Klang ----
  audio() {
    if (this.ac) { this.ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ac = new A(); this.out = c.createDynamicsCompressor(); this.vol = c.createGain(); this.vol.gain.value = .7; this.out.connect(this.vol).connect(c.destination); { const n = c.sampleRate * 1.7 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 900 ? i / 900 : 1); } const v = this.rev = c.createConvolver(); v.buffer = b; const g = c.createGain(); g.gain.value = .34; v.connect(g).connect(this.out); }
    const b = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const e = this.eng = c.createOscillator(), e2 = c.createOscillator(), f = this.engF = c.createBiquadFilter(), g = this.engG = c.createGain(); e.type = 'sawtooth'; e2.type = 'square'; this.eng2 = e2; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; e.connect(f); e2.connect(f); f.connect(g).connect(this.out); e.start(); e2.start();
  }
  engine(on, sp, thr, low) { if (!this.ac) return; const t = this.ac.currentTime, f = on ? (low ? 28 : 42) + sp % 14 * (low ? 3 : 7) + sp * 1.4 : 40; this.eng.frequency.setTargetAtTime(f, t, .06); this.eng2.frequency.setTargetAtTime(f * .503, t, .06); this.engF.frequency.setTargetAtTime(260 + thr * 700 + sp * 14, t, .08); this.engG.gain.setTargetAtTime(on ? .05 + thr * .06 : 0, t, .1); }
  noise(p, g, dur, type, f0, f1, q = .7) { const c = this.ac; if (!c || c.state !== 'running') return; const d = p ? this.cam.position.distanceTo(p) : 0, v = g / (1 + d / 28); if (v < .004) return; const t = c.currentTime + d / 700, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(a).connect(this.out); if (g > .3) a.connect(this.rev); s.start(t, Math.random()); s.stop(t + dur); }
  tone(p, g, dur, f0, f1, type = 'sine') { const c = this.ac; if (!c || c.state !== 'running') return; const d = p ? this.cam.position.distanceTo(p) : 0, v = g / (1 + d / 28); if (v < .004) return; const t = c.currentTime + d / 700, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(a).connect(this.out); o.start(t); o.stop(t + dur); }
  explosion(p, r) { this.noise(p, 1.5, 1.1 + r * .12, 'lowpass', 2600, 60); this.tone(p, 1.3, .9, 90, 24); this.noise(p, .5, 2.4, 'lowpass', 400, 40); }
  rumble(p, g) { this.noise(p, g * 1.2, 2.6, 'lowpass', 500, 50); this.noise(p, g * .4, 1.8, 'bandpass', 1400, 300); }
  thud(p, g) { this.noise(p, .25 + g * .6, .25, 'lowpass', 900, 90); }
  shot(k) { const s = { pistol: [.62, .15, 4200, 170], rifle: [.55, .11, 5200, 150], shotgun: [1, .26, 2600, 110], heavy: [1.4, .6, 1500, 70], launch: [.7, .5, 1000, 90] }[k]; this.noise(null, s[0] * .8, .025, 'highpass', 2500, 5000); this.noise(null, s[0], s[1], 'lowpass', s[2], 240); this.noise(null, s[0] * .5, s[1] * 3.2, 'bandpass', 700, 160, .6); this.tone(null, s[0] * .95, s[1] * 1.3, s[3], 38, 'sine'); }
}
