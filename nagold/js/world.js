// Gelände, Karte, Bodentexturen, Bäume – alles aus echten Geodaten (data/)
import * as THREE from 'three';
import { noiseTex, wx } from './textures.js';
export const time = { value: 0 };
export function waterMat(o = {}) { const m = new THREE.MeshStandardMaterial({ color: 0x26352c, transparent: true, opacity: .9, roughness: .05, metalness: .05, ...o }); m.onBeforeCompile = s => { s.uniforms.nz = { value: noiseTex() }; s.uniforms.tm = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=mod((modelMatrix*vec4(position,1.)).xz,1024.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform sampler2D nz; uniform float tm;').replace('#include <normal_fragment_maps>', 'float wd=length(vViewPosition); vec2 a1=texture2D(nz,vG*.11+vec2(tm*.018,tm*.011)).rg-.5, a2=texture2D(nz,vG*.31-vec2(tm*.03,-tm*.022)).ba-.5, a3=texture2D(nz,vG*.034+tm*.006).rg-.5; vec2 wv=(a1*.5+a2*.45+a3*.3)*mix(.55,.12,smoothstep(20.,220.,wd)); normal=normalize(normal+(viewMatrix*vec4(wv.x,0.,wv.y,0.)).xyz);').replace('#include <opaque_fragment>', 'float fr=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),4.); diffuseColor.a=mix(diffuseColor.a,1.,fr);\n#include <opaque_fragment>'); }; return m; }
let dtx; function detailTex() { // hochaufgelöste Nahtexturen: Asphalt, Pflaster, Wiese, Erde
  if (dtx) return dtx; const S = 512, D = new Uint8Array(S * S * 4 * 4); let q = 5; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), G = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const wrap = (x, y, r, f) => { for (const a of x < r ? [0, S] : x > S - r ? [0, -S] : [0]) for (const b of y < r ? [0, S] : y > S - r ? [0, -S] : [0]) f(x + a, y + b); };
  [() => { g.fillStyle = G(118); g.fillRect(0, 0, S, S); for (let i = 0; i < 15000; i++) { const v = 70 + R() * 120, r = .8 + R() * 2; g.fillStyle = G(v); wrap(R() * S, R() * S, 4, (x, y) => { g.beginPath(); g.ellipse(x, y, r, r * (.6 + R() * .4), R() * 3, 0, 7); g.fill(); }); } },
  () => { g.fillStyle = G(48); g.fillRect(0, 0, S, S); const n = 12, h = S / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 112 + R() * 50, X = x * h + (y & 1) * h / 2, w = h - 4 - R() * 2; wrap(X + h / 2, y * h + h / 2, h, (a, b) => { const d = g.createRadialGradient(a - 4, b - 4, 1, a, b, h * .72); d.addColorStop(0, G(v + 34)); d.addColorStop(.7, G(v)); d.addColorStop(1, G(v - 42)); g.fillStyle = d; g.beginPath(); g.roundRect(a - w / 2, b - w / 2, w, w, 6); g.fill(); }); } for (let i = 0; i < 9000; i++) { g.fillStyle = R() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.fillRect(R() * S, R() * S, 2, 2); } },
  () => { g.fillStyle = G(70); g.fillRect(0, 0, S, S); for (let i = 0; i < 9000; i++) { const a = R() * 6.3, l = 9 + R() * 20, v = 60 + i / 9000 * 120 + R() * 30; g.strokeStyle = G(v); g.lineWidth = 1.2 + R() * 1.2; wrap(R() * S, R() * S, 30, (x, y) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + Math.cos(a + .5) * l, y + Math.sin(a + .5) * l); g.stroke(); }); } },
  () => { g.fillStyle = G(110); g.fillRect(0, 0, S, S); for (let i = 0; i < 5200; i++) { const v = 75 + R() * 105, r = 1 + R() * R() * 8; wrap(R() * S, R() * S, 10, (x, y) => { g.fillStyle = G(v * .55); g.beginPath(); g.arc(x + 1, y + 1.4, r, 0, 7); g.fill(); g.fillStyle = G(v); g.beginPath(); g.arc(x, y, r * .92, 0, 7); g.fill(); }); } }].forEach((f, l) => { f(); const a = g.getImageData(0, 0, S, S).data, at = (x, y) => a[((y & 511) * S + (x & 511)) * 4]; let m = 0; for (let i = 0; i < a.length; i += 4) m += a[i]; m /= S * S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (l * S * S + y * S + x) * 4, k = 1.3; D[o] = Math.min(255, at(x, y) / m * 118); D[o + 1] = 128 - Math.max(-120, Math.min(120, (at(x + 1, y) - at(x - 1, y)) * k)); D[o + 2] = 128 - Math.max(-120, Math.min(120, (at(x, y + 1) - at(x, y - 1)) * k)); D[o + 3] = 255; } });
  dtx = new THREE.DataArrayTexture(D, S, S, 4); dtx.wrapS = dtx.wrapT = THREE.RepeatWrapping; dtx.magFilter = THREE.LinearFilter; dtx.minFilter = THREE.LinearMipmapLinearFilter; dtx.generateMipmaps = true; dtx.anisotropy = 8; dtx.needsUpdate = true; return dtx;
}
export function groundMat(map) { // Boden mit feinem Oberflächendetail
  const m = new THREE.MeshStandardMaterial({ map, roughness: .96 }); m.onBeforeCompile = s => { s.uniforms.nz = { value: noiseTex() }; s.uniforms.dtl = { value: detailTex() }; s.uniforms.wet = wx.wet; s.uniforms.snow = wx.snow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG,vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=mod(position.xz,1024.); vP=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG,vP; uniform sampler2D nz; uniform mediump sampler2DArray dtl; uniform float wet,snow; float pud,sno; float dF; vec4 dT;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.12))*.74; float zz=length(vViewPosition); dF=1.-smoothstep(12.,90.,zz); vec4 n0=texture2D(nz,vG*2.3), n1=texture2D(nz,vG*.75), n2=texture2D(nz,vG*.09375), n3=texture2D(nz,vG*.0078125); float gr=smoothstep(.0,.06,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)); diffuseColor.rgb*=mix(1.,mix(mix(.7,1.3,n0.r)*mix(.84,1.16,n1.r),mix(.5,1.45,n1.g)*mix(.7,1.3,n0.g),gr),dF)*mix(.86,1.13,n2.g)*mix(.88,1.1,n3.b); { float mxc=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)), sat=(mxc-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)))/max(mxc,.001), gg=smoothstep(.0,.035,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)), old=1.-smoothstep(195.,215.,length(vP-vec2(-95.,5.))), soil=(1.-gg)*smoothstep(.34,.5,sat)*(1.-old); vec4 tA=mix(texture(dtl,vec3(vG*.5,0.)),texture(dtl,vec3(vG*.625,1.)),old); dT=mix(mix(tA,texture(dtl,vec3(vG*.5,3.)),soil),texture(dtl,vec3(vG*.625,2.)),gg); float kk=1.-smoothstep(9.,48.,zz); diffuseColor.rgb*=mix(1.,dT.r*2.16,kk*.85); dT.a=kk; pud=wet*smoothstep(.5,.68,n2.r*.6+n3.g*.4+(1.-gg)*.08)*(1.-gg*.85); sno=snow*smoothstep(.12,.5,.5+n1.g*.3+n2.b*.35-(1.-gg)*.24*(1.-old*.5)); diffuseColor.rgb*=mix(1.,.62,wet*(1.-gg*.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.875,.93)*(.93+.1*n0.r),sno*.96); dT.a*=1.-max(pud,sno*.8); }').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(roughness,.45,wet*.7),.04,pud*(1.-sno));').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(n0.r-.5+n1.r*.5-.25,0.,n0.b-.5+n1.b*.5-.25,0.)).xyz*dF*.25*(1.-pud)+(viewMatrix*vec4(dT.g-.5,0.,dT.b-.5,0.)).xyz*dT.a*1.5);'); }; return m; }
export const TS = 256, GN = 64, GS = 4;           // Kachelgröße, Gitter, Gitterweite (m)
export const W = { areas: [], water: [], roads: [] };
const V = GN + 1;

export function rnd(a, b = 0) {                    // deterministischer Hash 0..1
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function dec(e, s) {                        // Delta-Koordinaten entpacken
  const o = new Float32Array(e.length); let a = 0, b = 0;
  for (let i = 0; i < e.length; i += 2) { a += e[i]; b += e[i + 1]; o[i] = a / s; o[i + 1] = b / s; }
  return o;
}
export function inPoly(p, x, z) {
  let c = false; const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2)
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  return c;
}
function bbox(p) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
  return [a, b, c, d];
}
async function pixels(url) {
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  return { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data };
}

export async function loadWorld(progress, low) {
  let done = 0; const img = async u => { const i = new Image(); i.src = u; await i.decode(); return i; }; const step = p => p.then(r => { progress(++done / 7); return r; });
  const [m, blds, dem, land, tr3] = await Promise.all([
    step(fetch('data/map.json').then(r => r.json())), step(fetch('data/buildings.json').then(r => r.json())),
    step(pixels('data/dem.png')), step(pixels('data/land.png')), step(pixels('data/trees.png')), step(img('data/far_s.webp')).then(i => W.farS = i), low ? 0 : step(img('data/far.webp')).then(i => W.farL = i)]);
  Object.assign(W, { x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1, step: 4, names: m.names, places: m.places, cell: m.cell });
  W.nx = (W.x1 - W.x0) / TS; W.nz = (W.z1 - W.z0) / TS;
  W.dw = dem.w; W.dh = dem.h; W.dem = new Float32Array(dem.w * dem.h);
  for (let i = 0; i < W.dem.length; i++) W.dem[i] = (dem.d[i * 4] * 256 + dem.d[i * 4 + 1]) / 50 + 370;
  W.lw = land.w; W.lh = land.h; W.land = new Uint8Array(land.w * land.h);
  for (let i = 0; i < W.land.length; i++) W.land[i] = land.d[i * 4];
  W.tree = tr3.d;
  const T = W.nx * W.nz, buckets = () => Array.from({ length: T }, () => []);
  W.tAreas = buckets(); W.tWater = buckets(); W.tStreams = buckets(); W.tRoads = buckets(); W.tTrees = buckets();
  const put = (bk, bb, pad, o) => {
    const i0 = Math.max(0, Math.floor((bb[0] - pad - W.x0) / TS)), i1 = Math.min(W.nx - 1, Math.floor((bb[2] + pad - W.x0) / TS));
    const j0 = Math.max(0, Math.floor((bb[1] - pad - W.z0) / TS)), j1 = Math.min(W.nz - 1, Math.floor((bb[3] + pad - W.z0) / TS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) bk[j * W.nx + i].push(o);
  };
  m.areas.forEach(([c, rings], k) => { const o = { c, k, r: rings.map(r => dec(r, 2)) }; W.areas.push(o); put(W.tAreas, bbox(o.r[0]), 1, o); });
  m.water.forEach(rings => { const o = { r: rings.map(r => dec(r, 4)) }; o.bb = bbox(o.r[0]); W.water.push(o); put(W.tWater, o.bb, 1, o); });
  m.streams.forEach(s => { const p = dec(s, 4); put(W.tStreams, bbox(p), 2, p); });
  m.roads.forEach(([k, w, n, e]) => { const o = { k, w: w / 10, n, p: dec(e, 10) }; W.roads.push(o); put(W.tRoads, bbox(o.p), 6, o); });
  const tr = dec(m.trees, 2);
  for (let i = 0; i < tr.length; i += 2) { const t = tileAt(tr[i], tr[i + 1]); if (t >= 0) W.tTrees[t].push(tr[i], tr[i + 1]); }
  W.bridges = m.bridges; W.walls = m.walls;
  return blds;
}
export const tileAt = (x, z) => { const i = Math.floor((x - W.x0) / TS), j = Math.floor((z - W.z0) / TS); return i < 0 || j < 0 || i >= W.nx || j >= W.nz ? -1 : j * W.nx + i; };
export const landAt = (x, z) => { const i = Math.floor((x - W.x0) / W.cell), j = Math.floor((z - W.z0) / W.cell); return i < 0 || j < 0 || i >= W.lw || j >= W.lh ? 0 : W.land[j * W.lw + i]; };

const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function hBase(x, z) {                      // Ursprungsgelände, bikubisch
  const u = Math.min(Math.max((x - W.x0) / W.step, 1), W.dw - 2.001), v = Math.min(Math.max((z - W.z0) / W.step, 1), W.dh - 2.001);
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j, D = W.dem, w = W.dw;
  const r = k => { const q = (j + k) * w + i; return cr(D[q - 1], D[q], D[q + 1], D[q + 2], fu); };
  return cr(r(-1), r(0), r(1), r(2), fv);
}

// ---------- Nahe Kacheln ----------
export const flat = [];
export const tiles = new Map(), craters = new Map(), decals = new Map();
export function heights(t) {
  const tl = tiles.get(t); if (tl) return tl.H;
  const i = t % W.nx, j = (t / W.nx) | 0, X = W.x0 + i * TS, Z = W.z0 + j * TS, H = new Float32Array(V * V);
  const wat = W.tWater[t], cr = craters.get(t); let wet = false;
  for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) {
    const x = X + a * GS, z = Z + b * GS; let h = hBase(x, z);
    for (const w of wat) if (x >= w.bb[0] && x <= w.bb[2] && z >= w.bb[1] && z <= w.bb[3] && inPoly(w.r[0], x, z) && !w.r.slice(1).some(r => inPoly(r, x, z))) { h -= 1.7; wet = true; break; }
    H[b * V + a] = h + (cr ? cr[b * V + a] : 0);
  }
  for (const f of flat) if (Math.abs(f.x - X - 128) < 128 + f.r && Math.abs(f.z - Z - 128) < 128 + f.r) for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) { const x = X + a * GS, z = Z + b * GS; if (inPoly(f.p, x, z)) H[b * V + a] = Math.min(H[b * V + a], f.y); }
  tiles.set(t, { t, i, j, X, Z, H, wet, ready: false, lru: performance.now() });
  return H;
}
export function hAt(x, z) {
  const t = tileAt(x, z); if (t < 0 || !tiles.has(t)) return hBase(x, z);
  const T = tiles.get(t), u = (x - T.X) / GS, v = (z - T.Z) / GS, i = Math.min(u | 0, GN - 1), j = Math.min(v | 0, GN - 1), a = u - i, b = v - j, H = T.H, q = j * V + i;
  return a + b < 1 ? H[q] + (H[q + 1] - H[q]) * a + (H[q + V] - H[q]) * b : H[q + V + 1] + (H[q + V] - H[q + V + 1]) * (1 - a) + (H[q + 1] - H[q + V + 1]) * (1 - b);
}
export function groundRay(o, d, max) {             // Strahl gegen Höhenfeld
  let s = 0, last = 0;
  while (s < max) {
    s += Math.min(3, .5 + s * .02);
    if (o.y + d.y * s < hAt(o.x + d.x * s, o.z + d.z * s)) {
      let a = last, b = s;
      for (let k = 0; k < 8; k++) { const m = (a + b) / 2; o.y + d.y * m < hAt(o.x + d.x * m, o.z + d.z * m) ? b = m : a = m; }
      return b;
    }
    last = s;
  }
  return Infinity;
}

// ---------- Boden malen ----------
const COL = { 0: '#6d7a4a', 1: '#a09268', 2: '#6f8048', 3: '#677c42', 4: '#6a7a42', 5: '#40482b', 6: '#5f6c3c', 7: '#737e50', 8: '#8d8a80', 9: '#6d7d50', 10: '#56803f', 11: '#a8997a', 12: '#958a74', 13: '#67686a', 14: '#7c7369', 15: '#94866f', 16: '#9c9386', 17: '#3a4a40', 18: '#606064' };
let noise;
function noisePat() {
  if (noise) return noise; noise = document.createElement('canvas'); noise.width = noise.height = 256;
  const g = noise.getContext('2d'), d = g.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) { const v = Math.random(); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v > .5 ? 255 : 0; d.data[i * 4 + 3] = Math.random() * 34; }
  g.putImageData(d, 0, 0);
  for (let i = 0; i < 60; i++) { g.fillStyle = i & 1 ? 'rgba(20,30,5,.06)' : 'rgba(255,250,200,.05)'; g.beginPath(); g.arc(20 + Math.random() * 216, 20 + Math.random() * 216, 6 + Math.random() * 14, 0, 7); g.fill(); }
  return noise;
}
const path = (g, p, close) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (close) g.closePath(); };
const packs = new Map(), chunks = new Map(); let onChunk = () => { };
async function loadChunk(a, b) { // 512-m-Feld aus dem 2-km-Paket
  const k = a + '_' + b, pk = (a >> 2) + '_' + (b >> 2); chunks.set(k, { t: performance.now() });
  try { if (!packs.has(pk)) packs.set(pk, fetch(`data/ground/g_${pk}.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })); const buf = await packs.get(pk), h = new Uint32Array(buf, 0, 16), n = (b & 3) * 4 + (a & 3); let o = 64; for (let i = 0; i < n; i++) o += h[i]; if (!h[n]) return; const im = await createImageBitmap(new Blob([new Uint8Array(buf, o, h[n])], { type: 'image/webp' })); chunks.set(k, { im, t: performance.now() }); onChunk(a, b); } catch (e) { packs.delete(pk); setTimeout(() => chunks.delete(k), 4000); }
}
async function chunkBlob(a, b) { const pk = (a >> 2) + '_' + (b >> 2); if (!packs.has(pk)) packs.set(pk, fetch(`data/ground/g_${pk}.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })); const buf = await packs.get(pk), h = new Uint32Array(buf, 0, 16), n = (b & 3) * 4 + (a & 3); let o = 64; for (let i = 0; i < n; i++) o += h[i]; return h[n] ? new Blob([new Uint8Array(buf, o, h[n])], { type: 'image/webp' }) : null; }
export async function chunkImage(x, z, max) { try { const B = await chunkBlob(Math.floor((x - W.x0) / 512 + .5), Math.floor((z - W.z0) / 512 + .5)); if (!B) return null; const im = await createImageBitmap(B); if (im.width <= max) return im; const o = await createImageBitmap(im, { resizeWidth: max, resizeHeight: max, resizeQuality: 'medium' }); im.close(); return o; } catch { return null; } }
function photo(g, t, px) { const i = t % W.nx, j = t / W.nx | 0, a = i >> 1, b = j >> 1, k = a + '_' + b, c = chunks.get(k); if (!c) { loadChunk(a, b); return false; } if (!c.im) return false; c.t = performance.now(); const s = c.im.width / 2; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c.im, (i & 1) * s, (j & 1) * s, s, s, 0, 0, px, px); return true; }
function trimChunks(max) { const L = [...chunks].filter(([, c]) => c.im).sort((a, b) => a[1].t - b[1].t); while (L.length > max) { const [k, c] = L.shift(); c.im.close(); chunks.delete(k); } if (packs.size > 5) packs.delete(packs.keys().next().value); }
let bldQuery = () => []; export const setBldQuery = f => bldQuery = f;

export function paint(g, t, px, far) {
  if (!far && photo(g, t, px)) { const s = px / TS; g.setTransform(s, 0, 0, s, -(W.x0 + t % W.nx * TS) * s, -(W.z0 + (t / W.nx | 0) * TS) * s); (decals.get(t) || []).forEach(d => scorch(g, d)); return true; }
  const i = t % W.nx, j = (t / W.nx) | 0, X = W.x0 + i * TS, Z = W.z0 + j * TS, s = px / TS;
  g.setTransform(s, 0, 0, s, -X * s, -Z * s);
  g.fillStyle = COL[2]; g.fillRect(X, Z, TS, TS);
  for (const a of W.tAreas[t]) {
    g.beginPath(); a.r.forEach(r => path(g, r, 1)); g.fillStyle = COL[a.c];
    if (a.c === 1) { const v = rnd(a.k, 3); g.fillStyle = v < .35 ? '#a59668' : v < .6 ? '#7d6c50' : v < .8 ? '#7f8c50' : '#ab9d6e'; }
    g.fill('evenodd');
    if (!far && (a.c === 1 || a.c === 4)) {        // Ackerfurchen
      g.save(); g.clip('evenodd'); g.strokeStyle = 'rgba(60,45,15,.16)'; g.lineWidth = .7; const an = rnd(a.k, 9) * Math.PI, c = Math.cos(an), n = Math.sin(an), mx = X + 128, mz = Z + 128;
      g.beginPath(); for (let k = -190; k < 190; k += 2.4) { g.moveTo(mx + c * k - n * 190, mz + n * k + c * 190); g.lineTo(mx + c * k + n * 190, mz + n * k - c * 190); } g.stroke(); g.restore();
    }
    if (!far && a.c === 10) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = .25; g.stroke(); }
  }
  if (!far) {
    g.fillStyle = g.createPattern(noisePat(), 'repeat'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, px, px); g.restore();
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(168,162,150,.85)'; g.lineWidth = 2.6; g.beginPath(); // Traufstreifen um Häuser
    for (const b of bldQuery(X, Z, X + TS, Z + TS)) if (b.pts && b.t < 9) path(g, b.pts, 1); g.stroke();
  }
  g.strokeStyle = COL[17]; g.lineWidth = 1.3; g.beginPath(); W.tStreams[t].forEach(p => path(g, p)); g.stroke();
  g.fillStyle = '#4a5f55'; g.beginPath(); W.tWater[t].forEach(w => w.r.forEach(r => path(g, r, 1))); g.fill('evenodd');
  const R = W.tRoads[t], line = (sel, w, c, dash) => { g.strokeStyle = c; g.setLineDash(dash || []); for (const r of R) if (sel(r)) { g.lineWidth = w(r); g.beginPath(); path(g, r.p); g.stroke(); } g.setLineDash([]); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  line(r => r.k === 8 || r.k === 10, r => r.w, '#a3936f'); if (!far) line(r => r.k === 8, () => .7, '#8b9458');
  line(r => r.k === 9 || r.k === 11, r => r.w, '#b0a898');
  if (!far) { g.lineCap = 'butt'; line(r => r.k === 11, r => r.w, '#8c857a', [.3, .3]); g.lineCap = 'round'; }
  if (!far) line(r => r.k >= 3 && r.k <= 6, r => r.w + 3.4, '#8d8a84');
  if (!far) line(r => r.k >= 3 && r.k <= 6, r => r.w + 3, '#999690');
  line(r => r.k === 7, r => r.w, '#7b7a7a');
  line(r => r.k === 6, r => r.w, '#8d8278'); line(r => r.k <= 5, r => r.w + (r.k < 3 ? .8 : 0), '#5d5e62');
  if (!far) {
    line(r => r.k <= 2, r => r.w - .1, '#e8e8e2'); line(r => r.k <= 2, r => r.w - .45, '#5d5e62');
    g.lineCap = 'butt'; line(r => r.k <= 3, () => .16, '#eeeee8', [4, 5]); line(r => r.k === 5, () => .06, 'rgba(30,30,34,.5)');
  }
  g.lineCap = 'butt'; line(r => r.k === 12, () => 4.4, '#85796c');
  if (!far) { line(r => r.k === 12, () => 2.5, '#54483c', [.28, .42]); line(r => r.k === 12, () => 1.62, '#c9c6c0'); line(r => r.k === 12, () => 1.4, '#85796c'); line(r => r.k === 12, () => 1.4, '#54483c', [.28, .42]); }
  if (!far) (decals.get(t) || []).forEach(d => scorch(g, d));
}
function scorch(g, [x, z, r]) {
  const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, 'rgba(28,22,17,.95)'); q.addColorStop(.45, 'rgba(58,45,33,.85)'); q.addColorStop(1, 'rgba(50,42,34,0)');
  g.fillStyle = q; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill();
}

// ---------- Kachelverwaltung ----------
const gridIdx = (() => {
  const a = []; for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const v = j * V + i; a.push(v, v + V, v + 1, v + 1, v + V, v + V + 1); }
  const s = V * V; for (let e = 0; e < 4; e++) for (let i = 0; i < GN; i++) {
    const at = k => e === 0 ? k : e === 1 ? GN * V + k : e === 2 ? k * V : k * V + GN, p = at(i), q = at(i + 1), r = s + e * V + i, u = r + 1; a.push(p, q, r, q, u, r, p, r, q, q, r, u);
  } return new Uint16Array(a);
})();
export class Ground {
  constructor(scene, Q, physics) {
    this.scene = scene; this.Q = Q; this.ph = physics; this.near = new Set(); this.dirtyTex = new Set();
    this.waterMat = waterMat();
    const s = this.mapScale = 4, c = this.map = document.createElement('canvas'); c.width = (W.x1 - W.x0) / s; c.height = (W.z1 - W.z0) / s; c.getContext('2d').drawImage(W.farS, 0, 0, c.width, c.height);
    const t = this.farTex = new THREE.Texture(Q.low ? c : W.farL); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true;
    this.farMat = groundMat(this.farTex); this.far = []; onChunk = (a, b) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const T = tiles.get((b * 2 + j) * W.nx + a * 2 + i); if (T?.tex) T.px = 1; } };
  }
  buildFar() {
    const F = 4, C = 8;
    for (let b = 0; b < W.nz; b += F) for (let a = 0; a < W.nx; a += F) {
      const nx = Math.min(F, W.nx - a), nz = Math.min(F, W.nz - b), vx = nx * C + 1, vz = nz * C + 1, p = [], n = [], u = [];
      for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) {
        const x = W.x0 + a * TS + i * 32, z = W.z0 + b * TS + j * 32; p.push(x, hBase(x, z) - .1, z); u.push((x - W.x0) / (W.x1 - W.x0), (z - W.z0) / (W.z1 - W.z0));
        const dx = hBase(x + 8, z) - hBase(x - 8, z), dz = hBase(x, z + 8) - hBase(x, z - 8), l = Math.hypot(dx, 16, dz); n.push(-dx / l, 16 / l, -dz / l);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(nx * nz * C * C * 6), 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.farMat); m.matrixAutoUpdate = false; this.scene.add(m); const f = { a, b, nx, nz, vx, m }; this.far.push(f); this.indexFar(f);
    }
  }
  indexFar(f) {
    const I = f.m.geometry.index, A = I.array; let k = 0;
    for (let q = 0; q < f.nz; q++) for (let p = 0; p < f.nx; p++) {
      if (this.near.has((f.b + q) * W.nx + f.a + p)) continue;
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = (q * 8 + j) * f.vx + p * 8 + i; A[k++] = v; A[k++] = v + f.vx; A[k++] = v + 1; A[k++] = v + 1; A[k++] = v + f.vx; A[k++] = v + f.vx + 1; }
    }
    I.needsUpdate = true; f.m.geometry.setDrawRange(0, k); f.m.visible = k > 0;
  }
  farOf(t) { const i = t % W.nx, j = t / W.nx | 0; return this.far.find(f => i >= f.a && i < f.a + f.nx && j >= f.b && j < f.b + f.nz); }
  geom(T) {
    const H = T.H, N = V * V + 4 * V, g = T.geo || (T.geo = new THREE.BufferGeometry()), p = new Float32Array(N * 3), n = new Float32Array(N * 3), u = new Float32Array(N * 2);
    const at = (a, b) => a >= 0 && b >= 0 && a <= GN && b <= GN ? H[b * V + a] : hBase(T.X + a * GS, T.Z + b * GS);
    for (let b = 0, k = 0; b < V; b++) for (let a = 0; a < V; a++, k++) {
      p[k * 3] = T.X + a * GS; p[k * 3 + 1] = H[k]; p[k * 3 + 2] = T.Z + b * GS; u[k * 2] = a / GN; u[k * 2 + 1] = b / GN;
      const dx = at(a + 1, b) - at(a - 1, b), dz = at(a, b + 1) - at(a, b - 1), l = Math.hypot(dx, 8, dz); n[k * 3] = -dx / l; n[k * 3 + 1] = 8 / l; n[k * 3 + 2] = -dz / l;
    }
    for (let e = 0, k = V * V; e < 4; e++) for (let i = 0; i < V; i++, k++) { const s = e === 0 ? i : e === 1 ? GN * V + i : e === 2 ? i * V : i * V + GN; for (let c = 0; c < 3; c++) { p[k * 3 + c] = p[s * 3 + c] - (c === 1 ? 5 : 0); n[k * 3 + c] = n[s * 3 + c]; } u[k * 2] = u[s * 2]; u[k * 2 + 1] = u[s * 2 + 1]; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    if (!g.index) g.setIndex(new THREE.BufferAttribute(gridIdx, 1)); g.computeBoundingSphere();
  }
  texture(T, px) {
    if (!T.cv || T.cv.width !== px) { T.tex?.dispose(); T.cv = document.createElement('canvas'); T.cv.width = T.cv.height = px; T.tex = new THREE.CanvasTexture(T.cv); T.tex.flipY = false; T.tex.colorSpace = THREE.SRGBColorSpace; T.tex.anisotropy = this.Q.low ? 2 : 8; }
    paint(T.cv.getContext('2d'), T.t, px); T.tex.needsUpdate = true; T.maskDirty = true; T.px = px; if (T.mesh) { T.mesh.material.map = T.tex; }
  }
  show(t, px) {
    heights(t); const T = tiles.get(t); if (!T.geo) this.geom(T); this.texture(T, px);
    if (!T.mesh) { T.mesh = new THREE.Mesh(T.geo, groundMat(T.tex)); T.mesh.receiveShadow = true; T.mesh.matrixAutoUpdate = false; this.scene.add(T.mesh); }
    if (T.wet && !T.wmesh) {                       // Wasserspiegel knapp unter Uferhöhe
      const p = [], ix = []; for (let b = 0; b <= 32; b++) for (let a = 0; a <= 32; a++) { const x = T.X + a * 8, z = T.Z + b * 8; p.push(x, hBase(x, z) - .75, z); }
      const wet = (a, b) => { for (let d = -1; d < 4; d++) for (let c = -1; c < 4; c++) { const x = Math.min(GN, Math.max(0, a * 2 + c)), z = Math.min(GN, Math.max(0, b * 2 + d)); if (T.H[z * V + x] < hBase(T.X + x * GS, T.Z + z * GS) - 1) return true; } };
      for (let b = 0; b < 32; b++) for (let a = 0; a < 32; a++) if (wet(a, b)) { const v = b * 33 + a; ix.push(v, v + 33, v + 1, v + 1, v + 33, v + 34); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); T.wmesh = new THREE.Mesh(g, this.waterMat); this.scene.add(T.wmesh);
    }
    this.near.add(t); this.indexFar(this.farOf(t));
  }
  hide(t) {
    const T = tiles.get(t); this.near.delete(t); this.indexFar(this.farOf(t));
    for (const k of ['mesh', 'wmesh']) if (T[k]) { this.scene.remove(T[k]); k === 'mesh' && T.mesh.material.dispose(); T[k].geometry.dispose(); T[k] = null; }
    T.tex.dispose(); T.tex = T.cv = T.geo = null; T.px = 0;
  }
  collide(t) {                                     // Physik-Höhenfeld
    if (t < 0) return; heights(t); const T = tiles.get(t); T.lru = performance.now(); if (T.col) return;
    const h = new Float32Array(V * V); for (let x = 0; x < V; x++) for (let z = 0; z < V; z++) h[x * V + z] = T.H[z * V + x];
    T.col = this.ph.heightfield(GN, h, TS, T.X + TS / 2, T.Z + TS / 2);
  }
  update(x, z, budget = 1) {
    const R = this.Q.tiles, ci = Math.floor((x - W.x0) / TS), cj = Math.floor((z - W.z0) / TS); let work = budget;
    const list = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a < W.nx && b < W.nz) list.push([Math.max(Math.abs(i), Math.abs(j)), b * W.nx + a]); }
    list.sort((a, b) => a[0] - b[0]);
    for (const [d, t] of list) { if (!work) break; const px = d <= 1 ? this.Q.texHi : this.Q.texLo, T = tiles.get(t); if (!this.near.has(t) || (T.px !== px && (px > T.px || d > 2))) { this.show(t, px); work--; } }
    for (const t of [...this.near]) { const i = t % W.nx - ci, j = (t / W.nx | 0) - cj; if (Math.max(Math.abs(i), Math.abs(j)) > R + 1) this.hide(t); }
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.collide(tileAt(x + i * 128, z + j * 128));
    if (work && this.dirtyTex.size) { const t = this.dirtyTex.values().next().value; this.dirtyTex.delete(t); const T = tiles.get(t); if (T?.cv) { const g = T.cv.getContext('2d'); g.setTransform(T.px / TS, 0, 0, T.px / TS, -T.X * T.px / TS, -T.Z * T.px / TS); (T.newDec || []).forEach(d => scorch(g, d)); T.newDec = []; T.tex.needsUpdate = true; } }
    trimChunks(this.Q.low ? 7 : 14); const now = performance.now();
    for (const [t, T] of tiles) if (!this.near.has(t) && now - T.lru > 60000 && Math.hypot(T.X + 128 - x, T.Z + 128 - z) > 900) { if (T.col) this.ph.remove(T.col); tiles.delete(t); }
  }
  crater(x, z, r, depth) {
    const seen = new Set();
    for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const t = tileAt(x + dx, z + dz); if (t < 0 || seen.has(t)) continue; seen.add(t);
      const H = heights(t), T = tiles.get(t); let c = craters.get(t); if (!c) craters.set(t, c = new Float32Array(V * V));
      let ch = false; const hr = Math.max(r * .8, 3.2);
      if (depth) for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) { const d = Math.hypot(T.X + a * GS - x, T.Z + b * GS - z); if (d < hr) { const k = depth * (1 - (d / hr) ** 2), q = b * V + a, nw = Math.max(c[q] - k, -3.5); H[q] += nw - c[q]; c[q] = nw; ch = true; } }
      if (!decals.has(t)) decals.set(t, []); const d = [x, z, r]; decals.get(t).push(d); (T.newDec ||= []).push(d); this.dirtyTex.add(t);
      if (ch) { if (T.mesh) this.geom(T); if (T.col) { this.ph.remove(T.col); T.col = null; this.collide(t); } }
    }
  }
  reset() { craters.clear(); decals.clear(); for (const t of [...this.near]) this.hide(t); for (const [t, T] of tiles) { if (T.col) this.ph.remove(T.col); } tiles.clear(); }
}
export function nearestRoad(x, z, maxKind = 7, named = false) {
  let best = null, bd = 1e9; const c = [tileAt(x, z), tileAt(x + 128, z), tileAt(x - 128, z), tileAt(x, z + 128), tileAt(x, z - 128)];
  for (const t of new Set(c)) if (t >= 0) for (const r of W.tRoads[t]) {
    if (r.k > maxKind || named && r.n < 0) continue; const p = r.p;
    for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = dx * dx + dz * dz || 1, s = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L)), qx = p[i] + dx * s, qz = p[i + 1] + dz * s, d = Math.hypot(x - qx, z - qz); if (d < bd) { bd = d; best = { x: qx, z: qz, d, a: Math.atan2(dx, dz), name: W.names[r.n], w: r.w, k: r.k }; } }
  }
  return best;
}
