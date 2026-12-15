/* raetsel.js – Tägliche LoL-Rätsel für arenadedication.de
   Bilder und Daten kommen direkt von Riots Data Dragon (ddragon.leagueoflegends.com).
   Fan-Projekt, nicht von Riot Games unterstützt. */
(function () {
'use strict';
if (window.LolQuiz) return;

const DD = 'https://ddragon.leagueoflegends.com';
const SAVE = 'lol_quiz_v1';
const CACHE = 'lol_quiz_dd_v1';
const COIN_KEY = 'lol_quiz_coins';
const TAG_DE = { Fighter: 'Kämpfer', Tank: 'Tank', Mage: 'Magier', Assassin: 'Assassine', Marksman: 'Schütze', Support: 'Unterstützer' };
const GENDER_DE = { M: 'Männlich', W: 'Weiblich', A: 'Andere' };

/* Bekanntheit für „LoL-Krillion“: 1 = kennt jeder … 5 = echter Geheimtipp.
   Das ist eine Schätzung – einfach Namen zwischen den Listen verschieben. Nicht gelistet = 3. */
const FAME = {
  1: ['Yasuo', 'Lux', 'Ahri', 'Jinx', 'Ezreal', 'Lee Sin', 'Zed', 'Darius', 'Garen', 'Teemo', 'Yone', "Kai'Sa", 'Thresh', 'Vayne', 'Caitlyn',
      'Ashe', 'Master Yi', 'Katarina', 'Jhin', 'Miss Fortune', 'Morgana', 'Annie', 'Sett', 'Akali', 'Viego', 'Kayn', 'Riven', 'Pyke',
      'Blitzcrank', 'Malphite', 'Seraphine', 'Sylas', 'Lucian', 'Draven', 'Leona', 'Nami', 'Yuumi', 'Vi', 'Jax', 'Fiora', 'Irelia',
      'Samira', 'Sona', 'Soraka', 'Ekko', 'Graves'],
  2: ['Amumu', 'Diana', 'Evelynn', 'Fizz', 'Gwen', 'Janna', 'Jayce', 'Kayle', "Kha'Zix", 'LeBlanc', 'Lulu', 'Nasus', 'Rengar', 'Renekton',
      'Senna', 'Shaco', 'Syndra', 'Tristana', 'Twitch', 'Veigar', 'Warwick', 'Wukong', 'Xayah', 'Rakan', 'Zeri', 'Aphelios', 'Briar',
      'Camille', "Cho'Gath", 'Dr. Mundo', 'Tryndamere', 'Talon', 'Qiyana', 'Smolder', 'Neeko', 'Milio', 'Brand', 'Zyra', 'Hecarim'],
  4: ['Anivia', 'Zilean', 'Sion', 'Galio', 'Nunu & Willump', 'Lillia', 'Xerath', 'Maokai', 'Tahm Kench', 'Heimerdinger', 'Singed',
      'Shyvana', 'Cassiopeia', 'Ryze', 'Karthus', 'Rammus', 'Volibear', 'Nocturne', 'Poppy', 'Elise', 'Nidalee', 'Kennen', 'Swain',
      'Viktor', 'Vladimir', 'Shen', 'Gragas', 'Olaf', 'Sejuani', 'Zac', 'Kassadin', 'Malzahar', 'Mordekaiser', 'Lissandra', 'Ziggs'],
  5: ['Ivern', 'Skarner', 'Kled', 'Urgot', 'Taliyah', "Rek'Sai", 'Corki', 'Kindred', 'Quinn', 'Rumble', 'Yorick', 'Kalista', 'Bard',
      'Fiddlesticks', 'Trundle', 'Udyr', 'Taric', 'Illaoi', 'Rell', 'Nilah', 'Renata Glasc', 'Azir', 'Aurelion Sol', "Vel'Koz", "Kog'Maw",
      'Ornn', 'Gnar']
};
const TIERS = [null,
  { n: 'Eisen', pts: 10, e: '⬜', c: '#8a8f99' },
  { n: 'Bronze', pts: 30, e: '🟫', c: '#b8763e' },
  { n: 'Gold', pts: 60, e: '🟨', c: '#e8b84a' },
  { n: 'Diamant', pts: 85, e: '🟦', c: '#6fb3ff' },
  { n: 'Challenger', pts: 100, e: '🟪', c: '#c27bff' }];

const MODES = [
  { id: 'classic', icon: '🔎', name: 'Klassisch', desc: 'Errate den Champion. Nach jedem Tipp siehst du, welche Eigenschaften passen.' },
  { id: 'splash', icon: '🖼️', name: 'Splash-Art', desc: 'Ein winziger Ausschnitt der Splash-Art. Mit jedem falschen Tipp zoomt das Bild weiter heraus.' },
  { id: 'pixel', icon: '🟪', name: 'Pixel', desc: 'Ein verpixeltes Ladebild, das mit jedem Tipp schärfer wird.' },
  { id: 'ability', icon: '✨', name: 'Fähigkeit', desc: 'Zu wem gehört diese Fähigkeit? Bonus: Errate auch die Taste.' },
  { id: 'krill', icon: '🦐', name: 'LoL-Krillion', desc: '7 Aufgaben, je 25 Sekunden. Seltene Antworten bringen mehr Punkte. Nur ein Versuch pro Tag!' }
];

/* ---------- Hilfen ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayLabel(k) { const p = k.split('-'); return p[2] + '.' + p[1] + '.'; }
function yesterday(k) { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function sound(k) {
  try {
    const a = window.siteAudio, ctx = a && a.ctx, out = a && a.out;
    if (!ctx || !out || (typeof window.isSiteMuted === 'function' && window.isSiteMuted())) return;
    if (ctx.state === 'suspended') ctx.resume();
    const notes = k === 'win' ? [523, 659, 784, 1047] : k === 'bad' ? [220, 170] : [660];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.09;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
    });
  } catch (e) {}
}
function toast(t) { try { if (typeof window.showToast === 'function') window.showToast(t); } catch (e) {} }

/* ---------- Daten ---------- */
let V = '', CH = [], POOL = [], byId = {}, byNorm = {}, detailCache = {};
let st = null, root = null, view = 'hub', game = null, timer = null, loadErr = '';

function loadState() {
  try { st = JSON.parse(localStorage.getItem(SAVE)) || null; } catch (e) { st = null; }
  if (!st || typeof st !== 'object') st = {};
  st.days = st.days || {};
  st.streak = st.streak || {};
  st.stats = st.stats || {};
  const keys = Object.keys(st.days).sort();
  while (keys.length > 21) delete st.days[keys.shift()];
}
function saveState() { try { localStorage.setItem(SAVE, JSON.stringify(st)); } catch (e) {} }
function dayRec(mode, k) { k = k || today(); const d = st.days[k] = st.days[k] || {}; return d[mode] = d[mode] || { g: [], done: false }; }
function meta(name) {
  const m = (window.CH_META || {})[name];
  if (m) return m;
  const n = norm(name);
  const all = window.CH_META || {};
  for (const k in all) if (norm(k) === n) return all[k];
  return ['?', '?'];
}
function fame(name) { for (const t of [1, 2, 4, 5]) if (FAME[t].some(n => norm(n) === norm(name))) return t; return 3; }

async function loadData() {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE)); } catch (e) {}
  let raw = null;
  if (cached && cached.day === today() && cached.data) { V = cached.v; raw = cached.data; }
  else {
    const vers = await (await fetch(DD + '/api/versions.json')).json();
    V = vers[0];
    const js = await (await fetch(DD + '/cdn/' + V + '/data/de_DE/champion.json')).json();
    raw = {};
    Object.keys(js.data).forEach(id => {
      const c = js.data[id];
      raw[id] = { n: c.name, t: c.title, tags: c.tags, p: c.partype, r: c.stats && c.stats.attackrange, d: c.info && c.info.difficulty, img: c.image && c.image.full };
    });
    try { localStorage.setItem(CACHE, JSON.stringify({ day: today(), v: V, data: raw })); } catch (e) {}
  }
  CH = Object.keys(raw).sort().map(id => {
    const c = raw[id], m = meta(c.n);
    return { id: id, name: c.n, title: c.t || '', tags: c.tags || [], res: c.p && c.p.trim() ? c.p.trim() : 'Keine', range: (c.r || 0) > 325 ? 'Fernkampf' : 'Nahkampf',
      diff: c.d || 0, img: c.img || (id + '.png'), g: m[0], reg: m[1], fame: fame(c.n), nn: norm(c.n) };
  });
  byId = {}; byNorm = {};
  CH.forEach(c => { byId[c.id] = c; byNorm[c.nn] = c; byNorm[norm(c.id)] = byNorm[norm(c.id)] || c; });
  POOL = CH.filter(c => c.g !== '?' && c.reg !== '?');
}
async function detail(id) {
  if (detailCache[id]) return detailCache[id];
  const js = await (await fetch(DD + '/cdn/' + V + '/data/de_DE/champion/' + id + '.json')).json();
  return (detailCache[id] = js.data[id]);
}
const icon = c => DD + '/cdn/' + V + '/img/champion/' + c.img;
const splash = (c, n) => DD + '/cdn/img/champion/splash/' + c.id + '_' + (n || 0) + '.jpg';
const loadingImg = (c, n) => DD + '/cdn/img/champion/loading/' + c.id + '_' + (n || 0) + '.jpg';

function answerFor(mode, k) {
  const r = rng(hash((k || today()) + '|' + mode + '|arenadedication'));
  return POOL[Math.floor(r() * POOL.length)];
}

/* ---------- Belohnung fürs Katzenspiel ---------- */
function giveCoins(n) {
  n = Math.floor(n);
  if (n <= 0) return 0;
  try { localStorage.setItem(COIN_KEY, String((parseInt(localStorage.getItem(COIN_KEY), 10) || 0) + n)); } catch (e) {}
  return n;
}
const catUnlocked = () => { try { return localStorage.getItem('cat_mode_unlocked') === '1'; } catch (e) { return false; } };

function finishDaily(mode, won, extraCoins) {
  const k = today();
  const s = st.streak[mode] = st.streak[mode] || { cur: 0, best: 0, last: '' };
  if (won) {
    s.cur = s.last === yesterday(k) ? s.cur + 1 : (s.last === k ? s.cur : 1);
    s.last = k;
    s.best = Math.max(s.best, s.cur);
  }
  const t = st.stats[mode] = st.stats[mode] || { played: 0, won: 0 };
  t.played++; if (won) t.won++;
  const coins = giveCoins((won ? 25 : 5) + (extraCoins || 0));
  saveState();
  return coins;
}

/* ---------- Oberfläche ---------- */
function render() {
  if (!root) return;
  clearInterval(timer); timer = null;
  if (loadErr) { root.innerHTML = '<div class="qz-box qz-err">⚠ Die Champion-Daten von Riot konnten nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu.<br><small>' + esc(loadErr) + '</small></div>'; return; }
  if (!CH.length) { root.innerHTML = '<div class="qz-box">Lade Champions von Riot …</div>'; return; }
  if (view === 'hub') return renderHub();
  if (game && game.mode === 'krill') return renderKrill();
  return renderGuess();
}
function nextReset() {
  const n = new Date(); const m = new Date(n); m.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((m - n) / 1000));
  return Math.floor(s / 3600) + ' Std. ' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ' Min.';
}
function renderHub() {
  const k = today();
  let h = '<div class="qz-hub">';
  MODES.forEach(m => {
    const rec = (st.days[k] || {})[m.id];
    const s = st.streak[m.id];
    const cur = s && (s.last === k || s.last === yesterday(k)) ? s.cur : 0;
    let status = '<span class="qz-pill">Heute offen</span>';
    if (rec && rec.done) status = m.id === 'krill' ? '<span class="qz-pill ok">✓ ' + rec.lp + ' LP</span>'
      : (rec.won ? '<span class="qz-pill ok">✓ ' + rec.g.length + ' Versuch' + (rec.g.length === 1 ? '' : 'e') + '</span>' : '<span class="qz-pill">Aufgegeben</span>');
    else if (rec && rec.g.length) status = '<span class="qz-pill">Läuft · ' + rec.g.length + ' Tipps</span>';
    h += '<div class="qz-card"><div class="qz-card-ico">' + m.icon + '</div><div class="qz-card-main"><b>' + m.name + '</b><small>' + m.desc + '</small>' +
      '<div class="qz-pills">' + status + (cur ? '<span class="qz-pill fire">🔥 ' + cur + ' Tage</span>' : '') + '</div></div>' +
      '<div class="qz-card-btns"><button class="qz-btn gold" data-q="play" data-m="' + m.id + '">' + (rec && rec.done ? 'Ansehen' : 'Spielen') + '</button>' +
      '<button class="qz-btn" data-q="practice" data-m="' + m.id + '">Üben</button></div></div>';
  });
  h += '</div><div class="qz-foot">Alle bekommen jeden Tag dieselben Rätsel. Neue Rätsel in ' + nextReset() + '. ' +
    '<button class="qz-link" data-q="shareall">📋 Heutige Ergebnisse kopieren</button></div>' +
    (catUnlocked() ? '<div class="qz-foot">🐱 Jedes gelöste Tagesrätsel bringt Katzentaler für Yuumis Fischfabrik.</div>' : '');
  root.innerHTML = h;
}

/* ---------- Ratemodi (Klassisch, Splash, Pixel, Fähigkeit) ---------- */
async function startGame(mode, practice) {
  const k = today();
  const ans = practice ? POOL[Math.floor(Math.random() * POOL.length)] : answerFor(mode, k);
  const rec = practice ? { g: [], done: false } : dayRec(mode, k);
  game = { mode: mode, practice: practice, ans: ans, rec: rec, r: rng(hash(k + mode + ans.id + (practice ? Math.random() : ''))) };
  game.fx = 0.25 + game.r() * 0.5; game.fy = 0.2 + game.r() * 0.45;
  view = 'game';
  if (mode === 'krill') { startKrill(practice); return; }
  if (mode === 'ability') {
    root.innerHTML = '<div class="qz-box">Lade Fähigkeit …</div>';
    try {
      const d = await detail(ans.id);
      const idx = Math.floor(rng(hash(k + 'abil' + ans.id + (practice ? Math.random() : '')))() * 5);
      game.key = ['Q', 'W', 'E', 'R', 'Passiv'][idx];
      if (idx < 4) { game.spell = d.spells[idx].name; game.spellImg = DD + '/cdn/' + V + '/img/spell/' + d.spells[idx].image.full; }
      else { game.spell = d.passive.name; game.spellImg = DD + '/cdn/' + V + '/img/passive/' + d.passive.image.full; }
      game.rot = [0, 90, 180, 270][Math.floor(game.r() * 4)];
    } catch (e) { root.innerHTML = '<div class="qz-box qz-err">⚠ Fähigkeit konnte nicht geladen werden.</div>'; return; }
  }
  render();
}
function cmp(a, b) {
  const row = [];
  row.push({ l: 'Geschlecht', v: GENDER_DE[a.g] || '?', s: a.g === b.g ? 'g' : 'r' });
  const ta = a.tags.map(t => TAG_DE[t] || t), same = a.tags.filter(t => b.tags.includes(t)).length;
  row.push({ l: 'Klasse', v: ta.join(', '), s: same === a.tags.length && same === b.tags.length ? 'g' : same ? 'o' : 'r' });
  row.push({ l: 'Region', v: a.reg, s: a.reg === b.reg ? 'g' : 'r' });
  row.push({ l: 'Ressource', v: a.res, s: a.res === b.res ? 'g' : 'r' });
  row.push({ l: 'Reichweite', v: a.range, s: a.range === b.range ? 'g' : 'r' });
  row.push({ l: 'Schwierigkeit', v: a.diff + (a.diff < b.diff ? ' ↑' : a.diff > b.diff ? ' ↓' : ''), s: a.diff === b.diff ? 'g' : Math.abs(a.diff - b.diff) <= 1 ? 'o' : 'r' });
  return row;
}
function renderGuess() {
  const g = game, m = MODES.find(x => x.id === g.mode), rec = g.rec, ans = g.ans;
  const won = rec.done && rec.won;
  const wrong = rec.g.filter(id => id !== ans.id).length;
  let h = '<div class="qz-top"><button class="qz-btn" data-q="hub">← Übersicht</button><b>' + m.icon + ' ' + m.name + (g.practice ? ' · Üben' : ' · ' + dayLabel(today())) + '</b></div>';
  if (g.mode === 'splash') {
    const z = rec.done ? 1 : Math.max(1.15, 6 - wrong * 0.75);
    h += '<div class="qz-pic splash"><img src="' + splash(ans) + '" alt="Ausschnitt" style="transform:scale(' + z + ');transform-origin:' + (g.fx * 100) + '% ' + (g.fy * 100) + '%"></div>';
  } else if (g.mode === 'pixel') {
    h += '<div class="qz-pic pixel"><canvas id="qz-cv" width="308" height="560"></canvas></div>';
  } else if (g.mode === 'ability') {
    h += '<div class="qz-pic ability"><img src="' + g.spellImg + '" alt="Fähigkeit" style="transform:rotate(' + (rec.done || wrong >= 3 ? 0 : g.rot) + 'deg);filter:' + (rec.done || wrong >= 2 ? 'none' : 'grayscale(1)') + '"></div>' +
      '<div class="qz-hint">' + (wrong >= 2 || rec.done ? '' : 'Tipp: Nach 2 Fehlversuchen wird das Symbol bunt, nach 3 richtig herum gedreht. ') +
      (wrong >= 5 || rec.done ? 'Fähigkeit: <b>' + esc(g.spell) + '</b>' : 'Nach 5 Fehlversuchen verraten wir den Namen der Fähigkeit.') + '</div>';
  } else {
    h += '<div class="qz-hint">Gesucht ist ein Champion. Grün = passt genau, Orange = teilweise bzw. knapp daneben, ↑↓ = höher oder niedriger.</div>';
  }
  if (!rec.done) {
    h += '<div class="qz-input"><input id="qz-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Champion eingeben …" aria-label="Champion eingeben"><div class="qz-sug" id="qz-sug"></div></div>' +
      '<div class="qz-row"><span class="qz-muted">' + rec.g.length + ' Tipp' + (rec.g.length === 1 ? '' : 's') + '</span>' + (rec.g.length >= 3 ? '<button class="qz-link" data-q="giveup">Aufgeben</button>' : '') + '</div>';
  } else {
    h += '<div class="qz-win ' + (won ? '' : 'lost') + '"><img src="' + icon(ans) + '" alt=""><div><b>' + (won ? 'Richtig! ' : 'Die Lösung war ') + esc(ans.name) + '</b><small>' + esc(ans.title) + '</small>' +
      (won ? '<small>Geschafft in ' + rec.g.length + ' Versuch' + (rec.g.length === 1 ? '' : 'en') + (rec.coins ? ' · 🐱 +' + rec.coins + ' Katzentaler' : '') + '</small>' : '') + '</div></div>';
    if (g.mode === 'ability' && won) {
      if (!rec.key) h += '<div class="qz-hint">Bonus: Auf welcher Taste liegt <b>' + esc(g.spell) + '</b>?</div><div class="qz-keys">' + ['Passiv', 'Q', 'W', 'E', 'R'].map(k => '<button class="qz-btn" data-q="key" data-k="' + k + '">' + k + '</button>').join('') + '</div>';
      else h += '<div class="qz-hint">' + (rec.key === g.key ? '✅ Richtig, es ist ' + g.key + '!' : '❌ Leider falsch – es ist ' + g.key + '.') + ' (' + esc(g.spell) + ')</div>';
    }
    if (g.mode === 'splash' || g.mode === 'pixel') h += '';
    h += '<div class="qz-row"><button class="qz-btn gold" data-q="share">📋 Ergebnis kopieren</button>' + (g.practice ? '<button class="qz-btn" data-q="practice" data-m="' + g.mode + '">Nochmal üben</button>' : '') + '</div>';
  }
  // Liste der Tipps
  if (g.mode === 'classic') {
    h += '<div class="qz-table"><div class="qz-th"><span>Champion</span><span>Geschlecht</span><span>Klasse</span><span>Region</span><span>Ressource</span><span>Reichweite</span><span>Schwierigk.</span></div>' +
      rec.g.slice().reverse().map(id => { const c = byId[id]; if (!c) return ''; return '<div class="qz-tr"><span class="qz-c"><img src="' + icon(c) + '" alt="" title="' + esc(c.name) + '"></span>' +
        cmp(c, ans).map(x => '<span class="qz-cell ' + x.s + '" title="' + x.l + '">' + esc(x.v) + '</span>').join('') + '</div>'; }).join('') + '</div>';
  } else {
    h += '<div class="qz-guesses">' + rec.g.slice().reverse().map(id => { const c = byId[id]; if (!c) return ''; return '<span class="qz-gs ' + (id === ans.id ? 'g' : 'r') + '"><img src="' + icon(c) + '" alt="">' + esc(c.name) + '</span>'; }).join('') + '</div>';
  }
  root.innerHTML = h;
  if (g.mode === 'pixel') drawPixel();
  const inp = $('qz-in');
  if (inp) { inp.addEventListener('input', suggest); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = document.querySelector('#qz-sug [data-id]'); if (f) guess(f.getAttribute('data-id')); } }); if (window.innerWidth > 760) inp.focus(); }
}
function drawPixel() {
  const cv = $('qz-cv'); if (!cv) return;
  const rec = game.rec, wrong = rec.g.filter(id => id !== game.ans.id).length;
  const steps = [56, 40, 28, 20, 14, 10, 7, 5, 3];
  const px = rec.done ? 1 : steps[Math.min(steps.length - 1, wrong)];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const ctx = cv.getContext('2d');
    const w = Math.max(1, Math.ceil(308 / px)), h = Math.max(1, Math.ceil(560 / px));
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    tmp.getContext('2d').drawImage(img, 0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 308, 560);
    ctx.drawImage(tmp, 0, 0, w, h, 0, 0, 308, 560);
  };
  img.onerror = () => { const ctx = cv.getContext('2d'); ctx.fillStyle = '#222'; ctx.fillRect(0, 0, 308, 560); };
  img.src = loadingImg(game.ans);
}
function suggest() {
  const inp = $('qz-in'), box = $('qz-sug'); if (!inp || !box) return;
  const q = norm(inp.value);
  if (!q) { box.innerHTML = ''; return; }
  const used = game.mode === 'krill' ? game.used : game.rec.g;
  const list = CH.filter(c => !used.includes(c.id) && (c.nn.startsWith(q) || c.nn.includes(q)))
    .sort((a, b) => (b.nn.startsWith(q) - a.nn.startsWith(q)) || a.name.localeCompare(b.name)).slice(0, 7);
  box.innerHTML = list.map(c => '<button data-q="pick" data-id="' + c.id + '"><img src="' + icon(c) + '" alt="">' + esc(c.name) + '</button>').join('') ||
    '<div class="qz-muted" style="padding:8px 10px">Kein Champion gefunden</div>';
}
function guess(id) {
  if (game.mode === 'krill') return krillAnswer(id);
  const rec = game.rec;
  if (rec.done || rec.g.includes(id) || !byId[id]) return;
  rec.g.push(id);
  if (id === game.ans.id) {
    rec.done = true; rec.won = true;
    sound('win');
    if (!game.practice) rec.coins = finishDaily(game.mode, true, Math.max(0, 20 - (rec.g.length - 1) * 3));
  } else sound('bad');
  if (!game.practice) saveState();
  render();
}
function shareText(mode, k) {
  const rec = (st.days[k] || {})[mode]; if (!rec || !rec.done) return '';
  const m = MODES.find(x => x.id === mode);
  if (mode === 'krill') return m.icon + ' ' + m.name + ' ' + dayLabel(k) + ': ' + rec.lp + ' LP ' + rec.a.map(a => a.t ? TIERS[a.t].e : '⬛').join('');
  if (!rec.won) return m.icon + ' ' + m.name + ' ' + dayLabel(k) + ': aufgegeben 🏳️';
  let line = m.icon + ' ' + m.name + ' ' + dayLabel(k) + ': ' + rec.g.length + ' Versuch' + (rec.g.length === 1 ? '' : 'e');
  if (mode === 'classic') {
    const ans = answerFor('classic', k);
    line += '\n' + rec.g.map(id => byId[id] ? cmp(byId[id], ans).map(x => x.s === 'g' ? '🟩' : x.s === 'o' ? '🟧' : '🟥').join('') : '').join('\n');
  } else line += ' ' + rec.g.map((id, i) => i === rec.g.length - 1 ? '🟩' : '🟥').join('');
  return line;
}
function copy(text) {
  const done = () => toast('📋 In die Zwischenablage kopiert');
  try { navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text)); } catch (e) { fallbackCopy(text); }
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast('📋 In die Zwischenablage kopiert'); } catch (e) {}
  ta.remove();
}

/* ---------- LoL-Krillion ---------- */
function categories(r) {
  const out = [];
  const add = (type, text, test) => { const ok = POOL.filter(test); if (ok.length >= 4 && ok.length <= 75) out.push({ type: type, text: text, test: test, n: ok.length }); };
  const regions = [...new Set(POOL.map(c => c.reg))].filter(x => x !== 'Ohne Region');
  regions.forEach(R => add('reg', 'Ein Champion aus ' + R, c => c.reg === R));
  Object.keys(TAG_DE).forEach(T => add('tag', 'Ein Champion mit der Klasse ' + TAG_DE[T], c => c.tags.includes(T)));
  regions.forEach(R => { add('regw', 'Eine Championin aus ' + R, c => c.reg === R && c.g === 'W'); add('regm', 'Ein männlicher Champion aus ' + R, c => c.reg === R && c.g === 'M'); });
  [...new Set(POOL.map(c => c.res))].filter(x => x !== 'Mana').forEach(X => add('res', 'Ein Champion, der „' + X + '“ statt Mana nutzt', c => c.res === X));
  Object.keys(TAG_DE).forEach(T => add('fern', 'Ein ' + TAG_DE[T] + ' mit Fernkampf-Angriffen', c => c.tags.includes(T) && c.range === 'Fernkampf'));
  Object.keys(TAG_DE).forEach(T => add('nah', 'Ein ' + TAG_DE[T] + ' mit Nahkampf-Angriffen', c => c.tags.includes(T) && c.range === 'Nahkampf'));
  'ABCDEGHKLMNRSTVXYZ'.split('').forEach(L => add('abc', 'Ein Champion, dessen Name mit „' + L + '“ beginnt', c => c.name.toUpperCase().startsWith(L)));
  add('sym', 'Ein Champion mit Apostroph, Punkt, Leerzeichen oder „&“ im Namen', c => /[ '.&]/.test(c.name));
  add('short', 'Ein Champion mit höchstens 4 Buchstaben im Namen', c => c.name.replace(/[^A-Za-zÄÖÜäöüß]/g, '').length <= 4);
  add('long', 'Ein Champion mit mindestens 9 Buchstaben im Namen', c => c.name.replace(/[^A-Za-zÄÖÜäöüß]/g, '').length >= 9);
  add('hard', 'Ein Champion mit Schwierigkeit 8 oder höher (laut Riot)', c => c.diff >= 8);
  add('easy', 'Ein Champion mit Schwierigkeit 3 oder niedriger (laut Riot)', c => c.diff > 0 && c.diff <= 3);
  add('a', 'Ein Champion mit mindestens zwei „a“ im Namen', c => (c.name.toLowerCase().match(/a/g) || []).length >= 2);
  const stop = new Set(['der', 'die', 'das', 'des', 'den', 'dem', 'von', 'vom', 'aus', 'und', 'ein', 'eine', 'einer', 'eines', 'the']);
  const words = {};
  POOL.forEach(c => new Set(c.title.toLowerCase().split(/[^a-zäöüß]+/).filter(w => w.length >= 5 && !stop.has(w))).forEach(w => { words[w] = (words[w] || 0) + 1; }));
  Object.keys(words).filter(w => words[w] >= 4).forEach(w => add('title', 'Ein Champion, dessen Titel das Wort „' + w.charAt(0).toUpperCase() + w.slice(1) + '“ enthält', c => c.title.toLowerCase().split(/[^a-zäöüß]+/).includes(w)));
  shuffle(out, r);
  const pick = [], types = {};
  out.forEach(q => { if (pick.length < 7 && !types[q.type]) { types[q.type] = 1; pick.push(q); } });
  out.forEach(q => { if (pick.length < 7 && !pick.includes(q)) pick.push(q); });
  return pick;
}
function startKrill(practice) {
  const k = today();
  const r = rng(hash((practice ? 'p' + Math.random() : k) + '|krill'));
  game.qs = categories(r);
  game.used = [];
  game.i = 0;
  if (!practice) {
    const rec = game.rec;
    rec.a = rec.a || [];
    game.used = rec.a.filter(a => a.id).map(a => a.id);
    game.i = rec.a.length;
    if (rec.started && !rec.done && game.i < 7) {
      // Seite wurde mitten in einer Aufgabe verlassen: diese Aufgabe zählt als verpasst
      if (rec.open) { rec.a.push({ id: '', t: 0 }); game.i++; rec.open = false; saveState(); }
    }
  } else game.rec = { a: [], g: [], done: false };
  game.phase = game.rec.done ? 'end' : (game.i > 0 ? 'q' : 'intro');
  if (game.i >= 7 && !game.rec.done) endKrill();
  render();
}
function renderKrill() {
  const g = game, rec = g.rec;
  let h = '<div class="qz-top"><button class="qz-btn" data-q="hub">← Übersicht</button><b>🦐 LoL-Krillion' + (g.practice ? ' · Üben' : ' · ' + dayLabel(today())) + '</b></div>';
  if (g.phase === 'intro') {
    h += '<div class="qz-box"><p>Du bekommst <b>7 Aufgaben</b> mit je <b>25 Sekunden</b>. Nenne zu jeder Aufgabe einen passenden Champion. Je <b>seltener</b> deine Antwort, desto mehr Punkte:</p>' +
      '<div class="qz-tiers">' + TIERS.slice(1).map(t => '<span style="--tc:' + t.c + '">' + t.e + ' ' + t.n + ' · ' + t.pts + '</span>').join('') + '</div>' +
      '<p class="qz-muted">Falsche Antworten kosten nur Zeit – du kannst es nochmal versuchen. Jeder Champion zählt nur einmal pro Runde. Maximum: 700 LP.</p>' +
      (g.practice ? '' : '<p class="qz-muted">⚠ Nur ein Versuch pro Tag. Wenn du die Seite während einer Aufgabe verlässt, zählt sie als verpasst.</p>') +
      '<button class="qz-btn gold big" data-q="kgo">Los geht’s!</button></div>';
  } else if (g.phase === 'q' || g.phase === 'res') {
    const q = g.qs[g.i];
    h += '<div class="qz-kq"><div class="qz-kn">Aufgabe ' + (g.i + 1) + ' / 7 · ' + rec.a.reduce((s, a) => s + (a.t ? TIERS[a.t].pts : 0), 0) + ' LP</div>' +
      '<div class="qz-kt">' + esc(q.text) + '</div><div class="qz-bar"><i id="qz-bar"></i></div></div>';
    if (g.phase === 'q') h += '<div class="qz-input"><input id="qz-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Champion eingeben …" aria-label="Champion eingeben"><div class="qz-sug" id="qz-sug"></div></div><div class="qz-msg" id="qz-msg"></div>';
    else {
      const a = rec.a[rec.a.length - 1], c = byId[a.id];
      h += a.t ? '<div class="qz-kres" style="--tc:' + TIERS[a.t].c + '"><img src="' + icon(c) + '" alt=""><div><b>' + esc(c.name) + '</b><span>' + TIERS[a.t].e + ' ' + TIERS[a.t].n + ' · +' + TIERS[a.t].pts + ' LP</span></div></div>'
        : '<div class="qz-kres miss"><div><b>⏰ Zeit abgelaufen</b><span>0 LP</span></div></div>';
      h += '<button class="qz-btn gold" data-q="knext">' + (g.i >= 6 ? 'Ergebnis ansehen' : 'Nächste Aufgabe →') + '</button>';
    }
  } else {
    const lp = rec.a.reduce((s, a) => s + (a.t ? TIERS[a.t].pts : 0), 0);
    h += '<div class="qz-box center"><div class="qz-big">' + lp + ' <small>LP</small></div><div class="qz-emo">' + rec.a.map(a => a.t ? TIERS[a.t].e : '⬛').join('') + '</div>' +
      (rec.coins ? '<div class="qz-muted">🐱 +' + rec.coins + ' Katzentaler fürs Katzenspiel</div>' : '') + '</div>';
    h += '<div class="qz-list">' + g.qs.map((q, i) => {
      const a = rec.a[i] || {}, c = byId[a.id];
      const best = POOL.filter(q.test).sort((x, y) => y.fame - x.fame || x.name.localeCompare(y.name));
      const top = best.filter(x => x.fame === best[0].fame).slice(0, 3).map(x => x.name).join(', ');
      return '<div class="qz-li"><div class="qz-lq">' + (i + 1) + '. ' + esc(q.text) + '</div><div class="qz-la">' + (c ? TIERS[a.t].e + ' <b>' + esc(c.name) + '</b> · ' + TIERS[a.t].pts + ' LP' : '⬛ verpasst') +
        '</div><div class="qz-muted">Seltenste Antworten: ' + esc(top) + ' · ' + best.length + ' Champions hätten gepasst</div></div>';
    }).join('') + '</div>';
    h += '<div class="qz-row"><button class="qz-btn gold" data-q="share">📋 Ergebnis kopieren</button>' + (g.practice ? '<button class="qz-btn" data-q="practice" data-m="krill">Nochmal üben</button>' : '') + '</div>';
  }
  root.innerHTML = h;
  if (g.phase === 'q') {
    const inp = $('qz-in');
    inp.addEventListener('input', suggest);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = document.querySelector('#qz-sug [data-id]'); if (f) krillAnswer(f.getAttribute('data-id')); } });
    inp.focus();
    runTimer();
  }
}
function runTimer() {
  clearInterval(timer);
  const g = game;
  if (!g.qEnd) g.qEnd = Date.now() + 25000;
  const tick = () => {
    const left = g.qEnd - Date.now(), bar = $('qz-bar');
    if (bar) { bar.style.width = Math.max(0, left / 250) + '%'; bar.classList.toggle('low', left < 7000); }
    if (left <= 0) { clearInterval(timer); timer = null; krillRecord('', 0); }
  };
  tick();
  timer = setInterval(tick, 100);
}
function krillAnswer(id) {
  const g = game, q = g.qs[g.i], c = byId[id];
  if (!c || g.phase !== 'q') return;
  const msg = $('qz-msg'), inp = $('qz-in');
  if (g.used.includes(id)) { if (msg) msg.textContent = '⚠ ' + c.name + ' hast du in dieser Runde schon benutzt.'; return; }
  if (!q.test(c) || c.g === '?' || c.reg === '?') {
    if (msg) { msg.textContent = '❌ ' + c.name + ' passt nicht. Versuch es nochmal!'; msg.classList.remove('shake'); void msg.offsetWidth; msg.classList.add('shake'); }
    if (inp) { inp.value = ''; inp.focus(); }
    const sug = $('qz-sug'); if (sug) sug.innerHTML = '';
    sound('bad');
    return;
  }
  krillRecord(id, c.fame);
}
function krillRecord(id, tier) {
  const g = game, rec = g.rec;
  clearInterval(timer); timer = null;
  if (g.phase !== 'q') return;
  rec.a.push({ id: id, t: tier });
  rec.open = false;
  if (id) g.used.push(id);
  g.phase = 'res';
  g.qEnd = 0;
  sound(tier >= 4 ? 'win' : 'click');
  if (!g.practice) saveState();
  render();
}
function nextKrill() {
  const g = game;
  g.i++;
  if (g.i >= 7) { endKrill(); render(); return; }
  g.phase = 'q';
  if (!g.practice) { g.rec.open = true; g.rec.started = true; saveState(); }
  render();
}
function endKrill() {
  const g = game, rec = g.rec;
  g.phase = 'end';
  rec.done = true;
  rec.lp = rec.a.reduce((s, a) => s + (a.t ? TIERS[a.t].pts : 0), 0);
  if (!g.practice) { rec.coins = finishDaily('krill', rec.lp > 0, Math.floor(rec.lp / 10) - 25); saveState(); }
}

/* ---------- Klicks ---------- */
function onClick(e) {
  const b = e.target.closest('[data-q]');
  if (!b || !root.contains(b)) return;
  const a = b.getAttribute('data-q');
  if (a === 'hub') { game = null; view = 'hub'; render(); }
  else if (a === 'play') startGame(b.getAttribute('data-m'), false);
  else if (a === 'practice') startGame(b.getAttribute('data-m'), true);
  else if (a === 'pick') guess(b.getAttribute('data-id'));
  else if (a === 'giveup') {
    if (!confirm('Aufgeben und die Lösung anzeigen?')) return;
    game.rec.done = true; game.rec.won = false;
    if (!game.practice) finishDaily(game.mode, false);
    render();
  } else if (a === 'key') { game.rec.key = b.getAttribute('data-k'); if (game.rec.key === game.key && !game.practice) game.rec.coins = (game.rec.coins || 0) + giveCoins(10); saveState(); render(); }
  else if (a === 'share') copy(game.practice ? 'Übungsrunde 🙂' : shareText(game.mode, today()) + '\narenadedication.de');
  else if (a === 'shareall') {
    const t = MODES.map(m => shareText(m.id, today())).filter(Boolean).join('\n\n');
    if (!t) toast('Du hast heute noch kein Rätsel gelöst.'); else copy('🧩 Rätsel vom ' + dayLabel(today()) + '\n\n' + t + '\n\narenadedication.de');
  } else if (a === 'kgo') { if (!game.practice) { game.rec.started = true; game.rec.open = true; saveState(); } game.phase = 'q'; render(); }
  else if (a === 'knext') nextKrill();
}

/* ---------- Öffentliche Schnittstelle ---------- */
let inited = false;
async function init(el) {
  root = el;
  if (inited) { render(); return; }
  inited = true;
  loadState();
  root.addEventListener('click', onClick);
  render();
  try { await loadData(); } catch (e) { loadErr = String(e && e.message || e); }
  render();
}
function show() { if (root && inited && view === 'hub') render(); }
function hide() { if (game && game.mode === 'krill' && game.phase === 'q') { /* Timer läuft weiter, Aufgabe zählt beim Wiederkommen */ } }

const css = document.createElement('style');
css.textContent = `
#quiz-root{max-width:900px;margin:0 auto}
.qz-hub{display:grid;gap:12px}
.qz-card{display:grid;grid-template-columns:54px 1fr auto;gap:14px;align-items:center;padding:14px;border-radius:var(--radius);background:var(--surface);border:1px solid var(--line)}
.qz-card-ico{width:54px;height:54px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:1.8rem;background:var(--surface-2)}
.qz-card-main b{display:block;color:var(--gold-2);font-size:1.02rem}
.qz-card-main small{display:block;color:var(--muted);font-size:.84rem;line-height:1.4;margin-top:2px}
.qz-card-btns{display:flex;flex-direction:column;gap:6px}
.qz-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.qz-pill{font-size:.74rem;padding:3px 9px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
.qz-pill.ok{border-color:var(--green);color:#9be29e}
.qz-pill.fire{border-color:var(--orange);color:#ffc08a}
.qz-btn{font:inherit;font-size:.86rem;font-weight:700;padding:8px 14px;border-radius:12px;border:1px solid var(--line-strong);background:var(--surface-2);color:var(--text);cursor:pointer;white-space:nowrap}
.qz-btn:hover{border-color:var(--gold)}
.qz-btn.gold{background:linear-gradient(180deg,#e2c789,#b8964f);color:#1a1208;border-color:#e2c789}
.qz-btn.big{font-size:1rem;padding:12px 26px}
.qz-link{font:inherit;background:none;border:0;color:var(--gold-2);text-decoration:underline;cursor:pointer;padding:0}
.qz-foot{margin-top:14px;color:var(--muted);font-size:.86rem;text-align:center;line-height:1.6}
.qz-box{padding:18px;border-radius:var(--radius);background:var(--surface);border:1px solid var(--line);color:var(--text);line-height:1.55}
.qz-box.center{text-align:center}
.qz-err{border-color:var(--danger)}
.qz-top{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.qz-top b{color:var(--gold-2);font-size:1.05rem}
.qz-pic{position:relative;margin:0 auto 14px;border-radius:var(--radius);overflow:hidden;border:1px solid var(--line-strong);background:#000}
.qz-pic.splash{width:100%;max-width:640px;aspect-ratio:1215/717}
.qz-pic.splash img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s ease}
.qz-pic.pixel{width:min(240px,60vw);aspect-ratio:308/560}
.qz-pic.pixel canvas{width:100%;height:100%;display:block;image-rendering:pixelated}
.qz-pic.ability{width:128px;height:128px;border-radius:22px}
.qz-pic.ability img{width:100%;height:100%;display:block;transition:transform .4s,filter .4s}
.qz-hint{color:var(--muted);font-size:.88rem;text-align:center;margin:0 0 12px;line-height:1.5}
.qz-hint b{color:var(--gold-2)}
.qz-input{position:relative;max-width:460px;margin:0 auto}
.qz-input input{width:100%;box-sizing:border-box;font:inherit;font-size:1rem;padding:12px 14px;border-radius:14px;border:1px solid var(--line-strong);background:rgba(0,0,0,.35);color:var(--text);outline:none}
.qz-input input:focus{border-color:var(--gold)}
.qz-sug{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:20;background:#15121f;border:1px solid var(--line-strong);border-radius:14px;overflow:hidden;box-shadow:var(--shadow)}
.qz-sug:empty{display:none}
.qz-sug button{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;font:inherit;color:var(--text);background:none;border:0;border-bottom:1px solid var(--line);cursor:pointer;text-align:left}
.qz-sug button:hover,.qz-sug button:first-child{background:var(--surface-2)}
.qz-sug img{width:30px;height:30px;border-radius:8px}
.qz-row{display:flex;justify-content:center;align-items:center;gap:12px;flex-wrap:wrap;margin:12px 0}
.qz-muted{color:var(--muted);font-size:.84rem}
.qz-win{display:flex;align-items:center;gap:14px;max-width:460px;margin:0 auto 6px;padding:12px 14px;border-radius:var(--radius);border:1px solid var(--green);background:rgba(76,175,80,.1)}
.qz-win.lost{border-color:var(--danger);background:rgba(224,118,107,.08)}
.qz-win img{width:64px;height:64px;border-radius:14px}
.qz-win b{display:block;color:var(--text);font-size:1.05rem}
.qz-win small{display:block;color:var(--muted);font-size:.82rem;margin-top:2px}
.qz-keys{display:flex;justify-content:center;gap:8px;margin-bottom:8px}
.qz-table{margin-top:16px;overflow-x:auto;-webkit-overflow-scrolling:touch}
.qz-th,.qz-tr{display:grid;grid-template-columns:46px repeat(6,minmax(66px,1fr));gap:4px;min-width:470px}
.qz-th span{font-size:.7rem;color:var(--muted);text-align:center;padding:4px 0;border-bottom:1px solid var(--line)}
.qz-tr{margin-top:5px;animation:qzin .35s ease-out}
.qz-c img{width:46px;height:46px;border-radius:10px;display:block}
.qz-cell{display:flex;align-items:center;justify-content:center;text-align:center;font-size:.74rem;font-weight:700;padding:4px;border-radius:10px;min-height:44px;line-height:1.2;color:#fff}
.qz-cell.g{background:#2f8a3a}.qz-cell.o{background:#c27a1e}.qz-cell.r{background:#8a2f2f}
@keyframes qzin{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
.qz-guesses{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:12px}
.qz-gs{display:inline-flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:999px;font-size:.8rem;border:1px solid}
.qz-gs img{width:24px;height:24px;border-radius:50%}
.qz-gs.r{border-color:rgba(224,118,107,.5);color:#f0b0a8}.qz-gs.g{border-color:var(--green);color:#9be29e}
.qz-tiers{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.qz-tiers span{font-size:.8rem;padding:4px 10px;border-radius:999px;border:1px solid var(--tc);color:var(--text)}
.qz-kq{text-align:center;margin-bottom:12px}
.qz-kn{color:var(--muted);font-size:.84rem}
.qz-kt{font-size:1.25rem;font-weight:800;color:var(--gold-2);margin:8px 0 12px;line-height:1.35}
.qz-bar{height:8px;border-radius:999px;background:var(--surface-2);overflow:hidden;max-width:460px;margin:0 auto}
.qz-bar i{display:block;height:100%;width:100%;background:var(--gold);transition:width .1s linear}
.qz-bar i.low{background:var(--danger)}
.qz-msg{text-align:center;min-height:1.4em;margin-top:10px;color:#f0b0a8;font-size:.9rem}
.qz-msg.shake{animation:qzshake .35s}
@keyframes qzshake{0%,100%{transform:none}25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
.qz-kres{display:flex;align-items:center;justify-content:center;gap:14px;max-width:420px;margin:0 auto 14px;padding:14px;border-radius:var(--radius);border:2px solid var(--tc);background:var(--surface);animation:qzin .35s ease-out}
.qz-kres.miss{--tc:var(--danger)}
.qz-kres img{width:60px;height:60px;border-radius:12px}
.qz-kres b{display:block;font-size:1.1rem;color:var(--text)}
.qz-kres span{color:var(--tc);font-weight:800}
.qz-kq + .qz-kres + .qz-btn,.qz-kres + .qz-btn{display:block;margin:0 auto}
.qz-big{font-size:3rem;font-weight:900;color:var(--gold-2)}
.qz-big small{font-size:1rem;color:var(--muted)}
.qz-emo{font-size:1.6rem;letter-spacing:4px;margin:6px 0}
.qz-list{display:grid;gap:8px;margin-top:12px}
.qz-li{padding:10px 12px;border-radius:12px;background:var(--surface);border:1px solid var(--line)}
.qz-lq{color:var(--gold-2);font-weight:700;font-size:.9rem}
.qz-la{margin:3px 0;font-size:.9rem}
@media(max-width:600px){.qz-card{grid-template-columns:44px 1fr}.qz-card-ico{width:44px;height:44px;font-size:1.5rem}.qz-card-btns{grid-column:1/-1;flex-direction:row}.qz-card-btns .qz-btn{flex:1}.qz-kt{font-size:1.1rem}}
`;
document.head.appendChild(css);

window.LolQuiz = { init: init, show: show, hide: hide, _dbg: { get st() { return st; }, get game() { return game; }, get CH() { return CH; }, answerFor: answerFor, categories: categories } };
})();
