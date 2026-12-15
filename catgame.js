/* ============================================================
   catgame.js – „Yuumis Fischfabrik" 3.0
   Idle-/Klickspiel für den Katzen-Modus von arenadedication.de.
   Wird von index.html nachgeladen. Spielstand: localStorage.
   Alle Grafiken sind selbst gezeichnet (SVG) oder Emoji.
   ============================================================ */
(function () {
'use strict';
if (window.CatGame) return;

const SAVE_KEY = 'catclicker_save_v3';
const OLD_SAVE_KEYS = ['catclicker_save_v2', 'catclicker_save_v1'];
const VERSION = 3;
const GROWTH = 1.15;
const DEFAULT_NAME = 'Yuumis Fischfabrik';

/* ================================================================
   HILFSFUNKTIONEN
   ================================================================ */
let numFmt = 'de';
const SUFFIX = {
  de: ['', 'Tsd.', 'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quadrio.', 'Quadrd.', 'Quintio.', 'Quintd.', 'Sextio.', 'Sextd.',
       'Septio.', 'Septd.', 'Oktio.', 'Oktd.', 'Nonio.', 'Nond.', 'Dezio.', 'Dezd.'],
  short: ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc', 'Vg']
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
function lerp(a, b, t) { return a + (b - a) * t; }
function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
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
   DATEN: Gebäude (30)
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
    tiers: ['Ereignishorizont aus Fisch', 'Gravitation mit Geschmack', 'Fisch-Spaghettisierung', 'Singularitäts-Snacks', 'Schwarzes Fischloch', 'Weißes Fischloch', 'Urknall 2.0'] },
  { name: 'Traumfabrik', plural: 'Traumfabriken', icon: '💭', base: 7e20, cps: 5.2e13,
    desc: 'Katzenträume werden zu Fischen. Schlafen ist jetzt offiziell Arbeit.' },
  { name: 'Sonnenfänger', plural: 'Sonnenfänger', icon: '🌞', base: 9.1e21, cps: 3.4e14,
    desc: 'Fängt Sonnenstrahlen. Katzen legen sich darauf. Daraus entsteht Fisch.' },
  { name: 'Kometenkutter', plural: 'Kometenkutter', icon: '☄️', base: 1.2e23, cps: 2.2e15,
    desc: 'Fischt im Schweif von Kometen. Extrem frischer Fang.' },
  { name: 'Nebel-Aquarium', plural: 'Nebel-Aquarien', icon: '🐠', base: 1.6e24, cps: 1.4e16,
    desc: 'Ein Aquarium so groß wie ein Sternennebel. Die Fische leuchten.' },
  { name: 'Dimensionsklappe', plural: 'Dimensionsklappen', icon: '🚪', base: 2.1e25, cps: 9.1e16,
    desc: 'Eine Katzenklappe in jede Dimension. Durch jede kommt Fisch.' },
  { name: 'Quanten-Kratzbaum', plural: 'Quanten-Kratzbäume', icon: '🌳', base: 2.8e26, cps: 5.9e17,
    desc: 'Steht gleichzeitig überall. Wird gleichzeitig überall zerkratzt.' },
  { name: 'Galaktischer Futterautomat', plural: 'Galaktische Futterautomaten', icon: '🎰', base: 3.7e27, cps: 3.8e18,
    desc: 'Ein Knopf. Unendlich Futter. Das Katzenparadies.' },
  { name: 'Sternenschmiede', plural: 'Sternenschmieden', icon: '⭐', base: 4.9e28, cps: 2.5e19,
    desc: 'Schmiedet Sterne aus Thunfisch. Oder umgekehrt. So genau weiß das keiner.' },
  { name: 'Multiversum-Café', plural: 'Multiversum-Cafés', icon: '🪐', base: 6.5e29, cps: 1.6e20,
    desc: 'Jede Version von dir trinkt hier Kakao. Jede Version der Katze isst Fisch.' },
  { name: 'Ewiger Napf', plural: 'Ewige Näpfe', icon: '🥣', base: 8.6e30, cps: 1.05e21,
    desc: 'Er wird nie leer. Nie. Die Katzen weinen vor Glück.' },
  { name: 'Kosmisches Wollknäuel', plural: 'Kosmische Wollknäuel', icon: '💫', base: 1.14e32, cps: 6.8e21,
    desc: 'Das Universum ist ein Wollknäuel. Jemand hat daran gezogen.' },
  { name: 'Der Urfisch', plural: 'Urfische', icon: '🐋', base: 1.5e33, cps: 4.4e22,
    desc: 'Am Anfang war der Fisch. Und er war gut.' }
];

/* ---------- Stufen-Upgrades (11 pro Gebäude) ---------- */
const TIER_REQ = [1, 5, 25, 50, 100, 150, 200, 250, 300, 400, 500];
const TIER_MULT = [10, 50, 500, 5e4, 5e6, 5e8, 5e11, 5e14, 5e17, 5e21, 5e25];
const TIER_FLAVOR = [
  'Ein guter Anfang. Die Katzen sind vorsichtig optimistisch.',
  'Jetzt wird es ernst. Die Katzen haben eine Besprechung angesetzt – im Karton.',
  'Die Konkurrenz ist neidisch. Es gibt keine Konkurrenz.',
  'Selbst die Hunde in der Nachbarschaft reden darüber.',
  'Wissenschaftlich nicht erklärbar. Katzentechnisch völlig normal.',
  'So gut, dass sogar Yuumi kurz wach geworden ist.',
  'Mehr geht nicht. Dachte man. Dann ging doch mehr.',
  'Astronomen haben es vom Weltall aus gesehen.',
  'Die Götter der Katzen nicken anerkennend. Einmal. Mehr Mühe machen sie sich nicht.',
  'Zeit und Raum haben sich beschwert. Niemand hat zugehört.',
  'Das Ende der Fahnenstange. Die Fahnenstange wurde zerkratzt.'
];
const GENERIC_TIERS = [['Verbesserte', 'Polierte', 'Turbo-', 'Mega-', 'Ultra-', 'Hyper-', 'Legendäre'], ['Kosmische', 'Göttliche', 'Ewige', 'Unendliche']];
function tierName(b, t) {
  if (t < 7 && b.tiers) return b.tiers[t];
  const pre = t < 7 ? GENERIC_TIERS[0][t] : GENERIC_TIERS[1][t - 7];
  return pre.slice(-1) === '-' ? pre + b.plural : pre + ' ' + b.plural;
}

const UPGRADES = [];
B.forEach((b, i) => TIER_REQ.forEach((req, t) => UPGRADES.push({
  id: 'b' + i + '_' + t, type: 'build', i: i, t: t, req: req, cost: b.base * TIER_MULT[t],
  name: tierName(b, t), icon: b.icon,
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
  ['Unendliche Pfote', 1e10, 'Es gibt kein Ende. Nur Streicheln.'],
  ['Quanten-Kraulen', 1e13, 'Du kraulst an zwei Stellen gleichzeitig. Die Katze ist begeistert.'],
  ['Streicheln durch die Zeit', 1e17, 'Du streichelst die Katze von gestern. Sie schnurrt heute.'],
  ['Pfote des Universums', 1e21, 'Jeder Stern ist ein gestreichelter Fisch.'],
  ['Die letzte Streicheleinheit', 1e26, 'Es gibt keine letzte Streicheleinheit. Das war gelogen.']
];
CLICK_UP.forEach((c, k) => UPGRADES.push({
  id: 'c' + k, type: 'click', cost: c[1], name: c[0], icon: '🐾', desc: 'Klicks sind doppelt so stark.', flavor: c[2]
}));

const PCT_UP = [
  ['Streichel-Flüsterer', 5e4, 'Flüstert den Fischen zu, dass sie gestreichelt werden wollen.'],
  ['Kraul-Flüsterer', 5e6, 'Die Fische hören zu. Die Katze nicht.'],
  ['Schnurr-Flüsterer', 5e8, 'Ein Schnurren, so leise, dass nur Thunfische es hören.'],
  ['Katzen-Flüsterer', 5e10, 'Versteht endlich, was „Miau“ bedeutet. Es bedeutet: Fisch.'],
  ['Galaxie-Flüsterer', 5e15, 'Flüstert so laut, dass ganze Sonnensysteme zuhören.'],
  ['Universums-Flüsterer', 5e21, 'Das Universum flüstert zurück. Es sagt: Fisch.']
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
  ['Katzen-Imperatoren', 9e18, 6, 0.30, 'Herrschen über Fabrik, Haus und Sofa.'],
  ['Katzen-Götter', 9e21, 8, 0.35, 'Erscheinen nur, wenn genug Milch im Glas ist.'],
  ['Katzen-Kosmos', 9e25, 10, 0.40, 'Das gesamte Universum schnurrt im Takt.'],
  ['Die Allkatze', 9e30, 13, 0.50, 'Sie ist überall. Sie sieht alles. Sie will Milch.']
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
  { id: 'ar1', cost: 1e6, icon: '🕹️', name: 'Goldener Joystick', desc: 'Minispiel-Belohnungen +25 %.',
    flavor: 'Glänzt so schön, dass man besser spielt. Wissenschaftlich unbewiesen.', req: () => arcadePlays() >= 3 },
  { id: 'cu1', cost: 3e6, icon: '🔔', name: 'Gurken-Alarm', desc: 'Gurken bleiben doppelt so lange, bevor jemand sie bemerkt.',
    flavor: 'Bimmelt, sobald sich grünes Gemüse nähert.', req: () => S.cukeSeen >= 2 },
  { id: 'cb2', cost: 2e7, icon: '💥', name: 'Combo-Meister', desc: 'Jede Combo-Stufe bringt +3 % statt +2 %.',
    flavor: 'Ab hier zählt jede Millisekunde.', req: () => S.bestCombo >= 40 },
  { id: 'cn1', cost: 5e7, icon: '🐷', name: 'Spardose', desc: 'Katzentaler +20 %.',
    flavor: 'Ein Sparschwein in Katzenform. Es frisst Münzen und schnurrt dabei.', req: () => S.coinsAll >= 300 },
  { id: 'gf2', cost: 7.7e7, icon: '✨', name: 'Goldfisch-Parfüm', desc: 'Goldfisch-Effekte halten 20 % länger.',
    flavor: 'Eau de Goldfisch. Für besondere Anlässe.', req: () => S.golden >= 13 },
  { id: 'lp2', cost: 3e8, icon: '🔦', name: 'Profi-Laser', desc: 'Die Abklingzeit des Laserpointers wird halbiert.',
    flavor: 'Doppelt so hell, halb so lange Pause.', req: () => S.laserGames >= 3 },
  { id: 'ex2', cost: 5e8, icon: '🎒', name: 'Zweiter Koffer', desc: 'Eine zusätzliche Expedition gleichzeitig.',
    flavor: 'Für die Katzen, die nicht in den ersten Koffer gepasst haben.', req: () => S.expDone >= 3 },
  { id: 'mo2', cost: 5e9, icon: '📡', name: 'Mäuse-Satellit', desc: 'Gefangene Mäuse bringen dreimal so viel.',
    flavor: 'Überwacht jede Maus der Welt. Die Mäuse finden das übergriffig.', req: () => S.mice >= 15 },
  { id: 'ar2', cost: 1e10, icon: '🏆', name: 'Highscore-Wand', desc: 'Rekord-Boni aus der Spielhalle zählen doppelt (bis 50 % pro Spiel).',
    flavor: 'Eingerahmt, beleuchtet und regelmäßig angehimmelt.', req: () => arcadePlays() >= 15 },
  { id: 'ex3', cost: 5e10, icon: '🥪', name: 'Reiseproviant', desc: 'Expeditionen bringen 50 % mehr Fische.',
    flavor: 'Eine reisende Katze ist eine hungrige Katze.', req: () => S.expDone >= 10 },
  { id: 'gf3', cost: 7.7e11, icon: '🌟', name: 'Goldfisch-Magnet', desc: 'Goldfische erscheinen nochmal 15 % häufiger.',
    flavor: 'Sie kommen. Sie können nicht anders.', req: () => S.golden >= 50 },
  { id: 'ex4', cost: 5e14, icon: '🗺️', name: 'Expeditions-Karte', desc: 'Expeditionen sind 25 % schneller zurück.',
    flavor: 'Zeigt Abkürzungen, die nur Katzen kennen. Meistens über den Kühlschrank.', req: () => S.expDone >= 25 },
  { id: 'gf4', cost: 7.7e15, icon: '🐠', name: 'Goldfisch-Schwarm', desc: 'Goldfische erscheinen 25 % häufiger.',
    flavor: 'Wo einer ist, sind viele. Und alle sind golden.', req: () => S.golden >= 150 },
  { id: 'cn2', cost: 5e18, icon: '🏦', name: 'Katzen-Zentralbank', desc: 'Katzentaler +30 %.',
    flavor: 'Druckt keine Münzen. Bewacht sie nur. Sehr, sehr gründlich.', req: () => S.coinsAll >= 5000 }
];
SPECIAL.forEach(u => { u.type = 'special'; UPGRADES.push(u); });

const UP_BY_ID = {};
UPGRADES.forEach(u => { UP_BY_ID[u.id] = u; });

/* ================================================================
   DATEN: Dauer-Upgrades (Neun Leben)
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
  { id: 'p18', cost: 20, icon: '🕹️', name: 'Spielhallen-Profi', desc: 'Minispiel-Belohnungen +50 %.' },
  { id: 'p7', cost: 25, icon: '🏷️', name: 'Mengenrabatt', desc: 'Gebäude sind 5 % günstiger.' },
  { id: 'p15', cost: 30, icon: '🧳', name: 'Dritter Koffer', desc: 'Eine weitere Expedition gleichzeitig.' },
  { id: 'p19', cost: 35, icon: '🪙', name: 'Taler-Regen', desc: 'Katzentaler +25 %.' },
  { id: 'p8', cost: 40, icon: '⏱️', name: 'Rausch-Verlängerung', desc: 'Der Fisch-Rausch hält 50 % länger.' },
  { id: 'p20', cost: 50, icon: '🧲', name: 'Kartenmagnet', desc: 'Katzenkarten werden nochmal 25 % häufiger gefunden.' },
  { id: 'p16', cost: 60, icon: '💫', name: 'Goldener Schimmer', desc: 'Alle Goldfisch-Effekte sind 20 % stärker.' },
  { id: 'p21', cost: 70, icon: '⛓️', name: 'Combo-Gedächtnis', desc: 'Deine Combo hält doppelt so lange, bevor sie verfällt.' },
  { id: 'p22', cost: 80, icon: '🍲', name: 'Goldener Napf', desc: 'Der Futternapf bringt dreimal so viel.' },
  { id: 'p9', cost: 100, icon: '👑', name: 'Meisterkatze', desc: '+25 % Produktion.' },
  { id: 'p23', cost: 120, icon: '🚂', name: 'Expeditions-Express', desc: 'Expeditionen sind 20 % schneller zurück.' },
  { id: 'p10', cost: 150, icon: '🌌', name: 'Dauer-Nachtschicht', desc: 'Offline-Produktion nochmal +25 %.' },
  { id: 'p24', cost: 200, icon: '🐁', name: 'Mäuse-Diplomatie', desc: 'Gefangene Mäuse bringen fünfmal so viel.' },
  { id: 'p25', cost: 250, icon: '🥗', name: 'Gurkensalat', desc: 'Entsorgte Gurken bringen zehnmal so viel.' },
  { id: 'p26', cost: 300, icon: '💰', name: 'Startkapital', desc: 'Starte jede neue Runde mit 1 Mio. Fischen.' },
  { id: 'p27', cost: 400, icon: '🦾', name: 'Robo-Pfote 2.0', desc: 'Die Robo-Pfote streichelt fünfmal pro Sekunde.' },
  { id: 'p28', cost: 500, icon: '💗', name: 'Starke Leben', desc: 'Jedes Leben bringt +3 % statt +2 % Produktion.' },
  { id: 'p29', cost: 750, icon: '🏢', name: 'Katzen-Konzern', desc: '+100 % Produktion.' },
  { id: 'p17', cost: 999, icon: '💎', name: 'Das neunte Leben', desc: '+100 % Produktion. Mehr Leben geht nicht. Oder?' },
  { id: 'p31', cost: 1500, icon: '🔟', name: 'Das zehnte Leben', desc: 'Doch, es geht mehr! Produktion ×3.' },
  { id: 'p32', cost: 3000, icon: '♾️', name: 'Unsterblichkeit', desc: 'Produktion ×5. Wer braucht schon neun Leben?' }
];
const PUP_BY_ID = {};
PUP.forEach(u => { PUP_BY_ID[u.id] = u; });

/* ================================================================
   DATEN: Sternenwanderung (zweite Wiedergeburt)
   ================================================================ */
const STAR = [
  { id: 'st1', cost: 1, icon: '🌠', name: 'Sternenglanz', desc: 'Produktion ×2.' },
  { id: 'st2', cost: 1, icon: '🎁', name: 'Starthilfe', desc: 'Starte jede Sternenwanderung mit 10 freien Leben.' },
  { id: 'st3', cost: 2, icon: '🎮', name: 'Arcade-Legende', desc: 'Minispiel-Belohnungen ×2.' },
  { id: 'st4', cost: 2, icon: '🪙', name: 'Goldregen', desc: 'Katzentaler +50 %.' },
  { id: 'st5', cost: 3, icon: '🧳', name: 'Sternenexpedition', desc: '+1 Expedition gleichzeitig, Expeditionen 25 % schneller.' },
  { id: 'st6', cost: 4, icon: '🐾', name: 'Kosmisches Schnurren', desc: 'Klicks ×5.' },
  { id: 'st7', cost: 5, icon: '⚙️', name: 'Fabrik-Automatik', desc: 'Schaltet den Auto-Kauf frei: Die Fabrik kauft selbstständig Gebäude und Upgrades.' },
  { id: 'st8', cost: 6, icon: '🍀', name: 'Glückssterne', desc: 'Goldfische 50 % häufiger, Karten 50 % häufiger.' },
  { id: 'st9', cost: 8, icon: '🥛', name: 'Milchstraße', desc: 'Milch wirkt 50 % stärker.' },
  { id: 'st10', cost: 10, icon: '🧠', name: 'Ewiges Gedächtnis', desc: 'Lebens-Upgrades bleiben bei der Sternenwanderung erhalten.' },
  { id: 'st11', cost: 12, icon: '💞', name: 'Lebensquelle', desc: 'Leben wirken doppelt so stark.' },
  { id: 'st12', cost: 20, icon: '💥', name: 'Supernova', desc: 'Produktion ×10.' },
  { id: 'st13', cost: 50, icon: '🌌', name: 'Die unendliche Katze', desc: 'Produktion ×100. Das Universum ist offiziell eine Katzenfabrik.' }
];
const STAR_BY_ID = {};
STAR.forEach(u => { STAR_BY_ID[u.id] = u; });

/* ================================================================
   DATEN: Expeditionen
   ================================================================ */
const DESTS = [
  { id: 'd0', icon: '🧊', name: 'Zum Kühlschrank', min: 5, f: 0.6, card: 0.15, boost: 0, coins: 3,
    txt: 'Ein gefährlicher Weg. Die Tür ist schwer, und das Licht geht von allein an.' },
  { id: 'd1', icon: '🌻', name: 'Nachbars Garten', min: 20, f: 0.5, card: 0.35, boost: 0.2, coins: 8,
    txt: 'Dort wohnt ein Hund. Er ist nett. Die Katzen trauen ihm trotzdem nicht.' },
  { id: 'd2', icon: '⚓', name: 'Fischmarkt am Hafen', min: 60, f: 0.45, card: 0.6, boost: 0.4, coins: 15,
    txt: 'Frischer Fisch, laute Möwen und sehr gute Geschäfte.' },
  { id: 'd3', icon: '❄️', name: 'Das Eismeer', min: 180, f: 0.4, card: 0.85, boost: 0.8, coins: 30,
    txt: 'Eisfischen bei minus 30 Grad. Mit Mütze und sehr viel Würde.' },
  { id: 'd6', icon: '🏝️', name: 'Die Thunfisch-Insel', min: 300, f: 0.4, card: 0.9, boost: 1, coins: 45,
    need: () => S.b[3] >= 10, needTxt: 'Benötigt 10 Fischteiche',
    txt: 'Ein Strand. Palmen. Und überall Thunfisch. Die Katzen wollen nie wieder weg.' },
  { id: 'd4', icon: '🌕', name: 'Der Mond', min: 480, f: 0.35, card: 1, boost: 1.5, extra: 0.4, coins: 60,
    need: () => S.b[8] > 0, needTxt: 'Benötigt eine Mondrakete',
    txt: 'Kein Sauerstoff, aber himmlisch ruhig. Perfekt für ein Nickerchen.' },
  { id: 'd5', icon: '📦', name: 'Das Innere des Kartons', min: 1440, f: 0.3, card: 1, boost: 3, extra: 1, coins: 120,
    need: () => S.b[12] > 0, needTxt: 'Benötigt eine Antimaterie-Kiste',
    txt: 'Niemand weiß, wie groß er von innen ist. Die Katzen schon.' },
  { id: 'd7', icon: '🌈', name: 'Das Ende des Regenbogens', min: 2880, f: 0.3, card: 1, boost: 4, extra: 1, coins: 250,
    need: () => S.b[13] > 0, needTxt: 'Benötigt ein Regenbogen-Prisma',
    txt: 'Dort soll ein Topf voller Fische stehen. Die Katzen wollen nachsehen.' }
];
const DEST_BY_ID = {};
DESTS.forEach(d => { DEST_BY_ID[d.id] = d; });

/* ================================================================
   DATEN: Accessoires (über jedem Skin tragbar)
   Accessoires sind SVGs im selben Koordinatensystem wie die Katze (440 × 430).
   ================================================================ */
function flowerSVG(x, y, c) {
  let s = '';
  for (let k = 0; k < 5; k++) {
    const a = k * 1.2566 - 1.57;
    s += '<circle cx="' + (x + Math.cos(a) * 7.5).toFixed(1) + '" cy="' + (y + Math.sin(a) * 7.5).toFixed(1) + '" r="6.5" fill="' + c + '"/>';
  }
  return s + '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#ffd24a"/>';
}
function pearlsSVG() {
  let s = '';
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    const x = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 225 + t * t * 300;
    const y = (1 - t) * (1 - t) * 290 + 2 * (1 - t) * t * 330 + t * t * 290;
    s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7" fill="#fbf7ff" stroke="#c9bfe0" stroke-width="1.5"/>' +
         '<circle cx="' + (x - 2).toFixed(1) + '" cy="' + (y - 2).toFixed(1) + '" r="2" fill="#fff"/>';
  }
  return s;
}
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
  h6: '<path d="M146 132 Q225 92 304 132" stroke="#4f9a3a" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      flowerSVG(156, 126, '#ff8fc0') + flowerSVG(188, 110, '#ffffff') + flowerSVG(225, 103, '#ff6fa8') + flowerSVG(262, 110, '#ffffff') + flowerSVG(294, 126, '#ff8fc0') +
      '<path d="M172 118 q6 -10 14 -6 M238 106 q8 -8 14 -2" stroke="#6fc24f" stroke-width="5" fill="none" stroke-linecap="round"/>',
  h7: '<ellipse cx="225" cy="52" rx="64" ry="16" fill="none" stroke="#ffd24a" stroke-width="11" opacity=".55"/>' +
      '<ellipse cx="225" cy="52" rx="64" ry="16" fill="none" stroke="#fff3b0" stroke-width="5"/>',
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
  g4: '<path d="M186 250 Q204 262 225 252 Q246 262 264 250 Q262 272 242 270 Q231 268 225 261 Q219 268 208 270 Q188 272 186 250 Z" fill="#ffffff" stroke="#dcdcea" stroke-width="2.5"/>' +
      '<circle cx="200" cy="274" r="4" fill="#ffffff"/><circle cx="252" cy="276" r="3" fill="#ffffff"/>',
  n1: '<path d="M225 304 L178 284 L178 326 Z" fill="#7a3cff" stroke="#3f1a99" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M225 304 L272 284 L272 326 Z" fill="#7a3cff" stroke="#3f1a99" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="212" y="291" width="26" height="26" rx="8" fill="#9b6bff" stroke="#3f1a99" stroke-width="4"/>',
  n2: '<path d="M138 286 Q 225 332 312 286 L 316 310 Q 225 356 134 310 Z" fill="#e0394f" stroke="#8f1222" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M258 314 L 280 376 L 250 380 L 240 320 Z" fill="#e0394f" stroke="#8f1222" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M160 302 Q 225 330 290 302" stroke="#fff" stroke-width="4" fill="none" opacity=".55"/>',
  n3: '<path d="M146 290 Q 225 328 304 290" stroke="#e0394f" stroke-width="13" fill="none" stroke-linecap="round"/>' +
      '<circle cx="225" cy="324" r="18" fill="#ffd24a" stroke="#b8860b" stroke-width="4"/>' +
      '<path d="M212 323 L238 323" stroke="#b8860b" stroke-width="3"/><circle cx="225" cy="332" r="3.5" fill="#7a5200"/>' +
      '<path d="M216 314 L221 310" stroke="#fff6c8" stroke-width="3" stroke-linecap="round"/>',
  n4: pearlsSVG()
};

const COS = [
  { id: 'h1', slot: 'hat', name: 'Krone', icon: '👑', hint: 'Fange insgesamt 1 Mio. Fische', test: () => S.allTime >= 1e6 },
  { id: 'h2', slot: 'hat', name: 'Zauberhut', icon: '🧙', hint: 'Besitze 10 Zaubertürme', test: () => S.b[7] >= 10 },
  { id: 'h3', slot: 'hat', name: 'Partyhut', icon: '🥳', hint: 'Werde einmal wiedergeboren', test: () => S.ascensions >= 1 },
  { id: 'h4', slot: 'hat', name: 'Weihnachtsmütze', icon: '🎅', hint: 'Spiele im Dezember', test: () => new Date().getMonth() === 11 },
  { id: 'h5', slot: 'hat', name: 'Piratenhut', icon: '🏴‍☠️', hint: 'Finde die Karte „Piraten-Paul“', test: () => !!S.cards.k18 },
  { id: 'h6', slot: 'hat', name: 'Blumenkranz', icon: '🌸', hint: 'Sammle 30 verschiedene Katzenkarten', test: () => uniqueCards() >= 30 },
  { id: 'h7', slot: 'hat', name: 'Heiligenschein', icon: '😇', hint: 'Werde 10-mal wiedergeboren', test: () => S.ascensions >= 10 },
  { id: 'g1', slot: 'face', name: 'Sonnenbrille', icon: '😎', hint: 'Fange 27 Goldfische', test: () => S.golden >= 27 },
  { id: 'g2', slot: 'face', name: 'Herzbrille', icon: '😍', hint: 'Sammle 10 verschiedene Katzenkarten', test: () => uniqueCards() >= 10 },
  { id: 'g3', slot: 'face', name: 'Monokel', icon: '🧐', hint: 'Fange insgesamt 1 Mrd. Fische', test: () => S.allTime >= 1e9 },
  { id: 'g4', slot: 'face', name: 'Milchbart', icon: '🥛', hint: 'Ein Geheimnis … vielleicht hat es mit Milch zu tun?', test: () => !!S.flags.milk },
  { id: 'n1', slot: 'neck', name: 'Fliege', icon: '🎀', hint: 'Kaufe 50 Upgrades', test: () => upCount() >= 50 },
  { id: 'n2', slot: 'neck', name: 'Halstuch', icon: '🧣', hint: 'Hol dir 7 Tage am Stück den Futternapf', test: () => S.bestStreak >= 7 },
  { id: 'n3', slot: 'neck', name: 'Glöckchen', icon: '🔔', hint: 'Fange 10 Mäuse (die finden das fair)', test: () => S.mice >= 10 },
  { id: 'n4', slot: 'neck', name: 'Perlenkette', icon: '📿', hint: 'Verdiene insgesamt 1.000 Katzentaler', test: () => S.coinsAll >= 1000 }
];
const COS_BY_ID = {};
COS.forEach(c => { COS_BY_ID[c.id] = c; });
const COS_SLOTS = [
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
   DATEN: Katzenkarten (100)
   ================================================================ */
const RAR = [
  { id: 'c', name: 'Gewöhnlich', color: '#9aa3ad', w: 60, wool: 2 },
  { id: 'r', name: 'Selten', color: '#4fa3ff', w: 25, wool: 4 },
  { id: 'e', name: 'Episch', color: '#b06bff', w: 11, wool: 8 },
  { id: 'l', name: 'Legendär', color: '#ffc44d', w: 3.5, wool: 15 },
  { id: 'm', name: 'Mythisch', color: '#ff6bd6', w: 0.5, wool: 30 }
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
  { id: 'k34', r: 'c', e: '😺', x: '🧦', name: 'Socken-Sophie', d: 'Klaut einzelne Socken. Nie beide. Das wäre ja langweilig.', b: 'coin', v: 2 },
  { id: 'k35', r: 'c', e: '🐱', x: '📰', name: 'Zeitungs-Zacharias', d: 'Legt sich immer genau auf die Seite, die du gerade liest.', b: 'prod', v: 1 },
  { id: 'k36', r: 'c', e: '😸', x: '🛁', name: 'Badewannen-Berta', d: 'Sitzt gern in der leeren Badewanne. Mit Wasser? Niemals.', b: 'cuke', v: 4 },
  { id: 'k37', r: 'c', e: '😼', x: '🖨️', name: 'Drucker-Dieter', d: 'Wartet am Drucker auf warmes Papier. Jeden Tag. Den ganzen Tag.', b: 'offline', v: 2 },
  { id: 'k38', r: 'c', e: '🐈', x: '🧺', name: 'Wäschekorb-Wilma', d: 'Frische Wäsche ist erst fertig, wenn eine Katze darauf geschlafen hat.', b: 'offline', v: 2 },
  { id: 'k39', r: 'c', e: '😹', x: '🎈', name: 'Ballon-Benno', d: 'Hat Angst vor Luftballons. Und vor seinem eigenen Schwanz.', b: 'arcade', v: 3 },
  { id: 'k40', r: 'c', e: '🐱', x: '🔑', name: 'Schlüssel-Schorsch', d: 'Schiebt deine Schlüssel unter das Sofa. Damit du mal zur Ruhe kommst.', b: 'drop', v: 3 },
  { id: 'k41', r: 'c', e: '😺', x: '🍝', name: 'Nudel-Nora', d: 'Hat Spaghetti probiert. Hält sie seitdem für sehr lange Würmer.', b: 'click', v: 2 },
  { id: 'k42', r: 'c', e: '😾', x: '🚿', name: 'Duschvorhang-Detlef', d: 'Hält Wache hinter dem Duschvorhang. Seit drei Jahren.', b: 'combo', v: 2 },
  { id: 'k43', r: 'c', e: '🐈‍⬛', x: '🎃', name: 'Kürbis-Karl', d: 'Hat sich im Herbst in einem Kürbis versteckt. Bis zum Frühling.', b: 'prod', v: 1 },
  { id: 'k44', r: 'c', e: '😸', x: '🪶', name: 'Feder-Frieda', d: 'Jagt Federn. Fängt Federn. Weiß dann nicht weiter.', b: 'click', v: 2 },
  { id: 'k45', r: 'c', e: '😽', x: '💌', name: 'Liebesbrief-Lotte', d: 'Legt dir jeden Morgen eine Maus vor die Tür. Aus Liebe.', b: 'gold', v: 2 },
  { id: 'k46', r: 'c', e: '🐱', x: '🌡️', name: 'Heizungs-Heinz', d: 'Liegt von Oktober bis April auf der Heizung. Im Mai sucht er sie.', b: 'offline', v: 3 },
  { id: 'k47', r: 'c', e: '😹', x: '🧻', name: 'Klopapier-Klaus', d: 'Hat die ganze Rolle abgewickelt. Kunst braucht eben Platz.', b: 'coin', v: 2 },
  { id: 'k48', r: 'c', e: '😺', x: '🪟', name: 'Fensterbank-Fanny', d: 'Kommentiert jeden Vogel draußen. Lautstark und mit Zähneklappern.', b: 'exp', v: 3 },
  { id: 'k49', r: 'c', e: '🐈', x: '🎒', name: 'Rucksack-Rudi', d: 'Will in jeden Rucksack. Vor allem, wenn du ihn gerade packst.', b: 'exp', v: 3 },
  { id: 'k50', r: 'c', e: '😼', x: '📱', name: 'Handy-Hanna', d: 'Legt sich auf dein Handy, sobald du es brauchst. Zufall? Nein.', b: 'arcade', v: 3 },
  { id: 'k51', r: 'c', e: '😸', x: '🥕', name: 'Gemüse-Gisela', d: 'Mag keine Gurken. Möhren auch nicht. Gemüse ist eine Verschwörung.', b: 'cuke', v: 4 },
  { id: 'k52', r: 'c', e: '🐱', x: '🧸', name: 'Kuschel-Kurt', d: 'Schläft nur mit seinem Teddy. Der Teddy schläft nie.', b: 'prod', v: 1 },
  { id: 'k53', r: 'c', e: '😿', x: '🌧️', name: 'Regenwetter-Rita', d: 'Sitzt am Fenster und schaut dem Regen zu. Sehr, sehr dramatisch.', b: 'wool', v: 3 },

  { id: 'k11', r: 'r', e: '😾', x: '📣', name: 'Siam-Sissi', d: 'Hat zu allem eine Meinung. Laut. Sehr laut.', b: 'click', v: 3 },
  { id: 'k12', r: 'r', e: '🦁', x: '💪', name: 'Maine-Coon Maximus', d: 'Hält sich für einen Löwen. Niemand traut sich zu widersprechen.', b: 'prod', v: 3 },
  { id: 'k13', r: 'r', e: '😽', x: '🎀', name: 'Perser-Prinzessin', d: 'Liegt nur auf Seidenkissen. Und auf deinem schwarzen Pulli.', b: 'gold', v: 4 },
  { id: 'k14', r: 'r', e: '🐈‍⬛', x: '🥷', name: 'Ninja-Nala', d: 'Du hast sie nie gesehen. Sie dich schon.', b: 'combo', v: 5 },
  { id: 'k15', r: 'r', e: '😺', x: '🌱', name: 'Gärtner-Günther', d: 'Gräbt Blumenbeete um und nennt es Landschaftsbau.', b: 'exp', v: 5 },
  { id: 'k16', r: 'r', e: '😼', x: '🔍', name: 'Detektivin Dora', d: 'Wer hat den Thunfisch gegessen? Sie weiß es. Sie war es.', b: 'drop', v: 4 },
  { id: 'k17', r: 'r', e: '😻', x: '🍳', name: 'Chefköchin Chantal', d: 'Kocht nur mit Fisch. Als Beilage: Fisch.', b: 'prod', v: 3 },
  { id: 'k18', r: 'r', e: '😸', x: '🏴‍☠️', name: 'Piraten-Paul', d: 'Arrr-Miau! Plündert jede Nacht den Kühlschrank.', b: 'exp', v: 6 },
  { id: 'k19', r: 'r', e: '😎', x: '🎧', name: 'DJ Schnurr', d: 'Legt nur einen Track auf: Schnurren (Extended Mix).', b: 'click', v: 3 },
  { id: 'k54', r: 'r', e: '😼', x: '🎻', name: 'Geigen-Gustav', d: 'Spielt nur eine Note: Miau. Aber in allen Tonarten.', b: 'combo', v: 5 },
  { id: 'k55', r: 'r', e: '😺', x: '🏄', name: 'Surf-Susi', d: 'Surft auf Wollknäueln. Die Welle ist ein Teppich.', b: 'arcade', v: 6 },
  { id: 'k56', r: 'r', e: '🐈', x: '🧪', name: 'Professor Pfote', d: 'Erforscht, wie viele Dinge vom Tisch fallen können. Ergebnis: alle.', b: 'drop', v: 5 },
  { id: 'k57', r: 'r', e: '😸', x: '🎤', name: 'Karaoke-Kiki', d: 'Singt jeden Abend. Die Nachbarn klopfen begeistert an die Wand.', b: 'click', v: 3 },
  { id: 'k58', r: 'r', e: '😻', x: '💐', name: 'Floristin Flora', d: 'Bindet Sträuße aus Katzenminze. Restlos ausverkauft.', b: 'gold', v: 4 },
  { id: 'k59', r: 'r', e: '🐈‍⬛', x: '🕵️', name: 'Agentin 00-Miau', d: 'Lizenz zum Schnurren. Milch geschüttelt, nicht gerührt.', b: 'exp', v: 6 },
  { id: 'k60', r: 'r', e: '😼', x: '⚽', name: 'Torjägerin Tina', d: 'Schießt jeden Ball unter das Sofa. Tor!', b: 'arcade', v: 6 },
  { id: 'k61', r: 'r', e: '😺', x: '🏋️', name: 'Muskel-Max', d: 'Stemmt drei Fische gleichzeitig. Mit einer Pfote.', b: 'click', v: 3 },
  { id: 'k62', r: 'r', e: '🐱', x: '🪄', name: 'Lehrling Lumpi', d: 'Lernt zaubern. Bisher kann er nur Fisch verschwinden lassen.', b: 'gold', v: 4 },
  { id: 'k63', r: 'r', e: '😸', x: '💰', name: 'Bankier Bartholomäus', d: 'Verwaltet die Katzentaler. Gibt grundsätzlich keine heraus.', b: 'coin', v: 5 },
  { id: 'k64', r: 'r', e: '😽', x: '🧶', name: 'Strick-Liesl', d: 'Strickt Pullover aus Wollresten. Für Mäuse.', b: 'wool', v: 6 },
  { id: 'k65', r: 'r', e: '🐈', x: '🎨', name: 'Malerin Pinselpfote', d: 'Malt Seerosen. Mit dem Schwanz. In Thunfischöl.', b: 'prod', v: 3 },
  { id: 'k66', r: 'r', e: '😹', x: '🤹', name: 'Jongleur Jojo', d: 'Jongliert mit drei Wollknäueln. Meistens mit null.', b: 'combo', v: 5 },
  { id: 'k67', r: 'r', e: '😼', x: '🛹', name: 'Skater-Sam', d: 'Fährt Skateboard. Also, das Skateboard fährt. Sam sitzt drauf.', b: 'arcade', v: 6 },
  { id: 'k68', r: 'r', e: '😺', x: '📚', name: 'Bücherwurm Bella', d: 'Liest jedes Buch. Also: liegt auf jedem Buch.', b: 'drop', v: 5 },
  { id: 'k69', r: 'r', e: '🐱', x: '🧭', name: 'Kapitänin Kompass', d: 'Findet jeden Weg. Zum Kühlschrank.', b: 'exp', v: 6 },
  { id: 'k70', r: 'r', e: '😾', x: '🍋', name: 'Zitronen-Zoe', d: 'Hat einmal an einer Zitrone geleckt. Redet nie wieder darüber.', b: 'cuke', v: 8 },
  { id: 'k71', r: 'r', e: '😸', x: '🎲', name: 'Würfel-Wally', d: 'Wirft Würfel vom Tisch. Landet immer auf der Sechs.', b: 'coin', v: 5 },
  { id: 'k72', r: 'r', e: '😻', x: '🍰', name: 'Konditorin Krümel', d: 'Backt Torten aus Thunfisch. Mit Sahne obendrauf.', b: 'prod', v: 3 },

  { id: 'k20', r: 'e', e: '🐈', x: '✨', name: 'Sphynx Sphinxi', d: 'Hat kein Fell, aber dafür sehr viel Würde.', b: 'prod', v: 6 },
  { id: 'k21', r: 'e', e: '😺', x: '🎩', name: 'Zauberkatze Zora', d: 'Zaubert Fische aus dem Hut – und Hüte aus Fischen.', b: 'gold', v: 6 },
  { id: 'k22', r: 'e', e: '🐱', x: '🚀', name: 'Astro-Anton', d: 'Erste Katze auf dem Mond. Fand ihn „okay“.', b: 'exp', v: 10 },
  { id: 'k23', r: 'e', e: '😼', x: '🛡️', name: 'Ritterin Pfotenherz', d: 'Verteidigt den Napf mit ihrem Leben. Mit allen neun.', b: 'combo', v: 8 },
  { id: 'k24', r: 'e', e: '😹', x: '💻', name: 'Hacker-Hugo', d: 'Ist über die Tastatur gelaufen und hat aus Versehen das Internet gehackt.', b: 'click', v: 6 },
  { id: 'k25', r: 'e', e: '😾', x: '🥒', name: 'Gurkenbezwingerin Greta', d: 'Die einzige Katze ohne Angst vor Gurken. Eine lebende Legende.', b: 'cuke', v: 10 },
  { id: 'k26', r: 'e', e: '🙀', x: '🎭', name: 'Opern-Olga', d: 'Singt um 3 Uhr nachts Arien. Niemand hat gefragt.', b: 'drop', v: 8 },
  { id: 'k73', r: 'e', e: '😼', x: '🦇', name: 'Graf Schnurrula', d: 'Schläft tagsüber in einer Kiste. Wie alle Katzen eigentlich.', b: 'offline', v: 12 },
  { id: 'k74', r: 'e', e: '🐈', x: '🐚', name: 'Meerkatze Marina', d: 'Halb Katze, halb Fisch. Hat ein ernstes Identitätsproblem.', b: 'gold', v: 6 },
  { id: 'k75', r: 'e', e: '😺', x: '🔩', name: 'Blechbüchse Berta', d: 'Ein Roboter, der glaubt, eine Katze zu sein. Schnurrt mit 220 Volt.', b: 'click', v: 6 },
  { id: 'k76', r: 'e', e: '😸', x: '🧗', name: 'Gipfelstürmerin Gerda', d: 'Hat den Kühlschrank bestiegen. Ohne Sauerstoff.', b: 'arcade', v: 10 },
  { id: 'k77', r: 'e', e: '🐱', x: '🔭', name: 'Sterngucker Sirius', d: 'Hat einen neuen Stern entdeckt und ihn „Fisch“ getauft.', b: 'exp', v: 10 },
  { id: 'k78', r: 'e', e: '😼', x: '⚗️', name: 'Alchemistin Ambrosia', d: 'Verwandelt Trockenfutter in Nassfutter. Ein echtes Wunder.', b: 'coin', v: 8 },
  { id: 'k79', r: 'e', e: '😹', x: '🎪', name: 'Zirkusdirektor Zampano', d: 'Manege frei für … niemanden. Alle schlafen.', b: 'combo', v: 8 },
  { id: 'k80', r: 'e', e: '😻', x: '🍵', name: 'Teemeisterin Tomoko', d: 'Serviert Tee. Wirft die Tasse dann sehr elegant vom Tisch.', b: 'offline', v: 12 },
  { id: 'k81', r: 'e', e: '🐈‍⬛', x: '🌩️', name: 'Donnerpfote', d: 'Versteckt sich bei jedem Gewitter. Heißt trotzdem so.', b: 'gold', v: 6 },
  { id: 'k82', r: 'e', e: '😺', x: '🏰', name: 'Burgfräulein Brunhilde', d: 'Lebt im höchsten Turm. Des Kratzbaums.', b: 'drop', v: 8 },
  { id: 'k83', r: 'e', e: '😸', x: '🎮', name: 'Zocker-Zeno', d: 'Hält alle Spielhallen-Rekorde. Mit Pfoten. Respekt.', b: 'arcade', v: 10 },
  { id: 'k84', r: 'e', e: '😽', x: '🧵', name: 'Schneiderin Seidenpfote', d: 'Näht Kostüme aus Wolle. Die Wolle wehrt sich.', b: 'wool', v: 10 },
  { id: 'k85', r: 'e', e: '🙀', x: '🛸', name: 'Besuch vom Katzenstern', d: 'Kam mit einem Ufo. Will nur kurz den Laserpointer sehen.', b: 'prod', v: 6 },

  { id: 'k27', r: 'l', e: '🐈', x: '❓', name: 'Schrödingers Katze', d: 'Ist gleichzeitig abgehakt und nicht abgehakt.', b: 'prod', v: 10 },
  { id: 'k28', r: 'l', e: '🐈‍⬛', x: '🏺', name: 'Bastet die Prächtige', d: 'Wurde einst angebetet. Erwartet das weiterhin.', b: 'gold', v: 10 },
  { id: 'k29', r: 'l', e: '🐱', x: '🧘', name: 'Die Große Ruhe', d: 'Hat den Sinn des Lebens gefunden: einen warmen Platz.', b: 'offline', v: 15 },
  { id: 'k30', r: 'l', e: '😼', x: '🌌', name: 'Admiralin Kosmoschnurr', d: 'Kommandiert eine Flotte aus Kartons.', b: 'exp', v: 20 },
  { id: 'k31', r: 'l', e: '😻', x: '👑', name: 'Kaiserin Fluff', d: 'Regiert das Haus. Der Mensch ist nur Personal.', b: 'click', v: 10 },
  { id: 'k86', r: 'l', e: '😼', x: '🗿', name: 'Der Steinerne Wächter', d: 'Bewegt sich nur, wenn niemand hinschaut. Oder wenn es Fisch gibt.', b: 'offline', v: 15 },
  { id: 'k87', r: 'l', e: '🐈', x: '🐉', name: 'Drachenzähmerin Draka', d: 'Hat einen Drachen gezähmt. Er heißt jetzt Fluffi.', b: 'exp', v: 20 },
  { id: 'k88', r: 'l', e: '😺', x: '🏛️', name: 'Philosoph Platokatz', d: '„Ich schnurre, also bin ich.“', b: 'drop', v: 10 },
  { id: 'k89', r: 'l', e: '😸', x: '🐇', name: 'Der Große Mauzini', d: 'Zaubert Kaninchen aus Hüten. Danach frisst er die Hüte.', b: 'gold', v: 10 },
  { id: 'k90', r: 'l', e: '😻', x: '🦚', name: 'Pfauenkatze Prachtvoll', d: 'Schlägt ein Rad. Aus Schwanzhaaren.', b: 'combo', v: 15 },
  { id: 'k91', r: 'l', e: '🐈‍⬛', x: '🌑', name: 'Die Schattenpfote', d: 'Man sieht sie nie. Man sieht nur, dass der Napf leer ist.', b: 'coin', v: 12 },
  { id: 'k92', r: 'l', e: '😼', x: '⚓', name: 'Admiral Ankerpfote', d: 'Hat die sieben Meere befahren. In einer Badewanne.', b: 'exp', v: 20 },
  { id: 'k93', r: 'l', e: '🐱', x: '🎼', name: 'Maestra Miaurella', d: 'Dirigiert das große Schnurr-Orchester. Alle Stimmen: Bass.', b: 'click', v: 10 },
  { id: 'k94', r: 'l', e: '😺', x: '🕹️', name: 'Die Highscore-Legende', d: 'Ihr Name steht ganz oben auf jeder Bestenliste. Er lautet „MIAU“.', b: 'arcade', v: 15 },

  { id: 'k32', r: 'm', e: '😸', x: '🌈', name: 'Regenbogenkatze', d: 'Fliegt. Hinterlässt Regenbogen. Erklärt nichts.', b: 'prod', v: 20 },
  { id: 'k33', r: 'm', e: '📖', x: '✨', name: 'Das sprechende Buch', d: 'Weiß alles. Sagt alles. Hört nie auf zu reden.', b: 'all', v: 15 },
  { id: 'k95', r: 'm', e: '😸', x: '☄️', name: 'Kometenschweif', d: 'Kommt einmal alle tausend Jahre vorbei. Will dann gestreichelt werden.', b: 'all', v: 10 },
  { id: 'k96', r: 'm', e: '🐈', x: '🌳', name: 'Die Weltenkatze', d: 'Auf ihrem Rücken wächst ein Kratzbaum, auf dem die Welt steht.', b: 'prod', v: 25 },
  { id: 'k97', r: 'm', e: '😼', x: '🕰️', name: 'Hüterin der Zeit', d: 'Sie hat die Zeit angehalten. Für ein Nickerchen.', b: 'offline', v: 25 },
  { id: 'k98', r: 'm', e: '😻', x: '💎', name: 'Das Diamantkätzchen', d: 'Funkelt so sehr, dass Goldfische neidisch werden.', b: 'coin', v: 20 },
  { id: 'k99', r: 'm', e: '🙀', x: '🌋', name: 'Vulkanpfote', d: 'Ihr Schnurren lässt ganze Berge beben.', b: 'click', v: 20 },
  { id: 'k100', r: 'm', e: '😺', x: '🌀', name: 'Die Katze zwischen den Welten', d: 'Sie ist überall und nirgends. Meistens aber in deinem Karton.', b: 'arcade', v: 25 }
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
  coin: v => '+' + v + ' % Katzentaler',
  arcade: v => '+' + v + ' % Spielhallen-Belohnung',
  wool: v => '+' + v + ' % Wollreste',
  all: v => '+' + v + ' % Produktion & Klickstärke'
};
const BONUS_KEYS = ['prod', 'click', 'gold', 'drop', 'exp', 'offline', 'combo', 'cuke', 'coin', 'arcade', 'wool'];

/* ================================================================
   SKINS: Die Katze wird aus Einzelteilen als SVG gezeichnet
   (eigene Zeichnung, gleiches Koordinatensystem wie die Accessoires)
   ================================================================ */
const TAIL_D = 'M300 335c70 15 95-55 55-100';
const SKIN_BASE = {
  fur: '#f6f0ff', body: '#eee4ff', line: '#d9c9f7', lineW: 3, belly: '#ffffff', ear: null, earL: null, earR: null, earIn: '#f4a6c8',
  paw: null, tail: null, tip: null,
  mark: '#8a6bd8', mark2: '#b79cf0', markShape: 'tri',
  eyes: 'round', eye: '#2b2252', eyeHi: '#ffffff', pupil: '#15101f', pupilW: 5,
  cheek: '#f4a6c8', nose: '#f08fb8', mouth: '#5b3d7a', whisker: '#cfc3ea',
  book: '#3b64c8', spine: '#2a4aa0', trim: '#f3c85a', bstar: '#f3c85a', bookIcon: 'star', bookTxt: '', glow: '#ffd86b',
  sp1: '#f3c85a', sp2: '#b79cf0',
  pat: null, patC: '#000', patC2: null, patO: 1, patW: 9, seed: 7, shine: false
};
let skinUid = 0;
function sq(v) { return v * v; }
function srng(seed) {
  let s = (seed * 9973 + 1) % 2147483647;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
function n1(v) { return Math.round(v * 10) / 10; }
function star4(x, y, r, fill, attr) {
  const k = r * 0.3;
  return '<path' + (attr || '') + ' d="M' + n1(x) + ' ' + n1(y - r) + 'L' + n1(x + k) + ' ' + n1(y - k) + 'L' + n1(x + r) + ' ' + n1(y) + 'L' + n1(x + k) + ' ' + n1(y + k) +
    'L' + n1(x) + ' ' + n1(y + r) + 'L' + n1(x - k) + ' ' + n1(y + k) + 'L' + n1(x - r) + ' ' + n1(y) + 'L' + n1(x - k) + ' ' + n1(y - k) + 'Z" fill="' + fill + '"/>';
}
function star5(x, y, r, fill, attr) {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
    d += (k ? 'L' : 'M') + n1(x + Math.cos(a) * rr) + ' ' + n1(y + Math.sin(a) * rr);
  }
  return '<path' + (attr || '') + ' d="' + d + 'Z" fill="' + fill + '"/>';
}
function gearD(cx, cy, r, teeth, depth) {
  let d = '';
  const n = teeth * 4;
  for (let k = 0; k < n; k++) {
    const a = (k + 0.5) / n * Math.PI * 2;
    const rr = (k % 4 < 2) ? r : r - depth;
    d += (k ? 'L' : 'M') + n1(cx + Math.cos(a) * rr) + ' ' + n1(cy + Math.sin(a) * rr);
  }
  return d + 'Z';
}
function mir(svg) { return '<g transform="translate(450 0) scale(-1 1)">' + svg + '</g>'; }
function delay(rr) { return ' style="animation-delay:-' + n1(rr() * 3) + 's"'; }

// Streupunkte innerhalb von Kopf ('h') oder sichtbarem Körper ('b')
function scat(seed, n, area, rmin, rmax) {
  const rr = srng(seed), out = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 40) {
    const x = 118 + rr() * 214, y = area === 'h' ? 116 + rr() * 186 : 268 + rr() * 150;
    const inH = sq((x - 225) / 106) + sq((y - 208) / 90) <= 1;
    if (area === 'h') {
      if (!inH) continue;
      if (x > 148 && x < 302 && y > 182 && y < 268) continue;   // Gesicht frei lassen
    } else {
      if (sq((x - 225) / 100) + sq((y - 340) / 75) > 1) continue;
      if (sq((x - 225) / 114) + sq((y - 208) / 98) <= 1) continue;
    }
    out.push({ x: x, y: y, r: rmin + rr() * (rmax - rmin), q: rr() });
  }
  return out;
}

/* ---------- Muster: [Körper, Kopf] ---------- */
const PAT = {
  stripes: p => {
    const g = '<g fill="none" stroke="' + p.patC + '" stroke-width="' + p.patW + '" stroke-linecap="round" opacity="' + p.patO + '"><path d="';
    return [g + 'M134 296q24 12 20 54M155 280q22 18 16 62M136 354q18 10 16 40M316 296q-24 12-20 54M295 280q-22 18-16 62M314 354q-18 10-16 40"/></g>',
      g + 'M205 120q5 20 1 36M225 116v40M245 120q-5 20-1 36M114 196q22 3 38-7M112 222q24 1 40-9M336 196q-22 3-38-7M338 222q-24 1-40-9M128 150q20 4 28 18M322 150q-20 4-28 18"/></g>'];
  },
  ridges: p => {
    const g = '<g fill="none" stroke="' + p.patC + '" stroke-width="' + p.patW + '" stroke-linecap="round" opacity="' + p.patO + '"><path d="';
    return [g + 'M160 270q-26 70 0 150M195 262q-12 80 0 160M255 262q12 80 0 160M290 270q26 70 0 150"/></g>',
      g + 'M172 118q-34 90 0 182M205 112q-14 96 0 196M245 112q14 96 0 196M278 118q34 90 0 182"/></g>'];
  },
  spots: p => {
    const f = (a, s) => scat(s, a === 'h' ? 9 : 9, a, 5, 13).map(d => '<ellipse cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" rx="' + n1(d.r) + '" ry="' + n1(d.r * (0.75 + d.q * 0.4)) + '"/>').join('');
    return ['<g fill="' + p.patC + '" opacity="' + p.patO + '">' + f('b', p.seed) + '</g>', '<g fill="' + p.patC + '" opacity="' + p.patO + '">' + f('h', p.seed + 3) + '</g>'];
  },
  rosettes: p => {
    const f = (a, s) => scat(s, 10, a, 7, 11).map(d => '<circle cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" r="' + n1(d.r) + '"/>').join('');
    const g = '<g fill="' + (p.patC2 || 'none') + '" stroke="' + p.patC + '" stroke-width="4.5" stroke-dasharray="10 5" stroke-linecap="round">';
    return [g + f('b', p.seed) + '</g>', g + f('h', p.seed + 5) + '</g>'];
  },
  dots: p => {
    const f = a => {
      let s = '';
      for (let y = a === 'h' ? 120 : 270, row = 0; y < (a === 'h' ? 300 : 420); y += 26, row++) {
        for (let x = 118 + (row % 2 ? 13 : 0); x < 334; x += 26) {
          const inH = sq((x - 225) / 104) + sq((y - 208) / 88) <= 1;
          if (a === 'h' ? (!inH || (x > 150 && x < 300 && y > 186 && y < 266)) : (inH || sq((x - 225) / 100) + sq((y - 340) / 76) > 1)) continue;
          s += '<circle cx="' + x + '" cy="' + y + '" r="' + (p.patR || 5) + '"/>';
        }
      }
      return '<g fill="' + p.patC + '" opacity="' + p.patO + '">' + s + '</g>';
    };
    return [f('b'), f('h')];
  },
  seeds: p => {
    const f = (a, s) => scat(s, 12, a, 3, 4).map(d => '<ellipse cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" rx="' + n1(d.r * 0.7) + '" ry="' + n1(d.r * 1.3) + '" transform="rotate(' + Math.round(d.q * 60 - 30) + ' ' + n1(d.x) + ' ' + n1(d.y) + ')"/>').join('');
    return ['<g fill="' + p.patC + '">' + f('b', p.seed) + '</g>', '<g fill="' + p.patC + '">' + f('h', p.seed + 1) + '</g>'];
  },
  patches: p => {
    const f = list => (list || []).map(b => '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="' + b[2] + '" ry="' + b[3] + '" fill="' + b[4] + '"' + (b[5] ? ' transform="rotate(' + b[5] + ' ' + b[0] + ' ' + b[1] + ')"' : '') + '/>').join('');
    return [f(p.patB), f(p.patH)];
  },
  points: p => ['', '<g fill="' + p.patC + '"><ellipse cx="225" cy="236" rx="76" ry="58" opacity=".4"/><ellipse cx="225" cy="242" rx="52" ry="40" opacity=".75"/></g>'],
  mask: p => ['<ellipse cx="225" cy="292" rx="112" ry="26" fill="' + p.patC + '"/>',
    '<g fill="' + p.patC + '"><ellipse cx="177" cy="214" rx="33" ry="40" transform="rotate(24 177 214)"/><ellipse cx="273" cy="214" rx="33" ry="40" transform="rotate(-24 273 214)"/></g>'],
  tux: p => ['<path d="M190 268q35 30 70 0l18 70q-53 34-106 0z" fill="' + p.patC + '"/>',
    '<g fill="' + p.patC + '"><ellipse cx="225" cy="254" rx="60" ry="42"/><path d="M225 120l-12 70h24z" opacity=".95"/></g>'],
  stars: p => {
    const f = (a, s) => {
      const rr = srng(s + 11);
      return scat(s, a === 'h' ? 10 : 9, a, 3, 7).map(d => star4(d.x, d.y, d.r, d.q > 0.7 ? (p.patC2 || p.patC) : p.patC, ' class="ck-tw"' + delay(rr))).join('');
    };
    return ['<g>' + f('b', p.seed) + '</g>', '<g>' + f('h', p.seed + 2) + '</g>'];
  },
  galaxy: p => {
    const neb = (cx, cy, rx, ry, c, o) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '" opacity="' + o + '"/>';
    const st = PAT.stars(p);
    return [neb(170, 330, 70, 40, '#ff6bd6', 0.22) + neb(290, 360, 70, 44, '#5fb8ff', 0.22) + st[0],
      neb(160, 160, 70, 50, '#ff6bd6', 0.2) + neb(300, 170, 60, 46, '#5fb8ff', 0.22) + neb(225, 130, 60, 30, '#b98aff', 0.25) + st[1]];
  },
  waves: p => {
    const f = (y0, y1) => {
      let d = '';
      for (let y = y0; y < y1; y += 30) d += 'M100 ' + y + 'q15-12 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0';
      return '<path d="' + d + '" fill="none" stroke="' + p.patC + '" stroke-width="' + (p.patW || 5) + '" stroke-linecap="round" opacity="' + p.patO + '"/>';
    };
    return [f(280, 420), f(126, 186) + f(276, 300)];
  },
  foam: p => {
    const w = PAT.waves(p);
    const b = scat(p.seed, 7, 'b', 4, 9).map(d => '<circle cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" r="' + n1(d.r) + '" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".7"/>').join('');
    const h = scat(p.seed + 4, 6, 'h', 3, 7).map(d => '<circle cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" r="' + n1(d.r) + '" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".7"/>').join('');
    return [w[0] + b, w[1] + h];
  },
  swirl: p => {
    const sp = (cx, cy, s) => '<path d="M0-4a4 4 0 1 1-4 4a9 9 0 0 1 9-9a14 14 0 0 1 14 14a19 19 0 0 1-19 19a24 24 0 0 1-24-24" transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')"/>';
    const g = '<g fill="none" stroke="' + p.patC + '" stroke-width="5" stroke-linecap="round" opacity="' + p.patO + '">';
    return [g + sp(160, 335, 1.1) + sp(292, 340, 1.1) + '</g>', g + sp(150, 150, 0.9) + sp(300, 150, 0.9) + '</g>'];
  },
  candy: p => {
    let d = '';
    for (let x = 60; x < 620; x += 40) d += 'M' + x + ' 90L' + (x - 260) + ' 440';
    const s = '<path d="' + d + '" stroke="' + p.patC + '" stroke-width="15" opacity="' + p.patO + '"/>';
    return [s, s];
  },
  leaves: p => {
    const cols = ['#ffcf4a', '#ff7a2a', '#c8401a', '#ffa83a'];
    const leaf = (d, k) => '<path d="M0 0q9-11 18 0q-9 11-18 0z" fill="' + cols[k % 4] + '" transform="translate(' + n1(d.x - 9) + ' ' + n1(d.y) + ') rotate(' + Math.round(d.q * 360) + ' 9 0) scale(' + n1(0.8 + d.r / 12) + ')"/>';
    return [scat(p.seed, 9, 'b', 2, 6).map(leaf).join(''), scat(p.seed + 2, 9, 'h', 2, 6).map(leaf).join('')];
  },
  porcelain: p => {
    const fl = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="none" stroke="' + p.patC + '" stroke-width="3" stroke-linecap="round">' +
      '<circle r="6" fill="' + p.patC + '"/><path d="M0-8q8-14 16-2q-6 8-16 2M0 8q8 14 16 2q-6-8-16-2M-8 0q-14 8-2 16q8-6 2-16M-8 0q-14-8-2-16q8 6 2 16"/>' +
      '<path d="M18 0q14 0 18-12M-18 0q-14 0-18 12"/></g>';
    return [fl(160, 330, 1) + fl(292, 345, 1.1) + '<path d="M130 395q95 26 190 0" fill="none" stroke="' + p.patC + '" stroke-width="4"/>',
      fl(150, 160, 0.8) + fl(300, 160, 0.8) + '<path d="M140 128q85-30 170 0" fill="none" stroke="' + p.patC + '" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>'];
  },
  facets: p => {
    const tri = (pts, o, c) => '<polygon points="' + pts + '" fill="' + (c || '#000') + '" opacity="' + o + '"/>';
    return [tri('120,330 225,262 160,420', 0.08) + tri('330,330 225,262 290,420', 0.14) + tri('225,262 160,420 290,420', 0.04, '#fff'),
      tri('113,208 225,112 170,300', 0.06) + tri('337,208 225,112 280,300', 0.12) + tri('225,112 170,300 280,300', 0.08, '#fff') + tri('113,208 170,300 140,270', 0.1)];
  },
  pixels: p => {
    let d = '';
    for (let x = 116; x < 340; x += 14) d += 'M' + x + ' 100V430';
    for (let y = 108; y < 430; y += 14) d += 'M100 ' + y + 'H350';
    const s = '<path d="' + d + '" stroke="' + p.patC + '" stroke-width="2" opacity=".45"/>';
    return [s, s];
  },
  holes: p => {
    const f = (a, s) => scat(s, 7, a, 6, 15).map(d => '<ellipse cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" rx="' + n1(d.r) + '" ry="' + n1(d.r * 0.85) + '" fill="' + p.patC + '"/>' +
      '<ellipse cx="' + n1(d.x + d.r * 0.2) + '" cy="' + n1(d.y + d.r * 0.2) + '" rx="' + n1(d.r * 0.7) + '" ry="' + n1(d.r * 0.55) + '" fill="#000" opacity=".12"/>').join('');
    return [f('b', p.seed), f('h', p.seed + 6)];
  },
  scales: p => {
    const f = (y0, y1) => {
      let d = '';
      for (let y = y0, row = 0; y < y1; y += 13, row++) for (let x = 112 + (row % 2) * 8; x < 340; x += 16) d += 'M' + x + ' ' + y + 'q8 9 16 0';
      return '<path d="' + d + '" fill="none" stroke="' + p.patC + '" stroke-width="2.5" opacity="' + p.patO + '"/>';
    };
    return [f(262, 424), f(116, 184) + f(270, 304)];
  },
  bumps: p => {
    const f = (a, s) => scat(s, 14, a, 3, 5).map(d => '<circle cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" r="' + n1(d.r) + '"/>').join('');
    const lines = '<path d="M150 270q-10 70 10 140M300 270q10 70-10 140" stroke="#c9f0a0" stroke-width="6" fill="none" stroke-linecap="round" opacity=".5"/>';
    return [lines + '<g fill="' + p.patC + '">' + f('b', p.seed) + '</g>', '<g fill="' + p.patC + '">' + f('h', p.seed + 3) + '</g>'];
  },
  blobs: p => {
    const b = (cx, cy, r, c, k) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c + '" class="ck-blob' + k + '"/>';
    return [b(170, 380, 22, p.patC, 1) + b(285, 360, 28, p.patC2, 2) + b(230, 410, 16, p.patC, 3),
      b(160, 160, 20, p.patC2, 2) + b(298, 170, 24, p.patC, 1) + b(225, 140, 14, p.patC2, 3)];
  },
  aqua: p => {
    const c = ['#ff9fc8', '#9fd0ff', '#ffe08a', '#b9f0b0', '#d0b0ff'];
    const f = (a, s) => scat(s, 6, a, 18, 30).map((d, k) => '<circle cx="' + n1(d.x) + '" cy="' + n1(d.y) + '" r="' + n1(d.r) + '" fill="' + c[k % 5] + '" opacity=".38"/>').join('');
    return [f('b', p.seed), f('h', p.seed + 9)];
  },
  frost: p => {
    const sh = (pts, o) => '<polygon points="' + pts + '" fill="#ffffff" opacity="' + o + '"/>';
    const ln = '<path d="M150 150l30 30-12 40M300 150l-30 30 12 40M225 112v30" fill="none" stroke="#ffffff" stroke-width="2" opacity=".6"/>';
    return [sh('130,320 200,270 175,380', 0.35) + sh('320,320 250,270 275,380', 0.25) + sh('180,400 225,330 270,400', 0.3),
      sh('120,190 180,130 165,230', 0.4) + sh('330,190 270,130 285,230', 0.3) + sh('190,130 225,112 260,130 225,160', 0.35) + ln];
  },
  bolts: p => {
    const z = 'stroke="' + p.patC + '" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="' + p.patO + '"';
    return ['<path d="M140 300l16 18-10 14 16 22M310 296l-14 20 12 12-16 24M200 395l14-12 10 14 14-10" ' + z + '/>',
      '<path d="M130 160l18 12-8 16 16 14M320 160l-18 12 8 16-16 14M206 124l10 12 10-8 12 12" ' + z + '/>'];
  },
  smoke: p => {
    const w = (d, k) => '<path d="' + d + '" fill="none" stroke="' + p.patC + '" stroke-width="8" stroke-linecap="round" opacity=".35" class="ck-wisp' + k + '"/>';
    return [w('M140 320q20-20 40 0t40 0', 1) + w('M230 380q20-20 40 0t40 0', 2), w('M130 150q20-18 40 0', 2) + w('M280 150q20-18 40 0', 1)];
  },
  brass: p => {
    const riv = pts => pts.map(q => '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="4" fill="' + p.patC + '"/><circle cx="' + (q[0] - 1) + '" cy="' + (q[1] - 1) + '" r="1.5" fill="#fff" opacity=".7"/>').join('');
    return ['<path d="M128 330q97 40 194 0" fill="none" stroke="' + p.patC + '" stroke-width="4"/>' + riv([[140, 338], [175, 352], [275, 352], [310, 338]]),
      '<path d="M118 180q107-40 214 0" fill="none" stroke="' + p.patC + '" stroke-width="4"/>' + riv([[130, 176], [165, 163], [285, 163], [320, 176]])];
  },
  racing: p => ['<path d="M150 268v156M167 263v160M300 268v156M283 263v160" stroke="' + p.patC + '" stroke-width="7"/>', ''],
  melon: p => {
    const rid = PAT.ridges({ patC: p.patC, patW: 11, patO: 1 })[0];
    const seeds = PAT.seeds({ patC: '#2a1a14', seed: p.seed })[1];
    return [rid, seeds];
  }
};

/* ---------- Gesicht ---------- */
function markSVG(p) {
  const m = p.mark;
  if (!m || p.markShape === 'none') return '';
  const m2 = p.mark2 || '#ffffff';
  switch (p.markShape) {
    case 'moon': return '<path d="M234 118a21 21 0 1 0 0 40a16 16 0 1 1 0-40z" fill="' + m + '"/>';
    case 'star': return star5(225, 140, 18, m);
    case 'gem': return '<path d="M225 116l15 24-15 26-15-26z" fill="' + m + '"/><path d="M225 122l7 17-7 7-7-7z" fill="' + m2 + '" opacity=".75"/>';
    case 'heart': return '<path d="M225 162c-18-12-22-24-14-32 5-5 12-3 14 3 2-6 9-8 14-3 8 8 4 20-14 32z" fill="' + m + '"/>';
    case 'drop': return '<path d="M225 116c11 15 15 23 15 31a15 15 0 0 1-30 0c0-8 4-16 15-31z" fill="' + m + '"/><path d="M220 144a5 7 0 0 0 4 9" stroke="' + m2 + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>';
    case 'bolt': return '<path d="M233 114l-20 30h13l-9 24 24-34h-14l10-20z" fill="' + m + '"/>';
    case 'flame': return '<path d="M225 114c15 15 19 29 11 41-3 5-8 8-11 8s-8-3-11-8c-8-12-4-26 11-41z" fill="' + m + '"/><path d="M225 135c6 8 7 15 3 20-1 2-2 3-3 3s-2-1-3-3c-4-5-3-12 3-20z" fill="' + m2 + '"/>';
    case 'clock': return '<circle cx="225" cy="140" r="18" fill="' + m + '"/><circle cx="225" cy="140" r="13" fill="' + m2 + '"/><path d="M225 140v-9M225 140l7 4" stroke="' + m + '" stroke-width="3" stroke-linecap="round"/>';
    default: return '<path d="M225 118l-15 32h30z" fill="' + m + '"/>' + (p.mark2 ? '<path d="M225 150l-9 18h18z" fill="' + p.mark2 + '"/>' : '');
  }
}
function eyesSVG(p, u, C) {
  const st = p.eyes, e = p.eye, hi = p.eyeHi;
  if (st === 'happy') return '<path d="M162 220q18-24 36 0M252 220q18-24 36 0" fill="none" stroke="' + e + '" stroke-width="7" stroke-linecap="round"/>';
  if (st === 'pixel') return '<g' + C('ck-blink') + '><rect x="165" y="194" width="30" height="36" fill="' + e + '"/><rect x="255" y="194" width="30" height="36" fill="' + e + '"/>' +
    '<rect x="169" y="198" width="10" height="10" fill="' + hi + '"/><rect x="259" y="198" width="10" height="10" fill="' + hi + '"/></g>';
  let s = '<g' + C('ck-blink') + '>';
  if (st === 'glow') {
    s += '<ellipse cx="180" cy="212" rx="34" ry="40" fill="url(#' + u + 'e)"/><ellipse cx="270" cy="212" rx="34" ry="40" fill="url(#' + u + 'e)"/>' +
      '<ellipse cx="180" cy="212" rx="17" ry="24" fill="' + e + '"/><ellipse cx="270" cy="212" rx="17" ry="24" fill="' + e + '"/>' +
      '<ellipse cx="180" cy="212" rx="6" ry="15" fill="#ffffff" opacity=".85"/><ellipse cx="270" cy="212" rx="6" ry="15" fill="#ffffff" opacity=".85"/>';
  } else if (st === 'slit') {
    s += '<ellipse cx="180" cy="212" rx="17" ry="24" fill="' + e + '"/><ellipse cx="270" cy="212" rx="17" ry="24" fill="' + e + '"/>' +
      '<ellipse cx="180" cy="213" rx="' + p.pupilW + '" ry="19" fill="' + p.pupil + '"/><ellipse cx="270" cy="213" rx="' + p.pupilW + '" ry="19" fill="' + p.pupil + '"/>' +
      '<circle cx="174" cy="202" r="5" fill="' + hi + '"/><circle cx="264" cy="202" r="5" fill="' + hi + '"/>';
  } else if (st === 'ghost') {
    s += '<ellipse cx="178" cy="214" rx="21" ry="29" fill="' + e + '"/><ellipse cx="272" cy="214" rx="21" ry="29" fill="' + e + '"/>' +
      '<circle cx="171" cy="203" r="6" fill="' + hi + '"/><circle cx="265" cy="203" r="6" fill="' + hi + '"/>';
  } else {
    s += '<ellipse cx="180" cy="212" rx="17" ry="24" fill="' + e + '"/><ellipse cx="270" cy="212" rx="17" ry="24" fill="' + e + '"/>';
    if (st === 'star') s += star4(175, 203, 9, hi) + star4(265, 203, 9, hi);
    else s += '<circle cx="174" cy="202" r="7" fill="' + hi + '"/><circle cx="264" cy="202" r="7" fill="' + hi + '"/>';
    s += '<circle cx="186" cy="223" r="3.5" fill="' + hi + '"/><circle cx="276" cy="223" r="3.5" fill="' + hi + '"/>';
  }
  if (p.sleepy) s += '<path d="M161 212a19 24 0 0 1 38 0zM251 212a19 24 0 0 1 38 0z" fill="' + p.fur + '"/><path d="M161 212h38M251 212h38" stroke="' + p.line + '" stroke-width="3" stroke-linecap="round"/>';
  return s + '</g>';
}
function bookIconSVG(p) {
  const c = p.bstar;
  switch (p.bookIcon) {
    case 'moon': return '<path d="M86 304a20 20 0 1 0 0 38a15 15 0 1 1 0-38z" fill="' + c + '"/>';
    case 'heart': return '<path d="M78 344c-18-12-22-24-14-32 5-5 12-3 14 3 2-6 9-8 14-3 8 8 4 20-14 32z" fill="' + c + '"/>';
    case 'paw': return '<g fill="' + c + '"><ellipse cx="78" cy="334" rx="14" ry="11"/><circle cx="63" cy="317" r="5.5"/><circle cx="73" cy="309" r="5.5"/><circle cx="84" cy="309" r="5.5"/><circle cx="94" cy="317" r="5.5"/></g>';
    case 'bolt': return '<path d="M86 298l-20 30h13l-9 24 24-34h-14l10-20z" fill="' + c + '"/>';
    case 'flame': return '<path d="M78 298c15 15 19 29 11 41-3 5-8 8-11 8s-8-3-11-8c-8-12-4-26 11-41z" fill="' + c + '"/>';
    case 'drop': return '<path d="M78 298c11 15 15 23 15 31a15 15 0 0 1-30 0c0-8 4-16 15-31z" fill="' + c + '"/>';
    case 'gem': return '<path d="M78 298l16 24-16 26-16-26z" fill="' + c + '"/><path d="M78 305l7 17-7 7-7-7z" fill="#ffffff" opacity=".6"/>';
    case 'clock': return '<circle cx="78" cy="322" r="19" fill="none" stroke="' + c + '" stroke-width="4"/><path d="M78 322v-11M78 322l8 5" stroke="' + c + '" stroke-width="3.5" stroke-linecap="round"/>';
    case 'leaf': return '<path d="M62 338q2-34 34-40q-2 34-34 40z" fill="' + c + '"/><path d="M64 336l28-34" stroke="#ffffff" stroke-width="2" opacity=".5"/>';
    case 'fish': return '<path d="M60 322q14-14 30 0q-16 14-30 0zM90 322l10-8v16z" fill="' + c + '"/>';
    case 'txt': return '<text x="74" y="336" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="900" fill="' + c + '">' + esc(p.bookTxt) + '</text>';
    default: return '<path d="M78 300l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="' + c + '"/>';
  }
}

/* ---------- Zusammenbau ---------- */
function catSVG(sk, o) {
  o = o || {};
  const p = Object.assign({}, SKIN_BASE, sk.p || {});
  const u = o.uid || ('k' + (++skinUid));
  const an = o.anim !== false;
  const C = c => an ? ' class="' + c + '"' : '';
  const furF = p.grad ? 'url(#' + u + 'g)' : p.fur;
  const bodyF = p.grad ? 'url(#' + u + 'g)' : p.body;
  const lw = p.lineW;
  const pat = (p.pat && PAT[p.pat]) ? PAT[p.pat](p) : ['', ''];
  let defs = '<clipPath id="' + u + 'b"><ellipse cx="225" cy="340" rx="105" ry="80"/></clipPath>' +
    '<clipPath id="' + u + 'h"><ellipse cx="225" cy="208" rx="112" ry="96"/></clipPath>' +
    '<radialGradient id="' + u + 'l"><stop offset="0" stop-color="' + p.glow + '" stop-opacity=".9"/><stop offset="1" stop-color="' + p.glow + '" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="' + u + 'e"><stop offset=".35" stop-color="' + p.eye + '" stop-opacity=".8"/><stop offset="1" stop-color="' + p.eye + '" stop-opacity="0"/></radialGradient>';
  if (p.grad) defs += '<linearGradient id="' + u + 'g" x1="0" y1="0" x2="' + (p.gradX ? 1 : 0) + '" y2="' + (p.gradX ? 0 : 1) + '">' +
    p.grad.map((c, k) => '<stop offset="' + n1(k / (p.grad.length - 1)) + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
  if (sk.defs) defs += sk.defs(u, p);
  const shine = (p.shine && an) ? '<g transform="rotate(20 225 260)"><rect x="60" y="60" width="46" height="420" fill="#ffffff" opacity=".35" class="ck-shine"/></g>' : '';
  let s = '<svg viewBox="0 0 440 430" xmlns="http://www.w3.org/2000/svg"' + (an && sk.rootCls ? ' class="' + sk.rootCls + '"' : '') + '><defs>' + defs + '</defs>';
  if (sk.back) s += sk.back(u, p, C);
  // Schwanz
  const tailC = p.tail || (p.grad ? 'url(#' + u + 'g)' : p.body);
  s += '<g' + C('ck-tail') + '><path d="' + TAIL_D + '" fill="none" stroke="' + p.line + '" stroke-width="' + (20 + lw * 2) + '" stroke-linecap="round"/>' +
    '<path d="' + TAIL_D + '" fill="none" stroke="' + tailC + '" stroke-width="20" stroke-linecap="round"/>' +
    (p.tip ? '<circle cx="355" cy="235" r="10" fill="' + p.tip + '"/>' : '') + (sk.tailX ? sk.tailX(u, p, C) : '') + '</g>';
  // Körper
  s += p.bodyPath ? '<path d="' + p.bodyPath + '" fill="' + bodyF + '" stroke="' + p.line + '" stroke-width="' + lw + '" stroke-linejoin="round"/>'
    : '<ellipse cx="225" cy="340" rx="105" ry="80" fill="' + bodyF + '" stroke="' + p.line + '" stroke-width="' + lw + '"/>';
  if (pat[0] || shine) s += '<g clip-path="url(#' + u + 'b)">' + pat[0] + shine + '</g>';
  if (p.belly) s += '<ellipse cx="225" cy="352" rx="58" ry="48" fill="' + p.belly + '"/>';
  if (sk.bellyX) s += sk.bellyX(u, p, C);
  // Ohren
  const earL = p.earL || p.ear || furF, earR = p.earR || p.ear || furF;
  if (!p.noEars) s += '<polygon points="128,160 142,66 208,122" fill="' + earL + '" stroke="' + p.line + '" stroke-width="' + lw + '" stroke-linejoin="round"/><polygon points="142,142 150,92 188,123" fill="' + p.earIn + '"/>' +
    '<polygon points="322,160 308,66 242,122" fill="' + earR + '" stroke="' + p.line + '" stroke-width="' + lw + '" stroke-linejoin="round"/><polygon points="308,142 300,92 262,123" fill="' + p.earIn + '"/>';
  // Kopf
  s += '<ellipse cx="225" cy="208" rx="112" ry="96" fill="' + furF + '"/>';
  if (pat[1] || shine) s += '<g clip-path="url(#' + u + 'h)">' + pat[1] + shine + '</g>';
  s += '<ellipse cx="225" cy="208" rx="112" ry="96" fill="none" stroke="' + p.line + '" stroke-width="' + lw + '"/>';
  // Pfoten
  if (!p.noPaws) {
    const pw = p.paw || furF;
    s += '<ellipse cx="180" cy="405" rx="36" ry="20" fill="' + pw + '" stroke="' + p.line + '" stroke-width="' + lw + '"/><ellipse cx="270" cy="405" rx="36" ry="20" fill="' + pw + '" stroke="' + p.line + '" stroke-width="' + lw + '"/>';
  }
  // Gesicht
  s += markSVG(p) + eyesSVG(p, u, C);
  if (p.cheek) s += '<ellipse cx="148" cy="240" rx="13" ry="8" fill="' + p.cheek + '" opacity=".55"/><ellipse cx="302" cy="240" rx="13" ry="8" fill="' + p.cheek + '" opacity=".55"/>';
  s += '<polygon points="217,238 233,238 225,248" fill="' + p.nose + '"/>' +
    '<path d="M225 248q-12 14-26 6M225 248q12 14 26 6" fill="none" stroke="' + p.mouth + '" stroke-width="3" stroke-linecap="round"/>';
  if (p.whisker) s += '<path d="M135 242l-58-9M135 256l-58 11M315 242l58-9M315 256l58 11" stroke="' + p.whisker + '" stroke-width="3" stroke-linecap="round"/>';
  if (sk.faceX) s += sk.faceX(u, p, C);
  // Buch
  if (!p.noBook) {
    s += '<g' + C('ck-book') + '><g transform="rotate(-12 70 330)"><circle cx="70" cy="320" r="62" fill="url(#' + u + 'l)"/>' +
      '<rect x="22" y="262" width="102" height="134" rx="10" fill="' + p.book + '" stroke="' + p.trim + '" stroke-width="6"/>' +
      '<rect x="22" y="262" width="16" height="134" rx="6" fill="' + p.spine + '"/>' + bookIconSVG(p) + '</g></g>';
  }
  // Funkeln
  s += '<g' + C('ck-spk') + '>' + star4(370, 124, 14, p.sp1) + '</g><g' + C('ck-spk ck-d2') + '>' + star4(60, 160, 10, p.sp2) + '</g><g' + C('ck-spk ck-d3') + '>' + star4(395, 310, 10, p.sp2) + '</g>';
  if (sk.front) s += sk.front(u, p, C);
  if (an && sk.evo1) s += '<g class="ck-e1">' + sk.evo1(u, p, C) + '</g>';
  if (an && sk.evo2) s += '<g class="ck-e2">' + sk.evo2(u, p, C) + '</g>';
  return s + '</svg>';
}

/* ---------- Wiederverwendbare Extras ---------- */
const XT = {
  angelWings: (u, p, C) => {
    const w = '<path d="M150 296C112 246 64 226 26 246c20 8 26 18 22 28 22-2 32 8 28 20 20 0 30 10 28 22 18-2 32-6 46-20z" fill="#ffffff" stroke="#e8d8b0" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M140 290C110 262 80 252 50 256M136 300c-22-14-42-18-62-16M132 308c-14-8-28-10-42-8" fill="none" stroke="#efe2c4" stroke-width="3" stroke-linecap="round"/>';
    return '<g' + C('ck-wingL') + '>' + w + '</g><g' + C('ck-wingR') + '>' + mir(w) + '</g>';
  },
  halo: (u, p, C, col) => '<g' + C('ck-halo') + '><ellipse cx="225" cy="70" rx="62" ry="15" fill="none" stroke="' + (col || '#ffd24a') + '" stroke-width="12" opacity=".35"/>' +
    '<ellipse cx="225" cy="70" rx="62" ry="15" fill="none" stroke="' + (col || '#fff3b0') + '" stroke-width="5"/></g>',
  batWings: (u, p, C, col, line) => {
    const w = '<path d="M152 296L40 214l14 40-32 6 40 26-24 22 52 6-6 26z" fill="' + col + '" stroke="' + line + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M152 296L54 254M152 296L62 286M152 296l-14 40" stroke="' + line + '" stroke-width="3" fill="none"/>';
    return '<g' + C('ck-wingL') + '>' + w + '</g><g' + C('ck-wingR') + '>' + mir(w) + '</g>';
  },
  horns: (col, line, big) => {
    const h = big ? '<path d="M172 130C160 96 146 70 128 52c30 14 52 40 62 70z" fill="' + col + '" stroke="' + line + '" stroke-width="3" stroke-linejoin="round"/>'
      : '<path d="M174 126c-8-22-18-36-30-46 22 6 38 20 46 38z" fill="' + col + '" stroke="' + line + '" stroke-width="3" stroke-linejoin="round"/>';
    return h + mir(h);
  },
  flameWings: (u, C, big) => {
    const sc = big ? 1.28 : 1;
    const w = '<g transform="translate(150 300) scale(' + sc + ') translate(-150 -300)"><path d="M150 300C110 280 70 240 40 180c18 12 30 16 40 14-10-18-12-36-6-58 14 30 30 44 48 48-6-16-4-32 6-48 6 36 18 60 40 74 4 30-4 60-18 90z" fill="url(#' + u + 'f)"/>' +
      '<path d="M146 296C120 278 96 250 80 214c14 10 24 12 32 10-4-12-2-24 4-36 8 24 20 36 34 42 0 24-4 46-4 66z" fill="#fff3b0" opacity=".75"/></g>';
    return '<g' + C('ck-flapL') + '>' + w + '</g><g' + C('ck-flapR') + '>' + mir(w) + '</g>';
  },
  crystalWings: (C, extra) => {
    const w = '<g opacity=".9"><polygon points="150,300 40,200 92,286" fill="#bfeaff" stroke="#5fb8e8" stroke-width="3" stroke-linejoin="round"/>' +
      '<polygon points="150,300 60,150 112,270" fill="#e8f8ff" stroke="#5fb8e8" stroke-width="3" stroke-linejoin="round"/>' +
      '<polygon points="150,300 22,262 100,316" fill="#9fdcff" stroke="#5fb8e8" stroke-width="3" stroke-linejoin="round"/>' + (extra || '') + '</g>';
    return '<g' + C('ck-wingL') + '>' + w + '</g><g' + C('ck-wingR') + '>' + mir(w) + '</g>';
  },
  cloud: (cx, cy, s, col, line) => '<g transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')"><path d="M-60 20a26 26 0 0 1 8-46a34 34 0 0 1 62-14a28 28 0 0 1 48 20a22 22 0 0 1 2 40z" fill="' + col + '" stroke="' + line + '" stroke-width="' + n1(3 / s) + '" stroke-linejoin="round"/></g>'
};

/* ================================================================
   DATEN: Skin-Seltenheiten & Skins
   ================================================================ */
const SRAR = [
  { id: 'c', name: 'Gewöhnlich', color: '#a7b0ba', wool: 5, craft: 40, bonus: 1 },
  { id: 'r', name: 'Selten', color: '#4fa3ff', wool: 12, craft: 100, bonus: 2 },
  { id: 'e', name: 'Episch', color: '#b06bff', wool: 30, craft: 260, bonus: 4 },
  { id: 'l', name: 'Legendär', color: '#ffc44d', wool: 75, craft: 650, bonus: 8 },
  { id: 'u', name: 'Ultimate', color: '#ff5fa2', wool: 200, craft: 1600, bonus: 15 }
];
const SRAR_BY_ID = {};
SRAR.forEach(r => { SRAR_BY_ID[r.id] = r; });

// src: start = von Anfang an, ms = Meilenstein, pack = aus Packs (auch herstellbar), egg = geheim
const SKINS = [
  /* ---------- Start & Meilensteine ---------- */
  { id: 'sk0', name: 'Klassisch', r: 'c', src: 'start', d: 'Die Original-Yuumi. Flauschig, lila, unbezahlbar.', p: {} },
  { id: 'sk1', name: 'Goldfell', r: 'r', src: 'ms', hint: 'Fange 7 Goldfische', test: () => S.golden >= 7, d: 'Glänzt wie ein frisch gefangener Goldfisch.',
    p: { fur: '#ffe7a3', body: '#ffdc85', line: '#d9a63a', belly: '#fff6d6', earIn: '#ffb38a', mark: '#c9851a', mark2: '#eab04a', whisker: '#e3bd6e', cheek: '#ffb38a', sp2: '#ffd24a' } },
  { id: 'sk2', name: 'Erdbeere', r: 'r', src: 'ms', hint: 'Schaffe eine 50er-Combo', test: () => S.bestCombo >= 50, d: 'Süß, rot und mit Kernchen. Bitte nicht reinbeißen.',
    p: { fur: '#ffcfe2', body: '#ffbcd6', line: '#ee86b2', belly: '#fff0f6', mark: '#e0457b', mark2: '#ff8fb8', pat: 'seeds', patC: '#ffe27a', whisker: '#f5a7c8', seed: 4 } },
  { id: 'sk3', name: 'Minzschoko', r: 'r', src: 'ms', hint: 'Entsorge 10 Gurken', test: () => S.cukes >= 10, d: 'Erfrischend kühl. Mit Schokostückchen.',
    p: { fur: '#d6f6e6', body: '#c4f0db', line: '#7fcfa8', belly: '#f2fff8', earIn: '#ffb8d0', mark: '#2f9e6e', mark2: '#6fd3a0', whisker: '#a6dcc2', sp2: '#7fe0b0', pat: 'spots', patC: '#5a3a2a', seed: 12 } },
  { id: 'sk4', name: 'Ozean', r: 'r', src: 'ms', hint: 'Schließe 10 Expeditionen ab', test: () => S.expDone >= 10, d: 'Riecht nach Meer. Und ein bisschen nach Thunfisch.',
    p: { fur: '#d4ecff', body: '#bfe1ff', line: '#7db7e8', belly: '#f0f8ff', mark: '#2b6fd6', mark2: '#6fa8ff', earIn: '#ffb8d0', whisker: '#a9cdee', pat: 'waves', patC: '#9fd0ff', sp2: '#7fc4ff' } },
  { id: 'sk5', name: 'Mitternacht', r: 'e', src: 'ms', hint: 'Spiele zwischen 0 und 5 Uhr nachts', test: () => !!S.flags.night, d: 'Für Katzen, die nachts am wachsten sind. Also für alle.',
    p: { fur: '#3a3358', body: '#2f2a4a', line: '#1d1930', belly: '#4b4270', earIn: '#b06bff', mark: '#ffd24a', mark2: '#ffe58a', eyes: 'slit', eye: '#ffd24a', whisker: '#8d84b8', mouth: '#d6c8ff', nose: '#ff8fb8', cheek: null, pat: 'stars', patC: '#ffe9a8', sp2: '#ffe58a' } },
  { id: 'sk6', name: 'Regenbogen', r: 'e', src: 'ms', hint: 'Werde 3-mal wiedergeboren', test: () => S.ascensions >= 3, rootCls: 'ck-rainbow', d: 'Alle Farben auf einmal. Ganz schön viel für eine Katze.',
    p: { grad: ['#ffb3c7', '#ffd9a8', '#fff3a8', '#bff5c4', '#b3dcff', '#d6c2ff'], line: '#c9a8e8', belly: '#ffffff', mark: '#ff6fa8', mark2: '#ffd24a' } },
  { id: 'sk7', name: 'Sternschnuppe', r: 'l', src: 'ms', hint: 'Gehe einmal auf Sternenwanderung', test: () => S.transcends >= 1, d: 'Ist schon einmal durchs halbe Universum gesaust. Wünsch dir was!',
    p: { grad: ['#3b4cb8', '#1a2266'], line: '#0d123a', belly: '#4f62d0', earIn: '#ffe27a', mark: '#ffe27a', markShape: 'star', eyes: 'star', eye: '#0d123a', whisker: '#8f9cf0', mouth: '#dfe4ff', nose: '#ffb0d0', cheek: '#ff9fd6', tip: '#fff3b0', glow: '#fff3b0', sp1: '#ffffff', sp2: '#ffe27a' },
    tailX: () => star5(355, 235, 20, '#fff3b0') + '<circle cx="355" cy="235" r="26" fill="#fff3b0" opacity=".25"/>' },
  { id: 'sk8', name: 'Champion', r: 'e', src: 'ms', hint: 'Schaffe in allen 4 Spielhallen-Spielen mindestens 300 Punkte', test: () => GAMES.every(g => arcBest(g.id) >= 300), d: 'Trainiert täglich. Hauptsächlich das Liegen.',
    p: { fur: '#ffffff', body: '#f4f6ff', line: '#c8cde0', belly: '#ffffff', mark: null, pat: 'racing', patC: '#e0394f', earIn: '#ffb0c4', eye: '#1f2a5a', cheek: '#ffb0c4' },
    front: () => '<path d="M134 156q91-40 182 0l-3 18q-88-36-176 0z" fill="#e0394f" stroke="#8f1222" stroke-width="3" stroke-linejoin="round"/><path d="M140 163q85-32 170 0" stroke="#ffffff" stroke-width="3" fill="none" opacity=".8"/>' +
      '<g transform="translate(225 300)"><path d="M-10-20l10 14 10-14" stroke="#2b54b8" stroke-width="6" fill="none"/><circle cy="6" r="15" fill="#ffd24a" stroke="#b8860b" stroke-width="3"/>' + star5(0, 6, 8, '#fff3b0') + '</g>' },

  /* ---------- Gewöhnlich ---------- */
  { id: 'sc1', name: 'Schneeweiß', r: 'c', src: 'pack', d: 'Weiß wie frischer Schnee. Haart auch genauso überall hin.',
    p: { fur: '#ffffff', body: '#f3f3f8', line: '#d5d5e2', earIn: '#ffc2d6', mark: '#c8d4ff', mark2: '#e0e8ff', eye: '#3a6fd8', whisker: '#dcdce8' } },
  { id: 'sc2', name: 'Rabenschwarz', r: 'c', src: 'pack', d: 'Bringt Glück. Oder Pech. Je nachdem, ob es Fisch gibt.',
    p: { fur: '#2b2731', body: '#25212b', line: '#121015', belly: '#38333f', earIn: '#d68fb0', mark: null, eyes: 'slit', eye: '#a6e05a', whisker: '#6f6878', mouth: '#d8cde0', nose: '#e08fb0', cheek: null, sp2: '#a6e05a' } },
  { id: 'sc3', name: 'Ingwer', r: 'c', src: 'pack', d: 'Ein orangener Kater. Statistisch gesehen der Chaot im Haus.',
    p: { fur: '#ffbf73', body: '#ffad57', line: '#d98235', belly: '#fff0dc', earIn: '#ffb0a0', mark: null, pat: 'stripes', patC: '#e8862f', eyes: 'slit', eye: '#8fd16a', whisker: '#f0c08a', cheek: '#ff9f80' } },
  { id: 'sc4', name: 'Grautiger', r: 'c', src: 'pack', d: 'Getigert, gemütlich und grundsätzlich gegen Montage.',
    p: { fur: '#cfcfd6', body: '#c0c0c9', line: '#8d8d99', belly: '#efeff3', earIn: '#f2b0c4', mark: null, pat: 'stripes', patC: '#7d7d8a', eyes: 'slit', eye: '#7ccf6a', whisker: '#e4e4ea' } },
  { id: 'sc5', name: 'Schokolade', r: 'c', src: 'pack', d: 'Zartbitter im Charakter, Vollmilch im Herzen.',
    p: { fur: '#8a5b3d', body: '#7b4f34', line: '#563622', belly: '#caa07f', earIn: '#f0a8a8', mark: '#5c3a24', mark2: '#a87652', eyes: 'slit', eye: '#ffd06b', whisker: '#c9a68a', mouth: '#f0d8c6', nose: '#f0a0a0', cheek: null } },
  { id: 'sc6', name: 'Vanille', r: 'c', src: 'pack', d: 'Sanft, cremig und immer ein bisschen verschlafen.',
    p: { fur: '#fff4da', body: '#ffeac2', line: '#e9cc95', belly: '#fffbf2', mark: '#e2b46c', mark2: '#f1cf90', whisker: '#efd9aa', sleepy: true } },
  { id: 'sc7', name: 'Siam', r: 'c', src: 'pack', d: 'Blaue Augen, dunkle Ohren, laute Meinung.',
    p: { fur: '#f4e8d6', body: '#ecdcc5', line: '#c7ab88', belly: '#faf3e8', ear: '#5e4838', earIn: '#8a6a55', paw: '#5e4838', tail: '#5e4838', mark: null, pat: 'points', patC: '#5e4838', eyes: 'slit', eye: '#5fa8ff', whisker: '#d8c7ae', nose: '#3a2a20', cheek: null } },
  { id: 'sc8', name: 'Kuhfleck', r: 'c', src: 'pack', d: 'Macht leider keine Milch. Trinkt sie aber gern.',
    p: { fur: '#ffffff', body: '#f6f6f6', line: '#cfcfd8', earL: '#2b2731', earIn: '#ffb5c8', mark: null, nose: '#ffb5c8', tip: '#2b2731', pat: 'patches',
      patB: [[292, 330, 46, 34, '#2b2731', 20], [150, 372, 30, 22, '#2b2731', -10]], patH: [[292, 150, 44, 36, '#2b2731', 15], [140, 236, 22, 18, '#2b2731']] } },
  { id: 'sc9', name: 'Glückskatze', r: 'c', src: 'pack', d: 'Dreifarbig und dreifach so frech.',
    p: { fur: '#ffffff', body: '#fbf8f4', line: '#d8cfc4', earL: '#ffad57', earR: '#2b2731', earIn: '#ffb5c8', mark: null, tip: '#ffad57', pat: 'patches',
      patB: [[150, 330, 44, 34, '#ffad57', 10], [300, 362, 34, 26, '#2b2731', -10]], patH: [[150, 156, 50, 40, '#ffad57', -15], [298, 160, 40, 34, '#2b2731', 15], [316, 236, 18, 14, '#ffad57']] } },
  { id: 'sc10', name: 'Frack', r: 'c', src: 'pack', d: 'Immer schick angezogen. Auch zum Mittagsschlaf.',
    p: { fur: '#2b2731', body: '#25212b', line: '#121015', belly: '#ffffff', paw: '#ffffff', mark: null, pat: 'tux', patC: '#ffffff', eyes: 'slit', eye: '#ffd24a', whisker: '#e6e1ec', mouth: '#3a3341', nose: '#ff9fbf', earIn: '#d68fb0', cheek: null } },
  { id: 'sc11', name: 'Russischblau', r: 'c', src: 'pack', d: 'Elegant, still und sehr, sehr wählerisch beim Futter.',
    p: { fur: '#9fadc2', body: '#909fb5', line: '#6b7a91', belly: '#bcc7d8', earIn: '#d7a5bd', mark: null, eyes: 'slit', eye: '#78d989', whisker: '#c8d1de', mouth: '#4a5568', nose: '#7a6f8a', cheek: null } },
  { id: 'sc12', name: 'Zimtschnecke', r: 'c', src: 'pack', d: 'Riecht nach Gebäck. Ist leider nur eine Katze.',
    p: { fur: '#e0aa7a', body: '#d69c6a', line: '#a86d40', belly: '#f6dcc2', pat: 'swirl', patC: '#b8783f', mark: null, eye: '#5a3a1a', whisker: '#f0cfae' } },
  { id: 'sc13', name: 'Pfirsich', r: 'c', src: 'pack', d: 'Weich wie ein Pfirsich. Genauso flauschig.',
    p: { fur: '#ffd8c2', body: '#ffc8aa', line: '#f0a27e', belly: '#fff1e8', earIn: '#ff9fa8', mark: '#ff8f6b', mark2: '#ffb391', whisker: '#f5c4ad', sp2: '#ffb391' } },
  { id: 'sc14', name: 'Pistazie', r: 'c', src: 'pack', d: 'Grünlich, nussig und unerwartet beliebt.',
    p: { fur: '#e6f2cc', body: '#d8eab5', line: '#a8c47d', belly: '#f6fbea', mark: '#7aa34a', mark2: '#a8cc72', earIn: '#f5b5c5', whisker: '#c5dba2' } },
  { id: 'sc15', name: 'Lavendel', r: 'c', src: 'pack', d: 'Duftet beruhigend. Ist es aber nicht.',
    p: { fur: '#ece2ff', body: '#e0d1ff', line: '#b9a0f0', mark: '#9b6bff', mark2: '#c3a5ff', earIn: '#ffb8e0', pat: 'dots', patC: '#d2bfff', patR: 4 } },

  /* ---------- Selten ---------- */
  { id: 'sr1', name: 'Zuckerwatte', r: 'r', src: 'pack', d: 'Vom Jahrmarkt entkommen. Klebt ein kleines bisschen.',
    p: { grad: ['#ffd1ec', '#d9d4ff', '#c7ecff'], line: '#d9b8f0', mark: '#ff8fd0', mark2: '#9fd8ff', earIn: '#ff9fd6', whisker: '#e0cdf5', sp1: '#ff9fd6', sp2: '#9fd8ff', pat: 'dots', patC: '#ffffff', patO: 0.55, patR: 4 } },
  { id: 'sr2', name: 'Leopard', r: 'r', src: 'pack', d: 'Gefährlich gefleckt. Gefährlich verschmust.',
    p: { fur: '#f4c977', body: '#ebbb62', line: '#b8873a', belly: '#fff1d2', pat: 'rosettes', patC: '#5c3d17', patC2: '#d9a24e', mark: null, eyes: 'slit', eye: '#9ad04f', whisker: '#e8cf9c', seed: 21 } },
  { id: 'sr3', name: 'Tiger', r: 'r', src: 'pack', d: 'Brüllt sehr eindrucksvoll. Es klingt wie „mii“.',
    p: { fur: '#ff9d3c', body: '#f78f2c', line: '#b8601a', belly: '#fff4e6', paw: '#fff4e6', pat: 'stripes', patC: '#2b1a10', patW: 12, mark: null, eyes: 'slit', eye: '#ffd24a', whisker: '#ffd9b0', cheek: null } },
  { id: 'sr4', name: 'Panda', r: 'r', src: 'pack', d: 'Isst lieber Fisch als Bambus. Ein sehr moderner Panda.',
    p: { fur: '#ffffff', body: '#2b2731', line: '#9b9aa8', belly: '#ffffff', ear: '#2b2731', earIn: '#4a4452', paw: '#2b2731', tail: '#2b2731', pat: 'mask', patC: '#2b2731', mark: null, eyes: 'slit', eye: '#ffffff', pupil: '#2b2731', pupilW: 10, eyeHi: '#ffffff', nose: '#2b2731', cheek: '#ffb0c8' } },
  { id: 'sr5', name: 'Kürbis', r: 'r', src: 'pack', d: 'Rund, orange und erstaunlich gut gelaunt für ein Gemüse.',
    p: { fur: '#ff9a3c', body: '#f78a2a', line: '#c45f12', belly: '#ffd3a1', pat: 'ridges', patC: '#e0761c', patW: 8, mark: null, eye: '#3b2208', whisker: '#ffc98e', book: '#6a3d8f', spine: '#4a2a66' },
    front: () => '<path d="M224 116q-2-18 8-28" stroke="#5b8a2e" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M232 94q24-18 38 2q-20 12-38-2z" fill="#6fbf4a" stroke="#3f7a2a" stroke-width="2"/>' },
  { id: 'sr6', name: 'Wassermelone', r: 'r', src: 'pack', d: 'Erfrischend im Sommer. Leider voller Kerne.',
    p: { fur: '#ff7a8a', body: '#4fae4a', paw: '#4fae4a', line: '#2f7a2c', lineW: 7, belly: '#c9efaa', earIn: '#ffd0d6', pat: 'melon', patC: '#2f7a2c', mark: null, eye: '#2a1a14', whisker: '#2f7a2c', mouth: '#7a1a2a', nose: '#c43a50', cheek: null, seed: 31 } },
  { id: 'sr7', name: 'Kaugummi', r: 'r', src: 'pack', d: 'Macht Blasen. Manchmal platzen sie. Dann ist sie beleidigt.',
    p: { fur: '#ff9fd6', body: '#ff8ccb', line: '#e04f9e', belly: '#ffe0f2', mark: '#ffffff', mark2: '#ffd0ec', earIn: '#ffffff', whisker: '#ffc4e6', mouth: '#a02a6a' },
    front: (u, p, C) => '<g' + C('ck-gum') + '><circle cx="246" cy="262" r="24" fill="#ffb8e2" stroke="#ff5fb4" stroke-width="3" opacity=".92"/><circle cx="238" cy="253" r="6" fill="#ffffff" opacity=".8"/></g>' },
  { id: 'sr8', name: 'Heidelbeere', r: 'r', src: 'pack', d: 'Klein, rund, blau und unglaublich süß.',
    p: { fur: '#7d7fe0', body: '#6f71d6', line: '#4b4cb0', belly: '#c9caff', earIn: '#ffb3d9', mark: '#3c3d99', mark2: '#9c9df0', pat: 'dots', patC: '#9a9cf0', eyes: 'slit', eye: '#ffe06b', whisker: '#b9baf5', mouth: '#2a2b70', cheek: '#ff9fd6' } },
  { id: 'sr9', name: 'Matcha', r: 'r', src: 'pack', d: 'Grüner Tee in Katzenform. Sehr achtsam. Sehr flauschig.',
    p: { fur: '#bfdc94', body: '#a9cf76', line: '#7a9e4a', belly: '#eef6dd', mark: '#5e8a34', mark2: '#8fbd5a', earIn: '#f5c0cf', whisker: '#d7ebbb', bookIcon: 'leaf', bstar: '#9fdc6a', book: '#4a6a2a', spine: '#34501c' } },
  { id: 'sr10', name: 'Herbstlaub', r: 'r', src: 'pack', d: 'Raschelt beim Laufen. Springt in jeden Laubhaufen.',
    p: { fur: '#e8884a', body: '#d97638', line: '#9c4a1c', belly: '#ffd9b8', pat: 'leaves', mark: null, eyes: 'slit', eye: '#7fcf5a', whisker: '#ffc9a0', seed: 41 } },
  { id: 'sr11', name: 'Bonbon', r: 'r', src: 'pack', d: 'Rot-weiß gestreift. Garantiert zuckerfrei.',
    p: { fur: '#ffffff', body: '#ffffff', line: '#ff8fb8', belly: null, pat: 'candy', patC: '#ff6f9f', patO: 0.85, mark: '#ff6f9f', mark2: null, earIn: '#ffb0cc', whisker: '#ffc4d8' } },
  { id: 'sr12', name: 'Dalmatiner', r: 'r', src: 'pack', d: 'Weiß nicht, dass das ein Hundemuster ist. Bitte nichts verraten.',
    p: { fur: '#ffffff', body: '#fafafa', line: '#cfcfd8', pat: 'spots', patC: '#1f1d24', mark: null, earL: '#1f1d24', eye: '#3a2a1f', nose: '#1f1d24', seed: 17 } },

  /* ---------- Episch ---------- */
  { id: 'se1', name: 'Sternenstaub', r: 'e', src: 'pack', d: 'Überall funkelt es. Auf dem Sofa übrigens auch.', fx: { part: 'star' },
    p: { grad: ['#2a2470', '#141038'], line: '#0c0a26', belly: '#3a3390', earIn: '#9b8cff', mark: '#ffe27a', markShape: 'star', pat: 'stars', patC: '#fff6c8', patC2: '#9fe0ff', eyes: 'slit', eye: '#9fe0ff', whisker: '#8c86d0', mouth: '#c9c2ff', nose: '#ff9fd6', cheek: null, sp1: '#fff6c8', sp2: '#9fe0ff' } },
  { id: 'se2', name: 'Glühwürmchen', r: 'e', src: 'pack', d: 'Leuchtet im Dunkeln. Die Glühwürmchen folgen ihr überallhin.', fx: { part: 'firefly', orbit: ['firefly', 'firefly', 'firefly'] },
    p: { fur: '#2f4a3a', body: '#28402f', line: '#16261c', belly: '#3d5e48', earIn: '#c9e86b', mark: '#d9ff7a', mark2: '#a6e05a', eyes: 'glow', eye: '#d9ff7a', whisker: '#6f9a7a', mouth: '#d9ffd0', nose: '#a6e05a', cheek: null, glow: '#d9ff7a', sp1: '#d9ff7a', sp2: '#a6e05a' } },
  { id: 'se3', name: 'Goldstatue', r: 'e', src: 'pack', d: 'Aus purem Gold. Bewegt sich trotzdem, sobald es Fisch gibt.',
    p: { grad: ['#fff2b0', '#f2c44a', '#c98f12'], line: '#8a5a00', belly: '#ffe58a', earIn: '#e8b030', mark: '#a86e00', mark2: '#ffe58a', eye: '#7a4a00', whisker: '#c99a2e', mouth: '#6a4000', nose: '#c98f12', cheek: null, shine: true, book: '#a86e00', spine: '#7a4a00', trim: '#fff2b0' } },
  { id: 'se4', name: 'Porzellan', r: 'e', src: 'pack', d: 'Feinstes Porzellan. Bitte nicht vom Tisch werfen. Ironisch, oder?',
    p: { fur: '#ffffff', body: '#f7f9ff', line: '#2b54b8', belly: '#ffffff', pat: 'porcelain', patC: '#2b54b8', mark: '#2b54b8', mark2: null, eye: '#1a2f6e', whisker: '#9fb3e8', cheek: '#9fb3e8', earIn: '#c8d6ff', shine: true, book: '#ffffff', spine: '#c8d6ff', trim: '#2b54b8', bstar: '#2b54b8' } },
  { id: 'se5', name: 'Polarlicht', r: 'e', src: 'pack', rootCls: 'ck-aurora', d: 'Tanzt in allen Farben des Nordens.', fx: { part: 'snow' },
    p: { grad: ['#7af0c8', '#6fb8ff', '#b98aff'], line: '#3a5a9a', belly: '#e8fff8', earIn: '#ffffff', mark: '#ffffff', mark2: '#d8f8ff', pat: 'waves', patC: '#ffffff', patO: 0.35, eye: '#1d2a5a', whisker: '#d8f0ff' } },
  { id: 'se6', name: 'Lavalampe', r: 'e', src: 'pack', d: 'Blubbert vor sich hin. Sehr entspannend. Sehr 70er.',
    p: { fur: '#7a3fb0', body: '#6a3399', line: '#3d1a60', belly: '#9a5fd0', pat: 'blobs', patC: '#ff9a3c', patC2: '#ffd24a', earIn: '#ff9a3c', mark: '#ffd24a', mark2: null, eyes: 'glow', eye: '#ffd24a', whisker: '#b48ad8', mouth: '#ffd9a0', nose: '#ff9a3c', cheek: null } },
  { id: 'se7', name: 'Seifenblase', r: 'e', src: 'pack', rootCls: 'ck-iri', d: 'Schillert in allen Farben. Zerplatzt hoffentlich nicht.', fx: { part: 'bubble' },
    p: { fur: '#eaf6ff', body: '#dceeff', line: '#9cc8ec', belly: '#f8fcff', pat: 'aqua', mark: '#9fd0ff', mark2: '#ffc8e8', eye: '#2a4a7a', whisker: '#c8e0f5', seed: 51 } },
  { id: 'se8', name: 'Origami', r: 'e', src: 'pack', d: 'Aus einem einzigen Blatt Papier gefaltet. Ohne Kleber!',
    p: { fur: '#f4ede0', body: '#efe6d6', line: '#b8a88c', belly: null, pat: 'facets', mark: '#e0457b', mark2: null, eye: '#3a2a1a', whisker: '#c9b89a', cheek: '#ff9fb8', book: '#e0457b', spine: '#b02a5a', trim: '#f4ede0', bstar: '#f4ede0' } },
  { id: 'se9', name: 'Aquarell', r: 'e', src: 'pack', rootCls: 'ck-breathe', d: 'Mit Wasserfarben gemalt. Bitte nicht nass machen.',
    p: { fur: '#fbf7ff', body: '#f6f0ff', line: '#c9b8e8', pat: 'aqua', mark: '#ff8fb8', mark2: '#9fd0ff', earIn: '#ffc8e0', whisker: '#dcd0f0', seed: 61 } },

  /* ---------- Legendär ---------- */
  { id: 'sl1', name: 'Engelchen', r: 'l', src: 'pack', d: 'Unschuldig wie ein Engel. Die Vase ist trotzdem kaputt.', fx: { part: 'feather', aura: 'rgba(255,240,200,.45)' },
    p: { fur: '#fffaf0', body: '#fff3dc', line: '#e8cf9a', belly: '#ffffff', earIn: '#ffd0dc', mark: '#ffd24a', markShape: 'star', eye: '#4a7ad8', eyes: 'star', whisker: '#efdcb4', glow: '#fff3b0', sp1: '#ffd24a', sp2: '#ffe9a8' },
    back: (u, p, C) => XT.angelWings(u, p, C), front: (u, p, C) => XT.halo(u, p, C) },
  { id: 'sl2', name: 'Teufelchen', r: 'l', src: 'pack', d: 'Hat alles vom Tisch geworfen. Und bereut nichts.', fx: { part: 'ember' },
    p: { fur: '#e8484f', body: '#d63c44', line: '#8f1a22', belly: '#ffb8a8', earIn: '#ffcf6b', mark: '#ffcf6b', markShape: 'flame', mark2: '#fff3b0', eyes: 'slit', eye: '#ffd24a', whisker: '#ff9a9a', mouth: '#4a0a10', nose: '#4a0a10', cheek: null, book: '#2b0a10', spine: '#1a0508', trim: '#ffcf6b', bookIcon: 'flame', bstar: '#ff6b3b', glow: '#ff6b3b', sp1: '#ffcf6b', sp2: '#ff6b3b' },
    front: () => XT.horns('#3a0a10', '#1a0508'),
    tailX: (u, p, C) => '<path d="M355 213l18 26-18 12-18-12z" fill="#3a0a10" stroke="#1a0508" stroke-width="3" stroke-linejoin="round"/>' },
  { id: 'sl3', name: 'Drachenkind', r: 'l', src: 'pack', d: 'Speit kein Feuer. Nur kleine Rauchwölkchen, wenn es Hunger hat.', fx: { part: 'smoke' },
    p: { fur: '#6fc77a', body: '#4fae5c', line: '#2a6e34', belly: '#f2e6a0', pat: 'scales', patC: '#3f9a4c', earIn: '#ffb36b', mark: '#ffb36b', markShape: 'gem', mark2: '#fff3b0', eyes: 'slit', eye: '#ffb000', whisker: null, mouth: '#1a4a20', nose: '#2a6e34', cheek: '#ffb36b', book: '#7a3a1a', spine: '#5a2a10', glow: '#ffb36b' },
    back: (u, p, C) => XT.batWings(u, p, C, '#8fd88a', '#2a6e34'),
    front: (u, p, C) => XT.horns('#fff3d0', '#b8a070') + '<path d="M206 118l8-16 8 14zM228 112l8-16 8 16z" fill="#ffb36b" stroke="#a8601a" stroke-width="2"/>' +
      '<g' + C('ck-puff') + '><circle cx="214" cy="232" r="7" fill="#dcdce0" opacity=".8"/><circle cx="206" cy="222" r="5" fill="#dcdce0" opacity=".6"/></g><g' + C('ck-puff ck-d2') + '><circle cx="236" cy="232" r="7" fill="#dcdce0" opacity=".8"/><circle cx="244" cy="222" r="5" fill="#dcdce0" opacity=".6"/></g>' },
  { id: 'sl4', name: 'Wolkenkatze', r: 'l', src: 'pack', d: 'Schwebt auf Wolke sieben. Manchmal regnet es ein bisschen.', fx: { part: 'rain', aura: 'rgba(190,225,255,.4)' },
    p: { fur: '#ffffff', body: '#f2f7ff', line: '#b4cbe8', belly: '#ffffff', earIn: '#cfe4ff', mark: '#9fd0ff', markShape: 'drop', mark2: '#ffffff', eyes: 'happy', eye: '#5a7aa8', whisker: '#d8e6f5', cheek: '#ffc8e0', sp1: '#ffe27a', sp2: '#9fd0ff' },
    back: (u, p, C) => '<g' + C('ck-drift') + '><path d="M70 200a120 120 0 0 1 310 0" fill="none" stroke="#ff9fc8" stroke-width="10" opacity=".5"/><path d="M84 200a106 106 0 0 1 282 0" fill="none" stroke="#ffe27a" stroke-width="10" opacity=".5"/><path d="M98 200a92 92 0 0 1 254 0" fill="none" stroke="#9fe0b0" stroke-width="10" opacity=".5"/><path d="M112 200a78 78 0 0 1 226 0" fill="none" stroke="#9fd0ff" stroke-width="10" opacity=".5"/></g>' +
      XT.cloud(110, 380, 1.1, '#ffffff', '#c8dcf2') + XT.cloud(340, 390, 1, '#ffffff', '#c8dcf2') },
  { id: 'sl5', name: 'Mondkatze', r: 'l', src: 'pack', d: 'Kommt nur nachts heraus. Bringt den Mondschein gleich mit.', fx: { part: 'star', orbit: ['star', 'star'], aura: 'rgba(207,224,255,.4)' },
    p: { fur: '#e8ecf8', body: '#d8deef', line: '#9aa6c8', belly: '#f6f8ff', earIn: '#c9b8ff', mark: '#ffe27a', markShape: 'moon', eyes: 'slit', eye: '#9fe0ff', whisker: '#c8d0e8', glow: '#cfe0ff', book: '#2a3a6a', spine: '#1a2650', bookIcon: 'moon', bstar: '#ffe27a', sp1: '#ffe27a', sp2: '#cfe0ff' },
    back: (u, p, C) => '<g' + C('ck-glowp') + '><circle cx="330" cy="110" r="70" fill="#fff6c8" opacity=".25"/><path d="M352 50a64 64 0 1 0 0 120a50 50 0 1 1 0-120z" fill="#fff3b0"/></g>' },
  { id: 'sl6', name: 'Gespenst', r: 'l', src: 'pack', rootCls: 'ck-ghost', d: 'Buuuh! … Entschuldigung. Buuuh, bitte.', fx: { part: 'wisp' },
    p: { fur: '#f6f4ff', body: '#eeebff', line: '#b8b0e0', belly: null, noPaws: true, mark: null, eyes: 'ghost', eye: '#2b2252', whisker: null, cheek: '#ffb0d0', nose: '#d0c8f0', mouth: '#2b2252', tail: '#eeebff',
      bodyPath: 'M120 340a105 80 0 0 1 210 0v48q-15 24-30 0t-30 0t-30 0t-30 0t-30 0t-30 0t-30 0z' },
    faceX: () => '<ellipse cx="225" cy="262" rx="9" ry="12" fill="#2b2252"/>' },

  /* ---------- Ultimate ---------- */
  { id: 'su1', name: 'Galaxienwanderin', r: 'u', src: 'pack', d: 'Sie trägt ein ganzes Universum im Fell. Und will trotzdem gestreichelt werden.',
    fx: { bg: 'radial-gradient(120% 80% at 50% 8%,#4a2590 0%,#1a0d44 42%,#05030f 100%)', aura: 'rgba(159,232,255,.38)', rays: 'rgba(255,107,214,.22)', orbit: ['planet', 'planet2', 'star', 'star'], part: 'star', click: 'star', color: '#9fe8ff' },
    p: { grad: ['#4a2a9a', '#1a0f48', '#0b0820'], line: '#05040f', belly: '#2a1a60', earIn: '#ff6bd6', mark: '#ffffff', markShape: 'star', pat: 'galaxy', patC: '#ffffff', patC2: '#9fe8ff', eyes: 'glow', eye: '#9fe8ff', whisker: '#8a7ad8', mouth: '#e0d8ff', nose: '#ff6bd6', cheek: '#ff6bd6', book: '#120b30', spine: '#0a0620', trim: '#9fe8ff', bstar: '#ffe27a', glow: '#9fe8ff', sp1: '#ffffff', sp2: '#ff6bd6' },
    back: (u, p, C) => '<ellipse cx="225" cy="330" rx="200" ry="44" fill="none" stroke="#9fe8ff" stroke-width="8" opacity=".55" transform="rotate(-10 225 330)"/>',
    front: (u, p, C) => '<path d="M25 330a200 44 0 0 0 400 0" fill="none" stroke="#c8f4ff" stroke-width="8" opacity=".85" transform="rotate(-10 225 330)"/>',
    evo1: () => '<g stroke="#bfefff" stroke-width="2" opacity=".9" fill="#ffffff"><path d="M150 320L180 300L210 330L250 310L290 340" fill="none"/><circle cx="150" cy="320" r="4"/><circle cx="180" cy="300" r="4"/><circle cx="210" cy="330" r="4"/><circle cx="250" cy="310" r="4"/><circle cx="290" cy="340" r="4"/></g>',
    evo2: (u, p, C) => '<g' + C('ck-shoot') + '><path d="M60 60l90 40" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/><circle cx="150" cy="100" r="5" fill="#ffffff"/></g><g' + C('ck-shoot ck-d2') + '><path d="M300 30l90 40" stroke="#9fe8ff" stroke-width="4" stroke-linecap="round"/><circle cx="390" cy="70" r="5" fill="#9fe8ff"/></g>' +
      '<ellipse cx="225" cy="330" rx="214" ry="52" fill="none" stroke="#ff6bd6" stroke-width="4" opacity=".7" transform="rotate(-10 225 330)" stroke-dasharray="6 10"/>' },
  { id: 'su2', name: 'Phönixflamme', r: 'u', src: 'pack', d: 'Steigt aus der Asche auf. Meistens aus der Asche des Abendessens.',
    fx: { bg: 'radial-gradient(120% 80% at 50% 100%,#ff8a2a 0%,#9a1a0a 38%,#1a0505 100%)', aura: 'rgba(255,138,42,.5)', rays: 'rgba(255,210,74,.25)', orbit: ['ember', 'ember', 'ember'], part: 'ember', click: 'ember', color: '#ff8a2a' },
    defs: u => '<linearGradient id="' + u + 'f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e0301e"/><stop offset=".55" stop-color="#ff8a2a"/><stop offset="1" stop-color="#ffe27a"/></linearGradient>',
    p: { grad: ['#ffe27a', '#ff8a2a', '#d02a1a'], line: '#7a1408', belly: '#ffe9a8', earIn: '#ffe27a', mark: '#fff3b0', markShape: 'flame', mark2: '#ff8a2a', eyes: 'glow', eye: '#ffcf4a', whisker: '#ffb36b', mouth: '#5a1000', nose: '#7a1408', cheek: null, book: '#5a1000', spine: '#3a0800', trim: '#ffd24a', bstar: '#ff8a2a', bookIcon: 'flame', glow: '#ff8a2a', sp1: '#ffe27a', sp2: '#ff8a2a' },
    back: (u, p, C) => XT.flameWings(u, C, false),
    tailX: (u, p, C) => '<g' + C('ck-flick') + '><path d="M355 248c-22-10-26-34-8-52 0 14 8 20 14 18-4-12 2-26 14-32-4 18 6 28 6 40 0 16-12 28-26 26z" fill="url(#' + u + 'f)"/></g>',
    evo1: (u, p, C) => XT.flameWings(u, C, true),
    evo2: (u, p, C) => '<g' + C('ck-flick') + '>' + [150, 185, 225, 265, 300].map((x, k) => '<path d="M' + x + ' 118c-12-14-10-30 2-44 0 12 8 16 10 14-2-10 2-18 8-22 0 16 10 24 4 40-4 10-14 14-24 12z" fill="url(#' + u + 'f)" transform="translate(0 ' + (k === 2 ? -14 : (k % 2 ? 0 : 10)) + ')"/>').join('') + '</g>' },
  { id: 'su3', name: 'Kristallkaiserin', r: 'u', src: 'pack', d: 'Herrscht über ein Reich aus Eis. Mag trotzdem lieber warme Fensterbänke.',
    fx: { bg: 'radial-gradient(120% 80% at 50% 0%,#bfeaff 0%,#3a7ab8 42%,#06142a 100%)', aura: 'rgba(191,234,255,.5)', rays: 'rgba(255,255,255,.25)', orbit: ['crystal', 'crystal', 'crystal'], part: 'snow', click: 'crystal', color: '#bfeaff' },
    p: { fur: '#e2f7ff', body: '#c9eeff', line: '#4fa8dc', belly: '#f4fcff', earIn: '#9fe0ff', mark: '#7fd0ff', markShape: 'gem', pat: 'frost', eyes: 'glow', eye: '#5fd0ff', whisker: '#a8dcf5', mouth: '#2a6a9a', nose: '#7fd0ff', cheek: '#c8e8ff', book: '#bfe8ff', spine: '#7fc4ec', trim: '#ffffff', bstar: '#4fa8dc', bookIcon: 'gem', glow: '#bfeaff', sp1: '#ffffff', sp2: '#9fe0ff', shine: true },
    back: (u, p, C) => XT.crystalWings(C),
    front: () => '<g stroke="#4fa8dc" stroke-width="3" stroke-linejoin="round"><polygon points="170,124 178,74 192,118" fill="#bfeaff"/><polygon points="198,114 212,50 228,112" fill="#e8f8ff"/><polygon points="222,112 238,50 252,114" fill="#bfeaff"/><polygon points="258,118 272,74 280,124" fill="#e8f8ff"/></g>' + star4(225, 92, 9, '#ffffff'),
    evo1: (u, p, C) => '<g' + C('ck-float2') + '><polygon points="70,120 84,90 98,120 84,150" fill="#e8f8ff" stroke="#4fa8dc" stroke-width="3"/><polygon points="352,140 366,110 380,140 366,170" fill="#bfeaff" stroke="#4fa8dc" stroke-width="3"/><polygon points="40,330 52,306 64,330 52,354" fill="#bfeaff" stroke="#4fa8dc" stroke-width="3"/></g>',
    evo2: (u, p, C) => XT.crystalWings(C, '<polygon points="150,300 10,180 80,250" fill="#ffffff" stroke="#5fb8e8" stroke-width="3" stroke-linejoin="round" opacity=".9"/>') + star4(60, 200, 12, '#ffffff', C('ck-tw')) + star4(390, 220, 12, '#ffffff', C('ck-tw')) },
  { id: 'su4', name: 'Nachtmahr', r: 'u', src: 'pack', d: 'Erscheint in deinen Träumen. Und verlangt dort Fisch.',
    fx: { bg: 'radial-gradient(120% 80% at 50% 30%,#3a1a5a 0%,#140a20 50%,#020104 100%)', aura: 'rgba(138,43,226,.5)', rays: 'rgba(255,59,107,.18)', orbit: ['wisp', 'wisp', 'wisp'], part: 'smoke', click: 'wisp', color: '#ff3b6b' },
    p: { fur: '#2c2440', body: '#231c33', line: '#0a0710', belly: '#3a2f52', ear: '#2c2440', earIn: '#8a2be2', mark: '#ff3b6b', mark2: null, eyes: 'glow', eye: '#ff3b6b', whisker: '#5a4a70', mouth: '#ff3b6b', nose: '#0a0710', cheek: null, book: '#1a1424', spine: '#0e0a16', trim: '#8a2be2', bstar: '#ff3b6b', bookIcon: 'moon', glow: '#8a2be2', sp1: '#8a2be2', sp2: '#ff3b6b', pat: 'smoke', patC: '#8a2be2' },
    back: (u, p, C) => '<g' + C('ck-smoke') + '><ellipse cx="120" cy="270" rx="60" ry="40" fill="#5a2a8a" opacity=".35"/><ellipse cx="330" cy="260" rx="64" ry="42" fill="#5a2a8a" opacity=".35"/><ellipse cx="225" cy="120" rx="120" ry="50" fill="#3a1a5a" opacity=".4"/></g>',
    front: () => XT.horns('#1a1424', '#0a0710'),
    evo1: () => XT.horns('#3a1a5a', '#8a2be2', true),
    evo2: (u, p, C) => '<g' + C('ck-pulse') + '><ellipse cx="180" cy="212" rx="40" ry="46" fill="#ff3b6b" opacity=".35"/><ellipse cx="270" cy="212" rx="40" ry="46" fill="#ff3b6b" opacity=".35"/></g><g' + C('ck-flick') + '><path d="M120 100c-10-20 0-40 16-50-4 16 6 22 10 20-2-14 6-24 14-28-2 22 10 34 0 54-8 14-30 16-40 4z" fill="#8a2be2" opacity=".8"/><path d="M290 100c-10-20 0-40 16-50-4 16 6 22 10 20-2-14 6-24 14-28-2 22 10 34 0 54-8 14-30 16-40 4z" fill="#8a2be2" opacity=".8"/></g>' },
  { id: 'su5', name: 'Chronokatze', r: 'u', src: 'pack', d: 'Kommt immer pünktlich. Zum Essen sogar fünf Minuten zu früh.',
    fx: { bg: 'radial-gradient(120% 80% at 50% 20%,#6a4a1a 0%,#2a1a08 50%,#0a0602 100%)', aura: 'rgba(242,211,138,.42)', rays: 'rgba(255,210,74,.18)', orbit: ['cog', 'cog', 'star'], part: 'cog', click: 'cog', color: '#f2d38a' },
    p: { grad: ['#f2d38a', '#c9963a', '#8a5a1a'], line: '#4a2a08', belly: '#fff3d6', earIn: '#e0a84a', mark: '#4a2a08', markShape: 'clock', mark2: '#fff3d6', pat: 'brass', patC: '#6a4010', eyes: 'slit', eye: '#ffd24a', whisker: '#c9a05a', mouth: '#4a2a08', nose: '#4a2a08', cheek: null, book: '#4a2a08', spine: '#2a1804', trim: '#f2d38a', bookIcon: 'clock', bstar: '#f2d38a', glow: '#ffd24a', sp1: '#ffd24a', sp2: '#f2d38a' },
    back: (u, p, C) => '<g' + C('ck-spin') + ' style="transform-origin:90px 140px"><path d="' + gearD(90, 140, 62, 10, 12) + '" fill="#a8742a" stroke="#4a2a08" stroke-width="3"/><circle cx="90" cy="140" r="20" fill="#4a2a08"/></g>' +
      '<g' + C('ck-spinr') + ' style="transform-origin:360px 190px"><path d="' + gearD(360, 190, 48, 8, 10) + '" fill="#c9963a" stroke="#4a2a08" stroke-width="3"/><circle cx="360" cy="190" r="15" fill="#4a2a08"/></g>',
    bellyX: (u, p, C) => '<circle cx="225" cy="352" r="38" fill="#fff8e6" stroke="#4a2a08" stroke-width="4"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => { const a = k * Math.PI / 6; return '<circle cx="' + n1(225 + Math.cos(a) * 30) + '" cy="' + n1(352 + Math.sin(a) * 30) + '" r="' + (k % 3 ? 2 : 3.5) + '" fill="#4a2a08"/>'; }).join('') +
      '<g' + C('ck-hand') + ' style="transform-origin:225px 352px"><path d="M225 352V326" stroke="#4a2a08" stroke-width="4" stroke-linecap="round"/></g>' +
      '<g' + C('ck-hand2') + ' style="transform-origin:225px 352px"><path d="M225 352h18" stroke="#c43a1a" stroke-width="4" stroke-linecap="round"/></g><circle cx="225" cy="352" r="5" fill="#4a2a08"/>',
    evo1: (u, p, C) => '<g' + C('ck-spin') + ' style="transform-origin:60px 330px"><path d="' + gearD(60, 330, 40, 7, 9) + '" fill="#f2d38a" stroke="#4a2a08" stroke-width="3"/><circle cx="60" cy="330" r="12" fill="#4a2a08"/></g>',
    evo2: () => '<g fill="none" stroke="#ffd24a" stroke-width="4"><circle cx="225" cy="260" r="150" class="ck-ripple"/><circle cx="225" cy="260" r="150" class="ck-ripple ck-d2"/></g>' },
  { id: 'su6', name: 'Gezeitenkönigin', r: 'u', src: 'pack', d: 'Befiehlt Ebbe und Flut. Und dass der Napf voll sein soll.',
    fx: { bg: 'linear-gradient(180deg,#0a5a8a 0%,#06284a 55%,#020c1a 100%)', aura: 'rgba(122,240,224,.4)', rays: 'rgba(122,240,224,.16)', orbit: ['bubble', 'fish', 'bubble'], part: 'bubble', click: 'bubble', color: '#7af0e0' },
    p: { grad: ['#8af4e4', '#2aa8c8', '#1a5a9a'], line: '#083a66', belly: '#d8fff8', earIn: '#7af0e0', mark: '#ffffff', markShape: 'drop', mark2: '#7af0e0', pat: 'foam', patC: '#c8fff4', patO: 0.6, eyes: 'glow', eye: '#c8fff4', whisker: '#8ad8e8', mouth: '#083a66', nose: '#ff8fb8', cheek: '#ff8fb8', book: '#083a66', spine: '#04203a', trim: '#7af0e0', bstar: '#ffffff', bookIcon: 'drop', glow: '#7af0e0', sp1: '#ffffff', sp2: '#7af0e0' },
    back: (u, p, C) => '<g' + C('ck-sway') + '><path d="M20 330C20 220 120 160 200 190c-60 0-90 40-80 90 10-30 40-40 60-30-40 20-40 60-20 80z" fill="#2aa8c8" stroke="#083a66" stroke-width="3" opacity=".85"/>' + mir('<path d="M20 330C20 220 120 160 200 190c-60 0-90 40-80 90 10-30 40-40 60-30-40 20-40 60-20 80z" fill="#2aa8c8" stroke="#083a66" stroke-width="3" opacity=".85"/>') + '</g>',
    front: () => '<g transform="translate(272 126) rotate(18)"><path d="M0 0l-16-26q16-12 32 0z" fill="#ffd0e0" stroke="#d86a9a" stroke-width="2.5"/><path d="M0 0l-8-24M0 0v-26M0 0l8-24" stroke="#d86a9a" stroke-width="2"/></g>',
    evo1: (u, p, C) => '<ellipse cx="225" cy="380" rx="170" ry="30" fill="none" stroke="#7af0e0" stroke-width="8" opacity=".7" stroke-dasharray="40 16"' + C('ck-flow') + '/>',
    evo2: (u, p, C) => '<g' + C('ck-spin') + ' style="transform-origin:225px 240px"><path d="M225 240m-190 0a190 190 0 0 1 190-190M225 240m190 0a190 190 0 0 1-190 190" fill="none" stroke="#7af0e0" stroke-width="6" opacity=".6" stroke-linecap="round"/></g>' +
      '<g fill="#c8fff4" stroke="#083a66" stroke-width="2.5"><path d="M180 116l10-34 10 30zM215 108l10-40 10 40zM250 112l10-30 10 34z"/></g>' },
  { id: 'su7', name: 'Sturmkönig', r: 'u', src: 'pack', d: 'Wenn er schnurrt, donnert es. Wenn er niest, gibt es Hagel.',
    fx: { bg: 'linear-gradient(180deg,#2a3350 0%,#121828 60%,#05070d 100%)', aura: 'rgba(191,232,255,.4)', rays: 'rgba(255,226,122,.2)', orbit: ['bolt', 'bolt', 'cloud'], part: 'bolt', click: 'bolt', color: '#ffe27a' },
    p: { grad: ['#aebcd2', '#5a6a88', '#2a3350'], line: '#0e1322', belly: '#c8d4e8', earIn: '#ffe27a', mark: '#ffe27a', markShape: 'bolt', pat: 'bolts', patC: '#ffe27a', patO: 0.9, eyes: 'glow', eye: '#bfe8ff', whisker: '#8a9ab8', mouth: '#0e1322', nose: '#0e1322', cheek: null, book: '#1a2238', spine: '#0e1322', trim: '#ffe27a', bstar: '#ffe27a', bookIcon: 'bolt', glow: '#bfe8ff', sp1: '#ffe27a', sp2: '#bfe8ff' },
    back: (u, p, C) => '<g' + C('ck-drift') + '>' + XT.cloud(110, 110, 1.3, '#4a5670', '#1a2238') + XT.cloud(330, 96, 1.1, '#5a6680', '#1a2238') + '</g>' +
      '<g' + C('ck-zap') + '><path d="M100 140l-14 40h16l-12 40 30-52h-16l12-28z" fill="#ffe27a"/></g><g' + C('ck-zap ck-d2') + '><path d="M330 124l-14 40h16l-12 40 30-52h-16l12-28z" fill="#ffe27a"/></g>',
    front: () => '<g fill="#ffe27a" stroke="#8a6a00" stroke-width="2.5" stroke-linejoin="round"><path d="M185 122l10-40 12 26 18-46 18 46 12-26 10 40z"/></g>',
    evo1: (u, p, C) => '<g' + C('ck-zap ck-d3') + '><path d="M50 260l-14 40h16l-12 40 30-52h-16l12-28z" fill="#ffe27a"/></g><g' + C('ck-zap') + '><path d="M392 270l-14 40h16l-12 40 30-52h-16l12-28z" fill="#bfe8ff"/></g>',
    evo2: (u, p, C) => '<g' + C('ck-crackle') + ' fill="none" stroke="#bfe8ff" stroke-width="3" stroke-linejoin="round"><path d="M110 200l-20 20 14 10-22 24M340 200l20 20-14 10 22 24M150 420l-16-20 14-10-12-18M300 420l16-20-14-10 12-18"/></g>' },

  /* ---------- Geheim (Easter Eggs) ---------- */
  { id: 'sx1', name: 'Retro-Katze', r: 'e', src: 'egg', hint: 'Ein uralter Code aus der Spielhalle …', test: () => !!S.flags.konami, d: '8 Bit, 4 Farben, 100 % Nostalgie.',
    p: { fur: '#9bbc0f', body: '#8bac0f', line: '#0f380f', belly: '#9bbc0f', earIn: '#306230', mark: '#306230', mark2: null, eyes: 'pixel', eye: '#0f380f', eyeHi: '#9bbc0f', cheek: null, nose: '#0f380f', mouth: '#0f380f', whisker: '#306230', book: '#306230', spine: '#0f380f', trim: '#0f380f', bstar: '#9bbc0f', glow: '#8bac0f', sp1: '#0f380f', sp2: '#306230', pat: 'pixels', patC: '#306230' } },
  { id: 'sx2', name: 'Käsemond', r: 'e', src: 'egg', hint: 'Der Mond verbirgt ein Geheimnis. Man muss ihn nur oft genug anstupsen …', test: () => !!S.flags.moon, d: 'Der Mond ist DOCH aus Käse. Die Katze hat es bewiesen.',
    p: { fur: '#ffe066', body: '#ffd84a', line: '#d9a400', belly: '#fff0a8', pat: 'holes', patC: '#eab800', mark: null, eye: '#6a4a00', earIn: '#ffb36b', whisker: '#e8c040', seed: 71 } },
  { id: 'sx3', name: 'Gurkenkatze', r: 'e', src: 'egg', hint: 'Lass dich sehr, sehr oft von Gurken erschrecken …', test: () => S.scared >= 25, d: 'Wenn du sie nicht besiegen kannst, werde eine.',
    p: { fur: '#86c95f', body: '#5fa83a', line: '#2e6b1c', belly: '#d8f5b8', pat: 'bumps', patC: '#3f8a2a', mark: null, eye: '#1a3a10', earIn: '#c9f0a0', whisker: '#2e6b1c', nose: '#2e6b1c', cheek: null, seed: 81 } },
  { id: 'sx4', name: 'Die Antwort', r: 'l', src: 'egg', hint: 'Wie lautet die Antwort auf die Frage nach dem Leben, dem Universum und dem ganzen Rest?', test: () => !!S.flags.answer, d: 'Kennt die Antwort. Hat die Frage vergessen. Hat immer ein Handtuch dabei.',
    p: { fur: '#3a4a8a', body: '#2f3d78', line: '#141a3a', belly: '#5a6ab0', earIn: '#ffd24a', mark: '#ffd24a', markShape: 'star', eyes: 'slit', eye: '#ffd24a', whisker: '#8a9ad8', mouth: '#dfe4ff', nose: '#ff9fbf', cheek: null, bookIcon: 'txt', bookTxt: '42', book: '#ffd24a', spine: '#c9a020', trim: '#141a3a', bstar: '#141a3a' },
    front: () => '<path d="M130 290q95 40 190 0l10 22q-40 30-30 90l-30 0q-6-50 10-74q-60 18-140-12z" fill="#e0394f" stroke="#8f1222" stroke-width="3" stroke-linejoin="round"/><path d="M146 304q80 30 160 0M300 340l-4 60" stroke="#ffd24a" stroke-width="5" fill="none"/>' },
  { id: 'sx5', name: 'Wau?', r: 'l', src: 'egg', hint: 'Vielleicht muss man nur oft genug „Hund“ sagen … oder am 1. April spielen.', test: () => (S.flags.dogTries || 0) >= 3 || !!S.flags.april, d: 'Ein Hundekostüm. Die Katze darin ist sehr, sehr beleidigt.',
    p: { fur: '#c98a4a', body: '#b87a3a', line: '#6a3a10', belly: '#f2d8b0', noEars: true, mark: null, eye: '#3a2210', whisker: null, cheek: '#ff9f80', nose: '#1a1008', mouth: '#3a2210' },
    front: () => '<path d="M108 214C100 128 150 80 225 80s125 48 117 134c-22-54-62-78-117-78s-95 24-117 78z" fill="#a86a2a" stroke="#6a3a10" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M120 150c-34 6-46 60-30 110 10 26 34 20 38-6 4-30 0-70-8-104z" fill="#8a5420" stroke="#5a3010" stroke-width="3"/>' + mir('<path d="M120 150c-34 6-46 60-30 110 10 26 34 20 38-6 4-30 0-70-8-104z" fill="#8a5420" stroke="#5a3010" stroke-width="3"/>') +
      '<ellipse cx="225" cy="244" rx="20" ry="13" fill="#1a1008"/><ellipse cx="219" cy="240" rx="6" ry="3" fill="#ffffff" opacity=".5"/><path d="M216 264q9 22 18 0z" fill="#ff7a9a" stroke="#c43a5a" stroke-width="2"/>' },
  { id: 'sx6', name: 'Kartonkatze', r: 'l', src: 'egg', hint: 'Reise oft genug ins Innere des Kartons …', test: () => (S.expKinds.d5 || 0) >= 5, d: 'Endlich ein Karton, der wirklich passt.',
    p: { noPaws: true, noBook: true },
    front: () => '<path d="M96 300h258l-14 126H110z" fill="#c9965a" stroke="#7a5428" stroke-width="4" stroke-linejoin="round"/><path d="M96 300l-36-40 160 8 4 32zM354 300l36-40-160 8-4 32z" fill="#d9a86a" stroke="#7a5428" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="190" y="340" width="70" height="30" rx="4" fill="#f2d8a8" stroke="#7a5428" stroke-width="2"/><text x="225" y="362" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="#7a5428">FRAGIL</text>' +
      '<ellipse cx="180" cy="302" rx="30" ry="15" fill="#f6f0ff" stroke="#d9c9f7" stroke-width="3"/><ellipse cx="270" cy="302" rx="30" ry="15" fill="#f6f0ff" stroke="#d9c9f7" stroke-width="3"/>' }
];
const SKIN_BY_ID = {};
SKINS.forEach(s => { SKIN_BY_ID[s.id] = s; });
const PACK_SKINS = SKINS.filter(s => s.src === 'pack');

/* ---------- Packs ---------- */
const PACKS = [
  { id: 'pk1', name: 'Wollkorb', icon: '🧺', cost: 60, n: 2, color: '#c8aa6e', w: { c: 72, r: 24, e: 3.5, l: 0.5, u: 0 },
    desc: '2 Skins. Meist gewöhnlich, manchmal selten – mit etwas Glück episch.' },
  { id: 'pk2', name: 'Samtkissen', icon: '🎀', cost: 180, n: 3, color: '#4fa3ff', guar: 'r', w: { c: 50, r: 35, e: 11, l: 3.5, u: 0.5 },
    desc: '3 Skins, mindestens einer selten oder besser.' },
  { id: 'pk3', name: 'Schatztruhe', icon: '🧰', cost: 450, n: 3, color: '#b06bff', guar: 'e', w: { c: 28, r: 40, e: 22, l: 8, u: 2 },
    desc: '3 Skins, mindestens einer episch oder besser.' },
  { id: 'pk4', name: 'Sternenkiste', icon: '🌠', cost: 1200, n: 3, color: '#ff5fa2', guar: 'l', w: { c: 0, r: 30, e: 40, l: 22, u: 8 },
    desc: '3 Skins, mindestens einer legendär oder besser. Beste Chance auf Ultimate!' }
];
const PACK_BY_ID = {};
PACKS.forEach(p => { PACK_BY_ID[p.id] = p; });
const CARD_PACK = { id: 'pkc', name: 'Kartenpäckchen', icon: '🃏', cost: 40, n: 3, color: '#ffc44d', desc: '3 Katzenkarten mit erhöhtem Glück.' };
const PITY_L = 12, PITY_U = 30;
const RANK = { c: 0, r: 1, e: 2, l: 3, u: 4 };

/* ================================================================
   DATEN: Spielhalle (Minispiele)
   ================================================================ */
const GAMES = [
  { id: 'run', name: 'Dächer-Sprint', icon: '🏃', unlock: 0, color: '#ff9f43',
    desc: 'Renn über die Dächer der Stadt! Weiche Schornsteinen, Wäscheleinen und Tauben aus und sammle Fische.',
    ctrl: 'Wischen: ← → Spur wechseln · ↑ springen · ↓ rutschen. Tastatur: Pfeiltasten oder WASD.' },
  { id: 'match', name: 'Fisch-Match', icon: '🐟', unlock: 200, color: '#4fa3ff',
    desc: 'Tausche benachbarte Steine und bilde Reihen aus drei oder mehr. 25 Züge – schaffst du drei Sterne?',
    ctrl: 'Wische einen Stein zur Seite oder tippe nacheinander zwei Nachbarn an.' },
  { id: 'jump', name: 'Wolkenhüpfer', icon: '☁️', unlock: 2000, color: '#9fd0ff',
    desc: 'Hüpf von Wolke zu Wolke immer höher in den Himmel. Gewitterwolken halten nicht lange!',
    ctrl: 'Linke oder rechte Bildschirmhälfte gedrückt halten (oder den Finger ziehen). Tastatur: ← →.' },
  { id: 'plat', name: 'Pfoten-Parkour', icon: '🐾', unlock: 20000, color: '#7ddc8a',
    desc: 'Jump and Run durch Wohnzimmer, Garten, Dächer und bis zum Mond. Spring über Staubsauger, Gurken und Lücken!',
    ctrl: 'Tippen = springen, nochmal tippen = Doppelsprung, länger halten = höher. Tastatur: Leertaste oder ↑.' }
];
const GAME_BY_ID = {};
GAMES.forEach(g => { GAME_BY_ID[g.id] = g; });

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
   TEXTE 2: Neue Gebäude, Spielhalle, Skins, Sterne, Easter Eggs
   ================================================================ */
const BUILD_NEWS2 = [
  ['Traumfabrik meldet Rekord: 14 Stunden Schlaf pro Katze und Schicht.', 'Katze träumt von einem Thunfisch. Thunfisch erscheint. Wissenschaft ratlos.'],
  ['Sonnenfänger in Betrieb genommen. Alle Katzen liegen sofort darauf.', 'Sonnenfänger überhitzt. Grund: zu viele Katzen gleichzeitig.'],
  ['Kometenkutter zurück: Der Fang ist frisch und glitzert ein bisschen.', 'Kapitän des Kometenkutters schwört: „Der Komet hat geschnurrt.“'],
  ['Nebel-Aquarium eröffnet. Die Fische leuchten in allen Farben.', 'Besucher im Nebel-Aquarium verirrt. Gefunden: drei Tage später, sehr entspannt.'],
  ['Dimensionsklappe geöffnet. Eine Katze aus Dimension 7 kommt zu Besuch.', 'Durch die Dimensionsklappe kam ein Hund. Die Klappe wurde sofort wieder geschlossen.'],
  ['Quanten-Kratzbaum gleichzeitig zerkratzt und unversehrt. Möbelhaus verwirrt.', 'Physikerin: „Wir wissen nicht, wo der Kratzbaum ist. Die Katze schon.“'],
  ['Galaktischer Futterautomat: Ein Knopf, unendlich Futter. Die Katzen weinen vor Glück.', 'Futterautomat meldet Störung: „Zu viele Pfoten auf dem Knopf.“'],
  ['Sternenschmiede schmiedet ersten Stern aus Thunfisch. Er riecht hervorragend.', 'Sternenschmiede-Gewerkschaft fordert: mehr Pausen, mehr Kissen.'],
  ['Multiversum-Café: Jede Version von dir bestellt dasselbe. Die Katze auch.', 'Im Multiversum-Café getroffen: eine Version von Yuumi, die Gurken mag. Skandal!'],
  ['Der Ewige Napf ist seit 1.000 Jahren voll. Niemand weiß, wie.', 'Ewiger Napf kurz leer. Panik im ganzen Universum. Fehlalarm.'],
  ['Kosmisches Wollknäuel entrollt sich. Die Milchstraße ist jetzt ein Faden.', 'Jemand hat am kosmischen Wollknäuel gezogen. Alle Planeten hüpfen.'],
  ['Der Urfisch ist erwacht. Er ist groß. Er ist golden. Er ist hungrig auf Streicheleinheiten.', 'Historiker bestätigen: Am Anfang war der Fisch. Danach kam die Katze.']
];
BUILD_NEWS2.forEach((pair, i) => pair.forEach(t => NEWS.push([t, () => S.b[18 + i] > 0])));
[
  ['Neue Spielhalle in {name} eröffnet. Die Katzen spielen. Die Mäuse sind nervös.', () => S.tAll >= 1],
  ['Dächer-Sprint: Tauben fordern mehr Sicherheit auf den Dächern.', () => arcPlays('run') > 0],
  ['Fisch-Match: Fische weigern sich, in Reihen zu stehen. Ohne Erfolg.', () => arcPlays('match') > 0],
  ['Wolkenhüpfer: Meteorologen melden ungewöhnlich viele Katzen in 3.000 m Höhe.', () => arcPlays('jump') > 0],
  ['Pfoten-Parkour: Staubsauger-Hersteller verklagt die Spielhalle wegen Rufschädigung.', () => arcPlays('plat') > 0],
  ['Rekord in der Spielhalle! Die Highscore-Liste wurde vor Freude zerkratzt.', () => arcadePlays() >= 10],
  ['Skin-Packs ausverkauft. Katzen tragen jetzt Mode. Hunde tragen weiterhin Halsband.', () => S.packs >= 1],
  ['Modewoche in {name}: Die Katze trägt heute „{skin}“. Kritiker begeistert.', () => S.packs >= 1],
  ['Wollreste-Börse: Der Preis für ein Knäuel steigt um 3 %.', () => S.woolAll >= 50],
  ['Ultimate-Skin gesichtet! Augenzeugen berichten von Funken, Glanz und einem sehr zufriedenen Gesicht.', () => skinsOfRarity('u') >= 1],
  ['Katzentaler jetzt offizielles Zahlungsmittel. Wechselkurs: ein Taler gleich drei Streicheleinheiten.', () => S.coinsAll >= 100],
  ['Sternenwanderung abgeschlossen. Die Katze kam zurück und will sofort Frühstück.', () => S.transcends >= 1],
  ['Astronomen benennen neuen Sternenhaufen nach {name}.', () => S.starsEarned >= 3],
  ['Gerücht: Irgendwo im Spiel versteckt sich ein Code aus alten Spielhallen-Zeiten.', () => S.tAll >= 1e6 && !S.flags.konami],
  ['Gerücht: Der Mond auf der Bühne soll empfindlich auf Berührungen reagieren.', () => S.tAll >= 1e5 && !S.flags.moon],
  ['Wissenschaftler fragen sich: Was passiert, wenn man das Milchglas oft genug antippt?', () => S.tAll >= 1e7 && !S.flags.milk],
  ['Tipp der Woche: Katzen schnurren, wenn man sie lange genug festhält. Probier es aus!', () => !S.flags.purr],
  ['Kurzmeldung: Das Buch der Katze ist angeblich sehr gesprächig, wenn man es oft genug antippt.', () => S.tAll >= 1e4 && !S.flags.book],
  ['Leserbrief: „Ich habe 42 als Fabriknamen probiert. Ich sage nichts weiter.“', () => S.tAll >= 1e8 && !S.flags.answer],
  ['Eilmeldung: Dieser Nachrichtenticker wird ab sofort von einer Katze geschrieben. Miau.', () => S.tAll >= 1e3]
].forEach(n => NEWS.push(n));

Object.assign(Q, {
  arcadeStart: ['Spielhalle! Ich bin bereit. Glaube ich.', 'Zeig, was du kannst! Ich schaue zu. Vom Sofa.', 'Viel Glück! Bring mir Fische mit.'],
  arcadeRecord: ['NEUER REKORD! Ich wusste, dass du es kannst. Ich habe es nie bezweifelt.', 'Rekord! Das gibt dauerhaft mehr Fisch. Ich bin stolz auf uns.', 'Wow! So schnell war ich nicht mal, als der Staubsauger kam.'],
  arcadeEnd: ['Gut gespielt! Die Fische sind schon im Lager.', 'Nicht schlecht! Nochmal? Nochmal!', 'Das war spannend. Ich brauche jetzt ein Nickerchen.'],
  packOpen: ['Ein Paket! Darf ich zuerst in den Karton?', 'Neue Klamotten! Endlich!', 'Ich liebe Auspacken. Vor allem das Papier.'],
  skinNew: ['Ooh, steht mir das? Natürlich steht mir das.', 'Ein neuer Look! Ich bin eine ganz neue Katze.', 'Ich fühle mich wie ein Model. Ein sehr flauschiges Model.'],
  skinUlt: ['ULTIMATE! Ich bin jetzt offiziell die schönste Katze des Universums.', 'Spürst du diese Macht? Das ist pure Flauschigkeit.', 'Ich leuchte! Ich glitzere! Ich will Fisch!'],
  evo1: ['Ich spüre etwas … MACHT!', 'Es fängt an zu kribbeln!', 'Weiter streicheln! Ich verwandle mich!'],
  evo2: ['MAXIMALE VERWANDLUNG!', 'DAS IST MEINE WAHRE GESTALT!', 'Ich bin unaufhaltsam! Und flauschig!'],
  transcend: ['Die Sterne rufen. Ich habe geantwortet. Mit „Miau“.', 'Ein ganz neues Universum! Gibt es hier auch Fisch?', 'Ich war bei den Sternen. Sie sind hübsch. Fisch ist hübscher.'],
  craft: ['Selbst gestrickt! Na ja, du hast gestrickt. Ich habe zugesehen.', 'Aus Wollresten? Respekt. Ich hätte nur damit gespielt.'],
  konami: ['↑ ↑ ↓ ↓ ← → ← → B A … Ich fühle mich so … 8-bittig!', 'Du kennst den Code! Du bist offiziell ein Spielhallen-Profi.'],
  moon: ['Du hast den Mond angestupst! Er ist … aus KÄSE?!', 'Der Mond hat gequietscht. Wusstest du, dass er aus Käse ist?'],
  miau: ['Miau? MIAU! Endlich spricht jemand meine Sprache!', 'Du sprichst Katze? Dann weißt du ja, was ich will: Fisch.'],
  milk: ['Du hast mir einen Milchbart verpasst. Ich sehe fantastisch aus.', 'Milch! Überall Milch! Der beste Tag meines Lebens.'],
  purr: ['Prrrrrrr … prrrrr … ich schnurre nur, weil ich will. Nicht wegen dir.', 'Prrrrr. Das ist das schönste Geräusch der Welt. Meins.'],
  book: ['Das Buch sagt: „Hör auf, mich anzutippen.“ Das Buch hat recht.', 'Das Buch hat mir gerade ein Geheimnis verraten. Es ist über Fisch.', 'Ich lese gerade. Also, ich liege auf dem Buch. Das zählt.'],
  ticker: ['Du liest die Nachrichten? Wie erwachsen.', 'Die Nachrichten sind alle von mir. Ich bin eine sehr gute Journalistin.'],
  april: ['Wuff. … April, April! Ich bin natürlich immer noch eine Katze.', 'Heute bin ich ein Hund. Wau. Wau? Nein, das fühlt sich falsch an.'],
  answer: ['42! Das erklärt alles. Außer, warum der Napf leer ist.', 'Die Antwort ist 42. Die Frage war: Wie viele Fische will ich? Antwort: mehr.'],
  fishrain: ['FISCHREGEN! Ich wusste, dass das Universum mich liebt.', 'Es regnet Fische! Schnell, Mund auf!'],
  autobuy: ['Ich kaufe jetzt selbst ein. Mit deinen Fischen. Danke.', 'Die Fabrik arbeitet von allein. Ich arbeite gar nicht. Perfekt.']
});

const GAME_QUIPS = {
  run: ['Gegen einen Schornstein gerannt. Der Schornstein hat gewonnen.', 'Eine Taube war schneller. Peinlich.', 'Die Wäscheleine hat dich erwischt. Wenigstens sind die Socken jetzt trocken.', 'Ausgerutscht. Die Dachziegel waren frisch geputzt.'],
  match: ['Keine Züge mehr! Die Fische sind sehr zufrieden mit sich.', 'Alles sortiert. Die Fische wollen trotzdem nicht in Reihe stehen.', 'Fertig! Das Spielbrett braucht jetzt eine Pause.'],
  jump: ['Abgestürzt! Zum Glück landen Katzen immer auf den Pfoten.', 'Die Wolke hat nachgegeben. Wolken sind eben unzuverlässig.', 'Runter geht es immer schneller als rauf.'],
  plat: ['Vom Staubsauger erwischt! Das Trauma sitzt tief.', 'In die Lücke gefallen. Die Lücke freut sich.', 'Eine Gurke! Natürlich war es eine Gurke.', 'Gestolpert. Das passiert den Besten. Und den Katzen.']
};
const PACK_WOOL_TXT = ['Doppelt? Kein Problem – daraus wird Wolle.', 'Schon da! Die Katze hat den Skin zu Wollresten verarbeitet.', 'Das hast du schon. Dafür gibt es Wolle.'];

/* ================================================================
   ERFOLGE
   ================================================================ */
const ACH = [];
const ACH_CATS = ['Fische', 'Produktion', 'Klicks', 'Gebäude', 'Upgrades', 'Goldfische', 'Events', 'Sammlung', 'Skins', 'Spielhalle', 'Expeditionen', 'Wiedergeburt', 'Sterne', 'Geheim'];
function A(id, cat, icon, name, desc, test, hidden) {
  ACH.push({ id: id, cat: cat, icon: icon, name: name, desc: desc, test: test, hidden: !!hidden });
}

// Fische insgesamt (IDs wie in Version 1, damit alte Erfolge erhalten bleiben)
[[1, 'Erster Fang'], [1e3, 'Kleiner Fischer'], [1e5, 'Hafenhelfer'], [1e7, 'Netzflicker'], [1e9, 'Kutterkapitän'],
 [1e11, 'Fischbaron'], [1e13, 'Meeresherrscher'], [1e15, 'Thunfisch-Tycoon'], [1e17, 'Ozean-Legende'], [1e19, 'Der Große Fisch'],
 [1e21, 'Fisch-Imperium'], [1e24, 'Galaktische Fischbörse'], [1e27, 'Universums-Anglerin'], [1e30, 'Herr der Gezeiten'], [1e33, 'Fisch-Unendlichkeit'], [1e36, 'Jenseits des Ozeans']]
  .forEach((x, k) => A('af' + k, 'Fische', '🐟', x[1], 'Fange insgesamt ' + fishWord(x[0]) + '.', () => S.tAll >= x[0]));

[[1, 'Erste Beute'], [10, 'Fischbach'], [100, 'Fischfluss'], [1e3, 'Fischstrom'], [1e4, 'Fischflut'], [1e5, 'Fisch-Tsunami'],
 [1e6, 'Fischozean'], [1e7, 'Fischplanet'], [1e8, 'Fischgalaxie'], [1e9, 'Fischuniversum'], [1e10, 'Fisch-Multiversum'],
 [1e11, 'Fisch-Singularität'], [1e12, 'Jenseits aller Fische'], [1e14, 'Fischkosmos'], [1e16, 'Fischnebel'], [1e18, 'Fisch-Supernova'],
 [1e20, 'Fisch-Quasar'], [1e22, 'Fischzeitalter'], [1e25, 'Der ewige Fischstrom']]
  .forEach((x, k) => A('as' + k, 'Produktion', '⚡', x[1], 'Erreiche ' + (x[0] === 1 ? '1 Fisch' : fmt(x[0]) + ' Fische') + ' pro Sekunde.', () => cpsNoBuff() >= x[0]));

[[1, 'Erste Berührung'], [100, 'Streichel-Anfänger'], [1e3, 'Kraul-Profi'], [1e4, 'Schnurr-Dompteur'], [1e5, 'Pfoten-Marathon'], [1e6, 'Streichel-Gott']]
  .forEach((x, k) => A('ac' + k, 'Klicks', '👆', x[1], 'Streichle Yuumi ' + mal(x[0]) + '.', () => S.clicks >= x[0]));
[[1e3, 'Handarbeit'], [1e5, 'Fleißige Pfoten'], [1e7, 'Pfoten-Fabrik'], [1e9, 'Streichel-Imperium'], [1e12, 'Goldene Hände'], [1e15, 'Pfote des Universums'], [1e18, 'Streichel-Unendlichkeit']]
  .forEach((x, k) => A('ah' + k, 'Klicks', '🐾', x[1], 'Verdiene ' + fmt(x[0]) + ' Fische durch Streicheln.', () => S.handmade >= x[0]));
[[10, 'Schnurr-Kette'], [25, 'Pfotenwirbel'], [50, 'Combo-Katze'], [75, 'Unaufhaltsam'], [100, 'Hundert Pfoten'], [125, 'Pfoten-Tornado'], [150, 'Combo-Legende']]
  .forEach((x, k) => A('ak' + k, 'Klicks', '🔥', x[1], 'Schaffe eine ' + x[0] + 'er-Combo.', () => S.bestCombo >= x[0]));

const BLD_T = [1, 10, 50, 100, 150, 200, 300, 500];
const BLD_N = ['Anfänger', 'Sammler', 'Experte', 'Meister', 'Großmeister', 'Legende', 'Titan', 'Gottheit'];
B.forEach((b, i) => BLD_T.forEach((n, k) => A('ab' + i + '_' + k, 'Gebäude', b.icon, b.name + ': ' + BLD_N[k],
  'Besitze ' + n + ' ' + (n === 1 ? b.name : b.plural) + '.', () => S.b[i] >= n)));
[[100, 'Bauherr'], [500, 'Stadtplanerin'], [1000, 'Fischmetropole'], [2000, 'Weltkonzern'], [3000, 'Planetenbauerin'], [5000, 'Galaxie-Architekt'], [7500, 'Baumeisterin des Universums']]
  .forEach((x, k) => A('at' + k, 'Gebäude', '🏙️', x[1], 'Besitze insgesamt ' + fmt(x[0]) + ' Gebäude.', () => totalBuildings() >= x[0]));
A('asl0', 'Gebäude', '🔁', 'Umentschieden', 'Verkaufe ein Gebäude. Manchmal muss man loslassen.', () => S.sold >= 1);
A('aall', 'Gebäude', '🗺️', 'Alles gebaut', 'Besitze von jedem der ' + B.length + ' Gebäude mindestens eins.', () => S.b.every(n => n > 0));

[[1, 'Erste Verbesserung'], [10, 'Tüftlerin'], [25, 'Optimierer'], [50, 'Perfektionistin'], [100, 'Upgrade-Fan'], [150, 'Upgrade-Sammler'], [200, 'Upgrade-Süchtig'], [300, 'Ingenieurin'], [400, 'Nichts mehr zu verbessern']]
  .forEach((x, k) => A('au' + k, 'Upgrades', '⬆️', x[1], 'Kaufe ' + x[0] + ' Upgrade' + (x[0] === 1 ? '' : 's') + '.', () => upCount() >= x[0]));

[[1, 'Glückspilz'], [7, 'Goldfischer'], [27, 'Goldgräberin'], [77, 'Goldrausch'], [777, 'Goldfisch-Magnet'], [1777, 'Goldene Ära']]
  .forEach((x, k) => A('ag' + k, 'Goldfische', '✨', x[1], 'Fange ' + fmt(x[0]) + ' Goldfisch' + (x[0] === 1 ? '' : 'e') + '.', () => S.golden >= x[0]));

[[1, 'Erste Maus'], [10, 'Mausefalle auf vier Pfoten'], [50, 'Schrecken der Mäuse'], [100, 'Mäuse-Sheriff'], [250, 'Mäuse-Kommissarin'], [500, 'Die Mäuse haben aufgegeben']]
  .forEach((x, k) => A('am' + k, 'Events', '🐁', x[1], 'Fange ' + x[0] + ' ' + (x[0] === 1 ? 'Maus' : 'Mäuse') + '.', () => S.mice >= x[0]));
[[1, 'Gurkenheld'], [10, 'Salatprofi'], [50, 'Gurkenflüsterin'], [100, 'Gurkenkönigin']]
  .forEach((x, k) => A('acu' + k, 'Events', '🥒', x[1], 'Entsorge ' + x[0] + ' Gurke' + (x[0] === 1 ? '' : 'n') + ' rechtzeitig.', () => S.cukes >= x[0]));
A('acs0', 'Events', '😱', 'Iiih, eine Gurke!', 'Lass dich einmal von einer Gurke erschrecken.', () => S.scared >= 1);
[[1, 'Roter Punkt'], [10, 'Punktejägerin'], [50, 'Laser-Legende'], [100, 'Der Punkt fürchtet dich']]
  .forEach((x, k) => A('al' + k, 'Events', '🔴', x[1], 'Spiele ' + mal(x[0]) + ' Laserjagd.', () => S.laserGames >= x[0]));
[[20, 'Treffsicher'], [35, 'Adleraugen'], [45, 'Laser-Ninja']]
  .forEach((x, k) => A('alb' + k, 'Events', '🎯', x[1], 'Triff den roten Punkt ' + x[0] + '-mal in einer Runde.', () => S.laserBest >= x[0]));
[[1, 'Hust!'], [10, 'Fellknäuel-Sammlerin'], [50, 'Haarball-Händler'], [100, 'Haarige Angelegenheit'], [250, 'Fellball-Fabrik']]
  .forEach((x, k) => A('ahb' + k, 'Events', '🟤', x[1], 'Öffne ' + x[0] + ' Haarbäll' + (x[0] === 1 ? '' : 'e') + '.', () => S.hairballs >= x[0]));
[[3, 'Gewohnheitstier'], [7, 'Eine Woche voller Futter'], [30, 'Napf-Treue'], [60, 'Zwei Monate Schlemmen'], [100, 'Der ewige Napf']]
  .forEach((x, k) => A('ad' + k, 'Events', '🥣', x[1], 'Hol dir ' + x[0] + ' Tage in Folge den Futternapf.', () => S.bestStreak >= x[0]));

[[1, 'Erste Karte'], [5, 'Kleine Sammlung'], [10, 'Katzenfreundin'], [20, 'Katzennarr'], [CARDS.length, 'Vollständiges Album'], [30, 'Katzen-Kenner'], [50, 'Halbes Hundert'], [75, 'Fast alle Katzen']]
  .forEach((x, k) => A('acd' + k, 'Sammlung', '🃏', x[1], 'Sammle ' + x[0] + ' verschiedene Katzenkarte' + (x[0] === 1 ? '' : 'n') + '.', () => uniqueCards() >= x[0]));
A('acl0', 'Sammlung', '⭐', 'Fünf-Sterne-Katze', 'Bringe eine Katzenkarte auf Stufe 5.', () => cardsAtMax() >= 1);
A('acl1', 'Sammlung', '🌟', 'Zehnmal Fünf Sterne', 'Bringe 10 Katzenkarten auf Stufe 5.', () => cardsAtMax() >= 10);
A('acl2', 'Sammlung', '💫', 'Sternensammlerin', 'Bringe 30 Katzenkarten auf Stufe 5.', () => cardsAtMax() >= 30);
A('acr0', 'Sammlung', '🏆', 'Legendärer Fund', 'Finde eine legendäre Katzenkarte.', () => CARDS.some(c => c.r === 'l' && S.cards[c.id]));
A('acm0', 'Sammlung', '🦄', 'Mythos', 'Finde eine mythische Katzenkarte.', () => CARDS.some(c => c.r === 'm' && S.cards[c.id]));
A('acr1', 'Sammlung', '👑', 'Alle Legenden', 'Sammle alle legendären Katzenkarten.', () => CARDS.every(c => c.r !== 'l' || S.cards[c.id]));
A('acm1', 'Sammlung', '🌈', 'Alle Mythen', 'Sammle alle mythischen Katzenkarten.', () => CARDS.every(c => c.r !== 'm' || S.cards[c.id]));
A('aco0', 'Sammlung', '👗', 'Modebewusst', 'Zieh Yuumi ein Accessoire an.', () => !!(S.cos.hat || S.cos.face || S.cos.neck));
A('aco1', 'Sammlung', '🎩', 'Volle Garderobe', 'Schalte alle Accessoires frei.', () => COS.every(c => S.cosU[c.id]));
[[100, 'Kartenpäckchen-Fan'], [500, 'Kartenhai']].forEach((x, k) => A('acp' + k, 'Sammlung', '🎴', x[1], 'Ziehe ' + x[0] + ' Karten aus Kartenpäckchen.', () => (S.cardPacked || 0) >= x[0]));

// Skins
[[2, 'Neuer Look'], [5, 'Modepüppchen'], [10, 'Kleiderschrank'], [20, 'Laufsteg'], [30, 'Modehaus'], [40, 'Stilikone'], [50, 'Haute Couture'], [SKINS.length, 'Alle Skins!']]
  .forEach((x, k) => A('ask' + k, 'Skins', '🎨', x[1], 'Besitze ' + x[0] + ' Skins.', () => skinCount() >= x[0]));
A('asr0', 'Skins', '💙', 'Selten schön', 'Besitze einen seltenen Skin.', () => skinsOfRarity('r') >= 1);
A('asr1', 'Skins', '💜', 'Episch!', 'Besitze einen epischen Skin.', () => skinsOfRarity('e') >= 1);
A('asr2', 'Skins', '💛', 'Legendär gekleidet', 'Besitze einen legendären Skin.', () => skinsOfRarity('l') >= 1);
A('asu0', 'Skins', '💖', 'ULTIMATE', 'Besitze einen Ultimate-Skin.', () => skinsOfRarity('u') >= 1);
A('asu1', 'Skins', '💗', 'Ultimative Sammlung', 'Besitze 3 Ultimate-Skins.', () => skinsOfRarity('u') >= 3);
A('asu2', 'Skins', '👑', 'Alle Ultimates', 'Besitze alle ' + SKINS.filter(s => s.r === 'u').length + ' Ultimate-Skins.', () => SKINS.every(s => s.r !== 'u' || S.skins[s.id]));
A('aev0', 'Skins', '⚡', 'Verwandlung!', 'Bringe einen Ultimate-Skin durch eine 25er-Combo zur ersten Verwandlung.', () => !!S.flags.evo1);
A('aev1', 'Skins', '🌌', 'Wahre Gestalt', 'Bringe einen Ultimate-Skin durch eine 50er-Combo zur letzten Verwandlung.', () => !!S.flags.evo2);
A('acf0', 'Skins', '🧵', 'Handarbeit', 'Stelle einen Skin aus Wollresten her.', () => (S.crafted || 0) >= 1);
A('acf1', 'Skins', '🪡', 'Schneidermeisterin', 'Stelle 10 Skins aus Wollresten her.', () => (S.crafted || 0) >= 10);
[[100, 'Wollknäuel'], [1000, 'Wollberg'], [10000, 'Wollimperium']].forEach((x, k) => A('awl' + k, 'Skins', '🧶', x[1], 'Sammle insgesamt ' + fmt(x[0]) + ' Wollreste.', () => S.woolAll >= x[0]));
[[1, 'Auspacken!'], [10, 'Packfieber'], [50, 'Pack-Profi'], [100, 'Hundert Kartons'], [250, 'Pack-Legende']].forEach((x, k) => A('apk' + k, 'Skins', '🎁', x[1], 'Öffne ' + x[0] + ' Skin-Pack' + (x[0] === 1 ? '' : 's') + '.', () => S.packs >= x[0]));
[[100, 'Erstes Taschengeld'], [1000, 'Talersammlerin'], [10000, 'Katzenbank'], [100000, 'Taler-Tycoon']].forEach((x, k) => A('aco' + (k + 2), 'Skins', '🪙', x[1], 'Verdiene insgesamt ' + fmt(x[0]) + ' Katzentaler.', () => S.coinsAll >= x[0]));
A('asx0', 'Skins', '🕵️', 'Geheimnisvolle Garderobe', 'Finde einen geheimen Skin.', () => SKINS.some(s => s.src === 'egg' && S.skins[s.id]));
A('asx1', 'Skins', '🔍', 'Alle Geheimnisse', 'Finde alle geheimen Skins.', () => SKINS.every(s => s.src !== 'egg' || S.skins[s.id]));

// Spielhalle
const ARC_SCORE_N = {
  run: ['Dachläuferin', 'Schornsteinfeger-Schreck', 'Königin der Dächer'],
  match: ['Fischsortierer', 'Match-Meisterin', 'Kaskaden-Künstler'],
  jump: ['Wolkenspringerin', 'Himmelsstürmer', 'Über den Wolken'],
  plat: ['Parkour-Pfote', 'Staubsauger-Flüchtling', 'Mondläuferin']
};
const ARC_SCORE_T = [250, 600, 1200];
GAMES.forEach((g, gi) => {
  [[1, 'Erste Runde'], [10, 'Stammgast'], [50, 'Dauerzocker']].forEach((x, k) => A('ap' + gi + '_' + k, 'Spielhalle', g.icon, g.name + ': ' + x[1],
    'Spiele ' + mal(x[0]) + ' ' + g.name + '.', () => arcPlays(g.id) >= x[0]));
  ARC_SCORE_T.forEach((t, k) => A('apt' + gi + '_' + k, 'Spielhalle', '🏅', ARC_SCORE_N[g.id][k], 'Schaffe ' + fmt(t) + ' Punkte in ' + g.name + '.', () => arcBest(g.id) >= t));
});
[[25, 'Spielhallen-Fan'], [100, 'Spielhallen-Profi'], [500, 'Lebt in der Spielhalle']].forEach((x, k) => A('apa' + k, 'Spielhalle', '🕹️', x[1], 'Spiele insgesamt ' + x[0] + ' Runden in der Spielhalle.', () => arcadePlays() >= x[0]));
[[25, 'Rekordjägerin'], [60, 'Rekordhalterin']].forEach((x, k) => A('apr' + k, 'Spielhalle', '📈', x[1], 'Sammle ' + x[0] + ' % Rekord-Bonus in der Spielhalle.', () => arcadeBonusPct() >= x[0]));
A('ap3s', 'Spielhalle', '⭐', 'Drei Sterne', 'Schaffe drei Sterne in Fisch-Match.', () => !!S.flags.match3);
A('apcb', 'Spielhalle', '🌀', 'Kettenreaktion', 'Löse in Fisch-Match eine Kaskade aus 5 Ketten aus.', () => !!S.flags.cascade5);

[[1, 'Erster Ausflug'], [10, 'Weltenbummlerin'], [50, 'Abenteurer'], [100, 'Expeditionsleitung'], [250, 'Reiseprofi'], [500, 'Nie zu Hause']]
  .forEach((x, k) => A('aex' + k, 'Expeditionen', '🧳', x[1], 'Schließe ' + x[0] + ' Expedition' + (x[0] === 1 ? '' : 'en') + ' ab.', () => S.expDone >= x[0]));
A('aexm', 'Expeditionen', '🌕', 'Mondlandung', 'Bring eine Expedition vom Mond zurück.', () => !!S.expKinds.d4);
A('aexk', 'Expeditionen', '📦', 'Größer als gedacht', 'Bring eine Expedition aus dem Inneren des Kartons zurück.', () => !!S.expKinds.d5);
A('aexi', 'Expeditionen', '🏝️', 'Inselurlaub', 'Bring eine Expedition von der Thunfisch-Insel zurück.', () => !!S.expKinds.d6);
A('aexr', 'Expeditionen', '🌈', 'Topf voller Fische', 'Bring eine Expedition vom Ende des Regenbogens zurück.', () => !!S.expKinds.d7);

[[1, 'Wiedergeboren'], [5, 'Fast neun Leben'], [20, 'Ewige Katze'], [50, 'Katze mit Erfahrung'], [100, 'Hundert Leben']]
  .forEach((x, k) => A('aa' + k, 'Wiedergeburt', '🌟', x[1], 'Werde ' + mal(x[0]) + ' wiedergeboren.', () => S.ascensions >= x[0]));
[[50, 'Lebenskünstlerin'], [500, 'Unsterblich?'], [5000, 'Lebensquelle']]
  .forEach((x, k) => A('alv' + k, 'Wiedergeburt', '💗', x[1], 'Sammle in einer Sternenwanderung ' + fmt(x[0]) + ' Leben.', () => S.livesEarned >= x[0]));
A('apu0', 'Wiedergeburt', '🛒', 'Dauerkundin', 'Kaufe 10 Dauer-Upgrades.', () => Object.keys(S.pUp).length >= 10);
A('apu1', 'Wiedergeburt', '🏛️', 'Alle Leben genutzt', 'Kaufe alle Dauer-Upgrades.', () => PUP.every(u => S.pUp[u.id]));
A('arn0', 'Wiedergeburt', '✏️', 'Namensgeberin', 'Gib deiner Fischfabrik einen eigenen Namen.', () => !!S.name);

[[1, 'Sternenwanderin'], [3, 'Sternenkind'], [10, 'Sternenseele']]
  .forEach((x, k) => A('ast' + k, 'Sterne', '🌠', x[1], 'Gehe ' + mal(x[0]) + ' auf Sternenwanderung.', () => S.transcends >= x[0]));
[[10, 'Sternschnuppe'], [50, 'Sternbild'], [150, 'Galaxie']]
  .forEach((x, k) => A('asd' + k, 'Sterne', '✨', x[1], 'Sammle insgesamt ' + x[0] + ' Sternenstaub.', () => S.starsEarned >= x[0]));
A('ass0', 'Sterne', '🔭', 'Erster Stern', 'Kaufe ein Sternen-Upgrade.', () => Object.keys(S.sUp).length >= 1);
A('ass1', 'Sterne', '🌌', 'Alle Sterne', 'Kaufe alle Sternen-Upgrades.', () => STAR.every(u => S.sUp[u.id]));
A('aab0', 'Sterne', '⚙️', 'Läuft von allein', 'Lass die Fabrik-Automatik 100 Dinge kaufen.', () => (S.autoBought || 0) >= 100);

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
A('hs10', 'Geheim', '🎮', 'Hoch, hoch, runter, runter', 'Gib den uralten Spielhallen-Code ein.', () => !!S.flags.konami, true);
A('hs11', 'Geheim', '🧀', 'Mondsüchtig', 'Stupse den Mond 9-mal an.', () => !!S.flags.moon, true);
A('hs12', 'Geheim', '🗣️', 'Katzisch für Anfänger', 'Sag „miau“ (tippen oder als Fabrikname).', () => !!S.flags.miau, true);
A('hs13', 'Geheim', '🥛', 'Milchbart', 'Tippe 7-mal schnell auf das Milchglas.', () => !!S.flags.milk, true);
A('hs14', 'Geheim', '😌', 'Schnurrmaschine', 'Halte Yuumi 3 Sekunden lang gedrückt.', () => !!S.flags.purr, true);
A('hs15', 'Geheim', '🔢', 'Die Antwort', 'Benenne die Fabrik nach der Antwort auf alles.', () => !!S.flags.answer, true);
A('hs16', 'Geheim', '📰', 'Nachrichtensüchtig', 'Tippe 10-mal auf den Nachrichtenticker.', () => (S.flags.tickerTaps || 0) >= 10, true);
A('hs17', 'Geheim', '📖', 'Bücherwurm', 'Tippe 5-mal hintereinander auf Yuumis Buch.', () => !!S.flags.book, true);
A('hs18', 'Geheim', '🃏', 'April, April!', 'Spiele am 1. April.', () => !!S.flags.april, true);
A('hs19', 'Geheim', '🌧️', 'Fischregen', 'Tippe „fisch“ auf der Tastatur.', () => !!S.flags.fishrain, true);
A('hs20', 'Geheim', '🐕', 'Hartnäckiger Hundefan', 'Versuche 3-mal, die Fabrik nach einem Hund zu benennen.', () => (S.flags.dogTries || 0) >= 3, true);
A('hs21', 'Geheim', '🕛', 'Geisterstunde', 'Spiele genau um Mitternacht.', () => !!S.flags.midnight, true);
A('hs22', 'Geheim', '🛒', 'Kaufrausch', 'Öffne 5 Packs innerhalb von einer Minute.', () => !!S.flags.packRush, true);
A('hs23', 'Geheim', '🙈', 'Fast geschafft', 'Verliere in Dächer-Sprint in den ersten 3 Sekunden.', () => !!S.flags.quickFail, true);

const ACH_BY_ID = {};
ACH.forEach(a => { ACH_BY_ID[a.id] = a; });

/* ================================================================
   ZUSTAND, SPEICHERN, LADEN
   ================================================================ */
function freshState() {
  const now = Date.now();
  return {
    v: VERSION, fish: 0, runFish: 0, allTime: 0, tAll: 0, clicks: 0, handmade: 0, golden: 0,
    b: B.map(() => 0), up: {}, ach: {},
    lives: 0, livesEarned: 0, ascensions: 0, pUp: {},
    stars: 0, starsEarned: 0, transcends: 0, sUp: {},
    buyMode: 1, sellMode: false,
    opts: { sound: true, rain: true, bubbles: true, cuke: true, fmt: 'de', notes: 'all', fx: true, autoBuy: false },
    lastSave: now, created: now, runStart: now, playTime: 0,
    name: '', bestCombo: 0,
    mice: 0, miceMissed: 0, cukes: 0, cukeSeen: 0, scared: 0,
    laserGames: 0, laserBest: 0, laserAt: 0,
    hairballs: 0, hbCount: 0, hbReady: false,
    cards: {}, cardsNew: {}, cardPacked: 0,
    exp: [], expDone: 0, expKinds: {},
    dailyLast: '', streak: 0, bestStreak: 0,
    cos: { hat: '', face: '', neck: '' }, cosU: {},
    skins: { sk0: 1 }, skin: 'sk0', skinNew: {},
    coins: 0, coinsAll: 0, wool: 0, woolAll: 0, packs: 0, pityL: 0, pityU: 0, crafted: 0,
    arc: {}, arcDay: '', arcDayPlayed: {},
    autoBought: 0,
    sold: 0, titleTaps: 0, flags: {}
  };
}
let S = freshState();
let achN = 0;
let migrated = 0;   // 0 = neu/aktuell, 1/2 = aus Version 1/2 übernommen

const OLD_FUR = { f0: 'sk0', f1: 'sk1', f2: 'sk2', f3: 'sk3', f4: 'sk4', f5: 'sk5', f6: 'sk6' };

function applySave(o) {
  if (!o || typeof o !== 'object') return false;
  const f = freshState();
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d;
  const int = (v, d) => Math.floor(num(v, d));
  ['fish', 'runFish', 'allTime', 'tAll', 'handmade', 'playTime'].forEach(k => { f[k] = num(o[k], 0); });
  ['clicks', 'golden', 'lives', 'livesEarned', 'ascensions', 'bestCombo', 'mice', 'miceMissed', 'cukes', 'cukeSeen',
   'scared', 'laserGames', 'laserBest', 'hairballs', 'hbCount', 'expDone', 'streak', 'bestStreak', 'sold', 'titleTaps',
   'stars', 'starsEarned', 'transcends', 'coins', 'coinsAll', 'wool', 'woolAll', 'packs', 'pityL', 'pityU', 'crafted', 'cardPacked', 'autoBought']
    .forEach(k => { f[k] = int(o[k], 0); });
  f.allTime = Math.max(f.allTime, f.runFish);
  f.tAll = Math.max(f.tAll, f.allTime);
  f.b = B.map((_, i) => int(o.b && o.b[i], 0));
  if (o.up) Object.keys(o.up).forEach(k => { if (UP_BY_ID[k]) f.up[k] = 1; });
  if (o.ach) Object.keys(o.ach).forEach(k => { if (ACH_BY_ID[k]) f.ach[k] = num(o.ach[k], 1) || 1; });
  if (o.pUp) Object.keys(o.pUp).forEach(k => { if (PUP_BY_ID[k]) f.pUp[k] = 1; });
  if (o.sUp) Object.keys(o.sUp).forEach(k => { if (STAR_BY_ID[k]) f.sUp[k] = 1; });
  if (o.cards) Object.keys(o.cards).forEach(k => { if (CARD_BY_ID[k]) f.cards[k] = clamp(int(o.cards[k], 0), 0, 99); });
  if (o.cardsNew) Object.keys(o.cardsNew).forEach(k => { if (CARD_BY_ID[k]) f.cardsNew[k] = 1; });
  if (o.cosU) Object.keys(o.cosU).forEach(k => {
    if (COS_BY_ID[k]) f.cosU[k] = 1;
    else if (OLD_FUR[k]) f.skins[OLD_FUR[k]] = 1;      // alte Fellfarben werden zu Skins
  });
  if (o.cos && typeof o.cos === 'object') {
    COS_SLOTS.forEach(sl => {
      const id = o.cos[sl.id];
      if (id && COS_BY_ID[id] && COS_BY_ID[id].slot === sl.id) f.cos[sl.id] = id;
    });
    if (o.cos.fur && OLD_FUR[o.cos.fur]) f.skin = OLD_FUR[o.cos.fur];
  }
  if (o.skins && typeof o.skins === 'object') Object.keys(o.skins).forEach(k => { if (SKIN_BY_ID[k]) f.skins[k] = 1; });
  if (o.skinNew && typeof o.skinNew === 'object') Object.keys(o.skinNew).forEach(k => { if (SKIN_BY_ID[k]) f.skinNew[k] = 1; });
  if (typeof o.skin === 'string' && SKIN_BY_ID[o.skin]) f.skin = o.skin;
  if (!f.skins[f.skin]) f.skin = 'sk0';
  if (Array.isArray(o.exp)) {
    o.exp.forEach(e => {
      if (e && DEST_BY_ID[e.d] && num(e.start, 0) && num(e.end, 0)) f.exp.push({ d: e.d, start: e.start, end: e.end, fish: num(e.fish, 100) });
    });
  }
  if (o.expKinds) Object.keys(o.expKinds).forEach(k => { if (DEST_BY_ID[k]) f.expKinds[k] = int(o.expKinds[k], 0); });
  if (o.arc && typeof o.arc === 'object') GAMES.forEach(g => {
    const a = o.arc[g.id];
    if (a && typeof a === 'object') f.arc[g.id] = { plays: int(a.plays, 0), best: num(a.best, 0), fish: num(a.fish, 0) };
  });
  f.arcDay = typeof o.arcDay === 'string' ? o.arcDay.slice(0, 10) : '';
  if (o.arcDayPlayed && typeof o.arcDayPlayed === 'object') GAMES.forEach(g => { if (o.arcDayPlayed[g.id]) f.arcDayPlayed[g.id] = 1; });
  if (o.flags && typeof o.flags === 'object') Object.keys(o.flags).forEach(k => { f.flags[k] = num(o.flags[k], 1); });
  f.hbReady = !!o.hbReady;
  f.laserAt = num(o.laserAt, 0);
  f.dailyLast = typeof o.dailyLast === 'string' ? o.dailyLast.slice(0, 10) : '';
  f.name = typeof o.name === 'string' ? o.name.slice(0, 28) : '';
  f.buyMode = (o.buyMode === 'max' || o.buyMode === 10 || o.buyMode === 100) ? o.buyMode : 1;
  f.sellMode = !!o.sellMode;
  if (o.opts && typeof o.opts === 'object') {
    ['sound', 'rain', 'bubbles', 'cuke', 'fx', 'autoBuy'].forEach(k => { if (typeof o.opts[k] === 'boolean') f.opts[k] = o.opts[k]; });
    if (o.opts.fmt === 'de' || o.opts.fmt === 'short' || o.opts.fmt === 'sci') f.opts.fmt = o.opts.fmt;
    if (o.opts.notes === 'all' || o.opts.notes === 'few') f.opts.notes = o.opts.notes;
  }
  const oldV = num(o.v, 1);
  if (oldV < VERSION) {
    f.opts.sound = true;                                   // neue Spielgeräusche: einmalig einschalten
    migrated = oldV < 2 ? 1 : 2;
    // Begrüßungsgeschenk: Katzentaler für alle bisherigen Erfolge
    const bonus = 150 + Object.keys(f.ach).length * 3;
    f.coins += bonus; f.coinsAll += bonus;
    f.flags.welcomeCoins = bonus;
  }
  f.lastSave = num(o.lastSave, Date.now());
  f.created = num(o.created, Date.now());
  f.runStart = num(o.runStart, Date.now());
  S = f;
  achN = Object.keys(S.ach).length;
  numFmt = S.opts.fmt;
  cardCache = null; skinCache = null;
  return true;
}
function load() {
  try {
    let raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      for (let k = 0; k < OLD_SAVE_KEYS.length && !raw; k++) raw = localStorage.getItem(OLD_SAVE_KEYS[k]);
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
let cardCache = null, skinCache = null;
function uniqueCards() { let n = 0; for (let k = 0; k < CARDS.length; k++) if (S.cards[CARDS[k].id]) n++; return n; }
function cardsAtMax() { let n = 0; for (let k = 0; k < CARDS.length; k++) if ((S.cards[CARDS[k].id] || 0) >= 5) n++; return n; }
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

/* ---------- Skins ---------- */
function skinStats() {
  if (!skinCache) {
    skinCache = { n: 0, bonus: 0, by: { c: 0, r: 0, e: 0, l: 0, u: 0 } };
    SKINS.forEach(s => {
      if (!S.skins[s.id]) return;
      skinCache.n++;
      skinCache.by[s.r]++;
      skinCache.bonus += SRAR_BY_ID[s.r].bonus;
    });
  }
  return skinCache;
}
function skinCount() { return skinStats().n; }
function skinsOfRarity(r) { return skinStats().by[r] || 0; }
function skinBonusPct() { return skinStats().bonus; }
function curSkin() { return SKIN_BY_ID[S.skin] || SKINS[0]; }

/* ---------- Spielhalle ---------- */
function arcRec(id) { return S.arc[id] || (S.arc[id] = { plays: 0, best: 0, fish: 0 }); }
function arcPlays(id) { return S.arc[id] ? S.arc[id].plays : 0; }
function arcBest(id) { return S.arc[id] ? S.arc[id].best : 0; }
function arcadePlays() { let n = 0; GAMES.forEach(g => { n += arcPlays(g.id); }); return n; }
function recordCap() { return S.up.ar2 ? 50 : 25; }
function recordBonus(id) { return Math.min(recordCap(), arcBest(id) / (S.up.ar2 ? 20 : 40)); }
function arcadeBonusPct() { let s = 0; GAMES.forEach(g => { s += recordBonus(g.id); }); return s; }
function arcadeMult() {
  return (1 + (S.up.ar1 ? 0.25 : 0) + (S.pUp.p18 ? 0.5 : 0) + cardBonus('arcade') / 100) * (S.sUp.st3 ? 2 : 1);
}
function gameUnlocked(g) { return S.tAll >= g.unlock || arcPlays(g.id) > 0; }

/* ---------- Katzentaler & Wolle ---------- */
function coinMult() {
  return (1 + (S.up.cn1 ? 0.2 : 0) + (S.up.cn2 ? 0.3 : 0) + (S.pUp.p19 ? 0.25 : 0) + (S.sUp.st4 ? 0.5 : 0) + cardBonus('coin') / 100);
}
function addCoins(n, raw) {
  n = Math.max(0, Math.floor(raw ? n : n * coinMult()));
  S.coins += n; S.coinsAll += n;
  return n;
}
function addWool(n) {
  n = Math.max(0, Math.floor(n * (1 + cardBonus('wool') / 100)));
  S.wool += n; S.woolAll += n;
  return n;
}

/* ---------- Multiplikatoren ---------- */
function milk() { return achN / 25; }
function discount() { return S.pUp.p7 ? 0.95 : 1; }
function bMult(i) {
  let m = 1;
  for (let t = 0; t < TIER_REQ.length; t++) if (S.up['b' + i + '_' + t]) m *= 2;
  return m;
}
function kittenMult() {
  let m = 1;
  const ml = milk() * (S.sUp.st9 ? 1.5 : 1);
  KIT.forEach((k, j) => { if (S.up['k' + j]) m *= 1 + ml * k[3]; });
  return m;
}
function lifeStep() { return (S.pUp.p28 ? 0.03 : 0.02) * (S.sUp.st11 ? 2 : 1); }
function starMult() {
  return (1 + 0.1 * S.starsEarned) * (S.sUp.st1 ? 2 : 1) * (S.sUp.st12 ? 10 : 1) * (S.sUp.st13 ? 100 : 1);
}
function permMult() {
  return (1 + lifeStep() * S.livesEarned) * (S.pUp.p6 ? 1.1 : 1) * (S.pUp.p9 ? 1.25 : 1) * (S.pUp.p17 ? 2 : 1) *
    (S.pUp.p29 ? 2 : 1) * (S.pUp.p31 ? 3 : 1) * (S.pUp.p32 ? 5 : 1) *
    (1 + cardBonus('prod') / 100) * (1 + skinBonusPct() / 100) * (1 + arcadeBonusPct() / 100) * starMult();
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
function comboWindow() { return S.pUp.p21 ? 2000 : 1000; }
function clickBase() {
  let base = 1;
  CLICK_UP.forEach((_, k) => { if (S.up['c' + k]) base *= 2; });
  if (S.pUp.p4) base *= 2;
  if (S.sUp.st6) base *= 5;
  base *= 1 + cardBonus('click') / 100;
  if (curSkin().r === 'u') base *= 1.5;              // Ultimate-Skins: +50 % Klickstärke
  let pct = 0;
  PCT_UP.forEach((_, k) => { if (S.up['x' + k]) pct += 0.01; });
  return base + cps() * pct;
}
function clickValue() { return clickBase() * buffMult('click'); }

function earn(g) {
  if (!(g > 0) || !isFinite(g)) return;
  S.fish += g; S.runFish += g; S.allTime += g; S.tAll += g;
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
function starsFor(lives) { return Math.floor(Math.sqrt(lives / 40)); }
function pendingStars() { return starsFor(S.livesEarned + pendingLives()); }
function nextStarLives() { const s = pendingStars() + 1; return s * s * 40; }

/* ---------- Upgrades ---------- */
function upAvail(u) {
  if (S.up[u.id]) return false;
  if (u.type === 'build') return S.b[u.i] >= u.req;
  if (u.type === 'kit') return milk() >= u.milk;
  if (u.type === 'special') return u.req();
  return S.allTime >= u.cost * 0.1;
}

/* ---------- Karten ---------- */
function dropMult() { return (1 + cardBonus('drop') / 100) * (S.pUp.p13 ? 1.5 : 1) * (S.pUp.p20 ? 1.25 : 1) * (S.sUp.st8 ? 1.5 : 1); }
function rollCard(boost) {
  boost = boost || 0;
  const factor = { c: 1, r: 1 + boost, e: 1 + boost * 1.5, l: 1 + boost * 2, m: 1 + boost * 2.5 };
  const rar = weighted(RAR, r => r.w * factor[r.id]);
  const list = CARDS.filter(c => c.r === rar.id);
  return weighted(list, c => (S.cards[c.id] || 0) >= 5 ? 0.35 : (S.cards[c.id] ? 1 : 1.6));
}

/* ---------- Skins würfeln ---------- */
function rollSkinRarity(w, min) {
  const opts = SRAR.filter(r => RANK[r.id] >= RANK[min || 'c'] && (w[r.id] || 0) > 0);
  if (!opts.length) return min;
  return weighted(opts, r => w[r.id]).id;
}
function pickSkin(r) {
  const list = PACK_SKINS.filter(s => s.r === r);
  return weighted(list, s => S.skins[s.id] ? 1 : 3.5);
}
function rollPack(pk) {
  const n = pk.n, rars = [];
  for (let k = 0; k < n; k++) rars.push(rollSkinRarity(pk.w, 'c'));
  // Garantie: der beste Platz bekommt mindestens die garantierte Seltenheit
  const bestIdx = () => { let b = 0; for (let k = 1; k < n; k++) if (RANK[rars[k]] > RANK[rars[b]]) b = k; return b; };
  if (pk.guar && RANK[rars[bestIdx()]] < RANK[pk.guar]) rars[n - 1] = rollSkinRarity(pk.w, pk.guar);
  // Mitleids-Zähler (ab dem Samtkissen)
  if (pk.id !== 'pk1') {
    S.pityL++;
    if (pk.id === 'pk3' || pk.id === 'pk4') S.pityU++;
    if (S.pityU >= PITY_U && !rars.includes('u')) rars[n - 1] = 'u';
    else if (S.pityL >= PITY_L && !rars.some(r => RANK[r] >= RANK.l)) rars[n - 1] = 'l';
    if (rars.some(r => RANK[r] >= RANK.l)) S.pityL = 0;
    if (rars.includes('u')) S.pityU = 0;
  }
  return rars.map(r => pickSkin(r));
}

/* ---------- Expeditionen ---------- */
function expSlots() { return 1 + (S.up.ex2 ? 1 : 0) + (S.pUp.p15 ? 1 : 0) + (S.sUp.st5 ? 1 : 0); }
function expMult() { return 1 + (S.up.ex3 ? 0.5 : 0) + cardBonus('exp') / 100; }
function expSpeed() { return (S.up.ex4 ? 0.75 : 1) * (S.pUp.p23 ? 0.8 : 1) * (S.sUp.st5 ? 0.75 : 1); }
function expMinutes(d) { return Math.max(1, Math.round(d.min * expSpeed())); }
function expFish(d) { return Math.max(100, d.min * 60 * cpsNoBuff() * d.f * expMult()); }

/* ---------- Ereignis-Zeiten ---------- */
function goldenDelay() {
  let f = 1 + (S.pUp.p2 ? 0.25 : 0);
  if (S.up.gf1) f *= 1.15;
  if (S.up.gf3) f *= 1.15;
  if (S.up.gf4) f *= 1.25;
  if (S.sUp.st8) f *= 1.5;
  f *= 1 + cardBonus('gold') / 100;
  return rnd(90, 240) / f * 1000;
}
function goldenLife() { return (S.pUp.p3 ? 26 : 13) * 1000; }
function goldenPower() { return S.pUp.p16 ? 1.2 : 1; }
function buffDur() { return S.up.gf2 ? 1.2 : 1; }
function mouseDelay() { return rnd(150, 330) / (S.up.mo1 ? 1.3 : 1) * 1000; }
function mouseMult() { return (S.up.mo2 ? 3 : 1) * (S.pUp.p24 ? 5 : 1); }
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
:where(.cc,.ccx) button{font:inherit;color:inherit}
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
   AUSSEHEN: Skin-Animationen (gelten nur für die Katze auf der Bühne)
   ================================================================ */
const CSS_SKINS = `
.ck-tail{transform-origin:300px 335px;animation:cktail 2.8s ease-in-out infinite}
@keyframes cktail{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(6deg)}}
.ck-blink{transform-origin:225px 212px;animation:ckblink 5.5s infinite}
@keyframes ckblink{0%,92%,100%{transform:scaleY(1)}94%{transform:scaleY(.1)}96%{transform:scaleY(1)}}
.ck-book,.ck-halo,.ck-float2{animation:ckbob 3.4s ease-in-out infinite}
.ck-halo{animation-duration:2.6s}
@keyframes ckbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.ck-spk,.ck-tw,.ck-puff,.ck-ripple,.ck-flick{transform-box:fill-box;transform-origin:center}
.ck-flick{transform-origin:50% 100%}
.ck-spk{animation:ckspk 2.4s ease-in-out infinite}
.ck-d2{animation-delay:-.8s!important}.ck-d3{animation-delay:-1.6s!important}
@keyframes ckspk{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.55);opacity:.55}}
.ck-tw{animation:cktw 2.6s ease-in-out infinite}
@keyframes cktw{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.25;transform:scale(.45)}}
.ck-rainbow{animation:ckrain 6s linear infinite}
@keyframes ckrain{from{filter:hue-rotate(0deg) saturate(1.3)}to{filter:hue-rotate(360deg) saturate(1.3)}}
.ck-aurora{animation:ckaur 7s ease-in-out infinite alternate}
@keyframes ckaur{from{filter:hue-rotate(-35deg)}to{filter:hue-rotate(45deg)}}
.ck-iri{animation:ckiri 5s ease-in-out infinite alternate}
@keyframes ckiri{from{filter:hue-rotate(0deg) saturate(1)}to{filter:hue-rotate(70deg) saturate(1.5)}}
.ck-breathe{animation:ckbr 4s ease-in-out infinite alternate}
@keyframes ckbr{from{filter:saturate(.85)}to{filter:saturate(1.6)}}
.ck-ghost{animation:ckghost 3s ease-in-out infinite}
@keyframes ckghost{0%,100%{opacity:.95}50%{opacity:.68}}
.ck-shine{animation:ckshine 3.8s ease-in-out infinite}
@keyframes ckshine{0%{transform:translateX(-60px)}55%,100%{transform:translateX(420px)}}
.ck-gum{transform-origin:240px 260px;animation:ckgum 3.2s ease-in-out infinite}
@keyframes ckgum{0%,12%{transform:scale(.15);opacity:0}16%{opacity:1}70%{transform:scale(1.08);opacity:1}73%{transform:scale(1.3);opacity:0}100%{transform:scale(.15);opacity:0}}
.ck-wingL,.ck-flapL{transform-origin:150px 300px;animation:ckwl 1.6s ease-in-out infinite}
.ck-wingR,.ck-flapR{transform-origin:300px 300px;animation:ckwr 1.6s ease-in-out infinite}
.ck-flapL,.ck-flapR{animation-duration:1.1s}
@keyframes ckwl{0%,100%{transform:rotate(0)}50%{transform:rotate(-11deg)}}
@keyframes ckwr{0%,100%{transform:rotate(0)}50%{transform:rotate(11deg)}}
.ck-puff{animation:ckpuff 2.4s ease-out infinite}
@keyframes ckpuff{0%{transform:translateY(0) scale(.4);opacity:0}20%{opacity:.9}100%{transform:translateY(-42px) scale(1.5);opacity:0}}
.ck-drift,.ck-smoke{animation:ckdrift 6s ease-in-out infinite}
@keyframes ckdrift{0%,100%{transform:translateX(-7px)}50%{transform:translateX(7px)}}
.ck-glowp,.ck-pulse{animation:ckglowp 3s ease-in-out infinite}
.ck-pulse{animation-duration:1.2s}
@keyframes ckglowp{0%,100%{opacity:1}50%{opacity:.6}}
.ck-blob1,.ck-blob2,.ck-blob3{animation:ckblob 7s ease-in-out infinite}
.ck-blob2{animation-duration:9s;animation-delay:-3s}.ck-blob3{animation-duration:6s;animation-delay:-1.5s}
@keyframes ckblob{0%,100%{transform:translateY(0)}50%{transform:translateY(-58px)}}
.ck-wisp1,.ck-wisp2{animation:ckwisp 4s ease-in-out infinite}
.ck-wisp2{animation-delay:-2s}
@keyframes ckwisp{0%,100%{transform:translateX(0);opacity:.25}50%{transform:translateX(14px);opacity:.6}}
.ck-flick{animation:ckflick .45s ease-in-out infinite alternate}
@keyframes ckflick{from{transform:scaleY(1)}to{transform:scaleY(1.13) skewX(-3deg)}}
.ck-spin{animation:ckspin 12s linear infinite}
.ck-spinr{animation:ckspin 9s linear infinite reverse}
@keyframes ckspin{to{transform:rotate(360deg)}}
.ck-hand{animation:ckspin 10s linear infinite}
.ck-hand2{animation:ckspin 3s steps(12) infinite}
.ck-ripple{animation:ckripple 2.4s ease-out infinite}
@keyframes ckripple{from{transform:scale(.3);opacity:.9}to{transform:scale(1.15);opacity:0}}
.ck-sway{transform-origin:225px 330px;animation:cksway 4s ease-in-out infinite}
@keyframes cksway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
.ck-flow{animation:ckflow 2s linear infinite}
@keyframes ckflow{to{stroke-dashoffset:-112}}
.ck-zap{animation:ckzap 2.6s steps(1) infinite}
.ck-crackle{animation:ckzap 1.3s steps(1) infinite}
@keyframes ckzap{0%,100%{opacity:0}8%{opacity:1}12%{opacity:0}16%{opacity:1}26%{opacity:0}}
.ck-shoot{animation:ckshoot 3s ease-in infinite}
@keyframes ckshoot{0%{transform:translate(-60px,-30px);opacity:0}20%{opacity:1}60%,100%{transform:translate(120px,60px);opacity:0}}
.ck-e1,.ck-e2{opacity:0;transition:opacity .6s}
.evo1 .ck-e1,.evo2 .ck-e1,.evo2 .ck-e2{opacity:1}
.cc-nofx .cc-fur svg *,.cc-nofx .cc-fur svg{animation:none!important}
`;

/* ================================================================
   AUSSEHEN 3.0: Bühne, Skins, Packs, Spielhalle
   ================================================================ */
const CSS_UI = `
html.ccx-lock,html.ccx-lock body{overflow:hidden!important}
html.ccx-lock .ccx-notes{z-index:1300;bottom:calc(12px + env(safe-area-inset-bottom))}
.cc-cat{position:relative;z-index:1}
.cc-ubg{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:0;transition:opacity .8s}
.cc-stage.ult .cc-ubg{opacity:1}
.cc-stage.ult .cc-moon{opacity:.35}
.cc-moon{border:0;padding:0;cursor:pointer;pointer-events:auto;z-index:5;-webkit-tap-highlight-color:transparent}
.cc-moon.boop{animation:ccboop .35s ease-out}
@keyframes ccboop{0%{transform:scale(1)}40%{transform:scale(1.28) rotate(-14deg)}100%{transform:scale(1)}}
.cc-milk{pointer-events:auto;cursor:pointer}
.cc-parts{position:absolute;inset:0;z-index:5;overflow:hidden;pointer-events:none}
.cc-coins{display:inline-flex;align-items:center;gap:5px;margin-top:6px;padding:3px 12px;border-radius:999px;border:1px solid rgba(255,210,74,.38);background:rgba(255,210,74,.1);color:#ffe9a8;font-size:.78rem;font-weight:800;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cc-coins b{color:#fff}
.cc-stage.retro .cc-fur{filter:grayscale(1) sepia(1) hue-rotate(55deg) saturate(3) contrast(1.15)}
.cc-drop.rainbow{opacity:.9}

/* ---------- Ultimate-Effekte ---------- */
.cc-aura,.cc-rays{position:absolute;left:50%;top:52%;aspect-ratio:1;border-radius:50%;pointer-events:none;z-index:0}
.cc-aura[hidden],.cc-rays[hidden]{display:none}
.cc-aura{width:118%;transform:translate(-50%,-50%);background:radial-gradient(circle,var(--au) 0%,transparent 64%);animation:ccaura 3s ease-in-out infinite;transition:width .5s}
@keyframes ccaura{0%,100%{opacity:.75;transform:translate(-50%,-50%) scale(1)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.07)}}
.cc-rays{width:150%;transform:translate(-50%,-50%);background:repeating-conic-gradient(var(--ry) 0 7deg,transparent 7deg 22deg);
  -webkit-mask:radial-gradient(circle,#000 18%,transparent 66%);mask:radial-gradient(circle,#000 18%,transparent 66%);animation:ccrays 20s linear infinite;transition:width .5s}
@keyframes ccrays{to{transform:translate(-50%,-50%) rotate(360deg)}}
.cc-orbit{position:absolute;inset:-12%;z-index:0;pointer-events:none;animation:ccorbit 11s linear infinite}
.cc-orbit i{position:absolute;inset:0;transform:rotate(var(--a))}
.cc-orbit b{position:absolute;left:50%;top:0;transform:translate(-50%,-50%)}
@keyframes ccorbit{to{transform:rotate(360deg)}}
.evo1 .cc-aura{width:138%}
.evo2 .cc-aura{width:158%;filter:saturate(1.5) brightness(1.25)}
.evo1 .cc-rays{width:170%;animation-duration:9s}
.evo2 .cc-rays{width:195%;animation-duration:4s}
.evo1 .cc-orbit{animation-duration:6s}
.evo2 .cc-orbit{animation-duration:3s}
.evo1 .cc-cat{filter:drop-shadow(0 0 10px var(--fxc)) drop-shadow(0 16px 22px rgba(0,0,0,.55))}
.evo2 .cc-cat{filter:drop-shadow(0 0 22px var(--fxc)) drop-shadow(0 0 6px #fff) drop-shadow(0 16px 22px rgba(0,0,0,.55))}
.cc-stage.evoflash::after{content:'';position:absolute;inset:0;z-index:20;pointer-events:none;background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.9),transparent 70%);animation:ccflash .8s ease-out forwards}
@keyframes ccflash{from{opacity:1}to{opacity:0}}

/* ---------- Partikel ---------- */
.cc-pt{position:absolute;left:0;top:0;pointer-events:none;animation-timing-function:ease-out;animation-fill-mode:forwards;animation-duration:2.4s}
.cc-pt .pt{transform:translate(-50%,-50%)}
.mv-up{animation-name:ccpu}.mv-down{animation-name:ccpd}.mv-tw{animation-name:ccptw}.mv-flash{animation-name:ccpf;animation-duration:1s!important}
.mv-spin{animation-name:ccps}.mv-fly{animation-name:ccpfly;animation-timing-function:ease-in-out}.mv-burst{animation-name:ccpb;animation-duration:.8s!important}
@keyframes ccpu{from{transform:translate(0,0) scale(.6);opacity:0}15%{opacity:1}to{transform:translate(var(--dx),-95px) scale(1.1);opacity:0}}
@keyframes ccpd{from{transform:translate(0,-30px);opacity:0}15%{opacity:1}to{transform:translate(var(--dx),90px) rotate(160deg);opacity:0}}
@keyframes ccptw{0%{transform:scale(0) rotate(0);opacity:0}30%{transform:scale(1.2) rotate(45deg);opacity:1}100%{transform:scale(0) rotate(120deg);opacity:0}}
@keyframes ccpf{0%,100%{opacity:0}10%,30%{opacity:1}20%{opacity:.2}}
@keyframes ccps{from{transform:rotate(0) translateY(0);opacity:0}20%{opacity:1}to{transform:rotate(300deg) translateY(-60px);opacity:0}}
@keyframes ccpfly{0%{transform:translate(0,0);opacity:0}20%{opacity:1}50%{transform:translate(var(--dx),-30px)}80%{opacity:1}100%{transform:translate(calc(var(--dx) * -.5),-70px);opacity:0}}
@keyframes ccpb{from{transform:translate(0,0) scale(1);opacity:1}to{transform:translate(var(--dx),var(--dy)) scale(.4);opacity:0}}
.pt{display:block;width:12px;height:12px}
.pt-star{width:18px;height:18px;background:radial-gradient(circle,#ffffff 0 30%,#fff3b0 45%,#ffd24a 70%);clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%)}
.pt-ember{width:10px;height:10px;border-radius:50%;background:radial-gradient(circle,#fff3b0,#ff8a2a 55%,rgba(255,60,20,0) 75%);box-shadow:0 0 10px 2px rgba(255,138,42,.7)}
.pt-crystal{width:11px;height:16px;background:linear-gradient(160deg,#ffffff,#9fe0ff 60%,#5fb8e8);clip-path:polygon(50% 0,100% 45%,50% 100%,0 45%)}
.pt-snow{width:7px;height:7px;border-radius:50%;background:#fff;box-shadow:0 0 6px #fff}
.pt-smoke{width:24px;height:24px;border-radius:50%;background:rgba(138,43,226,.32);filter:blur(3px)}
.pt-wisp{width:16px;height:16px;border-radius:50%;background:rgba(210,170,255,.55);filter:blur(2px)}
.pt-bubble{width:13px;height:13px;border-radius:50%;border:2px solid rgba(220,255,255,.85);background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.7) 0 15%,rgba(255,255,255,.08) 30%)}
.pt-bolt{width:12px;height:20px;background:#ffe27a;clip-path:polygon(62% 0,18% 56%,47% 56%,30% 100%,86% 38%,56% 38%,76% 0);filter:drop-shadow(0 0 4px #fff3b0)}
.pt-cog{width:16px;height:16px;border-radius:50%;border:4px dashed #f2d38a;animation:ckspin 3s linear infinite}
.pt-firefly{width:7px;height:7px;border-radius:50%;background:#e8ff9a;box-shadow:0 0 10px 4px rgba(217,255,122,.75);animation:ccff 1.3s ease-in-out infinite alternate}
@keyframes ccff{from{opacity:.25}to{opacity:1}}
.pt-feather{width:8px;height:20px;border-radius:50%/60% 60% 40% 40%;background:linear-gradient(90deg,#fff 48%,#efe2c4 52%,#fff 56%);transform:rotate(30deg)}
.pt-rain{width:4px;height:12px;border-radius:3px;background:linear-gradient(#cfe8ff,#6fb2ff)}
.pt-planet{position:relative;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ffd0b0,#e0703a 60%,#8a2a1a)}
.pt-planet::after{content:'';position:absolute;left:-7px;right:-7px;top:6px;height:4px;border-radius:50%;border:2px solid rgba(255,230,180,.85);transform:rotate(-18deg)}
.pt-planet2{width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#e0f8ff,#5fb8ff 60%,#1a4a9a)}
.pt-fish{width:auto;height:auto;font-size:16px;line-height:1}
.pt-fish::before{content:'🐟'}
.pt-cloud{width:22px;height:11px;border-radius:12px;background:#dfe6f2;box-shadow:6px -5px 0 0 #dfe6f2,-5px -3px 0 -1px #dfe6f2}
.cc-orbit .pt{transform:scale(1.25)}

/* ---------- Shop & Co. ---------- */
.cc-buyall{margin-bottom:8px}
.cc-buyall[hidden]{display:none}
.cc-ex-btns{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
.cc-ex-btns .cc-btn{flex:1 1 auto}
.cc-btn.star{border-color:#9fe8ff;color:#e0f8ff;background:linear-gradient(90deg,rgba(159,232,255,.18),rgba(255,107,214,.18))}
.cc-u.star{border-color:rgba(159,232,255,.45);background:linear-gradient(180deg,rgba(159,232,255,.1),rgba(255,107,214,.04))}
.cc-pill.hot{border-color:#ffd24a;color:#ffe9a8;background:rgba(255,210,74,.12)}

/* ---------- Skins ---------- */
.cc-skhero{--rc:#a7b0ba;display:flex;gap:14px;align-items:center;padding:12px;border-radius:18px;border:1px solid var(--rc);margin-bottom:10px;
  background:linear-gradient(135deg,color-mix(in srgb,var(--rc) 18%,transparent),rgba(255,255,255,.02))}
.cc-skhero img{width:96px;height:94px;flex:0 0 auto;filter:drop-shadow(0 6px 10px rgba(0,0,0,.4))}
.cc-skhero small{display:block;font-size:.64rem;letter-spacing:.12em;text-transform:uppercase;color:var(--mu)}
.cc-skhero b{display:block;font-size:1.08rem;color:#fff;margin:2px 0 5px}
.cc-skhero p{margin:7px 0 0;font-size:.8rem;color:#cbbd98;line-height:1.4}
.cc-rtag{display:inline-block;font-size:.64rem;font-weight:900;letter-spacing:.06em;text-transform:uppercase;padding:2px 9px;border-radius:999px;color:#1a1020;background:var(--rc)}
.cc-chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}
.cc-chip{padding:6px 11px;border-radius:999px;border:1px solid var(--ln);background:var(--cd);color:var(--mu);font-size:.76rem;font-weight:750;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cc-chip.on{border-color:var(--pk);color:#ffe3f3;background:rgba(255,159,214,.14)}
.cc-skins{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.cc-sk{--rc:#a7b0ba;position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 5px 9px;border-radius:15px;cursor:pointer;text-align:center;
  border:1.5px solid color-mix(in srgb,var(--rc) 60%,transparent);background:radial-gradient(120% 80% at 50% 20%,color-mix(in srgb,var(--rc) 22%,#1a1030),#120c20 75%);
  -webkit-tap-highlight-color:transparent;transition:transform .12s}
.cc-sk:active{transform:scale(.97)}
.cc-sk img{width:80%;aspect-ratio:440/430;pointer-events:none}
.cc-sk b{font-size:.68rem;color:#fff;line-height:1.15}
.cc-sk small{font-size:.58rem;color:var(--rc);font-weight:800}
.cc-sk.on{border-color:var(--pk);box-shadow:0 0 0 2px var(--pk),0 0 18px rgba(255,159,214,.35)}
.cc-sk.locked img{filter:grayscale(.8) brightness(.6);opacity:.55}
.cc-sk.secret img{filter:brightness(0);opacity:.35}
.cc-sk.locked b{color:#a59ab8}
.cc-sk.can{box-shadow:0 0 0 1.5px #7ddc8a}
.cc-sk.can small{color:#7ddc8a}
.cc-sk.ult:not(.locked){animation:ccult 3s linear infinite}
@keyframes ccult{0%{border-color:#ff5fa2}33%{border-color:#9fe8ff}66%{border-color:#ffd24a}100%{border-color:#ff5fa2}}
.cc-sk .new{position:absolute;top:5px;left:5px;padding:1px 6px;border-radius:6px;background:var(--pk);color:#2b1040;font-size:.56rem;font-weight:900}
.cc-skprev{--rc:#a7b0ba;width:230px;max-width:66vw;aspect-ratio:440/430;margin:0 auto 10px;padding:6px;border-radius:24px;
  background:radial-gradient(circle at 50% 48%,color-mix(in srgb,var(--rc) 38%,transparent),transparent 70%)}
.cc-skprev svg,.cc-skprev img{width:100%;height:100%;display:block;overflow:visible}
.cc-skprev.secret img{filter:brightness(0);opacity:.4}
.cc-skprev.ult{background:radial-gradient(circle at 50% 48%,color-mix(in srgb,var(--rc) 45%,transparent),transparent 72%),repeating-conic-gradient(rgba(255,255,255,.05) 0 8deg,transparent 8deg 22deg)}
.cc-evochips{display:flex;gap:6px;justify-content:center;margin:-4px 0 10px}

/* ---------- Packs ---------- */
.cc-wallet{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
.cc-wallet div{padding:10px 6px;border-radius:14px;background:var(--cd);border:1px solid var(--ln);text-align:center;font-size:1.05rem}
.cc-wallet b{color:#fff}
.cc-wallet small{display:block;font-size:.62rem;color:var(--mu);text-transform:uppercase;letter-spacing:.1em}
.cc-packs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.cc-pack{--pc:#c8aa6e;display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 10px;border-radius:18px;text-align:center;
  border:1px solid color-mix(in srgb,var(--pc) 55%,transparent);background:radial-gradient(120% 70% at 50% 0%,color-mix(in srgb,var(--pc) 22%,transparent),rgba(255,255,255,.02))}
.cc-pack-art{width:78px;height:78px;border-radius:24px;display:flex;align-items:center;justify-content:center;font-size:2.7rem;
  background:radial-gradient(circle,color-mix(in srgb,var(--pc) 50%,transparent),transparent 70%);animation:ccbobp 2.6s ease-in-out infinite}
@keyframes ccbobp{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-5px) rotate(3deg)}}
.cc-pack b{color:#fff;font-size:.92rem}
.cc-pack .cc-btn{padding:9px 8px;white-space:nowrap}
.cc-pack small{font-size:.72rem;color:#cbbd98;line-height:1.35}
.cc-odds{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 8px;font-size:.62rem;font-weight:800;margin:2px 0 4px;color:#cbbd98}
.cc-pity{margin:10px 0 0;padding:10px 12px;border-radius:14px;background:rgba(255,95,162,.07);border:1px dashed rgba(255,95,162,.35);font-size:.78rem;color:#e8d8f0;line-height:1.55}

/* ---------- Pack öffnen ---------- */
.ccx-pack{position:fixed;inset:0;z-index:1250;display:flex;align-items:center;justify-content:center;padding:16px;overflow-x:hidden;overflow-y:auto;
  background:rgba(5,3,12,.88);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);animation:ccfade .2s ease-out}
.ccx-pack[hidden]{display:none}
.ccp-glowwrap{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.ccp-glow{position:absolute;left:50%;top:45%;width:150vmax;height:150vmax;transform:translate(-50%,-50%);pointer-events:none;
  background:repeating-conic-gradient(color-mix(in srgb,var(--pc) 24%,transparent) 0 10deg,transparent 10deg 30deg);
  -webkit-mask:radial-gradient(circle,#000 6%,transparent 45%);mask:radial-gradient(circle,#000 6%,transparent 45%);animation:ccrays2 26s linear infinite}
@keyframes ccrays2{to{transform:translate(-50%,-50%) rotate(360deg)}}
.ccp-in{position:relative;width:100%;max-width:720px;text-align:center;color:#fff;margin:auto}
.ccp-title{font-size:1.1rem;font-weight:900;letter-spacing:.05em;margin-bottom:12px}
.ccp-box{position:relative;display:block;width:170px;height:170px;margin:10px auto;border:0;border-radius:38px;cursor:pointer;font-size:5.4rem;line-height:1;
  background:radial-gradient(circle at 50% 32%,color-mix(in srgb,var(--pc) 65%,#fff),color-mix(in srgb,var(--pc) 55%,#1a1030) 72%);
  box-shadow:0 0 60px color-mix(in srgb,var(--pc) 70%,transparent),inset 0 -12px 24px rgba(0,0,0,.25);animation:ccshakebox 1.3s ease-in-out infinite}
.ccp-box[hidden]{display:none}
.ccp-box span{display:block;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35))}
.ccp-box.burst{animation:ccburst .45s ease-in forwards}
@keyframes ccshakebox{0%,55%,100%{transform:rotate(0) scale(1)}10%{transform:rotate(-7deg) scale(1.04)}20%{transform:rotate(7deg) scale(1.04)}30%{transform:rotate(-5deg)}40%{transform:rotate(3deg)}}
@keyframes ccburst{0%{transform:scale(1)}40%{transform:scale(1.22) rotate(8deg);filter:brightness(1.6)}100%{transform:scale(2.6);opacity:0;filter:brightness(3)}}
.ccp-hint{margin-top:12px;font-size:.92rem;color:#e8d8f0;animation:ccglowtxt 1.4s ease-in-out infinite}
.ccp-hint[hidden]{display:none}
@keyframes ccglowtxt{0%,100%{opacity:.55}50%{opacity:1}}
.ccp-cards{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
.ccp-cards[hidden]{display:none}
.ccp-card{--rc:#a7b0ba;width:150px;aspect-ratio:3/4;border:0;padding:0;background:none;cursor:pointer;perspective:900px;animation:ccdeal .55s cubic-bezier(.2,.9,.3,1.2) both;animation-delay:var(--d)}
@media(max-width:520px){.ccp-card{width:calc(33vw - 16px);min-width:96px}}
@keyframes ccdeal{from{transform:translateY(70px) scale(.5) rotate(-12deg);opacity:0}to{transform:none;opacity:1}}
.ccp-flip{position:relative;display:block;width:100%;height:100%;transform-style:preserve-3d;transition:transform .65s cubic-bezier(.2,.9,.3,1.1)}
.ccp-card.flipped .ccp-flip{transform:rotateY(180deg)}
.ccp-back,.ccp-front{position:absolute;inset:0;border-radius:18px;-webkit-backface-visibility:hidden;backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px 8px;overflow:hidden}
.ccp-back{background:repeating-linear-gradient(45deg,#2a1848 0 12px,#341e58 12px 24px);border:3px solid #6a4a9a;box-shadow:0 10px 26px rgba(0,0,0,.45)}
.ccp-back i{font-style:normal;font-size:2.6rem;opacity:.75}
.ccp-card.r-e .ccp-back,.ccp-card.r-l .ccp-back,.ccp-card.r-u .ccp-back{border-color:var(--rc);box-shadow:0 0 24px color-mix(in srgb,var(--rc) 75%,transparent),0 10px 26px rgba(0,0,0,.45);animation:ccglowcard 1.1s ease-in-out infinite alternate}
@keyframes ccglowcard{from{filter:brightness(1)}to{filter:brightness(1.35)}}
.ccp-front{transform:rotateY(180deg);border:3px solid var(--rc);background:radial-gradient(120% 90% at 50% 25%,color-mix(in srgb,var(--rc) 40%,#1a1030),#120c20 75%);box-shadow:0 0 32px color-mix(in srgb,var(--rc) 55%,transparent)}
.ccp-front img{width:90%;aspect-ratio:440/430;position:relative}
.ccp-front b{position:relative;font-size:.8rem;color:#fff;line-height:1.15}
.ccp-front small{position:relative;font-size:.64rem;font-weight:900;text-transform:uppercase;letter-spacing:.05em}
.ccp-front em{position:relative;font-style:normal;font-size:.68rem;font-weight:900;padding:2px 8px;border-radius:999px;background:var(--pk);color:#2b1040}
.ccp-front em.dup{background:rgba(255,255,255,.12);color:#e8d8f0}
.ccp-card.r-u .ccp-front::before{content:'';position:absolute;inset:-60%;background:conic-gradient(from 0deg,#ff5fa2,#ffd24a,#9fe8ff,#b06bff,#ff5fa2);opacity:.4;animation:ckspin 3s linear infinite}
.ccp-card.r-u.flipped{animation:ccultpop .9s ease-out}
@keyframes ccultpop{0%{transform:scale(1)}30%{transform:scale(1.16)}100%{transform:scale(1)}}
.ccp-cardart{position:relative;font-size:3rem;line-height:1}
.ccp-cardart .em{position:relative}
.ccp-cardart i{position:absolute;right:-16px;bottom:-4px;font-size:1.3rem;font-style:normal}
.ccp-btns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:18px;min-height:44px}
.ccp-sum{width:100%;font-size:.84rem;color:#e8d8f0}
.ccx-pack.ultflash::after{content:'';position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.95),rgba(255,95,162,.4) 40%,transparent 75%);animation:ccflash 1.1s ease-out forwards}

/* ---------- Spielhalle ---------- */
.cc-games{display:grid;gap:10px}
.cc-gm{--gc:#ff9f43;display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:12px;border-radius:18px;
  border:1px solid color-mix(in srgb,var(--gc) 50%,transparent);background:linear-gradient(135deg,color-mix(in srgb,var(--gc) 16%,transparent),rgba(255,255,255,.02))}
.cc-gm.locked{opacity:.55;filter:grayscale(.6)}
.cc-gm-ico{width:56px;height:56px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:2rem;background:color-mix(in srgb,var(--gc) 25%,rgba(0,0,0,.3))}
.cc-gm-main{min-width:0}
.cc-gm-main b{display:block;color:#fff;font-size:.95rem}
.cc-gm-main small{display:block;font-size:.76rem;color:#cbbd98;line-height:1.35;margin-top:2px}
.cc-gm-meta{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
@media(max-width:520px){.cc-gm{grid-template-columns:46px 1fr}.cc-gm-ico{width:46px;height:46px;font-size:1.6rem}.cc-gm>.cc-btn{grid-column:1/-1}}

.ccg{position:fixed;inset:0;z-index:1100;display:flex;flex-direction:column;background:#0b0718;color:#fff;
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.ccg[hidden]{display:none}
.ccg-bar{display:flex;align-items:center;gap:8px;padding:8px 10px;background:linear-gradient(180deg,color-mix(in srgb,var(--gc) 30%,#120c20),#120c20);border-bottom:1px solid rgba(255,255,255,.08)}
.ccg-btn{width:40px;height:40px;flex:0 0 auto;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;font-size:1rem;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ccg-btn[hidden]{display:block;visibility:hidden}
.ccg-name{flex:1;min-width:0;font-weight:900;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ccg-hud{display:flex;gap:5px;font-size:.8rem;font-weight:850;white-space:nowrap}
.ccg-hud span{padding:4px 8px;border-radius:999px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.1)}
@media(max-width:420px){.ccg-name{display:none}.ccg-hud{flex:1;justify-content:center}}
.ccg-wrap{position:relative;flex:1;min-height:0;width:100%;max-width:600px;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;overflow:hidden}
.ccg-wrap canvas{display:block;touch-action:none}
.ccg-ov{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,3,12,.5)}
.ccg-ov[hidden]{display:none}
.ccg-ov.clear{background:transparent;pointer-events:none}
.ccg-card{width:100%;max-width:390px;max-height:100%;overflow:auto;padding:20px;border-radius:24px;text-align:center;
  background:rgba(23,17,38,.96);border:1px solid color-mix(in srgb,var(--gc) 55%,transparent);box-shadow:0 24px 60px rgba(0,0,0,.6);animation:ccpop .25s ease-out}
.ccg-card h3{margin:6px 0;font-size:1.25rem;color:#fff}
.ccg-card p{font-size:.86rem;line-height:1.5;color:#d9cba6;margin:0 0 10px}
.ccg-card .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.ccg-big{font-size:3rem;line-height:1}
.ccg-ctrl{font-size:.78rem!important;color:#b9a4ec!important}
.ccg-stats{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0 14px}
.ccg-stats span{font-size:.74rem;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
.ccg-stats .hot{border-color:#ffd24a;color:#ffe9a8}
.ccg-go{font-size:1.05rem;padding:12px 28px}
.ccg-count{font-size:7rem;font-weight:900;color:#fff;text-shadow:0 0 30px var(--gc),0 4px 0 rgba(0,0,0,.35);animation:cccount .6s ease-out}
.ccg-count.go{font-size:4.6rem;color:#ffd24a}
@keyframes cccount{from{transform:scale(1.9);opacity:0}to{transform:scale(1);opacity:1}}
.ccg-score{font-size:2.6rem;font-weight:900;color:#fff;line-height:1.1;margin:4px 0 8px}
.ccg-score small{display:block;font-size:.74rem;font-weight:700;color:var(--mu)}
.ccg-quip{font-style:italic}
.ccg-extra{font-size:.78rem!important;color:#b9a4ec!important}
.ccg-loot{display:flex;flex-direction:column;gap:6px;margin:0 0 14px;text-align:left}
.ccg-loot div{padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-size:.86rem}
.ccg-loot .rec{border-color:#ffd24a;background:rgba(255,210,74,.1)}
@media (prefers-reduced-motion: reduce){
  .cc-aura,.cc-rays,.cc-orbit,.cc-pack-art,.ccp-box,.ccp-glow,.cc-sk.ult{animation:none!important}
}
`;

/* ================================================================
   OBERFLÄCHE: Zustand der Anzeige
   ================================================================ */
let inited = false, visible = false, greeted = false;
let refs = {};
let rows = [];
let upSig = '', upExpanded = false;
let pupSig = '', supSig = '', expSig = '', cardsSig = '', wardSig = '', achSig = '', packSig = '', arcSig = '';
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
let achFresh = 0, cosFresh = 0, evoLv = 0;
let actx = null;

const PANELS = [
  ['shop', '🏪', 'Shop'], ['arcade', '🕹️', 'Spielhalle'], ['exp', '🧳', 'Expeditionen'], ['packs', '🎁', 'Packs'], ['ward', '🎨', 'Skins'],
  ['cards', '🃏', 'Karten'], ['ach', '🏆', 'Erfolge'], ['prestige', '🌟', 'Leben & Sterne'], ['stats', '📊', 'Statistik'], ['opts', '⚙️', 'Optionen']
];

const STATS = [
  ['Fische (aktuell)', () => fmt(S.fish)],
  ['Fische in dieser Runde', () => fmt(S.runFish)],
  ['Fische in dieser Sternenwanderung', () => fmt(S.allTime)],
  ['Fische seit Anbeginn', () => fmt(S.tAll)],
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
  ['Spielhallen-Runden', () => fmt(arcadePlays())],
  ['Rekord-Bonus Spielhalle', () => '+' + loc(arcadeBonusPct(), 0, 1) + ' % Produktion'],
  ['Katzenkarten', () => uniqueCards() + ' / ' + CARDS.length],
  ['Skins', () => skinCount() + ' / ' + SKINS.length + ' (+' + skinBonusPct() + ' % Produktion)'],
  ['Packs geöffnet', () => fmt(S.packs)],
  ['Katzentaler (verdient)', () => fmt(S.coins) + ' (' + fmt(S.coinsAll) + ')'],
  ['Wollreste (gesammelt)', () => fmt(S.wool) + ' (' + fmt(S.woolAll) + ')'],
  ['Futternapf-Serie (Rekord)', () => S.streak + ' (' + S.bestStreak + ')'],
  ['Gebäude insgesamt', () => fmt(totalBuildings())],
  ['Upgrades gekauft', () => fmt(upCount())],
  ['Erfolge', () => achN + ' / ' + ACH.length],
  ['Milch', () => loc(milk(), 2, 2)],
  ['Wiedergeburten', () => fmt(S.ascensions)],
  ['Leben (frei / gesamt)', () => fmt(S.lives) + ' / ' + fmt(S.livesEarned)],
  ['Bonus durch Leben', () => '+' + fmt(S.livesEarned * lifeStep() * 100) + ' % Produktion'],
  ['Sternenwanderungen', () => fmt(S.transcends)],
  ['Sternenstaub (frei / gesamt)', () => fmt(S.stars) + ' / ' + fmt(S.starsEarned)],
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
  st.textContent = CSS + CSS_SKINS + CSS_UI;
  document.head.appendChild(st);
}

function buildDom(root) {
  root.innerHTML =
'<div class="cc">' +
  '<div class="cc-left">' +
    '<div class="cc-stage" id="cc-stage">' +
      '<div class="cc-ubg" id="cc-ubg"></div>' +
      '<div class="cc-sky"></div><button class="cc-moon" id="cc-moon" data-act="moon" aria-label="Mond" tabindex="-1"></button>' +
      '<div class="cc-snow" id="cc-snow"></div><div class="cc-rain" id="cc-rain"></div><div class="cc-parts" id="cc-parts"></div>' +
      '<div class="cc-top">' +
        '<div class="cc-titlebar"><button class="cc-title" id="cc-title" data-act="title"></button>' +
        '<button class="cc-edit" data-act="rename" aria-label="Fabrik umbenennen" title="Fabrik umbenennen">✏️</button></div>' +
        '<div class="cc-fish"><span id="cc-fish">0</span><small>Fische</small></div>' +
        '<div class="cc-cps">pro Sekunde: <b id="cc-cps">0</b></div>' +
        '<button class="cc-coins" id="cc-coins" data-act="panel" data-p="packs" title="Katzentaler – für Skin-Packs">🪙 <b id="cc-coinv">0</b> Katzentaler</button>' +
        '<div class="cc-buffs" id="cc-buffs"></div>' +
      '</div>' +
      '<div class="cc-catwrap" id="cc-catwrap">' +
        '<div class="cc-aura" id="cc-aura" hidden></div><div class="cc-rays" id="cc-rays" hidden></div><div class="cc-orbit" id="cc-orbit"></div>' +
        '<div class="cc-bubble" id="cc-bubble" data-act="bubble" hidden></div>' +
        '<div class="cc-combo" id="cc-combo"></div>' +
        '<button class="cc-cat" id="cc-cat" aria-label="Yuumi streicheln"><div class="cc-cat-in" id="cc-cat-in">' +
          '<div class="cc-fur" id="cc-fur"></div>' +
          '<svg class="cc-acc" id="cc-acc" viewBox="0 0 440 430" aria-hidden="true"></svg>' +
        '</div></button>' +
        '<div class="cc-robo" id="cc-robo" hidden>🤖</div>' +
        '<button class="cc-hairball" id="cc-hairball" data-act="hairball" aria-label="Haarball öffnen" hidden>' + HAIRBALL_SVG + '</button>' +
      '</div>' +
      '<div class="cc-hint" id="cc-hint">Tippe auf Yuumi, um Fische zu fangen!</div>' +
      '<div class="cc-actions">' +
        '<button class="cc-act glow" id="cc-daily" data-act="daily" hidden>🥣 Futternapf</button>' +
        '<button class="cc-act" id="cc-arcbtn" data-act="arcopen">🕹️ Spielhalle</button>' +
        '<button class="cc-act" id="cc-laser" data-act="laser" hidden>🔴 Laserpointer</button>' +
        '<button class="cc-act glow" id="cc-expbtn" data-act="expopen" hidden>🧳 Expedition zurück!</button>' +
      '</div>' +
      '<div class="cc-laserhud" id="cc-laserhud" hidden></div>' +
      '<button class="cc-dot" id="cc-dot" aria-label="Roter Punkt" hidden></button>' +
      '<div class="cc-milk" id="cc-milk" data-act="milk"></div>' +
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
      '<button class="cc-btn pink wide cc-buyall" id="cc-buyall" data-act="buyall" hidden></button>' +
      '<div class="cc-upgrades" id="cc-upgrades"></div>' +
      '<button class="cc-more" id="cc-upmore" data-act="upmore" hidden></button>' +
      '<div class="cc-sec">Gebäude <span id="cc-bcount"></span></div>' +
      '<div class="cc-buildings" id="cc-buildings"></div>' +
    '</div>' +
    '<div class="cc-panel" id="cc-p-arcade"></div>' +
    '<div class="cc-panel" id="cc-p-exp"></div>' +
    '<div class="cc-panel" id="cc-p-packs"></div>' +
    '<div class="cc-panel" id="cc-p-ward"></div>' +
    '<div class="cc-panel" id="cc-p-cards"></div>' +
    '<div class="cc-panel" id="cc-p-ach"></div>' +
    '<div class="cc-panel" id="cc-p-prestige">' +
      '<div class="cc-sec">Neun Leben</div>' +
      '<div class="cc-text">Eine Katze hat neun Leben. Bei der <b>Wiedergeburt</b> startest du neu – aber jedes Leben gibt dir dauerhaft <b>+2 % Produktion</b> und Punkte für mächtige Dauer-Upgrades. Erfolge, Karten, Skins, Katzentaler und Leben bleiben erhalten.</div>' +
      '<div class="cc-kv" id="cc-pkv"></div>' +
      '<div style="margin-top:12px"><button class="cc-btn pink" id="cc-rebirth" data-act="rebirth">🌟 Wiedergeburt</button></div>' +
      '<div class="cc-sec">Dauer-Upgrades <span id="cc-pleft"></span></div>' +
      '<div class="cc-upgrades" id="cc-plist"></div>' +
      '<div id="cc-stars"></div>' +
    '</div>' +
    '<div class="cc-panel" id="cc-p-stats"><div class="cc-sec">Statistik</div><div class="cc-kv" id="cc-skv"></div></div>' +
    '<div class="cc-panel" id="cc-p-opts">' +
      '<div class="cc-sec">Spiel</div>' +
      '<div class="cc-opt"><div>🔊 Spielgeräusche<small>Lautstärke stellst du oben auf der Seite ein</small></div><button class="cc-sw" id="cc-sw-sound" data-act="opt" data-k="sound" aria-label="Spielgeräusche"></button></div>' +
      '<div class="cc-opt"><div>💬 Sprechblasen<small>Yuumis Sprüche</small></div><button class="cc-sw" id="cc-sw-bubbles" data-act="opt" data-k="bubbles" aria-label="Sprechblasen"></button></div>' +
      '<div class="cc-opt"><div>✨ Skin-Effekte<small>Leuchten, Partikel und Animationen der Skins</small></div><button class="cc-sw" id="cc-sw-fx" data-act="opt" data-k="fx" aria-label="Skin-Effekte"></button></div>' +
      '<div class="cc-opt"><div>🐟 Fisch-Regen &amp; Schneefall<small>Hintergrund-Effekte auf der Bühne</small></div><button class="cc-sw" id="cc-sw-rain" data-act="opt" data-k="rain" aria-label="Fisch-Regen"></button></div>' +
      '<div class="cc-opt"><div>🥒 Gurken-Ereignisse<small>Gurken tauchen auf und erschrecken die Katzen</small></div><button class="cc-sw" id="cc-sw-cuke" data-act="opt" data-k="cuke" aria-label="Gurken-Ereignisse"></button></div>' +
      '<div class="cc-opt" id="cc-opt-auto" hidden><div>⚙️ Fabrik-Automatik<small>Kauft selbstständig Gebäude und Upgrades</small></div><button class="cc-sw" id="cc-sw-autoBuy" data-act="opt" data-k="autoBuy" aria-label="Fabrik-Automatik"></button></div>' +
      '<div class="cc-opt"><div>🔔 Hinweise<small>Kleine Meldungen unten links</small></div><div class="cc-seg" id="cc-noteseg"><button data-act="notes" data-v="all">Alle</button><button data-act="notes" data-v="few">Nur wichtige</button></div></div>' +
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
    root: root, stage: $('cc-stage'), snow: $('cc-snow'), rain: $('cc-rain'), parts: $('cc-parts'), title: $('cc-title'), fish: $('cc-fish'), cps: $('cc-cps'),
    coins: $('cc-coins'), coinv: $('cc-coinv'), ubg: $('cc-ubg'), moon: $('cc-moon'),
    buffs: $('cc-buffs'), bubble: $('cc-bubble'), combo: $('cc-combo'), cat: $('cc-cat'), catIn: $('cc-cat-in'), fur: $('cc-fur'), acc: $('cc-acc'),
    catwrap: $('cc-catwrap'), aura: $('cc-aura'), rays: $('cc-rays'), orbit: $('cc-orbit'),
    robo: $('cc-robo'), hint: $('cc-hint'), daily: $('cc-daily'), laser: $('cc-laser'), expBtn: $('cc-expbtn'), arcBtn: $('cc-arcbtn'), hairball: $('cc-hairball'),
    laserHud: $('cc-laserhud'), dot: $('cc-dot'), milk: $('cc-milk'), ticker: $('cc-ticker'), nav: $('cc-nav'),
    upgrades: $('cc-upgrades'), upMore: $('cc-upmore'), upCount: $('cc-upcount'), buyAll: $('cc-buyall'), bCount: $('cc-bcount'), buildings: $('cc-buildings'),
    sellSeg: $('cc-sellseg'), buySeg: $('cc-buyseg'), fmtSeg: $('cc-fmtseg'), noteSeg: $('cc-noteseg'), optAuto: $('cc-opt-auto'),
    pArcade: $('cc-p-arcade'), pExp: $('cc-p-exp'), pPacks: $('cc-p-packs'), pCards: $('cc-p-cards'), pWard: $('cc-p-ward'), pAch: $('cc-p-ach'),
    pkv: $('cc-pkv'), pleft: $('cc-pleft'), plist: $('cc-plist'), rebirth: $('cc-rebirth'), stars: $('cc-stars'),
    skv: $('cc-skv'), code: $('cc-code'), codemsg: $('cc-codemsg'),
    notes: notes, modal: modal, modalBox: $('ccx-box'),
    sw: { sound: $('cc-sw-sound'), bubbles: $('cc-sw-bubbles'), fx: $('cc-sw-fx'), rain: $('cc-sw-rain'), cuke: $('cc-sw-cuke'), autoBuy: $('cc-sw-autoBuy') },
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
function note(text, kind, minor) {
  if (!refs.notes) return;
  if (minor && S.opts.notes === 'few') return;
  const last = refs.notes.lastElementChild;
  if (last && last._t === text && !last.classList.contains('out')) {
    last._n = (last._n || 1) + 1;
    last.textContent = text + '  ×' + last._n;
    clearTimeout(last._k1); clearTimeout(last._k2);
    last._k1 = setTimeout(() => last.classList.add('out'), 4700);
    last._k2 = setTimeout(() => { if (last.parentNode) last.parentNode.removeChild(last); }, 5200);
    return;
  }
  const maxNotes = (window.innerWidth || 1000) < 600 ? 2 : 4;
  while (refs.notes.children.length >= maxNotes) refs.notes.removeChild(refs.notes.firstChild);
  const n = document.createElement('div');
  n.className = 'ccx-note' + (kind ? ' ' + kind : '');
  n.textContent = text;
  n._t = text;
  refs.notes.appendChild(n);
  n._k1 = setTimeout(() => n.classList.add('out'), 4700);
  n._k2 = setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, 5200);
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
    else if (k === 'jump') tone(380, 760, 0.16, 'triangle', 0.05);
    else if (k === 'hop') tone(520, 1040, 0.12, 'sine', 0.045);
    else if (k === 'swish') tone(900, 300, 0.12, 'sine', 0.035);
    else if (k === 'pop') { tone(700 + Math.random() * 300, 1400, 0.07, 'sine', 0.045); }
    else if (k === 'fish') tone(1200 + Math.random() * 200, 1800, 0.06, 'sine', 0.03);
    else if (k === 'hit') { tone(180, 60, 0.35, 'sawtooth', 0.05); tone(120, 50, 0.4, 'square', 0.03, 0.05); }
    else if (k === 'power') [523, 784, 1047, 1568].forEach((f, i) => tone(f, 0, 0.12, 'square', 0.025, i * 0.05));
    else if (k === 'go') { tone(523, 0, 0.12, 'square', 0.03); tone(1047, 0, 0.25, 'square', 0.03, 0.12); }
    else if (k === 'tick') tone(880, 0, 0.06, 'square', 0.025);
    else if (k === 'record') [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0, 0.16, 'triangle', 0.05, i * 0.09));
    else if (k === 'flip') tone(300, 900, 0.14, 'triangle', 0.04);
    else if (k === 'rare') [659, 880, 1319].forEach((f, i) => tone(f, 0, 0.25, 'sine', 0.05, i * 0.08));
    else if (k === 'ult') { [392, 523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0, 0.35, 'triangle', 0.05, i * 0.07)); tone(110, 220, 1.2, 'sawtooth', 0.03); }
    else if (k === 'purr') { for (let i = 0; i < 14; i++) tone(60 + (i % 2) * 8, 0, 0.11, 'sawtooth', 0.05, i * 0.1); }
    else if (k === 'meow') { tone(700, 1100, 0.18, 'triangle', 0.06); tone(1100, 600, 0.3, 'triangle', 0.06, 0.18); }
    else if (k === 'evo') [262, 392, 523, 784, 1047].forEach((f, i) => tone(f, 0, 0.25, 'sawtooth', 0.03, i * 0.06));
    else if (k === 'craft') [440, 554, 659, 880].forEach((f, i) => tone(f, 0, 0.16, 'triangle', 0.05, i * 0.08));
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
    const w = addWool(RAR_BY_ID[c.r].wool);
    note('🃏 ' + c.name + ' hat schon Stufe 5 – und schenkt dir ' + fmt(gain) + ' Fische und ' + w + ' 🧶 Wollreste.', 'pink');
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
function affordableUpgrades() {
  const list = UPGRADES.filter(u => upAvail(u) && u.cost <= S.fish).sort((a, b) => a.cost - b.cost);
  let left = S.fish, n = 0;
  for (let k = 0; k < list.length; k++) { if (list[k].cost <= left) { left -= list[k].cost; n++; } }
  return n;
}
function updateUpgradeAfford() {
  if (!refs.upgrades) return;
  const btns = refs.upgrades.querySelectorAll('.cc-u');
  for (let k = 0; k < btns.length; k++) {
    const u = UP_BY_ID[btns[k].getAttribute('data-id')];
    if (u) btns[k].classList.toggle('no', S.fish < u.cost);
  }
  const n = affordableUpgrades();
  setHidden(refs.buyAll, n < 2);
  if (n >= 2) setText(refs.buyAll, '⬆️ Alle bezahlbaren Upgrades kaufen (' + n + ')');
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
      const missing = cost - S.fish;
      setText(r.cost, '🐟 ' + fmt(cost) + (n > 1 ? '  (×' + n + ')' : '') +
        (missing > 0 && curCps > 0 ? ' · in ' + (missing / curCps > 86400 * 365 ? 'Ewigkeiten' : fmtTime(missing / curCps)) : ''));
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
  refs.noteSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.getAttribute('data-v') === S.opts.notes));
  setHidden(refs.optAuto, !S.sUp.st7);
  Object.keys(refs.sw).forEach(k => refs.sw[k].classList.toggle('on', !!S.opts[k]));
}

/* ================================================================
   OBERFLÄCHE: Expeditionen
   ================================================================ */
function renderExp(force) {
  const p = refs.pExp;
  if (!p) return;
  const now = Date.now();
  const sig = (S.up.ex1 ? 1 : 0) + '|' + expSlots() + '|' + numFmt + '|' + expSpeed() + '|' +
    S.exp.map(e => e.d + ':' + e.start + ':' + (now >= e.end ? 1 : 0)).join(',') + '|' +
    DESTS.map(d => (d.need && !d.need()) ? 0 : 1).join('');
  if (!force && sig === expSig) { updateExpLive(); return; }
  expSig = sig;
  if (!S.up.ex1) {
    p.innerHTML = '<div class="cc-sec">Expeditionen</div><div class="cc-empty">🧳 Noch keine Reisekoffer da.<br>Kaufe das Upgrade <b>„Reisekoffer“</b> im Shop' +
      (S.allTime < 5000 ? ' – es erscheint, sobald du 5.000 Fische gefangen hast.' : '.') + '</div>' +
      '<div class="cc-text" style="margin-top:12px">Auf Expeditionen reisen deine Katzen los und bringen nach einer Weile Fische, Katzentaler und manchmal seltene Katzenkarten mit. Sie laufen auch weiter, wenn die Seite zu ist.</div>';
    return;
  }
  const ready = S.exp.filter(e => now >= e.end).length;
  let h = '<div class="cc-sec">Unterwegs <span>' + S.exp.length + ' / ' + expSlots() + ' Koffer</span></div>';
  if (ready > 1) h += '<div style="margin-bottom:9px"><button class="cc-btn pink wide" data-act="expall">🎁 Alle ' + ready + ' Expeditionen abholen</button></div>';
  if (!S.exp.length) h += '<div class="cc-empty">Gerade ist niemand unterwegs. Schick ein Team los!</div>';
  else {
    h += '<div class="cc-exps">' + S.exp.map((e, k) => {
      const d = DEST_BY_ID[e.d];
      const done = now >= e.end;
      return '<div class="cc-ex' + (done ? ' done' : '') + '" data-k="' + k + '"><div class="cc-ex-head"><span class="cc-ex-ico">' + d.icon + '</span>' +
        '<span class="cc-ex-name">' + esc(d.name) + '</span><span class="cc-ex-time">' + (done ? 'Zurück!' : fmtClock((e.end - now) / 1000)) + '</span></div>' +
        '<div class="cc-ex-bar"><i style="width:' + clamp((now - e.start) / (e.end - e.start) * 100, 0, 100) + '%"></i></div>' +
        (done ? '<div class="cc-ex-btns"><button class="cc-btn pink" data-act="expget" data-k="' + k + '">🎁 Abholen</button><button class="cc-btn blue" data-act="expagain" data-k="' + k + '">🔁 Abholen &amp; nochmal</button></div>'
              : '<div class="cc-text" style="margin:6px 0 0;font-size:.76rem">Bringt etwa ' + fmt(e.fish) + ' Fische und Katzentaler mit – mit etwas Glück auch eine Katzenkarte.</div>') +
        '</div>';
    }).join('') + '</div>';
  }
  const full = S.exp.length >= expSlots();
  h += '<div class="cc-sec">Ziele</div><div class="cc-dests">' + DESTS.map(d => {
    const locked = d.need && !d.need();
    const busy = S.exp.some(e => e.d === d.id);
    const chance = Math.round(Math.min(1, d.card * dropMult()) * 100);
    return '<div class="cc-dest' + (locked ? ' locked' : '') + '"><div class="cc-dest-top"><span class="cc-ex-ico">' + d.icon + '</span><b>' + esc(d.name) + '</b></div>' +
      '<p>' + esc(d.txt) + '</p><div class="cc-dest-meta"><span class="cc-pill">⏱ ' + fmtDur(expMinutes(d)) + '</span>' +
      '<span class="cc-pill" data-dfish="' + d.id + '">🐟 ≈ ' + fmt(expFish(d)) + '</span>' +
      '<span class="cc-pill">🪙 ≈ ' + Math.floor(d.coins * coinMult()) + '</span>' +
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
  const bonuses = BONUS_KEYS
    .filter(t => cardBonus(t) > 0).map(t => '<span class="cc-pill">' + BONUS_TXT[t](cardBonus(t)) + '</span>').join('');
  refs.pCards.innerHTML = '<div class="cc-sec">Katzen-Sammlung <span>' + u + ' / ' + CARDS.length + '</span></div>' +
    '<div class="cc-text">Katzenkarten findest du in Haarbällen, bei Mäusen, Goldfischen, auf Expeditionen, in der Spielhalle, in Kartenpäckchen (Reiter „Packs“) und alle 7 Tage im Futternapf. ' +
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
  if (achSel) {
    const b = refs.pAch.querySelector('[data-act="ach"][data-id="' + achSel + '"]');
    if (b) achInfo(achSel, b);
  }
}
let achSel = '';
function achInfo(id, btn) {
  const a = ACH_BY_ID[id];
  const box = document.getElementById('cc-ach-detail');
  if (!a || !box) return;
  achSel = id;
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
    ['Freie Leben', fmt(S.lives)],
    ['Leben insgesamt', fmt(S.livesEarned) + '  (+' + fmt(S.livesEarned * lifeStep() * 100) + ' % Produktion)'],
    ['Bei Wiedergeburt jetzt', '+' + fmt(p) + ' Leben'],
    ['Nächstes Leben ab', fmt(nextNeed) + ' Fischen in dieser Sternenwanderung']
  ];
  setHtml(refs.pkv, kv.map(r => '<div>' + r[0] + '</div><div>' + esc(r[1]) + '</div>').join(''));
  refs.rebirth.disabled = p < 1;
  setText(refs.rebirth, p >= 1 ? '🌟 Wiedergeburt (+' + fmt(p) + ' Leben)' : '🌟 Wiedergeburt – ab ' + fmt(nextNeed) + ' Fischen');
  setText(refs.pleft, fmt(S.lives) + ' Leben frei');
  const sig = PUP.map(u => (S.pUp[u.id] ? 1 : 0)).join('') + numFmt;
  if (sig !== pupSig) {
    pupSig = sig;
    refs.plist.innerHTML = PUP.map(u =>
      '<button class="cc-u' + (S.pUp[u.id] ? ' owned' : '') + '" data-act="buyP" data-id="' + u.id + '"><span class="cc-u-ico">' + u.icon +
      '</span><span class="cc-u-main"><b>' + esc(u.name) + '</b><small>' + esc(u.desc) + '</small></span><span class="cc-u-cost">' +
      (S.pUp[u.id] ? '✓' : '🌟 ' + fmt(u.cost)) + '</span></button>').join('');
  }
  const btns = refs.plist.querySelectorAll('.cc-u');
  for (let k = 0; k < btns.length; k++) btns[k].classList.toggle('no', !S.pUp[PUP[k].id] && S.lives < PUP[k].cost);
  updateStars();
}
function updateStars() {
  const box = refs.stars;
  if (!box) return;
  const visibleStars = S.transcends > 0 || S.starsEarned > 0 || S.livesEarned + pendingLives() >= 20;
  const ps = pendingStars();
  const sig = (visibleStars ? 1 : 0) + '|' + ps + '|' + S.stars + '|' + STAR.map(u => S.sUp[u.id] ? 1 : 0).join('') + '|' + numFmt + '|' + nextStarLives() + '|' + (S.livesEarned + pendingLives());
  if (sig === supSig) return;
  supSig = sig;
  if (!visibleStars) {
    box.innerHTML = '<div class="cc-sec">Sternenwanderung</div><div class="cc-empty">🌠 Ab 20 Leben öffnet sich hier die <b>Sternenwanderung</b> – die zweite, noch mächtigere Wiedergeburt.</div>';
    return;
  }
  const lives = S.livesEarned + pendingLives();
  box.innerHTML = '<div class="cc-sec">Sternenwanderung</div>' +
    '<div class="cc-text">Wenn die neun Leben nicht mehr reichen, geht deine Katze auf <b>Sternenwanderung</b>. Du verlierst Leben und Dauer-Upgrades, startest ganz von vorn – und bekommst <b>Sternenstaub</b>. ' +
    'Jeder Sternenstaub gibt dauerhaft <b>+10 % Produktion</b> und kauft die stärksten Upgrades im Spiel. Erfolge, Karten, Skins und Katzentaler bleiben.</div>' +
    '<div class="cc-kv">' +
      '<div>Sternenstaub frei</div><div>✨ ' + fmt(S.stars) + '</div>' +
      '<div>Sternenstaub insgesamt</div><div>' + fmt(S.starsEarned) + ' (+' + fmt(S.starsEarned * 10) + ' % Produktion)</div>' +
      '<div>Bei Sternenwanderung jetzt</div><div>+' + fmt(ps) + ' Sternenstaub</div>' +
      '<div>Nächster Sternenstaub ab</div><div>' + fmt(nextStarLives()) + ' Leben (jetzt ' + fmt(lives) + ')</div>' +
    '</div>' +
    '<div style="margin-top:12px"><button class="cc-btn star" data-act="transcend"' + (ps < 1 ? ' disabled' : '') + '>🌠 Sternenwanderung' + (ps >= 1 ? ' (+' + fmt(ps) + ' ✨)' : '') + '</button></div>' +
    '<div class="cc-sec">Sternen-Upgrades <span>' + fmt(S.stars) + ' ✨ frei</span></div><div class="cc-upgrades">' +
    STAR.map(u => '<button class="cc-u star' + (S.sUp[u.id] ? ' owned' : (S.stars < u.cost ? ' no' : '')) + '" data-act="buyS" data-id="' + u.id + '"><span class="cc-u-ico">' + u.icon +
      '</span><span class="cc-u-main"><b>' + esc(u.name) + '</b><small>' + esc(u.desc) + '</small></span><span class="cc-u-cost">' + (S.sUp[u.id] ? '✓' : '✨ ' + u.cost) + '</span></button>').join('') +
    '</div>';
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
  const bonus = arcadeDailyLeft();
  refs.arcBtn.classList.toggle('glow', bonus > 0);
  setText(refs.arcBtn, bonus > 0 ? '🕹️ Spielhalle · 2× Taler' : '🕹️ Spielhalle');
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
  setBadge('ward', cosFresh + Object.keys(S.skinNew).length);
  setBadge('packs', PACKS.some(pk => S.coins >= pk.cost) ? 1 : 0);
  setBadge('arcade', arcadeDailyLeft());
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
  if (p === 'arcade') renderArcade(true);
  if (p === 'packs') renderPacks(true);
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
    refs.ticker.textContent = '📰 ' + t.replace(/\{name\}/g, factoryName()).replace(/\{skin\}/g, curSkin().name);
    refs.ticker.classList.remove('fade');
  }, 450);
}

function render() {
  if (!refs.fish) return;
  setText(refs.fish, fmt(S.fish));
  setText(refs.cps, fmtRate(curCps));
  setText(refs.coinv, fmt(S.coins));
  updateBuffs();
  if (tickN % 2 === 0) { updateBuildings(); updateUpgradeAfford(); updateActions(); }
  refs.milk.style.setProperty('--milk', Math.min(34, 8 + milk() * 3.2) + '%');
  if (tickN % 5 === 0) {
    if (activePanel === 'stats') refs.stats.forEach(s => setText(s.v, s.fn()));
    if (activePanel === 'prestige') updatePrestige();
    if (activePanel === 'exp') renderExp(false);
    if (activePanel === 'arcade') renderArcade(false);
    if (activePanel === 'packs') renderPacks(false);
  }
  if (tickN % 10 === 0) updateBadges();
}

/* ================================================================
   SKINS: Bilder, Bühnen-Effekte, Garderobe
   ================================================================ */
const skinImgCache = {};
function skinImg(id) {
  if (skinImgCache[id]) return skinImgCache[id];
  const svg = catSVG(SKIN_BY_ID[id], { anim: false, uid: 'i' + id });
  let url;
  try { url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); }
  catch (e) { url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  return (skinImgCache[id] = url);
}
function rarTag(r) { const R = SRAR_BY_ID[r]; return '<span class="cc-rtag" style="--rc:' + R.color + '">' + R.name + '</span>'; }
function skinSrcText(s) {
  if (s.src === 'pack') return 'Aus Skin-Packs oder in der Werkstatt für 🧶 ' + fmt(SRAR_BY_ID[s.r].craft) + ' herstellbar.';
  if (s.src === 'ms') return '🏅 Meilenstein: ' + s.hint + '.';
  if (s.src === 'egg') return '🥚 Geheimer Skin: ' + s.hint;
  return '';
}

/* ---------- Skin auf der Bühne ---------- */
function applySkin(force) {
  const sk = curSkin();
  if (force || refs.fur._skin !== sk.id) {
    refs.fur._skin = sk.id;
    refs.fur.innerHTML = catSVG(sk, { uid: 'st' + (++skinUid) });
  }
  const fx = sk.fx || {};
  const on = S.opts.fx && !reducedMotion();
  refs.stage.classList.toggle('cc-nofx', !S.opts.fx);
  refs.stage.classList.toggle('ult', !!fx.bg && S.opts.fx);
  refs.ubg.style.background = (fx.bg && S.opts.fx) ? fx.bg : '';
  setHidden(refs.aura, !(fx.aura && on));
  if (fx.aura) refs.aura.style.setProperty('--au', fx.aura);
  setHidden(refs.rays, !(fx.rays && on));
  if (fx.rays) refs.rays.style.setProperty('--ry', fx.rays);
  const orb = (on && fx.orbit) ? fx.orbit : [];
  const osig = orb.join(',');
  if (refs.orbit._s !== osig) {
    refs.orbit._s = osig;
    refs.orbit.innerHTML = orb.map((t, k) => '<i style="--a:' + Math.round(k / orb.length * 360) + 'deg"><b class="pt pt-' + t + '"></b></i>').join('');
  }
  refs.catwrap.style.setProperty('--fxc', fx.color || '#ff9fd6');
  applyAcc();
  setEvo(0, true);
}
function applyAcc() {
  refs.acc.innerHTML = ['neck', 'face', 'hat'].map(sl => (S.cos[sl] && ACC_SVG[S.cos[sl]]) ? ACC_SVG[S.cos[sl]] : '').join('');
}
const PART_MOVE = { star: 'tw', ember: 'up', crystal: 'tw', snow: 'down', smoke: 'up', wisp: 'up', bubble: 'up', bolt: 'flash', cog: 'spin', firefly: 'fly', feather: 'down', rain: 'down', fish: 'up' };
function spawnPart() {
  const fx = curSkin().fx;
  if (!fx || !fx.part || !visible || !S.opts.fx || reducedMotion() || !refs.parts || refs.parts.children.length >= 12) return;
  const sr = refs.stage.getBoundingClientRect(), cr = refs.catwrap.getBoundingClientRect();
  if (!sr.width) return;
  const el = document.createElement('i');
  el.className = 'cc-pt mv-' + (PART_MOVE[fx.part] || 'up');
  el.innerHTML = '<b class="pt pt-' + fx.part + '"></b>';
  el.style.left = (cr.left - sr.left + rnd(-0.1, 1.1) * cr.width) + 'px';
  el.style.top = (cr.top - sr.top + rnd(0.1, 0.95) * cr.height) + 'px';
  el.style.setProperty('--dx', rnd(-40, 40) + 'px');
  el.style.animationDuration = rnd(1.8, 3.4) + 's';
  el.addEventListener('animationend', () => el.remove());
  refs.parts.appendChild(el);
}
function clickFx(x, y) {
  const fx = curSkin().fx;
  if (!fx || !fx.click || !S.opts.fx || reducedMotion() || refs.parts.children.length > 18) return;
  for (let k = 0; k < 3; k++) {
    const el = document.createElement('i');
    el.className = 'cc-pt mv-burst';
    el.innerHTML = '<b class="pt pt-' + fx.click + '"></b>';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.setProperty('--dx', rnd(-70, 70) + 'px');
    el.style.setProperty('--dy', rnd(-110, -20) + 'px');
    el.addEventListener('animationend', () => el.remove());
    refs.parts.appendChild(el);
  }
}
function setEvo(lv, silent) {
  const sk = curSkin();
  if (sk.r !== 'u' || !S.opts.fx) lv = 0;
  if (lv === evoLv) return;
  const up = lv > evoLv;
  evoLv = lv;
  refs.catwrap.classList.toggle('evo1', lv === 1);
  refs.catwrap.classList.toggle('evo2', lv === 2);
  if (up && !silent) {
    S.flags['evo' + lv] = 1;
    refs.stage.classList.remove('evoflash');
    void refs.stage.offsetWidth;
    refs.stage.classList.add('evoflash');
    const r = refs.catwrap.getBoundingClientRect();
    floatAt(r.left + r.width / 2, r.top + r.height * 0.35, lv === 2 ? '✨ WAHRE GESTALT! ✨' : '⚡ VERWANDLUNG! ⚡', true);
    say(pick(Q['evo' + lv]), 2400);
    sfx('evo');
    checkAch();
  }
}

/* ---------- Garderobe (Skins + Accessoires) ---------- */
let wardFilter = 'all';
function skinTile(s, craft) {
  const own = !!S.skins[s.id], on = S.skin === s.id, r = SRAR_BY_ID[s.r];
  const secret = s.src === 'egg' && !own;
  let sub;
  if (craft) sub = '🧶 ' + fmt(r.craft);
  else sub = on ? 'Angezogen' : own ? r.name : (s.src === 'pack' ? r.name : s.src === 'egg' ? 'Geheim' : 'Meilenstein');
  return '<button class="cc-sk' + (own ? '' : ' locked') + (secret ? ' secret' : '') + (on ? ' on' : '') + (s.r === 'u' ? ' ult' : '') +
    (craft && S.wool >= r.craft ? ' can' : '') + '" style="--rc:' + r.color + '" data-act="skin" data-id="' + s.id + '">' +
    (S.skinNew[s.id] ? '<span class="new">NEU</span>' : '') +
    '<img src="' + skinImg(s.id) + '" alt="" draggable="false"><b>' + (secret ? '???' : esc(s.name)) + '</b><small>' + sub + '</small></button>';
}
function renderWard(force) {
  const sig = skinCount() + '|' + S.skin + '|' + Object.keys(S.skinNew).join(',') + '|' + wardFilter + '|' + Object.keys(S.cosU).sort().join(',') + '|' +
    S.cos.hat + S.cos.face + S.cos.neck + '|' + S.wool + '|' + numFmt;
  if (!force && sig === wardSig) return;
  wardSig = sig;
  const sk = curSkin(), r = SRAR_BY_ID[sk.r];
  let h = '<div class="cc-skhero" style="--rc:' + r.color + '"><img src="' + skinImg(sk.id) + '" alt=""><div><small>Aktueller Skin</small><b>' + esc(sk.name) + '</b>' +
    rarTag(sk.r) + '<p>' + esc(sk.d) + '</p></div></div>';
  h += '<div class="cc-bonuslist"><span class="cc-pill">🎨 ' + skinCount() + ' / ' + SKINS.length + ' Skins</span><span class="cc-pill">📈 +' + skinBonusPct() + ' % Produktion</span>' +
    '<span class="cc-pill">🧶 ' + fmt(S.wool) + ' Wollreste</span></div>';
  h += '<div class="cc-text">Neue Skins gibt es in <b>Packs</b>, für Meilensteine und hinter geheimen Easter Eggs. Jeder Skin erhöht dauerhaft die Produktion (gewöhnlich +1 %, selten +2 %, episch +4 %, legendär +8 %, Ultimate +15 %). ' +
    '<b>Ultimate-Skins</b> geben beim Tragen zusätzlich +50 % Klickstärke, verwandeln die Bühne und entwickeln sich bei Combo 25 und 50 weiter!</div>';
  const F = [['all', 'Alle'], ['c', 'Gewöhnlich'], ['r', 'Selten'], ['e', 'Episch'], ['l', 'Legendär'], ['u', 'Ultimate'], ['x', 'Besondere']];
  h += '<div class="cc-chips">' + F.map(f => '<button class="cc-chip' + (wardFilter === f[0] ? ' on' : '') + '" data-act="wfilter" data-v="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>';
  const list = SKINS.filter(s => wardFilter === 'all' || (wardFilter === 'x' ? s.src !== 'pack' : (s.r === wardFilter && s.src === 'pack')));
  h += '<div class="cc-skins">' + list.map(s => skinTile(s)).join('') + '</div>';
  h += '<div class="cc-sec">Accessoires <span>' + COS.filter(c => S.cosU[c.id]).length + ' / ' + COS.length + '</span></div>' +
    '<div class="cc-text">Accessoires passen auf jeden Skin. Du schaltest sie durch Erfolge frei. Tippe ein Teil an, um es an- oder auszuziehen.</div>' +
    COS_SLOTS.map(sl => '<div class="cc-sec">' + sl.name + '</div><div class="cc-wardrobe">' +
      '<button class="cc-w' + (!S.cos[sl.id] ? ' on' : '') + '" data-act="wear" data-slot="' + sl.id + '" data-id=""><span>🚫</span><b>Nichts</b><small>Ganz natürlich</small></button>' +
      COS.filter(c => c.slot === sl.id).map(c => {
        const u = !!S.cosU[c.id], on = S.cos[sl.id] === c.id;
        return '<button class="cc-w' + (on ? ' on' : '') + (u ? '' : ' locked') + '" data-act="wear" data-slot="' + sl.id + '" data-id="' + c.id + '">' +
          '<span>' + (u ? c.icon : '🔒') + '</span><b>' + esc(c.name) + '</b><small>' + (u ? (on ? 'Angezogen' : 'Antippen zum Anziehen') : esc(c.hint)) + '</small></button>';
      }).join('') + '</div>').join('');
  refs.pWard.innerHTML = h;
}
function skinInfo(id) {
  const s = SKIN_BY_ID[id];
  if (!s) return;
  const own = !!S.skins[id], r = SRAR_BY_ID[s.r];
  if (S.skinNew[id]) { delete S.skinNew[id]; wardSig = ''; updateBadges(); }
  const secret = s.src === 'egg' && !own;
  const canCraft = !own && s.src === 'pack';
  let html = '<div class="cc-skprev' + (secret ? ' secret' : '') + (s.r === 'u' ? ' ult' : '') + '" style="--rc:' + r.color + '">' +
    (secret ? '<img src="' + skinImg(id) + '" alt="">' : catSVG(s, { uid: 'pv' + (++skinUid) })) + '</div>' +
    (s.r === 'u' && !secret ? '<div class="cc-evochips"><button class="cc-chip on" data-m="evo0">Normal</button><button class="cc-chip" data-m="evo1">Combo 25</button><button class="cc-chip" data-m="evo2">Combo 50</button></div>' : '') +
    '<h3>' + (secret ? 'Geheimer Skin' : esc(s.name)) + '</h3><p>' + rarTag(s.r) + ' <small>+' + r.bonus + ' % Produktion' + (s.r === 'u' ? ' · +50 % Klicks beim Tragen' : '') + '</small></p>' +
    '<p>' + esc(secret ? s.hint : s.d) + '</p>' + (own ? '' : '<p><small>🔒 Noch nicht in deiner Sammlung. ' + esc(skinSrcText(s)) + '</small></p>');
  let btns = '<button class="cc-btn" data-m="close">Schließen</button>';
  if (own && S.skin !== id) btns += '<button class="cc-btn pink" data-m="wear">Anziehen</button>';
  if (own && S.skin === id) btns += '<button class="cc-btn" disabled>✓ Angezogen</button>';
  if (canCraft) btns += '<button class="cc-btn pink" data-m="craft"' + (S.wool >= r.craft ? '' : ' disabled') + '>🧶 ' + fmt(r.craft) + ' · Herstellen</button>';
  openModal(html + '<div class="row">' + btns + '</div>', act => {
    if (act === 'wear') wearSkin(id);
    if (act === 'craft') craftSkin(id);
    if (/^evo[012]$/.test(act)) {
      const pv = refs.modalBox.querySelector('.cc-skprev');
      if (pv) { pv.classList.toggle('evo1', act === 'evo1'); pv.classList.toggle('evo2', act === 'evo2'); }
      refs.modalBox.querySelectorAll('.cc-evochips .cc-chip').forEach(b => b.classList.toggle('on', b.getAttribute('data-m') === act));
      sfx(act === 'evo0' ? 'tick' : 'evo');
      return 'keep';
    }
  });
}
function wearSkin(id) {
  if (!S.skins[id] || !SKIN_BY_ID[id]) return;
  S.skin = id;
  delete S.skinNew[id];
  applySkin();
  wardSig = '';
  if (activePanel === 'ward') renderWard(true);
  say(pick(SKIN_BY_ID[id].r === 'u' ? Q.skinUlt : Q.skinNew));
  sfx(SKIN_BY_ID[id].r === 'u' ? 'rare' : 'up');
  updateBadges();
  save();
}
function craftSkin(id) {
  const s = SKIN_BY_ID[id];
  if (!s || S.skins[id] || s.src !== 'pack') return;
  const cost = SRAR_BY_ID[s.r].craft;
  if (S.wool < cost) { sfx('no'); return; }
  S.wool -= cost;
  S.skins[id] = 1;
  S.crafted = (S.crafted || 0) + 1;
  skinCache = null;
  sfx('craft');
  note('🧵 Hergestellt: ' + s.name + ' (' + SRAR_BY_ID[s.r].name + ')', 'pink');
  say(pick(Q.craft));
  wardSig = ''; packSig = '';
  checkAch();
  if (activePanel === 'ward') renderWard(true);
  if (activePanel === 'packs') renderPacks(true);
  afterChange();
  save();
  skinInfo(id);
}
function wear(slot, id) {
  if (id && !S.cosU[id]) {
    const c = COS_BY_ID[id];
    if (c) note('🔒 ' + c.name + ': ' + c.hint);
    return;
  }
  S.cos[slot] = (S.cos[slot] === id) ? '' : id;
  applyAcc();
  renderWard(true);
  if (id) say(pick(Q.wear));
  checkAch();
  save();
}

/* ================================================================
   PACKS: Laden, Öffnen, Werkstatt
   ================================================================ */
function oddsTxt(w) {
  let sum = 0;
  SRAR.forEach(r => { sum += w[r.id] || 0; });
  return SRAR.filter(r => (w[r.id] || 0) > 0).map(r => '<span style="color:' + r.color + '">' + r.name + ' ' + loc((w[r.id] || 0) / sum * 100, 0, 1) + ' %</span>').join('');
}
function packCard(pk, cards) {
  const can = S.coins >= pk.cost;
  return '<div class="cc-pack" style="--pc:' + pk.color + '"><div class="cc-pack-art"><span>' + pk.icon + '</span></div><b>' + esc(pk.name) + '</b><small>' + esc(pk.desc) + '</small>' +
    (cards ? '' : '<div class="cc-odds">' + oddsTxt(pk.w) + '</div>') +
    '<button class="cc-btn' + (can ? ' pink' : '') + ' wide" data-act="' + (cards ? 'cardpack' : 'pack') + '" data-id="' + pk.id + '"' + (can ? '' : ' disabled') + '>🪙 ' + fmt(pk.cost) + ' · Öffnen</button></div>';
}
function renderPacks(force) {
  const sig = S.coins + '|' + S.wool + '|' + S.pityL + '|' + S.pityU + '|' + skinCount() + '|' + numFmt;
  if (!force && sig === packSig) return;
  packSig = sig;
  let h = '<div class="cc-wallet"><div>🪙 <b>' + fmt(S.coins) + '</b><small>Katzentaler</small></div><div>🧶 <b>' + fmt(S.wool) + '</b><small>Wollreste</small></div>' +
    '<div>🎨 <b>' + skinCount() + ' / ' + SKINS.length + '</b><small>Skins</small></div></div>';
  h += '<div class="cc-text">Katzentaler verdienst du vor allem in der <b>Spielhalle</b> – außerdem auf Expeditionen, mit Erfolgen, am Futternapf und mit Glück bei Goldfischen, Mäusen und Haarbällen. ' +
    'Doppelte Skins werden zu <b>Wollresten</b>. Daraus stellst du in der Werkstatt jeden Skin selbst her.</div>';
  h += '<div class="cc-sec">Skin-Packs</div><div class="cc-packs">' + PACKS.map(pk => packCard(pk)).join('') + '</div>';
  h += '<div class="cc-pity"><div>💛 Legendär oder besser garantiert spätestens im <b>' + Math.max(1, PITY_L - S.pityL) + '.</b> Samtkissen, Schatztruhe oder Sternenkiste.</div>' +
    '<div>💖 Ultimate garantiert spätestens in der <b>' + Math.max(1, PITY_U - S.pityU) + '.</b> Schatztruhe oder Sternenkiste.</div></div>';
  h += '<div class="cc-sec">Karten</div><div class="cc-packs">' + packCard(CARD_PACK, true) + '</div>';
  const missing = PACK_SKINS.filter(s => !S.skins[s.id]).sort((a, b) => RANK[a.r] - RANK[b.r]);
  h += '<div class="cc-sec">Werkstatt <span>' + (missing.length ? missing.length + ' Skins fehlen noch' : 'Alles gesammelt!') + '</span></div>' +
    '<div class="cc-text">Gewöhnlich 🧶 ' + SRAR[0].craft + ' · Selten 🧶 ' + SRAR[1].craft + ' · Episch 🧶 ' + SRAR[2].craft + ' · Legendär 🧶 ' + SRAR[3].craft + ' · Ultimate 🧶 ' + fmt(SRAR[4].craft) + '</div>' +
    (missing.length ? '<div class="cc-skins">' + missing.map(s => skinTile(s, true)).join('') + '</div>' : '<div class="cc-empty">🎉 Du hast alle Skins aus den Packs!</div>');
  refs.pPacks.innerHTML = h;
}

let packView = null, packTimes = [];
function buyPack(id) {
  const pk = PACK_BY_ID[id];
  if (!pk || packView) return;
  if (S.coins < pk.cost) { sfx('no'); note('🪙 Dafür fehlen dir noch ' + fmt(pk.cost - S.coins) + ' Katzentaler.'); return; }
  S.coins -= pk.cost;
  S.packs++;
  const now = Date.now();
  packTimes = packTimes.filter(t => now - t < 60000);
  packTimes.push(now);
  if (packTimes.length >= 5) S.flags.packRush = 1;
  const items = rollPack(pk).map(sk => {
    const isNew = !S.skins[sk.id];
    let wool = 0;
    if (isNew) { S.skins[sk.id] = 1; S.skinNew[sk.id] = 1; }
    else wool = addWool(SRAR_BY_ID[sk.r].wool);
    return { kind: 'skin', sk: sk, r: sk.r, isNew: isNew, wool: wool };
  });
  skinCache = null;
  save();
  if (visible && Math.random() < 0.5) say(pick(Q.packOpen));
  showPack(pk, items);
}
function buyCardPack() {
  const pk = CARD_PACK;
  if (packView) return;
  if (S.coins < pk.cost) { sfx('no'); note('🪙 Dafür fehlen dir noch ' + fmt(pk.cost - S.coins) + ' Katzentaler.'); return; }
  S.coins -= pk.cost;
  S.cardPacked = (S.cardPacked || 0) + pk.n;
  const items = [];
  for (let k = 0; k < pk.n; k++) {
    const c = rollCard(0.9);
    const lv = S.cards[c.id] || 0;
    const it = { kind: 'card', c: c, r: c.r === 'm' ? 'u' : c.r, isNew: !lv, wool: 0, lv: Math.min(5, lv + 1) };
    if (lv >= 5) it.wool = addWool(RAR_BY_ID[c.r].wool);
    else { S.cards[c.id] = lv + 1; if (!lv) S.cardsNew[c.id] = 1; }
    items.push(it);
  }
  cardCache = null; cardsSig = '';
  save();
  showPack(pk, items);
}
function packItemFront(it) {
  if (it.kind === 'card') {
    const r = RAR_BY_ID[it.c.r];
    return '<div class="ccp-cardart" style="--rc:' + r.color + '"><span class="em">' + it.c.e + '<i>' + it.c.x + '</i></span></div><b>' + esc(it.c.name) + '</b>' +
      '<small style="color:' + r.color + '">' + r.name + ' · ' + stars(it.lv) + '</small>' +
      (it.isNew ? '<em>NEU!</em>' : it.wool ? '<em class="dup">+' + it.wool + ' 🧶</em>' : '<em class="dup">Stufe ' + it.lv + '</em>');
  }
  const r = SRAR_BY_ID[it.sk.r];
  return '<img src="' + skinImg(it.sk.id) + '" alt="" draggable="false"><b>' + esc(it.sk.name) + '</b><small style="color:' + r.color + '">' + r.name + '</small>' +
    (it.isNew ? '<em>NEU!</em>' : '<em class="dup">Doppelt · +' + it.wool + ' 🧶</em>');
}
function showPack(pk, items) {
  let el = document.getElementById('ccx-pack');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ccx-pack';
    el.className = 'ccx ccx-pack';
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-p]');
      if (b) packAct(b.getAttribute('data-p'), b);
    });
  }
  const rc = c => (c.kind === 'card' ? RAR_BY_ID[c.c.r].color : SRAR_BY_ID[c.r].color);
  packView = { pk: pk, items: items, open: false, flipped: 0, el: el };
  el.innerHTML = '<div class="ccp-glowwrap"><div class="ccp-glow" style="--pc:' + pk.color + '"></div></div><div class="ccp-in">' +
    '<div class="ccp-title">' + pk.icon + ' ' + esc(pk.name) + '</div>' +
    '<button class="ccp-box" data-p="open" style="--pc:' + pk.color + '"><span>' + pk.icon + '</span><i></i></button>' +
    '<div class="ccp-hint" id="ccp-hint">Tippen zum Öffnen</div>' +
    '<div class="ccp-cards" id="ccp-cards" hidden>' + items.map((it, k) =>
      '<button class="ccp-card r-' + it.r + '" data-p="flip" data-i="' + k + '" style="--rc:' + rc(it) + ';--d:' + (k * 0.12) + 's">' +
      '<span class="ccp-flip"><span class="ccp-back"><i>🐾</i></span><span class="ccp-front">' + packItemFront(it) + '</span></span></button>').join('') + '</div>' +
    '<div class="ccp-btns" id="ccp-btns"></div></div>';
  el.hidden = false;
  el.classList.remove('ultflash');
  document.documentElement.classList.add('ccx-lock');
  sfx('tick');
}
function packAct(act, btn) {
  const v = packView;
  if (!v) return;
  if (act === 'open' && !v.open) {
    v.open = true;
    const box = v.el.querySelector('.ccp-box');
    box.classList.add('burst');
    sfx('swish');
    setTimeout(() => {
      if (packView !== v) return;
      box.hidden = true;
      setHidden(document.getElementById('ccp-hint'), true);
      setHidden(document.getElementById('ccp-cards'), false);
      document.getElementById('ccp-btns').innerHTML = '<button class="cc-btn" data-p="all">Alle aufdecken</button>';
    }, reducedMotion() ? 0 : 420);
  } else if (act === 'flip') {
    flipPackCard(+btn.getAttribute('data-i'));
  } else if (act === 'all') {
    v.items.forEach((_, k) => setTimeout(() => flipPackCard(k), reducedMotion() ? 0 : k * 260));
  } else if (act === 'again') {
    const pk = v.pk;
    closePack();
    if (pk.id === 'pkc') buyCardPack(); else buyPack(pk.id);
  } else if (act === 'wear') {
    const id = btn.getAttribute('data-id');
    closePack();
    wearSkin(id);
  } else if (act === 'done') closePack();
}
function flipPackCard(k) {
  const v = packView;
  if (!v) return;
  const card = v.el.querySelector('.ccp-card[data-i="' + k + '"]');
  if (!card || card.classList.contains('flipped')) return;
  card.classList.add('flipped');
  v.flipped++;
  const it = v.items[k];
  if (it.r === 'u') {
    sfx('ult');
    v.el.classList.remove('ultflash'); void v.el.offsetWidth; v.el.classList.add('ultflash');
    if (it.kind === 'skin' && visible) setTimeout(() => say(pick(Q.skinUlt)), 600);
  } else if (RANK[it.r] >= 2) sfx('rare');
  else sfx('flip');
  if (v.flipped >= v.items.length) packDone();
}
function packDone() {
  const v = packView;
  const best = v.items.filter(it => it.kind === 'skin' && it.isNew).sort((a, b) => RANK[b.r] - RANK[a.r])[0];
  const wool = v.items.reduce((s, it) => s + it.wool, 0);
  const can = S.coins >= v.pk.cost;
  document.getElementById('ccp-btns').innerHTML =
    (wool ? '<div class="ccp-sum">Doppelte wurden zu <b>' + wool + ' 🧶 Wollresten</b>.</div>' : '') +
    (best ? '<button class="cc-btn pink" data-p="wear" data-id="' + best.sk.id + '">🎨 ' + esc(best.sk.name) + ' anziehen</button>' : '') +
    '<button class="cc-btn' + (can ? ' blue' : '') + '" data-p="again"' + (can ? '' : ' disabled') + '>🔁 Nochmal (🪙 ' + fmt(v.pk.cost) + ')</button>' +
    '<button class="cc-btn" data-p="done">Fertig</button>';
  checkAch();
  wardSig = ''; packSig = ''; cardsSig = '';
  updateBadges();
  if (activePanel === 'packs') renderPacks(true);
  if (activePanel === 'cards') renderCards(true);
  afterChange();
}
function closePack() {
  const v = packView;
  if (!v) return;
  packView = null;
  v.el.hidden = true;
  v.el.innerHTML = '';
  document.documentElement.classList.remove('ccx-lock');
  if (activePanel === 'packs') renderPacks(true);
  if (activePanel === 'ward') renderWard(true);
  save();
}

/* ================================================================
   SPIELHALLE: Übersicht im Reiter
   ================================================================ */
const GAME_IMPL = {};
function arcadeDailyLeft() {
  const today = S.arcDay === dayKey();
  return GAMES.filter(g => gameUnlocked(g) && (!today || !S.arcDayPlayed[g.id])).length;
}
function dailyBonusFor(id) { return S.arcDay !== dayKey() || !S.arcDayPlayed[id]; }
function renderArcade(force) {
  const p = refs.pArcade;
  if (!p) return;
  const sig = arcadePlays() + '|' + Math.floor(S.coins) + '|' + GAMES.map(g => (gameUnlocked(g) ? 1 : 0) + ':' + arcBest(g.id) + ':' + (dailyBonusFor(g.id) ? 1 : 0)).join(',') + '|' +
    numFmt + '|' + (S.up.lp ? 1 : 0) + '|' + recordCap() + '|' + Math.floor(S.tAll / 100);
  if (!force && sig === arcSig) { updateArcadeLive(); return; }
  arcSig = sig;
  let h = '<div class="cc-sec">Spielhalle <span>🪙 ' + fmt(S.coins) + ' Katzentaler</span></div>' +
    '<div class="cc-text">Jede Runde bringt dir <b>Fische</b> (passend zu deiner Produktion), <b>Katzentaler 🪙</b> für Skin-Packs und mit etwas Glück eine <b>Katzenkarte</b>. ' +
    'Neue <b>Rekorde</b> erhöhen dauerhaft deine Produktion – bis zu +' + recordCap() + ' % pro Spiel. Die erste Runde jedes Spiels am Tag bringt <b>doppelte Katzentaler</b>. Dein aktueller Skin spielt mit!</div>' +
    '<div class="cc-bonuslist"><span class="cc-pill">📈 Rekord-Bonus gesamt: +' + loc(arcadeBonusPct(), 0, 1) + ' % Produktion</span><span class="cc-pill">🎮 ' + fmt(arcadePlays()) + ' Runden gespielt</span></div>' +
    '<div class="cc-games">';
  GAMES.forEach(g => {
    const un = gameUnlocked(g);
    h += '<div class="cc-gm' + (un ? '' : ' locked') + '" style="--gc:' + g.color + '"><div class="cc-gm-ico">' + (un ? g.icon : '🔒') + '</div>' +
      '<div class="cc-gm-main"><b>' + esc(g.name) + '</b><small>' + esc(g.desc) + '</small>' +
      (un ? '<div class="cc-gm-meta"><span class="cc-pill">🏆 ' + fmt(arcBest(g.id)) + '</span><span class="cc-pill">📈 +' + loc(recordBonus(g.id), 0, 1) + ' %</span>' +
        '<span class="cc-pill">▶ ' + fmt(arcPlays(g.id)) + '×</span>' + (dailyBonusFor(g.id) ? '<span class="cc-pill hot">2× Taler heute</span>' : '') + '</div>' : '') +
      '</div>' + (un ? '<button class="cc-btn pink" data-act="play" data-g="' + g.id + '">▶ Spielen</button>'
        : '<button class="cc-btn" disabled>ab ' + fmt(g.unlock) + ' 🐟</button>') + '</div>';
  });
  h += '<div class="cc-gm" style="--gc:#ff5a5a"><div class="cc-gm-ico">' + (S.up.lp ? '🔴' : '🔒') + '</div><div class="cc-gm-main"><b>Laserjagd</b>' +
    '<small>Fang den roten Punkt direkt auf der Bühne! ' + (S.up.lp ? 'Rekord: ' + S.laserBest + ' Treffer.' : 'Schalte im Shop das Upgrade „Laserpointer“ frei.') + '</small></div>' +
    (S.up.lp ? '<button class="cc-btn pink" data-act="laser" id="cc-arc-laser">🔴 Los</button>' : '<button class="cc-btn" disabled>🔒</button>') + '</div></div>';
  p.innerHTML = h;
  updateArcadeLive();
}
function updateArcadeLive() {
  const b = document.getElementById('cc-arc-laser');
  if (!b) return;
  const w = laserReadyIn();
  b.disabled = w > 0 || !!laser;
  setText(b, laser ? 'Läuft …' : w > 0 ? '⏳ ' + fmtClock(w / 1000) : '🔴 Los');
}

/* ================================================================
   SPIELHALLE: Vollbild-Rahmen für die Minispiele
   ================================================================ */
let arc = null, arcEl = null, skinSprite = null, skinSpriteId = '';
function skinPal() {
  const sk = curSkin();
  const p = Object.assign({}, SKIN_BASE, sk.p || {});
  const fur = p.grad ? p.grad[0] : p.fur, body = p.grad ? p.grad[Math.min(1, p.grad.length - 1)] : p.body;
  return { fur: fur, body: body, line: p.line, belly: p.belly || fur, ear: p.ear || fur, earIn: p.earIn, tail: p.tail || body, eye: p.eye,
    paw: p.paw || fur, fx: (sk.fx && sk.fx.color) || p.mark || '#ff9fd6', ult: sk.r === 'u' };
}
function getSprite() {
  if (skinSpriteId !== S.skin || !skinSprite) {
    skinSpriteId = S.skin;
    skinSprite = new Image();
    skinSprite.src = skinImg(S.skin);
  }
  return skinSprite;
}
function arcBuild() {
  if (arcEl) return;
  arcEl = document.createElement('div');
  arcEl.className = 'ccx ccg';
  arcEl.id = 'ccg';
  arcEl.hidden = true;
  arcEl.innerHTML = '<div class="ccg-bar"><button class="ccg-btn" data-g="close" aria-label="Schließen">✕</button><div class="ccg-name" id="ccg-name"></div>' +
    '<div class="ccg-hud" id="ccg-hud"></div><button class="ccg-btn" data-g="pause" id="ccg-pause" aria-label="Pause">⏸</button></div>' +
    '<div class="ccg-wrap" id="ccg-wrap"><canvas id="ccg-cv"></canvas><div class="ccg-ov" id="ccg-ov"></div></div>';
  document.body.appendChild(arcEl);
  const cv = document.getElementById('ccg-cv');
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', e => {
    if (!arc || arc.state !== 'play') return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    const p = pos(e);
    arc.ptr = { x0: p.x, y0: p.y, t0: performance.now(), id: e.pointerId, sw: false };
    if (arc.impl.down) arc.impl.down(p.x, p.y);
  });
  cv.addEventListener('pointermove', e => {
    if (!arc || arc.state !== 'play') return;
    const p = pos(e);
    if (arc.impl.move) arc.impl.move(p.x, p.y, !!arc.ptr);
    const q = arc.ptr;
    if (q && !q.sw && q.id === e.pointerId) {
      const dx = p.x - q.x0, dy = p.y - q.y0;
      if (Math.abs(dx) > 26 || Math.abs(dy) > 26) {
        q.sw = true;
        if (arc.impl.swipe) arc.impl.swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      }
    }
  });
  const upH = e => {
    if (!arc) return;
    const q = arc.ptr;
    arc.ptr = null;
    if (arc.state !== 'play' || !q) return;
    const p = pos(e);
    if (arc.impl.up) arc.impl.up(p.x, p.y, !q.sw && performance.now() - q.t0 < 350);
  };
  cv.addEventListener('pointerup', upH);
  cv.addEventListener('pointercancel', upH);
  cv.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  arcEl.addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (b && !b.disabled) arcAct(b.getAttribute('data-g'));
  });
  document.addEventListener('keydown', e => {
    if (!arc) return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); if (arc.state === 'play') arcPause(); else if (arc.state === 'pause') arcResume(); return; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (arc.state === 'play' && arc.impl.key && !e.repeat) arc.impl.key(k, true);
    if ((arc.state === 'intro' || arc.state === 'over') && (k === 'Enter' || k === ' ') && !e.repeat) arcAct('start');
  });
  document.addEventListener('keyup', e => { if (arc && arc.state === 'play' && arc.impl.key) arc.impl.key(e.key, false); });
  window.addEventListener('resize', arcResize);
  document.addEventListener('visibilitychange', () => { if (document.hidden && arc && arc.state === 'play') arcPause(); });
}
function arcResize() {
  if (!arc) return;
  const wrap = document.getElementById('ccg-wrap'), cv = arc.cv;
  const w = Math.max(200, wrap.clientWidth), h = Math.max(200, wrap.clientHeight);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  arc.w = w; arc.h = h; arc.dpr = dpr;
  arc.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (arc.impl && arc.impl.resize) arc.impl.resize(w, h);
}
function openGame(id) {
  const g = GAME_BY_ID[id];
  if (!g || !gameUnlocked(g) || arc || !GAME_IMPL[id]) return;
  arcBuild();
  if (laser) endLaser(true);
  if (goldenEl) removeGolden(false);
  if (cukeEl) removeCuke('silent');
  if (mouseEl) mouseGone('silent');
  const cv = document.getElementById('ccg-cv');
  arc = { g: g, cv: cv, ctx: cv.getContext('2d'), state: 'intro', impl: null, w: 300, h: 500, dpr: 1, ptr: null, raf: 0, lastT: 0, timers: [] };
  arcEl.style.setProperty('--gc', g.color);
  arcEl.hidden = false;
  document.documentElement.classList.add('ccx-lock');
  document.getElementById('ccg-name').textContent = g.icon + ' ' + g.name;
  arcNewImpl();
  arcResize();
  arcIntro();
  arc.raf = requestAnimationFrame(arcLoop);
  if (visible) say(pick(Q.arcadeStart), 2500);
}
function arcNewImpl() {
  const api = {
    get w() { return arc.w; }, get h() { return arc.h; },
    sfx: k => sfx(k),
    vib: ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} },
    pal: skinPal(), img: getSprite(), reduced: reducedMotion(),
    hud: html => setHtml(document.getElementById('ccg-hud'), html),
    over: res => arcEnd(res)
  };
  arc.impl = GAME_IMPL[arc.g.id](api);
  if (arc.impl.resize) arc.impl.resize(arc.w, arc.h);
}
function arcOv(html, clear) {
  const ov = document.getElementById('ccg-ov');
  setHtml(ov, html);
  setHidden(ov, !html);
  ov.classList.toggle('clear', !!clear);
}
function arcIntro() {
  const g = arc.g;
  arc.state = 'intro';
  setHidden(document.getElementById('ccg-pause'), true);
  arc.impl.hudIdle && arc.impl.hudIdle();
  arcOv('<div class="ccg-card"><div class="ccg-big">' + g.icon + '</div><h3>' + esc(g.name) + '</h3><p>' + esc(g.desc) + '</p>' +
    '<p class="ccg-ctrl">🎮 ' + esc(g.ctrl) + '</p>' +
    '<div class="ccg-stats"><span>🏆 Rekord: <b>' + fmt(arcBest(g.id)) + '</b></span><span>📈 +' + loc(recordBonus(g.id), 0, 1) + ' %</span>' +
    (dailyBonusFor(g.id) ? '<span class="hot">🪙 2× Taler heute</span>' : '') + '</div>' +
    '<button class="cc-btn pink ccg-go" data-g="start">▶ Los geht’s!</button></div>');
}
function arcAct(a) {
  if (!arc) return;
  if (a === 'start' && (arc.state === 'intro' || arc.state === 'over')) {
    if (arc.state === 'over') arcNewImpl();
    arcCountdown();
  } else if (a === 'pause') { if (arc.state === 'play') arcPause(); }
  else if (a === 'resume') arcResume();
  else if (a === 'quit') {
    if (arc.state !== 'pause') return;
    const r = arc.impl.result();
    if (!r.why || arc.g.id !== 'match') r.why = 'Runde beendet. Alles, was du gefangen hast, zählt trotzdem!';
    arcEnd(r);
  }
  else if (a === 'close') {
    if (arc.state === 'play') arcPause();
    else if (arc.state === 'pause' || arc.state === 'count') closeGame();
    else closeGame();
  }
}
function arcCountdown() {
  arc.state = 'count';
  setHidden(document.getElementById('ccg-pause'), true);
  let n = 3;
  const step = () => {
    if (!arc || arc.state !== 'count') return;
    if (n > 0) { arcOv('<div class="ccg-count">' + n + '</div>', true); sfx('tick'); n--; arc.timers.push(setTimeout(step, 650)); }
    else { arcOv('<div class="ccg-count go">LOS!</div>', true); sfx('go'); arc.state = 'play'; setHidden(document.getElementById('ccg-pause'), false);
      if (arc.impl.start) arc.impl.start();
      arc.timers.push(setTimeout(() => { if (arc && arc.state === 'play') arcOv(''); }, 500)); }
  };
  step();
}
function arcPause() {
  if (!arc || arc.state !== 'play') return;
  arc.state = 'pause';
  arc.ptr = null;
  if (arc.impl.key) ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].forEach(k => arc.impl.key(k, false));
  arcOv('<div class="ccg-card"><div class="ccg-big">⏸</div><h3>Pause</h3><p>Yuumi wartet geduldig. Na ja, fast geduldig.</p>' +
    '<div class="row"><button class="cc-btn pink" data-g="resume">▶ Weiter</button><button class="cc-btn" data-g="quit">🏁 Runde beenden</button></div></div>');
}
function arcResume() {
  if (!arc || arc.state !== 'pause') return;
  arc.lastT = 0;
  arcCountdown();
}
function arcLoop(t) {
  if (!arc) return;
  arc.raf = requestAnimationFrame(arcLoop);
  const dt = arc.lastT ? Math.min(0.05, Math.max(0, (t - arc.lastT) / 1000)) : 0;
  arc.lastT = t;
  try {
    if (arc.state === 'play' && !document.hidden) arc.impl.update(dt);
    else if (arc.impl.idle) arc.impl.idle(dt);
    arc.impl.draw(arc.ctx);
  } catch (e) {
    if (!arc.err) { arc.err = 1; console.error(e); }
  }
}
function arcEnd(res) {
  if (!arc || arc.state === 'over') return;
  arc.state = 'over';
  arc.ptr = null;
  setHidden(document.getElementById('ccg-pause'), true);
  const g = arc.g;
  res.pts = Math.max(0, Math.floor(res.pts || 0));
  res.fish = Math.max(0, Math.floor(res.fish || 0));
  const rec = arcRec(g.id);
  const prevBest = rec.best;
  rec.plays++;
  rec.fish += res.fish;
  const isRec = res.pts > prevBest && res.pts > 0;
  const bonusBefore = recordBonus(g.id);
  if (isRec) rec.best = res.pts;
  if (S.arcDay !== dayKey()) { S.arcDay = dayKey(); S.arcDayPlayed = {}; }
  const daily = !S.arcDayPlayed[g.id];
  S.arcDayPlayed[g.id] = 1;
  const m = arcadeMult();
  const secs = Math.min(3600, res.fish * 6 + res.pts * 0.6);
  const gain = Math.max(50, Math.max(cpsNoBuff(), clickValue() * 2) * secs * m);
  earn(gain);
  const coins = addCoins((res.pts / 15 + res.fish / 4) * m * (daily ? 2 : 1));
  let card = null;
  if (res.pts >= 400 && Math.random() < Math.min(0.6, 0.18 * dropMult() * (res.pts >= 1000 ? 2.5 : 1))) card = rollCard(res.pts >= 1000 ? 1 : 0.4);
  if (res.flag) S.flags[res.flag] = 1;
  (res.flags || []).forEach(f => { S.flags[f] = 1; });
  const bonusAfter = recordBonus(g.id);
  const quip = pick(GAME_QUIPS[g.id] || ['Gut gespielt!']);
  arcOv('<div class="ccg-card res"><div class="ccg-big">' + (isRec ? '🏆' : g.icon) + '</div><h3>' + (isRec ? 'Neuer Rekord!' : 'Runde vorbei') + '</h3>' +
    '<p class="ccg-quip">' + esc(res.why || quip) + '</p>' +
    '<div class="ccg-score">' + fmt(res.pts) + '<small>Punkte' + (isRec && prevBest ? ' · vorher ' + fmt(prevBest) : !isRec ? ' · Rekord ' + fmt(rec.best) : '') + '</small></div>' +
    (res.extra ? '<p class="ccg-extra">' + res.extra + '</p>' : '') +
    '<div class="ccg-loot"><div>🐟 +' + fmt(gain) + ' Fische</div><div>🪙 +' + fmt(coins) + ' Katzentaler' + (daily ? ' <b>(2× Tagesbonus)</b>' : '') + '</div>' +
    (bonusAfter > bonusBefore ? '<div class="rec">📈 Rekord-Bonus: +' + loc(bonusBefore, 0, 1) + ' % → <b>+' + loc(bonusAfter, 0, 1) + ' %</b> Produktion</div>' : '') +
    (card ? '<div>🃏 Eine Katzenkarte!</div>' : '') + '</div>' +
    '<div class="row"><button class="cc-btn pink" data-g="start">🔁 Nochmal</button><button class="cc-btn" data-g="close">🕹️ Zur Spielhalle</button></div></div>');
  sfx(isRec ? 'record' : 'coin');
  if (card) arc.timers.push(setTimeout(() => grantCard(card, 'in der Spielhalle'), 700));
  if (visible) setTimeout(() => say(pick(isRec ? Q.arcadeRecord : Q.arcadeEnd)), 300);
  arcSig = '';
  checkAch();
  afterChange();
  save();
}
function closeGame() {
  if (!arc) return;
  cancelAnimationFrame(arc.raf);
  arc.timers.forEach(t => clearTimeout(t));
  if (arc.impl && arc.impl.destroy) arc.impl.destroy();
  arc = null;
  arcEl.hidden = true;
  arcOv('');
  document.documentElement.classList.remove('ccx-lock');
  if (activePanel === 'arcade') renderArcade(true);
  updateBadges();
  nextGolden = Math.max(nextGolden, Date.now() + 10000);
}

/* ---------- Zeichenhilfen für die Minispiele ---------- */
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawFishIcon(ctx, x, y, s, col, wob) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (wob === undefined ? 1 : wob), s);
  ctx.fillStyle = col || '#ffb347';
  ctx.beginPath(); ctx.ellipse(0, 0, 1, 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.8, 0); ctx.lineTo(1.5, -0.55); ctx.lineTo(1.5, 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-0.45, -0.12, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1020';
  ctx.beginPath(); ctx.arc(-0.48, -0.12, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// Katze von der Seite (für Parkour) – Farben vom aktuellen Skin
function drawCatSide(ctx, x, y, s, pal, t, pose) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = pal.line;
  const run = pose === 'run' ? Math.sin(t * 18) : 0;
  // Schwanz
  ctx.strokeStyle = pal.line; ctx.lineWidth = 0.22; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-0.45, -0.45); ctx.quadraticCurveTo(-0.95, -0.6 + Math.sin(t * 6) * 0.15, -0.9, -1.05 + Math.sin(t * 6) * 0.1); ctx.stroke();
  ctx.strokeStyle = pal.tail; ctx.lineWidth = 0.15;
  ctx.beginPath(); ctx.moveTo(-0.45, -0.45); ctx.quadraticCurveTo(-0.95, -0.6 + Math.sin(t * 6) * 0.15, -0.9, -1.05 + Math.sin(t * 6) * 0.1); ctx.stroke();
  // Beine
  ctx.fillStyle = pal.paw; ctx.strokeStyle = pal.line; ctx.lineWidth = 0.05;
  const legs = [[-0.35, run], [-0.15, -run], [0.25, -run], [0.42, run]];
  legs.forEach(l => { rr(ctx, l[0] - 0.08, -0.32 + (pose === 'jump' ? -0.08 : Math.max(0, l[1]) * -0.12), 0.16, 0.34, 0.08); ctx.fill(); ctx.stroke(); });
  // Körper
  ctx.fillStyle = pal.body;
  ctx.beginPath(); ctx.ellipse(0, -0.5, 0.62, 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.belly;
  ctx.beginPath(); ctx.ellipse(0.05, -0.38, 0.38, 0.15, 0, 0, Math.PI * 2); ctx.fill();
  // Kopf
  ctx.fillStyle = pal.ear;
  ctx.beginPath(); ctx.moveTo(0.42, -0.95); ctx.lineTo(0.5, -1.35); ctx.lineTo(0.7, -1.05); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0.72, -1.0); ctx.lineTo(0.88, -1.34); ctx.lineTo(0.98, -0.98); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.fur;
  ctx.beginPath(); ctx.ellipse(0.7, -0.82, 0.38, 0.33, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.earIn;
  ctx.beginPath(); ctx.moveTo(0.82, -1.02); ctx.lineTo(0.88, -1.22); ctx.lineTo(0.93, -1.0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.eye;
  ctx.beginPath(); ctx.ellipse(0.86, -0.86, 0.07, 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0.84, -0.89, 0.03, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f08fb8';
  ctx.beginPath(); ctx.arc(1.05, -0.76, 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// Katze von hinten (für Dächer-Sprint)
function drawCatBack(ctx, x, y, s, pal, t, slide, air) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s * (slide ? 0.6 : 1));
  ctx.lineWidth = 0.05; ctx.strokeStyle = pal.line;
  const run = air ? 0 : Math.sin(t * 16);
  // Pfoten
  ctx.fillStyle = pal.paw;
  [-0.28, 0.28].forEach((px, k) => { ctx.beginPath(); ctx.ellipse(px, -0.05 - Math.max(0, (k ? -run : run)) * 0.12, 0.17, 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
  // Schwanz
  ctx.strokeStyle = pal.line; ctx.lineWidth = 0.2; ctx.lineCap = 'round';
  const tw = Math.sin(t * 5) * 0.35;
  ctx.beginPath(); ctx.moveTo(0, -0.35); ctx.quadraticCurveTo(0.4 + tw, -0.6, 0.15 + tw, -1.05); ctx.stroke();
  ctx.strokeStyle = pal.tail; ctx.lineWidth = 0.13;
  ctx.beginPath(); ctx.moveTo(0, -0.35); ctx.quadraticCurveTo(0.4 + tw, -0.6, 0.15 + tw, -1.05); ctx.stroke();
  // Körper
  ctx.strokeStyle = pal.line; ctx.lineWidth = 0.05;
  ctx.fillStyle = pal.body;
  ctx.beginPath(); ctx.ellipse(0, -0.45, 0.45, 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Kopf + Ohren
  ctx.fillStyle = pal.ear;
  ctx.beginPath(); ctx.moveTo(-0.34, -1.05); ctx.lineTo(-0.3, -1.45); ctx.lineTo(-0.08, -1.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0.34, -1.05); ctx.lineTo(0.3, -1.45); ctx.lineTo(0.08, -1.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.fur;
  ctx.beginPath(); ctx.ellipse(0, -1.0, 0.42, 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* ================================================================
   MINISPIEL: Dächer-Sprint (3 Spuren, Pseudo-3D)
   ================================================================ */
GAME_IMPL.run = function (api) {
  const CAMD = 3.2, CAMH = 1.7, FAR = 62, GRAV = 11, JV = 3.75;
  let W = 360, H = 640, F = 600, HOR = 200, LANE = 0.5;
  let t = 0, dist = 0, speed = 11, fish = 0, dead = false, deadT = 0, ended = false, quip = '';
  let lane = 0, px = 0, py = 0, vy = 0, slideT = 0, inv = 0, shake = 0;
  let shield = false, magnet = 0, dbl = 0;
  let objs = [], parts = [], next = 0, rows = 0;
  let city = [];
  const pal = api.pal;

  function resize(w, h) {
    W = w; H = h;
    HOR = H * 0.33;
    F = (H * 0.86 - HOR) * CAMD / CAMH;
    LANE = Math.min(0.3 * W, 140) * CAMD / F;
    makeCity();
  }
  function makeCity() {
    city = [];
    const rr2 = srng(5);
    [0, 1].forEach(layer => {
      let x = -W;
      while (x < W * 2) {
        const w = (30 + rr2() * 60) * (layer ? 1.3 : 1);
        const h = (H * 0.05 + rr2() * H * 0.12) * (layer ? 1.4 : 1);
        const wins = [];
        for (let k = 0; k < 6; k++) wins.push([rr2(), rr2(), rr2() < 0.45]);
        city.push({ layer: layer, x: x, w: w, h: h, wins: wins });
        x += w + rr2() * 8;
      }
    });
  }
  function P(x, y, z) {
    const d = Math.max(0.2, z + CAMD), s = F / d;
    return [W / 2 + (x - px * LANE * 0.45) * s, HOR + (CAMH - y) * s, s];
  }
  function spawnRow(z) {
    rows++;
    const lanes = [-1, 0, 1];
    const two = Math.random() < Math.min(0.6, 0.18 + t / 160);
    const obsL = shuffleArr(lanes.slice()).slice(0, two ? 2 : 1);
    let blocks = 0;
    const here = [];
    obsL.forEach(l => {
      let k = weighted([['pot', 34], ['line', 26 + Math.min(14, t / 5)], ['chim', 26], ['hut', 12], ['bird', 8]], o => o[1])[0];
      if (k === 'chim' || k === 'hut') { if (blocks >= 1) k = 'pot'; else blocks++; }
      const o = { k: k, l: l, z: z, d: k === 'hut' ? 5 : 0.35, ph: Math.random() * 6 };
      objs.push(o); here.push(o);
    });
    const free = lanes.filter(l => !obsL.includes(l));
    const pot = here.find(o => o.k === 'pot' || o.k === 'bird');
    if (pot && Math.random() < 0.45) {
      for (let k = 0; k < 5; k++) objs.push({ k: 'fish', l: pot.l, z: z - 2.2 + k * 1.1, y: 0.22 + Math.sin(k / 4 * Math.PI) * 0.5 });
    } else if (free.length && Math.random() < 0.88) {
      const fl = pick(free), gold = Math.random() < 0.1;
      for (let k = 0; k < 5; k++) objs.push({ k: 'fish', l: fl, z: z + k * 1.35, y: 0.22, gold: gold && k === 2 });
    }
    if (rows % 16 === 0 && rows > 2) objs.push({ k: pick(['mag', 'shield', 'dbl']), l: free.length ? pick(free) : 0, z: z + 3, y: 0.3 });
  }
  function reset() {
    t = 0; dist = 0; speed = 11; fish = 0; dead = false; deadT = 0; ended = false;
    lane = 0; px = 0; py = 0; vy = 0; slideT = 0; inv = 0; shield = false; magnet = 0; dbl = 0;
    objs = []; parts = []; rows = 0;
    [18, 32, 46, 60].forEach(z => spawnRow(z));
    next = 4;
    hud();
  }
  function hud() {
    api.hud('<span>🏃 ' + fmt(Math.floor(dist)) + ' m</span><span>🐟 ' + fish + '</span>' +
      (shield ? '<span>📦</span>' : '') + (magnet > 0 ? '<span>🧲 ' + Math.ceil(magnet) + '</span>' : '') + (dbl > 0 ? '<span>✖️2 ' + Math.ceil(dbl) + '</span>' : ''));
  }
  function burst(x, y, col, n) {
    if (api.reduced) return;
    for (let k = 0; k < n; k++) parts.push({ x: x, y: y, vx: rnd(-120, 120), vy: rnd(-220, -40), life: rnd(0.4, 0.8), c: col, r: rnd(2, 4.5) });
  }
  function collect(o) {
    o.gone = true;
    const p = P(o.l * LANE, o.y || 0.25, Math.max(0, o.z));
    if (o.k === 'fish') {
      const v = (o.gold ? 5 : 1) * (dbl > 0 ? 2 : 1);
      fish += v;
      api.sfx('fish');
      burst(p[0], p[1], o.gold ? '#ffd24a' : '#ffb347', o.gold ? 10 : 4);
    } else {
      api.sfx('power');
      burst(p[0], p[1], '#ff9fd6', 12);
      if (o.k === 'mag') magnet = 9;
      if (o.k === 'shield') shield = true;
      if (o.k === 'dbl') dbl = 10;
    }
  }
  function crash(o) {
    if (shield) {
      shield = false; inv = 1.3; o.gone = true; shake = 0.25;
      api.sfx('hit');
      const p = P(px * LANE, 0.4, 0.2);
      burst(p[0], p[1], '#c9965a', 16);
      return;
    }
    dead = true; shake = 0.45;
    api.sfx('hit'); api.vib(140);
    quip = {
      pot: 'Über einen Blumentopf gestolpert. Die Geranien sind beleidigt.',
      line: 'In die Wäscheleine gelaufen. Jetzt trägt die Katze eine Socke als Hut.',
      chim: 'Gegen einen Schornstein gerannt. Der Schornstein hat gewonnen.',
      hut: 'Direkt in eine Dachgaube. Drinnen saß ein Hund. Schock!',
      bird: 'Eine Taube war im Weg. Sie fand das gar nicht lustig.'
    }[o.k] || '';
  }
  function jump() { if (py <= 0.001 && !dead) { vy = JV; slideT = 0; api.sfx('jump'); } }
  function slide() { if (dead) return; if (py > 0.05) vy = Math.min(vy, -7); slideT = 0.72; api.sfx('swish'); }
  function move(d) { if (dead) return; const nl = clamp(lane + d, -1, 1); if (nl !== lane) { lane = nl; api.sfx('swish'); } }

  function update(dt) {
    if (shake > 0) shake -= dt;
    parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; });
    parts = parts.filter(p => p.life > 0);
    if (dead) {
      deadT += dt;
      if (deadT > 1.1 && !ended) { ended = true; api.over(result()); }
      return;
    }
    t += dt;
    speed = Math.min(28, 11 + t * 0.09);
    const dz = speed * dt;
    dist += dz;
    for (let k = 0; k < objs.length; k++) objs[k].z -= dz;
    objs = objs.filter(o => o.z + (o.d || 0) > -3 && !o.gone);
    next -= dz;
    if (next <= 0) { spawnRow(FAR); next = Math.max(8.5, 15 - t * 0.045) + rnd(0, 3); }
    px += clamp(lane - px, -dt * 9, dt * 9);
    if (py > 0 || vy > 0) { vy -= GRAV * dt; py += vy * dt; if (py <= 0) { py = 0; vy = 0; } }
    if (slideT > 0) slideT -= dt;
    if (inv > 0) inv -= dt;
    if (magnet > 0) magnet -= dt;
    if (dbl > 0) dbl -= dt;
    if (pal.ult && !api.reduced && Math.random() < 0.6) {
      const p = P(px * LANE + rnd(-0.08, 0.08), py + rnd(0.05, 0.35), 0.15);
      parts.push({ x: p[0], y: p[1], vx: rnd(-20, 20), vy: rnd(30, 90), life: 0.5, c: pal.fx, r: rnd(2, 4) });
    }
    for (let k = 0; k < objs.length; k++) {
      const o = objs[k];
      if (o.gone) continue;
      if (o.k === 'fish' || o.k === 'mag' || o.k === 'shield' || o.k === 'dbl') {
        if (o.z > 0.5 || o.z < -0.5) continue;
        const near = Math.abs(o.l - px) < 0.5 && Math.abs((o.y || 0.25) - (py + 0.22)) < 0.42;
        if (near || (magnet > 0 && o.k === 'fish')) collect(o);
        continue;
      }
      if (o.z > 0.22 || o.z + o.d < -0.22) continue;
      if (Math.abs(o.l - px) > 0.55) continue;
      let hit;
      if (o.k === 'pot' || o.k === 'bird') hit = py < 0.27;
      else if (o.k === 'line') hit = slideT <= 0;
      else hit = py < 0.95;
      if (hit && inv <= 0) { crash(o); if (dead) break; }
    }
    if ((t * 10 | 0) % 2 === 0) hud();
  }
  function result() {
    return { pts: Math.floor(dist / 2.5) + fish, fish: fish, why: quip, extra: '🏃 ' + fmt(Math.floor(dist)) + ' m gelaufen · 🐟 ' + fish + ' Fische gefangen',
      flag: (dead && t < 3) ? 'quickFail' : null };
  }

  /* ---------- Zeichnen ---------- */
  function quad(ctx, a, b, c, d, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
  }
  function box(ctx, x, w, h, z, dep, front, top, side) {
    const a = P(x - w / 2, 0, z), b = P(x + w / 2, 0, z), c = P(x + w / 2, h, z), d = P(x - w / 2, h, z);
    const c2 = P(x + w / 2, h, z + dep), d2 = P(x - w / 2, h, z + dep);
    const camX = px * LANE * 0.45;
    if (x - w / 2 > camX) { const a2 = P(x - w / 2, 0, z + dep); quad(ctx, a, a2, d2, d, side); }
    else if (x + w / 2 < camX) { const b2 = P(x + w / 2, 0, z + dep); quad(ctx, b, b2, c2, c, side); }
    quad(ctx, d, c, c2, d2, top);
    quad(ctx, a, b, c, d, front);
    return [a, b, c, d];
  }
  function drawObj(ctx, o) {
    const x = o.l * LANE;
    const fade = clamp((FAR - o.z) / 12, 0, 1);
    ctx.globalAlpha = fade;
    if (o.k === 'pot') {
      const f = box(ctx, x, 0.3, 0.2, o.z, 0.3, '#c8643c', '#a84f2c', '#9a4524');
      const s = P(x, 0.2, o.z + 0.15);
      ctx.fillStyle = '#4fa83a';
      ctx.beginPath(); ctx.arc(s[0], s[1] - s[2] * 0.05, s[2] * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6fa8';
      [[-0.07, -0.1], [0.06, -0.13], [0, -0.17]].forEach(q => { ctx.beginPath(); ctx.arc(s[0] + q[0] * s[2], s[1] + q[1] * s[2], s[2] * 0.035, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(f[3][0], f[3][1], (f[2][0] - f[3][0]), 2);
    } else if (o.k === 'chim') {
      const f = box(ctx, x, 0.4, 0.95, o.z, 0.35, '#b5473a', '#5a2a22', '#8f362c');
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1;
      const hgt = f[0][1] - f[3][1];
      for (let k = 1; k < 6; k++) { const yy = f[3][1] + hgt * k / 6; ctx.beginPath(); ctx.moveTo(f[0][0], yy); ctx.lineTo(f[1][0], yy); ctx.stroke(); }
      const top = P(x, 0.95, o.z);
      ctx.fillStyle = '#3a2a2a'; ctx.fillRect(f[3][0] - 2, f[3][1] - top[2] * 0.06, f[2][0] - f[3][0] + 4, top[2] * 0.06);
      if (!api.reduced) {
        ctx.fillStyle = 'rgba(220,220,230,.35)';
        const ph = (t * 1.2 + o.ph) % 1;
        ctx.beginPath(); ctx.arc(top[0], top[1] - top[2] * (0.15 + ph * 0.4), top[2] * (0.06 + ph * 0.1), 0, Math.PI * 2); ctx.fill();
      }
    } else if (o.k === 'hut') {
      box(ctx, x, 0.46, 0.7, o.z, o.d, '#7a8aa8', '#3a4a6a', '#5a6a88');
      const a = P(x - 0.25, 0.7, o.z), b = P(x + 0.25, 0.7, o.z), c = P(x, 1.0, o.z);
      ctx.fillStyle = '#4a5a7a'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
      const w = P(x, 0.45, o.z);
      ctx.fillStyle = '#ffd86b'; ctx.fillRect(w[0] - w[2] * 0.09, w[1] - w[2] * 0.1, w[2] * 0.18, w[2] * 0.18);
      ctx.fillStyle = '#3a4a6a'; ctx.fillRect(w[0] - 1, w[1] - w[2] * 0.1, 2, w[2] * 0.18);
    } else if (o.k === 'line') {
      const l = P(x - 0.24, 0, o.z), r = P(x + 0.24, 0, o.z), lt = P(x - 0.24, 0.62, o.z), rt = P(x + 0.24, 0.62, o.z);
      ctx.strokeStyle = '#d9cdb8'; ctx.lineWidth = Math.max(2, l[2] * 0.025);
      ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(lt[0], lt[1]); ctx.moveTo(r[0], r[1]); ctx.lineTo(rt[0], rt[1]); ctx.stroke();
      ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = Math.max(1, l[2] * 0.008);
      const m = P(x, 0.56, o.z);
      ctx.beginPath(); ctx.moveTo(lt[0], lt[1]); ctx.quadraticCurveTo(m[0], m[1] + m[2] * 0.04, rt[0], rt[1]); ctx.stroke();
      const cols = ['#ff6fa8', '#4fa3ff', '#ffd24a'];
      [-0.14, 0, 0.14].forEach((q, k) => {
        const p = P(x + q, 0.58, o.z), s = p[2];
        ctx.fillStyle = cols[k];
        if (k === 1) { ctx.beginPath(); ctx.moveTo(p[0] - s * 0.07, p[1]); ctx.lineTo(p[0] + s * 0.07, p[1]); ctx.lineTo(p[0] + s * 0.05, p[1] + s * 0.24); ctx.lineTo(p[0] - s * 0.05, p[1] + s * 0.24); ctx.closePath(); ctx.fill(); }
        else { rr(ctx, p[0] - s * 0.045, p[1], s * 0.09, s * 0.2, s * 0.02); ctx.fill(); }
      });
    } else if (o.k === 'bird') {
      const p = P(x, 0.08, o.z), s = p[2];
      ctx.fillStyle = '#9aa0b0';
      ctx.beginPath(); ctx.ellipse(p[0], p[1] - s * 0.1, s * 0.13, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p[0] + s * 0.09, p[1] - s * 0.2, s * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a7080';
      const fl = Math.sin(t * 14 + o.ph) * 0.06;
      ctx.beginPath(); ctx.ellipse(p[0] - s * 0.02, p[1] - s * (0.13 + fl), s * 0.08, s * 0.035, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb000';
      ctx.beginPath(); ctx.moveTo(p[0] + s * 0.15, p[1] - s * 0.21); ctx.lineTo(p[0] + s * 0.2, p[1] - s * 0.19); ctx.lineTo(p[0] + s * 0.15, p[1] - s * 0.17); ctx.fill();
      ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(p[0] + s * 0.11, p[1] - s * 0.215, s * 0.012, 0, Math.PI * 2); ctx.fill();
    } else if (o.k === 'fish') {
      const p = P(x, (o.y || 0.25) + Math.sin(t * 4 + o.z) * 0.03, o.z);
      drawFishIcon(ctx, p[0], p[1], p[2] * 0.075, o.gold ? '#ffd24a' : '#ff9a3c', Math.cos(t * 5 + o.z));
    } else {
      const p = P(x, 0.32 + Math.sin(t * 4) * 0.04, o.z), s = p[2];
      ctx.fillStyle = 'rgba(255,159,214,.3)';
      ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1840'; ctx.strokeStyle = '#ff9fd6'; ctx.lineWidth = Math.max(1.5, s * 0.015);
      ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (o.k === 'mag') {
        ctx.strokeStyle = '#ff4a5a'; ctx.lineWidth = s * 0.035;
        ctx.beginPath(); ctx.arc(p[0], p[1] - s * 0.01, s * 0.05, Math.PI, 0, true); ctx.stroke();
        ctx.strokeStyle = '#e8e8f0'; ctx.beginPath(); ctx.moveTo(p[0] - s * 0.05, p[1] - s * 0.01); ctx.lineTo(p[0] - s * 0.05, p[1] - s * 0.05); ctx.moveTo(p[0] + s * 0.05, p[1] - s * 0.01); ctx.lineTo(p[0] + s * 0.05, p[1] - s * 0.05); ctx.stroke();
      } else if (o.k === 'shield') {
        ctx.fillStyle = '#c9965a'; ctx.fillRect(p[0] - s * 0.055, p[1] - s * 0.045, s * 0.11, s * 0.09);
        ctx.fillStyle = '#e0b07a'; ctx.fillRect(p[0] - s * 0.055, p[1] - s * 0.045, s * 0.11, s * 0.025);
      } else {
        ctx.fillStyle = '#ffd24a'; ctx.font = '900 ' + Math.round(s * 0.11) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('×2', p[0], p[1] + 1);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawPlayer(ctx) {
    const g = P(px * LANE, 0, 0), p = P(px * LANE, py, 0);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(g[0], g[1], g[2] * 0.17 * (1 - Math.min(0.5, py)), g[2] * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    if (inv > 0 && Math.floor(inv * 12) % 2) return;
    ctx.save();
    if (dead) { ctx.translate(p[0], p[1] - deadT * 140); ctx.rotate(deadT * 7); ctx.translate(-p[0], -p[1]); }
    drawCatBack(ctx, p[0], p[1], p[2] * 0.345, pal, t, slideT > 0, py > 0.01);
    ctx.restore();
    if (shield) {
      ctx.strokeStyle = 'rgba(201,150,90,.9)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.ellipse(p[0], p[1] - p[2] * 0.25, p[2] * 0.24, p[2] * 0.3, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (magnet > 0) {
      ctx.strokeStyle = 'rgba(255,74,90,' + (0.35 + Math.sin(t * 10) * 0.2) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p[0], p[1] - p[2] * 0.25, p[2] * 0.36, 0, Math.PI * 2); ctx.stroke();
    }
  }
  function draw(ctx) {
    ctx.save();
    if (shake > 0 && !api.reduced) ctx.translate(rnd(-6, 6) * shake * 2, rnd(-6, 6) * shake * 2);
    const n = clamp(dist / 1600, 0, 1);
    const sky = ctx.createLinearGradient(0, 0, 0, HOR);
    sky.addColorStop(0, n < 0.5 ? '#2a1b5a' : '#0c0a24');
    sky.addColorStop(0.7, n < 0.5 ? '#8a4a8a' : '#2a1a4a');
    sky.addColorStop(1, n < 0.5 ? '#ffa36b' : '#5a2a5a');
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, HOR + 12);
    if (n > 0.3) {
      ctx.fillStyle = 'rgba(255,255,255,' + (n - 0.3) + ')';
      for (let k = 0; k < 40; k++) { const sx = (k * 97.3) % W, sy = (k * 53.7) % (HOR * 0.8); ctx.fillRect(sx, sy, 1.6, 1.6); }
    }
    ctx.fillStyle = '#fff3c8';
    ctx.beginPath(); ctx.arc(W * 0.78 - px * 6, HOR * 0.3, Math.min(W, H) * 0.05, 0, Math.PI * 2); ctx.fill();
    // Stadt am Horizont
    const camX = px * LANE * 0.45;
    city.forEach(b => {
      const off = -camX * (b.layer ? 60 : 30);
      const x = b.x + off, y = HOR - b.h;
      ctx.fillStyle = b.layer ? '#24183c' : '#3a2a58';
      ctx.fillRect(x, y, b.w, b.h + 2);
      b.wins.forEach(wn => { if (wn[2]) { ctx.fillStyle = 'rgba(255,214,120,.75)'; ctx.fillRect(x + wn[0] * (b.w - 6) + 2, y + wn[1] * (b.h - 8) + 3, 3, 4); } });
    });
    const gnd = ctx.createLinearGradient(0, HOR, 0, H);
    gnd.addColorStop(0, '#1a1030'); gnd.addColorStop(1, '#0a0614');
    ctx.fillStyle = gnd; ctx.fillRect(-10, HOR, W + 20, H - HOR + 10);
    // Dach
    const L = LANE * 1.55;
    const zs = -2.4;
    quad(ctx, P(-L, 0, zs), P(L, 0, zs), P(L, 0, FAR), P(-L, 0, FAR), '#3a3550');
    const off = dist % 2;
    for (let z = -off - 2; z < FAR; z += 2) {
      const z0 = Math.max(zs, z), z1 = Math.min(FAR, z + 1);
      if (z1 <= z0) continue;
      quad(ctx, P(-L, 0, z0), P(L, 0, z0), P(L, 0, z1), P(-L, 0, z1), '#4a4466');
    }
    ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 2;
    [-0.5, 0.5].forEach(l => { const a = P(l * LANE, 0, zs), b = P(l * LANE, 0, FAR); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    [-1, 1].forEach(sd => {
      const a = P(sd * L, 0, zs), b = P(sd * L, 0, FAR), c = P(sd * L, 0.06, FAR), d = P(sd * L, 0.06, zs);
      quad(ctx, a, b, c, d, '#8a8aa8');
    });
    // Objekte (hinten nach vorn) mit der Katze dazwischen
    const list = objs.filter(o => !o.gone && o.z < FAR + 1).sort((a, b) => b.z - a.z);
    let drawn = false;
    for (let k = 0; k < list.length; k++) {
      if (!drawn && list[k].z < 0) { drawPlayer(ctx); drawn = true; }
      drawObj(ctx, list[k]);
    }
    if (!drawn) drawPlayer(ctx);
    parts.forEach(p => { ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  reset();
  return {
    resize: resize, update: update, draw: draw, result: result,
    idle: dt => { t += dt * 0.3; },
    swipe: d => { if (d === 'left') move(-1); else if (d === 'right') move(1); else if (d === 'up') jump(); else slide(); },
    up: (x, y, tap) => { if (!tap) return; if (x < W * 0.33) move(-1); else if (x > W * 0.67) move(1); else jump(); },
    key: (k, down) => {
      if (!down) return;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') move(-1);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') move(1);
      else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') jump();
      else if (k === 'ArrowDown' || k === 's' || k === 'S') slide();
    }
  };
};

/* ================================================================
   MINISPIEL: Fisch-Match (Drei gewinnt)
   ================================================================ */
const MATCH_COLS = ['#3d8bff', '#ff9a3c', '#ff5fa2', '#4fcf6a', '#9b6bff', '#ffd24a'];
const MATCH_STARS = [3000, 5500, 8500];
function matchSprite(type, size) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.max(8, Math.round(size));
  const g = c.getContext('2d');
  const s = c.width;
  g.save();
  g.scale(s / 100, s / 100);
  const col = MATCH_COLS[type];
  const grd = g.createLinearGradient(0, 0, 0, 100);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.08, col); grd.addColorStop(1, shade(col, -0.35));
  rr(g, 6, 6, 88, 88, 24);
  g.fillStyle = grd; g.fill();
  g.lineWidth = 4; g.strokeStyle = shade(col, -0.5); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.28)';
  rr(g, 14, 12, 72, 26, 13); g.fill();
  g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff';
  if (type === 0) { drawFishIcon(g, 46, 54, 20, '#ffffff'); }
  else if (type === 1) {
    g.beginPath(); g.ellipse(50, 62, 15, 12, 0, 0, Math.PI * 2); g.fill();
    [[31, 44], [43, 35], [57, 35], [69, 44]].forEach(q => { g.beginPath(); g.ellipse(q[0], q[1], 6.5, 8, 0, 0, Math.PI * 2); g.fill(); });
  } else if (type === 2) {
    g.beginPath(); g.moveTo(50, 76); g.bezierCurveTo(18, 54, 24, 26, 42, 30); g.bezierCurveTo(47, 31, 50, 36, 50, 40);
    g.bezierCurveTo(50, 36, 53, 31, 58, 30); g.bezierCurveTo(76, 26, 82, 54, 50, 76); g.fill();
  } else if (type === 3) {
    g.beginPath(); g.arc(50, 54, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#bff0a0'; g.beginPath(); g.arc(50, 54, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3f8a2a';
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.ellipse(50 + Math.cos(a) * 9, 54 + Math.sin(a) * 9, 2.5, 4, a, 0, Math.PI * 2); g.fill(); }
  } else if (type === 4) {
    g.beginPath(); g.arc(50, 54, 24, 0, Math.PI * 2); g.fill();
    g.strokeStyle = shade(col, -0.2); g.lineWidth = 3.5;
    g.beginPath(); g.arc(50, 54, 24, 0, Math.PI * 2); g.clip();
    [[-20, 0.4], [-6, 0.6], [8, 0.8]].forEach(q => { g.beginPath(); g.arc(50 + q[0], 30, 34, q[1], q[1] + 1.6); g.stroke(); });
  } else {
    let d = '';
    g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 11 : 26; g[k ? 'lineTo' : 'moveTo'](50 + Math.cos(a) * r, 55 + Math.sin(a) * r); }
    g.closePath(); g.fill();
  }
  g.restore();
  return c;
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
}

GAME_IMPL.match = function (api) {
  const N = 8, TYPES = 6, MOVES = 25;
  let W = 360, H = 640, cell = 40, ox = 0, oy = 0, sprites = [], spriteSize = 0;
  let grid = [], phase = 'fall', timer = 0, sel = null, swapPair = null, lastCell = null, grab = false;
  let score = 0, moves = MOVES, fish = 0, cascade = 0, maxCascade = 0, ended = false, endT = 0, t = 0;
  let parts = [], floats = [], beams = [], idleT = 0, hint = null, finale = false, pending = [], specialsMade = 0;

  function tile(ty, sp) { return { t: ty, s: sp || '', x: 0, y: 0, vy: 0, pop: 0, bump: 0 }; }
  function at(r, c) { return (r >= 0 && r < N && c >= 0 && c < N) ? grid[r][c] : null; }
  function same(a, b) { return a && b && a.t >= 0 && a.t === b.t; }
  function fresh() {
    grid = [];
    for (let r = 0; r < N; r++) {
      grid.push([]);
      for (let c = 0; c < N; c++) {
        let ty, guard = 0;
        do { ty = Math.floor(Math.random() * TYPES); guard++; }
        while (guard < 30 && ((c >= 2 && grid[r][c - 1].t === ty && grid[r][c - 2].t === ty) || (r >= 2 && grid[r - 1][c].t === ty && grid[r - 2][c].t === ty)));
        const tl = tile(ty);
        tl.x = c; tl.y = r - N - 1 - Math.random() * 2;
        grid[r].push(tl);
      }
    }
    if (!findMove()) fresh();
  }
  function runs() {
    const out = [];
    for (let r = 0; r < N; r++) {
      let c = 0;
      while (c < N) {
        let e = c + 1;
        while (e < N && same(grid[r][c], grid[r][e])) e++;
        if (e - c >= 3) { const cells = []; for (let k = c; k < e; k++) cells.push([r, k]); out.push({ d: 'h', t: grid[r][c].t, cells: cells }); }
        c = e;
      }
    }
    for (let c = 0; c < N; c++) {
      let r = 0;
      while (r < N) {
        let e = r + 1;
        while (e < N && same(grid[r][c], grid[e][c])) e++;
        if (e - r >= 3) { const cells = []; for (let k = r; k < e; k++) cells.push([k, c]); out.push({ d: 'v', t: grid[r][c].t, cells: cells }); }
        r = e;
      }
    }
    return out;
  }
  function swapCells(a, b) { const tmp = grid[a[0]][a[1]]; grid[a[0]][a[1]] = grid[b[0]][b[1]]; grid[b[0]][b[1]] = tmp; }
  function findMove() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const a = grid[r][c];
      if (a && a.s === 'c') return [[r, c], c + 1 < N ? [r, c + 1] : [r, c - 1]];
      for (const d of [[0, 1], [1, 0]]) {
        const r2 = r + d[0], c2 = c + d[1];
        if (r2 >= N || c2 >= N) continue;
        const b = grid[r2][c2];
        if (a && b && a.s && b.s) return [[r, c], [r2, c2]];
        swapCells([r, c], [r2, c2]);
        const ok = runs().length > 0;
        swapCells([r, c], [r2, c2]);
        if (ok) return [[r, c], [r2, c2]];
      }
    }
    return null;
  }
  function shuffleBoard() {
    let guard = 0;
    do {
      const list = [];
      grid.forEach(row => row.forEach(tl => { if (tl && !tl.s) list.push(tl.t); }));
      shuffleArr(list);
      let k = 0;
      grid.forEach(row => row.forEach(tl => { if (tl && !tl.s) tl.t = list[k++]; }));
      guard++;
    } while (guard < 40 && (runs().length || !findMove()));
    if (runs().length || !findMove()) grid.forEach(row => row.forEach(tl => { if (tl && !tl.s) tl.t = Math.floor(Math.random() * TYPES); }));
    floats.push({ x: W / 2, y: oy + cell * 4, txt: 'Neu gemischt!', life: 1.2, big: true });
    api.sfx('swish');
  }
  function addFloat(r, c, txt, big) { floats.push({ x: ox + (c + 0.5) * cell, y: oy + (r + 0.5) * cell, txt: txt, life: 1, big: big }); }
  function burst(r, c, col, n) {
    if (api.reduced) return;
    const x = ox + (c + 0.5) * cell, y = oy + (r + 0.5) * cell;
    for (let k = 0; k < n; k++) parts.push({ x: x, y: y, vx: rnd(-160, 160), vy: rnd(-200, 60), life: rnd(0.35, 0.7), c: col, r: rnd(2, 4.5) });
  }
  // Treffer sammeln, Spezialsteine auslösen
  function clearSet(set, colorFor) {
    const q = Array.from(set);
    const done = new Set();
    while (q.length) {
      const key = q.pop();
      if (done.has(key)) continue;
      done.add(key);
      const r = +key.split(',')[0], c = +key.split(',')[1];
      const tl = grid[r][c];
      if (!tl || !tl.s) continue;
      const add = [];
      if (tl.s === 'h') { for (let k = 0; k < N; k++) add.push([r, k]); beams.push({ d: 'h', r: r, c: c, life: 0.35 }); score += 100; api.sfx('zap'); }
      else if (tl.s === 'v') { for (let k = 0; k < N; k++) add.push([k, c]); beams.push({ d: 'v', r: r, c: c, life: 0.35 }); score += 100; api.sfx('zap'); }
      else if (tl.s === 'b') { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) add.push([r + a, c + b]); beams.push({ d: 'b', r: r, c: c, life: 0.4 }); score += 150; api.sfx('boing'); }
      else if (tl.s === 'c') {
        let ty = (colorFor && colorFor[key] !== undefined) ? colorFor[key] : -1;
        if (ty === -2) { for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) add.push([a, b]); }
        else {
          if (ty < 0) { const cand = []; grid.forEach(row => row.forEach(x => { if (x && x.t >= 0) cand.push(x.t); })); ty = cand.length ? pick(cand) : 0; }
          for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (grid[a][b] && grid[a][b].t === ty) add.push([a, b]);
        }
        beams.push({ d: 'c', r: r, c: c, life: 0.5 }); score += 300; api.sfx('rare');
      }
      add.forEach(p => { if (p[0] >= 0 && p[0] < N && p[1] >= 0 && p[1] < N && grid[p[0]][p[1]]) { const k2 = p[0] + ',' + p[1]; if (!set.has(k2)) { set.add(k2); q.push(k2); } } });
    }
  }
  function startPop(set, creates) {
    let n = 0, sumR = 0, sumC = 0;
    set.forEach(key => {
      const r = +key.split(',')[0], c = +key.split(',')[1];
      const tl = grid[r][c];
      if (!tl) return;
      tl.pop = 0.0001;
      if (tl.t === 0) fish++;
      burst(r, c, tl.t >= 0 ? MATCH_COLS[tl.t] : '#ffd24a', 3);
      n++; sumR += r; sumC += c;
    });
    const mult = cascade + 1;
    const pts = n * 15 * mult;
    score += pts;
    if (n) addFloat(sumR / n, sumC / n, '+' + pts, mult > 1);
    if (cascade >= 1 && n) floats.push({ x: W / 2, y: oy - cell * 0.2, txt: ['', 'Super!', 'Toll!', 'Wahnsinn!', 'Miauwahnsinn!', 'FISCHFEST!'][Math.min(5, cascade)], life: 1, big: true });
    pending = creates || [];
    phase = 'pop'; timer = 0.2;
    api.sfx('pop');
  }
  function resolve() {
    const rs = runs();
    if (!rs.length) return false;
    const set = new Set();
    const count = {};
    rs.forEach(rn => rn.cells.forEach(p => { const k = p[0] + ',' + p[1]; set.add(k); count[k] = (count[k] || 0) + 1; }));
    const creates = [];
    const used = new Set();
    rs.forEach(rn => {
      const len = rn.cells.length;
      const inter = rn.cells.find(p => count[p[0] + ',' + p[1]] > 1);
      let sp = '';
      if (len >= 5) sp = 'c';
      else if (inter) sp = 'b';
      else if (len === 4) sp = rn.d === 'h' ? 'v' : 'h';
      if (!sp) return;
      let pos = inter || (lastCell && rn.cells.find(p => p[0] === lastCell[0] && p[1] === lastCell[1])) || rn.cells[Math.floor(len / 2)];
      const key = pos[0] + ',' + pos[1];
      if (used.has(key)) return;
      used.add(key);
      creates.push({ r: pos[0], c: pos[1], s: sp, t: sp === 'c' ? -1 : rn.t });
    });
    clearSet(set);
    creates.forEach(cr => { specialsMade++; score += 50; });
    startPop(set, creates);
    return true;
  }
  function afterPop() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] && grid[r][c].pop > 0) grid[r][c] = null;
    pending.forEach(cr => { const tl = tile(cr.t, cr.s); tl.x = cr.c; tl.y = cr.r; tl.bump = 0.3; grid[cr.r][cr.c] = tl; });
    pending = [];
    for (let c = 0; c < N; c++) {
      let write = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        if (grid[r][c]) { const tl = grid[r][c]; grid[r][c] = null; grid[write][c] = tl; write--; }
      }
      let spawnY = -1;
      for (let r = write; r >= 0; r--) {
        const tl = tile(Math.floor(Math.random() * TYPES));
        tl.x = c; tl.y = spawnY--;
        grid[r][c] = tl;
      }
    }
    phase = 'fall';
  }
  function settled() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const tl = grid[r][c]; if (tl && (Math.abs(tl.y - r) > 0.001 || Math.abs(tl.x - c) > 0.001)) return false; }
    return true;
  }
  function trySwap(a, b) {
    if (phase !== 'idle' || ended || moves <= 0) return;
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
    const A = at(a[0], a[1]), B = at(b[0], b[1]);
    if (!A || !B) return;
    sel = null; hint = null; idleT = 0;
    swapPair = [a, b];
    swapCells(a, b);
    phase = 'swap'; timer = 0.16;
    lastCell = b;
    api.sfx('swish');
  }
  function afterSwap() {
    const a = swapPair[0], b = swapPair[1];
    const A = grid[a[0]][a[1]], B = grid[b[0]][b[1]];
    cascade = 0;
    if (A.s === 'c' || B.s === 'c') {
      moves--;
      const set = new Set([a[0] + ',' + a[1], b[0] + ',' + b[1]]);
      const colorFor = {};
      if (A.s === 'c' && B.s === 'c') { colorFor[a[0] + ',' + a[1]] = -2; }
      else if (A.s === 'c') colorFor[a[0] + ',' + a[1]] = B.t;
      else colorFor[b[0] + ',' + b[1]] = A.t;
      clearSet(set, colorFor);
      startPop(set, []);
      return;
    }
    if (A.s && B.s) {
      moves--;
      const set = new Set([a[0] + ',' + a[1], b[0] + ',' + b[1]]);
      clearSet(set);
      startPop(set, []);
      return;
    }
    if (runs().length) { moves--; resolve(); return; }
    swapCells(a, b);
    phase = 'back'; timer = 0.16;
    api.sfx('no');
  }
  function settle() {
    cascade++;
    if (resolve()) { maxCascade = Math.max(maxCascade, cascade); return; }
    cascade = 0;
    lastCell = null;
    if (moves <= 0) {
      const sp = [];
      grid.forEach((row, r) => row.forEach((tl, c) => { if (tl && tl.s) sp.push(r + ',' + c); }));
      if (sp.length && !finale) {
        finale = true;
        floats.push({ x: W / 2, y: oy + cell * 4, txt: 'Finale!', life: 1.2, big: true });
        const set = new Set(sp);
        clearSet(set);
        startPop(set, []);
        return;
      }
      ended = true; endT = 0; phase = 'end';
      api.sfx(score >= MATCH_STARS[2] ? 'record' : 'coin');
      return;
    }
    if (!findMove()) shuffleBoard();
    phase = 'idle';
  }
  function cellAt(x, y) {
    const c = Math.floor((x - ox) / cell), r = Math.floor((y - oy) / cell);
    return (r >= 0 && r < N && c >= 0 && c < N) ? [r, c] : null;
  }
  function starsFor(s) { return s >= MATCH_STARS[2] ? 3 : s >= MATCH_STARS[1] ? 2 : s >= MATCH_STARS[0] ? 1 : 0; }
  function hud() { api.hud('<span>⭐ ' + fmt(score) + '</span><span>👆 ' + moves + '</span><span>🐟 ' + fish + '</span>'); }

  function update(dt) {
    t += dt;
    const swapping = phase === 'swap' || phase === 'back';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const tl = grid[r][c];
      if (!tl) continue;
      if (tl.x !== c) tl.x += clamp(c - tl.x, -dt / 0.16, dt / 0.16);
      if (tl.y < r) {
        if (swapping) tl.y = Math.min(r, tl.y + dt / 0.16);
        else { tl.vy += 46 * dt; tl.y = Math.min(r, tl.y + tl.vy * dt); if (tl.y >= r) { tl.vy = 0; tl.bump = 0.12; } }
      } else if (tl.y > r) tl.y = Math.max(r, tl.y - dt / 0.16);
      if (tl.pop > 0) tl.pop = Math.min(1, tl.pop + dt / 0.2);
      if (tl.bump > 0) tl.bump = Math.max(0, tl.bump - dt);
    }
    parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; });
    parts = parts.filter(p => p.life > 0);
    floats.forEach(f => { f.life -= dt; f.y -= 40 * dt; });
    floats = floats.filter(f => f.life > 0);
    beams.forEach(b => { b.life -= dt; });
    beams = beams.filter(b => b.life > 0);
    if (phase === 'swap' || phase === 'back' || phase === 'pop') {
      timer -= dt;
      if (timer <= 0) {
        if (phase === 'swap') afterSwap();
        else if (phase === 'back') phase = 'idle';
        else afterPop();
      }
    } else if (phase === 'fall') {
      if (settled()) settle();
    } else if (phase === 'idle') {
      idleT += dt;
      if (idleT > 6 && !hint) hint = findMove();
    } else if (phase === 'end') {
      endT += dt;
      if (endT > 1.2 && ended !== 'done') { ended = 'done'; api.over(result()); }
    }
    hud();
  }
  function result() {
    const st = starsFor(score);
    const flags = [];
    if (st >= 3) flags.push('match3');
    if (maxCascade >= 5) flags.push('cascade5');
    return { pts: Math.floor(score / 8.5), fish: fish, flags: flags,
      why: st >= 3 ? 'Drei Sterne! Die Fische applaudieren mit den Flossen.' : st === 2 ? 'Zwei Sterne – ganz schön sortiert!' : st === 1 ? 'Ein Stern. Die Fische sind noch etwas unordentlich.' : '',
      extra: '⭐ ' + fmt(score) + ' Punkte im Spiel · ' + '★'.repeat(st) + '☆'.repeat(3 - st) + ' · längste Kette: ' + maxCascade };
  }
  function resize(w, h) {
    W = w; H = h;
    const size = Math.min(W - 16, (H - 70) * 0.98, 520);
    cell = size / N;
    ox = (W - size) / 2;
    oy = Math.max(58, (H - size) / 2 + 20);
    const want = Math.round(cell * Math.min(2, window.devicePixelRatio || 1));
    if (want !== spriteSize) { spriteSize = want; sprites = []; for (let k = 0; k < TYPES; k++) sprites.push(matchSprite(k, want)); }
  }
  function drawTile(ctx, tl) {
    const x = ox + tl.x * cell, y = oy + tl.y * cell;
    if (y < oy - cell) return;
    let sc = 1 - tl.pop + (tl.bump > 0 ? Math.sin(tl.bump / 0.3 * Math.PI) * 0.08 : 0);
    if (sc <= 0.01) return;
    const pad = cell * 0.04;
    ctx.save();
    ctx.translate(x + cell / 2, y + cell / 2);
    ctx.scale(sc, sc);
    if (tl.s === 'c') {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 0.48);
      g.addColorStop(0, '#fff7c0'); g.addColorStop(0.6, '#ffc93a'); g.addColorStop(1, '#c98a00');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, cell * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3;
      for (let k = 0; k < 6; k++) { ctx.strokeStyle = MATCH_COLS[k]; ctx.beginPath(); ctx.arc(0, 0, cell * 0.44, (k + t * 2) * Math.PI / 3, (k + 1 + t * 2) * Math.PI / 3); ctx.stroke(); }
      drawFishIcon(ctx, -cell * 0.03, 0, cell * 0.2, '#ffffff', Math.cos(t * 4));
    } else {
      ctx.drawImage(sprites[tl.t], -cell / 2 + pad, -cell / 2 + pad, cell - pad * 2, cell - pad * 2);
      if (tl.s === 'h' || tl.s === 'v') {
        ctx.save();
        if (tl.s === 'v') ctx.rotate(Math.PI / 2);
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        [-0.2, 0, 0.2].forEach(o => ctx.fillRect(-cell * 0.36, o * cell - cell * 0.035, cell * 0.72, cell * 0.07));
        ctx.restore();
      } else if (tl.s === 'b') {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 + Math.sin(t * 6) * 0.3) + ')';
        ctx.lineWidth = 3;
        rr(ctx, -cell * 0.42, -cell * 0.42, cell * 0.84, cell * 0.84, cell * 0.22); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.arc(0, 0, cell * 0.12, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  function draw(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a3a6a'); bg.addColorStop(1, '#051a33');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    for (let k = 0; k < 14; k++) { const bx = (k * 73.1) % W, by = H - ((t * 30 + k * 97) % (H + 40)); ctx.beginPath(); ctx.arc(bx, by, 3 + (k % 4), 0, Math.PI * 2); ctx.fill(); }
    // Sterne-Leiste
    const bw = cell * N, by = oy - 34;
    rr(ctx, ox, by, bw, 12, 6); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
    const fill = clamp(score / MATCH_STARS[2], 0, 1);
    if (fill > 0) { rr(ctx, ox, by, Math.max(12, bw * fill), 12, 6); ctx.fillStyle = '#ffd24a'; ctx.fill(); }
    MATCH_STARS.forEach((s, k) => {
      const sx = ox + bw * s / MATCH_STARS[2] - (k === 2 ? 10 : 0);
      ctx.fillStyle = score >= s ? '#ffd24a' : 'rgba(255,255,255,.35)';
      ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', sx, by + 6);
    });
    // Brett
    rr(ctx, ox - 6, oy - 6, cell * N + 12, cell * N + 12, 16);
    ctx.fillStyle = 'rgba(0,10,30,.55)'; ctx.fill();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.09)';
      ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 6, oy - 4, cell * N + 12, cell * N + 10); ctx.clip();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c]) drawTile(ctx, grid[r][c]);
    ctx.restore();
    if (sel) {
      ctx.strokeStyle = grab ? '#ffd24a' : '#ffffff'; ctx.lineWidth = grab ? 4 : 3;
      rr(ctx, ox + sel[1] * cell + 2, oy + sel[0] * cell + 2, cell - 4, cell - 4, cell * 0.22); ctx.stroke();
    }
    if (hint && phase === 'idle') {
      ctx.strokeStyle = 'rgba(255,210,74,' + (0.4 + Math.sin(t * 8) * 0.4) + ')'; ctx.lineWidth = 3;
      hint.forEach(p => { rr(ctx, ox + p[1] * cell + 3, oy + p[0] * cell + 3, cell - 6, cell - 6, cell * 0.2); ctx.stroke(); });
    }
    beams.forEach(b => {
      const a = clamp(b.life / 0.35, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.6) + ')';
      if (b.d === 'h') ctx.fillRect(ox, oy + b.r * cell + cell * 0.3, cell * N, cell * 0.4);
      else if (b.d === 'v') ctx.fillRect(ox + b.c * cell + cell * 0.3, oy, cell * 0.4, cell * N);
      else { ctx.beginPath(); ctx.arc(ox + (b.c + 0.5) * cell, oy + (b.r + 0.5) * cell, cell * (b.d === 'c' ? 4 : 1.7) * (1 - a * 0.5), 0, Math.PI * 2); ctx.fill(); }
    });
    parts.forEach(p => { ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    floats.forEach(f => {
      ctx.globalAlpha = clamp(f.life * 1.5, 0, 1);
      ctx.font = '900 ' + (f.big ? 26 : 17) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(f.txt, f.x, f.y);
      ctx.fillStyle = f.big ? '#ffd24a' : '#ffffff'; ctx.fillText(f.txt, f.x, f.y);
    });
    ctx.globalAlpha = 1;
    if (phase === 'end') {
      ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.5, endT) + ')'; ctx.fillRect(0, 0, W, H);
      const st = starsFor(score);
      ctx.font = '900 54px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let k = 0; k < 3; k++) { ctx.fillStyle = k < st ? '#ffd24a' : 'rgba(255,255,255,.25)'; ctx.fillText('★', W / 2 + (k - 1) * 62, H / 2 - 10); }
    }
  }
  fresh();
  resize(W, H);
  hud();
  return {
    resize: resize, update: update, draw: draw, result: result,
    _dbg: {
      get phase() { return phase; }, get score() { return score; }, get moves() { return moves; }, get maxCascade() { return maxCascade; }, get specials() { return specialsMade; },
      allMoves: () => {
        const out = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const d of [[0, 1], [1, 0]]) {
          const r2 = r + d[0], c2 = c + d[1];
          if (r2 >= N || c2 >= N) continue;
          const a = grid[r][c], b = grid[r2][c2];
          if (!a || !b) continue;
          if (a.s === 'c' || b.s === 'c' || (a.s && b.s)) { out.push([[r, c], [r2, c2], 9]); continue; }
          swapCells([r, c], [r2, c2]);
          const rs = runs();
          swapCells([r, c], [r2, c2]);
          if (rs.length) out.push([[r, c], [r2, c2], rs.reduce((m, x) => Math.max(m, x.cells.length), 0) + rs.length - 1]);
        }
        return out;
      },
      swap: (a, b) => trySwap(a, b),
      step: dt => update(dt)
    },
    idle: dt => update(dt),
    hudIdle: hud,
    down: (x, y) => {
      if (phase !== 'idle') return;
      const p = cellAt(x, y);
      if (!p) { sel = null; return; }
      if (sel && Math.abs(sel[0] - p[0]) + Math.abs(sel[1] - p[1]) === 1) { const a = sel; sel = null; trySwap(a, p); return; }
      sel = p; api.sfx('tick');
    },
    swipe: d => {
      if (!sel || phase !== 'idle') return;
      const b = [sel[0] + (d === 'up' ? -1 : d === 'down' ? 1 : 0), sel[1] + (d === 'left' ? -1 : d === 'right' ? 1 : 0)];
      if (b[0] < 0 || b[0] >= N || b[1] < 0 || b[1] >= N) return;
      const a = sel; sel = null; trySwap(a, b);
    },
    key: (k, down) => {
      if (!down || phase !== 'idle') return;
      if (!sel) { sel = [3, 3]; return; }
      if (k === ' ' || k === 'Enter') { grab = !grab; api.sfx('tick'); return; }
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (!d) return;
      const nb = [clamp(sel[0] + d[0], 0, N - 1), clamp(sel[1] + d[1], 0, N - 1)];
      if (grab) { grab = false; const a = sel; trySwap(a, nb); sel = nb; }
      else sel = nb;
    }
  };
};

/* ================================================================
   MINISPIEL: Wolkenhüpfer (immer höher hinaus)
   ================================================================ */
GAME_IMPL.jump = function (api) {
  const GR = 1900, JV = 980, SPRING = 1560, ROCKET = 1350;
  let W = 360, H = 640, K = 1, WW = 360, VH = 700;
  let t = 0, camY = 0, maxY = 0, fish = 0, stomps = 0, dead = false, deadT = 0, ended = false, quip = '';
  let p = null, plats = [], items = [], foes = [], parts = [], decor = [];
  let genY = 0, nextRocket = 2600, target = null, keyDir = 0, rocket = 0;
  const pal = api.pal;
  const img = api.img;

  function resize(w, h) {
    W = w; H = h; K = H / 700; WW = W / K; VH = 700;
    decor = [];
    const r2 = srng(9);
    for (let k = 0; k < 9; k++) decor.push({ x: r2() * WW, y: r2() * 1400, s: 0.6 + r2() * 0.9 });
  }
  function reset() {
    t = 0; camY = 0; maxY = 0; fish = 0; stomps = 0; dead = false; deadT = 0; ended = false; rocket = 0;
    p = { x: WW / 2, y: 30, vx: 0, vy: 0, sq: 0 };
    plats = [{ x: WW / 2, y: 0, w: WW + 80, type: 'g' }];
    items = []; foes = []; parts = [];
    genY = 0; nextRocket = 2600;
    gen(VH * 1.6);
    hud();
  }
  function gen(upTo) {
    while (genY < upTo) {
      const d = clamp(genY / 16000, 0, 1);
      const gap = rnd(55 + 70 * d, 100 + 105 * d);
      genY += gap;
      let type = 'n';
      const r = Math.random();
      if (genY > 600 && r < 0.08 + 0.24 * d) type = 'm';
      else if (genY > 1300 && r < 0.16 + 0.3 * d) type = 'v';
      const w = 82 - 22 * d;
      const pl = { x: rnd(w / 2 + 6, WW - w / 2 - 6), y: genY, w: w, type: type, vx: type === 'm' ? rnd(50, 100 + 90 * d) * (Math.random() < 0.5 ? -1 : 1) : 0 };
      plats.push(pl);
      if (type === 'n' && Math.random() < 0.06) pl.spring = 1;
      if (genY > nextRocket && type === 'n' && !pl.spring) { pl.item = 'rocket'; nextRocket = genY + rnd(2600, 4200); }
      if (genY > 800 && Math.random() < 0.1 + 0.25 * d) {
        let bx = rnd(40, WW - 40), guard = 0;
        while (Math.abs(bx - pl.x) < 100 && guard++ < 8) bx = rnd(40, WW - 40);
        if (Math.abs(bx - pl.x) >= 100) plats.push({ x: bx, y: genY + rnd(-30, 30), w: 78, type: 'b' });
      }
      if (Math.random() < 0.4) items.push({ k: 'fish', x: clamp(pl.x + rnd(-30, 30), 20, WW - 20), y: pl.y + rnd(55, 95), gold: Math.random() < 0.07 });
      if (genY > 1600 && Math.random() < 0.035 + 0.07 * d) foes.push({ x: rnd(40, WW - 40), y: genY + gap * 0.5, vx: rnd(60, 130 + 60 * d) * (Math.random() < 0.5 ? -1 : 1), k: Math.random() < 0.6 ? 'crow' : 'ufo', ph: Math.random() * 6 });
    }
  }
  function hud() { api.hud('<span>☁️ ' + fmt(Math.floor(maxY / 10)) + ' m</span><span>🐟 ' + fish + '</span>' + (rocket > 0 ? '<span>🚀</span>' : '')); }
  function burst(x, y, col, n) {
    if (api.reduced) return;
    for (let k = 0; k < n; k++) parts.push({ x: x, y: y, vx: rnd(-160, 160), vy: rnd(-60, 220), life: rnd(0.4, 0.8), c: col, r: rnd(2, 5) });
  }
  function die(why) {
    if (dead) return;
    dead = true; quip = why; rocket = 0;
    p.vy = Math.min(p.vy, 200);
    api.sfx('hit'); api.vib(120);
  }
  function update(dt) {
    t += dt;
    // Steuerung
    if (!dead) {
      if (target !== null) {
        const want = clamp((target - p.x) * 7, -560, 560);
        p.vx += (want - p.vx) * Math.min(1, dt * 12);
      } else if (keyDir) {
        p.vx = clamp(p.vx + keyDir * 2400 * dt, -480, 480);
      } else p.vx *= Math.max(0, 1 - dt * 5);
    }
    p.x = clamp(p.x + p.vx * dt, 18, WW - 18);
    const oldY = p.y;
    if (rocket > 0) {
      rocket -= dt;
      p.vy = ROCKET;
      if (!api.reduced) parts.push({ x: p.x + rnd(-6, 6), y: p.y - 8, vx: rnd(-30, 30), vy: rnd(-260, -160), life: 0.45, c: Math.random() < 0.5 ? '#ffb000' : '#ff5a2a', r: rnd(3, 6) });
    } else p.vy -= GR * dt;
    p.y += p.vy * dt;
    if (p.sq > 0) p.sq -= dt;
    // bewegte Wolken
    plats.forEach(pl => {
      if (pl.vx) { pl.x += pl.vx * dt; if (pl.x < pl.w / 2 || pl.x > WW - pl.w / 2) { pl.vx *= -1; pl.x = clamp(pl.x, pl.w / 2, WW - pl.w / 2); } }
      if (pl.fall) { pl.fall += dt; pl.y -= 300 * dt * pl.fall * 4; }
    });
    // Landen
    if (!dead && p.vy < 0 && rocket <= 0) {
      for (let k = 0; k < plats.length; k++) {
        const pl = plats[k];
        if (pl.gone || pl.fall) continue;
        if (oldY >= pl.y && p.y <= pl.y && Math.abs(p.x - pl.x) < pl.w / 2 + 16) {
          if (pl.type === 'b') { pl.fall = 0.01; api.sfx('boing'); burst(pl.x, pl.y, '#8a8aa0', 8); continue; }
          p.y = pl.y;
          if (pl.spring) { p.vy = SPRING; pl.sprung = 0.3; api.sfx('boing'); }
          else { p.vy = JV; api.sfx('hop'); }
          p.sq = 0.18;
          if (pl.item === 'rocket') { pl.item = ''; rocket = 2.3; api.sfx('power'); }
          if (pl.type === 'v') { pl.gone = 1; burst(pl.x, pl.y, '#ffffff', 10); }
          break;
        }
      }
    }
    // Gegner
    foes.forEach(f => {
      if (f.dead) { f.y -= 600 * dt; return; }
      f.x += f.vx * dt;
      if (f.x < 30 || f.x > WW - 30) f.vx *= -1;
      if (dead) return;
      if (Math.abs(f.x - p.x) < 36 && Math.abs(f.y - (p.y + 26)) < 32) {
        if (rocket > 0) { f.dead = 1; stomps++; api.sfx('pop'); return; }
        if (p.vy < 0 && p.y + 10 > f.y) { f.dead = 1; stomps++; p.vy = JV; api.sfx('pop'); burst(f.x, f.y, '#2a2a3a', 10); }
        else die(f.k === 'crow' ? 'Eine Krähe! Sie wollte nur deinen Fisch. Und hat gewonnen.' : 'Ein Gurken-Ufo! Natürlich. Es ist IMMER eine Gurke.');
      }
    });
    // Fische
    items.forEach(it => {
      if (it.got || dead) return;
      if (Math.abs(it.x - p.x) < 34 && Math.abs(it.y - (p.y + 26)) < 38) {
        it.got = 1; fish += it.gold ? 5 : 1; api.sfx('fish');
        burst(it.x, it.y, it.gold ? '#ffd24a' : '#ff9a3c', it.gold ? 10 : 4);
      }
    });
    if (pal.ult && !api.reduced && Math.random() < 0.5) parts.push({ x: p.x + rnd(-14, 14), y: p.y + rnd(10, 40), vx: rnd(-20, 20), vy: rnd(-80, -20), life: 0.5, c: pal.fx, r: rnd(2, 4) });
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 300 * dt; q.life -= dt; });
    parts = parts.filter(q => q.life > 0);
    if (!dead) {
      maxY = Math.max(maxY, p.y);
      camY = Math.max(camY, p.y - VH * 0.45);
    }
    gen(camY + VH * 1.5);
    plats = plats.filter(pl => pl.y > camY - 120 && !(pl.gone && pl.y < camY));
    items = items.filter(it => it.y > camY - 80 && !it.got);
    foes = foes.filter(f => f.y > camY - 120 && f.y < camY + VH * 2);
    if (p.y < camY - 90 && !dead) die('Abgestürzt! Zum Glück landen Katzen immer auf den Pfoten.');
    if (dead) {
      deadT += dt;
      if (deadT > 1.1 && !ended) { ended = true; api.over(result()); }
    }
    hud();
  }
  function result() {
    return { pts: Math.floor(maxY / 10) + fish * 2 + stomps * 10, fish: fish, why: quip,
      extra: '☁️ ' + fmt(Math.floor(maxY / 10)) + ' m hoch · 🐟 ' + fish + ' Fische' + (stomps ? ' · 🐦 ' + stomps + '× draufgesprungen' : '') };
  }
  /* ---------- Zeichnen ---------- */
  function Y(y) { return H - (y - camY) * K; }
  function cloud(ctx, x, y, w, col, line, alpha) {
    const s = w / 80;
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x - 22 * s, y + 2 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(x, y - 4 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 22 * s, y + 2 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    rr(ctx, x - 36 * s, y, 72 * s, 14 * s, 7 * s); ctx.fill();
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); rr(ctx, x - 37 * s, y - 20 * s, 74 * s, 35 * s, 12 * s); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = 1;
  }
  function draw(ctx) {
    const h = camY;
    const st = [[0, '#6ec2ff', '#d8f0ff'], [3500, '#ff8a6b', '#ffd2a8'], [7500, '#1a1a4a', '#4a2a6a'], [12000, '#04020c', '#1a0a3a']];
    let a = st[0], b = st[0];
    for (let k = 0; k < st.length; k++) if (h >= st[k][0]) { a = st[k]; b = st[Math.min(st.length - 1, k + 1)]; }
    const f = b === a ? 0 : clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    const mix = (c1, c2) => { const n1 = parseInt(c1.slice(1), 16), n2 = parseInt(c2.slice(1), 16); const m = (s) => Math.round(((n1 >> s) & 255) * (1 - f) + ((n2 >> s) & 255) * f); return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')'; };
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix(a[1], b[1])); g.addColorStop(1, mix(a[2], b[2]));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (h > 5500) {
      ctx.fillStyle = 'rgba(255,255,255,' + clamp((h - 5500) / 3000, 0, 0.9) + ')';
      for (let k = 0; k < 50; k++) { const sx = (k * 83.7) % W, sy = ((k * 61.3 + camY * K * 0.05) % H); ctx.fillRect(sx, sy, 1.8, 1.8); }
    }
    if (h > 11000) {
      ctx.fillStyle = 'rgba(255,170,110,' + clamp((h - 11000) / 2000, 0, 0.8) + ')';
      ctx.beginPath(); ctx.arc(W * 0.8, H * 0.25, Math.min(W, H) * 0.07, 0, Math.PI * 2); ctx.fill();
    }
    decor.forEach(d => {
      const yy = ((d.y - camY * 0.3) % 1400 + 1400) % 1400;
      cloud(ctx, d.x * K, H - yy * K * 0.5, 70 * d.s * K, 'rgba(255,255,255,' + (h > 5000 ? 0.08 : 0.25) + ')');
    });
    plats.forEach(pl => {
      const x = pl.x * K, y = Y(pl.y), w = pl.w * K;
      if (y < -40 || y > H + 60) return;
      if (pl.type === 'g') { ctx.fillStyle = '#ffffff'; rr(ctx, -20, y, W + 40, 60 * K, 20); ctx.fill(); for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc((k + 0.5) * W / 8, y + 4, 26 * K, 0, Math.PI * 2); ctx.fill(); } return; }
      if (pl.type === 'b') {
        ctx.save(); if (pl.fall) { ctx.translate(x, y); ctx.rotate(pl.fall * 2); ctx.translate(-x, -y); }
        cloud(ctx, x, y, w, '#6a6a80', null, pl.fall ? Math.max(0, 1 - pl.fall * 2) : 1);
        ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(x + 2, y + 6); ctx.lineTo(x - 6, y + 20); ctx.lineTo(x + 1, y + 18); ctx.lineTo(x - 4, y + 30); ctx.lineTo(x + 9, y + 14); ctx.lineTo(x + 2, y + 15); ctx.closePath(); ctx.fill();
        ctx.restore(); return;
      }
      cloud(ctx, x, y, w, pl.type === 'm' ? '#cfe8ff' : '#ffffff', pl.type === 'v' ? 'rgba(120,150,200,.8)' : null, pl.type === 'v' ? 0.85 : 1);
      if (pl.spring) {
        const sq = pl.sprung > 0 ? 0.6 : 1;
        if (pl.sprung > 0) pl.sprung -= 0.016;
        ctx.fillStyle = '#9b6bff';
        ctx.beginPath(); ctx.ellipse(x, y - 12 * K * sq, 13 * K, 12 * K * sq, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d8c2ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x - 4 * K, y - 16 * K * sq, 8 * K, 0.3, 1.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 5 * K, y - 8 * K * sq, 8 * K, 3.4, 5); ctx.stroke();
      }
      if (pl.item === 'rocket') {
        const rx = x, ry = y - 26 * K + Math.sin(t * 4) * 3;
        ctx.fillStyle = '#e8ecf8'; rr(ctx, rx - 7 * K, ry - 16 * K, 14 * K, 26 * K, 7 * K); ctx.fill();
        ctx.fillStyle = '#ff4a5a'; ctx.beginPath(); ctx.moveTo(rx - 7 * K, ry - 8 * K); ctx.lineTo(rx, ry - 24 * K); ctx.lineTo(rx + 7 * K, ry - 8 * K); ctx.fill();
        ctx.fillRect(rx - 11 * K, ry + 2 * K, 5 * K, 8 * K); ctx.fillRect(rx + 6 * K, ry + 2 * K, 5 * K, 8 * K);
        ctx.fillStyle = '#4fa3ff'; ctx.beginPath(); ctx.arc(rx, ry - 4 * K, 3.5 * K, 0, Math.PI * 2); ctx.fill();
      }
    });
    items.forEach(it => { const y = Y(it.y); if (y > -30 && y < H + 30) drawFishIcon(ctx, it.x * K, y, 9 * K, it.gold ? '#ffd24a' : '#ff9a3c', Math.cos(t * 4 + it.x)); });
    foes.forEach(fo => {
      const x = fo.x * K, y = Y(fo.y);
      if (y < -40 || y > H + 40) return;
      ctx.save(); ctx.translate(x, y); if (fo.vx < 0) ctx.scale(-1, 1); if (fo.dead) ctx.rotate(Math.PI);
      if (fo.k === 'crow') {
        ctx.fillStyle = '#26222e';
        ctx.beginPath(); ctx.ellipse(0, 0, 18 * K, 11 * K, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(14 * K, -7 * K, 8 * K, 0, Math.PI * 2); ctx.fill();
        const fl = Math.sin(t * 16 + fo.ph);
        ctx.beginPath(); ctx.moveTo(-4 * K, -4 * K); ctx.lineTo(-18 * K, -6 * K - fl * 14 * K); ctx.lineTo(6 * K, -6 * K); ctx.fill();
        ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.moveTo(21 * K, -8 * K); ctx.lineTo(29 * K, -5 * K); ctx.lineTo(21 * K, -3 * K); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16 * K, -9 * K, 2.5 * K, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(180,240,255,.5)'; ctx.beginPath(); ctx.ellipse(0, -6 * K, 13 * K, 12 * K, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#3f9b3a'; rr(ctx, -5 * K, -16 * K, 10 * K, 16 * K, 5 * K); ctx.fill();
        ctx.fillStyle = '#9aa6c0'; ctx.beginPath(); ctx.ellipse(0, 0, 24 * K, 7 * K, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = (Math.floor(t * 6) % 2) ? '#ffe27a' : '#ff6fa8';
        [-14, 0, 14].forEach(q => { ctx.beginPath(); ctx.arc(q * K, 1 * K, 2.5 * K, 0, Math.PI * 2); ctx.fill(); });
      }
      ctx.restore();
    });
    parts.forEach(q => { ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x * K, Y(q.y), q.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    // Katze
    const px = p.x * K, py = Y(p.y);
    const sw = 64 * K, sh = 62 * K;
    let sx = 1, sy = 1;
    if (p.sq > 0) { sx = 1.15; sy = 0.85; } else if (p.vy > 500) { sx = 0.9; sy = 1.1; }
    ctx.save();
    ctx.translate(px, py);
    if (dead) ctx.rotate(deadT * 5);
    ctx.scale(sx, sy);
    if (rocket > 0) {
      ctx.fillStyle = '#e8ecf8'; rr(ctx, -10 * K, -12 * K, 20 * K, 26 * K, 6 * K); ctx.fill();
      ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.moveTo(-8 * K, 14 * K); ctx.lineTo(0, (30 + Math.random() * 14) * K); ctx.lineTo(8 * K, 14 * K); ctx.fill();
    }
    if (img && img.complete && img.naturalWidth) ctx.drawImage(img, -sw / 2, -sh, sw, sh);
    else { ctx.fillStyle = pal.fur; ctx.beginPath(); ctx.arc(0, -sh / 2, sw / 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  resize(W, H);
  reset();
  return {
    resize: (w, h) => { const rel = p ? p.x / WW : 0.5; resize(w, h); if (p) p.x = rel * WW; },
    update: update, draw: draw, result: result,
    _warp: y => { p.y = y; p.vy = JV; camY = y - VH * 0.45; maxY = y; plats = plats.filter(pl => pl.type === 'g'); items = []; foes = []; genY = y - 100; plats.push({ x: p.x, y: y - 10, w: 80, type: 'n' }); gen(camY + VH * 1.5); },
    idle: dt => { t += dt; },
    down: x => { target = x / K; },
    move: (x, y, pressed) => { if (pressed) target = x / K; },
    up: () => { target = null; },
    key: (k, down) => {
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keyDir = down ? -1 : (keyDir === -1 ? 0 : keyDir);
      if (k === 'ArrowRight' || k === 'd' || k === 'D') keyDir = down ? 1 : (keyDir === 1 ? 0 : keyDir);
      if (down) target = null;
    }
  };
};

/* ================================================================
   MINISPIEL: Pfoten-Parkour (Jump and Run)
   ================================================================ */
const PLAT_THEMES = [
  { name: '🛋️ Wohnzimmer', from: 0, sky: ['#f6d9b0', '#e8b98a'], ground: '#a0683a', top: '#c98a4a', deco: '#d9a86a', foes: ['vac', 'cuke', 'vac'] },
  { name: '🌻 Garten', from: 300, sky: ['#7ec8ff', '#d8f0ff'], ground: '#7a4a24', top: '#5fbf4a', deco: '#3f9a3a', foes: ['mow', 'cuke', 'gnome'] },
  { name: '🌃 Dächer', from: 650, sky: ['#1a1440', '#4a2a6a'], ground: '#3a2f4a', top: '#b5473a', deco: '#2a2040', foes: ['pigeon', 'chim', 'cuke'] },
  { name: '🌕 Mond', from: 1000, sky: ['#04020c', '#1a1040'], ground: '#6a6a78', top: '#b8b8c8', deco: '#9a9aa8', foes: ['ufo', 'rock', 'ufo'], low: true }
];
GAME_IMPL.plat = function (api) {
  let W = 360, H = 640, T = 50, VW = 8, GY = 500;
  let t = 0, dist = 0, fish = 0, stomps = 0, dead = false, deadT = 0, ended = false, quip = '', theme = 0, banner = 0;
  let p, segs = [], plats = [], foes = [], items = [], parts = [], genX = 0, lastY = 0, camX = 0;
  let hold = false, holdT = 0, jumps = 0, shield = false, inv = 0, magnet = 0;
  const pal = api.pal;

  function resize(w, h) { W = w; H = h; T = H / 11; VW = W / T; GY = H * 0.8; }
  function themeAt(x) { let k = 0; PLAT_THEMES.forEach((th, i) => { if (x >= th.from) k = i; }); return k; }
  function reset() {
    t = 0; dist = 0; fish = 0; stomps = 0; dead = false; deadT = 0; ended = false; quip = ''; theme = 0; banner = 2;
    p = { x: 2, y: 0, vy: 0, ground: true };
    segs = [{ x0: -10, x1: 16, y: 0, th: 0 }]; plats = []; foes = []; items = []; parts = [];
    genX = 16; lastY = 0; camX = 0; hold = false; holdT = 0; jumps = 0; shield = false; inv = 0; magnet = 0;
    for (let x = 7; x < 14; x += 1.2) items.push({ k: 'fish', x: x, y: 0.6 });
    gen();
    hud();
  }
  function speed() { return Math.min(10, 5.6 + t * 0.035); }
  function grav() { return PLAT_THEMES[theme].low ? 17 : 40; }
  function gen() {
    while (genX < camX + VW + 14) {
      const th = themeAt(genX);
      const sp = speed();
      const gap = (genX > 20 && Math.random() < 0.5) ? rnd(1.4, 1.9 + sp * 0.12) * (PLAT_THEMES[th].low ? 1.25 : 1) : 0;
      const ny = gap ? clamp(lastY + pick([-1, 0, 0, 1]), 0, 2) : lastY;
      const x0 = genX + gap, len = rnd(7, 14);
      segs.push({ x0: x0, x1: x0 + len, y: ny, th: th });
      lastY = ny;
      // Hindernis
      if (x0 > 18 && Math.random() < 0.75) {
        const k = pick(PLAT_THEMES[th].foes);
        const fx = x0 + rnd(3, len - 2.5);
        const f = { k: k, x: fx, y: ny, w: 1, h: 0.9, vx: 0, ph: Math.random() * 6 };
        if (k === 'vac' || k === 'mow') { f.w = 1.3; f.h = 0.8; f.vx = -1.2; f.min = x0 + 0.5; f.max = x0 + len - 1.5; }
        else if (k === 'cuke') { f.w = 0.5; f.h = 1.0; }
        else if (k === 'gnome') { f.w = 0.7; f.h = 1.1; }
        else if (k === 'chim') { f.w = 0.8; f.h = 1.25; }
        else if (k === 'rock') { f.w = 1.1; f.h = 0.8; }
        else if (k === 'pigeon') { f.w = 0.8; f.h = 0.6; f.y = ny + (Math.random() < 0.5 ? 0 : 1.6); f.fly = f.y > ny; }
        else if (k === 'ufo') { f.w = 1.3; f.h = 0.7; f.y = ny + rnd(1.3, 2.2); f.fly = 1; f.base = f.y; }
        foes.push(f);
        if (!f.fly && Math.random() < 0.6) for (let k2 = 0; k2 < 5; k2++) items.push({ k: 'fish', x: fx - 1.6 + k2 * 0.8, y: ny + 0.5 + Math.sin(k2 / 4 * Math.PI) * 2 });
      } else if (Math.random() < 0.7) {
        const fx = x0 + rnd(1, len - 5);
        for (let k2 = 0; k2 < 5; k2++) items.push({ k: Math.random() < 0.06 ? 'gold' : 'fish', x: fx + k2 * 0.9, y: ny + 0.6 });
      }
      // schwebende Plattform mit Belohnung
      if (len > 9 && Math.random() < 0.45) {
        const px0 = x0 + rnd(2, len - 6), py = ny + rnd(2.4, 3.1);
        plats.push({ x0: px0, x1: px0 + rnd(2.5, 4), y: py, th: th });
        for (let k2 = 0; k2 < 3; k2++) items.push({ k: Math.random() < 0.15 ? 'gold' : 'fish', x: px0 + 0.6 + k2 * 0.9, y: py + 0.6 });
        if (Math.random() < 0.2) items.push({ k: Math.random() < 0.5 ? 'shield' : 'mag', x: px0 + 1.5, y: py + 1.6 });
      }
      genX = x0 + len;
    }
  }
  function hud() {
    api.hud('<span>🐾 ' + fmt(Math.floor(dist)) + ' m</span><span>🐟 ' + fish + '</span>' + (shield ? '<span>📦</span>' : '') + (magnet > 0 ? '<span>🧲</span>' : ''));
  }
  function burst(x, y, col, n) {
    if (api.reduced) return;
    for (let k = 0; k < n; k++) parts.push({ x: x, y: y, vx: rnd(-4, 4), vy: rnd(1, 6), life: rnd(0.4, 0.8), c: col, r: rnd(2, 4.5) });
  }
  function die(why) {
    if (dead) return;
    if (shield && why !== 'fall') { shield = false; inv = 1.2; api.sfx('hit'); burst(p.x, p.y + 0.5, '#c9965a', 14); return; }
    dead = true; api.sfx('hit'); api.vib(130);
    quip = why === 'fall' ? pick(['In die Lücke gefallen. Die Lücke freut sich.', 'Daneben gesprungen. Passiert sogar Katzen.']) : why;
    p.vy = 9;
  }
  function jump() {
    if (dead) return;
    if (p.ground) { p.vy = PLAT_THEMES[theme].low ? 9.8 : 14; p.ground = false; jumps = 1; holdT = 0; api.sfx('jump'); }
    else if (jumps < 2) { p.vy = PLAT_THEMES[theme].low ? 8.5 : 12; jumps = 2; holdT = 0; api.sfx('hop'); burst(p.x, p.y, '#ffffff', 6); }
  }
  function update(dt) {
    t += dt;
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 18 * dt; q.life -= dt; });
    parts = parts.filter(q => q.life > 0);
    if (banner > 0) banner -= dt;
    if (dead) {
      deadT += dt; p.vy -= 30 * dt; p.y += p.vy * dt;
      if (deadT > 1.2 && !ended) { ended = true; api.over(result()); }
      return;
    }
    const sp = speed();
    const oldY = p.y;
    p.x += sp * dt;
    dist = Math.max(dist, p.x - 2);
    const th = themeAt(p.x);
    if (th !== theme) { theme = th; banner = 2.2; api.sfx('power'); }
    let g = grav();
    if (hold && p.vy > 0 && holdT < 0.25) { g *= 0.42; holdT += dt; }
    p.vy -= g * dt;
    p.y += p.vy * dt;
    p.ground = false;
    if (p.vy <= 0) {
      const all = segs.concat(plats);
      for (let k = 0; k < all.length; k++) {
        const s = all[k];
        if (p.x + 0.35 < s.x0 || p.x - 0.35 > s.x1) continue;
        if (oldY >= s.y - 0.02 && p.y <= s.y) { p.y = s.y; p.vy = 0; p.ground = true; jumps = 0; break; }
      }
    }
    if (inv > 0) inv -= dt;
    if (magnet > 0) magnet -= dt;
    // Gegner
    foes.forEach(f => {
      if (f.dead) { f.y -= 8 * dt; return; }
      if (f.vx) { f.x += f.vx * dt; if (f.x < f.min || f.x > f.max) f.vx *= -1; }
      if (f.k === 'ufo') f.y = f.base + Math.sin(t * 2 + f.ph) * 0.4;
      if (f.k === 'pigeon' && f.fly) f.x -= 1.5 * dt;
      if (inv > 0) return;
      const ox = Math.abs(f.x - p.x) < (f.w / 2 + 0.3), oy = p.y < f.y + f.h * 0.9 && p.y + 0.85 > f.y + 0.1;
      if (!ox || !oy) return;
      const stompable = f.k === 'vac' || f.k === 'mow' || f.k === 'pigeon' || f.k === 'ufo';
      if (stompable && p.vy < 0 && oldY >= f.y + f.h * 0.55) {
        f.dead = 1; stomps++; p.vy = 11; jumps = 1; api.sfx('pop'); burst(f.x, f.y + f.h, '#ffffff', 10);
      } else {
        die({ vac: 'Vom Staubsauger erwischt! Das Trauma sitzt tief.', mow: 'Der Mähroboter hat dich erwischt. Frisur ruiniert.', cuke: 'Eine Gurke! Natürlich war es eine Gurke.',
          gnome: 'Gegen einen Gartenzwerg gelaufen. Er hat nicht mal gezuckt.', chim: 'Gegen einen Schornstein. Rußig, aber unverletzt.', pigeon: 'Eine Taube! Sie hat nicht Platz gemacht.',
          rock: 'Über einen Mondstein gestolpert. Ein kleiner Schritt für eine Katze …', ufo: 'Ein Gurken-Ufo! Die Außerirdischen sind auch Gurken.' }[f.k]);
      }
    });
    // Fische & Extras
    items.forEach(it => {
      if (it.got) return;
      const dx = it.x - p.x, dy = it.y - (p.y + 0.5);
      if (magnet > 0 && it.k !== 'shield' && it.k !== 'mag' && Math.abs(dx) < 4 && Math.abs(dy) < 4) { it.x -= dx * dt * 6; it.y -= dy * dt * 6; }
      if (Math.abs(dx) < 0.6 && Math.abs(dy) < 0.7) {
        it.got = 1;
        if (it.k === 'shield') { shield = true; api.sfx('power'); }
        else if (it.k === 'mag') { magnet = 8; api.sfx('power'); }
        else { fish += it.k === 'gold' ? 5 : 1; api.sfx('fish'); burst(it.x, it.y, it.k === 'gold' ? '#ffd24a' : '#ff9a3c', 4); }
      }
    });
    if (pal.ult && !api.reduced && Math.random() < 0.6) parts.push({ x: p.x - 0.4, y: p.y + rnd(0.2, 0.8), vx: rnd(-2, -0.5), vy: rnd(-0.5, 0.5), life: 0.5, c: pal.fx, r: rnd(2, 4) });
    if (p.y < -3) die('fall');
    camX = p.x - VW * 0.28;
    gen();
    const cut = camX - 6;
    segs = segs.filter(s => s.x1 > cut); plats = plats.filter(s => s.x1 > cut);
    foes = foes.filter(f => f.x > cut && f.y > -5); items = items.filter(it => it.x > cut && !it.got);
    if ((t * 10 | 0) % 2 === 0) hud();
  }
  function result() {
    return { pts: Math.floor(dist) + fish * 2 + stomps * 10, fish: fish, why: quip,
      extra: '🐾 ' + fmt(Math.floor(dist)) + ' m · ' + PLAT_THEMES[theme].name + ' · 🐟 ' + fish + (stomps ? ' · 💥 ' + stomps + '× draufgesprungen' : '') };
  }
  /* ---------- Zeichnen ---------- */
  function SX(x) { return (x - camX) * T; }
  function SY(y) { return GY - y * T; }
  function drawBg(ctx) {
    const th = PLAT_THEMES[theme];
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const off = camX * T;
    if (theme === 0) {
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      for (let x = -((off * 0.3) % 60); x < W; x += 60) ctx.fillRect(x, 0, 22, H);
      for (let k = 0; k < 4; k++) {
        const x = ((k * 260 - off * 0.45) % (W + 300) + W + 300) % (W + 300) - 150;
        ctx.fillStyle = '#7a5230'; ctx.fillRect(x, H * 0.22, 90, 70);
        ctx.fillStyle = k % 2 ? '#9fd0ff' : '#ffb3c7'; ctx.fillRect(x + 8, H * 0.22 + 8, 74, 54);
        ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(x + 45, H * 0.22 + 35, 12, 0, Math.PI * 2); ctx.fill();
      }
      for (let k = 0; k < 3; k++) {
        const x = ((k * 420 - off * 0.7) % (W + 500) + W + 500) % (W + 500) - 220;
        ctx.fillStyle = '#b8505a'; rr(ctx, x, GY - T * 1.4, 200, T * 1.4, 18); ctx.fill();
        rr(ctx, x - 10, GY - T * 2.3, 220, T * 1.1, 22); ctx.fill();
      }
    } else if (theme === 1) {
      ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.16, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8fd07a';
      for (let k = 0; k < 4; k++) { const x = ((k * 300 - off * 0.25) % (W + 400) + W + 400) % (W + 400) - 200; ctx.beginPath(); ctx.ellipse(x, GY - 10, 220, 120, 0, Math.PI, 0); ctx.fill(); }
      ctx.fillStyle = '#e8d8b0';
      for (let x = -((off * 0.6) % 40); x < W; x += 40) { ctx.fillRect(x, GY - T * 1.6, 14, T * 1.6); }
      ctx.fillRect(0, GY - T * 1.3, W, 8); ctx.fillRect(0, GY - T * 0.7, W, 8);
    } else if (theme === 2) {
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      for (let k = 0; k < 40; k++) ctx.fillRect((k * 97.1) % W, (k * 37.7) % (H * 0.5), 1.6, 1.6);
      ctx.fillStyle = '#fff3c8'; ctx.beginPath(); ctx.arc(W * 0.75, H * 0.15, 22, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 10; k++) {
        const x = ((k * 90 - off * 0.35) % (W + 200) + W + 200) % (W + 200) - 100, h = 60 + (k * 37) % 120;
        ctx.fillStyle = '#241a3c'; ctx.fillRect(x, GY - h - 30, 70, h + 30);
        ctx.fillStyle = 'rgba(255,214,120,.7)';
        for (let w = 0; w < 4; w++) if ((k + w) % 3) ctx.fillRect(x + 10 + (w % 2) * 30, GY - h - 20 + Math.floor(w / 2) * 28, 10, 12);
      }
    } else {
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 60; k++) ctx.fillRect((k * 83.3 - off * 0.05) % W + (k % 2), (k * 51.1) % (H * 0.7), 1.8, 1.8);
      ctx.fillStyle = '#4f9bff'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.2, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5fbf6a'; ctx.beginPath(); ctx.ellipse(W * 0.77, H * 0.19, 14, 18, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawGround(ctx, s, floating) {
    const th = PLAT_THEMES[s.th];
    const x0 = SX(s.x0), x1 = SX(s.x1), y = SY(s.y);
    if (x1 < -20 || x0 > W + 20) return;
    if (floating) {
      ctx.fillStyle = th.top; rr(ctx, x0, y, x1 - x0, T * 0.32, 6); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x0 + 4, y + T * 0.24, x1 - x0 - 8, T * 0.08);
      return;
    }
    ctx.fillStyle = th.ground; ctx.fillRect(x0, y, x1 - x0, H - y + 4);
    ctx.fillStyle = th.top; ctx.fillRect(x0, y, x1 - x0, T * 0.28);
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    if (s.th === 0) for (let x = x0 + 30; x < x1; x += 70) ctx.fillRect(x, y + T * 0.28, 3, H - y);
    else if (s.th === 1) { ctx.fillStyle = th.deco; for (let x = x0 + 6; x < x1 - 6; x += 14) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 8); ctx.lineTo(x + 8, y); ctx.fill(); } }
    else if (s.th === 2) for (let x = x0; x < x1; x += 22) { ctx.beginPath(); ctx.arc(x + 11, y + T * 0.28, 11, 0, Math.PI); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(0,0,0,.15)'; for (let x = x0 + 20; x < x1 - 30; x += 90) { ctx.beginPath(); ctx.ellipse(x, y + T * 0.9, 22, 9, 0, 0, Math.PI * 2); ctx.fill(); } }
  }
  function drawFoe(ctx, f) {
    const x = SX(f.x), y = SY(f.y), w = f.w * T, h = f.h * T;
    if (x < -60 || x > W + 60) return;
    ctx.save();
    if (f.dead) { ctx.translate(x, y - h / 2); ctx.rotate(Math.PI); ctx.translate(-x, -(y - h / 2)); ctx.globalAlpha = 0.7; }
    if (f.k === 'vac' || f.k === 'mow') {
      ctx.fillStyle = f.k === 'vac' ? '#e04f5a' : '#4fa83a'; rr(ctx, x - w / 2, y - h * 0.75, w, h * 0.6, 10); ctx.fill();
      ctx.fillStyle = '#2a2a3a'; ctx.beginPath(); ctx.arc(x - w * 0.3, y - h * 0.12, h * 0.14, 0, Math.PI * 2); ctx.arc(x + w * 0.3, y - h * 0.12, h * 0.14, 0, Math.PI * 2); ctx.fill();
      if (f.k === 'vac') { ctx.strokeStyle = '#8a8aa0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + w * 0.3, y - h * 0.7); ctx.lineTo(x + w * 0.1, y - h * 1.3); ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - w * 0.22, y - h * 0.5, 5, 0, Math.PI * 2); ctx.arc(x - w * 0.02, y - h * 0.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - w * 0.24, y - h * 0.48, 2.5, 0, Math.PI * 2); ctx.arc(x - w * 0.04, y - h * 0.48, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (f.k === 'cuke') {
      ctx.fillStyle = '#3f9b3a'; rr(ctx, x - w / 2, y - h, w, h, w / 2); ctx.fill();
      ctx.fillStyle = '#8fe07a'; ctx.fillRect(x - w * 0.15, y - h * 0.85, w * 0.12, h * 0.6);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - w * 0.15, y - h * 0.72, 4, 0, Math.PI * 2); ctx.arc(x + w * 0.15, y - h * 0.72, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - w * 0.13, y - h * 0.71, 2, 0, Math.PI * 2); ctx.arc(x + w * 0.17, y - h * 0.71, 2, 0, Math.PI * 2); ctx.fill();
    } else if (f.k === 'gnome') {
      ctx.fillStyle = '#3a6ad8'; rr(ctx, x - w / 2, y - h * 0.55, w, h * 0.55, 6); ctx.fill();
      ctx.fillStyle = '#ffd0b0'; ctx.beginPath(); ctx.arc(x, y - h * 0.62, w * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - w * 0.3, y - h * 0.58); ctx.lineTo(x, y - h * 0.25); ctx.lineTo(x + w * 0.3, y - h * 0.58); ctx.fill();
      ctx.fillStyle = '#e0394f'; ctx.beginPath(); ctx.moveTo(x - w * 0.35, y - h * 0.75); ctx.lineTo(x, y - h * 1.1); ctx.lineTo(x + w * 0.35, y - h * 0.75); ctx.fill();
    } else if (f.k === 'chim') {
      ctx.fillStyle = '#b5473a'; ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.fillStyle = '#3a2a2a'; ctx.fillRect(x - w / 2 - 4, y - h - 6, w + 8, 8);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
      for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x - w / 2, y - h * k / 5); ctx.lineTo(x + w / 2, y - h * k / 5); ctx.stroke(); }
    } else if (f.k === 'rock') {
      ctx.fillStyle = '#8a8a98'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.45, w / 2, h * 0.5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(x + w * 0.15, y - h * 0.5, 5, 0, Math.PI * 2); ctx.fill();
    } else if (f.k === 'pigeon') {
      ctx.fillStyle = '#9aa0b0'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.45, w * 0.5, h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x - w * 0.4, y - h * 0.8, h * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a7080'; const fl = f.fly ? Math.sin(t * 16 + f.ph) * 10 : 0;
      ctx.beginPath(); ctx.ellipse(x + w * 0.05, y - h * 0.55 - fl, w * 0.35, h * 0.15, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.moveTo(x - w * 0.6, y - h * 0.82); ctx.lineTo(x - w * 0.78, y - h * 0.76); ctx.lineTo(x - w * 0.6, y - h * 0.7); ctx.fill();
    } else if (f.k === 'ufo') {
      ctx.fillStyle = 'rgba(180,240,255,.5)'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.5, w * 0.28, h * 0.5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#3f9b3a'; rr(ctx, x - w * 0.08, y - h * 0.95, w * 0.16, h * 0.5, 5); ctx.fill();
      ctx.fillStyle = '#9aa6c0'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.35, w / 2, h * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,140,.25)'; ctx.beginPath(); ctx.moveTo(x - w * 0.2, y - h * 0.2); ctx.lineTo(x - w * 0.45, y + T); ctx.lineTo(x + w * 0.45, y + T); ctx.lineTo(x + w * 0.2, y - h * 0.2); ctx.fill();
    }
    ctx.restore();
  }
  function draw(ctx) {
    drawBg(ctx);
    segs.forEach(s => drawGround(ctx, s));
    plats.forEach(s => drawGround(ctx, s, true));
    items.forEach(it => {
      const x = SX(it.x), y = SY(it.y);
      if (x < -20 || x > W + 20) return;
      if (it.k === 'shield' || it.k === 'mag') {
        ctx.fillStyle = 'rgba(255,159,214,.35)'; ctx.beginPath(); ctx.arc(x, y, T * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.font = Math.round(T * 0.5) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff'; ctx.fillText(it.k === 'shield' ? '📦' : '🧲', x, y + 1);
      } else drawFishIcon(ctx, x, y + Math.sin(t * 4 + it.x) * 3, T * 0.2, it.k === 'gold' ? '#ffd24a' : '#ff9a3c', Math.cos(t * 5 + it.x));
    });
    foes.forEach(f => drawFoe(ctx, f));
    parts.forEach(q => { ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(SX(q.x), SY(q.y), q.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    if (!(inv > 0 && Math.floor(inv * 12) % 2)) {
      ctx.save();
      const cx = SX(p.x), cy = SY(p.y);
      if (dead) { ctx.translate(cx, cy - T * 0.5); ctx.rotate(deadT * 6); ctx.translate(-cx, -(cy - T * 0.5)); }
      drawCatSide(ctx, cx - T * 0.1, cy, T * 0.78, pal, t, p.ground ? 'run' : 'jump');
      ctx.restore();
      if (shield) { ctx.strokeStyle = 'rgba(201,150,90,.9)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(SX(p.x), SY(p.y) - T * 0.55, T * 0.85, T * 0.75, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    }
    if (banner > 0) {
      ctx.globalAlpha = clamp(banner, 0, 1);
      ctx.font = '900 ' + Math.round(Math.min(34, W * 0.08)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(PLAT_THEMES[theme].name, W / 2, H * 0.3);
      ctx.fillStyle = '#ffffff'; ctx.fillText(PLAT_THEMES[theme].name, W / 2, H * 0.3);
      ctx.globalAlpha = 1;
    }
  }
  resize(W, H);
  reset();
  return {
    resize: resize, update: update, draw: draw, result: result,
    _dbg: () => ({ x: p.x, y: p.y, vy: p.vy, g: p.ground, segs: segs.slice(0, 4).map(s => [s.x0, s.x1, s.y]), dead: dead, quip: quip }),
    _warp: x => { p.x = x; p.y = 0; p.vy = 0; segs = [{ x0: x - 8, x1: x + 14, y: 0, th: themeAt(x) }]; plats = []; foes = []; items = []; genX = x + 14; lastY = 0; camX = p.x - VW * 0.28; gen(); },
    idle: dt => { t += dt; },
    down: () => { hold = true; jump(); },
    up: () => { hold = false; },
    key: (k, down) => {
      if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') { if (down) { hold = true; jump(); } else hold = false; }
    }
  };
};

/* ================================================================
   AKTIONEN: Streicheln, Kaufen, Verkaufen
   ================================================================ */
function clickCat(cx, cy) {
  const now = Date.now();
  combo = (now - lastClickAt < comboWindow()) ? Math.min(comboCap(), combo + 1) : 1;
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
  clickFx(cx - r.left, cy - r.top);
  if (refs.catIn.animate && !reducedMotion()) {
    refs.catIn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93) rotate(-1.5deg)' }, { transform: 'scale(1)' }], { duration: 140, easing: 'ease-out' });
  }
  if (!refs.hint.classList.contains('gone') && S.clicks >= 3) refs.hint.classList.add('gone');
  updateCombo(true);
  setEvo(combo >= 50 ? 2 : combo >= 25 ? 1 : 0);
  sfx('click');
  bookTap(cx, cy);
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
  if (id === 'ar1' || id === 'ar2') note('🕹️ Die Spielhalle lohnt sich jetzt noch mehr!', 'pink');
  if (id === 'cn1' || id === 'cn2') note('🪙 Ab jetzt gibt es mehr Katzentaler!', 'pink');
  expSig = ''; arcSig = '';
  afterChange();
}
function buyAllUpgrades() {
  const list = UPGRADES.filter(upAvail).sort((a, b) => a.cost - b.cost);
  let n = 0;
  for (let k = 0; k < list.length; k++) {
    const u = list[k];
    if (S.fish < u.cost) break;
    S.fish -= u.cost;
    S.up[u.id] = 1;
    n++;
  }
  if (!n) { sfx('no'); return; }
  sfx('up');
  note('⬆️ ' + n + ' Upgrade' + (n === 1 ? '' : 's') + ' gekauft!', 'pink');
  expSig = ''; arcSig = '';
  afterChange();
}
function buyStar(id) {
  const u = STAR_BY_ID[id];
  if (!u || S.sUp[id] || S.stars < u.cost) { if (u && !S.sUp[id]) sfx('no'); return; }
  S.stars -= u.cost;
  S.sUp[id] = 1;
  cardCache = null;
  note('🌠 Sternen-Upgrade: ' + u.name, 'pink');
  sfx('rare');
  if (id === 'st7') { S.opts.autoBuy = true; updateSegs(); say(pick(Q.autobuy)); }
  supSig = ''; expSig = '';
  afterChange();
  updatePrestige();
}
// Fabrik-Automatik: kauft das Günstigste mit dem besten Verhältnis
function autoBuy() {
  if (!S.sUp.st7 || !S.opts.autoBuy) return;
  let bought = 0;
  for (let k = 0; k < 25; k++) {
    const ups = UPGRADES.filter(u => upAvail(u) && u.cost <= S.fish).sort((a, b) => a.cost - b.cost);
    if (ups.length) { S.fish -= ups[0].cost; S.up[ups[0].id] = 1; bought++; continue; }
    let best = -1, bestV = 0;
    for (let i = 0; i < B.length; i++) {
      const c = costOf(i, 1);
      if (c > S.fish) continue;
      const v = B[i].cps * bMult(i) / c;
      if (v > bestV) { bestV = v; best = i; }
    }
    if (best < 0) break;
    S.fish -= costOf(best, 1);
    S.b[best]++;
    bought++;
  }
  if (bought) { S.autoBought = (S.autoBought || 0) + bought; afterChange(); }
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
  skinCache = null;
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
    addCoins(fresh.length * 3, true);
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
  checkSkins(silent);
  return fresh.length;
}
function checkSkins(silent) {
  let n = 0;
  SKINS.forEach(sk => {
    if (S.skins[sk.id] || !sk.test) return;
    let ok = false;
    try { ok = sk.test(); } catch (e) {}
    if (!ok) return;
    S.skins[sk.id] = 1; S.skinNew[sk.id] = 1; n++;
    skinCache = null;
    if (!silent) {
      note((sk.src === 'egg' ? '🥚 Geheimer Skin entdeckt: ' : '🎨 Neuer Skin freigeschaltet: ') + sk.name + '!', 'pink');
      sfx('rare');
    }
  });
  if (n) { wardSig = ''; packSig = ''; if (activePanel === 'ward') renderWard(true); updateBadges(); }
  return n;
}
function checkCos(silent) {
  let n = 0;
  COS.forEach(c => {
    if (!S.cosU[c.id] && c.test()) {
      S.cosU[c.id] = 1; n++;
      if (!silent) { note('🎀 Neues Accessoire (Reiter „Skins“): ' + c.icon + ' ' + c.name, 'pink'); cosFresh++; }
    }
  });
  if (n) { wardSig = ''; if (activePanel === 'ward') renderWard(true); }
  return n;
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
    { k: 'fever', w: owned.length ? 12 : 0 }, { k: 'catnip', w: 8 }, { k: 'card', w: 5 }, { k: 'coins', w: 7 }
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
  } else if (kind === 'coins') {
    const c = addCoins(rnd(8, 20) * gp);
    if (refs.stage) floatAt(x, y, '+' + c + ' 🪙', true);
    note('🪙 Ein Goldfisch voller Katzentaler: +' + c + '!', 'pink');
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
  const gain = Math.max(cps() * 60, clickValue() * 30, 25) * mouseMult();
  earn(gain);
  floatAt(r.left + r.width / 2, r.top, '+' + fmt(gain), true);
  note('🐁 ' + fill(pick(MOUSE_CAUGHT), { f: fmt(gain) }), '', true);
  if (Math.random() < 0.3) { const c = addCoins(rnd(3, 8)); note('🐁 Die Maus hatte ' + c + ' Katzentaler in der Tasche!', 'pink'); }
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
    if (Math.random() < 0.5) note('🐁 ' + pick(MOUSE_MISSED), '', true);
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
    const gain = Math.max(cps() * 30, clickValue() * 20, 30) * (S.pUp.p25 ? 10 : 1);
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
  if (Math.random() < 0.2) { const c = addCoins(rnd(5, 12)); note('🟤 Und ganz unten im Haarball: ' + c + ' Katzentaler!', 'pink'); }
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
  arcSig = '';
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
    const c = addCoins(h / 2);
    note('🔴 Laserjagd vorbei: ' + h + ' Treffer, +' + fmt(f) + ' Fische, +' + c + ' 🪙. ' + rating, 'pink');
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
  const gain = Math.max(250, cpsNoBuff() * 900 * (1 + 0.1 * Math.min(S.streak - 1, 10))) * (S.pUp.p22 ? 3 : 1);
  earn(gain);
  const coins = addCoins(20 + 4 * Math.min(S.streak, 10));
  const r = refs.daily.getBoundingClientRect();
  floatAt(r.left + r.width / 2, r.top - 10, '+' + fmt(gain), true);
  note('🥣 Tag ' + S.streak + ' in Folge! Der Napf war randvoll: +' + fmt(gain) + ' Fische und ' + coins + ' 🪙.' +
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
  S.exp.push({ d: id, start: now, end: now + expMinutes(d) * 60000, fish: expFish(d) });
  note('🧳 Aufbruch: ' + d.name + '! Zurück in ' + fmtDur(expMinutes(d)) + '.', 'pink');
  say(pick(Q.expStart));
  sfx('buy');
  expSig = '';
  renderExp(true);
  save();
}
function collectExp(k, quiet) {
  const e = S.exp[k];
  if (!e || Date.now() < e.end) return null;
  const d = DEST_BY_ID[e.d];
  S.exp.splice(k, 1);
  earn(e.fish);
  const coins = addCoins(d.coins);
  S.expDone++;
  S.expKinds[e.d] = (S.expKinds[e.d] || 0) + 1;
  const found = [];
  const dm = dropMult();
  if (Math.random() < Math.min(1, d.card * dm)) found.push(rollCard(d.boost));
  if (d.extra && Math.random() < Math.min(1, d.extra * dm)) found.push(rollCard(d.boost));
  if (!quiet) {
    openModal('<h3>🧳 Expedition zurück!</h3><p style="margin-bottom:6px"><b>' + d.icon + ' ' + esc(d.name) + '</b></p>' +
      '<p>' + esc(pick(EXP_REPORTS)) + '</p><div class="ccx-loot"><div>🐟 +' + fmt(e.fish) + ' Fische</div><div>🪙 +' + coins + ' Katzentaler</div>' +
      (found.length ? found.map(c => '<div>🃏 Eine Katzenkarte (' + RAR_BY_ID[c.r].name + ')</div>').join('') : '<div>🃏 Diesmal keine Karte dabei</div>') +
      '</div><div class="row"><button class="cc-btn pink" data-m="close">Super!</button></div>');
    say(pick(Q.expDone));
  }
  found.forEach(c => grantCard(c, 'auf einer Expedition'));
  sfx('coin');
  expSig = '';
  checkAch();
  renderExp(true);
  updateBadges();
  save();
  return { d: d, fish: e.fish, coins: coins, cards: found.length };
}
function collectAllExp() {
  let fishSum = 0, coinSum = 0, cards = 0, n = 0;
  for (let k = S.exp.length - 1; k >= 0; k--) {
    if (Date.now() < S.exp[k].end) continue;
    const r = collectExp(k, true);
    if (r) { fishSum += r.fish; coinSum += r.coins; cards += r.cards; n++; }
  }
  if (!n) return;
  note('🧳 ' + n + ' Expeditionen zurück: +' + fmt(fishSum) + ' Fische, +' + coinSum + ' 🪙' + (cards ? ', ' + cards + ' Karte' + (cards > 1 ? 'n' : '') : '') + '!', 'pink');
  say(pick(Q.expDone));
}
function expAgain(k) {
  const e = S.exp[k];
  if (!e) return;
  const id = e.d;
  collectExp(k, true);
  note('🧳 Beute abgeholt – und gleich wieder los!', 'pink');
  startExp(id);
}

/* ================================================================
   AKTIONEN: Wiedergeburt, Name, Spielstand
   ================================================================ */
function rebirth() {
  const p = pendingLives();
  if (p < 1) return;
  confirmModal('🌟 Wiedergeburt',
    'Du verlierst alle Fische, Gebäude und Upgrades dieser Runde' + (S.exp.length ? ' und deine laufenden Expeditionen' : '') +
    '. Dafür bekommst du <b>' + fmt(p) + ' Leben</b> (+' + fmt(p * lifeStep() * 100) + ' % Produktion für immer) und <b>' + fmt(Math.min(300, p * 3)) + ' Katzentaler</b>. Erfolge, Karten, Skins und Outfits bleiben.',
    'Ja, wiedergeboren werden', () => {
      S.lives += p; S.livesEarned += p; S.ascensions++;
      addCoins(Math.min(300, p * 3), true);
      resetRun();
      note('🌟 Wiedergeboren! +' + fmt(p) + ' Leben', 'pink');
      say(pick(Q.rebirth));
      sfx('rebirth');
      afterReset();
    });
}
function resetRun() {
  S.fish = S.pUp.p26 ? 1e6 : S.pUp.p1 ? 1000 : 0;
  S.runFish = S.fish;
  S.b = B.map(() => 0);
  const keep = {};
  if (S.pUp.p12) SPECIAL.forEach(u => { if (S.up[u.id]) keep[u.id] = 1; });
  S.up = keep;
  S.exp = [];
  S.runStart = Date.now();
  buffs = []; combo = 0;
  upSig = ''; pupSig = ''; supSig = ''; expSig = ''; arcSig = '';
}
function afterReset() {
  setEvo(0, true);
  checkAch();
  rebuildUpgrades(true);
  updateBuildings();
  updatePrestige();
  updateBadges();
  afterChange();
  save();
}
function transcend() {
  const st = pendingStars();
  if (st < 1) return;
  confirmModal('🌠 Sternenwanderung',
    'Deine Katze geht auf eine Reise zu den Sternen. Du verlierst <b>alle Fische, Gebäude, Upgrades, Leben' + (S.sUp.st10 ? '' : ' und Dauer-Upgrades') + '</b> und beginnst ganz von vorn.<br><br>' +
    'Dafür bekommst du <b>' + fmt(st) + ' Sternenstaub</b> (+' + fmt(st * 10) + ' % Produktion für immer) für die mächtigsten Upgrades im Spiel. Erfolge, Karten, Skins, Katzentaler und Spielhallen-Rekorde bleiben.',
    'Zu den Sternen!', () => {
      S.stars += st; S.starsEarned += st; S.transcends++;
      S.lives = S.sUp.st2 ? 10 : 0;
      S.livesEarned = S.sUp.st2 ? 10 : 0;
      if (!S.sUp.st10) S.pUp = {};
      S.allTime = 0;
      resetRun();
      note('🌠 Sternenwanderung! +' + fmt(st) + ' Sternenstaub', 'pink');
      say(pick(Q.transcend));
      sfx('ult');
      if (refs.stage && !reducedMotion()) { refs.stage.classList.remove('evoflash'); void refs.stage.offsetWidth; refs.stage.classList.add('evoflash'); }
      afterReset();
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
  if (/hund|dog|wau|wuff|bello|welpe/.test(low)) {
    S.flags.dog = 1;
    S.flags.dogTries = (S.flags.dogTries || 0) + 1;
    say(S.flags.dogTries >= 3 ? 'Na gut. Wenn du unbedingt einen Hund willst … schau mal in die Skins. 🙄' : pick(Q.dog));
    checkAch(); save(); return;
  }
  S.name = (v && v !== DEFAULT_NAME) ? v : '';
  refs.title.textContent = factoryName();
  if (/yuumi/.test(low)) { S.flags.self = 1; say(pick(Q.self)); }
  else if (/kiryu/.test(low)) { S.flags.kiryu = 1; say(pick(Q.kiryu)); }
  else if (/^\s*42\s*$/.test(low) || /zweiundvierzig/.test(low)) { S.flags.answer = 1; say(pick(Q.answer)); sfx('rare'); }
  else if (/miau|meow|mew/.test(low)) { S.flags.miau = 1; say(pick(Q.miau)); sfx('meow'); }
  else if (/konami|uuddlrlrba|↑↑↓↓←→←→ba/.test(low.replace(/\s+/g, ''))) konami();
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
  confirmModal('🗑️ Alles zurücksetzen?', 'Fische, Erfolge, Karten, Skins, Katzentaler, Leben und Sternenstaub sind danach <b>für immer weg</b>.', 'Ja, alles löschen', () => {
    const keepOpts = S.opts;
    S = freshState();
    S.opts = keepOpts;
    achN = 0; buffs = []; combo = 0; cardCache = null; skinCache = null;
    upSig = ''; pupSig = ''; supSig = ''; expSig = ''; cardsSig = ''; wardSig = ''; achSig = ''; packSig = ''; arcSig = '';
    achFresh = 0; cosFresh = 0;
    if (laser) endLaser(true);
    if (arc) closeGame();
    if (packView) closePack();
    save();
    refs.hint.classList.remove('gone');
    refs.title.textContent = factoryName();
    checkAch(true);
    applySkin(true);
    rebuildUpgrades(true);
    updateBuildings();
    showPanel('shop');
    render();
    note('Spiel zurückgesetzt. Yuumi tut so, als wäre nichts gewesen.');
  }, true);
}

/* ================================================================
   EASTER EGGS
   ================================================================ */
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiPos = 0, typed = '', moonTaps = 0, moonLast = 0, milkTaps = [], bookTaps = 0, bookLast = 0, purrTimer = null, fishRainUntil = 0;

function eggKey(e) {
  if (!visible || arc || packView || modalOpen) return;
  const tg = e.target && e.target.tagName;
  if (tg === 'INPUT' || tg === 'TEXTAREA') return;
  const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
  konamiPos = (k === KONAMI[konamiPos]) ? konamiPos + 1 : (k === KONAMI[0] ? 1 : 0);
  if (konamiPos === KONAMI.length) { konamiPos = 0; konami(); }
  if (e.key && e.key.length === 1) {
    typed = (typed + e.key.toLowerCase()).slice(-12);
    if (typed.endsWith('miau')) { typed = ''; eggMiau(); }
    if (typed.endsWith('fisch')) { typed = ''; fishRain(); }
  }
}
function konami() {
  const first = !S.flags.konami;
  S.flags.konami = 1;
  say(pick(Q.konami), 4000);
  sfx('power');
  if (refs.stage && !reducedMotion()) { refs.stage.classList.add('retro'); setTimeout(() => refs.stage.classList.remove('retro'), 3500); }
  checkAch();
  if (first) note('🎮 Uralter Code erkannt! Ein geheimer Skin wartet im Reiter „Skins“.', 'pink');
  save();
}
function eggMiau() {
  S.flags.miau = 1;
  say(pick(Q.miau));
  sfx('meow');
  checkAch();
}
function fishRain() {
  S.flags.fishrain = 1;
  fishRainUntil = Date.now() + 8000;
  say(pick(Q.fishrain));
  checkAch();
}
function fishRainTick() {
  if (Date.now() > fishRainUntil || !visible || reducedMotion() || refs.rain.children.length > 40) return;
  for (let k = 0; k < 2; k++) {
    const d = document.createElement('div');
    d.className = 'cc-drop rainbow';
    d.textContent = pick(['🐟', '🐠', '🐡', '🐟']);
    d.style.left = rnd(0, 94) + '%';
    d.style.fontSize = rnd(18, 34) + 'px';
    d.style.animationDuration = rnd(2.5, 4.5) + 's';
    d.addEventListener('animationend', () => d.remove());
    refs.rain.appendChild(d);
  }
}
function moonTap() {
  const now = Date.now();
  moonTaps = now - moonLast < 2500 ? moonTaps + 1 : 1;
  moonLast = now;
  refs.moon.classList.remove('boop'); void refs.moon.offsetWidth; refs.moon.classList.add('boop');
  sfx('tick');
  if (moonTaps >= 9) {
    moonTaps = 0;
    const first = !S.flags.moon;
    S.flags.moon = 1;
    say(pick(Q.moon), 4200);
    sfx('rare');
    checkAch();
    if (first) note('🧀 Der Mond ist aus Käse! Ein geheimer Skin wartet im Reiter „Skins“.', 'pink');
    save();
  } else if (moonTaps === 5) say('Hör auf, den Mond anzustupsen. Er ist empfindlich.');
}
function milkTap() {
  const now = Date.now();
  milkTaps = milkTaps.filter(x => now - x < 3000);
  milkTaps.push(now);
  if (milkTaps.length >= 7) {
    milkTaps = [];
    const first = !S.flags.milk;
    S.flags.milk = 1;
    say(pick(Q.milk), 3500);
    sfx('pop');
    checkAch();
    if (first) note('🥛 Neues Accessoire: Milchbart! Schau in die Skins.', 'pink');
    save();
  }
}
function bookTap(cx, cy) {
  const r = refs.cat.getBoundingClientRect();
  if (!r.width) return;
  const vx = (cx - r.left) / r.width * 440, vy = (cy - r.top) / r.height * 430;
  const now = Date.now();
  if (vx > 10 && vx < 140 && vy > 250 && vy < 410) {
    bookTaps = now - bookLast < 1500 ? bookTaps + 1 : 1;
    bookLast = now;
    if (bookTaps >= 5) {
      bookTaps = 0;
      S.flags.book = 1;
      say(pick(Q.book), 3800);
      checkAch();
    }
  } else bookTaps = 0;
}
function purrStart() {
  clearTimeout(purrTimer);
  purrTimer = setTimeout(() => {
    S.flags.purr = 1;
    sfx('purr');
    say(pick(Q.purr), 3200);
    try { if (navigator.vibrate) navigator.vibrate([30, 40, 30, 40, 30, 40, 30]); } catch (e) {}
    const r = refs.catwrap.getBoundingClientRect(), sr = refs.stage.getBoundingClientRect();
    for (let k = 0; k < 4; k++) setTimeout(() => sparks(r.left - sr.left + r.width * rnd(0.3, 0.7), r.top - sr.top + r.height * 0.3, '💗'), k * 160);
    checkAch();
  }, 3000);
}
function purrStop() { clearTimeout(purrTimer); }
function tickerTap() {
  S.flags.tickerTaps = (S.flags.tickerTaps || 0) + 1;
  if (S.flags.tickerTaps === 10) { say(pick(Q.ticker)); checkAch(); }
}
function dateEggs() {
  const d = new Date();
  if (d.getMonth() === 3 && d.getDate() === 1 && !S.flags.april) {
    S.flags.april = 1;
    setTimeout(() => { if (visible) say(pick(Q.april), 4500); }, 2500);
  }
  if (d.getHours() === 0 && d.getMinutes() === 0) S.flags.midnight = 1;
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
    roboAcc += Math.min(dt, 5) * (S.pUp.p27 ? 5 : 1);
    let taps = 0;
    while (roboAcc >= 1 && taps < 30) { roboAcc -= 1; taps++; earn(clickValue()); }
    if (taps && visible && refs.robo && !reducedMotion()) { refs.robo.classList.remove('tap'); void refs.robo.offsetWidth; refs.robo.classList.add('tap'); }
  }

  // Combo verfällt
  if (combo && now - lastClickAt > comboWindow() + 200) { combo = 0; updateCombo(false); setEvo(0); }

  // Laserjagd
  if (laser) {
    if (now >= laser.end) endLaser();
    else {
      if (now >= laser.next) moveDot();
      setText(refs.laserHud, '🔴 Laserjagd · ' + Math.ceil((laser.end - now) / 1000) + ' s · 🎯 ' + laser.hits + ' Treffer');
    }
  }

  // Ereignisse nur, wenn das Spiel sichtbar ist (und keine Spielhalle offen)
  if (visible && !document.hidden && !arc) {
    if (!goldenEl && now >= nextGolden) spawnGolden();
    if (!mouseEl && !laser && S.allTime >= 300 && now >= nextMouse) {
      if (reducedMotion()) nextMouse = now + mouseDelay(); else spawnMouse();
    }
    if (!cukeEl && S.opts.cuke && S.allTime >= 2e4 && now >= nextCuke) spawnCuke();
    if (S.clicks > 0 && !idleSaid && now - lastManualClick > 75000) { idleSaid = true; say(pick(Q.idle)); }
    if (tickN % 3 === 0) spawnPart();
    fishRainTick();
  }

  if (tickN % 10 === 0) autoBuy();
  if (tickN % 5 === 0) {
    if (visible) {
      const h = new Date().getHours();
      if (h < 5) S.flags.night = 1;
      if (S.clicks > 0 && now - lastManualClick > 600000) S.flags.patient = 1;
      dateEggs();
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
    purrStart();
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => refs.cat.addEventListener(ev, purrStop));
  refs.cat.addEventListener('contextmenu', e => e.preventDefault());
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
      case 'panel': showPanel(t.getAttribute('data-p')); if (t.id === 'cc-coins') scrollToPanel(); break;
      case 'buymode': { const m = t.getAttribute('data-m'); S.buyMode = m === 'max' ? 'max' : parseInt(m, 10); updateSegs(); updateBuildings(); break; }
      case 'sellmode': S.sellMode = t.getAttribute('data-v') === '1'; updateSegs(); updateBuildings(); break;
      case 'buyB': buyBuilding(parseInt(t.getAttribute('data-i'), 10)); break;
      case 'buyU': buyUpgrade(t.getAttribute('data-id')); break;
      case 'buyall': buyAllUpgrades(); break;
      case 'buyP': buyPup(t.getAttribute('data-id')); break;
      case 'buyS': buyStar(t.getAttribute('data-id')); break;
      case 'upmore': upExpanded = !upExpanded; rebuildUpgrades(true); break;
      case 'rebirth': rebirth(); break;
      case 'transcend': transcend(); break;
      case 'opt': {
        const k = t.getAttribute('data-k');
        S.opts[k] = !S.opts[k];
        if (k === 'bubbles' && !S.opts.bubbles) hideBubble();
        if (k === 'fx') applySkin();
        updateSegs(); save(); break;
      }
      case 'notes': S.opts.notes = t.getAttribute('data-v'); updateSegs(); save(); break;
      case 'fmt': S.opts.fmt = t.getAttribute('data-v'); numFmt = S.opts.fmt; upSig = ''; pupSig = ''; supSig = ''; expSig = ''; achSig = ''; packSig = ''; arcSig = ''; wardSig = ''; updateSegs(); rebuildUpgrades(true); updateBuildings(); save(); break;
      case 'ach': achInfo(t.getAttribute('data-id'), t); break;
      case 'cardinfo': cardInfo(t.getAttribute('data-id')); break;
      case 'wear': wear(t.getAttribute('data-slot'), t.getAttribute('data-id')); break;
      case 'skin': skinInfo(t.getAttribute('data-id')); break;
      case 'wfilter': wardFilter = t.getAttribute('data-v'); renderWard(true); break;
      case 'pack': buyPack(t.getAttribute('data-id')); break;
      case 'cardpack': buyCardPack(); break;
      case 'play': openGame(t.getAttribute('data-g')); break;
      case 'arcopen': showPanel('arcade'); scrollToPanel(); break;
      case 'export': refs.code.value = exportString(); refs.code.select(); refs.codemsg.textContent = 'Code erzeugt – kopiere ihn und bewahre ihn gut auf.';
        try { if (navigator.clipboard) navigator.clipboard.writeText(refs.code.value).then(() => { refs.codemsg.textContent = '✓ Code erzeugt und in die Zwischenablage kopiert.'; }, () => {}); } catch (err) {}
        break;
      case 'import':
        if (!refs.code.value.trim()) { refs.codemsg.textContent = 'Füge zuerst einen Code in das Feld ein.'; break; }
        confirmModal('📥 Spielstand laden?', 'Dein aktueller Spielstand wird durch den Code ersetzt.', 'Ja, laden', () => {
          if (importString(refs.code.value)) {
            buffs = []; combo = 0; upSig = ''; pupSig = ''; supSig = ''; expSig = ''; cardsSig = ''; wardSig = ''; achSig = ''; packSig = ''; arcSig = '';
            refs.title.textContent = factoryName();
            applySkin(true); rebuildUpgrades(true); updateBuildings(); updateSegs(); render();
            refs.codemsg.textContent = '✓ Spielstand geladen.';
          } else refs.codemsg.textContent = '⚠ Dieser Code ist ungültig.';
        });
        break;
      case 'reset': hardReset(); break;
      case 'rename': openRename(); break;
      case 'title': tapTitle(); break;
      case 'daily': claimDaily(); break;
      case 'laser': if (t.id === 'cc-arc-laser') scrollToStage(); startLaser(); break;
      case 'hairball': openHairball(); break;
      case 'expgo': startExp(t.getAttribute('data-id')); break;
      case 'expget': collectExp(parseInt(t.getAttribute('data-k'), 10)); break;
      case 'expall': collectAllExp(); break;
      case 'expagain': expAgain(parseInt(t.getAttribute('data-k'), 10)); break;
      case 'expopen': showPanel('exp'); scrollToPanel(); break;
      case 'bubble': hideBubble(); break;
      case 'ticker': nextNews(); tickerTap(); break;
      case 'moon': moonTap(); break;
      case 'milk': milkTap(); break;
    }
  });

  refs.modal.addEventListener('click', e => {
    if (e.target === refs.modal) { modalAct('close'); return; }
    const b = e.target.closest('[data-m]');
    if (b && !b.disabled) modalAct(b.getAttribute('data-m'));
  });
  refs.modal.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); modalAct('ok'); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modalOpen) { modalAct('close'); return; }
    if (e.key === 'Escape' && packView && !arc) { closePack(); return; }
    eggKey(e);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  window.addEventListener('beforeunload', save);
}
function scrollToPanel() {
  if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
    const pe = document.getElementById('cc-p-' + activePanel);
    if (pe) pe.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
}
function scrollToStage() {
  if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches && refs.stage) refs.stage.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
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
  applySkin(true);
  const away = (Date.now() - S.lastSave) / 1000;
  lastTick = Date.now();
  tkNoBuff = cpsNoBuff(); tkKit = kittenMult(); tkPerm = permMult(); curCps = tkNoBuff;
  let offline = null;
  if (had && away > 60) {
    const g = advance(away);
    const done = S.exp.filter(e => Date.now() >= e.end).length;
    if (g >= 1) offline = { t: Math.min(away, offlineCap()), real: away, f: g, exp: done };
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
  if (migrated) {
    openModal('<h3>🎉 Yuumis Fischfabrik 3.0</h3><p>Dein Spielstand wurde übernommen – und es gibt jede Menge Neues:</p>' +
      '<div class="ccx-loot" style="text-align:left"><div>🕹️ <b>Spielhalle</b> mit 4 Minispielen</div><div>🎨 <b>' + SKINS.length + ' Skins</b> mit Animationen – plus Ultimate-Skins</div>' +
      '<div>🎁 <b>Skin-Packs</b> und Werkstatt</div><div>🃏 <b>' + CARDS.length + ' Katzenkarten</b></div><div>🏭 <b>' + B.length + ' Gebäude</b> mit je ' + TIER_REQ.length + ' Stufen</div>' +
      '<div>🌠 <b>Sternenwanderung</b> – die zweite Wiedergeburt</div><div>🥚 Viele geheime Easter Eggs …</div></div>' +
      '<p>Als Willkommensgeschenk bekommst du <b>' + fmt(S.flags.welcomeCoins || 150) + ' Katzentaler 🪙</b> für deine bisherigen Erfolge. Viel Spaß!</p>' +
      '<div class="row"><button class="cc-btn" data-m="close">Später</button><button class="cc-btn pink" data-m="packs">🎁 Zu den Packs</button></div>', act => { if (act === 'packs') showPanel('packs'); });
  }
  if (offline && offline.real > 300) {
    openModal('<h3>👋 Willkommen zurück!</h3><p>Du warst ' + fmtTime(offline.real) + ' weg. Deine Katzen haben in der Zeit weitergearbeitet:</p>' +
      '<div class="ccx-loot"><div>🐟 +' + fmt(offline.f) + ' Fische' + (offline.real > offline.t ? ' <small>(max. ' + fmtTime(offlineCap()) + ')</small>' : '') + '</div>' +
      '<div>⚙️ Offline-Leistung: ' + Math.round(offlineEff() * 100) + ' %</div>' +
      (offline.exp ? '<div>🧳 ' + offline.exp + ' Expedition' + (offline.exp > 1 ? 'en sind' : ' ist') + ' zurück!</div>' : '') +
      (dailyReady() ? '<div>🥣 Der Futternapf ist voll!</div>' : '') + '</div>' +
      '<div class="row"><button class="cc-btn pink" data-m="close">Weiterspielen</button></div>');
  } else if (offline) note('👋 ' + fill(pick(WELCOME), { t: fmtTime(offline.t), f: fmt(offline.f) }), 'pink');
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
  quizCoins();
  render();
  if (!greeted) { greeted = true; setTimeout(() => { if (visible) greet(); }, 700); }
}
// Katzentaler aus den täglichen Rätseln (raetsel.js) abholen
function quizCoins() {
  let n = 0;
  try { n = parseInt(localStorage.getItem('lol_quiz_coins'), 10) || 0; localStorage.removeItem('lol_quiz_coins'); } catch (e) {}
  if (n > 0) {
    addCoins(n, true);
    note('🧩 Belohnung aus den Rätseln: +' + fmt(n) + ' Katzentaler!', 'pink');
    sfx('coin');
    save();
  }
}
function hide() {
  visible = false;
  if (!inited) return;
  if (goldenEl) removeGolden(false);
  if (cukeEl) removeCuke('silent');
  if (mouseEl) mouseGone('silent');
  if (laser) endLaser(true);
  if (arc) { if (arc.state === 'play') arcPause(); closeGame(); }
  if (packView) closePack();
  hideBubble();
  save();
}

window.CatGame = {
  init: init, show: show, hide: hide,
  _dbg: {
    get S() { return S; }, set S(v) { S = v; },
    cps: cps, cpsNoBuff: cpsNoBuff, clickValue: clickValue, costOf: costOf, tick: tick, fmt: fmt, buyBuilding: buyBuilding,
    buyUpgrade: buyUpgrade, buyPup: buyPup, buyStar: buyStar, clickCat: clickCat, spawnGolden: spawnGolden, clickGolden: clickGolden,
    goldenEffect: goldenEffect, pendingLives: pendingLives, pendingStars: pendingStars, advance: advance, checkAch: checkAch, rebuildUpgrades: rebuildUpgrades,
    showPanel: showPanel, render: render, spawnMouse: spawnMouse, catchMouse: catchMouse, spawnCuke: spawnCuke, removeCuke: removeCuke,
    startLaser: startLaser, hitDot: hitDot, endLaser: endLaser, claimDaily: claimDaily, startExp: startExp, collectExp: collectExp,
    grantCard: grantCard, rollCard: rollCard, wear: wear, wearSkin: wearSkin, rebirth: rebirth, transcend: transcend, setName: setName, openHairball: openHairball,
    buyPack: buyPack, buyCardPack: buyCardPack, closePack: closePack, flipPackCard: flipPackCard, craftSkin: craftSkin, rollPack: rollPack,
    openGame: openGame, closeGame: closeGame, arcEnd: arcEnd, get arc() { return arc; }, applySkin: applySkin, setEvo: setEvo,
    konami: konami, moonTap: moonTap, milkTap: milkTap, autoBuy: autoBuy, buyAllUpgrades: buyAllUpgrades, afterChange: afterChange,
    get combo() { return combo; }, get laser() { return laser; }, get buffs() { return buffs; }, ACH: ACH, CARDS: CARDS, COS: COS, SKINS: SKINS, GAMES: GAMES,
    cardBonus: cardBonus, save: save, uniqueCards: uniqueCards, skinCount: skinCount, permMult: permMult, catSVG: catSVG
  }
};
})();
