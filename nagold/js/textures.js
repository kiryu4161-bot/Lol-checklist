// Fassaden, Dächer, Materialien als Textur-Array – alles auf Canvas gezeichnet
import * as THREE from 'three';
export const L = { HOUSE: 0, FACH: 1, ALT: 2, GEW: 3, IND: 4, CHURCH: 5, GARAGE: 6, WOOD: 7, BLOCK: 8, PLASTER: 9, STONE: 10, TILES: 11, GRAVEL: 12, INNER: 13, CONCRETE: 14, FLOOR: 15, SHOP: 16, DOOR: 17, HEDGE: 18, FENCE: 19, ASPHALT: 20, FACHP: 21, METAL: 22 };
const N = 23, S = 256;
export function makeArray(low) {
  const c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = c.height = m.width = m.height = S;
  const g = c.getContext('2d', { willReadFrequently: true }), k = m.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * N);
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const M = (x, y, w, h, v) => { k.fillStyle = `rgb(${v},${v},${v})`; k.fillRect(x, y, w, h); };   // 255 = einfärbbar, 128 = fest, 0 = Glas
  const noise = (a, n = 5000) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(Math.random() * S, Math.random() * S, 2, 2); } };
  const win = (x, y, w, h, o = {}) => {
    R(x - 7, y - 7, w + 14, h + 14, o.frame || '#d9d4c8'); M(x - 7, y - 7, w + 14, h + 14, 128);
    const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#6f8796'); q.addColorStop(.5, '#33424e'); q.addColorStop(1, '#4b5f6d'); g.fillStyle = q; g.fillRect(x, y, w, h); M(x, y, w, h, 0);
    const bar = (a, b, c2, d) => { R(a, b, c2, d, '#f1eee6'); M(a, b, c2, d, 128); }; bar(x + w / 2 - 3, y, 6, h); if (o.cross) bar(x, y + h * .35, w, 5);
    R(x - 11, y + h + 7, w + 22, 7, '#b9b3a7'); M(x - 11, y + h + 7, w + 22, 7, 128);
  };
  const stones = () => { R(0, 0, S, S, '#cfc4b0'); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const v = 175 + Math.random() * 50; R(x * 64 + (y & 1) * 32 + 2, y * 32 + 2, 60, 28, `rgb(${v},${v * .93},${v * .8})`); } };
  const beams = (w) => { g.strokeStyle = '#4a2f20'; g.lineWidth = 13; k.strokeStyle = 'rgb(128,128,128)'; k.lineWidth = 13; const l = (a, b, c2, d) => { for (const q of [g, k]) { q.beginPath(); q.moveTo(a, b); q.lineTo(c2, d); q.stroke(); } }; l(0, 6, S, 6); l(0, 250, S, 250); l(5, 0, 5, S); l(251, 0, 251, S); if (w) { l(66, 0, 66, S); l(190, 0, 190, S); l(0, 178, S, 178); l(8, 178, 62, 250); l(248, 178, 194, 250); l(66, 48, 190, 48); } else { l(128, 0, 128, S); l(0, 128, S, 128); l(8, 128, 122, 250); l(248, 128, 134, 250); } };
  const D = {
    0() { R(0, 0, S, S, '#f2efe8'); noise(.03); win(78, 74, 100, 104, { cross: 0 }); },
    1() { R(0, 0, S, S, '#f4eee0'); noise(.03); beams(1); win(84, 66, 88, 98, { cross: 1 }); },
    2() { R(0, 0, S, S, '#efeae0'); noise(.03); win(84, 56, 88, 128, { cross: 1 }); for (const x of [34, 180]) { R(x, 50, 42, 142, '#4f6a55'); M(x, 50, 42, 142, 128); for (let y = 58; y < 188; y += 9) R(x + 4, y, 34, 3, '#3a5141'); } R(0, 244, S, 12, '#d3cbbb'); },
    3() { R(0, 0, S, S, '#dcdcd8'); noise(.02); R(0, 70, S, 110, '#3b3f44'); M(0, 70, S, 110, 128); for (let x = 0; x < 4; x++) { g.fillStyle = '#4b6474'; g.fillRect(x * 64 + 4, 76, 56, 98); M(x * 64 + 4, 76, 56, 98, 0); g.fillStyle = 'rgba(200,225,235,.25)'; g.fillRect(x * 64 + 8, 80, 18, 90); } },
    4() { R(0, 0, S, S, '#d5d8da'); for (let x = 0; x < S; x += 16) { R(x, 0, 6, S, '#bfc3c6'); R(x + 6, 0, 2, S, '#eceeef'); } for (let x = 0; x < 2; x++) { g.fillStyle = '#5b7280'; g.fillRect(x * 128 + 16, 40, 96, 34); M(x * 128 + 16, 40, 96, 34, 0); } },
    5() { stones(); g.fillStyle = '#eadfc9'; const p = q => { q.beginPath(); q.moveTo(92, 224); q.lineTo(92, 90); q.quadraticCurveTo(96, 40, 128, 22); q.quadraticCurveTo(160, 40, 164, 90); q.lineTo(164, 224); q.fill(); }; p(g); const s = q => { q.beginPath(); q.moveTo(102, 214); q.lineTo(102, 92); q.quadraticCurveTo(106, 52, 128, 38); q.quadraticCurveTo(150, 52, 154, 92); q.lineTo(154, 214); q.fill(); }; g.fillStyle = '#37454f'; s(g); k.fillStyle = '#000'; s(k); R(125, 40, 6, 176, '#d8ccb5'); M(125, 40, 6, 176, 128); },
    6() { R(0, 0, S, S, '#e4e0d8'); noise(.02); R(26, 46, 204, 210, '#c9ccce'); M(26, 46, 204, 210, 128); for (let y = 46; y < S; y += 26) R(26, y, 204, 3, '#a5a9ac'); },
    7() { R(0, 0, S, S, '#b48a5e'); for (let x = 0; x < S; x += 32) { const v = Math.random() * 30; R(x, 0, 30, S, `rgb(${170 + v},${128 + v},${86 + v})`); R(x + 30, 0, 2, S, '#5e4127'); } noise(.05); },
    8() { R(0, 0, S, S, '#eceae4'); noise(.02); win(30, 66, 84, 116); win(150, 46, 72, 160); R(136, 160, 112, 74, '#c9ced2'); M(136, 160, 112, 74, 128); for (let x = 140; x < 248; x += 10) R(x, 160, 3, 74, '#8f979c'); R(0, 246, S, 10, '#cbc8c0'); },
    9() { R(0, 0, S, S, '#f2efe8'); noise(.035); },
    10() { stones(); },
    11() { R(0, 0, S, S, '#c8c8c8'); for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const v = 170 + Math.random() * 60, X = x * 32 + (y & 1) * 16; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(X + 1, y * 32); g.lineTo(X + 31, y * 32); g.lineTo(X + 31, y * 32 + 20); g.quadraticCurveTo(X + 16, y * 32 + 36, X + 1, y * 32 + 20); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.stroke(); } },
    12() { R(0, 0, S, S, '#a3a19b'); noise(.12, 9000); }, 13() { R(0, 0, S, S, '#d8cfbd'); noise(.03); R(0, 240, S, 16, '#8a6f52'); },
    14() { R(0, 0, S, S, '#a39d94'); noise(.08, 7000); for (let y = 0; y < 8; y++) R(0, y * 32, S, 2, 'rgba(0,0,0,.16)'); },
    15() { for (let y = 0; y < 8; y++) { const v = Math.random() * 25; R(0, y * 32, S, 30, `rgb(${150 + v},${112 + v},${74 + v})`); R(0, y * 32 + 30, S, 2, '#5b4128'); } noise(.04); },
    16() { R(0, 0, S, S, '#dcd6ca'); R(0, 0, S, 46, '#eee8dc'); R(14, 58, 228, 164, '#34322f'); M(14, 58, 228, 164, 128); g.fillStyle = '#5d7683'; g.fillRect(24, 68, 134, 144); M(24, 68, 134, 144, 0); g.fillRect(170, 68, 62, 188); M(170, 68, 62, 188, 0); g.fillStyle = 'rgba(230,240,245,.3)'; g.fillRect(30, 74, 26, 132); R(4, 40, 248, 20, '#a33d32'); M(4, 40, 248, 20, 255); },
    17() { R(0, 0, S, S, '#f2efe8'); noise(.03); R(80, 60, 96, 196, '#e5dfd2'); R(90, 70, 76, 186, '#5b3b28'); M(80, 60, 96, 196, 128); g.fillStyle = '#5c7381'; g.fillRect(104, 86, 48, 60); M(104, 86, 48, 60, 0); R(154, 166, 6, 18, '#d6b45a'); },
    18() { R(0, 0, S, S, '#48692f'); for (let i = 0; i < 1500; i++) { g.fillStyle = ['#5a7d3a', '#38551f', '#6c9145'][i % 3]; g.fillRect(Math.random() * S, Math.random() * S, 9, 6); } },
    19() { R(0, 0, S, S, '#8a7358'); for (let x = 0; x < S; x += 32) { R(x, 0, 26, S, '#a5896a'); R(x + 26, 0, 6, S, '#54422f'); } },
    20() { R(0, 0, S, S, '#5d5e62'); noise(.07, 7000); }, 21() { R(0, 0, S, S, '#f4eee0'); noise(.03); beams(0); }, 22() { R(0, 0, S, S, '#c5c9cc'); noise(.03); for (let y = 0; y < S; y += 64) R(0, y, S, 3, '#8d9396'); },
  };
  for (let l = 0; l < N; l++) {
    k.fillStyle = '#fff'; k.fillRect(0, 0, S, S); D[l](); const a = g.getImageData(0, 0, S, S).data, b = k.getImageData(0, 0, S, S).data, o = l * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const s = ((S - 1 - y) * S + x) * 4, d = o + (y * S + x) * 4; data[d] = a[s]; data[d + 1] = a[s + 1]; data[d + 2] = a[s + 2]; data[d + 3] = b[s]; }
  }
  const t = new THREE.DataArrayTexture(data, S, S, N); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 2 : 8; t.needsUpdate = true;
  return t;
}
export const night = { value: 0 };
export function cityMaterial(arr, side) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side });
  m.onBeforeCompile = s => {
    s.uniforms.arr = { value: arr }; s.uniforms.night = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float layer; varying vec2 vT; flat varying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=uv; vLay=layer;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray arr; uniform float night; varying vec2 vT; flat varying float vLay; float gGlass;')
      .replace('#include <color_fragment>', 'vec4 tx=texture(arr,vec3(vT,floor(vLay+.5))); diffuseColor.rgb*=tx.rgb*mix(vec3(1.),vColor.rgb,smoothstep(.52,.95,tx.a)); gGlass=1.-smoothstep(.0,.45,tx.a);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat hw=fract(sin(dot(floor(vT)+vColor.rg*37.,vec2(12.9898,78.233)))*43758.5453); totalEmissiveRadiance+=vec3(1.,.72,.36)*gGlass*night*step(.45,hw)*.9;');
  };
  return m;
}
