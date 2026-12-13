/* ============================================================
   catgame.js – „Yuumis Fischfabrik“ (Idle-Clicker im Cookie-Clicker-Stil)
   Wird vom Katzen-Modus in index.html nachgeladen.
   Speicherstand: localStorage ("catclicker_save_v1")
   ============================================================ */
(function () {
'use strict';
if (window.CatGame) return;

const SAVE_KEY = 'catclicker_save_v1';
const GROWTH = 1.15;

/* ================================================================
   HILFSFUNKTIONEN
   ================================================================ */
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
function loc(n, minD, maxD) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: minD, maximumFractionDigits: maxD });
}
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1e6) return loc(Math.floor(n + 1e-9), 0, 0);
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUF.length) return n.toExponential(2).replace('.', ',').replace('e+', 'e');
  const v = n / Math.pow(10, tier * 3);
  return loc(v, 0, v < 10 ? 3 : v < 100 ? 2 : 1) + ' ' + SUF[tier];
}
function fmtRate(n) {
  if (n < 1000) return loc(n, n === 0 ? 0 : 1, 1);
  return fmt(n);
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  if (d > 0) return d + ' Tg. ' + h + ' Std.';
  if (h > 0) return h + ' Std. ' + m + ' Min.';
  if (m > 0) return m + ' Min. ' + s + ' Sek.';
  return s + ' Sek.';
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ================================================================
   DATEN
   ================================================================ */

// ---- Gebäude (Produzenten) ----
const B = [
  { name: 'Wollknäuel',        plural: 'Wollknäuel',         icon: '🧶', base: 15,     cps: 0.1,    desc: 'Rollt von allein los und bringt Fische ins Rollen.' },
  { name: 'Kratzbaum',         plural: 'Kratzbäume',         icon: '🌲', base: 100,    cps: 1,      desc: 'Hier treffen sich Katzen – und ihre Beute.' },
  { name: 'Mäusefänger',       plural: 'Mäusefänger',        icon: '🐭', base: 1100,   cps: 8,      desc: 'Kleine Jäger mit großem Appetit.' },
  { name: 'Fischteich',        plural: 'Fischteiche',        icon: '🎣', base: 12000,  cps: 47,     desc: 'Ein ganzer Teich voller Nachschub.' },
  { name: 'Katzencafé',        plural: 'Katzencafés',        icon: '☕', base: 130000, cps: 260,    desc: 'Gäste zahlen mit Fisch statt mit Geld.' },
  { name: 'Sardinenfabrik',    plural: 'Sardinenfabriken',   icon: '🏭', base: 1.4e6,  cps: 1400,   desc: 'Dosen, Dosen und noch mehr Dosen.' },
  { name: 'Katzentempel',      plural: 'Katzentempel',       icon: '⛩️', base: 2e7,    cps: 7800,   desc: 'Hier wird der Große Fisch angebetet.' },
  { name: 'Zauberturm',        plural: 'Zaubertürme',        icon: '🔮', base: 3.3e8,  cps: 44000,  desc: 'Zauberbücher beschwören Fische aus dem Nichts.' },
  { name: 'Mondrakete',        plural: 'Mondraketen',        icon: '🚀', base: 5.1e9,  cps: 260000, desc: 'Fischfang auf dem Mond. Der Käse war nur Tarnung.' },
  { name: 'Thunfisch-Alchemie', plural: 'Alchemie-Labore',   icon: '⚗️', base: 7.5e10, cps: 1.6e6,  desc: 'Verwandelt Gold in Thunfisch.' },
  { name: 'Katzenportal',      plural: 'Katzenportale',      icon: '🌀', base: 1e12,   cps: 1e7,    desc: 'Ein Tor zur Dimension der unendlichen Fische.' },
  { name: 'Zeitschleife',      plural: 'Zeitschleifen',      icon: '⏳', base: 1.4e13, cps: 6.5e7,  desc: 'Fängt Fische von gestern, bevor sie gefangen wurden.' },
  { name: 'Antimaterie-Kiste', plural: 'Antimaterie-Kisten', icon: '📦', base: 1.7e14, cps: 4.3e8,  desc: 'Eine Kiste, in die jede Katze hineinmuss.' },
  { name: 'Regenbogen-Prisma', plural: 'Regenbogen-Prismen', icon: '🌈', base: 2.1e15, cps: 2.9e9,  desc: 'Verwandelt Licht in Fisch.' },
  { name: 'Glückskatze',       plural: 'Glückskatzen',       icon: '🍀', base: 2.6e16, cps: 2.1e10, desc: 'Winkt – und das Glück kommt von allein.' }
];

// ---- Upgrades ----
const TIER_REQ  = [1, 5, 25, 50, 100, 150, 200];
const TIER_MULT = [10, 50, 500, 5e4, 5e6, 5e8, 5e11];
const TIER_ADJ  = ['Bessere', 'Goldene', 'Magische', 'Legendäre', 'Mythische', 'Kosmische', 'Unendliche'];

const UPGRADES = [];
B.forEach((b, i) => TIER_REQ.forEach((req, t) => UPGRADES.push({
  id: 'b' + i + '_' + t, type: 'build', i: i, t: t, req: req, cost: b.base * TIER_MULT[t],
  name: TIER_ADJ[t] + ' ' + b.plural, icon: b.icon,
  desc: b.plural + ' produzieren doppelt so viel.'
})));

const CLICK_UP = [
  ['Samtpfoten', 100], ['Krallen-Training', 500], ['Pfoten-Power', 1e4], ['Kraulmeister', 1e5],
  ['Mega-Streicheln', 1e7], ['Göttliche Pfote', 1e8], ['Kosmische Pfote', 1e9], ['Unendliche Pfote', 1e10]
];
CLICK_UP.forEach((c, k) => UPGRADES.push({
  id: 'c' + k, type: 'click', cost: c[1], name: c[0], icon: '🐾', desc: 'Klicks sind doppelt so stark.'
}));

const PCT_UP = [
  ['Streichel-Flüsterer', 5e4], ['Kraul-Flüsterer', 5e6], ['Schnurr-Flüsterer', 5e8], ['Katzen-Flüsterer', 5e10]
];
PCT_UP.forEach((c, k) => UPGRADES.push({
  id: 'x' + k, type: 'pct', cost: c[1], name: c[0], icon: '👆', desc: 'Jeder Klick bringt zusätzlich 1 % deiner Produktion pro Sekunde.'
}));

// Milch-Upgrades: wirken mit der Milch-Stufe (mehr Erfolge = mehr Milch)
const KIT = [
  ['Schnurrende Helfer',      9e6,  0.5, 0.05],
  ['Fellige Arbeiter',        9e8,  1,   0.10],
  ['Samtpfoten-Praktikanten', 9e10, 2,   0.15],
  ['Katzen-Berater',          9e12, 3,   0.20],
  ['Chef-Katzen',             9e14, 4,   0.25]
];
KIT.forEach((c, k) => UPGRADES.push({
  id: 'k' + k, type: 'kit', cost: c[1], milk: c[2], f: c[3], name: c[0], icon: '🥛',
  desc: 'Mehr Milch, mehr Schnurren: Produktion × (1 + Milch × ' + Math.round(c[3] * 100) + ' %).'
}));

const UP_BY_ID = {};
UPGRADES.forEach(u => { UP_BY_ID[u.id] = u; });

// ---- Dauerhafte Upgrades (Neun Leben) ----
const PUP = [
  { id: 'p1',  cost: 1,   icon: '🎒', name: 'Fischvorrat',           desc: 'Starte jede neue Runde mit 1.000 Fischen.' },
  { id: 'p2',  cost: 2,   icon: '🎣', name: 'Goldene Angel',         desc: 'Goldfische erscheinen 25 % häufiger.' },
  { id: 'p3',  cost: 3,   icon: '✨', name: 'Langlebiger Goldfisch', desc: 'Goldfische bleiben doppelt so lange.' },
  { id: 'p4',  cost: 5,   icon: '🐾', name: 'Dauer-Streicheln',      desc: 'Klicks sind dauerhaft doppelt so stark.' },
  { id: 'p5',  cost: 8,   icon: '🌙', name: 'Nachtschicht',          desc: 'Offline-Produktion +25 % und bis zu 12 Std. Laufzeit.' },
  { id: 'p6',  cost: 15,  icon: '🤝', name: 'Katzen-Gewerkschaft',   desc: '+10 % Produktion.' },
  { id: 'p7',  cost: 25,  icon: '🏷️', name: 'Mengenrabatt',          desc: 'Gebäude sind 5 % günstiger.' },
  { id: 'p8',  cost: 40,  icon: '⏱️', name: 'Rausch-Verlängerung',   desc: 'Der Fisch-Rausch hält 50 % länger.' },
  { id: 'p9',  cost: 100, icon: '👑', name: 'Meisterkatze',          desc: '+25 % Produktion.' },
  { id: 'p10', cost: 150, icon: '🌌', name: 'Dauer-Nachtschicht',    desc: 'Offline-Produktion nochmal +25 %.' }
];
const PUP_BY_ID = {};
PUP.forEach(u => { PUP_BY_ID[u.id] = u; });

// ---- Erfolge ----
const ACH = [];
const FISH_T = [1, 1e3, 1e5, 1e7, 1e9, 1e11, 1e13, 1e15, 1e17, 1e19];
const FISH_N = ['Erster Fang', 'Kleiner Fischer', 'Hafenhelfer', 'Netzflicker', 'Kutterkapitän', 'Fischbaron',
                'Meeresherrscher', 'Thunfisch-Tycoon', 'Ozean-Legende', 'Der Große Fisch'];
const CPS_T = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12];
const CPS_N = ['Erste Beute', 'Fischbach', 'Fischfluss', 'Fischstrom', 'Fischflut', 'Fisch-Tsunami', 'Fischozean',
               'Fischplanet', 'Fischgalaxie', 'Fischuniversum', 'Fisch-Multiversum', 'Fisch-Singularität', 'Jenseits aller Fische'];
const BLD_T = [1, 10, 50, 100];
const BLD_N = ['Anfänger', 'Sammler', 'Experte', 'Meister'];
const CLK_T = [1, 100, 1e3, 1e4, 1e5, 1e6];
const CLK_N = ['Erste Berührung', 'Streichel-Anfänger', 'Kraul-Profi', 'Schnurr-Dompteur', 'Pfoten-Marathon', 'Streichel-Gott'];
const GLD_T = [1, 7, 27, 77, 777];
const GLD_N = ['Glückspilz', 'Goldfischer', 'Goldgräber', 'Goldrausch', 'Goldfisch-Magnet'];
const HND_T = [1e3, 1e5, 1e7, 1e9];
const HND_N = ['Handarbeit', 'Fleißige Pfoten', 'Pfoten-Fabrik', 'Streichel-Imperium'];
const ASC_T = [1, 5, 20];
const ASC_N = ['Wiedergeboren', 'Fast neun Leben', 'Ewige Katze'];
const UPG_T = [1, 10, 25, 50, 100];
const UPG_N = ['Erste Verbesserung', 'Tüftler', 'Optimierer', 'Perfektionist', 'Upgrade-Fan'];

FISH_T.forEach((t, k) => ACH.push({ id: 'af' + k, icon: '🐟', name: FISH_N[k], desc: 'Fange insgesamt ' + fmt(t) + ' Fische.', test: () => S.allTime >= t }));
CPS_T.forEach((t, k)  => ACH.push({ id: 'as' + k, icon: '⚡', name: CPS_N[k],  desc: 'Erreiche ' + fmt(t) + ' Fische pro Sekunde.', test: () => cpsNoBuff() >= t }));
B.forEach((b, i) => BLD_T.forEach((n, k) => ACH.push({
  id: 'ab' + i + '_' + k, icon: b.icon, name: b.name + ': ' + BLD_N[k], desc: 'Besitze ' + n + ' ' + b.plural + '.', test: () => S.b[i] >= n
})));
CLK_T.forEach((t, k) => ACH.push({ id: 'ac' + k, icon: '👆', name: CLK_N[k], desc: 'Klicke ' + fmt(t) + '-mal auf die Katze.', test: () => S.clicks >= t }));
GLD_T.forEach((t, k) => ACH.push({ id: 'ag' + k, icon: '✨', name: GLD_N[k], desc: 'Fange ' + t + ' Goldfische.', test: () => S.golden >= t }));
HND_T.forEach((t, k) => ACH.push({ id: 'ah' + k, icon: '🐾', name: HND_N[k], desc: 'Verdiene ' + fmt(t) + ' Fische durch Klicks.', test: () => S.handmade >= t }));
ASC_T.forEach((t, k) => ACH.push({ id: 'aa' + k, icon: '🌟', name: ASC_N[k], desc: 'Werde ' + t + '-mal wiedergeboren.', test: () => S.ascensions >= t }));
UPG_T.forEach((t, k) => ACH.push({ id: 'au' + k, icon: '⬆️', name: UPG_N[k], desc: 'Kaufe ' + t + ' Upgrades.', test: () => Object.keys(S.up).length >= t }));
const ACH_BY_ID = {};
ACH.forEach(a => { ACH_BY_ID[a.id] = a; });

// ---- Nachrichten-Ticker ----
const NEWS = [
  ['Eine Katze starrt 20 Minuten lang die Wand an. Experten sagen: Sie arbeitet.', () => true],
  ['„Mehr Fische!“ – alle Katzen, einstimmig.', () => true],
  ['Wissenschaftler bestätigen: Kartons sind Raumschiffe.', () => true],
  ['Neue Studie: 9 von 10 Katzen ignorieren diese Meldung.', () => true],
  ['Wollknäuel-Preise explodieren. Katzen unbeeindruckt.', () => S.b[0] > 0],
  ['Kratzbaum von Katze in „Kunstwerk“ umbenannt. Sofa weint.', () => S.b[1] > 0],
  ['Mäusefänger melden Rekordfang. Die Mäuse verhandeln.', () => S.b[2] > 0],
  ['Fischteich so voll, dass Fische Mitfahrgelegenheiten anbieten.', () => S.b[3] > 0],
  ['Katzencafé eröffnet: Gäste bestellen nur noch „Schnurren, bitte“.', () => S.b[4] > 0],
  ['Sardinenfabrik läuft rund um die Uhr. Nachbarn riechen es.', () => S.b[5] > 0],
  ['Tempel-Priesterin: „Der Große Fisch hat heute gelächelt.“', () => S.b[6] > 0],
  ['Zauberturm versehentlich in Katzenminze getaucht. Magie jetzt ... flauschiger.', () => S.b[7] > 0],
  ['Mondrakete gelandet: Der Mond ist tatsächlich aus Fisch.', () => S.b[8] > 0],
  ['Alchemisten entdecken: Thunfisch ist das neue Gold.', () => S.b[9] > 0],
  ['Katzenportal öffnet sich. Heraus kommen noch mehr Katzen.', () => S.b[10] > 0],
  ['Zeitschleife: Gestern war heute schon einmal – mit Fisch.', () => S.b[11] > 0],
  ['Glückskatze winkt, die Börse steigt, Hunde sind verwirrt.', () => S.b[14] > 0],
  ['Fisch-Börse: Alles steigt. Nur die Wollpreise nicht.', () => S.allTime > 1e4],
  ['Yuumi liest ein Buch. Das Buch liest Yuumi zurück.', () => S.allTime > 1e3],
  ['Milchpreis auf Rekordhoch – Katzen fordern Stellungnahme.', () => achN >= 10],
  ['Goldfisch gesichtet! Oder war es nur die Sonne?', () => S.golden > 0],
  ['Neues Gesetz: Jede Katze hat ein Recht auf Sonnenstrahlen.', () => S.allTime > 1e6],
  ['Du hast jetzt mehr Fische, als ein Mensch zählen kann – eine Katze kann es sowieso nicht.', () => S.allTime > 1e9],
  ['Nach der Wiedergeburt: gleiche Katze, bessere Laune.', () => S.ascensions > 0]
];

/* ================================================================
   ZUSTAND, SPEICHERN, LADEN
   ================================================================ */
function freshState() {
  const now = Date.now();
  return {
    v: 1, fish: 0, runFish: 0, allTime: 0, clicks: 0, handmade: 0, golden: 0,
    b: B.map(() => 0), up: {}, ach: {},
    lives: 0, livesEarned: 0, ascensions: 0, pUp: {},
    buyMode: 1, opts: { sound: false, rain: true },
    lastSave: now, created: now, runStart: now, playTime: 0
  };
}
let S = freshState();
let achN = 0;

function applySave(o) {
  if (!o || typeof o !== 'object') return false;
  const f = freshState();
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d;
  f.fish = num(o.fish, 0);
  f.runFish = num(o.runFish, 0);
  f.allTime = Math.max(num(o.allTime, 0), f.runFish);
  f.clicks = Math.floor(num(o.clicks, 0));
  f.handmade = num(o.handmade, 0);
  f.golden = Math.floor(num(o.golden, 0));
  f.b = B.map((_, i) => Math.floor(num(o.b && o.b[i], 0)));
  if (o.up) Object.keys(o.up).forEach(k => { if (UP_BY_ID[k]) f.up[k] = 1; });
  if (o.ach) Object.keys(o.ach).forEach(k => { if (ACH_BY_ID[k]) f.ach[k] = num(o.ach[k], 1) || 1; });
  f.lives = Math.floor(num(o.lives, 0));
  f.livesEarned = Math.floor(num(o.livesEarned, 0));
  f.ascensions = Math.floor(num(o.ascensions, 0));
  if (o.pUp) Object.keys(o.pUp).forEach(k => { if (PUP_BY_ID[k]) f.pUp[k] = 1; });
  f.buyMode = (o.buyMode === 'max' || o.buyMode === 10 || o.buyMode === 100) ? o.buyMode : 1;
  if (o.opts) { f.opts.sound = !!o.opts.sound; f.opts.rain = o.opts.rain !== false; }
  f.lastSave = num(o.lastSave, Date.now());
  f.created = num(o.created, Date.now());
  f.runStart = num(o.runStart, Date.now());
  f.playTime = num(o.playTime, 0);
  S = f;
  achN = Object.keys(S.ach).length;
  return true;
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? applySave(JSON.parse(raw)) : false;
  } catch (e) { return false; }
}
function save() {
  try {
    S.lastSave = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
  } catch (e) {}
}
function exportString() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
function importString(str) {
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
    if (!applySave(o)) return false;
    S.lastSave = Date.now();
    save();
    return true;
  } catch (e) { return false; }
}

/* ================================================================
   SPIELLOGIK
   ================================================================ */
function milk() { return achN / 25; }
function discount() { return S.pUp.p7 ? 0.95 : 1; }

function bMult(i) {
  let m = 1;
  for (let t = 0; t < TIER_REQ.length; t++) if (S.up['b' + i + '_' + t]) m *= 2;
  return m;
}
function kittenMult() {
  let m = 1;
  const ml = milk();
  KIT.forEach((k, j) => { if (S.up['k' + j]) m *= 1 + ml * k[3]; });
  return m;
}
function permMult() {
  return (1 + 0.02 * S.livesEarned) * (S.pUp.p6 ? 1.1 : 1) * (S.pUp.p9 ? 1.25 : 1);
}
function cpsBase() {
  let s = 0;
  for (let i = 0; i < B.length; i++) if (S.b[i] > 0) s += S.b[i] * B[i].cps * bMult(i);
  return s;
}
function cpsNoBuff() { return cpsBase() * kittenMult() * permMult(); }

let buffs = [];
function buffMult(kind) {
  const now = Date.now();
  let m = 1;
  buffs.forEach(b => { if (b.kind === kind && b.until > now) m *= b.mult; });
  return m;
}
function cps() { return cpsNoBuff() * buffMult('prod'); }

function clickValue() {
  let base = 1;
  CLICK_UP.forEach((_, k) => { if (S.up['c' + k]) base *= 2; });
  if (S.pUp.p4) base *= 2;
  let pct = 0;
  PCT_UP.forEach((_, k) => { if (S.up['x' + k]) pct += 0.01; });
  return (base + cps() * pct) * buffMult('click');
}

function earn(g) {
  if (!(g > 0)) return;
  S.fish += g; S.runFish += g; S.allTime += g;
}

function costOf(i, n) {
  const start = B[i].base * Math.pow(GROWTH, S.b[i]);
  return start * (Math.pow(GROWTH, n) - 1) / (GROWTH - 1) * discount();
}
function maxAffordable(i) {
  const start = B[i].base * Math.pow(GROWTH, S.b[i]) * discount();
  const n = Math.floor(Math.log(1 + S.fish * (GROWTH - 1) / start) / Math.log(GROWTH));
  return isFinite(n) ? Math.max(0, n) : 0;
}
function buyAmount(i) {
  return S.buyMode === 'max' ? Math.max(1, maxAffordable(i)) : S.buyMode;
}

function offlineEff() { return 0.5 + (S.pUp.p5 ? 0.25 : 0) + (S.pUp.p10 ? 0.25 : 0); }
function offlineCap() { return (S.pUp.p5 ? 12 : 8) * 3600; }

// Fische für vergangene Zeit gutschreiben (lange Pausen zählen als „offline“)
function advance(dt) {
  if (!(dt > 0)) return 0;
  let eff = 1;
  if (dt > 60) { eff = offlineEff(); dt = Math.min(dt, offlineCap()); }
  const g = cps() * dt * eff;
  earn(g);
  return g;
}

function prestigeFor(all) { return Math.floor(Math.cbrt(all / 1e9)); }
function pendingLives() { return Math.max(0, prestigeFor(S.allTime) - S.livesEarned); }

function upAvail(u) {
  if (S.up[u.id]) return false;
  if (u.type === 'build') return S.b[u.i] >= u.req;
  if (u.type === 'kit') return milk() >= u.milk;
  return S.allTime >= u.cost * 0.1;
}

/* ================================================================
   OBERFLÄCHE
   ================================================================ */
let inited = false, visible = false;
let refs = {};
let rows = [];
let upSig = '';
let pupSig = '';
let activePanel = 'shop';
let tickN = 0, lastTick = Date.now();
let newsIdx = 0;
let curCps = 0, tkNoBuff = 0, tkKit = 1, tkPerm = 1;
let goldenEl = null, goldenKill = null, nextGolden = 0;
let actx = null;

const GOLD_SVG = '<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="ccg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff7b8"/><stop offset="1" stop-color="#f2b134"/></radialGradient></defs>' +
  '<path d="M66 35L96 12v46z" fill="#f2b134" stroke="#b9770e" stroke-width="3" stroke-linejoin="round"/>' +
  '<ellipse cx="42" cy="35" rx="34" ry="23" fill="url(#ccg)" stroke="#b9770e" stroke-width="3"/>' +
  '<path d="M52 16q9 19 0 38M62 20q7 15 0 30" fill="none" stroke="#b9770e" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>' +
  '<circle cx="23" cy="30" r="4.5" fill="#3b2300"/><circle cx="24.6" cy="28.4" r="1.6" fill="#fff"/>' +
  '<path d="M12 42q5 4 10 1" fill="none" stroke="#b9770e" stroke-width="2.5" stroke-linecap="round"/></svg>';

const CSS = `
.cc{--pink:#ff9fd6;--gold:#c8aa6e;max-width:1180px;margin:0 auto 30px;display:grid;grid-template-columns:minmax(300px,430px) 1fr;gap:16px;align-items:start;color:#e8dcc0}
.cc *{box-sizing:border-box}
.cc button{font:inherit;color:inherit}
@media(max-width:860px){.cc{grid-template-columns:1fr}}
.cc-left{position:sticky;top:12px}
@media(max-width:860px){.cc-left{position:static}}
.cc-stage{position:relative;overflow:hidden;border-radius:18px;border:1px solid #785a28;min-height:460px;padding:14px 14px 0;display:flex;flex-direction:column;align-items:center;
  background:radial-gradient(circle at 50% 40%,#43276d 0%,#1d1136 55%,#120a22 100%);box-shadow:inset 0 0 50px #8a6bd822,0 10px 30px #0008;
  user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.cc-stage.frenzy{border-color:var(--pink);box-shadow:inset 0 0 60px #ff9fd644,0 0 24px #ff9fd633}
.cc-stage.clickfrenzy{border-color:#ffd24a;box-shadow:inset 0 0 60px #ffd24a33,0 0 24px #ffd24a33}
.cc-top{position:relative;z-index:4;text-align:center;width:100%;pointer-events:none}
.cc-title{font-size:.7em;letter-spacing:3px;text-transform:uppercase;color:var(--pink);opacity:.85;margin-bottom:4px}
.cc-fish{font-size:2.1em;font-weight:800;color:#fff;line-height:1.1;text-shadow:0 2px 14px #ff9fd677;word-break:break-word}
.cc-fish small{font-size:.4em;font-weight:600;color:var(--pink);margin-left:8px;text-transform:uppercase;letter-spacing:2px}
.cc-cps{color:#cdb9f5;font-size:.88em;margin-top:2px}
.cc-buffs{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:8px;min-height:26px}
.cc-buff{font-size:.72em;padding:3px 10px;border-radius:999px;background:#ff9fd622;border:1px solid var(--pink);color:#ffd9ef}
.cc-buff.click{background:#ffd24a22;border-color:#ffd24a;color:#ffeaa8}
.cc-cat{position:relative;z-index:3;margin:10px auto 0;width:min(66vw,300px);aspect-ratio:1/1;background:none;border:none;padding:0;cursor:pointer;
  -webkit-tap-highlight-color:transparent;touch-action:manipulation;animation:ccidle 3.2s ease-in-out infinite;filter:drop-shadow(0 14px 22px #000a)}
.cc-cat-in{width:100%;height:100%;pointer-events:none}
.cc-cat-in svg{width:100%;height:100%;display:block}
@keyframes ccidle{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.cc-hint{position:relative;z-index:4;margin-top:8px;font-size:.8em;color:#cdb9f5;text-align:center;transition:opacity .4s;pointer-events:none}
.cc-hint.gone{opacity:0}
.cc-rain{position:absolute;inset:0;overflow:hidden;z-index:1;pointer-events:none}
.cc-drop{position:absolute;top:-34px;opacity:.32;animation:ccfall linear forwards}
@keyframes ccfall{to{transform:translateY(560px) rotate(28deg)}}
.cc-milk{position:absolute;left:0;right:0;bottom:0;height:var(--milk,10%);z-index:2;pointer-events:none;transition:height 1.4s ease;
  background:linear-gradient(#f4efff55,#cdb9f577)}
.cc-milk::before{content:'';position:absolute;left:0;right:0;top:-13px;height:14px;animation:ccwave 7s linear infinite;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 14' preserveAspectRatio='none'%3E%3Cpath d='M0 14V7Q20 0 40 7T80 7V14Z' fill='%23f4efff' fill-opacity='.35'/%3E%3C/svg%3E") repeat-x;background-size:80px 14px}
@keyframes ccwave{to{background-position-x:80px}}
.cc-float{position:absolute;z-index:6;pointer-events:none;font-weight:800;color:#fff;text-shadow:0 2px 8px #000c,0 0 12px var(--pink);animation:ccfloat .95s ease-out forwards;white-space:nowrap}
@keyframes ccfloat{from{opacity:1;transform:translate(-50%,0)}to{opacity:0;transform:translate(-50%,-70px)}}
.cc-spark{position:absolute;z-index:5;pointer-events:none;font-size:16px;animation:ccspark .8s ease-out forwards}
@keyframes ccspark{from{opacity:1;transform:translate(0,0) scale(1)}to{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.5) rotate(120deg)}}
.cc-ticker{margin-top:10px;padding:9px 14px;border-radius:12px;border:1px solid #2a1e0e;background:#0d1117;color:#b9a77a;font-size:.8em;line-height:1.35;min-height:40px;transition:opacity .5s}
.cc-ticker.fade{opacity:0}
.cc-right{background:#0d1117;border:1px solid #2a1e0e;border-radius:16px;overflow:hidden;min-width:0}
.cc-nav{display:flex;gap:4px;padding:8px;overflow-x:auto;background:#0a0a14;border-bottom:1px solid #2a1e0e;-webkit-overflow-scrolling:touch}
.cc-navb{flex:0 0 auto;padding:8px 13px;border-radius:9px;border:1px solid #2a1e0e;background:#0d1117;color:#8b6c35;cursor:pointer;font-size:.85em;white-space:nowrap}
.cc-navb.active{color:var(--gold);border-color:var(--gold);background:#1a1208}
.cc-navb .badge{display:inline-block;margin-left:5px;min-width:18px;padding:0 5px;border-radius:9px;background:var(--pink);color:#2b1040;font-size:.8em;font-weight:700}
.cc-panel{display:none;padding:12px}
.cc-panel.active{display:block}
.cc-sec-title{display:flex;justify-content:space-between;align-items:baseline;margin:14px 2px 8px;font-size:.74em;letter-spacing:2px;text-transform:uppercase;color:#8b6c35}
.cc-sec-title:first-child{margin-top:2px}
.cc-sec-title span{letter-spacing:0;text-transform:none;color:#c8aa6e}
.cc-buy{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:.8em;color:#8b6c35}
.cc-buy button{padding:5px 12px;border-radius:8px;border:1px solid #2a1e0e;background:#0d1117;color:#8b6c35;cursor:pointer}
.cc-buy button.on{color:var(--gold);border-color:var(--gold);background:#1a1208}
.cc-upgrades,.cc-buildings,.cc-plist{display:grid;gap:7px}
.cc-upgrades,.cc-plist{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.cc-u{display:grid;grid-template-columns:38px 1fr auto;gap:9px;align-items:center;text-align:left;width:100%;padding:8px 10px;border-radius:10px;
  border:1px solid #785a28;background:#140f06;cursor:pointer;transition:transform .1s,border-color .15s;-webkit-tap-highlight-color:transparent}
.cc-u:active{transform:scale(.98)}
.cc-u.no{opacity:.5;border-color:#2a1e0e}
.cc-u.owned{opacity:.55;border-color:#1a401a;cursor:default}
.cc-u-ico{font-size:1.6em;text-align:center}
.cc-u-main{display:flex;flex-direction:column;gap:1px;min-width:0}
.cc-u-main b{font-size:.88em;color:#f0e2bd}
.cc-u-main small{font-size:.72em;color:#8b6c35;line-height:1.25}
.cc-u-cost{font-size:.82em;font-weight:700;color:#7ddc8a;white-space:nowrap}
.cc-u.no .cc-u-cost{color:#e0766b}
.cc-more{font-size:.75em;color:#8b6c35;margin-top:6px;text-align:center}
.cc-empty{grid-column:1/-1;font-size:.82em;color:#5f4b24;padding:10px;text-align:center}
.cc-b{display:grid;grid-template-columns:46px 1fr auto;gap:11px;align-items:center;text-align:left;width:100%;padding:9px 12px;border-radius:12px;
  border:1px solid #785a28;background:linear-gradient(#17110a,#110c06);cursor:pointer;transition:transform .1s,border-color .15s,opacity .15s;-webkit-tap-highlight-color:transparent}
.cc-b:active{transform:scale(.985)}
.cc-b.no{opacity:.55;border-color:#2a1e0e}
.cc-b.hide{display:none}
.cc-b.teaser{cursor:default;filter:grayscale(1);opacity:.35}
.cc-b-ico{font-size:2em;text-align:center;line-height:1}
.cc-b-main{display:flex;flex-direction:column;gap:1px;min-width:0}
.cc-b-name{font-weight:700;color:#f0e2bd}
.cc-b-desc{font-size:.72em;color:#8b6c35;line-height:1.25}
.cc-b-cost{font-size:.85em;font-weight:700;color:#7ddc8a}
.cc-b.no .cc-b-cost{color:#e0766b}
.cc-b-info{font-size:.7em;color:#a98ae0}
.cc-b-count{font-size:1.9em;font-weight:800;color:#4a3a1d;min-width:34px;text-align:right}
.cc-b.has .cc-b-count{color:var(--gold)}
.cc-ach{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px}
.cc-a{aspect-ratio:1/1;border-radius:10px;border:1px solid #2a1e0e;background:#0a0a14;font-size:1.4em;cursor:pointer;opacity:.45;-webkit-tap-highlight-color:transparent}
.cc-a.on{opacity:1;border-color:var(--gold);background:#1a1208}
.cc-a.sel{outline:2px solid var(--pink)}
.cc-ach-detail,.cc-milkline,.cc-text{font-size:.82em;line-height:1.45;color:#b9a77a;margin:6px 2px 10px}
.cc-ach-detail{min-height:38px;padding:8px 10px;border-radius:10px;background:#140f06;border:1px solid #2a1e0e}
.cc-big{font-size:1.5em;font-weight:800;color:#fff}
.cc-kv{display:grid;grid-template-columns:1fr auto;gap:5px 14px;font-size:.84em}
.cc-kv div:nth-child(odd){color:#8b6c35}
.cc-kv div:nth-child(even){text-align:right;color:#f0e2bd;font-weight:600}
.cc-btn{display:inline-block;padding:10px 18px;border-radius:10px;border:1px solid var(--gold);background:#1a1208;color:var(--gold);cursor:pointer;font-weight:700;margin:4px 6px 4px 0}
.cc-btn.pink{border-color:var(--pink);color:#ffd9ef;background:#2a1030}
.cc-btn:disabled{opacity:.4;cursor:not-allowed}
.cc-btn.danger{border-color:#a14040;color:#ffb3b3;background:#2a1010}
.cc-opt{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 4px;border-bottom:1px solid #1a1208;font-size:.88em}
.cc-sw{position:relative;width:46px;height:26px;border-radius:13px;border:1px solid #785a28;background:#0a0a14;cursor:pointer;flex:0 0 auto}
.cc-sw::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#785a28;transition:.15s}
.cc-sw.on{background:#2a1030;border-color:var(--pink)}
.cc-sw.on::after{left:23px;background:var(--pink)}
.cc textarea{width:100%;min-height:80px;margin:6px 0;padding:8px;border-radius:8px;border:1px solid #2a1e0e;background:#0a0a14;color:#c8aa6e;font-size:.72em;word-break:break-all}
.cc-notes{position:fixed;left:12px;bottom:12px;z-index:960;display:flex;flex-direction:column;gap:6px;max-width:min(330px,72vw);pointer-events:none}
.cc-note{padding:9px 13px;border-radius:11px;background:#1a1208ee;border:1px solid var(--gold);color:#f0e2bd;font-size:.82em;animation:ccnote .35s ease-out;box-shadow:0 4px 16px #0009}
.cc-note.pink{border-color:var(--pink);background:#2a1030ee}
@keyframes ccnote{from{opacity:0;transform:translateX(-20px)}to{opacity:1;transform:none}}
.cc-golden{position:fixed;z-index:950;width:74px;height:52px;padding:0;border:none;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
  filter:drop-shadow(0 0 14px #ffd24a) drop-shadow(0 0 4px #fff7);animation:ccgold 1.6s ease-in-out infinite alternate,ccgoldin .4s ease-out}
.cc-golden svg{width:100%;height:100%;display:block;pointer-events:none}
.cc-golden.out{opacity:0;transition:opacity .6s}
@keyframes ccgold{from{transform:translateY(-6px) rotate(-6deg)}to{transform:translateY(6px) rotate(6deg)}}
@keyframes ccgoldin{from{opacity:0;scale:.2}to{opacity:1;scale:1}}
`;

function injectCss() {
  if (document.getElementById('cc-style')) return;
  const st = document.createElement('style');
  st.id = 'cc-style';
  st.textContent = CSS;
  document.head.appendChild(st);
}

function buildDom(root) {
  const catSvg = (typeof YUUMI_SVG !== 'undefined') ? YUUMI_SVG : '<div style="font-size:120px">🐱</div>';
  root.innerHTML =
'<div class="cc">' +
  '<div class="cc-left">' +
    '<div class="cc-stage" id="cc-stage">' +
      '<div class="cc-rain" id="cc-rain"></div>' +
      '<div class="cc-top">' +
        '<div class="cc-title">Yuumis Fischfabrik</div>' +
        '<div class="cc-fish"><span id="cc-fish">0</span><small>Fische</small></div>' +
        '<div class="cc-cps">pro Sekunde: <b id="cc-cps">0</b></div>' +
        '<div class="cc-buffs" id="cc-buffs"></div>' +
      '</div>' +
      '<button class="cc-cat" id="cc-cat" aria-label="Yuumi streicheln"><div class="cc-cat-in" id="cc-cat-in">' + catSvg + '</div></button>' +
      '<div class="cc-hint" id="cc-hint">Tippe auf Yuumi, um Fische zu fangen!</div>' +
      '<div class="cc-milk" id="cc-milk"></div>' +
    '</div>' +
    '<div class="cc-ticker" id="cc-ticker"></div>' +
  '</div>' +
  '<div class="cc-right">' +
    '<div class="cc-nav" id="cc-nav">' +
      '<button class="cc-navb active" data-act="panel" data-p="shop">🏪 Shop</button>' +
      '<button class="cc-navb" data-act="panel" data-p="ach">🏆 Erfolge</button>' +
      '<button class="cc-navb" data-act="panel" data-p="prestige">🌟 Neun Leben<span class="badge" id="cc-pbadge" hidden></span></button>' +
      '<button class="cc-navb" data-act="panel" data-p="stats">📊 Statistik</button>' +
      '<button class="cc-navb" data-act="panel" data-p="opts">⚙️ Optionen</button>' +
    '</div>' +
    '<div class="cc-panel active" id="cc-p-shop">' +
      '<div class="cc-buy" id="cc-buy">Kaufmenge: ' +
        '<button data-act="buymode" data-m="1">×1</button><button data-act="buymode" data-m="10">×10</button>' +
        '<button data-act="buymode" data-m="100">×100</button><button data-act="buymode" data-m="max">Max</button></div>' +
      '<div class="cc-sec-title">Upgrades <span id="cc-upcount"></span></div>' +
      '<div class="cc-upgrades" id="cc-upgrades"></div>' +
      '<div class="cc-more" id="cc-upmore"></div>' +
      '<div class="cc-sec-title">Gebäude</div>' +
      '<div class="cc-buildings" id="cc-buildings"></div>' +
    '</div>' +
    '<div class="cc-panel" id="cc-p-ach"></div>' +
    '<div class="cc-panel" id="cc-p-prestige">' +
      '<div class="cc-sec-title">Neun Leben</div>' +
      '<div class="cc-text">Eine Katze hat neun Leben. Wenn du wiedergeboren wirst, startest du neu – aber jedes Leben gibt dir dauerhaft <b>+2 % Produktion</b> und Punkte für mächtige Dauer-Upgrades. Erfolge, Milch und Leben bleiben dir erhalten.</div>' +
      '<div class="cc-kv" id="cc-pkv"></div>' +
      '<div style="margin-top:10px"><button class="cc-btn pink" id="cc-rebirth" data-act="rebirth">🌟 Wiedergeburt</button></div>' +
      '<div class="cc-sec-title">Dauer-Upgrades <span id="cc-pleft"></span></div>' +
      '<div class="cc-plist" id="cc-plist"></div>' +
    '</div>' +
    '<div class="cc-panel" id="cc-p-stats"><div class="cc-kv" id="cc-skv"></div></div>' +
    '<div class="cc-panel" id="cc-p-opts">' +
      '<div class="cc-opt"><span>🔊 Klick-Geräusche</span><div class="cc-sw" id="cc-sw-sound" data-act="opt" data-k="sound"></div></div>' +
      '<div class="cc-opt"><span>🐟 Fisch-Regen im Hintergrund</span><div class="cc-sw" id="cc-sw-rain" data-act="opt" data-k="rain"></div></div>' +
      '<div class="cc-sec-title">Spielstand</div>' +
      '<div class="cc-text">Dein Fortschritt wird automatisch in diesem Browser gespeichert. Mit dem Code kannst du ihn auf ein anderes Gerät mitnehmen.</div>' +
      '<button class="cc-btn" data-act="export">📤 Code erzeugen</button><button class="cc-btn" data-act="import">📥 Code laden</button>' +
      '<textarea id="cc-code" placeholder="Hier steht dein Spielstand-Code – oder füge einen Code zum Laden ein."></textarea>' +
      '<div class="cc-text" id="cc-codemsg"></div>' +
      '<div class="cc-sec-title">Gefahrenzone</div>' +
      '<button class="cc-btn danger" data-act="reset">🗑️ Alles zurücksetzen</button>' +
    '</div>' +
  '</div>' +
  '<div class="cc-notes" id="cc-notes"></div>' +
'</div>';

  const $ = id => document.getElementById(id);
  refs = {
    root: root, stage: $('cc-stage'), rain: $('cc-rain'), fish: $('cc-fish'), cps: $('cc-cps'), buffs: $('cc-buffs'),
    cat: $('cc-cat'), catIn: $('cc-cat-in'), hint: $('cc-hint'), milk: $('cc-milk'), ticker: $('cc-ticker'),
    nav: $('cc-nav'), upgrades: $('cc-upgrades'), upMore: $('cc-upmore'), upCount: $('cc-upcount'), buildings: $('cc-buildings'),
    buy: $('cc-buy'), pAch: $('cc-p-ach'), pkv: $('cc-pkv'), pleft: $('cc-pleft'), plist: $('cc-plist'), rebirth: $('cc-rebirth'),
    pbadge: $('cc-pbadge'), skv: $('cc-skv'), code: $('cc-code'), codemsg: $('cc-codemsg'), notes: $('cc-notes'),
    swSound: $('cc-sw-sound'), swRain: $('cc-sw-rain')
  };

  // Gebäude-Zeilen einmalig anlegen
  rows = B.map((b, i) => {
    const el = document.createElement('button');
    el.className = 'cc-b hide';
    el.setAttribute('data-act', 'buyB');
    el.setAttribute('data-i', i);
    el.innerHTML = '<span class="cc-b-ico"></span><span class="cc-b-main"><span class="cc-b-name"></span><span class="cc-b-desc"></span>' +
      '<span class="cc-b-cost"></span><span class="cc-b-info"></span></span><span class="cc-b-count">0</span>';
    refs.buildings.appendChild(el);
    return {
      el: el, state: 'hide',
      ico: el.querySelector('.cc-b-ico'), name: el.querySelector('.cc-b-name'), desc: el.querySelector('.cc-b-desc'),
      cost: el.querySelector('.cc-b-cost'), info: el.querySelector('.cc-b-info'), count: el.querySelector('.cc-b-count')
    };
  });

  // Statistik-Zeilen
  refs.stats = STATS.map(s => {
    const k = document.createElement('div'); k.textContent = s[0];
    const v = document.createElement('div');
    refs.skv.appendChild(k); refs.skv.appendChild(v);
    return { v: v, fn: s[1] };
  });
}

function setText(el, txt) { if (el._t !== txt) { el._t = txt; el.textContent = txt; } }
function setHtml(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; } }

const STATS = [
  ['Fische (aktuell)',         () => fmt(S.fish)],
  ['Fische in dieser Runde',   () => fmt(S.runFish)],
  ['Fische insgesamt',         () => fmt(S.allTime)],
  ['Fische pro Sekunde',       () => fmtRate(cps())],
  ['Fische pro Klick',         () => fmt(clickValue())],
  ['Klicks',                   () => fmt(S.clicks)],
  ['Fische durch Klicks',      () => fmt(S.handmade)],
  ['Goldfische gefangen',      () => fmt(S.golden)],
  ['Gebäude insgesamt',        () => fmt(S.b.reduce((a, b) => a + b, 0))],
  ['Upgrades gekauft',         () => fmt(Object.keys(S.up).length)],
  ['Erfolge',                  () => achN + ' / ' + ACH.length],
  ['Milch',                    () => loc(milk(), 2, 2)],
  ['Wiedergeburten',           () => fmt(S.ascensions)],
  ['Leben (frei / gesamt)',    () => S.lives + ' / ' + S.livesEarned],
  ['Produktions-Bonus (Leben)', () => '+' + loc((permMult() - 1) * 100, 0, 0) + ' %'],
  ['Spielzeit',                () => fmtTime(S.playTime)],
  ['Gestartet am',             () => new Date(S.created).toLocaleDateString('de-DE')]
];

/* ---------- Benachrichtigungen, Effekte ---------- */
function note(text, pink) {
  if (!refs.notes) return;
  while (refs.notes.children.length >= 4) refs.notes.removeChild(refs.notes.firstChild);
  const n = document.createElement('div');
  n.className = 'cc-note' + (pink ? ' pink' : '');
  n.textContent = text;
  refs.notes.appendChild(n);
  setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, 4800);
}

function blip(freq) {
  if (!S.opts.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.08);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + 0.13);
  } catch (e) {}
}

function floatText(x, y, text, big) {
  const st = refs.stage;
  if (st.querySelectorAll('.cc-float').length > 14) return;
  const f = document.createElement('div');
  f.className = 'cc-float';
  f.textContent = text;
  f.style.left = x + 'px';
  f.style.top = y + 'px';
  f.style.fontSize = (big ? 1.5 : 1.1) + 'em';
  st.appendChild(f);
  setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 950);
}
function sparks(x, y) {
  const st = refs.stage;
  if (st.querySelectorAll('.cc-spark').length > 18) return;
  for (let k = 0; k < 3; k++) {
    const s = document.createElement('div');
    s.className = 'cc-spark';
    s.textContent = Math.random() < 0.7 ? '🐟' : '✨';
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    s.style.setProperty('--dy', (Math.random() * -90 - 20) + 'px');
    st.appendChild(s);
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, 820);
  }
}

function clickCat(cx, cy) {
  const v = clickValue();
  earn(v);
  S.clicks++;
  S.handmade += v;
  const r = refs.stage.getBoundingClientRect();
  const x = cx - r.left + (Math.random() * 24 - 12), y = cy - r.top - 18;
  floatText(x, y, '+' + fmt(v), buffMult('click') > 1);
  sparks(cx - r.left, cy - r.top);
  if (refs.catIn.animate) {
    refs.catIn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93) rotate(-1.5deg)' }, { transform: 'scale(1)' }], { duration: 140, easing: 'ease-out' });
  }
  if (!refs.hint.classList.contains('gone') && S.clicks >= 3) refs.hint.classList.add('gone');
  blip(520 + Math.random() * 160);
}

/* ---------- Goldfisch ---------- */
function goldenDelay() {
  let s = 90 + Math.random() * 150;
  if (S.pUp.p2) s /= 1.25;
  return s * 1000;
}
function spawnGolden() {
  if (goldenEl) return;
  const el = document.createElement('button');
  el.className = 'cc-golden';
  el.setAttribute('aria-label', 'Goldfisch fangen');
  el.innerHTML = GOLD_SVG;
  el.style.left = (6 + Math.random() * 80) + 'vw';
  el.style.top = (16 + Math.random() * 58) + 'vh';
  el.addEventListener('pointerdown', function (e) { e.preventDefault(); clickGolden(); });
  document.body.appendChild(el);
  goldenEl = el;
  const life = (S.pUp.p3 ? 26 : 13) * 1000;
  goldenKill = setTimeout(() => removeGolden(true), life);
}
function removeGolden(fade) {
  clearTimeout(goldenKill);
  const el = goldenEl;
  goldenEl = null;
  nextGolden = Date.now() + goldenDelay();
  if (!el) return;
  if (fade) { el.classList.add('out'); setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 650); }
  else if (el.parentNode) el.parentNode.removeChild(el);
}
function clickGolden() {
  if (!goldenEl) return;
  S.golden++;
  removeGolden(false);
  const r = Math.random();
  if (r < 0.45) {
    const secs = 77 * (S.pUp.p8 ? 1.5 : 1);
    addBuff('prod', 'Fisch-Rausch ×7', 7, secs);
    note('🌟 Fisch-Rausch! Produktion ×7 für ' + Math.round(secs) + ' Sek.', true);
  } else if (r < 0.75) {
    const gain = Math.min(S.fish * 0.15, cps() * 900) + 13;
    earn(gain);
    note('🍀 Glückstreffer! +' + fmt(gain) + ' Fische', true);
  } else {
    addBuff('click', 'Klick-Rausch ×777', 777, 13);
    note('👆 Klick-Rausch! Klicks ×777 für 13 Sek.', true);
  }
  if (S.opts.sound && typeof playYuumiSound === 'function') playYuumiSound('Yuumi');
}
function addBuff(kind, name, mult, secs) {
  buffs.push({ kind: kind, name: name, mult: mult, until: Date.now() + secs * 1000 });
}

/* ---------- Kaufen ---------- */
function buyBuilding(i) {
  const n = buyAmount(i);
  const cost = Math.ceil(costOf(i, n));
  if (S.fish < cost) return;
  S.fish -= cost;
  S.b[i] += n;
  blip(300);
  afterChange();
}
function buyUpgrade(id) {
  const u = UP_BY_ID[id];
  if (!u || S.up[id] || S.fish < u.cost || !upAvail(u)) return;
  S.fish -= u.cost;
  S.up[id] = 1;
  blip(420);
  afterChange();
}
function buyPup(id) {
  const u = PUP_BY_ID[id];
  if (!u || S.pUp[id] || S.lives < u.cost) return;
  S.lives -= u.cost;
  S.pUp[id] = 1;
  note('🌟 Dauer-Upgrade: ' + u.name, true);
  pupSig = '';
  afterChange();
}
function afterChange() {
  checkAch();
  rebuildUpgrades(true);
  render();
}

function checkAch() {
  let any = false;
  for (let k = 0; k < ACH.length; k++) {
    const a = ACH[k];
    if (!S.ach[a.id] && a.test()) {
      S.ach[a.id] = Date.now();
      achN++;
      any = true;
      note('🏆 Erfolg: ' + a.name);
    }
  }
  if (any) { renderAch(); rebuildUpgrades(false); }
}

function rebirth() {
  const p = pendingLives();
  if (p < 1) return;
  const ask = (typeof askConfirm === 'function') ? askConfirm : (t => Promise.resolve(window.confirm(t)));
  ask('Wiedergeburt: Du verlierst alle Fische, Gebäude und Upgrades dieser Runde und erhältst dafür ' + p +
      ' Leben (+' + (p * 2) + ' % Produktion). Erfolge bleiben erhalten. Fortfahren?', 'Ja, wiedergeboren werden').then(ok => {
    if (!ok) return;
    S.lives += p; S.livesEarned += p; S.ascensions++;
    S.fish = S.pUp.p1 ? 1000 : 0;
    S.runFish = S.fish;
    S.b = B.map(() => 0);
    S.up = {};
    S.runStart = Date.now();
    buffs = [];
    upSig = ''; pupSig = '';
    note('🌟 Wiedergeboren! +' + p + ' Leben', true);
    checkAch();
    rebuildUpgrades(true);
    render();
    save();
  });
}

function hardReset() {
  const ask = (typeof askConfirm === 'function') ? askConfirm : (t => Promise.resolve(window.confirm(t)));
  ask('Wirklich ALLES zurücksetzen? Fische, Erfolge und Leben sind danach weg.', 'Ja, alles löschen').then(ok => {
    if (!ok) return;
    S = freshState();
    achN = 0; buffs = []; upSig = ''; pupSig = '';
    save();
    refs.hint.classList.remove('gone');
    renderAch(); rebuildUpgrades(true); render();
    note('Spiel zurückgesetzt.');
  });
}

/* ---------- Rendern ---------- */
function rebuildUpgrades(force) {
  const list = UPGRADES.filter(upAvail).sort((a, b) => a.cost - b.cost);
  const sig = list.map(u => u.id).join(',');
  if (!force && sig === upSig) { updateUpgradeAfford(); return; }
  upSig = sig;
  const shown = list.slice(0, 10);
  refs.upgrades.innerHTML = shown.length
    ? shown.map(u => '<button class="cc-u" data-act="buyU" data-id="' + u.id + '"><span class="cc-u-ico">' + u.icon +
        '</span><span class="cc-u-main"><b>' + esc(u.name) + '</b><small>' + esc(u.desc) + '</small></span><span class="cc-u-cost">🐟 ' +
        fmt(u.cost) + '</span></button>').join('')
    : '<div class="cc-empty">Noch keine Upgrades verfügbar – kaufe ein paar Gebäude!</div>';
  refs.upMore.textContent = list.length > 10 ? '+ ' + (list.length - 10) + ' weitere Upgrades folgen' : '';
  refs.upCount.textContent = Object.keys(S.up).length + ' gekauft';
  updateUpgradeAfford();
}
function updateUpgradeAfford() {
  const btns = refs.upgrades.querySelectorAll('.cc-u');
  for (let k = 0; k < btns.length; k++) {
    const u = UP_BY_ID[btns[k].getAttribute('data-id')];
    if (u) btns[k].classList.toggle('no', S.fish < u.cost);
  }
}

function updateBuildings() {
  let teaser = false;
  for (let i = 0; i < B.length; i++) {
    const r = rows[i], b = B[i], owned = S.b[i];
    const show = owned > 0 || S.runFish >= b.base * 0.5;
    let state = show ? 'show' : (!teaser ? 'teaser' : 'hide');
    if (state === 'teaser') teaser = true;
    r.state = state;
    r.el.classList.toggle('hide', state === 'hide');
    r.el.classList.toggle('teaser', state === 'teaser');
    if (state === 'hide') continue;
    if (state === 'teaser') {
      setText(r.ico, '❓'); setText(r.name, '???'); setText(r.desc, 'Noch unbekannt …'); setText(r.cost, ''); setText(r.info, ''); setText(r.count, '');
      r.el.classList.remove('no', 'has');
      continue;
    }
    const n = buyAmount(i);
    const cost = Math.ceil(costOf(i, n));
    const unit = b.cps * bMult(i) * tkKit * tkPerm;
    setText(r.ico, b.icon);
    setText(r.name, b.name);
    setText(r.desc, b.desc);
    setText(r.cost, '🐟 ' + fmt(cost) + (n > 1 ? '  (×' + n + ')' : ''));
    setText(r.count, String(owned));
    setText(r.info, owned > 0
      ? 'Je +' + fmtRate(unit) + '/s · zusammen ' + fmtRate(unit * owned) + '/s (' + loc(tkNoBuff > 0 ? unit * owned / tkNoBuff * 100 : 0, 0, 1) + ' %)'
      : 'Je +' + fmtRate(unit) + ' Fische pro Sekunde');
    r.el.classList.toggle('no', S.fish < cost);
    r.el.classList.toggle('has', owned > 0);
  }
}

function updateBuffs() {
  const now = Date.now();
  buffs = buffs.filter(b => b.until > now);
  const html = buffs.map(b => '<span class="cc-buff ' + b.kind + '">' + esc(b.name) + ' · ' + Math.ceil((b.until - now) / 1000) + ' s</span>').join('');
  setHtml(refs.buffs, html);
  refs.stage.classList.toggle('frenzy', buffMult('prod') > 1);
  refs.stage.classList.toggle('clickfrenzy', buffMult('click') > 1);
}

function renderAch() {
  const html = ACH.map(a => S.ach[a.id]
    ? '<button class="cc-a on" data-act="ach" data-id="' + a.id + '">' + a.icon + '</button>'
    : '<button class="cc-a" data-act="ach" data-id="' + a.id + '">🔒</button>').join('');
  refs.pAch.innerHTML =
    '<div class="cc-sec-title">Erfolge <span>' + achN + ' / ' + ACH.length + '</span></div>' +
    '<div class="cc-milkline">🥛 Milch: <b>' + loc(milk(), 0, 2) + '</b> – je mehr Erfolge, desto mehr Milch. Milch macht deine Helfer stärker (Upgrades „Schnurrende Helfer“ & Co.).</div>' +
    '<div class="cc-ach-detail" id="cc-ach-detail">Tippe auf einen Erfolg.</div>' +
    '<div class="cc-ach">' + html + '</div>';
}

function updatePrestige() {
  const p = pendingLives();
  const nextNeed = 1e9 * Math.pow(S.livesEarned + p + 1, 3);
  const kv = [
    ['Freie Leben', String(S.lives)],
    ['Leben insgesamt', S.livesEarned + '  (+' + loc(S.livesEarned * 2, 0, 0) + ' % Produktion)'],
    ['Bei Wiedergeburt jetzt', '+' + p + ' Leben'],
    ['Nächstes Leben ab', fmt(nextNeed) + ' Fischen gesamt']
  ];
  setHtml(refs.pkv, kv.map(r => '<div>' + r[0] + '</div><div>' + esc(r[1]) + '</div>').join(''));
  refs.rebirth.disabled = p < 1;
  setText(refs.rebirth, p >= 1 ? '🌟 Wiedergeburt (+' + p + ' Leben)' : '🌟 Wiedergeburt (noch nicht möglich)');
  setText(refs.pleft, S.lives + ' Leben frei');
  const sig = PUP.map(u => (S.pUp[u.id] ? 1 : 0)).join('');
  if (sig !== pupSig) {
    pupSig = sig;
    refs.plist.innerHTML = PUP.map(u =>
      '<button class="cc-u' + (S.pUp[u.id] ? ' owned' : '') + '" data-act="buyP" data-id="' + u.id + '"><span class="cc-u-ico">' + u.icon +
      '</span><span class="cc-u-main"><b>' + esc(u.name) + '</b><small>' + esc(u.desc) + '</small></span><span class="cc-u-cost">' +
      (S.pUp[u.id] ? '✓' : '🌟 ' + u.cost) + '</span></button>').join('');
  }
  const btns = refs.plist.querySelectorAll('.cc-u');
  for (let k = 0; k < btns.length; k++) {
    const u = PUP[k];
    btns[k].classList.toggle('no', !S.pUp[u.id] && S.lives < u.cost);
  }
  if (p > 0) { refs.pbadge.hidden = false; refs.pbadge.textContent = '+' + p; } else refs.pbadge.hidden = true;
}

function render() {
  setText(refs.fish, fmt(S.fish));
  setText(refs.cps, fmtRate(curCps));
  refs.milk.style.setProperty('--milk', Math.min(58, 8 + milk() * 11) + '%');
  updateBuffs();
  updateBuildings();
  updateUpgradeAfford();
  refs.buy.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(S.buyMode) === b.getAttribute('data-m')));
  refs.swSound.classList.toggle('on', !!S.opts.sound);
  refs.swRain.classList.toggle('on', !!S.opts.rain);
  if (activePanel === 'stats') refs.stats.forEach(s => setText(s.v, s.fn()));
  if (activePanel === 'prestige' || tickN % 10 === 0) updatePrestige();
}

function showPanel(p) {
  activePanel = p;
  refs.nav.querySelectorAll('.cc-navb').forEach(b => b.classList.toggle('active', b.getAttribute('data-p') === p));
  ['shop', 'ach', 'prestige', 'stats', 'opts'].forEach(n => {
    const el = document.getElementById('cc-p-' + n);
    if (el) el.classList.toggle('active', n === p);
  });
  if (p === 'ach') renderAch();
  render();
}

/* ---------- Regen & Ticker ---------- */
function spawnRain() {
  if (!visible || !S.opts.rain || curCps <= 0) return;
  if (refs.rain.children.length >= 16) return;
  if (Math.random() > Math.min(1, 0.25 + Math.log10(curCps + 1) / 7)) return;
  const d = document.createElement('div');
  d.className = 'cc-drop';
  d.textContent = '🐟';
  d.style.left = (Math.random() * 94) + '%';
  d.style.fontSize = (14 + Math.random() * 14) + 'px';
  d.style.animationDuration = (5 + Math.random() * 5) + 's';
  d.addEventListener('animationend', () => { if (d.parentNode) d.parentNode.removeChild(d); });
  refs.rain.appendChild(d);
}
function nextNews() {
  const pool = NEWS.filter(n => n[1]());
  const pick = pool[Math.floor(Math.random() * pool.length)] || NEWS[0];
  refs.ticker.classList.add('fade');
  setTimeout(() => { refs.ticker.textContent = '📰 ' + pick[0]; refs.ticker.classList.remove('fade'); }, 500);
}

/* ---------- Haupt-Schleife ---------- */
function tick() {
  const now = Date.now();
  let dt = (now - lastTick) / 1000;
  lastTick = now;
  if (dt < 0) dt = 0;
  tickN++;
  advance(dt);
  S.playTime += Math.min(dt, 5);
  tkNoBuff = cpsNoBuff(); tkKit = kittenMult(); tkPerm = permMult();
  curCps = tkNoBuff * buffMult('prod');
  if (tickN % 5 === 0) { checkAch(); rebuildUpgrades(false); spawnRain(); }
  if (visible && !goldenEl && now >= nextGolden) spawnGolden();
  if (tickN % 120 === 0) nextNews();
  if (tickN % 300 === 0) save();
  render();
}

/* ---------- Ereignisse ---------- */
function bind() {
  refs.cat.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    clickCat(e.clientX, e.clientY);
  });
  refs.cat.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const r = refs.cat.getBoundingClientRect();
      clickCat(r.left + r.width / 2, r.top + r.height / 2);
    }
  });
  refs.root.addEventListener('click', function (e) {
    const t = e.target.closest('[data-act]');
    if (!t || !refs.root.contains(t)) return;
    const act = t.getAttribute('data-act');
    if (act === 'panel') showPanel(t.getAttribute('data-p'));
    else if (act === 'buymode') { const m = t.getAttribute('data-m'); S.buyMode = m === 'max' ? 'max' : parseInt(m, 10); render(); }
    else if (act === 'buyB') { const i = parseInt(t.getAttribute('data-i'), 10); if (rows[i].state === 'show') buyBuilding(i); }
    else if (act === 'buyU') buyUpgrade(t.getAttribute('data-id'));
    else if (act === 'buyP') buyPup(t.getAttribute('data-id'));
    else if (act === 'rebirth') rebirth();
    else if (act === 'opt') { const k = t.getAttribute('data-k'); S.opts[k] = !S.opts[k]; render(); save(); }
    else if (act === 'ach') {
      const a = ACH_BY_ID[t.getAttribute('data-id')];
      const box = document.getElementById('cc-ach-detail');
      if (a && box) {
        box.textContent = S.ach[a.id] ? a.icon + ' ' + a.name + ' – ' + a.desc : '🔒 Noch gesperrt – ' + a.desc;
        refs.pAch.querySelectorAll('.cc-a').forEach(x => x.classList.toggle('sel', x === t));
      }
    }
    else if (act === 'export') { refs.code.value = exportString(); refs.code.select(); refs.codemsg.textContent = 'Code erzeugt – kopiere ihn und bewahre ihn sicher auf.'; }
    else if (act === 'import') {
      if (!refs.code.value.trim()) { refs.codemsg.textContent = 'Füge zuerst einen Code in das Feld ein.'; return; }
      if (importString(refs.code.value)) {
        buffs = []; upSig = ''; pupSig = '';
        renderAch(); rebuildUpgrades(true); render();
        refs.codemsg.textContent = '✓ Spielstand geladen.';
      } else refs.codemsg.textContent = '⚠ Dieser Code ist ungültig.';
    }
    else if (act === 'reset') hardReset();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);
  window.addEventListener('beforeunload', save);
}

/* ================================================================
   ÖFFENTLICHE SCHNITTSTELLE
   ================================================================ */
function init(root) {
  if (inited) return;
  inited = true;
  injectCss();
  const had = load();
  buildDom(root);
  bind();
  const away = (Date.now() - S.lastSave) / 1000;
  lastTick = Date.now();
  tkNoBuff = cpsNoBuff(); tkKit = kittenMult(); tkPerm = permMult();
  curCps = tkNoBuff;
  if (had && away > 60) {
    const g = advance(away);
    if (g >= 1) note('👋 Willkommen zurück! In ' + fmtTime(Math.min(away, offlineCap())) + ' haben deine Katzen ' + fmt(g) + ' Fische gefangen.', true);
  }
  if (S.clicks >= 3) refs.hint.classList.add('gone');
  nextGolden = Date.now() + 25000 + Math.random() * 35000;
  checkAch();
  renderAch();
  rebuildUpgrades(true);
  nextNews();
  render();
  save();
  setInterval(tick, 100);
}
function show() {
  visible = true;
  nextGolden = Math.max(nextGolden, Date.now() + 8000);
  if (inited) render();
}
function hide() {
  visible = false;
  if (goldenEl) removeGolden(false);
  if (inited) save();
}

window.CatGame = {
  init: init, show: show, hide: hide,
  _dbg: { get S() { return S; }, cps: cps, clickValue: clickValue, costOf: costOf, tick: tick, fmt: fmt, buyBuilding: buyBuilding,
          buyUpgrade: buyUpgrade, clickCat: clickCat, spawnGolden: spawnGolden, clickGolden: clickGolden, pendingLives: pendingLives,
          advance: advance, checkAch: checkAch, rebuildUpgrades: rebuildUpgrades, showPanel: showPanel, render: render }
};
})();
