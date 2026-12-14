/* ============================================================
   catgame.js – „Yuumis Fischfabrik" 2.0
   Idle-/Klickspiel für den Katzen-Modus von arenadedication.de.
   Wird von index.html nachgeladen. Spielstand: localStorage.
   Alle Grafiken sind selbst gezeichnet (SVG) oder Emoji.
   ============================================================ */
(function () {
'use strict';
if (window.CatGame) return;

const SAVE_KEY = 'catclicker_save_v2';
const OLD_SAVE_KEY = 'catclicker_save_v1';
const VERSION = 2;
const GROWTH = 1.15;
const DEFAULT_NAME = 'Yuumis Fischfabrik';

/* ================================================================
   HILFSFUNKTIONEN
   ================================================================ */
let numFmt = 'de';
const SUFFIX = {
  de: ['', 'Tsd.', 'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quadrio.', 'Quadrd.', 'Quintio.', 'Quintd.', 'Sextio.', 'Sextd.'],
  short: ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc']
};
function loc(n, minD, maxD) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: minD, maximumFractionDigits: maxD });
}
function sci(n) { return n.toExponential(2).replace('.', ',').replace('e+', 'e'); }
function fmt(n) {
  if (typeof n !== 'number' || isNaN(n)) return '0';
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1e6) return loc(Math.floor(n + 1e-9), 0, 0);
  if (numFmt === 'sci') return sci(n);
  const suf = SUFFIX[numFmt] || SUFFIX.de;
  let tier = Math.floor(Math.log10(n) / 3);
  let v = n / Math.pow(10, tier * 3);
  let d = v < 10 ? 3 : v < 100 ? 2 : 1;
  if (Math.round(v * Math.pow(10, d)) >= 1000 * Math.pow(10, d)) { tier++; v = n / Math.pow(10, tier * 3); d = 3; }
  if (tier >= suf.length) return sci(n);
  return loc(v, 0, d) + ' ' + suf[tier];
}
function fmtRate(n) { return n < 1000 ? loc(n, 0, n < 100 ? 1 : 0) : fmt(n); }
function fishWord(n) { return n === 1 ? '1 Fisch' : fmt(n) + ' Fische'; }
function mal(n) { return n === 1 ? 'einmal' : fmt(n) + '-mal'; }
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  if (d > 0) return d + ' Tg. ' + h + ' Std.';
  if (h > 0) return h + ' Std.' + (m ? ' ' + m + ' Min.' : '');
  if (m > 0) return m + ' Min.' + (s ? ' ' + s + ' Sek.' : '');
  return s + ' Sek.';
}
function fmtClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  const p = x => (x < 10 ? '0' : '') + x;
  return h ? h + ':' + p(m) + ':' + p(s) : m + ':' + p(s);
}
function fmtDur(min) {
  if (min < 60) return min + ' Min.';
  const h = Math.floor(min / 60), m = min % 60;
  return h + ' Std.' + (m ? ' ' + m + ' Min.' : '');
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dayKey(d) {
  d = d || new Date();
  const m = d.getMonth() + 1, t = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (t < 10 ? '0' : '') + t;
}
function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m)); }
function weighted(items, w) {
  let sum = 0;
  items.forEach(i => { sum += Math.max(0, w(i)); });
  let r = Math.random() * sum;
  for (let k = 0; k < items.length; k++) {
    r -= Math.max(0, w(items[k]));
    if (r <= 0) return items[k];
  }
  return items[items.length - 1];
}

/* ================================================================
   DATEN: Gebäude
   ================================================================ */
const B = [
  { name: 'Wollknäuel', plural: 'Wollknäuel', icon: '🧶', base: 15, cps: 0.1,
    desc: 'Rollt von allein los und bringt Fische ins Rollen.',
    tiers: ['Extra-flauschige Wolle', 'Verhedderungs-Technik', 'Doppelt gewickelt', 'Wolle vom Mondschaf', 'Quanten-Knäuel', 'Das unendliche Knäuel', 'Segen des Wollgottes'] },
  { name: 'Kratzbaum', plural: 'Kratzbäume', icon: '🌲', base: 100, cps: 1,
    desc: 'Hier treffen sich Katzen – und ihre Beute.',
    tiers: ['Sisal-Upgrade', 'Mehr Etagen', 'Aussichtsplattform', 'Kratzbaum mit Fahrstuhl', 'Kratzbaum-Wolkenkratzer', 'Weltenbaum', 'Kratzbaum bis zum Mond'] },
  { name: 'Mäusefänger', plural: 'Mäusefänger', icon: '🐭', base: 1100, cps: 8,
    desc: 'Kleine Jäger mit großem Appetit.',
    tiers: ['Schnellere Pfoten', 'Mäuse-Radar', 'Käse als Köder', 'Tarifverhandlung mit den Mäusen', 'Mäuse arbeiten jetzt freiwillig mit', 'Ninja-Mäusefänger', 'Der Mausgott'] },
  { name: 'Fischteich', plural: 'Fischteiche', icon: '🎣', base: 12000, cps: 47,
    desc: 'Ein ganzer Teich voller Nachschub.',
    tiers: ['Teichpflege', 'Seerosen-Deko', 'Goldfisch-Nachwuchs', 'Teich mit Strömung', 'Unterwasser-Lautsprecher', 'Fisch-Wellness-Oase', 'Teich ohne Boden'] },
  { name: 'Katzencafé', plural: 'Katzencafés', icon: '☕', base: 130000, cps: 260,
    desc: 'Gäste zahlen mit Fisch statt mit Geld.',
    tiers: ['Latte Miauchiato', 'Thunfisch-Torte', 'Die Bedienung schnurrt', 'Café-Franchise', 'Sterneküche für Pfoten', 'Liegestuhl-Lounge', 'Weltweite Café-Kette'] },
  { name: 'Sardinenfabrik', plural: 'Sardinenfabriken', icon: '🏭', base: 1.4e6, cps: 1400,
    desc: 'Dosen, Dosen und noch mehr Dosen.',
    tiers: ['Gepolstertes Fließband', 'Doppelschicht-Dosen', 'Automatischer Dosenöffner', 'Sardinen XXL', 'Dosen-Teleporter', 'Dosen aus Dosen', 'Die Unendlich-Dose'] },
  { name: 'Katzentempel', plural: 'Katzentempel', icon: '⛩️', base: 2e7, cps: 7800,
    desc: 'Hier wird der Große Fisch angebetet.',
    tiers: ['Katzenminze-Weihrauch', 'Goldene Statue', 'Mitternachtsgebet', 'Heiliger Kratzbaum', 'Chor in Miau-Dur', 'Pilgerreisen', 'Göttliche Fügung'] },
  { name: 'Zauberturm', plural: 'Zaubertürme', icon: '🔮', base: 3.3e8, cps: 44000,
    desc: 'Zauberbücher beschwören Fische aus dem Nichts.',
    tiers: ['Zauberbuch, 2. Auflage', 'Fisch-Beschwörung', 'Zaubertrank mit Sahne', 'Lesezeichen aus Katzenhaar', 'Turmbibliothek', 'Das verbotene Kapitel 9', 'Das allwissende Buch'] },
  { name: 'Mondrakete', plural: 'Mondraketen', icon: '🚀', base: 5.1e9, cps: 260000,
    desc: 'Fischfang auf dem Mond. Der Käse war nur Tarnung.',
    tiers: ['Extra-Treibstoff', 'Raumanzug mit Ohrlöchern', 'Kraternetze', 'Schwerelose Angeln', 'Mondbasis Miau-1', 'Interplanetare Fischroute', 'Warp-Antrieb'] },
  { name: 'Thunfisch-Alchemie', plural: 'Alchemie-Labore', icon: '⚗️', base: 7.5e10, cps: 1.6e6,
    desc: 'Verwandelt Gold in Thunfisch.',
    tiers: ['Stein der Fische', 'Goldener Kessel', 'Alchemie-Diplom', 'Thunfisch-Elixier', 'Verwandlung im Akkord', 'Philosophen-Thunfisch', 'Ewige Transmutation'] },
  { name: 'Katzenportal', plural: 'Katzenportale', icon: '🌀', base: 1e12, cps: 1e7,
    desc: 'Ein Tor zur Dimension der unendlichen Fische.',
    tiers: ['Portal-Stabilisator', 'Rückfahrkarte', 'Portal mit Katzenklappe', 'Paralleluniversum-Fische', 'Portal-Netzwerk', 'Portalception', 'Alle Portale gleichzeitig'] },
  { name: 'Zeitschleife', plural: 'Zeitschleifen', icon: '⏳', base: 1.4e13, cps: 6.5e7,
    desc: 'Fängt Fische von gestern, bevor sie gefangen wurden.',
    tiers: ['Zeitreise-Sanduhr', 'Gestern war Fischtag', 'Der ewige Freitag', 'Rückwärts-Angeln', 'Zeitparadox-Fische', 'Zeit ist Fisch', 'Das Ende der Zeit'] },
  { name: 'Antimaterie-Kiste', plural: 'Antimaterie-Kisten', icon: '📦', base: 1.7e14, cps: 4.3e8,
    desc: 'Eine Kiste, in die jede Katze hineinmuss.',
    tiers: ['Dickerer Karton', 'Kiste in der Kiste', 'Schrödingers Fisch', 'Antimaterie-Polsterung', 'Kiste aus Licht', 'Das Kistenparadox', 'Die letzte Kiste'] },
  { name: 'Regenbogen-Prisma', plural: 'Regenbogen-Prismen', icon: '🌈', base: 2.1e15, cps: 2.9e9,
    desc: 'Verwandelt Licht in Fisch.',
    tiers: ['Mehr Farben', 'Doppelter Regenbogen', 'Prisma-Politur', 'Ultraviolett-Fische', 'Regenbogenbrücke', 'Farbspektrum 2.0', 'Das unendliche Spektrum'] },
  { name: 'Glückskatze', plural: 'Glückskatzen', icon: '🍀', base: 2.6e16, cps: 2.1e10,
    desc: 'Winkt – und das Glück kommt von allein.',
    tiers: ['Extra-Winkepfote', 'Glücksmünze', 'Vierblättriges Kleeblatt', 'Glück im Quadrat', 'Winke-Turbo', 'Pures Glück', 'Glück ohne Ende'] },
  { name: 'Schnurr-Reaktor', plural: 'Schnurr-Reaktoren', icon: '⚛️', base: 3.1e17, cps: 1.5e11,
    desc: 'Gewinnt Energie aus purem Schnurren. Sauber, leise, flauschig.',
    tiers: ['Schnurr-Verstärker', 'Kernschnurrung', 'Tiefenentspannung', 'Schnurr-Kaskade', 'Doppelreaktor', 'Schnurr-Fusion', 'Schnurrnova'] },
  { name: 'Kartonversum', plural: 'Kartonversen', icon: '🗃️', base: 4.1e18, cps: 1.1e12,
    desc: 'Ein unendlicher Karton. Jede Katze passt hinein. Wirklich jede.',
    tiers: ['Wellpappe deluxe', 'Mehr Klebeband', 'Karton im Karton im Karton', 'Kartonkontinente', 'Kartonplaneten', 'Kartongalaxie', 'Der Urkarton'] },
  { name: 'Fisch-Singularität', plural: 'Fisch-Singularitäten', icon: '🕳️', base: 5.4e19, cps: 8e12,
    desc: 'Alle Fische des Universums an einem Ort. Yuumi ist sehr zufrieden.',
    tiers: ['Ereignishorizont aus Fisch', 'Gravitation mit Geschmack', 'Fisch-Spaghettisierung', 'Singularitäts-Snacks', 'Schwarzes Fischloch', 'Weißes Fischloch', 'Urknall 2.0'] }
];

/* ================================================================
   DATEN: Upgrades
   ================================================================ */
const TIER_REQ = [1, 5, 25, 50, 100, 150, 200];
const TIER_MULT = [10, 50, 500, 5e4, 5e6, 5e8, 5e11];
const TIER_FLAVOR = [
  'Ein guter Anfang. Die Katzen sind vorsichtig optimistisch.',
  'Jetzt wird es ernst. Die Katzen haben eine Besprechung angesetzt – im Karton.',
  'Die Konkurrenz ist neidisch. Es gibt keine Konkurrenz.',
  'Selbst die Hunde in der Nachbarschaft reden darüber.',
  'Wissenschaftlich nicht erklärbar. Katzentechnisch völlig normal.',
  'Das ist so gut, dass sogar Yuumi kurz wach wurde.',
  'Mehr geht nicht. Dachte man. Dann ging doch mehr.'
];

const UPGRADES = [];
B.forEach((b, i) => TIER_REQ.forEach((req, t) => UPGRADES.push({
  id: 'b' + i + '_' + t, type: 'build', i: i, t: t, req: req, cost: b.base * TIER_MULT[t],
  name: b.tiers[t], icon: b.icon,
  desc: b.plural + ' produzieren doppelt so viel.',
  flavor: TIER_FLAVOR[t]
})));

const CLICK_UP = [
  ['Samtpfoten', 100, 'Weich wie Butter. Stark wie … sehr weiche Butter.'],
  ['Krallen-Training', 500, 'Nur für Fische. Nicht fürs Sofa. (Das Sofa sieht das anders.)'],
  ['Pfoten-Power', 1e4, 'Eine Pfote, viele Fische.'],
  ['Kraulmeister', 1e5, 'Zertifiziert vom Institut für angewandtes Kraulen.'],
  ['Mega-Streicheln', 1e7, 'So intensiv, dass das Schnurren auf der Richterskala auftaucht.'],
  ['Göttliche Pfote', 1e8, 'Die Pfote berührt. Die Fische folgen.'],
  ['Kosmische Pfote', 1e9, 'Streicheln in Lichtgeschwindigkeit.'],
  ['Unendliche Pfote', 1e10, 'Es gibt kein Ende. Nur Streicheln.']
];
CLICK_UP.forEach((c, k) => UPGRADES.push({
  id: 'c' + k, type: 'click', cost: c[1], name: c[0], icon: '🐾', desc: 'Klicks sind doppelt so stark.', flavor: c[2]
}));

const PCT_UP = [
  ['Streichel-Flüsterer', 5e4, 'Flüstert den Fischen zu, dass sie gestreichelt werden wollen.'],
  ['Kraul-Flüsterer', 5e6, 'Die Fische hören zu. Die Katze nicht.'],
  ['Schnurr-Flüsterer', 5e8, 'Ein Schnurren, so leise, dass nur Thunfische es hören.'],
  ['Katzen-Flüsterer', 5e10, 'Versteht endlich, was „Miau“ bedeutet. Es bedeutet: Fisch.']
];
PCT_UP.forEach((c, k) => UPGRADES.push({
  id: 'x' + k, type: 'pct', cost: c[1], name: c[0], icon: '👆',
  desc: 'Jeder Klick bringt zusätzlich 1 % deiner Produktion pro Sekunde.', flavor: c[2]
}));

const KIT = [
  ['Schnurrende Helfer', 9e6, 0.5, 0.05, 'Arbeiten für Milch und Streicheleinheiten.'],
  ['Fellige Arbeiter', 9e8, 1, 0.10, 'Haaren überall hin. Arbeiten trotzdem hervorragend.'],
  ['Samtpfoten-Praktikanten', 9e10, 2, 0.15, 'Unbezahlt, aber mit unbegrenztem Zugang zum Napf.'],
  ['Katzen-Berater', 9e12, 3, 0.20, 'Raten zu: mehr Fisch. Immer.'],
  ['Chef-Katzen', 9e14, 4, 0.25, 'Meetings finden ab jetzt im Karton statt.'],
  ['Katzen-Vorstand', 9e16, 5, 0.25, 'Erste Amtshandlung: Mittagsschlaf für alle.'],
  ['Katzen-Imperatoren', 9e18, 6, 0.30, 'Herrschen über Fabrik, Haus und Sofa.']
];
KIT.forEach((c, k) => UPGRADES.push({
  id: 'k' + k, type: 'kit', cost: c[1], milk: c[2], f: c[3], name: c[0], icon: '🥛',
  desc: 'Mehr Milch, mehr Schnurren: Produktion × (1 + Milch × ' + Math.round(c[3] * 100) + ' %).', flavor: c[4]
}));

// Spezial-Upgrades schalten neue Spielteile frei
const SPECIAL = [
  { id: 'lp', cost: 7777, icon: '🔴', name: 'Laserpointer', desc: 'Schaltet das Laserpointer-Minispiel frei.',
    flavor: 'Der rote Punkt. Der Erzfeind. Die große Liebe.', req: () => S.allTime >= 1000 },
  { id: 'cb1', cost: 2500, icon: '🔥', name: 'Combo-Training', desc: 'Die maximale Klick-Combo steigt um 25.',
    flavor: 'Schneller streicheln, besser schnurren.', req: () => S.clicks >= 150 },
  { id: 'ex1', cost: 5e4, icon: '🧳', name: 'Reisekoffer', desc: 'Schaltet Expeditionen frei.',
    flavor: 'Katzen reisen gern. Solange keine Transportbox im Spiel ist.', req: () => S.allTime >= 5000 },
  { id: 'gf1', cost: 77777, icon: '🪝', name: 'Goldfisch-Köder', desc: 'Goldfische erscheinen 15 % häufiger.',
    flavor: 'Riecht für Goldfische unwiderstehlich. Für dich eher nicht.', req: () => S.golden >= 3 },
  { id: 'mo1', cost: 2e5, icon: '🧀', name: 'Käse-Köder', desc: 'Mäuse kommen 30 % häufiger und laufen langsamer.',
    flavor: 'Mäuse lieben Käse. Katzen lieben Mäuse. Ein Kreislauf.', req: () => S.mice >= 3 },
  { id: 'hb1', cost: 5e5, icon: '🪮', name: 'Fellbürste', desc: 'Haarbälle kommen doppelt so oft (alle 150 Klicks).',
    flavor: 'Mehr bürsten, mehr Haare, mehr Überraschungen.', req: () => S.hairballs >= 2 },
  { id: 'cu1', cost: 3e6, icon: '🔔', name: 'Gurken-Alarm', desc: 'Gurken bleiben doppelt so lange, bevor jemand sie bemerkt.',
    flavor: 'Bimmelt, sobald sich grünes Gemüse nähert.', req: () => S.cukeSeen >= 2 },
  { id: 'cb2', cost: 2e7, icon: '💥', name: 'Combo-Meister', desc: 'Jede Combo-Stufe bringt +3 % statt +2 %.',
    flavor: 'Ab hier zählt jede Millisekunde.', req: () => S.bestCombo >= 40 },
  { id: 'gf2', cost: 7.7e7, icon: '✨', name: 'Goldfisch-Parfüm', desc: 'Goldfisch-Effekte halten 20 % länger.',
    flavor: 'Eau de Goldfisch. Für besondere Anlässe.', req: () => S.golden >= 13 },
  { id: 'lp2', cost: 3e8, icon: '🔦', name: 'Profi-Laser', desc: 'Die Abklingzeit des Laserpointers wird halbiert.',
    flavor: 'Doppelt so hell, halb so lange Pause.', req: () => S.laserGames >= 3 },
  { id: 'ex2', cost: 5e8, icon: '🎒', name: 'Zweiter Koffer', desc: 'Eine zusätzliche Expedition gleichzeitig.',
    flavor: 'Für die Katzen, die nicht in den ersten Koffer gepasst haben.', req: () => S.expDone >= 3 },
  { id: 'ex3', cost: 5e10, icon: '🥪', name: 'Reiseproviant', desc: 'Expeditionen bringen 50 % mehr Fische.',
    flavor: 'Eine reisende Katze ist eine hungrige Katze.', req: () => S.expDone >= 10 },
  { id: 'gf3', cost: 7.7e11, icon: '🌟', name: 'Goldfisch-Magnet', desc: 'Goldfische erscheinen nochmal 15 % häufiger.',
    flavor: 'Sie kommen. Sie können nicht anders.', req: () => S.golden >= 50 }
];
SPECIAL.forEach(u => { u.type = 'special'; UPGRADES.push(u); });

const UP_BY_ID = {};
UPGRADES.forEach(u => { UP_BY_ID[u.id] = u; });

/* ================================================================
   DATEN: Dauerhafte Upgrades (Neun Leben)
   ================================================================ */
const PUP = [
  { id: 'p1', cost: 1, icon: '🎒', name: 'Fischvorrat', desc: 'Starte jede neue Runde mit 1.000 Fischen.' },
  { id: 'p2', cost: 2, icon: '🎣', name: 'Goldene Angel', desc: 'Goldfische erscheinen 25 % häufiger.' },
  { id: 'p11', cost: 3, icon: '🤖', name: 'Robo-Pfote', desc: 'Eine Roboterpfote streichelt Yuumi automatisch einmal pro Sekunde.' },
  { id: 'p3', cost: 3, icon: '✨', name: 'Langlebiger Goldfisch', desc: 'Goldfische bleiben doppelt so lange.' },
  { id: 'p4', cost: 5, icon: '🐾', name: 'Dauer-Streicheln', desc: 'Klicks sind dauerhaft doppelt so stark.' },
  { id: 'p12', cost: 6, icon: '🧠', name: 'Katzengedächtnis', desc: 'Spezial-Upgrades (Laserpointer, Koffer & Co.) bleiben nach der Wiedergeburt erhalten.' },
  { id: 'p5', cost: 8, icon: '🌙', name: 'Nachtschicht', desc: 'Offline-Produktion +25 % und bis zu 12 Std. Laufzeit.' },
  { id: 'p13', cost: 10, icon: '🍀', name: 'Sammlerglück', desc: 'Katzenkarten werden 50 % häufiger gefunden.' },
  { id: 'p14', cost: 12, icon: '🥒', name: 'Gurkenresistenz', desc: 'Der Gurkenschreck bremst nur noch um 20 % statt um 50 %.' },
  { id: 'p6', cost: 15, icon: '🤝', name: 'Katzen-Gewerkschaft', desc: '+10 % Produktion.' },
  { id: 'p7', cost: 25, icon: '🏷️', name: 'Mengenrabatt', desc: 'Gebäude sind 5 % günstiger.' },
  { id: 'p15', cost: 30, icon: '🧳', name: 'Dritter Koffer', desc: 'Eine weitere Expedition gleichzeitig.' },
  { id: 'p8', cost: 40, icon: '⏱️', name: 'Rausch-Verlängerung', desc: 'Der Fisch-Rausch hält 50 % länger.' },
  { id: 'p16', cost: 60, icon: '💫', name: 'Goldener Schimmer', desc: 'Alle Goldfisch-Effekte sind 20 % stärker.' },
  { id: 'p9', cost: 100, icon: '👑', name: 'Meisterkatze', desc: '+25 % Produktion.' },
  { id: 'p10', cost: 150, icon: '🌌', name: 'Dauer-Nachtschicht', desc: 'Offline-Produktion nochmal +25 %.' },
  { id: 'p17', cost: 999, icon: '💎', name: 'Das neunte Leben', desc: '+100 % Produktion. Mehr Leben geht nicht.' }
];
const PUP_BY_ID = {};
PUP.forEach(u => { PUP_BY_ID[u.id] = u; });

/* ================================================================
   DATEN: Katzenkarten
   ================================================================ */
const RAR = [
  { id: 'c', name: 'Gewöhnlich', color: '#9aa3ad', w: 60 },
  { id: 'r', name: 'Selten', color: '#4fa3ff', w: 25 },
  { id: 'e', name: 'Episch', color: '#b06bff', w: 11 },
  { id: 'l', name: 'Legendär', color: '#ffc44d', w: 3.5 },
  { id: 'm', name: 'Mythisch', color: '#ff6bd6', w: 0.5 }
];
const RAR_BY_ID = {};
RAR.forEach(r => { RAR_BY_ID[r.id] = r; });

// b = Bonusart, v = Bonus pro Stufe (max. Stufe 5)
const CARDS = [
  { id: 'k01', r: 'c', e: '🐱', x: '🛋️', name: 'Hauskatze Herbert', d: 'Liegt hauptsächlich herum. Ist darin aber Weltklasse.', b: 'prod', v: 1 },
  { id: 'k02', r: 'c', e: '🐈', x: '📦', name: 'Kartonkatze Karla', d: 'Passt in jeden Karton. Physik ist für sie nur ein Vorschlag.', b: 'click', v: 2 },
  { id: 'k03', r: 'c', e: '😼', x: '🪴', name: 'Pflanzen-Peter', d: 'Hat die Zimmerpflanze „umgetopft“. Auf den Teppich.', b: 'prod', v: 1 },
  { id: 'k04', r: 'c', e: '😺', x: '☀️', name: 'Sonnenfleck-Susi', d: 'Folgt dem Sonnenfleck stundenlang durch das ganze Zimmer.', b: 'offline', v: 2 },
  { id: 'k05', r: 'c', e: '😾', x: '🥣', name: 'Napf-Kritiker Norbert', d: 'Der Napf ist halb leer. Eine Katastrophe von historischem Ausmaß.', b: 'gold', v: 2 },
  { id: 'k06', r: 'c', e: '🐈‍⬛', x: '🐦', name: 'Fenster-Fritz', d: 'Beobachtet Vögel. Schmiedet Pläne. Führt keinen davon aus.', b: 'prod', v: 1 },
  { id: 'k07', r: 'c', e: '😸', x: '🧶', name: 'Wollknäuel-Willi', d: 'Hat das Wollknäuel besiegt. Diesmal.', b: 'click', v: 2 },
  { id: 'k08', r: 'c', e: '🐱', x: '💤', name: 'Schlafmütze Mimi', d: 'Schläft 18 Stunden am Tag. Die anderen 6 auch.', b: 'offline', v: 3 },
  { id: 'k09', r: 'c', e: '😹', x: '🥛', name: 'Tischkanten-Toni', d: 'Testet täglich die Schwerkraft. Ergebnis: Sie funktioniert noch.', b: 'prod', v: 1 },
  { id: 'k10', r: 'c', e: '🙀', x: '⏰', name: 'Wecker-Wanda', d: 'Weckt dich pünktlich um 5 Uhr. Auch sonntags. Vor allem sonntags.', b: 'drop', v: 3 },
  { id: 'k11', r: 'r', e: '😾', x: '📣', name: 'Siam-Sissi', d: 'Hat zu allem eine Meinung. Laut. Sehr laut.', b: 'click', v: 3 },
  { id: 'k12', r: 'r', e: '🦁', x: '💪', name: 'Maine-Coon Maximus', d: 'Hält sich für einen Löwen. Niemand traut sich zu widersprechen.', b: 'prod', v: 3 },
  { id: 'k13', r: 'r', e: '😽', x: '🎀', name: 'Perser-Prinzessin', d: 'Liegt nur auf Seidenkissen. Und auf deinem schwarzen Pulli.', b: 'gold', v: 4 },
  { id: 'k14', r: 'r', e: '🐈‍⬛', x: '🥷', name: 'Ninja-Nala', d: 'Du hast sie nie gesehen. Sie dich schon.', b: 'combo', v: 5 },
  { id: 'k15', r: 'r', e: '😺', x: '🌱', name: 'Gärtner-Günther', d: 'Gräbt Blumenbeete um und nennt es Landschaftsbau.', b: 'exp', v: 5 },
  { id: 'k16', r: 'r', e: '😼', x: '🔍', name: 'Detektivin Dora', d: 'Wer hat den Thunfisch gegessen? Sie weiß es. Sie war es.', b: 'drop', v: 4 },
  { id: 'k17', r: 'r', e: '😻', x: '🍳', name: 'Chefköchin Chantal', d: 'Kocht nur mit Fisch. Als Beilage: Fisch.', b: 'prod', v: 3 },
  { id: 'k18', r: 'r', e: '😸', x: '🏴‍☠️', name: 'Piraten-Paul', d: 'Arrr-Miau! Plündert jede Nacht den Kühlschrank.', b: 'exp', v: 6 },
  { id: 'k19', r: 'r', e: '😎', x: '🎧', name: 'DJ Schnurr', d: 'Legt nur einen Track auf: Schnurren (Extended Mix).', b: 'click', v: 3 },
  { id: 'k20', r: 'e', e: '🐈', x: '✨', name: 'Sphynx Sphinxi', d: 'Hat kein Fell, aber dafür sehr viel Würde.', b: 'prod', v: 6 },
  { id: 'k21', r: 'e', e: '😺', x: '🪄', name: 'Zauberkatze Zora', d: 'Zaubert Fische aus dem Hut – und Hüte aus Fischen.', b: 'gold', v: 6 },
  { id: 'k22', r: 'e', e: '🐱', x: '🚀', name: 'Astro-Anton', d: 'Erste Katze auf dem Mond. Fand ihn „okay“.', b: 'exp', v: 10 },
  { id: 'k23', r: 'e', e: '😼', x: '🛡️', name: 'Ritterin Pfotenherz', d: 'Verteidigt den Napf mit ihrem Leben. Mit allen neun.', b: 'combo', v: 8 },
  { id: 'k24', r: 'e', e: '😹', x: '💻', name: 'Hacker-Hugo', d: 'Ist über die Tastatur gelaufen und hat aus Versehen das Internet gehackt.', b: 'click', v: 6 },
  { id: 'k25', r: 'e', e: '😾', x: '🥒', name: 'Gurkenbezwingerin Greta', d: 'Die einzige Katze ohne Angst vor Gurken. Eine lebende Legende.', b: 'cuke', v: 10 },
  { id: 'k26', r: 'e', e: '🙀', x: '🎭', name: 'Opern-Olga', d: 'Singt um 3 Uhr nachts Arien. Niemand hat gefragt.', b: 'drop', v: 8 },
  { id: 'k27', r: 'l', e: '🐈', x: '❓', name: 'Schrödingers Katze', d: 'Ist gleichzeitig abgehakt und nicht abgehakt.', b: 'prod', v: 10 },
  { id: 'k28', r: 'l', e: '🐈‍⬛', x: '🏺', name: 'Bastet die Prächtige', d: 'Wurde einst angebetet. Erwartet das weiterhin.', b: 'gold', v: 10 },
  { id: 'k29', r: 'l', e: '🐱', x: '🧘', name: 'Die Große Ruhe', d: 'Hat den Sinn des Lebens gefunden: einen warmen Platz.', b: 'offline', v: 15 },
  { id: 'k30', r: 'l', e: '😼', x: '🌌', name: 'Admiralin Kosmoschnurr', d: 'Kommandiert eine Flotte aus Kartons.', b: 'exp', v: 20 },
  { id: 'k31', r: 'l', e: '😻', x: '👑', name: 'Kaiserin Fluff', d: 'Regiert das Haus. Der Mensch ist nur Personal.', b: 'click', v: 10 },
  { id: 'k32', r: 'm', e: '😸', x: '🌈', name: 'Regenbogenkatze', d: 'Fliegt. Hinterlässt Regenbogen. Erklärt nichts.', b: 'prod', v: 20 },
  { id: 'k33', r: 'm', e: '📖', x: '✨', name: 'Das sprechende Buch', d: 'Weiß alles. Sagt alles. Hört nie auf zu reden.', b: 'all', v: 15 }
];
const CARD_BY_ID = {};
CARDS.forEach(c => { CARD_BY_ID[c.id] = c; });
const BONUS_TXT = {
  prod: v => '+' + v + ' % Produktion',
  click: v => '+' + v + ' % Klickstärke',
  gold: v => '+' + v + ' % mehr Goldfische',
  drop: v => '+' + v + ' % Kartenglück',
  exp: v => '+' + v + ' % Expeditionsbeute',
  offline: v => '+' + v + ' % Offline-Produktion',
  combo: v => '+' + v + ' maximale Combo',
  cuke: v => '−' + v + ' % Gurkenschreck',
  all: v => '+' + v + ' % Produktion & Klickstärke'
};

/* ================================================================
   DATEN: Expeditionen
   ================================================================ */
const DESTS = [
  { id: 'd0', icon: '🧊', name: 'Zum Kühlschrank', min: 5, f: 0.6, card: 0.15, boost: 0,
    txt: 'Ein gefährlicher Weg. Die Tür ist schwer, und das Licht geht von allein an.' },
  { id: 'd1', icon: '🌻', name: 'Nachbars Garten', min: 20, f: 0.5, card: 0.35, boost: 0.2,
    txt: 'Dort wohnt ein Hund. Er ist nett. Die Katzen trauen ihm trotzdem nicht.' },
  { id: 'd2', icon: '⚓', name: 'Fischmarkt am Hafen', min: 60, f: 0.45, card: 0.6, boost: 0.4,
    txt: 'Frischer Fisch, laute Möwen und sehr gute Geschäfte.' },
  { id: 'd3', icon: '❄️', name: 'Das Eismeer', min: 180, f: 0.4, card: 0.85, boost: 0.8,
    txt: 'Eisfischen bei minus 30 Grad. Mit Mütze und sehr viel Würde.' },
  { id: 'd4', icon: '🌕', name: 'Der Mond', min: 480, f: 0.35, card: 1, boost: 1.5, extra: 0.4,
    need: () => S.b[8] > 0, needTxt: 'Benötigt eine Mondrakete',
    txt: 'Kein Sauerstoff, aber himmlisch ruhig. Perfekt für ein Nickerchen.' },
  { id: 'd5', icon: '📦', name: 'Das Innere des Kartons', min: 1440, f: 0.3, card: 1, boost: 3, extra: 1,
    need: () => S.b[12] > 0, needTxt: 'Benötigt eine Antimaterie-Kiste',
    txt: 'Niemand weiß, wie groß er von innen ist. Die Katzen schon.' }
];
const DEST_BY_ID = {};
DESTS.forEach(d => { DEST_BY_ID[d.id] = d; });

/* ================================================================
   DATEN: Garderobe (Fellfarben & Accessoires)
   Accessoires sind SVGs im selben Koordinatensystem wie die Katze (440 × 430).
   ================================================================ */
const ACC_SVG = {
  h1: '<g stroke="#a8740a" stroke-width="4" stroke-linejoin="round">' +
      '<path d="M168 124 L160 78 L194 102 L225 56 L256 102 L290 78 L282 124 Z" fill="#ffd24a"/>' +
      '<rect x="164" y="112" width="122" height="18" rx="7" fill="#f2b134"/></g>' +
      '<circle cx="225" cy="121" r="6.5" fill="#e0457b"/><circle cx="196" cy="121" r="5" fill="#4fa3ff"/><circle cx="254" cy="121" r="5" fill="#4fa3ff"/>' +
      '<circle cx="160" cy="76" r="6" fill="#fff3b0"/><circle cx="225" cy="54" r="7" fill="#fff3b0"/><circle cx="290" cy="76" r="6" fill="#fff3b0"/>' +
      '<path d="M206 92 L214 80" stroke="#fff8d0" stroke-width="4" stroke-linecap="round" opacity=".8"/>',
  h2: '<path d="M182 118 L238 4 L292 114 Z" fill="#4b3a9e" stroke="#2b1f66" stroke-width="4" stroke-linejoin="round"/>' +
      '<ellipse cx="236" cy="117" rx="70" ry="15" fill="#5d49b8" stroke="#2b1f66" stroke-width="4"/>' +
      '<path d="M228 52 l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z" fill="#ffd24a"/>' +
      '<circle cx="252" cy="86" r="4" fill="#ffd24a"/><circle cx="214" cy="94" r="3" fill="#bfe3ff"/><circle cx="244" cy="28" r="3" fill="#bfe3ff"/>',
  h3: '<path d="M192 122 L246 14 L270 118 Z" fill="#ff6fb1" stroke="#b03a78" stroke-width="4" stroke-linejoin="round"/>' +
      '<circle cx="236" cy="98" r="6" fill="#ffe066"/><circle cx="250" cy="68" r="5" fill="#7ee0ff"/><circle cx="220" cy="110" r="4.5" fill="#7ee0ff"/>' +
      '<circle cx="244" cy="44" r="4.5" fill="#ffe066"/><circle cx="258" cy="100" r="4" fill="#b6ff7a"/>' +
      '<circle cx="246" cy="12" r="12" fill="#ffe066" stroke="#c9a400" stroke-width="3"/>',
  h4: '<path d="M172 118 C 176 60, 230 28, 292 42 C 334 52, 356 84, 358 112 L 338 114 C 332 94, 316 80, 296 76 L 288 118 Z" fill="#d6283a" stroke="#8f1222" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="158" y="104" width="140" height="28" rx="14" fill="#ffffff" stroke="#dcdce8" stroke-width="3"/>' +
      '<circle cx="352" cy="120" r="16" fill="#ffffff" stroke="#dcdce8" stroke-width="3"/>',
  h5: '<path d="M134 128 C 146 36, 304 36, 316 128 C 272 108, 178 108, 134 128 Z" fill="#2b2233" stroke="#120d18" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M146 118 C 190 100, 260 100, 304 118" stroke="#ffd24a" stroke-width="4" fill="none"/>' +
      '<circle cx="225" cy="74" r="12" fill="#f4f0ff"/><rect x="218" y="81" width="14" height="8" rx="2" fill="#f4f0ff"/>' +
      '<circle cx="220.5" cy="73" r="2.8" fill="#2b2233"/><circle cx="229.5" cy="73" r="2.8" fill="#2b2233"/>' +
      '<path d="M207 92 L243 100 M243 92 L207 100" stroke="#f4f0ff" stroke-width="4" stroke-linecap="round"/>',
  g1: '<rect x="144" y="190" width="72" height="46" rx="16" fill="#1d1830" stroke="#0b0912" stroke-width="4"/>' +
      '<rect x="234" y="190" width="72" height="46" rx="16" fill="#1d1830" stroke="#0b0912" stroke-width="4"/>' +
      '<path d="M216 205 Q225 197 234 205" stroke="#0b0912" stroke-width="5" fill="none"/>' +
      '<path d="M144 204 L118 194 M306 204 L332 194" stroke="#0b0912" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M156 202 L178 200 M246 202 L268 200" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".55"/>',
  g2: '<path d="M180 236 C 148 216 150 188 168 188 C 176 188 180 195 180 199 C 180 195 184 188 192 188 C 210 188 212 216 180 236 Z" fill="#ff5c9a" stroke="#b0205c" stroke-width="4" stroke-linejoin="round" opacity=".95"/>' +
      '<path d="M270 236 C 238 216 240 188 258 188 C 266 188 270 195 270 199 C 270 195 274 188 282 188 C 300 188 302 216 270 236 Z" fill="#ff5c9a" stroke="#b0205c" stroke-width="4" stroke-linejoin="round" opacity=".95"/>' +
      '<path d="M206 200 Q225 190 244 200" stroke="#b0205c" stroke-width="4" fill="none"/>' +
      '<path d="M163 198 L170 196 M253 198 L260 196" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>',
  g3: '<circle cx="270" cy="212" r="31" fill="rgba(200,230,255,.22)" stroke="#d4a017" stroke-width="5"/>' +
      '<path d="M296 230 Q 320 262 302 302" stroke="#d4a017" stroke-width="3" fill="none" stroke-dasharray="5 4"/>' +
      '<path d="M254 198 L262 192" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>',
  n1: '<path d="M225 304 L178 284 L178 326 Z" fill="#7a3cff" stroke="#3f1a99" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M225 304 L272 284 L272 326 Z" fill="#7a3cff" stroke="#3f1a99" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="212" y="291" width="26" height="26" rx="8" fill="#9b6bff" stroke="#3f1a99" stroke-width="4"/>',
  n2: '<path d="M138 286 Q 225 332 312 286 L 316 310 Q 225 356 134 310 Z" fill="#e0394f" stroke="#8f1222" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M258 314 L 280 376 L 250 380 L 240 320 Z" fill="#e0394f" stroke="#8f1222" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M160 302 Q 225 330 290 302" stroke="#fff" stroke-width="4" fill="none" opacity=".55"/>',
  n3: '<path d="M146 290 Q 225 328 304 290" stroke="#e0394f" stroke-width="13" fill="none" stroke-linecap="round"/>' +
      '<circle cx="225" cy="324" r="18" fill="#ffd24a" stroke="#b8860b" stroke-width="4"/>' +
      '<path d="M212 323 L238 323" stroke="#b8860b" stroke-width="3"/><circle cx="225" cy="332" r="3.5" fill="#7a5200"/>' +
      '<path d="M216 314 L221 310" stroke="#fff6c8" stroke-width="3" stroke-linecap="round"/>'
};

const COS = [
  { id: 'f0', slot: 'fur', name: 'Klassisch', icon: '🤍', hint: 'Von Anfang an dabei', test: () => true, css: '' },
  { id: 'f1', slot: 'fur', name: 'Goldfell', icon: '💛', hint: 'Fange 7 Goldfische', test: () => S.golden >= 7,
    css: 'sepia(.85) saturate(3.2) hue-rotate(-12deg) brightness(1.03)' },
  { id: 'f2', slot: 'fur', name: 'Erdbeere', icon: '🍓', hint: 'Schaffe eine 50er-Combo', test: () => S.bestCombo >= 50,
    css: 'hue-rotate(300deg) saturate(2.4)' },
  { id: 'f3', slot: 'fur', name: 'Minze', icon: '🌿', hint: 'Entsorge 10 Gurken', test: () => S.cukes >= 10,
    css: 'hue-rotate(100deg) saturate(2)' },
  { id: 'f4', slot: 'fur', name: 'Ozean', icon: '🌊', hint: 'Schließe 10 Expeditionen ab', test: () => S.expDone >= 10,
    css: 'hue-rotate(165deg) saturate(2.4)' },
  { id: 'f5', slot: 'fur', name: 'Mitternacht', icon: '🌙', hint: 'Spiele zwischen 0 und 5 Uhr nachts', test: () => !!S.flags.night,
    css: 'brightness(.5) saturate(1.8) hue-rotate(15deg) contrast(1.25)' },
  { id: 'f6', slot: 'fur', name: 'Regenbogen', icon: '🌈', hint: 'Werde 3-mal wiedergeboren', test: () => S.ascensions >= 3,
    css: 'rainbow' },
  { id: 'h1', slot: 'hat', name: 'Krone', icon: '👑', hint: 'Fange insgesamt 1 Mio. Fische', test: () => S.allTime >= 1e6 },
  { id: 'h2', slot: 'hat', name: 'Zauberhut', icon: '🧙', hint: 'Besitze 10 Zaubertürme', test: () => S.b[7] >= 10 },
  { id: 'h3', slot: 'hat', name: 'Partyhut', icon: '🥳', hint: 'Werde einmal wiedergeboren', test: () => S.ascensions >= 1 },
  { id: 'h4', slot: 'hat', name: 'Weihnachtsmütze', icon: '🎅', hint: 'Spiele im Dezember', test: () => new Date().getMonth() === 11 },
  { id: 'h5', slot: 'hat', name: 'Piratenhut', icon: '🏴‍☠️', hint: 'Finde die Karte „Piraten-Paul“', test: () => !!S.cards.k18 },
  { id: 'g1', slot: 'face', name: 'Sonnenbrille', icon: '😎', hint: 'Fange 27 Goldfische', test: () => S.golden >= 27 },
  { id: 'g2', slot: 'face', name: 'Herzbrille', icon: '😍', hint: 'Sammle 10 verschiedene Katzenkarten', test: () => uniqueCards() >= 10 },
  { id: 'g3', slot: 'face', name: 'Monokel', icon: '🧐', hint: 'Fange insgesamt 1 Mrd. Fische', test: () => S.allTime >= 1e9 },
  { id: 'n1', slot: 'neck', name: 'Fliege', icon: '🎀', hint: 'Kaufe 50 Upgrades', test: () => upCount() >= 50 },
  { id: 'n2', slot: 'neck', name: 'Halstuch', icon: '🧣', hint: 'Hol dir 7 Tage am Stück den Futternapf', test: () => S.bestStreak >= 7 },
  { id: 'n3', slot: 'neck', name: 'Glöckchen', icon: '🔔', hint: 'Fange 10 Mäuse (die finden das fair)', test: () => S.mice >= 10 }
];
const COS_BY_ID = {};
COS.forEach(c => { COS_BY_ID[c.id] = c; });
const COS_SLOTS = [
  { id: 'fur', name: 'Fellfarbe' },
  { id: 'hat', name: 'Kopf' },
  { id: 'face', name: 'Gesicht' },
  { id: 'neck', name: 'Hals' }
];

/* ================================================================
   GRAFIKEN (selbst gezeichnet)
   ================================================================ */
const GOLD_SVG = '<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="ccg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff7b8"/><stop offset="1" stop-color="#f2b134"/></radialGradient></defs>' +
  '<path d="M66 35L96 12v46z" fill="#f2b134" stroke="#b9770e" stroke-width="3" stroke-linejoin="round"/>' +
  '<ellipse cx="42" cy="35" rx="34" ry="23" fill="url(#ccg)" stroke="#b9770e" stroke-width="3"/>' +
  '<path d="M52 16q9 19 0 38M62 20q7 15 0 30" fill="none" stroke="#b9770e" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>' +
  '<circle cx="23" cy="30" r="4.5" fill="#3b2300"/><circle cx="24.6" cy="28.4" r="1.6" fill="#fff"/>' +
  '<path d="M12 42q5 4 10 1" fill="none" stroke="#b9770e" stroke-width="2.5" stroke-linecap="round"/></svg>';

const CUKE_SVG = '<svg viewBox="0 0 124 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<rect x="5" y="9" width="112" height="34" rx="17" fill="#3f9b3a" stroke="#1f5e1d" stroke-width="3"/>' +
  '<path d="M22 17 Q62 10 104 17" stroke="#8fe07a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>' +
  '<g fill="#2b7a28"><circle cx="78" cy="30" r="2.4"/><circle cx="92" cy="24" r="2.2"/><circle cx="100" cy="34" r="2.2"/><circle cx="18" cy="31" r="2.2"/><circle cx="70" cy="38" r="2"/></g>' +
  '<circle cx="113" cy="26" r="4.5" fill="#c9e86b" stroke="#1f5e1d" stroke-width="2"/>' +
  '<circle cx="38" cy="23" r="5" fill="#fff"/><circle cx="39.5" cy="24" r="2.4" fill="#111"/>' +
  '<circle cx="56" cy="23" r="5" fill="#fff"/><circle cx="57.5" cy="24" r="2.4" fill="#111"/>' +
  '<path d="M31 15 L43 19 M63 15 L51 19" stroke="#111" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M40 34 Q48 39 57 33" stroke="#111" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';

const HAIRBALL_SVG = '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<circle cx="32" cy="34" r="21" fill="#9a7650"/>' +
  '<g fill="none" stroke-linecap="round" stroke-width="3">' +
  '<path d="M16 30 Q26 18 38 26 T52 30" stroke="#c9a77d"/><path d="M14 40 Q28 30 40 40 T54 38" stroke="#6e5236"/>' +
  '<path d="M20 48 Q30 40 44 48" stroke="#c9a77d"/><path d="M24 22 Q34 30 30 44" stroke="#6e5236"/>' +
  '<path d="M40 20 Q46 30 38 50" stroke="#b8946a"/><path d="M30 12 Q34 6 30 2" stroke="#9a7650"/><path d="M46 14 Q52 8 56 10" stroke="#9a7650"/></g>' +
  '<circle cx="25" cy="33" r="2.5" fill="#2b1d10"/><circle cx="39" cy="33" r="2.5" fill="#2b1d10"/>' +
  '<path d="M28 41 Q32 44 36 41" stroke="#2b1d10" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

/* ================================================================
   TEXTE: Nachrichten-Ticker
   [Text, Bedingung (optional)]
   ================================================================ */
const NEWS = [
  ['Eine Katze starrt seit 20 Minuten die Wand an. Experten sagen: Sie arbeitet.'],
  ['„Mehr Fische!“ – alle Katzen, einstimmig.'],
  ['Wissenschaftler bestätigen: Kartons sind Raumschiffe.'],
  ['Neue Studie: 9 von 10 Katzen ignorieren diese Meldung. Die zehnte hat sie vom Tisch geworfen.'],
  ['Katze verweigert Interview. Begründung: „Miau.“'],
  ['Lokale Katze schläft 18 Stunden am Stück. Kritiker: „Ausbaufähig.“'],
  ['Umfrage: Katzen bevorzugen Fisch gegenüber Fisch. Knappes Ergebnis.'],
  ['Hund bewirbt sich in der Fabrik. Bewerbung leider „verloren gegangen“.'],
  ['Eilmeldung: Der Napf ist halb leer. Panik in der gesamten Belegschaft.'],
  ['Wetter: sonnig, mit 100 % Wahrscheinlichkeit für Sonnenflecken-Liegen.'],
  ['Katzen-Gewerkschaft fordert drei Nickerchen pro Stunde statt zwei.'],
  ['Experten rätseln: Wie passt eine 6-kg-Katze in einen 4-cm-Karton?'],
  ['Vase vom Tisch gefallen. Hauptverdächtige hat ein Alibi: die Schwerkraft.'],
  ['Neuer Trend: Katzen sitzen in Quadraten aus Klebeband. Niemand weiß, warum.'],
  ['Philosophische Frage des Tages: Wenn eine Katze einen Fisch frisst und keiner zusieht – gab es den Fisch?'],
  ['Studie: Katzen verstehen jedes Wort. Sie entscheiden sich nur bewusst dagegen.'],
  ['Mitarbeiterin des Monats: Yuumi. Schon wieder. Zum 47. Mal.'],
  ['Gerücht: Im Keller lebt eine Gurke. Die Belegschaft bleibt vorsorglich im Obergeschoss.'],
  ['Börse: Thunfisch steigt, Sardinen stabil, Gurken im freien Fall.'],
  ['Katze tritt Yoga-Kurs bei. Beherrscht sofort alle Positionen. Schläft in allen ein.'],
  ['Neuer Rekord: Katze ignoriert ihren Menschen 7 Stunden am Stück.'],
  ['Mensch kauft teures Katzenbett. Katze schläft im Karton, in dem es geliefert wurde.'],
  ['Ein Socken ist verschwunden. Die Spur führt zu einer sehr unschuldig schauenden Katze.'],
  ['Kiryu hakt wieder einen Champion ab. Die Fabrik feiert mit einer Extraportion Fisch.'],
  ['Yuumi rät: Erst streicheln, dann Fragen stellen.'],
  ['Yuumi landet auf Platz 1 in Arena. Behauptet sie zumindest.'],
  ['Neues Gesetz: Jede Katze hat Anspruch auf den Platz, auf den du dich gerade setzen wolltest.'],
  ['Kantine führt den „Fisch-Freitag“ ein. Ab sofort ist jeder Tag Freitag.'],
  ['Katzen-Nachrichten: Heute keine Nachrichten. Alle schlafen.'],
  ['Forscher entdecken: Das Lieblingsgeräusch von Katzen ist der Dosenöffner. Überraschung bleibt aus.'],
  ['Ratgeber „Wie man eine Katze erzieht“ erscheint. Er hat null Seiten.'],
  ['Neue Fitness-App für Katzen: zählt Schritte vom Bett zum Napf. Rekord: 11.'],
  ['Katze erhält Auszeichnung für „bestes Wegschauen, wenn man sie ruft“.'],
  ['Laut Statistik verbringen Katzen 70 % ihres Lebens mit Schlafen. Die restlichen 30 % mit Vorbereitungen dafür.'],
  ['Weltweite Tastaturknappheit: Katzen liegen auf allen.'],
  ['Arzt rät zu mehr Bewegung. Katze bewegt sich drei Zentimeter in Richtung Sonne.'],
  ['ARAM-Spieler berichten: Auch auf der Heulenden Kluft wird jetzt mit Fisch bezahlt.'],
  ['Nach Feierabend: Katzen treffen sich heimlich auf dem Dach und diskutieren Fischpreise.'],
  ['Yuumi hat einen Leserbrief geschrieben. Inhalt: „Mehr Fisch.“ Unterschrift: Pfotenabdruck.'],

  ['Yuumi liest ein Buch. Das Buch liest Yuumi zurück.', () => S.allTime > 1e3],
  ['Fisch-Börse: Alles steigt. Nur die Wollpreise nicht.', () => S.allTime > 1e4],
  ['Fischer im ganzen Land fragen sich, wo plötzlich all ihre Fische hin sind.', () => S.allTime > 1e6],
  ['Neues Gesetz: Jede Katze hat ein Recht auf Sonnenstrahlen. Und auf deinen Stuhl.', () => S.allTime > 1e6],
  ['Du hast mehr Fische, als ein Mensch zählen kann. Eine Katze kann es sowieso nicht.', () => S.allTime > 1e9],
  ['Ozeane melden: Fischbestand „verdächtig niedrig“. Yuumi pfeift unschuldig.', () => S.allTime > 1e9],
  ['Astronomen entdecken einen neuen Planeten. Er besteht vollständig aus Thunfisch.', () => S.allTime > 1e12],
  ['Der Mond wird offiziell in „Fischmond“ umbenannt.', () => S.allTime > 1e12],
  ['Physiker: Das Universum dehnt sich aus, um Platz für mehr Fisch zu schaffen.', () => S.allTime > 1e15],
  ['Die Milchstraße heißt jetzt Fischstraße. Niemand hat widersprochen.', () => S.allTime > 1e18],
  ['Milchpreis auf Rekordhoch – die Katzen fordern eine Stellungnahme.', () => achN >= 10],
  ['Goldfisch gesichtet! Oder war es nur die Sonne?', () => S.golden > 0],
  ['Goldfisch-Fanclub gegründet. Mitglieder: 1 Katze, sehr motiviert.', () => S.golden >= 10],
  ['Nach der Wiedergeburt: gleiche Katze, bessere Laune.', () => S.ascensions > 0],
  ['Katze erinnert sich an frühere Leben. In allen gab es zu wenig Fisch.', () => S.ascensions > 0],
  ['Mäuse gründen eine Selbsthilfegruppe. Treffen finden „woanders“ statt.', () => S.mice > 0],
  ['Mäuse-Pressesprecherin: „Wir laufen nicht weg. Wir joggen.“', () => S.mice >= 5],
  ['Gurkenalarm! Eine Gurke wurde gesichtet und mutig entsorgt.', () => S.cukes > 0],
  ['Augenzeugen: Beim Anblick einer Gurke sprang die gesamte Belegschaft bis unter die Decke.', () => S.scared > 0],
  ['Der rote Punkt ist weiterhin flüchtig. Die Jagd geht weiter.', () => S.laserGames > 0],
  ['Fabrik meldet: Haarball-Produktion übertrifft alle Erwartungen. Niemand freut sich darüber.', () => S.hairballs > 0],
  ['Expedition zurück! Die Katzen berichten von „gefährlichen Abenteuern“ hinter dem Sofa.', () => S.expDone > 0],
  ['Sammelkarten-Fieber: Katzen tauschen Karten gegen Leckerlis. Kurs: 1 zu 1.', () => uniqueCards() > 0],
  ['Eine Katze mit Krone wurde gesichtet. Sie benimmt sich genau so, wie man es erwartet.', () => S.cos.hat === 'h1'],
  ['Weihnachtsmarkt eröffnet: Glühwein für Menschen, warme Milch für Katzen.', () => new Date().getMonth() === 11],
  ['Weihnachtsbaum aufgestellt. Weihnachtsbaum umgeworfen. Tradition gewahrt.', () => new Date().getMonth() === 11],
  ['Es ist spät. Die Katzen sind wach. Das ist kein Zufall.', () => { const h = new Date().getHours(); return h >= 23 || h < 5; }],
  ['Guten Morgen! Die Katzen haben schon gefrühstückt. Zweimal.', () => { const h = new Date().getHours(); return h >= 5 && h < 10; }],

  ['Tipp: Klicke schnell hintereinander – das baut eine Combo auf.', () => S.clicks < 400],
  ['Tipp: Goldfische tauchen zufällig auf. Schnell antippen lohnt sich!', () => S.golden < 3],
  ['Tipp: Lass keine Gurke liegen. Die Katzen erschrecken sich furchtbar.', () => S.allTime > 2e4 && S.cukes < 3],
  ['Tipp: Expeditionen laufen weiter, auch wenn du die Seite schließt.', () => !!S.up.ex1],
  ['Tipp: Jeden Tag wartet ein voller Futternapf auf dich.', () => S.bestStreak < 3],
  ['Tipp: Ab einer Milliarde Fische kannst du wiedergeboren werden – mit dauerhaften Boni.', () => S.allTime > 1e8 && S.ascensions === 0]
];

const BUILD_NEWS = [
  ['Wollknäuel-Preise explodieren. Katzen unbeeindruckt.', 'Großes Wollknäuel aus der Fabrik entkommen – nach drei Minuten verheddert aufgefunden.'],
  ['Kratzbaum von Katze in „Kunstwerk“ umbenannt. Das Sofa weint.', 'Architekten staunen: Kratzbäume jetzt mit Dachterrasse und Fußbodenheizung.'],
  ['Mäusefänger melden Rekordfang. Die Mäuse verhandeln.', 'Maus beschwert sich beim Betriebsrat. Der Betriebsrat ist eine Katze.'],
  ['Fischteich so voll, dass die Fische Fahrgemeinschaften bilden.', 'Ente im Fischteich gesichtet. Sie wurde höflich gebeten zu gehen.'],
  ['Katzencafé eröffnet: Gäste bestellen nur noch „Schnurren, bitte“.', 'Café-Bewertung: 4 von 5 Sternen. Ein Stern Abzug, weil die Katze auf der Tastatur saß.'],
  ['Sardinenfabrik läuft rund um die Uhr. Die Nachbarn riechen es.', 'Neuer Rekord: eine Million Dosen geöffnet, alle mit demselben Geräusch.'],
  ['Tempelpriesterin: „Der Große Fisch hat heute gelächelt.“', 'Pilger strömen zum Katzentempel. Mitbringsel: Thunfisch.'],
  ['Zauberturm versehentlich in Katzenminze getaucht. Die Magie ist jetzt … flauschiger.', 'Zauberbuch beschwert sich: Ständig sitzt jemand drauf.'],
  ['Mondrakete gelandet: Der Mond ist tatsächlich aus Fisch.', 'Astronautenkatze: „Ein kleiner Schritt für eine Katze. Dann ein Nickerchen.“'],
  ['Alchemisten entdecken: Thunfisch ist das neue Gold.', 'Explosion im Labor. Ergebnis: ein sehr glänzender Lachs.'],
  ['Katzenportal öffnet sich. Heraus kommen noch mehr Katzen.', 'Portal versehentlich ins Hundeuniversum geöffnet. Schnell wieder zu.'],
  ['Zeitschleife: Gestern war heute schon einmal – mit Fisch.', 'Katze frisst heute ihr Frühstück von übermorgen. Experten verwirrt.'],
  ['Antimaterie-Kiste: Katze gleichzeitig drin und draußen. Will trotzdem rein.', 'Wissenschaftler öffnen die Kiste. Die Katze war schon weg. Oder?'],
  ['Regenbogen-Prisma verwandelt Licht in Fisch. Sonnenbrillen ausverkauft.', 'Neue Farbe entdeckt: „Thunfisch-Pink“.'],
  ['Glückskatze winkt, die Börse steigt, Hunde sind verwirrt.', 'Glückskatze winkt so heftig, dass ein leichter Wind entsteht.'],
  ['Schnurr-Reaktor erreicht kritische Flauschigkeit.', 'Erdbeben gemeldet. Ursache: ein sehr zufriedener Reaktor.'],
  ['Kartonversum wächst. Physiker: „Es passen immer noch mehr Katzen hinein.“', 'Im Kartonversum gefunden: ein etwas kleinerer Karton. Darin: eine Katze.'],
  ['Fisch-Singularität erreicht. Selbst das Licht riecht jetzt nach Thunfisch.', 'Ein Fisch hat den Ereignishorizont überschritten. Er wirkt glücklich.']
];
BUILD_NEWS.forEach((pair, i) => pair.forEach(t => NEWS.push([t, () => S.b[i] > 0])));

/* ================================================================
   TEXTE: Sprechblasen
   ================================================================ */
const Q = {
  general: [
    'Mehr Fisch. Bitte. Jetzt.',
    'Ich bin kein Haustier. Ich bin ein Lebensgefühl.',
    'Hast du gerade aufgehört zu streicheln? Mutig.',
    'Das Buch sagt, ich verdiene mehr Fisch. Das Buch hat recht.',
    'Ich habe heute schon 14 Stunden geschlafen. Ich bin erschöpft.',
    'Miau. Übersetzt heißt das: Mehr Fisch.',
    'Fun Fact: Ich kann lesen. Ich will nur nicht.',
    'Ich hab nichts runtergeworfen. Das war die Schwerkraft.',
    'Kraul mich hinterm Ohr. Nein, das andere Ohr.',
    'Ich bin nicht dick. Ich bin flauschig.',
    'Montag? Für Katzen ist jeder Tag Samstag.',
    'Klicken ist auch eine Form von Liebe.',
    'Wenn ich schnurre, ist das ein Kompliment. Nimm es an.',
    'Ich habe einen Plan. Er beinhaltet Fisch.',
    'Ist das Thunfisch? Das riecht nach Thunfisch.',
    'Ich habe neun Leben. Und alle wollen Fisch.',
    'Diese Fabrik läuft nur wegen mir.',
    'Hunde haben Herrchen. Katzen haben Personal.',
    'Psst … die Mäuse planen einen Streik.',
    'Ich hab dich lieb. Fast so sehr wie Fisch.',
    'Ein Karton! … Ach nein, nur ein Gedanke.',
    'Weißt du, was besser ist als ein Fisch? Zwei Fische.',
    'Das Sofa hatte es verdient.',
    'Gib mir fünf! … Nicht die Pfote. Fische.',
    'Mein Lieblingssport: Liegen.',
    'Ich habe einen Abschluss in Kratzbaum-Wissenschaften.',
    'Gurken sind eine Erfindung des Teufels.',
    'Wer zuletzt schnurrt, schnurrt am besten.',
    'Ich habe mir das Fell gekämmt. Für dich. Gern geschehen.',
    'Bitte nicht stören. Ich starre gerade die Wand an.',
    'Die Wand hat zuerst gestarrt.',
    'Ich hab den Fisch nicht gegessen. Er ist in meinen Bauch gefallen.',
    'Streicheln: gut. Bauch kraulen: Falle.',
    'Ich bin hier die Chefin. Steht so im Buch.',
    'Noch ein Klick und ich schnurre. Vielleicht. Wahrscheinlich nicht.',
    'Ich mag dich. Erzähl es aber keinem.',
    'Ich bin nicht faul. Ich bin im Energiesparmodus.',
    'Heute habe ich schon zweimal gegähnt. Sehr produktiv.',
    'Das ist mein Platz. Alles ist mein Platz.',
    'Du klickst. Ich glänze. Wir sind ein gutes Team.',
    'Ich habe die Fische nicht gezählt. Sie sind einfach … weniger geworden.',
    'Mein Buch hat mehr Seiten als du Ideen. Nichts für ungut.',
    'Eine Katze ohne Fisch ist wie ein Buch ohne Seiten. Traurig.',
    'Ich bin eine Katze von Welt. Die Welt ist dieses Kissen.',
    'Psst, ich verrate dir ein Geheimnis: Fisch.'
  ],
  morning: ['Guten Morgen! Frühstück? Frühstück. FRÜHSTÜCK!', 'Morgenstund hat Fisch im Mund.', 'Ich bin seit fünf Uhr wach. Du hättest es merken müssen.'],
  day: ['Ah, da bist du ja! Und die Fische?', 'Mittagszeit. Für mich ist immer Mittagszeit.', 'Schön, dass du da bist. Der Napf freut sich auch.'],
  evening: ['Guten Abend! Zeit für die Abendstreicheleinheit.', 'Der Tag war hart. Ich habe sehr viel gelegen.', 'Abendessen? Ich nehme Fisch. Wie immer.'],
  night: ['Psst! Es ist Nacht. Perfekte Zeit, um Dinge umzuwerfen.', 'Du auch noch wach? Lass uns Fische fangen.', 'Nachts sind alle Katzen grau. Ich bin trotzdem die Schönste.'],
  idle: ['Hallo? Streichelst du noch oder schläfst du schon?', 'Ich bin hier. Falls du es vergessen hast.', 'Meine Ohren vermissen dich.', 'Ich zähle bis drei. Dann werfe ich etwas vom Tisch.'],
  frenzy: ['FISCH-RAUSCH! Überall Fische!', 'Ich sehe Fische! Viele Fische! ALLE Fische!', 'Das ist der beste Tag meines Lebens. Meiner neun Leben.'],
  clickFrenzy: ['Meine Pfoten! Sie sind so schnell!', 'Streichel-Turbo aktiviert!', 'SCHNELLER! Das ist kein Training!'],
  combo: ['Schnurrrrrrr!', 'Weiter! Nicht aufhören!', 'Ja! Genau da! Genau so!', 'Das ist das beste Streicheln seit … seit eben.'],
  rich: ['Ich habe mehr Fische als der Ozean. Fast.', 'Reichtum steht mir. Wie alles.', 'Ich überlege, mir einen zweiten Napf zu kaufen. Aus Gold.'],
  scared: ['GURKE!!! Ich wohne jetzt auf dem Schrank.', 'Warum? WARUM eine Gurke?!', 'Ich habe keine Angst. Ich bin nur zufällig zwei Meter hochgesprungen.'],
  cukeGone: ['Mein Held! Mein Gurkenheld!', 'Danke. Ich war kurz davor, sehr mutig zu sein.', 'Die Gurke ist weg? Ich wusste, dass ich mich auf dich verlassen kann.'],
  mouseCaught: ['Erwischt! Ich wollte sie nur fragen, wie spät es ist.', 'Die Maus und ich sind jetzt Geschäftspartner.', 'Ich hab sie! Also … du hast sie. Ich hab zugesehen.'],
  mouseMissed: ['Ich hätte sie gehabt. Ich wollte nur nicht.', 'Die Maus? Hab ich absichtlich laufen lassen. Strategie.'],
  hairball: ['Hust! Hust! … Entschuldigung. Da ist was für dich.', 'Ich habe dir ein Geschenk gemacht. Bitte nicht anfassen. Doch, anfassen.'],
  laserStart: ['DER PUNKT! ER IST WIEDER DA!', 'Diesmal kriege ich ihn. DIESMAL!'],
  laserEnd: ['Ich hatte ihn fast. Morgen kriege ich ihn.', 'Der Punkt ist schneller geworden. Oder ich langsamer.', 'Ich brauche jetzt ein Nickerchen. Ein langes.'],
  rebirth: ['Neues Leben, neuer Hunger.', 'Ich fühle mich wie neugeboren. Weil ich es bin.', 'Leben Nummer zwei? Drei? Egal – Fisch!'],
  expStart: ['Gute Reise! Bringt Fisch mit!', 'Ich bleibe hier und bewache den Napf. Sehr wichtige Aufgabe.'],
  expDone: ['Sie sind zurück! Hoffentlich mit Fisch. Und nicht mit einer Maus.', 'Die Reisenden sind da! Wer hat Souvenirs mitgebracht?'],
  daily: ['Der Napf ist voll! Der schönste Moment des Tages.', 'Frühstück, Mittagessen und Abendessen in einem. Perfekt.'],
  titleTap: ['Hey! Das ist mein Name, kein Knopf.', 'Hör auf, mich anzutippen. Okay, noch einmal.', 'Tipp, tipp, tipp. Ich bin doch kein Klavier.', 'Willst du die Fabrik umbenennen? Dafür ist der Stift da.'],
  cardNew: ['Eine neue Freundin! Meinen Fisch teile ich trotzdem nicht.', 'Noch eine Katze? Sehr gut. Mehr Personal.'],
  buyFirst: ['Ooh, {name}! Das nehme ich in Besitz.', 'Ein neues Gebäude! {icon} Ich bin stolz auf uns.', '{name}? Das wird ein Spaß!'],
  ach: ['Ein Erfolg! Ich wusste, dass wir das schaffen. Also ich.', 'Noch ein Erfolg. Ich gewöhne mich daran.'],
  wear: ['Steht mir, oder? Natürlich steht mir das.', 'Ich sehe fantastisch aus. Wie immer.', 'Modisch UND flauschig. Die perfekte Kombination.', 'Endlich erkennt jemand meinen Stil.'],
  dog: ['Das ist eine KATZEN-Fabrik. Netter Versuch.', 'Ein Hund? Hier? Nur über meine neun Leben.'],
  self: ['Ein Name, so schön wie ich selbst.'],
  kiryu: ['Kiryu! Das klingt nach sehr vielen Fischen.']
};

/* ================================================================
   TEXTE: Ereignisse
   ================================================================ */
const EXP_REPORTS = [
  'Deine Katzen sind zurück. Sie haben Fische, einen Socken und kein schlechtes Gewissen mitgebracht.',
  'Die Expedition war ein voller Erfolg. Unterwegs wurden 14 Nickerchen gemacht.',
  'Reisebericht: Hinweg 5 Minuten. Rückweg 5 Minuten. Nickerchen dazwischen: der Rest.',
  'Die Katzen berichten von einem furchterregenden Monster. Es war ein Staubsauger.',
  'Unterwegs wurde ein Vogel gesichtet. Die Expedition war 40 Minuten lang abgelenkt.',
  'Mitgebracht: Fische, ein Blatt und ein Gummiband. Das Gummiband ist das Highlight.',
  'Die Katzen haben eine Karte gezeichnet. Sie zeigt nur den Weg zum Kühlschrank.',
  'Ein Teammitglied ist auf halbem Weg eingeschlafen und wurde zurückgetragen.',
  'Die Katzen haben neue Freunde gefunden. Die Freunde waren Fische. Sie sind jetzt im Lager.',
  'Reisebericht: „Es war nass. Wir hassen nass. Aber: Fisch.“',
  'Die Expedition kam mit Beute zurück – und mit sehr vielen Haaren auf dem Koffer.',
  'Ergebnis: Fische. Stimmung: ausgezeichnet. Pfoten: dreckig.'
];
const MOUSE_CAUGHT = [
  'Maus gefangen! Sie zahlt {f} Fische für ihre Freiheit.',
  'Erwischt! Die Maus übergibt {f} Fische und einen Zettel: „Bis morgen.“',
  'Maus gefangen. Sie war nur auf der Durchreise. +{f} Fische',
  'Die Maus gibt auf und spendet {f} Fische an die Fabrik.'
];
const MOUSE_MISSED = [
  'Die Maus ist entkommen. Sie hat dir die Zunge herausgestreckt.',
  'Weg ist sie. Yuumi tut so, als wäre das Absicht gewesen.',
  'Die Maus war schneller. Diesmal.'
];
const CUKE_GONE = [
  'Gurke entsorgt! Die Katzen danken dir mit {f} Fischen.',
  'Die Gurke wurde zu Salat verarbeitet. Held des Tages: du. +{f} Fische',
  'Gurke erfolgreich beseitigt. Die Belegschaft kommt wieder vom Schrank herunter. +{f} Fische'
];
const CUKE_SCARE = [
  'GURKE!!! Alle Katzen springen zwei Meter hoch. Produktion ×{m} für 30 Sek.',
  'Eine Gurke! Die Belegschaft flüchtet auf den Schrank. Produktion ×{m} für 30 Sek.',
  'Gurkenalarm zu spät bemerkt! Die Katzen stehen unter Schock. Produktion ×{m} für 30 Sek.'
];
const WELCOME = [
  'Willkommen zurück! In {t} haben deine Katzen {f} Fische gefangen.',
  'Da bist du ja wieder! Während du weg warst ({t}), kamen {f} Fische zusammen.',
  'Schön, dich zu sehen! In {t} haben die Katzen {f} Fische gesammelt – und kaum geschlafen. Fast kaum.'
];

/* ================================================================
   ERFOLGE
   ================================================================ */
const ACH = [];
const ACH_CATS = ['Fische', 'Produktion', 'Klicks', 'Gebäude', 'Upgrades', 'Goldfische', 'Events', 'Sammlung', 'Expeditionen', 'Wiedergeburt', 'Geheim'];
function A(id, cat, icon, name, desc, test, hidden) {
  ACH.push({ id: id, cat: cat, icon: icon, name: name, desc: desc, test: test, hidden: !!hidden });
}

// Fische insgesamt (IDs wie in Version 1, damit alte Erfolge erhalten bleiben)
[[1, 'Erster Fang'], [1e3, 'Kleiner Fischer'], [1e5, 'Hafenhelfer'], [1e7, 'Netzflicker'], [1e9, 'Kutterkapitän'],
 [1e11, 'Fischbaron'], [1e13, 'Meeresherrscher'], [1e15, 'Thunfisch-Tycoon'], [1e17, 'Ozean-Legende'], [1e19, 'Der Große Fisch']]
  .forEach((x, k) => A('af' + k, 'Fische', '🐟', x[1], 'Fange insgesamt ' + fishWord(x[0]) + '.', () => S.allTime >= x[0]));

[[1, 'Erste Beute'], [10, 'Fischbach'], [100, 'Fischfluss'], [1e3, 'Fischstrom'], [1e4, 'Fischflut'], [1e5, 'Fisch-Tsunami'],
 [1e6, 'Fischozean'], [1e7, 'Fischplanet'], [1e8, 'Fischgalaxie'], [1e9, 'Fischuniversum'], [1e10, 'Fisch-Multiversum'],
 [1e11, 'Fisch-Singularität'], [1e12, 'Jenseits aller Fische']]
  .forEach((x, k) => A('as' + k, 'Produktion', '⚡', x[1], 'Erreiche ' + (x[0] === 1 ? '1 Fisch' : fmt(x[0]) + ' Fische') + ' pro Sekunde.', () => cpsNoBuff() >= x[0]));

[[1, 'Erste Berührung'], [100, 'Streichel-Anfänger'], [1e3, 'Kraul-Profi'], [1e4, 'Schnurr-Dompteur'], [1e5, 'Pfoten-Marathon'], [1e6, 'Streichel-Gott']]
  .forEach((x, k) => A('ac' + k, 'Klicks', '👆', x[1], 'Streichle Yuumi ' + mal(x[0]) + '.', () => S.clicks >= x[0]));
[[1e3, 'Handarbeit'], [1e5, 'Fleißige Pfoten'], [1e7, 'Pfoten-Fabrik'], [1e9, 'Streichel-Imperium']]
  .forEach((x, k) => A('ah' + k, 'Klicks', '🐾', x[1], 'Verdiene ' + fmt(x[0]) + ' Fische durch Streicheln.', () => S.handmade >= x[0]));
[[10, 'Schnurr-Kette'], [25, 'Pfotenwirbel'], [50, 'Combo-Katze'], [75, 'Unaufhaltsam'], [100, 'Hundert Pfoten']]
  .forEach((x, k) => A('ak' + k, 'Klicks', '🔥', x[1], 'Schaffe eine ' + x[0] + 'er-Combo.', () => S.bestCombo >= x[0]));

const BLD_T = [1, 10, 50, 100, 150, 200];
const BLD_N = ['Anfänger', 'Sammler', 'Experte', 'Meister', 'Großmeister', 'Legende'];
B.forEach((b, i) => BLD_T.forEach((n, k) => A('ab' + i + '_' + k, 'Gebäude', b.icon, b.name + ': ' + BLD_N[k],
  'Besitze ' + n + ' ' + (n === 1 ? b.name : b.plural) + '.', () => S.b[i] >= n)));
[[100, 'Bauherr'], [500, 'Stadtplanerin'], [1000, 'Fischmetropole'], [2000, 'Weltkonzern']]
  .forEach((x, k) => A('at' + k, 'Gebäude', '🏙️', x[1], 'Besitze insgesamt ' + fmt(x[0]) + ' Gebäude.', () => totalBuildings() >= x[0]));
A('asl0', 'Gebäude', '🔁', 'Umentschieden', 'Verkaufe ein Gebäude. Manchmal muss man loslassen.', () => S.sold >= 1);

[[1, 'Erste Verbesserung'], [10, 'Tüftlerin'], [25, 'Optimierer'], [50, 'Perfektionistin'], [100, 'Upgrade-Fan'], [150, 'Upgrade-Sammler']]
  .forEach((x, k) => A('au' + k, 'Upgrades', '⬆️', x[1], 'Kaufe ' + x[0] + ' Upgrade' + (x[0] === 1 ? '' : 's') + '.', () => upCount() >= x[0]));

[[1, 'Glückspilz'], [7, 'Goldfischer'], [27, 'Goldgräberin'], [77, 'Goldrausch'], [777, 'Goldfisch-Magnet']]
  .forEach((x, k) => A('ag' + k, 'Goldfische', '✨', x[1], 'Fange ' + x[0] + ' Goldfisch' + (x[0] === 1 ? '' : 'e') + '.', () => S.golden >= x[0]));

[[1, 'Erste Maus'], [10, 'Mausefalle auf vier Pfoten'], [50, 'Schrecken der Mäuse'], [100, 'Mäuse-Sheriff']]
  .forEach((x, k) => A('am' + k, 'Events', '🐁', x[1], 'Fange ' + x[0] + ' ' + (x[0] === 1 ? 'Maus' : 'Mäuse') + '.', () => S.mice >= x[0]));
[[1, 'Gurkenheld'], [10, 'Salatprofi'], [50, 'Gurkenflüsterin']]
  .forEach((x, k) => A('acu' + k, 'Events', '🥒', x[1], 'Entsorge ' + x[0] + ' Gurke' + (x[0] === 1 ? '' : 'n') + ' rechtzeitig.', () => S.cukes >= x[0]));
A('acs0', 'Events', '😱', 'Iiih, eine Gurke!', 'Lass dich einmal von einer Gurke erschrecken.', () => S.scared >= 1);
[[1, 'Roter Punkt'], [10, 'Punktejägerin'], [50, 'Laser-Legende']]
  .forEach((x, k) => A('al' + k, 'Events', '🔴', x[1], 'Spiele ' + mal(x[0]) + ' Laserjagd.', () => S.laserGames >= x[0]));
[[20, 'Treffsicher'], [35, 'Adleraugen']]
  .forEach((x, k) => A('alb' + k, 'Events', '🎯', x[1], 'Triff den roten Punkt ' + x[0] + '-mal in einer Runde.', () => S.laserBest >= x[0]));
[[1, 'Hust!'], [10, 'Fellknäuel-Sammlerin'], [50, 'Haarball-Händler']]
  .forEach((x, k) => A('ahb' + k, 'Events', '🟤', x[1], 'Öffne ' + x[0] + ' Haarbäll' + (x[0] === 1 ? '' : 'e') + '.', () => S.hairballs >= x[0]));
[[3, 'Gewohnheitstier'], [7, 'Eine Woche voller Futter'], [30, 'Napf-Treue']]
  .forEach((x, k) => A('ad' + k, 'Events', '🥣', x[1], 'Hol dir ' + x[0] + ' Tage in Folge den Futternapf.', () => S.bestStreak >= x[0]));

[[1, 'Erste Karte'], [5, 'Kleine Sammlung'], [10, 'Katzenfreundin'], [20, 'Katzennarr'], [CARDS.length, 'Vollständiges Album']]
  .forEach((x, k) => A('acd' + k, 'Sammlung', '🃏', x[1], 'Sammle ' + x[0] + ' verschiedene Katzenkarte' + (x[0] === 1 ? '' : 'n') + '.', () => uniqueCards() >= x[0]));
A('acl0', 'Sammlung', '⭐', 'Fünf-Sterne-Katze', 'Bringe eine Katzenkarte auf Stufe 5.', () => CARDS.some(c => (S.cards[c.id] || 0) >= 5));
A('acr0', 'Sammlung', '🏆', 'Legendärer Fund', 'Finde eine legendäre Katzenkarte.', () => CARDS.some(c => c.r === 'l' && S.cards[c.id]));
A('acm0', 'Sammlung', '🦄', 'Mythos', 'Finde eine mythische Katzenkarte.', () => CARDS.some(c => c.r === 'm' && S.cards[c.id]));
A('aco0', 'Sammlung', '👗', 'Modebewusst', 'Zieh Yuumi ein Accessoire an.', () => !!(S.cos.hat || S.cos.face || S.cos.neck));
A('aco1', 'Sammlung', '🎩', 'Volle Garderobe', 'Schalte alle Outfits frei.', () => COS.every(c => S.cosU[c.id]));

[[1, 'Erster Ausflug'], [10, 'Weltenbummlerin'], [50, 'Abenteurer'], [100, 'Expeditionsleitung']]
  .forEach((x, k) => A('aex' + k, 'Expeditionen', '🧳', x[1], 'Schließe ' + x[0] + ' Expedition' + (x[0] === 1 ? '' : 'en') + ' ab.', () => S.expDone >= x[0]));
A('aexm', 'Expeditionen', '🌕', 'Mondlandung', 'Bring eine Expedition vom Mond zurück.', () => !!S.expKinds.d4);
A('aexk', 'Expeditionen', '📦', 'Größer als gedacht', 'Bring eine Expedition aus dem Inneren des Kartons zurück.', () => !!S.expKinds.d5);

[[1, 'Wiedergeboren'], [5, 'Fast neun Leben'], [20, 'Ewige Katze']]
  .forEach((x, k) => A('aa' + k, 'Wiedergeburt', '🌟', x[1], 'Werde ' + mal(x[0]) + ' wiedergeboren.', () => S.ascensions >= x[0]));
A('arn0', 'Wiedergeburt', '✏️', 'Namensgeberin', 'Gib deiner Fischfabrik einen eigenen Namen.', () => !!S.name);

// Geheime Erfolge
A('hs0', 'Geheim', '🌙', 'Nachteule', 'Spiele mitten in der Nacht (zwischen 0 und 5 Uhr).', () => !!S.flags.night, true);
A('hs1', 'Geheim', '😨', 'Schreckhaft', 'Lass dich 5-mal von einer Gurke erschrecken.', () => S.scared >= 5, true);
A('hs2', 'Geheim', '🪞', 'Selbstverliebt', 'Benenne die Fabrik nach Yuumi.', () => !!S.flags.self, true);
A('hs3', 'Geheim', '🔤', 'Hartnäckig', 'Tippe 25-mal auf den Namen der Fabrik.', () => S.titleTaps >= 25, true);
A('hs4', 'Geheim', '🧘', 'Die Ruhe selbst', 'Lass Yuumi 10 Minuten lang in Ruhe (bei offenem Spiel).', () => !!S.flags.patient, true);
A('hs5', 'Geheim', '👑', 'Kiryu-Fan', 'Benenne die Fabrik nach Kiryu.', () => !!S.flags.kiryu, true);
A('hs6', 'Geheim', '⏱️', 'Speedrun', 'Fange in einer Runde 1 Mio. Fische in weniger als 15 Minuten.', () => !!S.flags.speed, true);
A('hs7', 'Geheim', '🐭', 'Mäusefreund', 'Fange in einer Runde 1 Mio. Fische ohne einen einzigen Mäusefänger.', () => !!S.flags.mousefriend, true);
A('hs8', 'Geheim', '🐶', 'Falsches Tier', 'Versuche, die Fabrik nach einem Hund zu benennen.', () => !!S.flags.dog, true);
A('hs9', 'Geheim', '🫣', 'Trotz Gurke', 'Streichle Yuumi 50-mal während eines Gurkenschrecks.', () => (S.flags.scaredClicks || 0) >= 50, true);

const ACH_BY_ID = {};
ACH.forEach(a => { ACH_BY_ID[a.id] = a; });

/* ================================================================
   ZUSTAND, SPEICHERN, LADEN
   ================================================================ */
function freshState() {
  const now = Date.now();
  return {
    v: VERSION, fish: 0, runFish: 0, allTime: 0, clicks: 0, handmade: 0, golden: 0,
    b: B.map(() => 0), up: {}, ach: {},
    lives: 0, livesEarned: 0, ascensions: 0, pUp: {},
    buyMode: 1, sellMode: false,
    opts: { sound: true, rain: true, bubbles: true, cuke: true, fmt: 'de' },
    lastSave: now, created: now, runStart: now, playTime: 0,
    name: '', bestCombo: 0,
    mice: 0, miceMissed: 0, cukes: 0, cukeSeen: 0, scared: 0,
    laserGames: 0, laserBest: 0, laserAt: 0,
    hairballs: 0, hbCount: 0, hbReady: false,
    cards: {}, cardsNew: {},
    exp: [], expDone: 0, expKinds: {},
    dailyLast: '', streak: 0, bestStreak: 0,
    cos: { fur: 'f0', hat: '', face: '', neck: '' }, cosU: { f0: 1 },
    sold: 0, titleTaps: 0, flags: {}
  };
}
let S = freshState();
let achN = 0;
let migrated = false;

function applySave(o) {
  if (!o || typeof o !== 'object') return false;
  const f = freshState();
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d;
  const int = (v, d) => Math.floor(num(v, d));
  ['fish', 'runFish', 'allTime', 'handmade', 'playTime'].forEach(k => { f[k] = num(o[k], 0); });
  ['clicks', 'golden', 'lives', 'livesEarned', 'ascensions', 'bestCombo', 'mice', 'miceMissed', 'cukes', 'cukeSeen',
   'scared', 'laserGames', 'laserBest', 'hairballs', 'hbCount', 'expDone', 'streak', 'bestStreak', 'sold', 'titleTaps']
    .forEach(k => { f[k] = int(o[k], 0); });
  f.allTime = Math.max(f.allTime, f.runFish);
  f.b = B.map((_, i) => int(o.b && o.b[i], 0));
  if (o.up) Object.keys(o.up).forEach(k => { if (UP_BY_ID[k]) f.up[k] = 1; });
  if (o.ach) Object.keys(o.ach).forEach(k => { if (ACH_BY_ID[k]) f.ach[k] = num(o.ach[k], 1) || 1; });
  if (o.pUp) Object.keys(o.pUp).forEach(k => { if (PUP_BY_ID[k]) f.pUp[k] = 1; });
  if (o.cards) Object.keys(o.cards).forEach(k => { if (CARD_BY_ID[k]) f.cards[k] = clamp(int(o.cards[k], 0), 0, 99); });
  if (o.cardsNew) Object.keys(o.cardsNew).forEach(k => { if (CARD_BY_ID[k]) f.cardsNew[k] = 1; });
  if (o.cosU) Object.keys(o.cosU).forEach(k => { if (COS_BY_ID[k]) f.cosU[k] = 1; });
  if (o.cos && typeof o.cos === 'object') {
    COS_SLOTS.forEach(sl => {
      const id = o.cos[sl.id];
      if (id && COS_BY_ID[id] && COS_BY_ID[id].slot === sl.id) f.cos[sl.id] = id;
    });
  }
  if (Array.isArray(o.exp)) {
    o.exp.forEach(e => {
      if (e && DEST_BY_ID[e.d] && num(e.start, 0) && num(e.end, 0)) f.exp.push({ d: e.d, start: e.start, end: e.end, fish: num(e.fish, 100) });
    });
  }
  if (o.expKinds) Object.keys(o.expKinds).forEach(k => { if (DEST_BY_ID[k]) f.expKinds[k] = int(o.expKinds[k], 0); });
  if (o.flags && typeof o.flags === 'object') Object.keys(o.flags).forEach(k => { f.flags[k] = num(o.flags[k], 1); });
  f.hbReady = !!o.hbReady;
  f.laserAt = num(o.laserAt, 0);
  f.dailyLast = typeof o.dailyLast === 'string' ? o.dailyLast.slice(0, 10) : '';
  f.name = typeof o.name === 'string' ? o.name.slice(0, 28) : '';
  f.buyMode = (o.buyMode === 'max' || o.buyMode === 10 || o.buyMode === 100) ? o.buyMode : 1;
  f.sellMode = !!o.sellMode;
  if (o.opts && typeof o.opts === 'object') {
    ['sound', 'rain', 'bubbles', 'cuke'].forEach(k => { if (typeof o.opts[k] === 'boolean') f.opts[k] = o.opts[k]; });
    if (o.opts.fmt === 'de' || o.opts.fmt === 'short' || o.opts.fmt === 'sci') f.opts.fmt = o.opts.fmt;
  }
  if (o.v !== VERSION) f.opts.sound = true;   // neue Spielgeräusche: einmalig einschalten
  f.lastSave = num(o.lastSave, Date.now());
  f.created = num(o.created, Date.now());
  f.runStart = num(o.runStart, Date.now());
  S = f;
  achN = Object.keys(S.ach).length;
  numFmt = S.opts.fmt;
  cardCache = null;
  return true;
}
function load() {
  try {
    let raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      raw = localStorage.getItem(OLD_SAVE_KEY);
      if (raw) migrated = true;
    }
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
    const o = JSON.parse(decodeURIComponent(escape(atob(String(str).trim()))));
    if (!applySave(o)) return false;
    S.lastSave = Date.now();
    save();
    return true;
  } catch (e) { return false; }
}

/* ================================================================
   SPIELLOGIK: Werte & Formeln
   ================================================================ */
let cardCache = null;
function uniqueCards() { let n = 0; for (let k = 0; k < CARDS.length; k++) if (S.cards[CARDS[k].id]) n++; return n; }
function upCount() { return Object.keys(S.up).length; }
function totalBuildings() { let n = 0; for (let i = 0; i < S.b.length; i++) n += S.b[i]; return n; }
function cardBonus(type) {
  if (!cardCache) {
    cardCache = {};
    CARDS.forEach(c => {
      const lv = Math.min(5, S.cards[c.id] || 0);
      if (!lv) return;
      const add = c.v * lv;
      if (c.b === 'all') {
        cardCache.prod = (cardCache.prod || 0) + add;
        cardCache.click = (cardCache.click || 0) + add;
      } else cardCache[c.b] = (cardCache[c.b] || 0) + add;
    });
    if (uniqueCards() >= CARDS.length) cardCache.prod = (cardCache.prod || 0) + 25;
  }
  return cardCache[type] || 0;
}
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
  return (1 + 0.02 * S.livesEarned) * (S.pUp.p6 ? 1.1 : 1) * (S.pUp.p9 ? 1.25 : 1) * (S.pUp.p17 ? 2 : 1) *
    (1 + cardBonus('prod') / 100);
}
function cpsBase() {
  let s = 0;
  for (let i = 0; i < B.length; i++) if (S.b[i] > 0) s += S.b[i] * B[i].cps * bMult(i);
  return s;
}
function cpsNoBuff() { return cpsBase() * kittenMult() * permMult(); }

/* ---------- Buffs (positiv und negativ) ---------- */
let buffs = [];
function addBuff(kind, key, name, icon, mult, secs, bad) {
  buffs = buffs.filter(b => b.key !== key);
  buffs.push({ kind: kind, key: key, name: name, icon: icon, mult: mult, until: Date.now() + secs * 1000, bad: !!bad });
}
function buffMult(kind) {
  const now = Date.now();
  let m = 1;
  for (let k = 0; k < buffs.length; k++) if (buffs[k].kind === kind && buffs[k].until > now) m *= buffs[k].mult;
  return m;
}
function hasBuff(key) { const now = Date.now(); return buffs.some(b => b.key === key && b.until > now); }
function cps() { return cpsNoBuff() * buffMult('prod'); }

/* ---------- Klicks & Combo ---------- */
let combo = 0, lastClickAt = 0, lastManualClick = Date.now();
function comboCap() { return 50 + (S.up.cb1 ? 25 : 0) + cardBonus('combo'); }
function comboStep() { return S.up.cb2 ? 0.03 : 0.02; }
function comboMult() { return 1 + comboStep() * Math.max(0, combo - 1); }
function clickBase() {
  let base = 1;
  CLICK_UP.forEach((_, k) => { if (S.up['c' + k]) base *= 2; });
  if (S.pUp.p4) base *= 2;
  base *= 1 + cardBonus('click') / 100;
  let pct = 0;
  PCT_UP.forEach((_, k) => { if (S.up['x' + k]) pct += 0.01; });
  return base + cps() * pct;
}
function clickValue() { return clickBase() * buffMult('click'); }

function earn(g) {
  if (!(g > 0) || !isFinite(g)) return;
  S.fish += g; S.runFish += g; S.allTime += g;
}

/* ---------- Gebäude kaufen & verkaufen ---------- */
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
  if (S.sellMode) return S.buyMode === 'max' ? S.b[i] : Math.min(S.buyMode, S.b[i]);
  return S.buyMode === 'max' ? Math.max(1, maxAffordable(i)) : S.buyMode;
}
function sellValue(i, n) {
  if (n <= 0) return 0;
  const from = S.b[i] - n;
  const start = B[i].base * Math.pow(GROWTH, from);
  return start * (Math.pow(GROWTH, n) - 1) / (GROWTH - 1) * discount() * 0.25;
}

/* ---------- Offline & Wiedergeburt ---------- */
function offlineEff() { return Math.min(1, 0.5 + (S.pUp.p5 ? 0.25 : 0) + (S.pUp.p10 ? 0.25 : 0) + cardBonus('offline') / 100); }
function offlineCap() { return (S.pUp.p5 ? 12 : 8) * 3600; }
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

/* ---------- Upgrades ---------- */
function upAvail(u) {
  if (S.up[u.id]) return false;
  if (u.type === 'build') return S.b[u.i] >= u.req;
  if (u.type === 'kit') return milk() >= u.milk;
  if (u.type === 'special') return u.req();
  return S.allTime >= u.cost * 0.1;
}

/* ---------- Karten ---------- */
function dropMult() { return (1 + cardBonus('drop') / 100) * (S.pUp.p13 ? 1.5 : 1); }
function rollCard(boost) {
  boost = boost || 0;
  const factor = { c: 1, r: 1 + boost, e: 1 + boost * 1.5, l: 1 + boost * 2, m: 1 + boost * 2.5 };
  const rar = weighted(RAR, r => r.w * factor[r.id]);
  return pick(CARDS.filter(c => c.r === rar.id));
}

/* ---------- Expeditionen ---------- */
function expSlots() { return 1 + (S.up.ex2 ? 1 : 0) + (S.pUp.p15 ? 1 : 0); }
function expMult() { return 1 + (S.up.ex3 ? 0.5 : 0) + cardBonus('exp') / 100; }
function expFish(d) { return Math.max(100, d.min * 60 * cpsNoBuff() * d.f * expMult()); }

/* ---------- Ereignis-Zeiten ---------- */
function goldenDelay() {
  let f = 1 + (S.pUp.p2 ? 0.25 : 0);
  if (S.up.gf1) f *= 1.15;
  if (S.up.gf3) f *= 1.15;
  f *= 1 + cardBonus('gold') / 100;
  return rnd(90, 240) / f * 1000;
}
function goldenLife() { return (S.pUp.p3 ? 26 : 13) * 1000; }
function goldenPower() { return S.pUp.p16 ? 1.2 : 1; }
function buffDur() { return S.up.gf2 ? 1.2 : 1; }
function mouseDelay() { return rnd(150, 330) / (S.up.mo1 ? 1.3 : 1) * 1000; }
function cukeDelay() { return rnd(360, 720) * 1000; }
function cukeLife() { return (S.up.cu1 ? 20 : 10) * 1000; }
function scareMult() {
  const strength = (S.pUp.p14 ? 0.2 : 0.5) * (1 - Math.min(0.75, cardBonus('cuke') / 100));
  return 1 - strength;
}
function hairballEvery() { return S.up.hb1 ? 150 : 300; }
function laserCooldown() { return (S.up.lp2 ? 300 : 600) * 1000; }
function laserReadyIn() { return Math.max(0, S.laserAt + laserCooldown() - Date.now()); }
function dailyReady() { return S.dailyLast !== dayKey(); }
function factoryName() { return S.name || DEFAULT_NAME; }

/* ================================================================
   AUSSEHEN
   ================================================================ */
const CSS = `
.cc,.ccx{--g:#c8aa6e;--g2:#f0d9a0;--pk:#ff9fd6;--tx:#ece5d3;--mu:#a99b78;--fa:#6f6347;--ln:rgba(200,170,110,.18);--ln2:rgba(200,170,110,.42);--cd:rgba(255,255,255,.035);--cd2:rgba(255,255,255,.07);--ok:#7ddc8a;--bad:#e0766b}
.cc{max-width:1240px;margin:0 auto 34px;display:grid;grid-template-columns:minmax(320px,440px) 1fr;gap:18px;align-items:start;color:var(--tx);font-variant-numeric:tabular-nums}
.cc *,.ccx *{box-sizing:border-box}
.cc button,.ccx button{font:inherit;color:inherit}
@media(max-width:900px){.cc{grid-template-columns:1fr}}
.cc-left{position:sticky;top:calc(var(--header-h,62px) + 12px)}
@media(max-width:900px){.cc-left{position:static}}

/* ---------- Bühne ---------- */
.cc-stage{position:relative;overflow:hidden;border-radius:24px;border:1px solid var(--ln2);min-height:590px;padding:16px 14px 84px;display:flex;flex-direction:column;align-items:center;
  background:radial-gradient(120% 70% at 50% 0%,#33205a 0%,#1b1132 48%,#0e0a1c 100%);box-shadow:inset 0 0 70px rgba(138,107,216,.16),0 18px 44px rgba(0,0,0,.45);
  user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation;transition:border-color .3s,box-shadow .3s}
@media(max-width:520px){.cc-stage{min-height:560px;border-radius:20px}}
.cc-stage.frenzy{border-color:var(--pk);box-shadow:inset 0 0 70px rgba(255,159,214,.25),0 0 26px rgba(255,159,214,.25)}
.cc-stage.clickfrenzy{border-color:#ffd24a;box-shadow:inset 0 0 70px rgba(255,210,74,.22),0 0 26px rgba(255,210,74,.25)}
.cc-stage.scared{border-color:#7fd36b;box-shadow:inset 0 0 70px rgba(127,211,107,.22)}
.cc-stage.shake{animation:ccshakeS .5s ease-in-out}
.cc-sky{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.9;
  background-image:radial-gradient(1.6px 1.6px at 12% 16%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 27% 7%,#fff 50%,transparent 51%),radial-gradient(1.4px 1.4px at 44% 22%,#ffe9b8 50%,transparent 51%),
  radial-gradient(1.1px 1.1px at 63% 11%,#fff 50%,transparent 51%),radial-gradient(1.6px 1.6px at 82% 25%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 91% 8%,#cfe6ff 50%,transparent 51%),
  radial-gradient(1.3px 1.3px at 7% 38%,#fff 50%,transparent 51%),radial-gradient(1.1px 1.1px at 95% 44%,#fff 50%,transparent 51%),radial-gradient(1.4px 1.4px at 18% 58%,#ffe9b8 50%,transparent 51%),
  radial-gradient(1px 1px at 86% 62%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 35% 3%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 73% 36%,#fff 50%,transparent 51%);
  animation:cctwinkle 5s ease-in-out infinite alternate}
@keyframes cctwinkle{from{opacity:.55}to{opacity:1}}
.cc-moon{position:absolute;top:18px;right:18px;width:38px;height:38px;border-radius:50%;z-index:0;pointer-events:none;opacity:.8;
  background:radial-gradient(circle at 64% 40%,rgba(200,170,110,.5) 0 4px,transparent 5px),radial-gradient(circle at 36% 66%,rgba(200,170,110,.45) 0 3px,transparent 4px),radial-gradient(circle at 35% 32%,#fffbe6,#f0d9a0 60%,#c8aa6e);
  box-shadow:0 0 30px rgba(240,217,160,.45)}
.cc-snow,.cc-rain{position:absolute;inset:0;z-index:1;overflow:hidden;pointer-events:none}
.cc-flake{position:absolute;top:-10px;width:6px;height:6px;border-radius:50%;background:#fff;opacity:.75;animation:ccsnow linear forwards}
@keyframes ccsnow{to{transform:translate(var(--dx,20px),640px)}}
.cc-drop{position:absolute;top:-34px;opacity:.3;animation:ccfall linear forwards}
@keyframes ccfall{to{transform:translateY(660px) rotate(28deg)}}

.cc-top{position:relative;z-index:4;text-align:center;width:100%;transition:opacity .3s}
.cc-titlebar{display:flex;align-items:center;justify-content:center;gap:6px;margin-bottom:2px}
.cc-title{max-width:78%;border:0;background:none;padding:2px 6px;border-radius:8px;cursor:pointer;font-size:.72rem;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--pk);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;-webkit-tap-highlight-color:transparent}
.cc-title.wiggle{animation:ccwig .4s ease-in-out}
.cc-edit{width:26px;height:26px;border-radius:8px;border:1px solid rgba(255,159,214,.3);background:rgba(255,159,214,.08);cursor:pointer;font-size:.72rem;line-height:1;padding:0}
.cc-fish{font-size:2.2rem;font-weight:850;color:#fff;line-height:1.1;text-shadow:0 2px 16px rgba(255,159,214,.45);word-break:break-word}
.cc-fish small{font-size:.38em;font-weight:800;color:var(--pk);margin-left:8px;text-transform:uppercase;letter-spacing:.14em}
.cc-cps{color:#cdb9f5;font-size:.88rem;margin-top:2px}
.cc-cps b{color:#fff}
.cc-buffs{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:8px;min-height:26px}
.cc-buff{font-size:.72rem;font-weight:700;padding:3px 10px;border-radius:999px;background:rgba(255,159,214,.14);border:1px solid var(--pk);color:#ffd9ef;white-space:nowrap}
.cc-buff.click{background:rgba(255,210,74,.14);border-color:#ffd24a;color:#ffeaa8}
.cc-buff.bad{background:rgba(127,211,107,.14);border-color:#7fd36b;color:#d6ffcc}

/* ---------- Katze ---------- */
.cc-catwrap{position:relative;z-index:3;width:min(72vw,292px);margin:10px auto 0}
.cc-cat{display:block;width:100%;aspect-ratio:440/430;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
  animation:ccidle 3.4s ease-in-out infinite;filter:drop-shadow(0 16px 22px rgba(0,0,0,.55))}
.cc-cat:focus-visible{outline:3px solid var(--pk);outline-offset:6px;border-radius:24px}
@keyframes ccidle{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.cc-stage.scared .cc-cat{animation:ccscared .35s ease-in-out infinite}
@keyframes ccscared{0%,100%{transform:translate(0,0)}25%{transform:translate(-3px,-2px)}75%{transform:translate(3px,1px)}}
.cc-cat-in{position:relative;width:100%;height:100%;pointer-events:none}
.cc-fur,.cc-acc{position:absolute;inset:0;width:100%;height:100%}
.cc-fur svg{width:100%;height:100%;display:block}
.cc-acc{overflow:visible}
.cc-fur.rainbow{animation:ccrainbow 6s linear infinite}
@keyframes ccrainbow{from{filter:hue-rotate(0deg) saturate(2.2)}to{filter:hue-rotate(360deg) saturate(2.2)}}
.cc-bubble{position:absolute;z-index:6;left:50%;top:38px;transform:translate(-50%,-100%);width:max-content;max-width:min(290px,84vw);padding:9px 14px;border-radius:16px;
  background:#fffaf0;color:#2b1d3a;font-size:.84rem;font-weight:700;line-height:1.35;text-align:center;box-shadow:0 10px 26px rgba(0,0,0,.45);cursor:pointer;animation:ccpop .22s ease-out}
.cc-bubble::after{content:'';position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-top-color:#fffaf0;border-bottom:0}
.cc-bubble[hidden]{display:none}
.cc-combo{position:absolute;z-index:5;right:-8px;top:34%;padding:6px 11px;border-radius:14px;background:linear-gradient(180deg,#ff9fd6,#cf4f97);color:#fff;font-weight:900;font-size:1rem;line-height:1.05;text-align:center;
  box-shadow:0 6px 18px rgba(207,79,151,.5);transform:rotate(8deg);opacity:0;transition:opacity .25s,transform .12s;pointer-events:none}
.cc-combo.on{opacity:1}
.cc-combo.bump{transform:rotate(8deg) scale(1.16)}
.cc-combo small{display:block;font-size:.56rem;font-weight:900;letter-spacing:.08em;text-transform:uppercase;opacity:.92}
.cc-robo{position:absolute;z-index:4;left:-6px;top:58%;font-size:1.6rem;pointer-events:none;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))}
.cc-robo.tap{animation:cctap .35s ease-out}
@keyframes cctap{0%{transform:translateX(0)}50%{transform:translateX(10px) rotate(-12deg)}100%{transform:translateX(0)}}
.cc-hint{position:relative;z-index:4;margin-top:8px;font-size:.82rem;color:#cdb9f5;text-align:center;transition:opacity .4s;pointer-events:none}
.cc-hint.gone{opacity:0}
.cc-actions{position:relative;z-index:4;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px;min-height:40px}
.cc-act{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;border:1px solid var(--ln2);background:rgba(22,15,38,.9);color:var(--g2);font-weight:800;font-size:.84rem;cursor:pointer;
  -webkit-tap-highlight-color:transparent;box-shadow:0 4px 14px rgba(0,0,0,.35);transition:transform .1s,border-color .15s}
.cc-act:active{transform:scale(.97)}
.cc-act[hidden]{display:none}
.cc-act.glow{border-color:var(--pk);color:#ffe3f3;animation:ccglow 1.6s ease-in-out infinite}
.cc-act:disabled{opacity:.55;cursor:default;animation:none}
@keyframes ccglow{0%,100%{box-shadow:0 0 0 0 rgba(255,159,214,.55)}50%{box-shadow:0 0 0 8px rgba(255,159,214,0)}}
.cc-milk{position:absolute;left:0;right:0;bottom:0;height:var(--milk,10%);z-index:2;pointer-events:none;transition:height 1.4s ease;background:linear-gradient(rgba(244,239,255,.30),rgba(205,185,245,.45))}
.cc-milk::before{content:'';position:absolute;left:0;right:0;top:-13px;height:14px;animation:ccwave 7s linear infinite;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 14' preserveAspectRatio='none'%3E%3Cpath d='M0 14V7Q20 0 40 7T80 7V14Z' fill='%23f4efff' fill-opacity='.30'/%3E%3C/svg%3E") repeat-x;background-size:80px 14px}
@keyframes ccwave{to{background-position-x:80px}}

/* ---------- Effekte ---------- */
.cc-float{position:absolute;z-index:8;pointer-events:none;font-weight:900;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.8),0 0 12px var(--pk);animation:ccfloat .95s ease-out forwards;white-space:nowrap}
@keyframes ccfloat{from{opacity:1;transform:translate(-50%,0)}to{opacity:0;transform:translate(-50%,-72px)}}
.cc-spark{position:absolute;z-index:7;pointer-events:none;font-size:16px;animation:ccspark .8s ease-out forwards}
@keyframes ccspark{from{opacity:1;transform:translate(0,0) scale(1)}to{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.5) rotate(120deg)}}
@keyframes ccpop{from{opacity:0;scale:.85}to{opacity:1;scale:1}}
@keyframes ccwig{0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}
@keyframes ccshakeS{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(3px)}}
@keyframes ccfade{from{opacity:0}to{opacity:1}}

/* ---------- Ereignisse auf der Bühne ---------- */
.cc-mouse{position:absolute;left:0;bottom:16px;z-index:6;width:60px;height:46px;border:0;padding:0;background:none;cursor:pointer;font-size:34px;line-height:46px;text-align:center;
  animation-name:ccmouse;animation-timing-function:linear;animation-fill-mode:forwards;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.cc-mouse span{display:inline-block;transform:scaleX(-1);animation:cchop .3s ease-in-out infinite alternate}
.cc-mouse.rtl{animation-name:ccmouserev}
.cc-mouse.rtl span{transform:none}
@keyframes ccmouse{from{transform:translateX(-70px)}to{transform:translateX(var(--w,500px))}}
@keyframes ccmouserev{from{transform:translateX(var(--w,500px))}to{transform:translateX(-70px)}}
@keyframes cchop{from{translate:0 0}to{translate:0 -6px}}
.cc-hairball{position:absolute;z-index:6;right:-16px;bottom:-6px;width:62px;height:62px;border:0;padding:0;background:none;cursor:pointer;
  animation:ccwobble 1.1s ease-in-out infinite;filter:drop-shadow(0 6px 10px rgba(0,0,0,.55));-webkit-tap-highlight-color:transparent}
.cc-hairball[hidden]{display:none}
.cc-hairball svg{width:100%;height:100%;display:block;pointer-events:none}
@keyframes ccwobble{0%,100%{transform:rotate(-8deg) translateY(0)}50%{transform:rotate(8deg) translateY(-6px)}}
.cc-dot{position:absolute;z-index:9;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:0;padding:0;cursor:crosshair;
  background:radial-gradient(circle,#fff 0 12%,#ff2b2b 30%,rgba(255,43,43,.35) 55%,transparent 70%);box-shadow:0 0 18px 6px rgba(255,40,40,.55);
  transition:left .26s cubic-bezier(.2,.9,.3,1),top .26s cubic-bezier(.2,.9,.3,1);-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.cc-dot::before{content:'';position:absolute;inset:-14px;border-radius:50%}
.cc-dot[hidden]{display:none}
.cc-laserhud{position:absolute;z-index:9;top:14px;left:50%;transform:translateX(-50%);padding:7px 16px;border-radius:999px;background:rgba(48,0,6,.85);border:1px solid #ff5a5a;color:#ffd0d0;font-weight:850;font-size:.9rem;white-space:nowrap}
.cc-laserhud[hidden]{display:none}
.cc-stage.laser-on .cc-top{opacity:.18}
.cc-stage.laser-on{border-color:#ff5a5a}

/* ---------- Ticker ---------- */
.cc-ticker{margin-top:10px;padding:10px 14px;border-radius:14px;border:1px solid var(--ln);background:rgba(255,255,255,.03);color:#c9b98e;font-size:.82rem;line-height:1.4;min-height:42px;transition:opacity .45s;cursor:pointer}
.cc-ticker.fade{opacity:0}

/* ---------- Rechte Seite ---------- */
.cc-right{background:rgba(255,255,255,.03);border:1px solid var(--ln);border-radius:22px;overflow:hidden;min-width:0}
.cc-nav{display:flex;flex-wrap:wrap;gap:4px;padding:8px;background:rgba(0,0,0,.22);border-bottom:1px solid var(--ln)}
@media(max-width:640px){.cc-nav{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}}
.cc-nav::-webkit-scrollbar{display:none}
.cc-navb{position:relative;flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:12px;border:1px solid transparent;background:transparent;color:var(--mu);cursor:pointer;font-size:.84rem;font-weight:750;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.cc-navb:hover{color:var(--tx);background:var(--cd)}
.cc-navb.active{color:var(--g2);background:rgba(200,170,110,.14);border-color:var(--ln2)}
.cc-navb .bdg{min-width:18px;padding:1px 6px;border-radius:9px;background:var(--pk);color:#2b1040;font-size:.7rem;font-weight:900;line-height:1.4}
.cc-navb .bdg[hidden]{display:none}
.cc-panel{display:none;padding:14px}
.cc-panel.active{display:block;animation:ccfade .2s ease-out}
.cc-sec{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:18px 2px 9px;font-size:.72rem;font-weight:850;letter-spacing:.14em;text-transform:uppercase;color:var(--mu)}
.cc-sec:first-child{margin-top:2px}
.cc-sec span{letter-spacing:0;text-transform:none;font-weight:650;color:var(--g)}
.cc-text{font-size:.84rem;line-height:1.55;color:#cbbd98;margin:4px 2px 12px}
.cc-text b{color:#fff3d6}
.cc-empty{grid-column:1/-1;font-size:.84rem;color:var(--fa);padding:14px;text-align:center;border:1px dashed var(--ln);border-radius:14px}

/* ---------- Shop ---------- */
.cc-buybar{display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center}
.cc-seg{display:inline-flex;gap:2px;padding:3px;border-radius:12px;background:var(--cd);border:1px solid var(--ln)}
.cc-seg button{padding:6px 11px;border:0;border-radius:9px;background:transparent;color:var(--mu);font-weight:750;font-size:.8rem;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cc-seg button.on{background:rgba(200,170,110,.2);color:var(--g2)}
.cc-seg button.on.sell{background:rgba(224,118,107,.2);color:#ffb3aa}
.cc-upgrades{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
.cc-u{display:grid;grid-template-columns:40px 1fr auto;gap:10px;align-items:center;text-align:left;width:100%;padding:10px 12px;border-radius:14px;border:1px solid var(--ln2);
  background:linear-gradient(180deg,rgba(200,170,110,.09),rgba(200,170,110,.03));cursor:pointer;transition:transform .1s,border-color .15s;-webkit-tap-highlight-color:transparent}
.cc-u:hover{border-color:var(--g)}
.cc-u:active{transform:scale(.985)}
.cc-u.no{opacity:.55;border-color:var(--ln)}
.cc-u.owned{opacity:.6;border-color:rgba(125,220,138,.35);cursor:default}
.cc-u.special{border-color:rgba(255,159,214,.5);background:linear-gradient(180deg,rgba(255,159,214,.1),rgba(255,159,214,.03))}
.cc-u-ico{font-size:1.6rem;text-align:center;line-height:1}
.cc-u-main{display:flex;flex-direction:column;gap:2px;min-width:0}
.cc-u-main b{font-size:.88rem;color:#fff3d6;line-height:1.2}
.cc-u-main small{font-size:.75rem;color:var(--g2);opacity:.9;line-height:1.3}
.cc-u-main i{font-size:.72rem;color:var(--mu);line-height:1.3}
.cc-u-cost{font-size:.82rem;font-weight:850;color:var(--ok);white-space:nowrap}
.cc-u.no .cc-u-cost{color:var(--bad)}
.cc-more{display:block;width:100%;margin-top:8px;padding:8px;border-radius:12px;border:1px dashed var(--ln2);background:transparent;color:var(--g);font-size:.8rem;font-weight:750;cursor:pointer}
.cc-more[hidden]{display:none}
.cc-buildings{display:grid;gap:7px}
.cc-b{display:grid;grid-template-columns:48px 1fr auto;gap:12px;align-items:center;text-align:left;width:100%;padding:10px 12px;border-radius:15px;border:1px solid var(--ln2);
  background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));cursor:pointer;transition:transform .1s,border-color .15s,opacity .15s;-webkit-tap-highlight-color:transparent}
.cc-b:hover{border-color:var(--g)}
.cc-b:active{transform:scale(.988)}
.cc-b.no{opacity:.55;border-color:var(--ln)}
.cc-b.hide{display:none}
.cc-b.teaser{cursor:default;filter:grayscale(1);opacity:.35}
.cc-b.sell{border-color:rgba(224,118,107,.45)}
.cc-b-ico{width:48px;height:48px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:1.75rem;background:rgba(0,0,0,.25);border:1px solid var(--ln)}
.cc-b-main{display:flex;flex-direction:column;gap:1px;min-width:0}
.cc-b-name{font-weight:800;color:#fff3d6}
.cc-b-desc{font-size:.74rem;color:var(--mu);line-height:1.3}
.cc-b-cost{font-size:.84rem;font-weight:850;color:var(--ok)}
.cc-b.no .cc-b-cost{color:var(--bad)}
.cc-b.sell .cc-b-cost{color:#ffb38a}
.cc-b-info{font-size:.7rem;color:#b9a4ec}
.cc-b-count{font-size:1.9rem;font-weight:900;color:#4a3a1d;min-width:36px;text-align:right}
.cc-b.has .cc-b-count{color:var(--g)}

/* ---------- Expeditionen ---------- */
.cc-exps,.cc-dests{display:grid;gap:9px}
.cc-dests{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.cc-ex{position:relative;overflow:hidden;padding:12px 14px;border-radius:16px;border:1px solid var(--ln2);background:linear-gradient(180deg,rgba(79,163,255,.1),rgba(79,163,255,.03))}
.cc-ex-head{display:flex;align-items:center;gap:10px}
.cc-ex-ico{font-size:1.7rem;line-height:1}
.cc-ex-name{flex:1;font-weight:800;color:#fff3d6}
.cc-ex-time{font-size:.8rem;font-weight:800;color:#9fd0ff;white-space:nowrap}
.cc-ex-bar{height:7px;border-radius:7px;background:rgba(255,255,255,.08);overflow:hidden;margin:10px 0 2px}
.cc-ex-bar i{display:block;height:100%;border-radius:7px;background:linear-gradient(90deg,#3d7fd6,#9fd0ff);transition:width .5s linear}
.cc-ex.done{border-color:var(--pk);background:linear-gradient(180deg,rgba(255,159,214,.14),rgba(255,159,214,.04))}
.cc-ex.done .cc-ex-bar i{background:linear-gradient(90deg,#cf4f97,var(--pk))}
.cc-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid var(--g);background:rgba(200,170,110,.14);color:var(--g2);cursor:pointer;font-weight:800;font-size:.86rem;-webkit-tap-highlight-color:transparent;transition:transform .1s,filter .15s}
.cc-btn:active{transform:scale(.97)}
.cc-btn:hover{filter:brightness(1.12)}
.cc-btn.pink{border-color:var(--pk);color:#ffe3f3;background:rgba(255,159,214,.16)}
.cc-btn.blue{border-color:#6fb2ff;color:#dcedff;background:rgba(79,163,255,.16)}
.cc-btn.danger{border-color:#a14040;color:#ffb3b3;background:rgba(224,118,107,.12)}
.cc-btn.wide{width:100%}
.cc-btn:disabled{opacity:.42;cursor:not-allowed;filter:none}
.cc-dest{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:16px;border:1px solid var(--ln);background:var(--cd)}
.cc-dest.locked{opacity:.5}
.cc-dest-top{display:flex;align-items:center;gap:10px}
.cc-dest-top b{flex:1;color:#fff3d6}
.cc-dest p{font-size:.76rem;color:var(--mu);line-height:1.35;margin:0}
.cc-dest-meta{display:flex;flex-wrap:wrap;gap:6px}
.cc-pill{font-size:.7rem;font-weight:750;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid var(--ln);color:#d9cba6;white-space:nowrap}

/* ---------- Karten ---------- */
.cc-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:10px}
.cc-card{--rc:#9aa3ad;position:relative;aspect-ratio:3/4;border-radius:15px;border:2px solid var(--rc);padding:8px 6px;cursor:pointer;overflow:hidden;text-align:center;
  background:radial-gradient(120% 90% at 50% 18%,color-mix(in srgb,var(--rc) 38%,#1a1030),#120c20 72%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;
  box-shadow:0 6px 16px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent;transition:transform .12s}
.cc-card:active{transform:scale(.97)}
.cc-card .em{position:relative;font-size:2.4rem;line-height:1}
.cc-card .em i{position:absolute;right:-14px;bottom:-6px;font-size:1.1rem;font-style:normal}
.cc-card .nm{font-size:.66rem;font-weight:850;line-height:1.15;color:#fff}
.cc-card .st{font-size:.62rem;letter-spacing:.06em;color:var(--rc)}
.cc-card.locked{--rc:#3b3450;cursor:default;background:#120c20}
.cc-card.locked .em{filter:grayscale(1) brightness(.25)}
.cc-card.locked .nm{color:#5d5375}
.cc-card .new{position:absolute;top:6px;left:6px;padding:1px 6px;border-radius:6px;background:var(--pk);color:#2b1040;font-size:.56rem;font-weight:900}
.cc-card.r-m:not(.locked),.cc-bigcard.r-m{animation:ccmyth 3s linear infinite}
@keyframes ccmyth{0%{border-color:#ff6bd6}33%{border-color:#6bd6ff}66%{border-color:#ffe36b}100%{border-color:#ff6bd6}}
.cc-bonuslist{display:flex;flex-wrap:wrap;gap:6px;margin:0 2px 12px}

/* ---------- Garderobe ---------- */
.cc-wardrobe{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px}
.cc-w{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:14px;border:1px solid var(--ln);background:var(--cd);cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent}
.cc-w span{font-size:1.7rem;line-height:1}
.cc-w b{font-size:.74rem;color:#fff3d6}
.cc-w small{font-size:.64rem;color:var(--mu);line-height:1.25}
.cc-w.on{border-color:var(--pk);background:rgba(255,159,214,.12);box-shadow:0 0 14px rgba(255,159,214,.2)}
.cc-w.locked{cursor:default;opacity:.5}
.cc-w.locked span{filter:grayscale(1)}

/* ---------- Erfolge ---------- */
.cc-ach{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px}
.cc-a{aspect-ratio:1/1;border-radius:11px;border:1px solid var(--ln);background:rgba(0,0,0,.25);font-size:1.3rem;cursor:pointer;opacity:.42;padding:0;-webkit-tap-highlight-color:transparent}
.cc-a.on{opacity:1;border-color:var(--g);background:rgba(200,170,110,.12)}
.cc-a.sel{outline:2px solid var(--pk);outline-offset:1px}
.cc-a.secret.on{border-color:var(--pk);background:rgba(255,159,214,.12)}
.cc-ach-detail{min-height:42px;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid var(--ln);font-size:.82rem;line-height:1.45;color:#d9cba6;margin:8px 0 6px}
.cc-milkline{font-size:.82rem;line-height:1.5;color:#cbbd98;margin:0 2px 10px}

/* ---------- Statistik & Optionen ---------- */
.cc-kv{display:grid;grid-template-columns:1fr auto;gap:7px 14px;font-size:.86rem}
.cc-kv div:nth-child(odd){color:var(--mu)}
.cc-kv div:nth-child(even){text-align:right;color:#fff3d6;font-weight:700}
.cc-opt{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 2px;border-bottom:1px solid var(--ln);font-size:.88rem}
.cc-opt small{display:block;color:var(--mu);font-size:.74rem}
.cc-sw{position:relative;width:48px;height:28px;flex:0 0 auto;border-radius:14px;border:1px solid var(--ln2);background:rgba(255,255,255,.07);cursor:pointer;padding:0;transition:background .15s}
.cc-sw::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:var(--mu);transition:left .15s,background .15s}
.cc-sw.on{background:rgba(255,159,214,.28);border-color:var(--pk)}
.cc-sw.on::after{left:23px;background:var(--pk)}
.cc textarea{width:100%;min-height:84px;margin:8px 0;padding:10px;border-radius:12px;border:1px solid var(--ln);background:rgba(0,0,0,.25);color:#d9cba6;font-size:.74rem;word-break:break-all;resize:vertical;font-family:inherit}

/* ---------- Ebenen über der Seite ---------- */
.ccx-notes{position:fixed;left:12px;bottom:12px;z-index:960;display:flex;flex-direction:column;gap:6px;max-width:min(350px,78vw);pointer-events:none}
@media(max-width:760px){.ccx-notes{bottom:calc(var(--nav-h,66px) + 12px + env(safe-area-inset-bottom))}}
.ccx-note{padding:10px 14px;border-radius:13px;background:rgba(26,18,8,.95);border:1px solid var(--ln2);color:#f5ead0;font-size:.82rem;line-height:1.4;animation:ccnote .35s ease-out;box-shadow:0 6px 18px rgba(0,0,0,.5)}
.ccx-note.pink{border-color:var(--pk);background:rgba(42,16,48,.95)}
.ccx-note.ach{border-color:#ffd24a;background:rgba(40,30,6,.95)}
.ccx-note.out{opacity:0;transform:translateX(-12px);transition:opacity .4s,transform .4s}
@keyframes ccnote{from{opacity:0;transform:translateX(-20px)}to{opacity:1;transform:none}}
.ccx-golden,.ccx-cuke{position:fixed;z-index:950;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.ccx-golden{width:80px;height:56px;filter:drop-shadow(0 0 14px #ffd24a) drop-shadow(0 0 4px rgba(255,255,255,.5));animation:ccgold 1.6s ease-in-out infinite alternate,ccgoldin .4s ease-out}
.ccx-golden svg,.ccx-cuke svg{width:100%;height:100%;display:block;pointer-events:none}
.ccx-golden.out,.ccx-cuke.out{opacity:0;transition:opacity .6s}
@keyframes ccgold{from{transform:translateY(-6px) rotate(-6deg)}to{transform:translateY(6px) rotate(6deg)}}
@keyframes ccgoldin{from{opacity:0;scale:.2}to{opacity:1;scale:1}}
.ccx-cuke{width:118px;height:50px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.55));animation:cccuke .5s ease-in-out infinite,ccgoldin .4s ease-out}
.ccx-cuke .bar{position:absolute;left:12%;right:12%;bottom:-9px;height:5px;border-radius:3px;background:rgba(0,0,0,.45);overflow:hidden}
.ccx-cuke .bar i{display:block;height:100%;width:100%;background:#7fd36b;animation:ccbar linear forwards}
@keyframes ccbar{from{width:100%}to{width:0}}
@keyframes cccuke{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg) translateY(-3px)}}
.ccx-modal{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,4,12,.74);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:ccfade .18s ease-out}
.ccx-modal[hidden]{display:none}
.ccx-box{width:100%;max-width:390px;max-height:88vh;overflow:auto;padding:22px;border-radius:24px;background:#171126;border:1px solid var(--ln2);color:var(--tx);text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.6);animation:ccpop .25s ease-out}
.ccx-box h3{font-size:1.15rem;margin:0 0 6px;color:#fff}
.ccx-box p{font-size:.88rem;line-height:1.5;color:#d9cba6;margin:0 0 14px}
.ccx-box .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px}
.ccx-box input[type="text"]{width:100%;padding:11px 14px;margin:4px 0 12px;border-radius:12px;border:1px solid var(--ln2);background:rgba(0,0,0,.3);color:#fff;font-size:16px;font-family:inherit;outline:none}
.ccx-box input[type="text"]:focus{border-color:var(--pk)}
.ccx-loot{display:flex;flex-direction:column;gap:6px;margin:0 0 14px;text-align:left}
.ccx-loot div{padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid var(--ln);font-size:.86rem}
.cc-bigcard{--rc:#9aa3ad;position:relative;width:200px;aspect-ratio:3/4;margin:4px auto 14px;border-radius:22px;border:3px solid var(--rc);overflow:hidden;
  background:radial-gradient(120% 90% at 50% 18%,color-mix(in srgb,var(--rc) 45%,#1a1030),#120c20 72%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:14px;
  box-shadow:0 0 40px color-mix(in srgb,var(--rc) 45%,transparent);animation:ccflip .6s cubic-bezier(.2,.9,.3,1.2)}
.cc-bigcard::after{content:'';position:absolute;inset:-40%;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.28) 50%,transparent 60%);animation:ccshine 2.4s ease-in-out infinite}
.cc-bigcard .em{position:relative;font-size:4.4rem;line-height:1}
.cc-bigcard .em i{position:absolute;right:-22px;bottom:-8px;font-size:2rem;font-style:normal}
.cc-bigcard .nm{font-size:1rem;font-weight:900;color:#fff;line-height:1.2}
.cc-bigcard .st{font-size:.76rem;font-weight:800;letter-spacing:.08em;color:var(--rc);text-transform:uppercase}
.cc-bigcard .stars{font-size:.9rem;letter-spacing:2px;color:#ffd24a}
@keyframes ccflip{from{transform:perspective(700px) rotateY(90deg) scale(.8);opacity:0}to{transform:none;opacity:1}}
@keyframes ccshine{0%{transform:translateX(-60%)}60%,100%{transform:translateX(60%)}}

@media (prefers-reduced-motion: reduce){
  .cc-cat,.cc-sky,.cc-hairball,.ccx-golden,.ccx-cuke,.cc-fur.rainbow,.cc-bigcard::after{animation:none!important}
}
html.reduce-motion .cc *,html.reduce-motion .ccx *{animation-duration:.001ms!important;animation-iteration-count:1!important}
`;

/* ================================================================
   OBERFLÄCHE: Zustand der Anzeige
   ================================================================ */
let inited = false, visible = false, greeted = false;
let refs = {};
let rows = [];
let upSig = '', upExpanded = false;
let pupSig = '', expSig = '', cardsSig = '', wardSig = '', achSig = '';
let activePanel = 'shop';
let tickN = 0, lastTick = Date.now();
let curCps = 0, tkNoBuff = 0, tkKit = 1, tkPerm = 1;
let goldenEl = null, goldenKill = null, nextGolden = 0;
let mouseEl = null, nextMouse = 0;
let cukeEl = null, cukeKill = null, nextCuke = 0;
let laser = null;
let bubbleTimer = null, lastSay = 0, idleSaid = false;
let roboAcc = 0, comboBumpT = null;
let lastNews = '';
let modalQueue = [], modalOpen = false, modalHandler = null;
let achFresh = 0, cosFresh = 0;
let actx = null;

const PANELS = [
  ['shop', '🏪', 'Shop'], ['exp', '🧳', 'Expeditionen'], ['cards', '🃏', 'Sammlung'], ['ward', '👗', 'Garderobe'],
  ['ach', '🏆', 'Erfolge'], ['prestige', '🌟', 'Neun Leben'], ['stats', '📊', 'Statistik'], ['opts', '⚙️', 'Optionen']
];

const STATS = [
  ['Fische (aktuell)', () => fmt(S.fish)],
  ['Fische in dieser Runde', () => fmt(S.runFish)],
  ['Fische insgesamt', () => fmt(S.allTime)],
  ['Fische pro Sekunde', () => fmtRate(cps())],
  ['Fische pro Klick', () => fmtRate(clickValue())],
  ['Klicks', () => fmt(S.clicks)],
  ['Fische durch Streicheln', () => fmt(S.handmade)],
  ['Beste Combo', () => '×' + S.bestCombo + ' (max. ×' + comboCap() + ')'],
  ['Goldfische gefangen', () => fmt(S.golden)],
  ['Mäuse gefangen / entwischt', () => S.mice + ' / ' + S.miceMissed],
  ['Gurken entsorgt / erschreckt', () => S.cukes + ' / ' + S.scared],
  ['Laserjagden (Rekord)', () => S.laserGames + ' (' + S.laserBest + ' Treffer)'],
  ['Haarbälle geöffnet', () => fmt(S.hairballs)],
  ['Expeditionen abgeschlossen', () => fmt(S.expDone)],
  ['Katzenkarten', () => uniqueCards() + ' / ' + CARDS.length],
  ['Futternapf-Serie (Rekord)', () => S.streak + ' (' + S.bestStreak + ')'],
  ['Gebäude insgesamt', () => fmt(totalBuildings())],
  ['Upgrades gekauft', () => fmt(upCount())],
  ['Erfolge', () => achN + ' / ' + ACH.length],
  ['Milch', () => loc(milk(), 2, 2)],
  ['Wiedergeburten', () => fmt(S.ascensions)],
  ['Leben (frei / gesamt)', () => S.lives + ' / ' + S.livesEarned],
  ['Bonus durch Leben', () => '+' + loc(S.livesEarned * 2, 0, 0) + ' % Produktion'],
  ['Spielzeit', () => fmtTime(S.playTime)],
  ['Gestartet am', () => new Date(S.created).toLocaleDateString('de-DE')]
];

/* ================================================================
   OBERFLÄCHE: Aufbau
   ================================================================ */
function injectCss() {
  if (document.getElementById('cc-style')) return;
  const st = document.createElement('style');
  st.id = 'cc-style';
  st.textContent = CSS;
  document.head.appendChild(st);
}

function buildDom(root) {
  const catSvg = (typeof YUUMI_SVG !== 'undefined') ? YUUMI_SVG
    : '<svg viewBox="0 0 440 430"><text x="220" y="300" font-size="240" text-anchor="middle">🐱</text></svg>';
  root.innerHTML =
'<div class="cc">' +
  '<div class="cc-left">' +
    '<div class="cc-stage" id="cc-stage">' +
      '<div class="cc-sky"></div><div class="cc-moon"></div>' +
      '<div class="cc-snow" id="cc-snow"></div><div class="cc-rain" id="cc-rain"></div>' +
      '<div class="cc-top">' +
        '<div class="cc-titlebar"><button class="cc-title" id="cc-title" data-act="title"></button>' +
        '<button class="cc-edit" data-act="rename" aria-label="Fabrik umbenennen" title="Fabrik umbenennen">✏️</button></div>' +
        '<div class="cc-fish"><span id="cc-fish">0</span><small>Fische</small></div>' +
        '<div class="cc-cps">pro Sekunde: <b id="cc-cps">0</b></div>' +
        '<div class="cc-buffs" id="cc-buffs"></div>' +
      '</div>' +
      '<div class="cc-catwrap">' +
        '<div class="cc-bubble" id="cc-bubble" data-act="bubble" hidden></div>' +
        '<div class="cc-combo" id="cc-combo"></div>' +
        '<button class="cc-cat" id="cc-cat" aria-label="Yuumi streicheln"><div class="cc-cat-in" id="cc-cat-in">' +
          '<div class="cc-fur" id="cc-fur">' + catSvg + '</div>' +
          '<svg class="cc-acc" id="cc-acc" viewBox="0 0 440 430" aria-hidden="true"></svg>' +
        '</div></button>' +
        '<div class="cc-robo" id="cc-robo" hidden>🤖</div>' +
        '<button class="cc-hairball" id="cc-hairball" data-act="hairball" aria-label="Haarball öffnen" hidden>' + HAIRBALL_SVG + '</button>' +
      '</div>' +
      '<div class="cc-hint" id="cc-hint">Tippe auf Yuumi, um Fische zu fangen!</div>' +
      '<div class="cc-actions">' +
        '<button class="cc-act glow" id="cc-daily" data-act="daily" hidden>🥣 Futternapf</button>' +
        '<button class="cc-act" id="cc-laser" data-act="laser" hidden>🔴 Laserpointer</button>' +
        '<button class="cc-act glow" id="cc-expbtn" data-act="expopen" hidden>🧳 Expedition zurück!</button>' +
      '</div>' +
      '<div class="cc-laserhud" id="cc-laserhud" hidden></div>' +
      '<button class="cc-dot" id="cc-dot" aria-label="Roter Punkt" hidden></button>' +
      '<div class="cc-milk" id="cc-milk"></div>' +
    '</div>' +
    '<div class="cc-ticker" id="cc-ticker" data-act="ticker" title="Nächste Meldung"></div>' +
  '</div>' +
  '<div class="cc-right">' +
    '<div class="cc-nav" id="cc-nav" role="tablist">' +
      PANELS.map((p, k) => '<button class="cc-navb' + (k === 0 ? ' active' : '') + '" data-act="panel" data-p="' + p[0] + '" role="tab">' +
        p[1] + ' ' + p[2] + '<span class="bdg" id="cc-bdg-' + p[0] + '" hidden></span></button>').join('') +
    '</div>' +
    '<div class="cc-panel active" id="cc-p-shop">' +
      '<div class="cc-buybar">' +
        '<div class="cc-seg" id="cc-sellseg"><button data-act="sellmode" data-v="0">Kaufen</button><button data-act="sellmode" data-v="1" class="sell">Verkaufen</button></div>' +
        '<div class="cc-seg" id="cc-buyseg"><button data-act="buymode" data-m="1">×1</button><button data-act="buymode" data-m="10">×10</button>' +
        '<button data-act="buymode" data-m="100">×100</button><button data-act="buymode" data-m="max">Max</button></div>' +
      '</div>' +
      '<div class="cc-sec">Upgrades <span id="cc-upcount"></span></div>' +
      '<div class="cc-upgrades" id="cc-upgrades"></div>' +
      '<button class="cc-more" id="cc-upmore" data-act="upmore" hidden></button>' +
      '<div class="cc-sec">Gebäude <span id="cc-bcount"></span></div>' +
      '<div class="cc-buildings" id="cc-buildings"></div>' +
    '</div>' +
    '<div class="cc-panel" id="cc-p-exp"></div>' +
    '<div class="cc-panel" id="cc-p-cards"></div>' +
    '<div class="cc-panel" id="cc-p-ward"></div>' +
    '<div class="cc-panel" id="cc-p-ach"></div>' +
    '<div class="cc-panel" id="cc-p-prestige">' +
      '<div class="cc-sec">Neun Leben</div>' +
      '<div class="cc-text">Eine Katze hat neun Leben. Bei der <b>Wiedergeburt</b> startest du neu – aber jedes Leben gibt dir dauerhaft <b>+2 % Produktion</b> und Punkte für mächtige Dauer-Upgrades. Erfolge, Karten, Outfits und Leben bleiben erhalten.</div>' +
      '<div class="cc-kv" id="cc-pkv"></div>' +
      '<div style="margin-top:12px"><button class="cc-btn pink" id="cc-rebirth" data-act="rebirth">🌟 Wiedergeburt</button></div>' +
      '<div class="cc-sec">Dauer-Upgrades <span id="cc-pleft"></span></div>' +
      '<div class="cc-upgrades" id="cc-plist"></div>' +
    '</div>' +
    '<div class="cc-panel" id="cc-p-stats"><div class="cc-sec">Statistik</div><div class="cc-kv" id="cc-skv"></div></div>' +
    '<div class="cc-panel" id="cc-p-opts">' +
      '<div class="cc-sec">Spiel</div>' +
      '<div class="cc-opt"><div>🔊 Spielgeräusche<small>Lautstärke stellst du oben auf der Seite ein</small></div><button class="cc-sw" id="cc-sw-sound" data-act="opt" data-k="sound" aria-label="Spielgeräusche"></button></div>' +
      '<div class="cc-opt"><div>💬 Sprechblasen<small>Yuumis Sprüche</small></div><button class="cc-sw" id="cc-sw-bubbles" data-act="opt" data-k="bubbles" aria-label="Sprechblasen"></button></div>' +
      '<div class="cc-opt"><div>🐟 Fisch-Regen &amp; Schneefall<small>Hintergrund-Effekte auf der Bühne</small></div><button class="cc-sw" id="cc-sw-rain" data-act="opt" data-k="rain" aria-label="Fisch-Regen"></button></div>' +
      '<div class="cc-opt"><div>🥒 Gurken-Ereignisse<small>Gurken tauchen auf und erschrecken die Katzen</small></div><button class="cc-sw" id="cc-sw-cuke" data-act="opt" data-k="cuke" aria-label="Gurken-Ereignisse"></button></div>' +
      '<div class="cc-opt"><div>🔢 Zahlenformat</div><div class="cc-seg" id="cc-fmtseg"><button data-act="fmt" data-v="de">1,5 Mio.</button><button data-act="fmt" data-v="short">1,5 M</button><button data-act="fmt" data-v="sci">1,5e6</button></div></div>' +
      '<div class="cc-sec">Spielstand</div>' +
      '<div class="cc-text">Dein Fortschritt wird automatisch in diesem Browser gespeichert. Mit einem Code nimmst du ihn auf ein anderes Gerät mit.</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="cc-btn" data-act="export">📤 Code erzeugen</button><button class="cc-btn" data-act="import">📥 Code laden</button></div>' +
      '<textarea id="cc-code" placeholder="Hier erscheint dein Spielstand-Code – oder füge einen Code zum Laden ein." aria-label="Spielstand-Code"></textarea>' +
      '<div class="cc-text" id="cc-codemsg"></div>' +
      '<div class="cc-sec">Gefahrenzone</div>' +
      '<button class="cc-btn danger" data-act="reset">🗑️ Alles zurücksetzen</button>' +
    '</div>' +
  '</div>' +
'</div>';

  // Ebenen direkt im <body>, damit sie überall richtig liegen
  let notes = document.getElementById('ccx-notes');
  if (!notes) { notes = document.createElement('div'); notes.id = 'ccx-notes'; notes.className = 'ccx ccx-notes'; notes.setAttribute('aria-live', 'polite'); document.body.appendChild(notes); }
  let modal = document.getElementById('ccx-modal');
  if (!modal) {
    modal = document.createElement('div'); modal.id = 'ccx-modal'; modal.className = 'ccx ccx-modal'; modal.hidden = true;
    modal.innerHTML = '<div class="ccx-box" id="ccx-box" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(modal);
  }

  const $ = id => document.getElementById(id);
  refs = {
    root: root, stage: $('cc-stage'), snow: $('cc-snow'), rain: $('cc-rain'), title: $('cc-title'), fish: $('cc-fish'), cps: $('cc-cps'),
    buffs: $('cc-buffs'), bubble: $('cc-bubble'), combo: $('cc-combo'), cat: $('cc-cat'), catIn: $('cc-cat-in'), fur: $('cc-fur'), acc: $('cc-acc'),
    robo: $('cc-robo'), hint: $('cc-hint'), daily: $('cc-daily'), laser: $('cc-laser'), expBtn: $('cc-expbtn'), hairball: $('cc-hairball'),
    laserHud: $('cc-laserhud'), dot: $('cc-dot'), milk: $('cc-milk'), ticker: $('cc-ticker'), nav: $('cc-nav'),
    upgrades: $('cc-upgrades'), upMore: $('cc-upmore'), upCount: $('cc-upcount'), bCount: $('cc-bcount'), buildings: $('cc-buildings'),
    sellSeg: $('cc-sellseg'), buySeg: $('cc-buyseg'), fmtSeg: $('cc-fmtseg'),
    pExp: $('cc-p-exp'), pCards: $('cc-p-cards'), pWard: $('cc-p-ward'), pAch: $('cc-p-ach'),
    pkv: $('cc-pkv'), pleft: $('cc-pleft'), plist: $('cc-plist'), rebirth: $('cc-rebirth'),
    skv: $('cc-skv'), code: $('cc-code'), codemsg: $('cc-codemsg'),
    notes: notes, modal: modal, modalBox: $('ccx-box'),
    sw: { sound: $('cc-sw-sound'), bubbles: $('cc-sw-bubbles'), rain: $('cc-sw-rain'), cuke: $('cc-sw-cuke') },
    badges: {}
  };
  PANELS.forEach(p => { refs.badges[p[0]] = $('cc-bdg-' + p[0]); });
  refs.title.textContent = factoryName();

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

  refs.stats = STATS.map(s => {
    const k = document.createElement('div'); k.textContent = s[0];
    const v = document.createElement('div');
    refs.skv.appendChild(k); refs.skv.appendChild(v);
    return { v: v, fn: s[1] };
  });
}

function setText(el, txt) { if (el && el._t !== txt) { el._t = txt; el.textContent = txt; } }
function setHtml(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
function setHidden(el, v) { if (el && el.hidden !== v) el.hidden = v; }
function reducedMotion() {
  return document.documentElement.classList.contains('reduce-motion') ||
    !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/* ================================================================
   OBERFLÄCHE: Hinweise, Sprechblasen, Fenster
   ================================================================ */
function note(text, kind) {
  if (!refs.notes) return;
  const maxNotes = (window.innerWidth || 1000) < 600 ? 3 : 4;
  while (refs.notes.children.length >= maxNotes) refs.notes.removeChild(refs.notes.firstChild);
  const n = document.createElement('div');
  n.className = 'ccx-note' + (kind ? ' ' + kind : '');
  n.textContent = text;
  refs.notes.appendChild(n);
  setTimeout(() => n.classList.add('out'), 4700);
  setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, 5200);
}

function say(text, ms) {
  if (!S.opts.bubbles || !refs.bubble || !text || !visible) return;
  refs.bubble.textContent = text;
  refs.bubble.hidden = false;
  refs.bubble.style.animation = 'none';
  void refs.bubble.offsetWidth;
  refs.bubble.style.animation = '';
  lastSay = Date.now();
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, ms || clamp(text.length * 75, 3200, 6500));
}
function hideBubble() { if (refs.bubble) refs.bubble.hidden = true; }
function chatter() {
  if (!S.opts.bubbles || !refs.bubble.hidden || Date.now() - lastSay < 9000) return;
  if (Math.random() > 1 / 28) return;
  let pool = Q.general;
  if (buffMult('click') > 1) pool = Q.clickFrenzy;
  else if (hasBuff('frenzy') || hasBuff('catnip')) pool = Q.frenzy;
  else if (combo >= 25) pool = Q.combo;
  else if (S.allTime > 1e9 && Math.random() < 0.25) pool = Q.rich;
  say(pick(pool));
}
function greet() {
  const h = new Date().getHours();
  const pool = h >= 5 && h < 11 ? Q.morning : h >= 11 && h < 17 ? Q.day : h >= 17 && h < 22 ? Q.evening : Q.night;
  say(pick(pool));
  if (dailyReady()) setTimeout(() => { if (visible && dailyReady()) say('Psst! Mein Futternapf ist voll. Tipp unten auf 🥣!'); }, 5200);
}

function openModal(html, handler) {
  modalQueue.push({ html: html, handler: handler || null });
  if (!modalOpen) nextModal();
}
function nextModal() {
  const m = modalQueue.shift();
  if (!m) {
    modalOpen = false; modalHandler = null;
    refs.modal.hidden = true; refs.modalBox.innerHTML = '';
    return;
  }
  modalOpen = true;
  modalHandler = m.handler;
  refs.modalBox.innerHTML = m.html;
  refs.modal.hidden = false;
  const f = refs.modalBox.querySelector('input') || refs.modalBox.querySelector('[data-m="ok"]') || refs.modalBox.querySelector('[data-m]');
  if (f) setTimeout(() => { try { f.focus({ preventScroll: true }); if (f.select) f.select(); } catch (e) {} }, 40);
}
function modalAct(act) {
  const h = modalHandler;
  let keep = false;
  if (h) { try { keep = h(act) === 'keep'; } catch (e) {} }
  if (!keep) nextModal();
}
function confirmModal(title, html, okLabel, onOk, danger) {
  openModal('<h3>' + title + '</h3><p>' + html + '</p><div class="row"><button class="cc-btn" data-m="close">Abbrechen</button>' +
    '<button class="cc-btn ' + (danger ? 'danger' : 'pink') + '" data-m="ok">' + okLabel + '</button></div>', act => { if (act === 'ok') onOk(); });
}

/* ================================================================
   OBERFLÄCHE: Geräusche (über die Lautstärke der Seite)
   ================================================================ */
function audioOut() {
  try {
    if (window.siteAudio) {
      const c = window.siteAudio.ctx, o = window.siteAudio.out;
      if (c && o) return { c: c, o: o };
    }
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return { c: actx, o: actx.destination };
  } catch (e) { return null; }
}
function soundOn() { return S.opts.sound && !(typeof isSiteMuted === 'function' && isSiteMuted()); }
function tone(f1, f2, dur, type, vol, delay) {
  const a = audioOut();
  if (!a) return;
  const t = a.c.currentTime + (delay || 0);
  const o = a.c.createOscillator(), g = a.c.createGain();
  o.type = type || 'triangle';
  o.frequency.setValueAtTime(f1, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.85);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol || 0.06, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.o);
  o.start(t); o.stop(t + dur + 0.03);
}
function sfx(k) {
  if (!soundOn()) return;
  try {
    if (k === 'click') { const f = 520 + Math.random() * 160 + Math.min(combo, 60) * 4; tone(f, f * 1.5, 0.11, 'triangle', 0.055); }
    else if (k === 'buy') { tone(440, 0, 0.08, 'square', 0.025); tone(660, 0, 0.1, 'square', 0.025, 0.07); }
    else if (k === 'up') [523, 659, 784].forEach((f, i) => tone(f, 0, 0.13, 'triangle', 0.05, i * 0.06));
    else if (k === 'ach') [784, 988, 1319].forEach((f, i) => tone(f, 0, 0.2, 'sine', 0.05, i * 0.09));
    else if (k === 'gold') [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0, 0.17, 'sine', 0.045, i * 0.05));
    else if (k === 'card') [659, 880, 1109, 1319, 1760].forEach((f, i) => tone(f, 0, 0.22, 'triangle', 0.045, i * 0.07));
    else if (k === 'boing') { tone(160, 820, 0.3, 'sine', 0.09); tone(820, 200, 0.25, 'sine', 0.05, 0.28); }
    else if (k === 'squeak') { tone(1800, 2600, 0.08, 'sine', 0.04); tone(2100, 3000, 0.07, 'sine', 0.035, 0.11); }
    else if (k === 'zap') tone(1500, 420, 0.09, 'sawtooth', 0.03);
    else if (k === 'cough') { tone(230, 110, 0.12, 'square', 0.035); tone(210, 100, 0.13, 'square', 0.035, 0.2); }
    else if (k === 'coin') { tone(988, 0, 0.08, 'square', 0.025); tone(1319, 0, 0.15, 'square', 0.025, 0.08); }
    else if (k === 'alarm') { tone(880, 0, 0.12, 'square', 0.03); tone(660, 0, 0.12, 'square', 0.03, 0.15); }
    else if (k === 'rebirth') [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.3, 'sine', 0.05, i * 0.11));
    else if (k === 'no') tone(220, 160, 0.12, 'triangle', 0.04);
  } catch (e) {}
}

/* ================================================================
   OBERFLÄCHE: Effekte auf der Bühne
   ================================================================ */
function floatText(x, y, text, big) {
  const st = refs.stage;
  if (!st || st.querySelectorAll('.cc-float').length > 14) return;
  const f = document.createElement('div');
  f.className = 'cc-float';
  f.textContent = text;
  f.style.left = x + 'px';
  f.style.top = y + 'px';
  f.style.fontSize = (big ? 1.5 : 1.1) + 'em';
  st.appendChild(f);
  setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 950);
}
function floatAt(cx, cy, text, big) {
  const r = refs.stage.getBoundingClientRect();
  floatText(cx - r.left, cy - r.top, text, big);
}
function sparks(x, y, emoji) {
  const st = refs.stage;
  if (!st || st.querySelectorAll('.cc-spark').length > 18 || reducedMotion()) return;
  for (let k = 0; k < 3; k++) {
    const s = document.createElement('div');
    s.className = 'cc-spark';
    s.textContent = emoji || (Math.random() < 0.7 ? '🐟' : '✨');
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.style.setProperty('--dx', rnd(-60, 60) + 'px');
    s.style.setProperty('--dy', rnd(-110, -20) + 'px');
    st.appendChild(s);
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, 820);
  }
}
function spawnRain() {
  if (!visible || !S.opts.rain || curCps <= 0 || reducedMotion() || refs.rain.children.length >= 16) return;
  if (Math.random() > Math.min(1, 0.25 + Math.log10(curCps + 1) / 7)) return;
  const d = document.createElement('div');
  d.className = 'cc-drop';
  d.textContent = '🐟';
  d.style.left = rnd(0, 94) + '%';
  d.style.fontSize = rnd(14, 28) + 'px';
  d.style.animationDuration = rnd(5, 10) + 's';
  d.addEventListener('animationend', () => d.remove());
  refs.rain.appendChild(d);
}
function spawnSnow() {
  if (!visible || !S.opts.rain || new Date().getMonth() !== 11 || reducedMotion() || refs.snow.children.length >= 24) return;
  const f = document.createElement('div');
  f.className = 'cc-flake';
  const size = rnd(3, 7);
  f.style.width = f.style.height = size + 'px';
  f.style.left = rnd(0, 100) + '%';
  f.style.opacity = rnd(0.35, 0.85);
  f.style.setProperty('--dx', rnd(-40, 40) + 'px');
  f.style.animationDuration = rnd(7, 14) + 's';
  f.addEventListener('animationend', () => f.remove());
  refs.snow.appendChild(f);
}
function updateCombo(bump) {
  const on = combo >= 5;
  refs.combo.classList.toggle('on', on);
  if (!on) return;
  const label = combo >= 75 ? 'Unaufhaltsam!' : combo >= 50 ? 'Miau-Master!' : combo >= 25 ? 'Mega-Schnurr!' : combo >= 10 ? 'Schnurr!' : 'Combo';
  refs.combo.innerHTML = '×' + combo + '<small>' + label + '</small>';
  if (bump) {
    refs.combo.classList.add('bump');
    clearTimeout(comboBumpT);
    comboBumpT = setTimeout(() => refs.combo.classList.remove('bump'), 110);
  }
}
function applyCosmetics() {
  const fur = COS_BY_ID[S.cos.fur] || COS_BY_ID.f0;
  refs.fur.classList.toggle('rainbow', fur.css === 'rainbow');
  refs.fur.style.filter = (fur.css && fur.css !== 'rainbow') ? fur.css : '';
  refs.acc.innerHTML = ['neck', 'face', 'hat'].map(sl => (S.cos[sl] && ACC_SVG[S.cos[sl]]) ? ACC_SVG[S.cos[sl]] : '').join('');
}

/* ================================================================
   OBERFLÄCHE: Karten
   ================================================================ */
function stars(lv) { lv = Math.min(5, lv); return '★'.repeat(lv) + '☆'.repeat(5 - lv); }
function cardTile(c) {
  const lv = S.cards[c.id] || 0;
  const r = RAR_BY_ID[c.r];
  if (!lv) return '<button class="cc-card locked" data-act="cardinfo" data-id="' + c.id + '" aria-label="Unbekannte Katze"><span class="em">🐈‍⬛</span><span class="nm">???</span><span class="st">' + r.name + '</span></button>';
  return '<button class="cc-card r-' + c.r + '" style="--rc:' + r.color + '" data-act="cardinfo" data-id="' + c.id + '">' +
    (S.cardsNew[c.id] ? '<span class="new">NEU</span>' : '') +
    '<span class="em">' + c.e + '<i>' + c.x + '</i></span><span class="nm">' + esc(c.name) + '</span><span class="st">' + stars(lv) + '</span></button>';
}
function bigCard(c, lv) {
  const r = RAR_BY_ID[c.r];
  return '<div class="cc-bigcard r-' + c.r + '" style="--rc:' + r.color + '"><span class="em">' + c.e + '<i>' + c.x + '</i></span>' +
    '<span class="nm">' + esc(c.name) + '</span><span class="st">' + r.name + '</span><span class="stars">' + stars(lv) + '</span></div>';
}
function cardBonusLine(c, lv) {
  const now = BONUS_TXT[c.b](c.v * Math.min(5, lv));
  return '<b>' + now + '</b>' + (lv < 5 ? '<br><small>Nächste Stufe: ' + BONUS_TXT[c.b](c.v * (lv + 1)) + '</small>' : '<br><small>Höchststufe erreicht</small>');
}
function revealCard(c, isNew, source) {
  const lv = S.cards[c.id] || 1;
  openModal('<h3>🃏 ' + (isNew ? 'Neue Katze gefunden!' : 'Doppelt! Jetzt Stufe ' + lv) + '</h3>' + bigCard(c, lv) +
    '<p>' + esc(c.d) + '</p><p>' + cardBonusLine(c, lv) + (source ? '<br><small>Gefunden ' + esc(source) + '</small>' : '') + '</p>' +
    '<div class="row"><button class="cc-btn pink" data-m="close">Super!</button></div>');
}
function grantCard(c, source) {
  if (!c) return;
  const lv = S.cards[c.id] || 0;
  if (lv >= 5) {
    const gain = Math.max(cps() * 300, 1000);
    earn(gain);
    note('🃏 ' + c.name + ' hat schon Stufe 5 – und schenkt dir ' + fmt(gain) + ' Fische.', 'pink');
    return;
  }
  S.cards[c.id] = lv + 1;
  cardCache = null;
  if (!lv) { S.cardsNew[c.id] = 1; if (visible) setTimeout(() => say(pick(Q.cardNew)), 400); }
  revealCard(c, !lv, source);
  sfx('card');
  cardsSig = ''; expSig = '';
  checkAch();
  if (activePanel === 'cards') renderCards(true);
  updateBadges();
}

/* ================================================================
   OBERFLÄCHE: Shop
   ================================================================ */
function upgradeCard(u) {
  return '<button class="cc-u' + (u.type === 'special' ? ' special' : '') + '" data-act="buyU" data-id="' + u.id + '">' +
    '<span class="cc-u-ico">' + u.icon + '</span><span class="cc-u-main"><b>' + esc(u.name) + '</b><small>' + esc(u.desc) + '</small>' +
    (u.flavor ? '<i>' + esc(u.flavor) + '</i>' : '') + '</span><span class="cc-u-cost">🐟 ' + fmt(u.cost) + '</span></button>';
}
function rebuildUpgrades(force) {
  if (!refs.upgrades) return;
  const list = UPGRADES.filter(upAvail).sort((a, b) => a.cost - b.cost);
  const sig = list.map(u => u.id).join(',') + '|' + upExpanded + '|' + numFmt;
  if (!force && sig === upSig) { updateUpgradeAfford(); return; }
  upSig = sig;
  const shown = upExpanded ? list : list.slice(0, 12);
  refs.upgrades.innerHTML = shown.length ? shown.map(upgradeCard).join('')
    : '<div class="cc-empty">Gerade gibt es keine Upgrades. Kauf ein paar Gebäude, dann kommen neue!</div>';
  setHidden(refs.upMore, list.length <= 12);
  refs.upMore.textContent = upExpanded ? 'Weniger anzeigen' : 'Alle ' + list.length + ' Upgrades anzeigen';
  refs.upCount.textContent = upCount() + ' gekauft';
  updateUpgradeAfford();
}
function updateUpgradeAfford() {
  if (!refs.upgrades) return;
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
    const state = show ? 'show' : (!teaser ? 'teaser' : 'hide');
    if (state === 'teaser') teaser = true;
    if (r.state !== state) {
      r.state = state;
      r.el.classList.toggle('hide', state === 'hide');
      r.el.classList.toggle('teaser', state === 'teaser');
      if (state === 'teaser') {
        setText(r.ico, '❓'); setText(r.name, '???'); setText(r.desc, 'Noch unbekannt … Sammle mehr Fische!');
        setText(r.cost, ''); setText(r.info, ''); setText(r.count, '');
        r.el.classList.remove('no', 'has', 'sell');
      }
    }
    if (state !== 'show') continue;
    const n = buyAmount(i);
    const unit = b.cps * bMult(i) * tkKit * tkPerm;
    setText(r.ico, b.icon); setText(r.name, b.name); setText(r.desc, b.desc);
    if (S.sellMode) {
      setText(r.cost, n > 0 ? 'Verkaufen' + (n > 1 ? ' ×' + n : '') + ': +' + fmt(sellValue(i, n)) + ' 🐟' : 'Nichts zu verkaufen');
      r.el.classList.toggle('no', n <= 0);
    } else {
      const cost = Math.ceil(costOf(i, n));
      setText(r.cost, '🐟 ' + fmt(cost) + (n > 1 ? '  (×' + n + ')' : ''));
      r.el.classList.toggle('no', S.fish < cost);
    }
    r.el.classList.toggle('sell', S.sellMode);
    setText(r.count, String(owned));
    setText(r.info, owned > 0
      ? 'Je ' + fmtRate(unit) + '/s · zusammen ' + fmtRate(unit * owned) + '/s (' + loc(tkNoBuff > 0 ? unit * owned / tkNoBuff * 100 : 0, 0, 1) + ' %)'
      : 'Je ' + fmtRate(unit) + ' Fische pro Sekunde');
    r.el.classList.toggle('has', owned > 0);
  }
  setText(refs.bCount, fmt(totalBuildings()) + ' insgesamt');
}
function updateSegs() {
  refs.buySeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(S.buyMode) === b.getAttribute('data-m')));
  refs.sellSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.getAttribute('data-v') === '1') === !!S.sellMode));
  refs.fmtSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.getAttribute('data-v') === S.opts.fmt));
  Object.keys(refs.sw).forEach(k => refs.sw[k].classList.toggle('on', !!S.opts[k]));
}

/* ================================================================
   OBERFLÄCHE: Expeditionen
   ================================================================ */
function renderExp(force) {
  const p = refs.pExp;
  if (!p) return;
  const now = Date.now();
  const sig = (S.up.ex1 ? 1 : 0) + '|' + expSlots() + '|' + numFmt + '|' +
    S.exp.map(e => e.d + ':' + e.start + ':' + (now >= e.end ? 1 : 0)).join(',') + '|' +
    DESTS.map(d => (d.need && !d.need()) ? 0 : 1).join('');
  if (!force && sig === expSig) { updateExpLive(); return; }
  expSig = sig;
  if (!S.up.ex1) {
    p.innerHTML = '<div class="cc-sec">Expeditionen</div><div class="cc-empty">🧳 Noch keine Reisekoffer da.<br>Kaufe das Upgrade <b>„Reisekoffer“</b> im Shop' +
      (S.allTime < 5000 ? ' – es erscheint, sobald du 5.000 Fische gefangen hast.' : '.') + '</div>' +
      '<div class="cc-text" style="margin-top:12px">Auf Expeditionen reisen deine Katzen los und bringen nach einer Weile Fische und manchmal seltene Katzenkarten mit. Sie laufen auch weiter, wenn die Seite zu ist.</div>';
    return;
  }
  let h = '<div class="cc-sec">Unterwegs <span>' + S.exp.length + ' / ' + expSlots() + ' Koffer</span></div>';
  if (!S.exp.length) h += '<div class="cc-empty">Gerade ist niemand unterwegs. Schick ein Team los!</div>';
  else {
    h += '<div class="cc-exps">' + S.exp.map((e, k) => {
      const d = DEST_BY_ID[e.d];
      const done = now >= e.end;
      return '<div class="cc-ex' + (done ? ' done' : '') + '" data-k="' + k + '"><div class="cc-ex-head"><span class="cc-ex-ico">' + d.icon + '</span>' +
        '<span class="cc-ex-name">' + esc(d.name) + '</span><span class="cc-ex-time">' + (done ? 'Zurück!' : fmtClock((e.end - now) / 1000)) + '</span></div>' +
        '<div class="cc-ex-bar"><i style="width:' + clamp((now - e.start) / (e.end - e.start) * 100, 0, 100) + '%"></i></div>' +
        (done ? '<div style="margin-top:8px"><button class="cc-btn pink wide" data-act="expget" data-k="' + k + '">🎁 Beute abholen</button></div>'
              : '<div class="cc-text" style="margin:6px 0 0;font-size:.76rem">Bringt etwa ' + fmt(e.fish) + ' Fische mit – und mit etwas Glück eine Katzenkarte.</div>') +
        '</div>';
    }).join('') + '</div>';
  }
  const full = S.exp.length >= expSlots();
  h += '<div class="cc-sec">Ziele</div><div class="cc-dests">' + DESTS.map(d => {
    const locked = d.need && !d.need();
    const busy = S.exp.some(e => e.d === d.id);
    const chance = Math.round(Math.min(1, d.card * dropMult()) * 100);
    return '<div class="cc-dest' + (locked ? ' locked' : '') + '"><div class="cc-dest-top"><span class="cc-ex-ico">' + d.icon + '</span><b>' + esc(d.name) + '</b></div>' +
      '<p>' + esc(d.txt) + '</p><div class="cc-dest-meta"><span class="cc-pill">⏱ ' + fmtDur(d.min) + '</span>' +
      '<span class="cc-pill" data-dfish="' + d.id + '">🐟 ≈ ' + fmt(expFish(d)) + '</span>' +
      '<span class="cc-pill">🃏 ' + chance + ' %' + (d.extra ? ' (+ Bonuskarte)' : '') + '</span></div>' +
      (locked ? '<button class="cc-btn wide" disabled>🔒 ' + esc(d.needTxt) + '</button>'
              : '<button class="cc-btn blue wide" data-act="expgo" data-id="' + d.id + '"' + (busy || full ? ' disabled' : '') + '>' +
                (busy ? 'Schon unterwegs' : full ? 'Alle Koffer unterwegs' : '🧳 Losschicken') + '</button>') +
      '</div>';
  }).join('') + '</div>';
  p.innerHTML = h;
}
function updateExpLive() {
  const now = Date.now();
  refs.pExp.querySelectorAll('.cc-ex').forEach(el => {
    const e = S.exp[+el.getAttribute('data-k')];
    if (!e) return;
    const t = el.querySelector('.cc-ex-time'), bar = el.querySelector('.cc-ex-bar i');
    if (now < e.end) setText(t, fmtClock((e.end - now) / 1000));
    if (bar) bar.style.width = clamp((now - e.start) / (e.end - e.start) * 100, 0, 100) + '%';
  });
  refs.pExp.querySelectorAll('[data-dfish]').forEach(el => {
    const d = DEST_BY_ID[el.getAttribute('data-dfish')];
    if (d) setText(el, '🐟 ≈ ' + fmt(expFish(d)));
  });
}

/* ================================================================
   OBERFLÄCHE: Sammlung, Garderobe, Erfolge
   ================================================================ */
function renderCards(force) {
  const sig = CARDS.map(c => S.cards[c.id] || 0).join(',') + '|' + Object.keys(S.cardsNew).join(',');
  if (!force && sig === cardsSig) return;
  cardsSig = sig;
  const u = uniqueCards();
  const bonuses = ['prod', 'click', 'gold', 'drop', 'exp', 'offline', 'combo', 'cuke']
    .filter(t => cardBonus(t) > 0).map(t => '<span class="cc-pill">' + BONUS_TXT[t](cardBonus(t)) + '</span>').join('');
  refs.pCards.innerHTML = '<div class="cc-sec">Katzen-Sammlung <span>' + u + ' / ' + CARDS.length + '</span></div>' +
    '<div class="cc-text">Katzenkarten findest du in Haarbällen, bei Mäusen, Goldfischen, auf Expeditionen, bei der Laserjagd und alle 7 Tage im Futternapf. ' +
    'Doppelte Karten steigen eine Stufe auf (bis ★★★★★) und werden stärker. ' +
    (u >= CARDS.length ? '<b>Album komplett: +25 % Produktion!</b>' : 'Ein vollständiges Album bringt <b>+25 % Produktion</b>.') + '</div>' +
    (bonuses ? '<div class="cc-bonuslist">' + bonuses + '</div>' : '') +
    RAR.map(r => {
      const list = CARDS.filter(c => c.r === r.id);
      return '<div class="cc-sec" style="color:' + r.color + '">' + r.name + ' <span>' + list.filter(c => S.cards[c.id]).length + ' / ' + list.length + '</span></div>' +
        '<div class="cc-cards">' + list.map(cardTile).join('') + '</div>';
    }).join('');
}
function cardInfo(id) {
  const c = CARD_BY_ID[id];
  if (!c) return;
  const lv = S.cards[id] || 0;
  if (!lv) {
    const r = RAR_BY_ID[c.r];
    openModal('<h3>Unbekannte Katze</h3><div class="cc-bigcard" style="--rc:' + r.color + '"><span class="em" style="filter:grayscale(1) brightness(.3)">🐈‍⬛</span><span class="nm">???</span><span class="st">' + r.name + '</span></div>' +
      '<p>Diese Katze hast du noch nicht getroffen. Halte Ausschau nach Haarbällen, Mäusen, Goldfischen und Expeditionen!</p>' +
      '<div class="row"><button class="cc-btn" data-m="close">Okay</button></div>');
    return;
  }
  openModal('<h3>' + esc(c.name) + '</h3>' + bigCard(c, lv) + '<p>' + esc(c.d) + '</p><p>' + cardBonusLine(c, lv) + '</p>' +
    '<div class="row"><button class="cc-btn pink" data-m="close">Schließen</button></div>');
}

function renderWard(force) {
  const sig = Object.keys(S.cosU).sort().join(',') + '|' + S.cos.fur + S.cos.hat + S.cos.face + S.cos.neck;
  if (!force && sig === wardSig) return;
  wardSig = sig;
  const cnt = COS.filter(c => S.cosU[c.id]).length;
  refs.pWard.innerHTML = '<div class="cc-sec">Garderobe <span>' + cnt + ' / ' + COS.length + '</span></div>' +
    '<div class="cc-text">Zieh Yuumi etwas Schickes an! Neue Outfits schaltest du durch Erfolge frei. Tippe auf ein Teil, um es an- oder auszuziehen.</div>' +
    COS_SLOTS.map(sl => '<div class="cc-sec">' + sl.name + '</div><div class="cc-wardrobe">' +
      (sl.id !== 'fur' ? '<button class="cc-w' + (!S.cos[sl.id] ? ' on' : '') + '" data-act="wear" data-slot="' + sl.id + '" data-id=""><span>🚫</span><b>Nichts</b><small>Ganz natürlich</small></button>' : '') +
      COS.filter(c => c.slot === sl.id).map(c => {
        const u = !!S.cosU[c.id], on = S.cos[sl.id] === c.id;
        return '<button class="cc-w' + (on ? ' on' : '') + (u ? '' : ' locked') + '" data-act="wear" data-slot="' + sl.id + '" data-id="' + c.id + '">' +
          '<span>' + (u ? c.icon : '🔒') + '</span><b>' + esc(c.name) + '</b><small>' + (u ? (on ? 'Angezogen' : 'Antippen zum Anziehen') : esc(c.hint)) + '</small></button>';
      }).join('') + '</div>').join('');
}

function renderAchPanel(force) {
  const sig = achN + '|' + numFmt;
  if (!force && sig === achSig) return;
  achSig = sig;
  let h = '<div class="cc-sec">Erfolge <span>' + achN + ' / ' + ACH.length + '</span></div>' +
    '<div class="cc-milkline">🥛 Milch: <b>' + loc(milk(), 0, 2) + '</b> – jeder Erfolg füllt das Milchglas. Milch macht deine Helfer-Upgrades („Schnurrende Helfer“ und Co.) stärker.</div>' +
    '<div class="cc-ach-detail" id="cc-ach-detail">Tippe auf einen Erfolg, um mehr zu erfahren.</div>';
  ACH_CATS.forEach(cat => {
    const list = ACH.filter(a => a.cat === cat);
    if (!list.length) return;
    const got = list.filter(a => S.ach[a.id]).length;
    h += '<div class="cc-sec">' + cat + ' <span>' + got + ' / ' + list.length + '</span></div><div class="cc-ach">' +
      list.map(a => {
        const on = !!S.ach[a.id];
        return '<button class="cc-a' + (on ? ' on' : '') + (a.hidden ? ' secret' : '') + '" data-act="ach" data-id="' + a.id + '" aria-label="' +
          esc(on || !a.hidden ? a.name : 'Geheimer Erfolg') + '">' + (on ? a.icon : (a.hidden ? '❓' : '🔒')) + '</button>';
      }).join('') + '</div>';
  });
  refs.pAch.innerHTML = h;
}
function achInfo(id, btn) {
  const a = ACH_BY_ID[id];
  const box = document.getElementById('cc-ach-detail');
  if (!a || !box) return;
  const on = S.ach[a.id];
  if (on) box.innerHTML = a.icon + ' <b>' + esc(a.name) + '</b> – ' + esc(a.desc) + '<br><small>Freigeschaltet am ' + new Date(on).toLocaleDateString('de-DE') + '</small>';
  else if (a.hidden) box.innerHTML = '❓ <b>Geheimer Erfolg</b> – Wie du ihn bekommst, musst du selbst herausfinden.';
  else box.innerHTML = '🔒 <b>' + esc(a.name) + '</b> – ' + esc(a.desc);
  refs.pAch.querySelectorAll('.cc-a').forEach(x => x.classList.toggle('sel', x === btn));
}

/* ================================================================
   OBERFLÄCHE: Neun Leben, Statistik, Kopfzeile
   ================================================================ */
function updatePrestige() {
  const p = pendingLives();
  const nextNeed = 1e9 * Math.pow(S.livesEarned + p + 1, 3);
  const kv = [
    ['Freie Leben', String(S.lives)],
    ['Leben insgesamt', S.livesEarned + '  (+' + loc(S.livesEarned * 2, 0, 0) + ' % Produktion)'],
    ['Bei Wiedergeburt jetzt', '+' + p + ' Leben'],
    ['Nächstes Leben ab', fmt(nextNeed) + ' Fischen insgesamt']
  ];
  setHtml(refs.pkv, kv.map(r => '<div>' + r[0] + '</div><div>' + esc(r[1]) + '</div>').join(''));
  refs.rebirth.disabled = p < 1;
  setText(refs.rebirth, p >= 1 ? '🌟 Wiedergeburt (+' + p + ' Leben)' : '🌟 Wiedergeburt – ab ' + fmt(nextNeed) + ' Fischen');
  setText(refs.pleft, S.lives + ' Leben frei');
  const sig = PUP.map(u => (S.pUp[u.id] ? 1 : 0)).join('') + numFmt;
  if (sig !== pupSig) {
    pupSig = sig;
    refs.plist.innerHTML = PUP.map(u =>
      '<button class="cc-u' + (S.pUp[u.id] ? ' owned' : '') + '" data-act="buyP" data-id="' + u.id + '"><span class="cc-u-ico">' + u.icon +
      '</span><span class="cc-u-main"><b>' + esc(u.name) + '</b><small>' + esc(u.desc) + '</small></span><span class="cc-u-cost">' +
      (S.pUp[u.id] ? '✓' : '🌟 ' + u.cost) + '</span></button>').join('');
  }
  const btns = refs.plist.querySelectorAll('.cc-u');
  for (let k = 0; k < btns.length; k++) btns[k].classList.toggle('no', !S.pUp[PUP[k].id] && S.lives < PUP[k].cost);
}
function updateBuffs() {
  const now = Date.now();
  if (buffs.some(b => b.until <= now)) buffs = buffs.filter(b => b.until > now);
  setHtml(refs.buffs, buffs.map(b => '<span class="cc-buff ' + (b.bad ? 'bad' : b.kind) + '">' + b.icon + ' ' + esc(b.name) + ' · ' +
    Math.ceil((b.until - now) / 1000) + ' s</span>').join(''));
  refs.stage.classList.toggle('frenzy', buffs.some(b => b.kind === 'prod' && !b.bad));
  refs.stage.classList.toggle('clickfrenzy', buffMult('click') > 1);
  refs.stage.classList.toggle('scared', hasBuff('scare'));
}
function updateActions() {
  setHidden(refs.daily, !dailyReady());
  const lpOn = !!S.up.lp;
  setHidden(refs.laser, !lpOn);
  if (lpOn) {
    if (laser) { setText(refs.laser, '🔴 Laserjagd läuft …'); refs.laser.disabled = true; refs.laser.classList.remove('glow'); }
    else {
      const w = laserReadyIn();
      refs.laser.disabled = w > 0;
      setText(refs.laser, w > 0 ? '🔴 Laser in ' + fmtClock(w / 1000) : '🔴 Laserpointer');
      refs.laser.classList.toggle('glow', w <= 0);
    }
  }
  const now = Date.now();
  let ready = 0;
  for (let k = 0; k < S.exp.length; k++) if (now >= S.exp[k].end) ready++;
  setHidden(refs.expBtn, !ready);
  if (ready) setText(refs.expBtn, '🧳 ' + (ready > 1 ? ready + ' Expeditionen' : 'Expedition') + ' zurück!');
  setHidden(refs.hairball, !S.hbReady || !!laser);
  setHidden(refs.robo, !S.pUp.p11);
}
function setBadge(id, n) {
  const b = refs.badges[id];
  if (!b) return;
  setHidden(b, !(n > 0));
  if (n > 0) setText(b, n > 99 ? '99+' : String(n));
}
function updateBadges() {
  const now = Date.now();
  setBadge('exp', S.exp.filter(e => now >= e.end).length);
  setBadge('cards', Object.keys(S.cardsNew).length);
  setBadge('ward', cosFresh);
  setBadge('ach', achFresh);
  setBadge('prestige', pendingLives());
}
function showPanel(p) {
  activePanel = p;
  refs.nav.querySelectorAll('.cc-navb').forEach(b => {
    const on = b.getAttribute('data-p') === p;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  PANELS.forEach(x => {
    const el = document.getElementById('cc-p-' + x[0]);
    if (el) el.classList.toggle('active', x[0] === p);
  });
  if (p === 'exp') renderExp(true);
  if (p === 'cards') { renderCards(true); S.cardsNew = {}; }
  if (p === 'ward') { renderWard(true); cosFresh = 0; }
  if (p === 'ach') { renderAchPanel(true); achFresh = 0; }
  if (p === 'prestige') updatePrestige();
  if (p === 'stats') refs.stats.forEach(s => setText(s.v, s.fn()));
  if (p === 'shop') rebuildUpgrades(true);
  updateBadges();
}

function nextNews() {
  const pool = NEWS.filter(n => !n[1] || n[1]()).map(n => n[0]).filter(t => t !== lastNews);
  const t = pick(pool) || NEWS[0][0];
  lastNews = t;
  refs.ticker.classList.add('fade');
  setTimeout(() => {
    refs.ticker.textContent = '📰 ' + t.replace(/\{name\}/g, factoryName());
    refs.ticker.classList.remove('fade');
  }, 450);
}

function render() {
  if (!refs.fish) return;
  setText(refs.fish, fmt(S.fish));
  setText(refs.cps, fmtRate(curCps));
  updateBuffs();
  if (tickN % 2 === 0) { updateBuildings(); updateUpgradeAfford(); updateActions(); }
  refs.milk.style.setProperty('--milk', Math.min(34, 8 + milk() * 3.2) + '%');
  if (tickN % 5 === 0) {
    if (activePanel === 'stats') refs.stats.forEach(s => setText(s.v, s.fn()));
    if (activePanel === 'prestige') updatePrestige();
    if (activePanel === 'exp') renderExp(false);
  }
  if (tickN % 10 === 0) updateBadges();
}

/* ================================================================
   AKTIONEN: Streicheln, Kaufen, Verkaufen
   ================================================================ */
function clickCat(cx, cy) {
  const now = Date.now();
  combo = (now - lastClickAt < 1000) ? Math.min(comboCap(), combo + 1) : 1;
  lastClickAt = now; lastManualClick = now; idleSaid = false;
  if (combo > S.bestCombo) S.bestCombo = combo;
  const v = clickValue() * comboMult();
  earn(v);
  S.clicks++;
  S.handmade += v;
  if (hasBuff('scare')) S.flags.scaredClicks = (S.flags.scaredClicks || 0) + 1;
  const r = refs.stage.getBoundingClientRect();
  floatText(cx - r.left + rnd(-12, 12), cy - r.top - 18, '+' + fmt(v), combo >= 25 || buffMult('click') > 1);
  sparks(cx - r.left, cy - r.top);
  if (refs.catIn.animate && !reducedMotion()) {
    refs.catIn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93) rotate(-1.5deg)' }, { transform: 'scale(1)' }], { duration: 140, easing: 'ease-out' });
  }
  if (!refs.hint.classList.contains('gone') && S.clicks >= 3) refs.hint.classList.add('gone');
  updateCombo(true);
  sfx('click');
  if (!S.hbReady) {
    S.hbCount++;
    if (S.hbCount >= hairballEvery()) {
      S.hbCount = 0;
      S.hbReady = true;
      setHidden(refs.hairball, false);
      say(pick(Q.hairball));
      sfx('cough');
    }
  }
  chatter();
}

function buyBuilding(i) {
  if (rows[i].state !== 'show') return;
  if (S.sellMode) { sellBuilding(i); return; }
  const n = buyAmount(i);
  const cost = Math.ceil(costOf(i, n));
  if (S.fish < cost) { sfx('no'); return; }
  const first = S.b[i] === 0;
  S.fish -= cost;
  S.b[i] += n;
  sfx('buy');
  if (first) say(fill(pick(Q.buyFirst), { name: B[i].name, icon: B[i].icon }));
  afterChange();
}
function sellBuilding(i) {
  const n = buyAmount(i);
  if (n <= 0) return;
  const val = sellValue(i, n);
  S.b[i] -= n;
  S.fish += val;
  S.sold += n;
  sfx('coin');
  note('🔁 ' + n + '× ' + (n === 1 ? B[i].name : B[i].plural) + ' verkauft: +' + fmt(val) + ' Fische');
  afterChange();
}
function buyUpgrade(id) {
  const u = UP_BY_ID[id];
  if (!u || S.up[id] || !upAvail(u)) return;
  if (S.fish < u.cost) { sfx('no'); return; }
  S.fish -= u.cost;
  S.up[id] = 1;
  sfx('up');
  if (id === 'lp') { note('🔴 Laserpointer freigeschaltet! Der Knopf ist direkt unter Yuumi.', 'pink'); say('DER PUNKT! Wo ist der Punkt?!'); }
  if (id === 'ex1') { note('🧳 Expeditionen freigeschaltet! Schau in den Reiter „Expeditionen“.', 'pink'); say('Koffer? Ich liebe Koffer. Man kann darin schlafen.'); }
  if (id === 'cb1' || id === 'cb2') note('🔥 Deine Combos werden stärker. Schnell streicheln!', 'pink');
  expSig = '';
  afterChange();
}
function buyPup(id) {
  const u = PUP_BY_ID[id];
  if (!u || S.pUp[id] || S.lives < u.cost) return;
  S.lives -= u.cost;
  S.pUp[id] = 1;
  cardCache = null;
  note('🌟 Dauer-Upgrade: ' + u.name, 'pink');
  sfx('up');
  pupSig = ''; expSig = '';
  afterChange();
}
function afterChange() {
  checkAch();
  rebuildUpgrades(true);
  tkNoBuff = cpsNoBuff(); tkKit = kittenMult(); tkPerm = permMult(); curCps = tkNoBuff * buffMult('prod');
  updateBuildings();
  render();
}

/* ================================================================
   AKTIONEN: Erfolge & Garderobe prüfen
   ================================================================ */
function checkAch(silent) {
  const fresh = [];
  for (let k = 0; k < ACH.length; k++) {
    const a = ACH[k];
    if (!S.ach[a.id] && a.test()) { S.ach[a.id] = Date.now(); achN++; fresh.push(a); }
  }
  if (fresh.length) {
    if (!silent) {
      fresh.slice(-3).forEach(a => note('🏆 Erfolg: ' + a.icon + ' ' + a.name, 'ach'));
      if (fresh.length > 3) note('🏆 … und ' + (fresh.length - 3) + ' weitere Erfolge!', 'ach');
      sfx('ach');
      if (Math.random() < 0.25) say(pick(Q.ach));
      achFresh += fresh.length;
    }
    achSig = '';
    if (activePanel === 'ach') renderAchPanel(true);
    rebuildUpgrades(false);
  }
  checkCos(silent);
  return fresh.length;
}
function checkCos(silent) {
  let n = 0;
  COS.forEach(c => {
    if (!S.cosU[c.id] && c.test()) {
      S.cosU[c.id] = 1; n++;
      if (!silent) { note('👗 Neu in der Garderobe: ' + c.icon + ' ' + c.name, 'pink'); cosFresh++; }
    }
  });
  if (n) { wardSig = ''; if (activePanel === 'ward') renderWard(true); }
  return n;
}
function wear(slot, id) {
  if (id && !S.cosU[id]) {
    const c = COS_BY_ID[id];
    if (c) note('🔒 ' + c.name + ': ' + c.hint);
    return;
  }
  if (slot === 'fur') S.cos.fur = id || 'f0';
  else S.cos[slot] = (S.cos[slot] === id) ? '' : id;
  applyCosmetics();
  renderWard(true);
  if (id) say(pick(Q.wear));
  checkAch();
  save();
}

/* ================================================================
   EREIGNISSE: Goldfisch
   ================================================================ */
function spawnGolden() {
  if (goldenEl) return;
  const el = document.createElement('button');
  el.className = 'ccx ccx-golden';
  el.setAttribute('aria-label', 'Goldfisch fangen');
  el.innerHTML = GOLD_SVG;
  el.style.left = rnd(6, 80) + 'vw';
  el.style.top = rnd(16, 64) + 'vh';
  el.addEventListener('pointerdown', e => { e.preventDefault(); clickGolden(); });
  document.body.appendChild(el);
  goldenEl = el;
  goldenKill = setTimeout(() => removeGolden(true), goldenLife());
}
function removeGolden(fade) {
  clearTimeout(goldenKill);
  const el = goldenEl;
  goldenEl = null;
  nextGolden = Date.now() + goldenDelay();
  if (!el) return;
  if (fade) { el.classList.add('out'); setTimeout(() => el.remove(), 650); }
  else el.remove();
}
function clickGolden() {
  if (!goldenEl) return;
  const r = goldenEl.getBoundingClientRect();
  S.golden++;
  removeGolden(false);
  sfx('gold');
  goldenEffect(r.left + r.width / 2, r.top);
  checkAch();
}
function goldenEffect(x, y) {
  const owned = [];
  B.forEach((b, i) => { if (S.b[i] > 0) owned.push(i); });
  const kind = weighted([
    { k: 'frenzy', w: 38 }, { k: 'lucky', w: 25 }, { k: 'click', w: 12 },
    { k: 'fever', w: owned.length ? 12 : 0 }, { k: 'catnip', w: 8 }, { k: 'card', w: 5 }
  ], o => o.w).k;
  const gp = goldenPower(), dm = buffDur();
  if (kind === 'frenzy') {
    const m = 7 * gp, secs = 77 * (S.pUp.p8 ? 1.5 : 1) * dm;
    addBuff('prod', 'frenzy', 'Fisch-Rausch ×' + loc(m, 0, 1), '🌟', m, secs);
    note('🌟 Fisch-Rausch! Produktion ×' + loc(m, 0, 1) + ' für ' + Math.round(secs) + ' Sek.', 'pink');
    say(pick(Q.frenzy));
  } else if (kind === 'lucky') {
    const gain = (Math.min(S.fish * 0.15, cps() * 900) + 13) * gp;
    earn(gain);
    if (refs.stage) floatAt(x, y, '+' + fmt(gain), true);
    note('🍀 Glückstreffer! +' + fmt(gain) + ' Fische', 'pink');
  } else if (kind === 'click') {
    const m = 777 * gp;
    addBuff('click', 'clickfrenzy', 'Klick-Rausch ×' + fmt(m), '👆', m, 13 * dm);
    note('👆 Klick-Rausch! Streicheln ×' + fmt(m) + ' für 13 Sek. – schnell!', 'pink');
    say(pick(Q.clickFrenzy));
  } else if (kind === 'fever') {
    const i = pick(owned);
    const m = Math.min(30, 1 + 0.1 * S.b[i] * gp);
    addBuff('prod', 'fever', B[i].name + '-Fieber ×' + loc(m, 0, 1), B[i].icon, m, 30 * dm);
    note(B[i].icon + ' ' + B[i].name + '-Fieber! Produktion ×' + loc(m, 0, 1) + ' für 30 Sek.', 'pink');
  } else if (kind === 'catnip') {
    const m = 2 * gp;
    addBuff('prod', 'catnip', 'Katzenminze ×' + loc(m, 0, 1), '🌿', m, 180 * dm);
    note('🌿 Katzenminze! Produktion ×' + loc(m, 0, 1) + ' für 3 Min. Alle sind sehr … entspannt.', 'pink');
  } else {
    note('✨ Goldene Überraschung: eine Katzenkarte!', 'pink');
    grantCard(rollCard(0.6), 'in einem Goldfisch');
  }
  if (S.opts.sound && Math.random() < 0.35 && typeof playYuumiSound === 'function') playYuumiSound('Yuumi');
}

/* ================================================================
   EREIGNISSE: Maus, Gurke, Haarball
   ================================================================ */
function spawnMouse() {
  if (mouseEl || !refs.stage) return;
  const el = document.createElement('button');
  el.className = 'cc-mouse' + (Math.random() < 0.5 ? ' rtl' : '');
  el.setAttribute('aria-label', 'Maus fangen');
  el.innerHTML = '<span>🐁</span>';
  el.style.setProperty('--w', (refs.stage.clientWidth + 10) + 'px');
  el.style.animationDuration = (S.up.mo1 ? 8.5 : 6.5) + 's';
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); catchMouse(); });
  el.addEventListener('animationend', e => { if (e.target === el) mouseGone('escaped'); });
  refs.stage.appendChild(el);
  mouseEl = el;
  sfx('squeak');
}
function catchMouse() {
  if (!mouseEl) return;
  const r = mouseEl.getBoundingClientRect();
  mouseGone('caught');
  S.mice++;
  const gain = Math.max(cps() * 60, clickValue() * 30, 25);
  earn(gain);
  floatAt(r.left + r.width / 2, r.top, '+' + fmt(gain), true);
  note('🐁 ' + fill(pick(MOUSE_CAUGHT), { f: fmt(gain) }));
  say(pick(Q.mouseCaught));
  sfx('coin');
  if (Math.random() < Math.min(0.6, 0.15 * dropMult())) grantCard(rollCard(0.2), 'bei einer Maus');
  checkAch();
}
function mouseGone(mode) {
  const el = mouseEl;
  mouseEl = null;
  nextMouse = Date.now() + mouseDelay();
  if (el) el.remove();
  if (mode === 'escaped' && el) {
    S.miceMissed++;
    if (Math.random() < 0.5) note('🐁 ' + pick(MOUSE_MISSED));
    if (Math.random() < 0.4) say(pick(Q.mouseMissed));
  }
}

function spawnCuke() {
  if (cukeEl) return;
  S.cukeSeen++;
  const life = cukeLife();
  const el = document.createElement('button');
  el.className = 'ccx ccx-cuke';
  el.setAttribute('aria-label', 'Gurke entfernen');
  el.innerHTML = CUKE_SVG + '<span class="bar"><i style="animation-duration:' + life + 'ms"></i></span>';
  el.style.left = rnd(6, 74) + 'vw';
  el.style.top = rnd(18, 62) + 'vh';
  el.addEventListener('pointerdown', e => { e.preventDefault(); removeCuke('caught'); });
  document.body.appendChild(el);
  cukeEl = el;
  cukeKill = setTimeout(() => removeCuke('expired'), life);
  say('Was ist DAS denn?! Ist das … eine GURKE?!', 3000);
  sfx('alarm');
}
function removeCuke(mode) {
  clearTimeout(cukeKill);
  const el = cukeEl;
  cukeEl = null;
  nextCuke = Date.now() + cukeDelay();
  if (!el) return;
  if (mode === 'silent') { el.remove(); return; }
  el.classList.add('out');
  setTimeout(() => el.remove(), 600);
  if (mode === 'caught') {
    S.cukes++;
    const gain = Math.max(cps() * 30, clickValue() * 20, 30);
    earn(gain);
    note('🥒 ' + fill(pick(CUKE_GONE), { f: fmt(gain) }), 'pink');
    say(pick(Q.cukeGone));
    sfx('coin');
  } else if (mode === 'expired') {
    S.scared++;
    const m = scareMult();
    addBuff('prod', 'scare', 'Gurkenschreck ×' + loc(m, 0, 1), '🥒', m, 30, true);
    note('🥒 ' + fill(pick(CUKE_SCARE), { m: loc(m, 0, 1) }));
    say(pick(Q.scared));
    sfx('boing');
    if (refs.stage && !reducedMotion()) {
      refs.stage.classList.remove('shake');
      void refs.stage.offsetWidth;
      refs.stage.classList.add('shake');
    }
  }
  checkAch();
}

function openHairball() {
  if (!S.hbReady) return;
  S.hbReady = false;
  S.hairballs++;
  setHidden(refs.hairball, true);
  const pc = Math.min(0.6, 0.35 * dropMult());
  const r = Math.random();
  if (r < pc) {
    note('🟤 Im Haarball steckte … eine Katzenkarte!', 'pink');
    grantCard(rollCard(0.3), 'in einem Haarball');
  } else {
    const rest = (r - pc) / (1 - pc);
    if (rest < 0.6) {
      const gain = Math.max(cps() * 120, clickValue() * 60, 50);
      earn(gain);
      note('🟤 Im Haarball: ' + fmt(gain) + ' Fische! Frag lieber nicht, wie die da reingekommen sind.');
    } else if (rest < 0.85) {
      addBuff('click', 'brushed', 'Frisch gekämmt ×3', '🪮', 3, 30 * buffDur());
      note('🟤 Frisch gekämmt! Streicheln ×3 für 30 Sek.', 'pink');
    } else {
      earn(3);
      note('🟤 Im Haarball: nur Haare. Sehr viele Haare. Und 3 Fische.');
    }
  }
  sfx('coin');
  checkAch();
  save();
}

/* ================================================================
   EREIGNISSE: Laserjagd (Minispiel)
   ================================================================ */
function startLaser() {
  if (!S.up.lp || laser || laserReadyIn() > 0) return;
  if (mouseEl) mouseGone('silent');
  laser = { end: Date.now() + 15000, hits: 0, next: 0, fish: 0 };
  S.laserAt = Date.now();
  refs.stage.classList.add('laser-on');
  setHidden(refs.dot, false);
  setHidden(refs.laserHud, false);
  setHidden(refs.hairball, true);
  moveDot();
  say(pick(Q.laserStart), 2500);
  sfx('zap');
}
function moveDot() {
  if (!laser) return;
  const w = refs.stage.clientWidth, h = refs.stage.clientHeight;
  refs.dot.style.left = rnd(34, w - 34) + 'px';
  refs.dot.style.top = rnd(80, h - 70) + 'px';
  laser.next = Date.now() + Math.max(430, 1050 - laser.hits * 26);
}
function hitDot(e) {
  if (!laser) return;
  laser.hits++;
  const gain = Math.max(cps() * 2, clickValue() * 3, 5) * (1 + laser.hits * 0.04);
  earn(gain);
  laser.fish += gain;
  if (e) floatAt(e.clientX, e.clientY - 16, '+' + fmt(gain), true);
  if (e) { const r = refs.stage.getBoundingClientRect(); sparks(e.clientX - r.left, e.clientY - r.top, '✨'); }
  sfx('zap');
  moveDot();
}
function endLaser(silent) {
  if (!laser) return;
  const h = laser.hits, f = laser.fish;
  laser = null;
  refs.stage.classList.remove('laser-on');
  setHidden(refs.dot, true);
  setHidden(refs.laserHud, true);
  S.laserGames++;
  S.laserBest = Math.max(S.laserBest, h);
  if (!silent) {
    const rating = h >= 35 ? 'Unglaublich! Der Punkt hat jetzt Angst vor dir.' : h >= 20 ? 'Stark! Yuumi ist beeindruckt.'
      : h >= 10 ? 'Nicht schlecht für einen Menschen.' : 'Der Punkt war heute einfach zu schnell.';
    note('🔴 Laserjagd vorbei: ' + h + ' Treffer, +' + fmt(f) + ' Fische. ' + rating, 'pink');
    say(pick(Q.laserEnd));
    if (h >= 20 && Math.random() < Math.min(1, (h >= 30 ? 1 : 0.5) * dropMult())) grantCard(rollCard(0.3), 'bei der Laserjagd');
  }
  checkAch();
  save();
}

/* ================================================================
   AKTIONEN: Futternapf, Expeditionen
   ================================================================ */
function claimDaily() {
  if (!dailyReady()) return;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  S.streak = S.dailyLast === dayKey(y) ? S.streak + 1 : 1;
  S.dailyLast = dayKey();
  S.bestStreak = Math.max(S.bestStreak, S.streak);
  const gain = Math.max(250, cpsNoBuff() * 900 * (1 + 0.1 * Math.min(S.streak - 1, 10)));
  earn(gain);
  const r = refs.daily.getBoundingClientRect();
  floatAt(r.left + r.width / 2, r.top - 10, '+' + fmt(gain), true);
  note('🥣 Tag ' + S.streak + ' in Folge! Der Napf war randvoll: +' + fmt(gain) + ' Fische.' +
    (S.streak % 7 === 0 ? '' : ' (Noch ' + (7 - S.streak % 7) + ' Tag' + (7 - S.streak % 7 === 1 ? '' : 'e') + ' bis zur Bonuskarte)'), 'pink');
  say(pick(Q.daily));
  sfx('coin');
  if (S.streak % 7 === 0) grantCard(rollCard(1.2), 'im Futternapf (7-Tage-Bonus)');
  checkAch();
  save();
}
function startExp(id) {
  const d = DEST_BY_ID[id];
  if (!d || !S.up.ex1) return;
  if (S.exp.length >= expSlots()) { note('🧳 Alle Koffer sind schon unterwegs.'); return; }
  if (d.need && !d.need()) return;
  if (S.exp.some(e => e.d === id)) { note('🧳 Dorthin ist schon ein Team unterwegs.'); return; }
  const now = Date.now();
  S.exp.push({ d: id, start: now, end: now + d.min * 60000, fish: expFish(d) });
  note('🧳 Aufbruch: ' + d.name + '! Zurück in ' + fmtDur(d.min) + '.', 'pink');
  say(pick(Q.expStart));
  sfx('buy');
  expSig = '';
  renderExp(true);
  save();
}
function collectExp(k) {
  const e = S.exp[k];
  if (!e || Date.now() < e.end) return;
  const d = DEST_BY_ID[e.d];
  S.exp.splice(k, 1);
  earn(e.fish);
  S.expDone++;
  S.expKinds[e.d] = (S.expKinds[e.d] || 0) + 1;
  const found = [];
  const dm = dropMult();
  if (Math.random() < Math.min(1, d.card * dm)) found.push(rollCard(d.boost));
  if (d.extra && Math.random() < Math.min(1, d.extra * dm)) found.push(rollCard(d.boost));
  openModal('<h3>🧳 Expedition zurück!</h3><p style="margin-bottom:6px"><b>' + d.icon + ' ' + esc(d.name) + '</b></p>' +
    '<p>' + esc(pick(EXP_REPORTS)) + '</p><div class="ccx-loot"><div>🐟 +' + fmt(e.fish) + ' Fische</div>' +
    (found.length ? found.map(c => '<div>🃏 Eine Katzenkarte (' + RAR_BY_ID[c.r].name + ')</div>').join('') : '<div>🃏 Diesmal keine Karte dabei</div>') +
    '</div><div class="row"><button class="cc-btn pink" data-m="close">Super!</button></div>');
  found.forEach(c => grantCard(c, 'auf einer Expedition'));
  say(pick(Q.expDone));
  sfx('coin');
  expSig = '';
  checkAch();
  renderExp(true);
  updateBadges();
  save();
}

/* ================================================================
   AKTIONEN: Wiedergeburt, Name, Spielstand
   ================================================================ */
function rebirth() {
  const p = pendingLives();
  if (p < 1) return;
  confirmModal('🌟 Wiedergeburt',
    'Du verlierst alle Fische, Gebäude und Upgrades dieser Runde' + (S.exp.length ? ' und deine laufenden Expeditionen' : '') +
    '. Dafür bekommst du <b>' + p + ' Leben</b> (+' + (p * 2) + ' % Produktion für immer). Erfolge, Karten und Outfits bleiben.',
    'Ja, wiedergeboren werden', () => {
      S.lives += p; S.livesEarned += p; S.ascensions++;
      S.fish = S.pUp.p1 ? 1000 : 0;
      S.runFish = S.fish;
      S.b = B.map(() => 0);
      const keep = {};
      if (S.pUp.p12) SPECIAL.forEach(u => { if (S.up[u.id]) keep[u.id] = 1; });
      S.up = keep;
      S.exp = [];
      S.runStart = Date.now();
      buffs = []; combo = 0;
      upSig = ''; pupSig = ''; expSig = '';
      note('🌟 Wiedergeboren! +' + p + ' Leben', 'pink');
      say(pick(Q.rebirth));
      sfx('rebirth');
      checkAch();
      rebuildUpgrades(true);
      updateBuildings();
      updatePrestige();
      updateBadges();
      render();
      save();
    });
}
function openRename() {
  openModal('<h3>✏️ Fabrik umbenennen</h3><p>Wie soll deine Fischfabrik heißen?</p>' +
    '<input type="text" id="ccx-name" maxlength="28" autocomplete="off" value="' + esc(factoryName()) + '">' +
    '<div class="row"><button class="cc-btn" data-m="close">Abbrechen</button><button class="cc-btn pink" data-m="ok">Speichern</button></div>', act => {
    if (act !== 'ok') return;
    const inp = document.getElementById('ccx-name');
    setName((inp ? inp.value : '').replace(/\s+/g, ' ').trim().slice(0, 28));
  });
}
function setName(v) {
  const low = v.toLowerCase();
  if (/hund|dog|wau|wuff|bello|welpe/.test(low)) { S.flags.dog = 1; say(pick(Q.dog)); checkAch(); save(); return; }
  S.name = (v && v !== DEFAULT_NAME) ? v : '';
  refs.title.textContent = factoryName();
  if (/yuumi/.test(low)) { S.flags.self = 1; say(pick(Q.self)); }
  else if (/kiryu/.test(low)) { S.flags.kiryu = 1; say(pick(Q.kiryu)); }
  else if (S.name) say('„' + S.name + '“? Gefällt mir. Hauptsache, es gibt Fisch.');
  checkAch();
  save();
}
function tapTitle() {
  S.titleTaps++;
  refs.title.classList.remove('wiggle');
  void refs.title.offsetWidth;
  refs.title.classList.add('wiggle');
  if (S.titleTaps % 5 === 0) say(pick(Q.titleTap));
  checkAch();
}
function hardReset() {
  confirmModal('🗑️ Alles zurücksetzen?', 'Fische, Erfolge, Karten, Outfits und Leben sind danach <b>für immer weg</b>.', 'Ja, alles löschen', () => {
    const keepOpts = S.opts;
    S = freshState();
    S.opts = keepOpts;
    achN = 0; buffs = []; combo = 0; cardCache = null;
    upSig = ''; pupSig = ''; expSig = ''; cardsSig = ''; wardSig = ''; achSig = '';
    achFresh = 0; cosFresh = 0;
    if (laser) endLaser(true);
    save();
    refs.hint.classList.remove('gone');
    refs.title.textContent = factoryName();
    checkAch(true);
    applyCosmetics();
    rebuildUpgrades(true);
    updateBuildings();
    showPanel('shop');
    render();
    note('Spiel zurückgesetzt. Yuumi tut so, als wäre nichts gewesen.');
  }, true);
}

/* ================================================================
   HAUPTSCHLEIFE
   ================================================================ */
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

  // Robo-Pfote
  if (S.pUp.p11) {
    roboAcc += Math.min(dt, 5);
    if (roboAcc >= 1) {
      roboAcc -= 1;
      earn(clickValue());
      if (visible && refs.robo && !reducedMotion()) { refs.robo.classList.remove('tap'); void refs.robo.offsetWidth; refs.robo.classList.add('tap'); }
    }
  }

  // Combo verfällt
  if (combo && now - lastClickAt > 1200) { combo = 0; updateCombo(false); }

  // Laserjagd
  if (laser) {
    if (now >= laser.end) endLaser();
    else {
      if (now >= laser.next) moveDot();
      setText(refs.laserHud, '🔴 Laserjagd · ' + Math.ceil((laser.end - now) / 1000) + ' s · 🎯 ' + laser.hits + ' Treffer');
    }
  }

  // Ereignisse nur, wenn das Spiel sichtbar ist
  if (visible && !document.hidden) {
    if (!goldenEl && now >= nextGolden) spawnGolden();
    if (!mouseEl && !laser && S.allTime >= 300 && now >= nextMouse) {
      if (reducedMotion()) nextMouse = now + mouseDelay(); else spawnMouse();
    }
    if (!cukeEl && S.opts.cuke && S.allTime >= 2e4 && now >= nextCuke) spawnCuke();
    if (S.clicks > 0 && !idleSaid && now - lastManualClick > 75000) { idleSaid = true; say(pick(Q.idle)); }
  }

  if (tickN % 5 === 0) {
    if (visible) {
      const h = new Date().getHours();
      if (h < 5) S.flags.night = 1;
      if (S.clicks > 0 && now - lastManualClick > 600000) S.flags.patient = 1;
    }
    if (S.runFish >= 1e6) {
      if (now - S.runStart <= 15 * 60000) S.flags.speed = 1;
      if (S.b[2] === 0) S.flags.mousefriend = 1;
    }
    checkAch();
    rebuildUpgrades(false);
    spawnRain();
  }
  if (tickN % 4 === 0) spawnSnow();
  if (tickN % 120 === 0) nextNews();
  if (tickN % 300 === 0) save();
  render();
}

/* ================================================================
   EINGABEN
   ================================================================ */
function bind() {
  refs.cat.addEventListener('pointerdown', e => {
    e.preventDefault();
    clickCat(e.clientX, e.clientY);
  });
  refs.cat.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const r = refs.cat.getBoundingClientRect();
      clickCat(r.left + r.width / 2, r.top + r.height / 2);
    }
  });
  refs.dot.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); hitDot(e); });

  refs.root.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (!t || !refs.root.contains(t) || t.disabled) return;
    const act = t.getAttribute('data-act');
    switch (act) {
      case 'panel': showPanel(t.getAttribute('data-p')); break;
      case 'buymode': { const m = t.getAttribute('data-m'); S.buyMode = m === 'max' ? 'max' : parseInt(m, 10); updateSegs(); updateBuildings(); break; }
      case 'sellmode': S.sellMode = t.getAttribute('data-v') === '1'; updateSegs(); updateBuildings(); break;
      case 'buyB': buyBuilding(parseInt(t.getAttribute('data-i'), 10)); break;
      case 'buyU': buyUpgrade(t.getAttribute('data-id')); break;
      case 'buyP': buyPup(t.getAttribute('data-id')); break;
      case 'upmore': upExpanded = !upExpanded; rebuildUpgrades(true); break;
      case 'rebirth': rebirth(); break;
      case 'opt': { const k = t.getAttribute('data-k'); S.opts[k] = !S.opts[k]; if (k === 'bubbles' && !S.opts.bubbles) hideBubble(); updateSegs(); save(); break; }
      case 'fmt': S.opts.fmt = t.getAttribute('data-v'); numFmt = S.opts.fmt; upSig = ''; pupSig = ''; expSig = ''; achSig = ''; updateSegs(); rebuildUpgrades(true); updateBuildings(); save(); break;
      case 'ach': achInfo(t.getAttribute('data-id'), t); break;
      case 'cardinfo': cardInfo(t.getAttribute('data-id')); break;
      case 'wear': wear(t.getAttribute('data-slot'), t.getAttribute('data-id')); break;
      case 'export': refs.code.value = exportString(); refs.code.select(); refs.codemsg.textContent = 'Code erzeugt – kopiere ihn und bewahre ihn gut auf.';
        try { if (navigator.clipboard) navigator.clipboard.writeText(refs.code.value).then(() => { refs.codemsg.textContent = '✓ Code erzeugt und in die Zwischenablage kopiert.'; }, () => {}); } catch (err) {}
        break;
      case 'import':
        if (!refs.code.value.trim()) { refs.codemsg.textContent = 'Füge zuerst einen Code in das Feld ein.'; break; }
        confirmModal('📥 Spielstand laden?', 'Dein aktueller Spielstand wird durch den Code ersetzt.', 'Ja, laden', () => {
          if (importString(refs.code.value)) {
            buffs = []; combo = 0; upSig = ''; pupSig = ''; expSig = ''; cardsSig = ''; wardSig = ''; achSig = '';
            refs.title.textContent = factoryName();
            applyCosmetics(); rebuildUpgrades(true); updateBuildings(); updateSegs(); render();
            refs.codemsg.textContent = '✓ Spielstand geladen.';
          } else refs.codemsg.textContent = '⚠ Dieser Code ist ungültig.';
        });
        break;
      case 'reset': hardReset(); break;
      case 'rename': openRename(); break;
      case 'title': tapTitle(); break;
      case 'daily': claimDaily(); break;
      case 'laser': startLaser(); break;
      case 'hairball': openHairball(); break;
      case 'expgo': startExp(t.getAttribute('data-id')); break;
      case 'expget': collectExp(parseInt(t.getAttribute('data-k'), 10)); break;
      case 'expopen':
        showPanel('exp');
        if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
          const pe = document.getElementById('cc-p-exp');
          if (pe) pe.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
        }
        break;
      case 'bubble': hideBubble(); break;
      case 'ticker': nextNews(); break;
    }
  });

  refs.modal.addEventListener('click', e => {
    if (e.target === refs.modal) { modalAct('close'); return; }
    const b = e.target.closest('[data-m]');
    if (b) modalAct(b.getAttribute('data-m'));
  });
  refs.modal.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); modalAct('ok'); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalOpen) modalAct('close'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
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
  numFmt = S.opts.fmt;
  buildDom(root);
  bind();
  applyCosmetics();
  const away = (Date.now() - S.lastSave) / 1000;
  lastTick = Date.now();
  tkNoBuff = cpsNoBuff(); tkKit = kittenMult(); tkPerm = permMult(); curCps = tkNoBuff;
  let welcome = '';
  if (had && away > 60) {
    const g = advance(away);
    if (g >= 1) welcome = fill(pick(WELCOME), { t: fmtTime(Math.min(away, offlineCap())), f: fmt(g) });
  }
  if (S.clicks >= 3) refs.hint.classList.add('gone');
  const now = Date.now();
  nextGolden = now + rnd(25000, 60000);
  nextMouse = now + rnd(40000, 90000);
  nextCuke = now + rnd(180000, 300000);
  const newAch = checkAch(true);
  updateSegs();
  rebuildUpgrades(true);
  updateBuildings();
  updatePrestige();
  updateActions();
  updateBadges();
  nextNews();
  render();
  if (migrated) note('🐱 Willkommen bei Yuumis Fischfabrik 2.0! Dein Spielstand wurde übernommen.', 'pink');
  if (welcome) note('👋 ' + welcome, 'pink');
  if (newAch) { note('🏆 ' + newAch + ' Erfolg' + (newAch === 1 ? '' : 'e') + ' freigeschaltet!', 'ach'); achFresh += newAch; updateBadges(); }
  save();
  setInterval(tick, 100);
}
function show() {
  visible = true;
  lastManualClick = Date.now();
  idleSaid = false;
  nextGolden = Math.max(nextGolden, Date.now() + 8000);
  if (!inited) return;
  render();
  if (!greeted) { greeted = true; setTimeout(() => { if (visible) greet(); }, 700); }
}
function hide() {
  visible = false;
  if (!inited) return;
  if (goldenEl) removeGolden(false);
  if (cukeEl) removeCuke('silent');
  if (mouseEl) mouseGone('silent');
  if (laser) endLaser(true);
  hideBubble();
  save();
}

window.CatGame = {
  init: init, show: show, hide: hide,
  _dbg: {
    get S() { return S; }, set S(v) { S = v; },
    cps: cps, cpsNoBuff: cpsNoBuff, clickValue: clickValue, costOf: costOf, tick: tick, fmt: fmt, buyBuilding: buyBuilding,
    buyUpgrade: buyUpgrade, buyPup: buyPup, clickCat: clickCat, spawnGolden: spawnGolden, clickGolden: clickGolden,
    goldenEffect: goldenEffect, pendingLives: pendingLives, advance: advance, checkAch: checkAch, rebuildUpgrades: rebuildUpgrades,
    showPanel: showPanel, render: render, spawnMouse: spawnMouse, catchMouse: catchMouse, spawnCuke: spawnCuke, removeCuke: removeCuke,
    startLaser: startLaser, hitDot: hitDot, endLaser: endLaser, claimDaily: claimDaily, startExp: startExp, collectExp: collectExp,
    grantCard: grantCard, rollCard: rollCard, wear: wear, rebirth: rebirth, setName: setName, openHairball: openHairball,
    get combo() { return combo; }, get laser() { return laser; }, get buffs() { return buffs; }, ACH: ACH, CARDS: CARDS, COS: COS,
    cardBonus: cardBonus, save: save, uniqueCards: uniqueCards
  }
};
})();
