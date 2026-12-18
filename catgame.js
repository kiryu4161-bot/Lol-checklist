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
   DATEN: Gebäude (36)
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
    desc: 'Am Anfang war der Fisch. Und er war gut.' },
  { name: 'Katzenkönigreich', plural: 'Katzenkönigreiche', icon: '🏰', base: 2e34, cps: 2.9e23,
    desc: 'Ein ganzes Königreich, regiert von einer Katze auf einem Samtkissen. Steuern werden in Fisch bezahlt.',
    tiers: ['Thron aus Kissen', 'Königliche Leckerli-Steuer', 'Hofnarr mit Laserpointer', 'Burggraben voller Sahne', 'Ritter der Kratzbaumrunde', 'Goldene Krone', 'Ewige Katzen-Dynastie'] },
  { name: 'Schnurr-Symphonie', plural: 'Schnurr-Symphonien', icon: '🎻', base: 2.65e35, cps: 1.9e24,
    desc: 'Tausend Katzen schnurren im Takt. Die Fische tanzen freiwillig ins Netz.',
    tiers: ['Stimmgabel aus Fischgräte', 'Erste Geige', 'Schnurr-Chor', 'Pfoten-Dirigentin', 'Konzert im Mondschein', 'Welttournee', 'Die Sinfonie des Universums'] },
  { name: 'Zeitlose Bibliothek', plural: 'Zeitlose Bibliotheken', icon: '📚', base: 3.5e36, cps: 1.25e25,
    desc: 'Jedes Buch, das je geschrieben wurde. Alle handeln von Fisch.',
    tiers: ['Leseecke mit Decke', 'Lesezeichen aus Katzenminze', 'Fliegende Bücher', 'Verbotene Abteilung', 'Bibliothekarin mit Brille', 'Unendliche Regale', 'Das Buch aller Bücher'] },
  { name: 'Sternbild Katze', plural: 'Katzen-Sternbilder', icon: '✨', base: 4.6e37, cps: 8.2e25,
    desc: 'Die Sterne haben sich zu einer Katze umgeordnet. Sie zeigen auf den Futternapf.',
    tiers: ['Polarstern-Schnurrhaare', 'Milchstraßen-Napf', 'Kometenschweif', 'Nebelfell', 'Galaktische Pfoten', 'Supernova-Augen', 'Die ewige Himmelskatze'] },
  { name: 'Fischfluss der Ewigkeit', plural: 'Ewige Fischflüsse', icon: '🌊', base: 6.1e38, cps: 5.4e26,
    desc: 'Ein Fluss, der durch Zeit und Raum fließt. Die Fische springen direkt in den Napf.',
    tiers: ['Steg aus Treibholz', 'Wasserfall-Rutsche', 'Strömungs-Magie', 'Flussgeister', 'Regenbogen-Brücke', 'Quelle aller Fische', 'Das ewige Meer'] },
  { name: 'Das Große Kissen', plural: 'Große Kissen', icon: '🛏️', base: 8e39, cps: 3.5e27,
    desc: 'Das Ende aller Dinge ist ein Nickerchen. Auf diesem Kissen. Für immer.',
    tiers: ['Extra-weiche Füllung', 'Sonnenplatz', 'Wärmflasche', 'Schnurr-Resonanz', 'Kissen-Universum', 'Das letzte Nickerchen', 'Der ewige Schlaf (mit Snacks)'] }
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
  { id: 'ar2', cost: 1e10, icon: '🏆', name: 'Highscore-Wand', desc: 'Rekord-Boni aus der Spielhalle zählen doppelt (bis 20 % pro Spiel).',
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
  { id: 'p28', cost: 500, icon: '💗', name: 'Starke Leben', desc: 'Jedes Leben bringt +1,5 % statt +1 % Produktion.' },
  { id: 'p29', cost: 750, icon: '🏢', name: 'Katzen-Konzern', desc: '+100 % Produktion.' },
  { id: 'p17', cost: 999, icon: '💎', name: 'Das neunte Leben', desc: '+100 % Produktion. Mehr Leben geht nicht. Oder?' },
  { id: 'p31', cost: 1500, icon: '🔟', name: 'Das zehnte Leben', desc: 'Doch, es geht mehr! Produktion ×3.' },
  { id: 'p32', cost: 3000, icon: '♾️', name: 'Unsterblichkeit', desc: 'Produktion ×5. Wer braucht schon neun Leben?' },
  { id: 'p33', cost: 45, icon: '🏠', name: 'Katzenhaus', desc: 'Der Fabrik-Bonus aus dem Katzenzimmer ist 50 % stärker.' },
  { id: 'p34', cost: 90, icon: '🎣', name: 'Profi-Angel', desc: 'Beim Angeln gibt es doppelt so viele Katzentaler.' },
  { id: 'p35', cost: 180, icon: '🧶', name: 'Wollspinnerei', desc: 'Du bekommst 50 % mehr Wolle.' },
  { id: 'p36', cost: 350, icon: '🏆', name: 'Rekordjagd', desc: 'Die Grenze für den Spielhallen-Rekord-Bonus steigt um 5 % pro Spiel.' },
  { id: 'p37', cost: 600, icon: '🌧️', name: 'Fischregen', desc: 'Produktion ×1,5.' },
  { id: 'p38', cost: 5000, icon: '🌟', name: 'Das elfte Leben', desc: 'Produktion ×3. Die Katzen haben aufgehört zu zählen.' },
  { id: 'p39', cost: 12000, icon: '🐈', name: 'Katzengöttin', desc: 'Produktion ×5. Alle Fische verneigen sich.' }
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
  { id: 'st13', cost: 50, icon: '🌌', name: 'Die unendliche Katze', desc: 'Produktion ×100. Das Universum ist offiziell eine Katzenfabrik.' },
  { id: 'st14', cost: 80, icon: '🏠', name: 'Sternenkätzchen', desc: 'Der Fabrik-Bonus aus dem Katzenzimmer ist doppelt so stark.' },
  { id: 'st15', cost: 120, icon: '🐾', name: 'Sternenpfoten', desc: 'Klicks ×10.' },
  { id: 'st16', cost: 200, icon: '🪐', name: 'Planetenfabrik', desc: 'Produktion ×3, Gebäude 10 % günstiger.' },
  { id: 'st17', cost: 500, icon: '💫', name: 'Urknall', desc: 'Produktion ×10. Alles beginnt von vorn – nur mit mehr Fisch.' }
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
  { id: 'c', name: 'Gewöhnlich', color: '#a7b0ba', wool: 5, craft: 40, bonus: 0.5 },
  { id: 'r', name: 'Selten', color: '#4fa3ff', wool: 12, craft: 100, bonus: 1 },
  { id: 'e', name: 'Episch', color: '#b06bff', wool: 30, craft: 260, bonus: 2 },
  { id: 'l', name: 'Legendär', color: '#ffc44d', wool: 75, craft: 650, bonus: 4 },
  { id: 'u', name: 'Ultimate', color: '#ff5fa2', wool: 200, craft: 1600, bonus: 8 }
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
  { id: 'sk8', name: 'Champion', r: 'e', src: 'ms', hint: 'Schaffe in den 4 klassischen Spielhallen-Spielen mindestens 300 Punkte', test: () => GAMES.slice(0, 4).every(g => arcBest(g.id) >= 300), d: 'Trainiert täglich. Hauptsächlich das Liegen.',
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
   SKINS: Neue Skins (Teil 3)
   ================================================================ */
const SANTA_TOP = '<path d="M126 150C122 92 170 44 232 44C292 44 334 88 352 150C336 132 320 120 300 116C304 124 306 134 306 142Z" fill="#d9363e" stroke="#8a1a22" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M118 150Q225 112 332 150" stroke="#ffffff" stroke-width="24" stroke-linecap="round" fill="none"/><circle cx="354" cy="156" r="18" fill="#ffffff" stroke="#e6e0ea" stroke-width="3"/>';
const SKINS_NEW = [
  /* ---------- Gewöhnlich ---------- */
  { id: 'sn1', name: 'Karamell', r: 'c', src: 'pack', d: 'Süß, klebrig und schmilzt bei jeder Streicheleinheit dahin.',
    p: { fur: '#f2c08a', body: '#e8ae72', line: '#b9783e', belly: '#fff0dc', earIn: '#ffb0a0', mark: null, pat: 'swirl', patC: '#d18f4e', eye: '#6a3a1a', whisker: '#f6d6b0', cheek: '#ff9f80' } },
  { id: 'sn2', name: 'Honigbiene', r: 'c', src: 'pack', d: 'Summt nicht, schnurrt aber. Und sammelt Fisch statt Nektar.',
    p: { fur: '#ffd84a', body: '#ffcc2a', line: '#a87a00', belly: '#fff4c0', earL: '#2b2731', earR: '#2b2731', earIn: '#ffb0a0', mark: null, pat: 'stripes', patC: '#2b2731', patW: 12, eye: '#2b2731', whisker: '#c9a020' },
    front: () => '<g stroke="#2b2731" stroke-width="3" fill="none" stroke-linecap="round"><path d="M196 118q-12-36-30-44M254 118q12-36 30-44"/></g><circle cx="164" cy="72" r="8" fill="#2b2731"/><circle cx="286" cy="72" r="8" fill="#2b2731"/>' },
  { id: 'sn3', name: 'Nebelgrau', r: 'c', src: 'pack', d: 'Taucht morgens auf wie Nebel über dem Teich. Und verschwindet beim Staubsauger.',
    p: { fur: '#c9ced8', body: '#bcc2ce', line: '#8a93a6', belly: '#eef0f5', earIn: '#e9b6c8', mark: null, pat: 'dots', patC: '#e6e9f0', patO: 0.6, patR: 6, eyes: 'slit', eye: '#e8b64a', whisker: '#e6e9f0' } },
  { id: 'sn4', name: 'Himbeere', r: 'c', src: 'pack', d: 'Pinkfarben, mit Kernchen und ziemlich frech.',
    p: { fur: '#ff8fae', body: '#ff7aa0', line: '#d84a76', belly: '#ffe0ea', earIn: '#ffd0dc', mark: '#c43a66', mark2: '#ff9fbf', pat: 'seeds', patC: '#ffd6e2', eye: '#5a1a30', whisker: '#ffc0d2', seed: 19 } },
  { id: 'sn5', name: 'Espresso', r: 'c', src: 'pack', d: 'Klein, dunkel, stark. Weckt dich um fünf Uhr morgens.',
    p: { fur: '#5a3c2c', body: '#4e3324', line: '#2a1a10', belly: '#c8a080', earIn: '#d89a8a', mark: '#f2d8b8', mark2: null, eyes: 'slit', eye: '#ffb84a', whisker: '#b08a6a', mouth: '#f2d8b8', nose: '#e8a0a0', cheek: null } },
  { id: 'sn6', name: 'Pfefferminz', r: 'c', src: 'pack', d: 'Frisch wie ein Bonbon. Schmeckt aber nicht so.',
    p: { fur: '#ffffff', body: '#f6fbff', line: '#cfdce6', belly: '#ffffff', earIn: '#ffb8c8', mark: '#e0394f', mark2: null, pat: 'candy', patC: '#e0394f', patO: 0.75, eye: '#2a6a4a', whisker: '#d8e4ea' } },
  /* ---------- Selten ---------- */
  { id: 'sn7', name: 'Kirschblüte', r: 'r', src: 'pack', d: 'Blüht jedes Frühjahr auf. Und haart dabei rosa.',
    p: { fur: '#ffe6ee', body: '#ffd8e4', line: '#eaa6bc', belly: '#fff6f9', earIn: '#ff9fbf', mark: '#ff7aa8', mark2: '#ffc0d6', pat: 'dots', patC: '#ffffff', patO: 0.8, patR: 5, eye: '#7a3a5a', whisker: '#f5c4d4', sp1: '#ffb0cc', sp2: '#ffffff' },
    front: () => flowerSVG(300, 132, '#ffc0d6') + flowerSVG(318, 156, '#ffffff') + flowerSVG(284, 158, '#ff9fbf') },
  { id: 'sn8', name: 'Lebkuchen', r: 'r', src: 'pack', d: 'Frisch aus dem Ofen. Bitte nicht anknabbern – sie knabbert zurück.',
    p: { fur: '#c98a4e', body: '#bd7c40', line: '#7a4a1e', belly: null, earIn: '#e6b080', mark: null, eye: '#2a1a0a', eyes: 'round', whisker: null, cheek: '#e0526a', nose: '#e0526a', mouth: '#ffffff' },
    front: () => '<g fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"><path d="M140 140q10-8 20 0t20 0M270 140q10-8 20 0t20 0M150 290q10 8 20 0t20 0t20 0t20 0t20 0t20 0t20 0"/><path d="M128 252q-12 6-8 18M322 252q12 6 8 18"/></g>' +
      '<circle cx="225" cy="330" r="9" fill="#e0526a" stroke="#ffffff" stroke-width="3"/><circle cx="225" cy="366" r="9" fill="#5fae5a" stroke="#ffffff" stroke-width="3"/><circle cx="225" cy="398" r="9" fill="#ffd24a" stroke="#ffffff" stroke-width="3"/>' },
  { id: 'sn9', name: 'Schneeflocke', r: 'r', src: 'pack', d: 'Jede Schneeflocke ist einzigartig. Diese hier ist außerdem eine Katze.',
    p: { fur: '#f2f8ff', body: '#e4f0ff', line: '#a8c4e8', belly: '#ffffff', earIn: '#bfe0ff', mark: null, pat: 'frost', patC: '#bfe0ff', eye: '#3a7ad8', whisker: '#d6e6f8', sp1: '#bfe8ff', sp2: '#ffffff' },
    front: (u, p, C) => '<g' + C('ck-spin') + ' style="transform-origin:225px 142px" stroke="#8fc4f0" stroke-width="3.5" stroke-linecap="round" fill="none"><path d="M225 124v36M209 133l32 18M209 151l32-18"/><path d="M219 126l6 6 6-6M219 158l6-6 6 6"/></g>' },
  { id: 'sn10', name: 'Sushi-Rolle', r: 'r', src: 'pack', d: 'Reis, Lachs und eine Portion Selbstbewusstsein.',
    p: { fur: '#ffffff', body: '#fbfbfb', line: '#d8d8e0', belly: '#ffffff', earIn: '#ffb6a6', mark: null, pat: 'dots', patC: '#eeeef4', patR: 4, eye: '#2a2a3a', whisker: '#e0e0e8' },
    front: () => '<path d="M120 318q105 30 210 0v48q-105 30-210 0z" fill="#1f3a2a" stroke="#0e1e14" stroke-width="3"/><path d="M128 330q97 26 194 0" stroke="#2f5a3e" stroke-width="3" fill="none"/>' +
      '<g transform="translate(225 116)"><rect x="-50" y="-16" width="100" height="30" rx="14" fill="#ff8a5a" stroke="#d8603a" stroke-width="3"/><path d="M-34-12l12 22M-12-14l12 24M10-14l12 24M32-12l10 18" stroke="#ffd8c8" stroke-width="4" stroke-linecap="round"/></g>' },
  /* ---------- Episch ---------- */
  { id: 'sn11', name: 'Zuckerfee', r: 'e', src: 'pack', d: 'Erfüllt Wünsche. Hauptsächlich die nach Süßigkeiten.',
    p: { grad: ['#ffe0f0', '#f0d0ff', '#d0e6ff'], line: '#d0a0e0', belly: '#ffffff', earIn: '#ff9fd6', mark: '#ff6fbf', markShape: 'star', mark2: '#ffd24a', pat: 'candy', patC: '#ffffff', patO: 0.5, eye: '#7a3aa8', whisker: '#e8c8f5', sp1: '#ff9fd6', sp2: '#9fd8ff' },
    back: (u, p, C) => XT.angelWings(u, p, C),
    front: () => '<g stroke="#e0a82e" stroke-width="2.5" stroke-linejoin="round"><path d="M190 120l8-34 14 22 13-30 13 30 14-22 8 34z" fill="#ffe27a"/></g><circle cx="225" cy="96" r="6" fill="#ff6fbf"/>' },
  { id: 'sn12', name: 'Vulkan', r: 'e', src: 'pack', d: 'Unter der rauen Schale brodelt es. Vor allem kurz vor dem Abendessen.',
    p: { fur: '#3a2a2a', body: '#2e2020', line: '#120a0a', belly: '#4a3434', earIn: '#ff7a2a', mark: '#ffb02a', markShape: 'drop', pat: 'bolts', patC: '#ff6a1a', patO: 0.85, eyes: 'glow', eye: '#ffb02a', whisker: '#7a5a50', mouth: '#ff9a4a', nose: '#ff6a1a', cheek: null, glow: '#ff7a2a', sp1: '#ff9a2a', sp2: '#ffd24a' },
    front: (u, p, C) => XT.horns('#4a3030', '#120a0a') + '<g' + C('ck-flick') + '><path d="M210 92c-6-14 4-26 12-30-2 10 8 14 6 26-2 8-14 10-18 4z" fill="#ff9a2a"/><path d="M216 92c-2-8 2-14 6-16 0 6 4 8 2 14-2 4-6 4-8 2z" fill="#ffe27a"/></g>' },
  { id: 'sn13', name: 'Astronautin', r: 'e', src: 'pack', d: 'Kleiner Schritt für eine Katze, riesiger Sprung zum Futternapf.',
    p: { fur: '#f2f4fa', body: '#e2e6f0', line: '#9aa4b8', belly: '#ffffff', earIn: '#ffb0c4', mark: null, pat: 'stars', patC: '#c8d0e8', eye: '#1f2a5a', whisker: '#c8cede', book: '#2a3a7a', spine: '#1a2450', trim: '#c8d0e8', bstar: '#ffe27a' },
    front: (u, p, C) => '<circle cx="225" cy="206" r="134" fill="#bfe0ff" opacity=".16" stroke="#e6ecf6" stroke-width="9"/><path d="M130 130a134 134 0 0 1 60-50" stroke="#ffffff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".85"/>' +
      '<rect x="168" y="316" width="114" height="58" rx="12" fill="#c8d0e0" stroke="#7a849a" stroke-width="3"/><circle cx="196" cy="345" r="9" fill="#e0394f"/><circle cx="225" cy="345" r="9" fill="#5fae5a"/><circle cx="254" cy="345" r="9" fill="#ffd24a"/>' +
      '<path d="M225 72V40" stroke="#9aa4b8" stroke-width="5"/><circle cx="225" cy="36" r="9" fill="#e0394f"' + C('ck-pulse') + '/>' },
  { id: 'sn14', name: 'Disco', r: 'e', src: 'pack', rootCls: 'ck-rainbow', d: 'Bewegt sich nur im Takt. Der Takt ist sehr langsam.',
    p: { grad: ['#e8e8f0', '#b8bccc', '#8a90a8'], line: '#5a6078', belly: '#f4f4fa', earIn: '#ff9fd6', mark: '#ff5fa2', pat: 'facets', patC: '#ffffff', patO: 0.55, shine: true, eye: '#2a2a4a', whisker: '#ffffff', sp1: '#ff5fa2', sp2: '#5fd8ff' },
    front: () => '<g><rect x="150" y="186" width="68" height="36" rx="14" fill="#ff5fa2" opacity=".85" stroke="#2a2a3a" stroke-width="4"/><rect x="232" y="186" width="68" height="36" rx="14" fill="#5fd8ff" opacity=".85" stroke="#2a2a3a" stroke-width="4"/><path d="M218 200h14" stroke="#2a2a3a" stroke-width="4"/></g>' },
  /* ---------- Legendär ---------- */
  { id: 'sn15', name: 'Weihnachtself', r: 'l', src: 'pack', d: 'Packt Geschenke ein. Und setzt sich danach in den Karton.',
    p: { fur: '#fff6ee', body: '#2f8a4e', line: '#1a5a30', belly: '#e0394f', earIn: '#ffb0c4', mark: null, eye: '#1f5a3a', whisker: '#e6dcd2', cheek: '#ff8a9a', paw: '#e0394f', tail: '#2f8a4e', tip: '#ffffff', book: '#e0394f', spine: '#a8202e', trim: '#ffd24a', bookIcon: 'star', sp1: '#ffd24a', sp2: '#e0394f' },
    front: (u, p, C) => '<path d="M120 140C140 70 220 30 300 60C330 72 360 60 384 36C372 80 340 110 300 120C260 124 230 116 330 150Z" fill="#2f8a4e" stroke="#1a5a30" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M116 150Q225 108 334 150" stroke="#e0394f" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M128 148Q225 112 322 148" stroke="#ffd24a" stroke-width="4" stroke-dasharray="8 10" fill="none"/>' +
      '<g' + C('ck-sway') + ' style="transform-origin:384px 36px"><circle cx="388" cy="44" r="13" fill="#ffd24a" stroke="#b8860b" stroke-width="3"/><path d="M380 46h16" stroke="#8a6200" stroke-width="2"/></g>' +
      '<path d="M134 298l20 22 18-20 18 22 18-20 18 22 18-22 18 20 18-22 18 20 20-22" stroke="#e0394f" stroke-width="10" fill="none" stroke-linejoin="round"/>',
    evo1: (u, p, C) => '<g' + C('ck-float2') + '><rect x="40" y="330" width="50" height="40" rx="5" fill="#e0394f"/><rect x="60" y="330" width="10" height="40" fill="#ffd24a"/><rect x="360" y="340" width="44" height="34" rx="5" fill="#5b8fd6"/><rect x="377" y="340" width="10" height="34" fill="#ffffff"/></g>',
    evo2: (u, p, C) => '<g' + C('ck-tw') + '>' + star5(225, 30, 22, '#ffe27a') + '</g>' },
  { id: 'sn16', name: 'Meerjungkatze', r: 'l', src: 'pack', d: 'Schwimmt lieber, als dass sie läuft. Fängt die Fische direkt vor Ort.',
    p: { grad: ['#9ff0e0', '#4ac0c8', '#2a7aa8'], line: '#145a7a', belly: '#e8fffa', earIn: '#ffb0d0', mark: '#ffffff', markShape: 'drop', pat: 'scales', patC: '#c8fff4', patO: 0.55, eye: '#145a7a', whisker: '#bff4ec', sp1: '#ffffff', sp2: '#9ff0e0' },
    tailX: () => '<path d="M355 235c-26-26-46-24-56-14 18 2 30 10 38 22-14-2-30 6-36 18 16-6 34-6 54-26z" fill="#4ac0c8" stroke="#145a7a" stroke-width="3" stroke-linejoin="round"/>',
    front: () => '<g transform="translate(296 128) rotate(16)"><path d="M0 0l-18-28q18-14 36 0z" fill="#ffd0e0" stroke="#d86a9a" stroke-width="2.5"/><path d="M0 0l-9-26M0 0v-28M0 0l9-26" stroke="#d86a9a" stroke-width="2"/></g>' +
      '<g fill="#ffffff" opacity=".85"><circle cx="390" cy="200" r="7"/><circle cx="402" cy="172" r="5"/><circle cx="394" cy="150" r="3.5"/></g>',
    evo1: (u, p, C) => '<g' + C('ck-float2') + ' fill="none" stroke="#c8fff4" stroke-width="3"><circle cx="70" cy="200" r="12"/><circle cx="56" cy="160" r="8"/><circle cx="80" cy="128" r="5"/></g>',
    evo2: (u, p, C) => '<ellipse cx="225" cy="410" rx="170" ry="24" fill="#4ac0c8" opacity=".35"' + C('ck-pulse') + '/>' },
  { id: 'sn17', name: 'Ninja', r: 'l', src: 'pack', d: 'Lautlos, schnell und unsichtbar. Außer beim Futternapf, da ist sie sehr laut.',
    p: { fur: '#2a2830', body: '#222028', line: '#0c0b10', belly: '#34323c', earIn: '#d06a8a', mark: null, eyes: 'slit', eye: '#ffd24a', whisker: '#5a5868', mouth: '#d8d0e0', nose: '#ff8fb0', cheek: null, book: '#1a1820', spine: '#0c0b10', trim: '#e0394f', bookIcon: 'star', bstar: '#e0394f', sp1: '#e0394f', sp2: '#c8c8d8' },
    front: (u, p, C) => '<path d="M114 168Q225 128 336 168l-2 22Q225 152 116 190z" fill="#e0394f" stroke="#8f1222" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="200" y="148" width="50" height="26" rx="5" fill="#c8ccd8" stroke="#5a6078" stroke-width="3"/><path d="M214 161h22M225 152v18" stroke="#5a6078" stroke-width="3"/>' +
      '<g' + C('ck-sway') + ' style="transform-origin:336px 176px"><path d="M336 176c24 4 44 18 56 40M336 176c26-6 48 0 64 16" stroke="#e0394f" stroke-width="10" stroke-linecap="round" fill="none"/></g>',
    evo1: (u, p, C) => '<g' + C('ck-spin') + ' style="transform-origin:72px 140px"><path d="M72 112l8 20 20 8-20 8-8 20-8-20-20-8 20-8z" fill="#c8ccd8" stroke="#5a6078" stroke-width="3"/><circle cx="72" cy="140" r="5" fill="#5a6078"/></g>',
    evo2: (u, p, C) => '<g' + C('ck-smoke') + '><ellipse cx="225" cy="400" rx="190" ry="34" fill="#5a5868" opacity=".35"/></g>' },
  /* ---------- Ultimate ---------- */
  { id: 'su8', name: 'Sakura-Kaiserin', r: 'u', src: 'pack', d: 'Unter ihrem Baum blühen die Kirschen das ganze Jahr. Und es regnet Leckerli.',
    fx: { bg: 'radial-gradient(120% 80% at 50% 20%,#ffd6e6 0%,#b04a7a 55%,#2a0a1a 100%)', aura: 'rgba(255,160,200,.5)', rays: 'rgba(255,214,230,.2)', orbit: ['firefly', 'firefly', 'star'], part: 'feather', click: 'star', color: '#ffb0cc' },
    p: { grad: ['#fff0f6', '#ffc0d8', '#e88ab0'], line: '#a8406a', belly: '#ffffff', earIn: '#ff7aa8', mark: '#ff4f8a', markShape: 'star', mark2: '#ffd24a', pat: 'dots', patC: '#ffffff', patO: 0.7, patR: 5, eyes: 'glow', eye: '#ff4f8a', whisker: '#ffd0e0', mouth: '#a8406a', nose: '#ff4f8a', cheek: '#ff7aa8', book: '#a8406a', spine: '#7a2048', trim: '#ffd24a', sp1: '#ffb0cc', sp2: '#ffffff' },
    back: (u, p, C) => '<g' + C('ck-sway') + '><path d="M40 420C60 300 30 200 90 120" stroke="#6a3a2a" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M80 200c-30-20-50-10-60 10M70 150c20-30 50-30 70-20" stroke="#6a3a2a" stroke-width="9" fill="none" stroke-linecap="round"/>' +
      [[90, 110, 40], [40, 180, 32], [130, 150, 30], [30, 120, 26], [110, 210, 24]].map(c => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#ffc0d8" opacity=".9"/>').join('') + '</g>',
    front: () => flowerSVG(150, 118, '#ffffff') + flowerSVG(300, 118, '#ffc0d8') + '<g stroke="#b8862a" stroke-width="2.5" stroke-linejoin="round"><path d="M192 116l6-28 12 18 15-26 15 26 12-18 6 28z" fill="#ffe27a"/></g>' + flowerSVG(225, 96, '#ff7aa8'),
    evo1: (u, p, C) => '<g' + C('ck-float2') + '>' + flowerSVG(390, 170, '#ffc0d8') + flowerSVG(60, 330, '#ffffff') + flowerSVG(400, 330, '#ff9fbf') + '</g>',
    evo2: (u, p, C) => XT.halo(u, p, C, '#ffb0cc') },
  { id: 'su9', name: 'Polarnacht', r: 'u', src: 'pack', d: 'Tanzt mit den Polarlichtern. Die Polarlichter sind ein bisschen eifersüchtig.',
    fx: { bg: 'linear-gradient(180deg,#0a1a3a 0%,#06223a 50%,#020814 100%)', aura: 'rgba(120,255,200,.4)', rays: 'rgba(160,120,255,.18)', orbit: ['crystal', 'star', 'crystal'], part: 'snow', click: 'crystal', color: '#9ff0d0' },
    p: { grad: ['#e8fff6', '#9ff0d0', '#6a8ae8', '#4a3aa8'], line: '#1a1a5a', belly: '#f0fffa', earIn: '#9ff0d0', mark: '#ffffff', markShape: 'star', mark2: '#9ff0d0', pat: 'frost', patC: '#ffffff', patO: 0.6, eyes: 'glow', eye: '#9ff0d0', whisker: '#c8f8e8', mouth: '#1a1a5a', nose: '#8a7aff', cheek: null, book: '#1a1a5a', spine: '#0a0a3a', trim: '#9ff0d0', bstar: '#ffffff', sp1: '#9ff0d0', sp2: '#c8b4ff' },
    back: (u, p, C) => '<g' + C('ck-flow') + ' fill="none" stroke-linecap="round" opacity=".75"><path d="M10 120C90 60 160 160 230 90S360 40 440 110" stroke="#7affc8" stroke-width="18"/><path d="M0 170C80 110 170 200 240 140S370 90 440 160" stroke="#a88aff" stroke-width="12"/><path d="M20 70C110 30 170 100 240 50S360 10 430 60" stroke="#5fd8ff" stroke-width="8"/></g>',
    front: () => '<g stroke="#5fb8e8" stroke-width="3" stroke-linejoin="round"><polygon points="176,122 184,82 198,116" fill="#e8fff6"/><polygon points="204,114 216,62 230,112" fill="#9ff0d0"/><polygon points="226,112 240,62 252,114" fill="#e8fff6"/><polygon points="254,116 268,82 274,122" fill="#9ff0d0"/></g>',
    evo1: (u, p, C) => XT.crystalWings(C),
    evo2: (u, p, C) => '<g fill="none" stroke="#9ff0d0" stroke-width="4"><circle cx="225" cy="260" r="150" class="ck-ripple"/><circle cx="225" cy="260" r="150" class="ck-ripple ck-d2"/></g>' }
];
SKINS_NEW.forEach(s => {
  const sec = SKINS.findIndex(x => x.src === 'egg');
  if (sec >= 0) SKINS.splice(sec, 0, s); else SKINS.push(s);
  SKIN_BY_ID[s.id] = s;
  if (s.src === 'pack') PACK_SKINS.push(s);
});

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
    ctrl: 'Tippen = springen, nochmal tippen = Doppelsprung, länger halten = höher. Tastatur: Leertaste oder ↑.' },
  { id: 'memo', name: 'Katzen-Memory', icon: '🃏', unlock: 0, color: '#f28bab',
    desc: 'Finde die Kätzchen-Paare! Drei Runden, jede ein bisschen größer. Serien bringen Extrapunkte.',
    ctrl: 'Tippe zwei Karten an. Am Anfang darfst du kurz spicken.' },
  { id: 'flap', name: 'Yuumi-Flug', icon: '📖', unlock: 500, color: '#b48bd6',
    desc: 'Flieg auf dem Zauberbuch durch die Bibliothek! Weich den Bücherregalen aus, sammle Fische und goldene Seiten.',
    ctrl: 'Tippen = flattern. Tastatur: Leertaste oder ↑.' },
  { id: 'merge', name: 'Katzen-Merge', icon: '🫙', unlock: 5000, color: '#f2b14e',
    desc: 'Lass Kätzchen ins Glas fallen. Zwei gleiche werden zu einer größeren Katze – schaffst du die Regenbogenkatze?',
    ctrl: 'Finger ziehen zum Zielen, loslassen zum Fallenlassen. Tastatur: ← → und Leertaste.' }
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
  ['Tipp: Ab drei Milliarden Fischen kannst du wiedergeboren werden – mit dauerhaften Boni.', () => S.allTime > 3e8 && S.ascensions === 0]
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
  memo: ['Gut gemerkt! Fast so gut wie eine Katze, die weiß, wo die Leckerli sind.', 'Die Kätzchen sind beeindruckt. Ein bisschen.', 'Memory-Meisterin in Ausbildung!'],
  flap: ['Gegen ein Regal geflogen. Bücher sind eben hart.', 'Das Zauberbuch braucht eine Pause.', 'Bibliotheksausweis entzogen. Bis morgen!'],
  merge: ['Das Glas ist voll! So viele Katzen auf einmal.', 'Ein Katzenturm bis zur Decke!', 'Mehr Katzen passen wirklich nicht rein.'],
  plat: ['Vom Staubsauger erwischt! Das Trauma sitzt tief.', 'In die Lücke gefallen. Die Lücke freut sich.', 'Eine Gurke! Natürlich war es eine Gurke.', 'Gestolpert. Das passiert den Besten. Und den Katzen.']
};
const PACK_WOOL_TXT = ['Doppelt? Kein Problem – daraus wird Wolle.', 'Schon da! Die Katze hat den Skin zu Wollresten verarbeitet.', 'Das hast du schon. Dafür gibt es Wolle.'];

/* ================================================================
   TEXTE: Neue Sprüche (Teil 3)
   ================================================================ */
[
  ['general', [
    'Ich habe heute schon dreimal geschlafen. Produktiver Tag.',
    'Weißt du, was besser ist als ein Fisch? Zwei Fische.',
    'Ich habe beschlossen, dass ab heute jeder Tag Fischtag ist.',
    'Wenn ich lange genug auf den Napf starre, füllt er sich. Das ist Wissenschaft.',
    'Ich bin nicht faul. Ich bin im Energiesparmodus.',
    'Mein Lieblingshobby? Dinge vom Tisch schubsen. Mein zweites: Fisch.',
    'Ich habe einen Plan. Er beinhaltet Fisch und ein Nickerchen.',
    'Psst. Ich glaube, der Staubsauger plant etwas.',
    'Hast du gerade „Leckerli“ gesagt? Ich habe „Leckerli“ gehört.',
    'Ich habe dich lieb. Fast so sehr wie Thunfisch.',
    'Mein Fell ist heute besonders flauschig. Du darfst kurz staunen.',
    'Ein Karton! … Ach nein, nur ein Schatten. Enttäuschend.',
    'Die Fische hier sind so frisch, die schwimmen noch in meinen Träumen.',
    'Ich habe heute gelernt, wie man Türen öffnet. Das bleibt unter uns.',
    'Wusstest du, dass Katzen 70 % ihres Lebens schlafen? Ich arbeite an 80.',
    'Bitte nicht stören. Ich denke gerade sehr intensiv an nichts.',
    'Ich bin eine Katze von Welt. Meine Welt ist dieses Kissen.',
    'Ich mag dich. Sag es niemandem, ich habe einen Ruf zu verlieren.',
    'Eben ist ein Vogel vorbeigeflogen. Ich habe ihn sehr streng angesehen.',
    'Klicken ist gut. Streicheln ist besser. Fisch ist am besten.',
    'Ich hab da hinten etwas gefunden. Es war mal eine Socke.',
    'Ich weiß nicht, was ein Montag ist, aber ich mag ihn nicht.',
    'Wenn du mich brauchst: Ich bin auf der Heizung.',
    'Mein Schwanz hat eben ganz allein gewackelt. Unheimlich.',
    'Lass uns heute etwas Verrücktes machen. Zum Beispiel: zweimal frühstücken.',
    'Ich bin ein Profi. Ich habe einen Abschluss in Schnurren.',
    'Ich habe meine Pfoten heute zwölfmal geputzt. Sie glänzen.',
    'Habe ich erwähnt, dass ich Hunger habe? Nein? Ich habe Hunger.',
    'Die Fabrik läuft super. Ich bin ein Genie. Du hilfst auch ein bisschen.',
    'Wenn ich groß bin, werde ich ein Kartonkönig.'
  ]],
  ['idle', [
    'Ich warte. Ich bin sehr gut im Warten. Fast so gut wie im Schlafen.',
    'Huhu? Die Fische vermissen dich. Ich auch. Ein bisschen.',
    'Wenn du nicht bald zurückkommst, setze ich mich auf deine Tastatur.',
    'Ich habe in der Zwischenzeit drei Pläne geschmiedet. Alle mit Fisch.'
  ]],
  ['combo', ['Mehr! Mehr! Mehr!', 'Ich schnurre im Takt!', 'Hör ja nicht auf!', 'Das ist ein Weltrekord. Bestimmt.']],
  ['rich', ['Ich bade jetzt in Fischen. Wie Dagobert, nur mit Fell.', 'Ich habe einen Steuerberater. Er ist eine Maus.', 'Reich sein ist toll. Aber Streicheln ist unbezahlbar.']],
  ['morning', ['Guten Morgen! Ich habe dir eine Socke aufs Bett gelegt. Gern geschehen.', 'Der frühe Vogel fängt den Wurm. Die frühe Katze fängt den Vogel. Nicht wirklich. Ich hab geschlafen.']],
  ['evening', ['Zeit für Decke, Kakao und mich auf deinem Schoß.', 'Der Sonnenuntergang ist schön. Aber hast du schon mal einen Fisch gesehen?']],
  ['night', ['Um drei Uhr nachts renne ich immer durch die Wohnung. Tradition.', 'Ich höre Geräusche. Wahrscheinlich Fische. Oder Gespenster. Oder Fischgespenster.']],
  ['ach', ['Schon wieder ein Erfolg! Ich lasse mir einen Pokal gravieren.', 'Wir sind ein tolles Team. Ich bin der wichtigere Teil.', 'Erfolg Nummer … ich habe aufgehört zu zählen. Pfoten reichen nicht.']],
  ['wear', ['Ich bin bereit für den Laufsteg.', 'Fotografier mich! Nein, warte, von links.', 'Die anderen Katzen werden SO neidisch sein.']],
  ['buyFirst', ['{icon} {name}! Ich wusste, dass wir es uns leisten können.', 'Ein {name}? Ich nehme das Zimmer mit Aussicht.']],
  ['cardNew', ['Willkommen im Team! Die Kaffeemaschine ist da drüben. Kaffee gibt es keinen.', 'Eine neue Kollegin! Hoffentlich teilt sie ihre Leckerli.']],
  ['daily', ['Der Napf! Der wunderbare, volle Napf!', 'Ich habe den ganzen Tag auf diesen Moment gewartet. Seit fünf Minuten.']],
  ['rebirth', ['Ein neues Leben! Ich nehme diesmal das mit dem Extra-Thunfisch.', 'Wiedergeboren und hungriger denn je.']]
].forEach(x => { if (Q[x[0]]) x[1].forEach(t => Q[x[0]].push(t)); });

[
  ['Katzenzimmer-Umfrage: 100 % der Kätzchen bevorzugen das Himmelbett. Die restlichen 0 % schlafen im Karton.'],
  ['Eilmeldung: Kätzchen lernt „Pfötchen“. Experten sprechen von einer Sensation.'],
  ['Tierheim meldet Rekord: Alle Kätzchen wollen zu dir. Grund: das Aquarium.'],
  ['Gurke im Teich gesichtet! Anwohnende Katzen springen vorsorglich einen Meter hoch.'],
  ['Neue Studie: Katzen, die „Bleh“ machen, sind 40 % glücklicher. Die Zunge war nicht verfügbar für einen Kommentar.'],
  ['Bibliothekarin entsetzt: Katze fliegt auf Zauberbuch durch die Lesesäle.'],
  ['Merge-Weltmeisterschaft: Regenbogenkatze sorgt für Tränen im Publikum.'],
  ['Mondfisch gesichtet! Anglerinnen bleiben die ganze Nacht am Teich.'],
  ['Memory-Profi erinnert sich an 20 Kätzchen. Den eigenen Schlüssel findet sie trotzdem nicht.'],
  ['Wetterbericht: Morgen Fischregen, am Nachmittag vereinzelt Leckerli.'],
  ['Katzenkönigreich ruft Feiertag aus. Anlass: Dienstag.'],
  ['Schnurr-Symphonie ausverkauft. Zuschauer schlafen nach fünf Minuten ein. Kritiker: „Perfekt.“'],
  ['Forschung: Das Große Kissen ist das bequemste Objekt im Universum. Gegenstimmen schlafen gerade.'],
  ['Adventskalender-Skandal: Katze öffnet alle Türchen auf einmal. Bereut nichts.'],
  ['Kätzchen träumt von Fischen. Das Kätzchen daneben träumt von dem Kätzchen, das von Fischen träumt.'],
  ['Zwei Katzen bekommen ein Baby. Es sieht aus wie beide gleichzeitig. Die Genetik staunt.'],
  ['Weihnachtsbaum fertig geschmückt. Eine Katze prüft gerade, ob die Kugeln herunterfallen. Sie fallen herunter.'],
  ['Laserpointer-Hersteller meldet Rekordumsatz. Der rote Punkt ist weiter flüchtig.'],
  ['Katze verweigert das Baden. Wieder. Zum 400. Mal.'],
  ['Brotlaib-Pose offiziell zur Kunstform erklärt.']
].forEach(n => NEWS.push(n));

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
  plat: ['Parkour-Pfote', 'Staubsauger-Flüchtling', 'Mondläuferin'],
  memo: ['Gutes Gedächtnis', 'Elefanten-Katze', 'Memory-Legende'],
  flap: ['Bücherwurm', 'Bibliotheks-Pilotin', 'Zauberbuch-Ass'],
  merge: ['Katzenstapler', 'Glas voller Glück', 'Regenbogen-Züchterin']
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
    sold: 0, titleTaps: 0, flags: {}, pet: null, home: null, pets2: []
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
  f.home = petHomeLoad(o.home, o.pet);
  f.pet = petLoad(o.pet, f.home);
  f.pets2 = Array.isArray(o.pets2) ? o.pets2.map(x => petLoad(x, f.home)).filter(Boolean).slice(0, 3) : [];
  if (!f.pet && f.pets2.length) f.pet = f.pets2.shift();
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
      const add = c.v * lv * (c.b === 'prod' || c.b === 'click' || c.b === 'all' ? 0.5 : 1);
      if (c.b === 'all') {
        cardCache.prod = (cardCache.prod || 0) + add;
        cardCache.click = (cardCache.click || 0) + add;
      } else cardCache[c.b] = (cardCache[c.b] || 0) + add;
    });
    if (uniqueCards() >= CARDS.length) cardCache.prod = (cardCache.prod || 0) + 15;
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
function recordCap() { return (S.up.ar2 ? 20 : 10) + (S.pUp.p36 ? 5 : 0); }
function recordBonus(id) { return Math.min(recordCap(), arcBest(id) / (S.up.ar2 ? 50 : 100)); }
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
  n = Math.max(0, Math.floor(n * (1 + cardBonus('wool') / 100) * (S.pUp.p35 ? 1.5 : 1)));
  S.wool += n; S.woolAll += n;
  return n;
}

/* ---------- Multiplikatoren ---------- */
function milk() { return achN / 25; }
function discount() { return (S.pUp.p7 ? 0.95 : 1) * (S.sUp.st16 ? 0.9 : 1); }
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
function lifeStep() { return (S.pUp.p28 ? 0.015 : 0.01) * (S.sUp.st11 ? 2 : 1); }
function starMult() {
  return (1 + 0.1 * S.starsEarned) * (S.sUp.st1 ? 2 : 1) * (S.sUp.st12 ? 10 : 1) * (S.sUp.st13 ? 100 : 1) * (S.sUp.st16 ? 3 : 1) * (S.sUp.st17 ? 10 : 1);
}
function permMult() {
  return (1 + lifeStep() * S.livesEarned) * (S.pUp.p6 ? 1.1 : 1) * (S.pUp.p9 ? 1.25 : 1) * (S.pUp.p17 ? 2 : 1) *
    (S.pUp.p29 ? 2 : 1) * (S.pUp.p31 ? 3 : 1) * (S.pUp.p32 ? 5 : 1) * (S.pUp.p37 ? 1.5 : 1) * (S.pUp.p38 ? 3 : 1) * (S.pUp.p39 ? 5 : 1) *
    (1 + cardBonus('prod') / 100) * (1 + skinBonusPct() / 100) * (1 + arcadeBonusPct() / 100) * starMult() * petMult();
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
  if (S.sUp.st15) base *= 10;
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
const LIFE_BASE = 3e9;
function prestigeFor(all) { return Math.floor(Math.cbrt(all / LIFE_BASE)); }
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
  st.textContent = CSS + CSS_SKINS + CSS_UI + CSS_PET + CSS_PET_ROOM + CSS_PET_TOYS + CSS_PET_FAMILY + CSS_PET_FISH + CSS_PET_PHOTO + CSS_PET_POSES + CSS_PET_LIFE + CSS_PET_MORE + CSS_PET_CONTENT + CSS_PET_PLACES;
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
        '<button class="cc-act" id="cc-petbtn" data-act="petopen">🏠 Kätzchen</button>' +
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
      '<div class="cc-text">Eine Katze hat neun Leben. Bei der <b>Wiedergeburt</b> startest du neu – aber jedes Leben gibt dir dauerhaft <b>+1 % Produktion</b> und Punkte für mächtige Dauer-Upgrades. Erfolge, Karten, Skins, Katzentaler und Leben bleiben erhalten.</div>' +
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
    robo: $('cc-robo'), hint: $('cc-hint'), daily: $('cc-daily'), laser: $('cc-laser'), expBtn: $('cc-expbtn'), arcBtn: $('cc-arcbtn'), petBtn: $('cc-petbtn'), hairball: $('cc-hairball'),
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
    else if (k === 'hop') { tone(380, 760, 0.12, 'sine', 0.04); tone(760, 420, 0.1, 'sine', 0.03, 0.75); }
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
  const nextNeed = LIFE_BASE * Math.pow(S.livesEarned + p + 1, 3);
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
  if (refs.petBtn) {
    const pn = petNeedsCare();
    refs.petBtn.classList.toggle('glow', pn || !S.pet);
    const all = petAll(), nm = all.map(x => x.name);
    const names = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' & ' + nm[nm.length - 1] : nm[0];
    const ph = !S.pet ? '🏠 Kätzchen adoptieren' : '<span class="cz-minis">' + all.map(czMiniFace).join('') + '</span><span>' + esc(names) + (pn ? ' brauch' + (all.length > 1 ? 'en' : 't') + ' dich! ❗' : ' 💕') + '</span>';
    if (refs.petBtn.__h !== ph) { refs.petBtn.__h = ph; refs.petBtn.innerHTML = ph; }
  }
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
  h += '<div class="cc-text">Neue Skins gibt es in <b>Packs</b>, für Meilensteine und hinter geheimen Easter Eggs. Jeder Skin erhöht dauerhaft die Produktion (gewöhnlich +0,5 %, selten +1 %, episch +2 %, legendär +4 %, Ultimate +8 %). ' +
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
    '<h3>' + (secret ? 'Geheimer Skin' : esc(s.name)) + '</h3><p>' + rarTag(s.r) + ' <small>+' + loc(r.bonus, 0, 1) + ' % Produktion' + (s.r === 'u' ? ' · +50 % Klicks beim Tragen' : '') + '</small></p>' +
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
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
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
   MINISPIEL: Yuumi-Flug (Flappy) – auf einem Zauberbuch durch die Bibliothek
   ================================================================ */
GAME_IMPL.flap = function (api) {
  const G = 1500, FLAP = 470, VH = 700, FLOOR = 640;
  let W = 360, H = 640, K = 1, WW = 360;
  let t = 0, x = 0, speed = 170, passes = 0, fish = 0, pages = 0, dead = false, deadT = 0, waiting = true, quip = '', ended = false;
  let p = null, cols = [], items = [], parts = [], stars = [], clouds = [], shelves = [];
  let shield = 0, magnet = 0, nextCol = 0, nextPower = 14;
  const img = api.img, pal = api.pal;
  const BOOK = ['#e86a6a', '#f2b14e', '#6fae6a', '#5b8fd6', '#a678d6', '#e88ab8', '#4fb8b0', '#d98a44', '#8a6ad6'];
  function resize(w, h) {
    W = w; H = h; K = H / VH; WW = W / K;
    stars = []; clouds = []; shelves = [];
    const r = srng(4);
    for (let k = 0; k < 60; k++) stars.push({ x: r() * 2000, y: r() * 420, s: 0.6 + r() * 1.6, ph: r() * 6 });
    for (let k = 0; k < 7; k++) clouds.push({ x: r() * 1600, y: 60 + r() * 300, s: 0.6 + r() * 0.8 });
    for (let k = 0; k < 10; k++) shelves.push({ x: k * 210 + r() * 40, h: 220 + r() * 170, books: Array.from({ length: 9 }, () => ({ w: 8 + r() * 10, h: 0.6 + r() * 0.4, c: BOOK[(r() * BOOK.length) | 0] })) });
  }
  function reset() {
    t = 0; x = 0; speed = 170; passes = 0; fish = 0; pages = 0; dead = false; deadT = 0; waiting = true; ended = false; quip = '';
    shield = 0; magnet = 0; nextPower = 14;
    p = { y: VH * 0.42, vy: 0, rot: 0, flapT: 0 };
    cols = []; items = []; parts = [];
    nextCol = WW + 120;
    hud();
  }
  function hud() { api.hud('<span>📚 ' + passes + '</span><span>🐟 ' + fish + '</span>' + (shield ? '<span>🛡️</span>' : '') + (magnet > 0 ? '<span>🧲</span>' : '')); }
  function gapSize() { return Math.max(150, 215 - passes * 2.2); }
  function addCol() {
    const last = cols[cols.length - 1];
    const gap = gapSize(), cx = last ? last.x + nextCol : x + WW + 60;
    const minY = 90 + gap / 2, maxY = FLOOR - 60 - gap / 2;
    const cy = rnd(minY, maxY);
    const r = srng(Math.floor(cx));
    const mk = (from, to) => { const bs = []; let y = from; while (y < to) { const h = 16 + r() * 16; bs.push({ y: y, h: Math.min(h, to - y), c: BOOK[(r() * BOOK.length) | 0], off: (r() - 0.5) * 8, gold: r() < 0.12 }); y += h; } return bs; };
    const col = { x: cx, w: 76, cy: cy, gap: gap, top: mk(-40, cy - gap / 2), bot: mk(cy + gap / 2, FLOOR + 10), mv: passes > 14 && Math.random() < 0.35 ? rnd(30, 60) : 0, ph: Math.random() * 6, passed: false };
    col.top.reverse();
    cols.push(col);
    // Fische im Durchgang
    if (Math.random() < 0.75) items.push({ k: 'fish', x: cx + col.w / 2, y: cy + rnd(-gap * 0.2, gap * 0.2), col: col });
    if (Math.random() < 0.08) items.push({ k: 'page', x: cx + col.w / 2 + 120, y: rnd(150, 480) });
    if (passes >= nextPower) { items.push({ k: Math.random() < 0.5 ? 'shield' : 'magnet', x: cx + col.w / 2 + 130, y: rnd(180, 460) }); nextPower = passes + rnd(10, 16); }
    nextCol = Math.max(205, 270 - passes * 1.6);
  }
  function burst(px, py, cs, n, sp) {
    if (api.reduced) return;
    for (let k = 0; k < n; k++) parts.push({ x: px, y: py, vx: rnd(-1, 1) * (sp || 160), vy: rnd(-1, 1) * (sp || 160), life: rnd(0.4, 0.9), c: pick(cs), r: rnd(2, 5) });
  }
  function flap() {
    if (dead) return;
    if (waiting) waiting = false;
    p.vy = -FLAP; p.flapT = 0.25;
    api.sfx('hop');
    burst(WW * 0.3 - 20, p.y + 16, ['#fff6c8', '#ffd6f0', '#c8e6ff'], 4, 80);
  }
  function hit(why) {
    if (shield) { shield = 0; p.vy = -FLAP * 0.8; api.sfx('boing'); api.vib(40); burst(WW * 0.3, p.y, ['#8fd0ff', '#ffffff'], 16, 220); hud(); return false; }
    dead = true; quip = why; api.sfx('hit'); api.vib(140);
    burst(WW * 0.3, p.y, ['#ffffff', '#ffd6f0', '#f2b14e'], 22, 260);
    return true;
  }
  function update(dt) {
    t += dt;
    if (ended) return;
    if (waiting) { p.y = VH * 0.42 + Math.sin(t * 3) * 12; p.rot = 0; return; }
    if (!dead) {
      x += speed * dt;
      speed = Math.min(290, 170 + passes * 3.2);
      if (magnet > 0) { magnet -= dt; if (magnet <= 0) hud(); }
    }
    p.vy += G * dt;
    p.y += p.vy * dt;
    p.flapT = Math.max(0, p.flapT - dt);
    p.rot = clamp(p.vy / 900, -0.45, dead ? 1.6 : 0.9);
    const px = WW * 0.3;
    if (p.y < 20) { p.y = 20; p.vy = Math.max(0, p.vy); }
    if (!dead && p.y > FLOOR - 22) { if (hit('Bruchlandung auf dem Bibliotheksboden. Das Buch ist beleidigt.')) {} else p.y = FLOOR - 24; }
    if (dead) { deadT += dt; if (p.y > FLOOR - 18) { p.y = FLOOR - 18; p.vy = 0; } if (deadT > 1.1 && !ended) { ended = true; api.over(result()); } return; }
    // Säulen erzeugen
    let guard = 0;
    while ((!cols.length || cols[cols.length - 1].x - x < WW + 40) && guard++ < 6) addCol();
    cols = cols.filter(c => c.x - x > -120);
    items = items.filter(it => !it.got && it.x - x > -60);
    cols.forEach(c => {
      if (c.mv) { const off = Math.sin(t * 1.4 + c.ph) * c.mv; c.dy = off; } else c.dy = 0;
      const sx = c.x - x;
      if (!c.passed && sx + c.w < px - 14) { c.passed = true; passes++; api.sfx('tick'); hud(); if (passes % 10 === 0) { burst(px, p.y, ['#ffe27a', '#ffffff'], 18, 200); api.sfx('power'); } }
      if (px + 18 > sx && px - 18 < sx + c.w) {
        const top = c.cy + c.dy - c.gap / 2, bot = c.cy + c.dy + c.gap / 2;
        if (p.y - 16 < top || p.y + 18 > bot) hit(pick(['Gegen ein Bücherregal geflogen. Die Bibliothekarin schaut streng.', 'Autsch! Ein Lexikon. Band „K wie Katze“.', 'Zu viele Bücher, zu wenig Lücke.', 'Das Zauberbuch hat kurz geblinzelt. Schlechtes Timing.']));
      }
    });
    items.forEach(it => {
      const sx = it.x - x;
      let iy = it.y + (it.col && it.col.dy ? it.col.dy : 0);
      if (magnet > 0 && it.k === 'fish' && Math.abs(sx - px) < 220) { it.x -= (sx - px) * dt * 5; it.y += (p.y - iy) * dt * 5; }
      if (Math.abs(sx - px) < 30 && Math.abs(iy - p.y) < 32) {
        it.got = true;
        if (it.k === 'fish') { fish++; api.sfx('coin'); burst(px, p.y, ['#ffb347', '#fff6c8'], 6, 120); }
        else if (it.k === 'page') { pages++; api.sfx('power'); burst(px, p.y, ['#ffe27a', '#fff'], 14, 200); }
        else if (it.k === 'shield') { shield = 1; api.sfx('power'); }
        else if (it.k === 'magnet') { magnet = 7; api.sfx('power'); }
        hud();
      }
    });
    if (!api.reduced && Math.random() < dt * 30) parts.push({ x: px - 30, y: p.y + 14 + rnd(-6, 6), vx: -speed * 0.6 + rnd(-20, 20), vy: rnd(-20, 20), life: rnd(0.3, 0.6), c: pick(['#fff6c8', '#ffd6f0', '#c8e6ff']), r: rnd(1.5, 3.5) });
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; });
    parts = parts.filter(q => q.life > 0);
  }
  function result() {
    return { pts: passes * 12 + pages * 30 + fish * 2, fish: fish, why: quip || undefined, extra: '📚 ' + passes + ' Regale geschafft · 🐟 ' + fish + (pages ? ' · ✨ ' + pages + ' goldene Seiten' : '') };
  }
  function drawBook(ctx, bx, by, bw, bh, c, gold, off) {
    if (bh < 2) return;
    ctx.fillStyle = c; rr(ctx, bx + off, by, bw, bh - 1, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(bx + off + 4, by + 2, bw - 8, 2.2);
    ctx.fillStyle = gold ? '#ffe27a' : 'rgba(0,0,0,.14)'; ctx.fillRect(bx + off + bw * 0.3, by + bh * 0.3, bw * 0.4, Math.max(2, bh * 0.18));
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(bx + off, by + bh - 3, bw, 2);
  }
  function draw(ctx) {
    const prog = clamp(x / 9000, 0, 1);
    // Himmel: Tag → Abend → Nacht
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    const c1 = prog < 0.5 ? hexMix('#8fd0ff', '#f6a77a', prog * 2) : hexMix('#f6a77a', '#232a5e', (prog - 0.5) * 2);
    const c2 = prog < 0.5 ? hexMix('#e6f6ff', '#fbd8a6', prog * 2) : hexMix('#fbd8a6', '#5a4a8a', (prog - 0.5) * 2);
    sky.addColorStop(0, c1); sky.addColorStop(1, c2);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (prog > 0.45) { ctx.globalAlpha = clamp((prog - 0.45) * 3, 0, 1); stars.forEach(s => { const sx = ((s.x - x * 0.05) % (WW + 40) + WW + 40) % (WW + 40); ctx.fillStyle = '#fff'; ctx.globalAlpha *= 0.6 + Math.sin(t * 2 + s.ph) * 0.4; ctx.beginPath(); ctx.arc(sx * K, s.y * K, s.s * K, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = clamp((prog - 0.45) * 3, 0, 1); }); ctx.globalAlpha = 1; }
    // Mond/Sonne
    ctx.fillStyle = prog > 0.6 ? '#fff3c4' : '#fff6c8';
    ctx.beginPath(); ctx.arc(W * 0.78, (90 + prog * 40) * K, 30 * K, 0, Math.PI * 2); ctx.fill();
    // Wolken
    ctx.fillStyle = 'rgba(255,255,255,' + (0.85 - prog * 0.5) + ')';
    clouds.forEach(c => { const cx = (((c.x - x * 0.18) % (WW + 300)) + WW + 300) % (WW + 300) - 150; const cy = c.y; ctx.beginPath(); ctx.ellipse(cx * K, cy * K, 48 * c.s * K, 16 * c.s * K, 0, 0, Math.PI * 2); ctx.ellipse((cx + 26 * c.s) * K, (cy - 9) * K, 30 * c.s * K, 15 * c.s * K, 0, 0, Math.PI * 2); ctx.fill(); });
    // Ferne Regale (Silhouetten)
    shelves.forEach(s => {
      const sx = (((s.x - x * 0.35) % 2100) + 2100) % 2100 - 200;
      if (sx > WW + 50 || sx < -220) return;
      ctx.fillStyle = 'rgba(90,61,43,' + (0.22 + prog * 0.15) + ')';
      ctx.fillRect(sx * K, (FLOOR - s.h) * K, 150 * K, s.h * K);
      let bx = sx + 8;
      s.books.forEach(b => { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(bx * K, (FLOOR - s.h + 14 + (1 - b.h) * 30) * K, b.w * K, (b.h * 34) * K); bx += b.w + 3; });
    });
    // Boden
    const fg = ctx.createLinearGradient(0, FLOOR * K, 0, H);
    fg.addColorStop(0, '#b97a4a'); fg.addColorStop(1, '#8a5a35');
    ctx.fillStyle = fg; ctx.fillRect(0, FLOOR * K, W, H - FLOOR * K);
    ctx.fillStyle = '#d6955e'; ctx.fillRect(0, FLOOR * K, W, 5 * K);
    ctx.strokeStyle = 'rgba(70,40,20,.3)'; ctx.lineWidth = 2;
    for (let k = 0; k < 14; k++) { const lx = (((k * 90 - x) % (WW + 90)) + WW + 90) % (WW + 90); ctx.beginPath(); ctx.moveTo(lx * K, (FLOOR + 5) * K); ctx.lineTo((lx - 20) * K, H); ctx.stroke(); }
    // Bücherregale (Hindernisse)
    cols.forEach(c => {
      const sx = (c.x - x) * K, w = c.w * K, dy = c.dy || 0;
      if (sx > W + 20 || sx + w < -20) return;
      ctx.save(); ctx.translate(0, dy * K);
      ctx.fillStyle = 'rgba(40,20,10,.18)'; ctx.fillRect(sx + 6 * K, -40 * K, w, (c.cy - c.gap / 2 + 40) * K); ctx.fillRect(sx + 6 * K, (c.cy + c.gap / 2) * K, w, (FLOOR - c.cy - c.gap / 2 + 20) * K);
      c.top.forEach(b => drawBook(ctx, sx, b.y * K, w, b.h * K, b.c, b.gold, b.off * K));
      c.bot.forEach(b => drawBook(ctx, sx, b.y * K, w, b.h * K, b.c, b.gold, b.off * K));
      ctx.fillStyle = '#8a5a3a'; rr(ctx, sx - 6 * K, (c.cy - c.gap / 2 - 9) * K, w + 12 * K, 10 * K, 4 * K); ctx.fill(); rr(ctx, sx - 6 * K, (c.cy + c.gap / 2 - 1) * K, w + 12 * K, 10 * K, 4 * K); ctx.fill();
      ctx.restore();
    });
    // Sammelsachen
    items.forEach(it => {
      const sx = (it.x - x) * K, sy = (it.y + (it.col && it.col.dy ? it.col.dy : 0)) * K;
      if (sx < -30 || sx > W + 30) return;
      const bob = Math.sin(t * 4 + it.x) * 4 * K;
      if (it.k === 'fish') drawFishIcon(ctx, sx, sy + bob, 11 * K, '#ff9a3c', Math.cos(t * 5 + it.x));
      else if (it.k === 'page') { ctx.save(); ctx.translate(sx, sy + bob); ctx.rotate(Math.sin(t * 3) * 0.2); ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff6c8'; rr(ctx, -11 * K, -14 * K, 22 * K, 28 * K, 3 * K); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#e0b04e'; ctx.lineWidth = 1.5; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-6 * K, (-6 + k * 5) * K); ctx.lineTo(6 * K, (-6 + k * 5) * K); ctx.stroke(); } ctx.restore(); }
      else { ctx.save(); ctx.translate(sx, sy + bob); ctx.shadowColor = it.k === 'shield' ? '#8fd0ff' : '#ff8ab8'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 17 * K, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.font = (20 * K) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.k === 'shield' ? '🛡️' : '🧲', 0, 1); ctx.restore(); }
    });
    parts.forEach(q => { ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc((q.x - (q.x > 9999 ? x : 0)) * K, q.y * K, q.r * K, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    // Katze auf dem Zauberbuch
    const px = WW * 0.3 * K, py = p.y * K;
    ctx.save(); ctx.translate(px, py); ctx.rotate(p.rot * 0.6);
    if (shield) { ctx.strokeStyle = 'rgba(143,208,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -10 * K, 42 * K, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(143,208,255,.15)'; ctx.fill(); }
    // Buch
    const fl = p.flapT > 0 ? Math.sin((0.25 - p.flapT) * 40) : Math.sin(t * 6) * 0.3;
    ctx.fillStyle = '#7a3a6a'; rr(ctx, -30 * K, 6 * K, 60 * K, 9 * K, 3 * K); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath(); ctx.moveTo(0, 8 * K); ctx.quadraticCurveTo(-14 * K, (2 - fl * 10) * K, -30 * K, (6 - fl * 14) * K); ctx.lineTo(-30 * K, 10 * K); ctx.quadraticCurveTo(-14 * K, 8 * K, 0, 12 * K); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 8 * K); ctx.quadraticCurveTo(14 * K, (2 - fl * 10) * K, 30 * K, (6 - fl * 14) * K); ctx.lineTo(30 * K, 10 * K); ctx.quadraticCurveTo(14 * K, 8 * K, 0, 12 * K); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,60,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 8 * K); ctx.lineTo(0, 13 * K); ctx.stroke();
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, 14 * K, 3 * K, 0, Math.PI * 2); ctx.fill();
    const sw = 54 * K, sh = 52 * K;
    if (img && img.complete && img.naturalWidth) ctx.drawImage(img, -sw / 2, -sh + 9 * K, sw, sh);
    else { ctx.fillStyle = pal.fur; ctx.beginPath(); ctx.arc(0, -16 * K, 20 * K, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    if (waiting && !dead) {
      ctx.fillStyle = 'rgba(255,255,255,.9)'; rr(ctx, W / 2 - 110, H * 0.62, 220, 44, 22); ctx.fill();
      ctx.fillStyle = '#5a3d2b'; ctx.font = '800 16px ui-rounded,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('👆 Tippen zum Fliegen!', W / 2, H * 0.62 + 22);
    }
  }
  resize(W, H);
  reset();
  return {
    resize: resize, update: update, draw: draw, result: result,
    idle: dt => { t += dt; },
    down: () => flap(),
    key: (k, down) => { if (down && (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W')) flap(); },
    _dbg: () => { const n = cols.find(c => c.x - x + c.w > WW * 0.3 - 20); return { passes: passes, fish: fish, dead: dead, y: p.y, vy: p.vy, cols: cols.length, gap: n ? n.cy + (n.dy || 0) : VH * 0.45, waiting: waiting }; },
    _god: () => { shield = 99; }
  };
};

/* ================================================================
   MINISPIEL: Katzen-Memory – 3 Runden, die Kätzchen aus dem Katzenzimmer
   ================================================================ */
const MEMO_FACES = [
  ['orange', 'happy', {}], ['grey', 'happy', {}], ['calico', 'happy', {}], ['black', 'happy', {}], ['siam', 'happy', {}], ['tux', 'happy', {}],
  ['white', 'happy', {}], ['orange', 'bleh', { hat: 'santa' }], ['grey', 'ok', { hat: 'crown' }], ['calico', 'goofy', { hat: 'frog' }],
  ['black', 'happy', { hat: 'witch' }], ['white', 'ok', { hat: 'bunny' }], ['siam', 'bleh', { neck: 'pearl' }], ['tux', 'happy', { hat: 'party' }]
];
let memoArt = null;
function memoLoadArt() {
  if (memoArt) return memoArt;
  memoArt = MEMO_FACES.map(f => {
    const o = { ready: false, cv: null };
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 240; c.height = 252;
        c.getContext('2d').drawImage(im, 0, 0, 240, 252);
        o.cv = c; o.ready = true;
      } catch (e) { o.cv = im; o.ready = true; }
    };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(petCatSVG(PET_BREED[f[0]], { mood: f[1], age: 0.4, acc: f[2] }));
    return o;
  });
  return memoArt;
}
GAME_IMPL.memo = function (api) {
  const ROUNDS = [{ pairs: 6, time: 50 }, { pairs: 8, time: 65 }, { pairs: 10, time: 85 }];
  let W = 360, H = 640, t = 0, round = 0, cards = [], open = [], lock = 0, timeLeft = 0, score = 0, combo = 0, bestCombo = 0, matches = 0, misses = 0;
  let state = 'play', banner = null, parts = [], ended = false, cols = 3, rows = 4, quip = '', started = false;
  const art = memoLoadArt();
  function layout() {
    const n = ROUNDS[round].pairs * 2;
    const port = H >= W;
    const opts = n === 12 ? [[3, 4], [4, 3]] : n === 16 ? [[4, 4]] : [[4, 5], [5, 4]];
    const pick2 = opts.find(o => port ? o[1] >= o[0] : o[0] >= o[1]) || opts[0];
    cols = pick2[0]; rows = pick2[1];
    const pad = 14, top = 16, gap = Math.max(6, Math.min(W, H) * 0.018);
    const cw = Math.min((W - pad * 2 - gap * (cols - 1)) / cols, ((H - top - pad) - gap * (rows - 1)) / rows / 1.18);
    const ch = cw * 1.18;
    const ox = (W - (cw * cols + gap * (cols - 1))) / 2, oy = top + (H - top - pad - (ch * rows + gap * (rows - 1))) / 2;
    cards.forEach((c, i) => { const cx = i % cols, cy = Math.floor(i / cols); c.x = ox + cx * (cw + gap); c.y = oy + cy * (ch + gap); c.w = cw; c.h = ch; });
  }
  function deal() {
    const P = ROUNDS[round].pairs;
    const ids = MEMO_FACES.map((f, i) => i).sort(() => Math.random() - 0.5).slice(0, P);
    const deck = ids.concat(ids).sort(() => Math.random() - 0.5);
    cards = deck.map((id, i) => ({ id: id, f: 0, tf: 0, done: false, pop: 0, delay: i * 0.035, deal: 0 }));
    open = []; lock = 0; timeLeft = ROUNDS[round].time; combo = 0;
    layout();
    // kurz alle zeigen
    if (round === 0 || true) { cards.forEach(c => { c.tf = 1; }); lock = 1.4 + round * 0.2; state = 'peek'; }
  }
  function hud() {
    api.hud('<span>🃏 ' + (round + 1) + '/3</span><span>⏱️ ' + Math.ceil(timeLeft) + '</span><span>⭐ ' + fmt(score) + '</span>' + (combo > 1 ? '<span>🔥 ×' + combo + '</span>' : ''));
  }
  function burst(x, y, n) { if (api.reduced) return; for (let k = 0; k < n; k++) parts.push({ x: x, y: y, vx: rnd(-200, 200), vy: rnd(-260, 60), life: rnd(0.5, 1), c: pick(['#ffd84a', '#ff8ab8', '#8fd0ff', '#9be38a', '#fff']), r: rnd(2, 5), s: Math.random() < 0.3 }); }
  function result() {
    return { pts: score, fish: matches, why: quip || undefined, extra: '🃏 ' + matches + ' Paare · 🔥 beste Serie ×' + bestCombo + (misses === 0 && matches ? ' · ✨ fehlerfrei!' : '') };
  }
  function finish(why) { if (ended) return; ended = true; quip = why; state = 'over'; setTimeout(() => api.over(result()), 900); }
  function tap(x, y) {
    if (state !== 'play' || lock > 0 || ended) return;
    const c = cards.find(k => !k.done && k.tf === 0 && x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h);
    if (!c || open.includes(c) || open.length >= 2) return;
    c.tf = 1; open.push(c); api.sfx('tick');
    if (open.length === 2) {
      const [a, b] = open;
      if (a.id === b.id) {
        combo++; bestCombo = Math.max(bestCombo, combo); matches++;
        const gain = 12 * Math.min(5, combo);
        score += gain;
        setTimeout(() => { a.done = b.done = true; a.pop = b.pop = 1; burst(a.x + a.w / 2, a.y + a.h / 2, 12); burst(b.x + b.w / 2, b.y + b.h / 2, 12); api.sfx(combo >= 3 ? 'power' : 'coin'); open = []; hud();
          if (cards.every(k => k.done)) roundClear(); }, 380);
      } else {
        combo = 0; misses++;
        lock = 0.9;
        setTimeout(() => { a.tf = 0; b.tf = 0; open = []; api.sfx('no'); }, 800);
      }
      hud();
    }
  }
  function roundClear() {
    const bonus = Math.ceil(timeLeft) * 2;
    score += bonus;
    banner = { txt: round < 2 ? 'Runde ' + (round + 1) + ' geschafft!' : 'Alle Runden geschafft!', sub: '+' + bonus + ' Zeitbonus', t: 0 };
    api.sfx('record');
    burst(W / 2, H / 2, 40);
    if (round < 2) { state = 'banner'; setTimeout(() => { round++; banner = null; deal(); hud(); }, 1700); }
    else finish('Alle Kätzchen gefunden! Du hast ein Gedächtnis wie eine Katze. Also … ein gutes.');
    hud();
  }
  function update(dt) {
    t += dt;
    if (!started) started = true;
    if (lock > 0) { lock -= dt; if (lock <= 0 && state === 'peek') { cards.forEach(c => { c.tf = 0; }); state = 'play'; } }
    if (state === 'play' && !ended) {
      timeLeft -= dt;
      if (Math.floor(timeLeft + dt) !== Math.floor(timeLeft)) hud();
      if (timeLeft <= 0) { timeLeft = 0; finish('Die Zeit ist um! Die Kätzchen haben sich wieder versteckt.'); }
    }
    cards.forEach(c => {
      c.deal = Math.min(1, c.deal + dt * 3.2 * (t > c.delay ? 1 : 0));
      c.f += (c.tf - c.f) * Math.min(1, dt * 12);
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt * 1.6);
    });
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.life -= dt; });
    parts = parts.filter(q => q.life > 0);
  }
  function drawBack(ctx, w, h) {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#f7a3bb'); g.addColorStop(1, '#e27c9c');
    ctx.fillStyle = g; rr(ctx, -w / 2, -h / 2, w, h, w * 0.12); ctx.fill();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(2, w * 0.035); rr(ctx, -w / 2 + w * 0.07, -h / 2 + w * 0.07, w * 0.86, h - w * 0.14, w * 0.08); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    const s = w * 0.12;
    ctx.beginPath(); ctx.ellipse(0, s * 0.6, s * 1.2, s, 0, 0, Math.PI * 2); ctx.fill();
    [[-1.3, -0.6], [-0.45, -1.3], [0.45, -1.3], [1.3, -0.6]].forEach(q => { ctx.beginPath(); ctx.ellipse(q[0] * s, q[1] * s, s * 0.42, s * 0.52, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  function drawFace(ctx, c, w, h) {
    ctx.fillStyle = c.done ? '#fff8ec' : '#fffdf8';
    rr(ctx, -w / 2, -h / 2, w, h, w * 0.12); ctx.fill();
    ctx.strokeStyle = c.done ? '#9be3b4' : '#f0d6bd'; ctx.lineWidth = Math.max(2, w * 0.03); ctx.stroke();
    const a = art[c.id];
    const bg = ctx.createRadialGradient(0, -h * 0.05, 1, 0, -h * 0.05, w * 0.6);
    bg.addColorStop(0, '#ffeef2'); bg.addColorStop(1, 'rgba(255,238,242,0)');
    ctx.fillStyle = bg; ctx.fillRect(-w / 2, -h / 2, w, h);
    if (a && a.ready) { const iw = w * 0.92, ih = iw * 1.05; ctx.drawImage(a.cv, -iw / 2, -ih / 2 + h * 0.02, iw, ih); }
    else { ctx.font = (w * 0.5) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐱', 0, 0); }
  }
  function draw(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#fbeee0'); bg.addColorStop(1, '#f3d9c2');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(232,191,156,.35)';
    for (let yy = 0; yy < H; yy += 46) for (let xx = (yy / 46 % 2) * 23; xx < W; xx += 46) { ctx.beginPath(); ctx.arc(xx, yy, 3, 0, Math.PI * 2); ctx.fill(); }
    cards.forEach(c => {
      const sc = c.deal;
      if (sc <= 0) return;
      ctx.save();
      ctx.translate(c.x + c.w / 2, c.y + c.h / 2 + (1 - sc) * 40);
      const flip = Math.cos(c.f * Math.PI);
      const pop = 1 + Math.sin(c.pop * Math.PI) * 0.12;
      ctx.scale(Math.max(0.02, Math.abs(flip)) * sc * pop, sc * pop);
      ctx.globalAlpha = sc;
      ctx.shadowColor = 'rgba(120,70,40,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
      if (flip > 0) drawBack(ctx, c.w, c.h); else drawFace(ctx, c, c.w, c.h);
      ctx.restore();
    });
    parts.forEach(q => { ctx.globalAlpha = clamp(q.life * 1.5, 0, 1); ctx.fillStyle = q.c; if (q.s) { ctx.font = (q.r * 4) + 'px sans-serif'; ctx.fillText('✦', q.x, q.y); } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill(); } });
    ctx.globalAlpha = 1;
    if (state === 'peek') { ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, W / 2 - 120, 4, 240, 34, 17); ctx.fill(); ctx.fillStyle = '#5a3d2b'; ctx.font = '800 15px ui-rounded,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👀 Gut merken …', W / 2, 21); }
    if (banner) {
      ctx.fillStyle = 'rgba(90,61,43,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; rr(ctx, W / 2 - 150, H / 2 - 60, 300, 120, 26); ctx.fill();
      ctx.fillStyle = '#d0567c'; ctx.font = '900 24px ui-rounded,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(banner.txt, W / 2, H / 2 - 14);
      ctx.fillStyle = '#a07a5e'; ctx.font = '700 16px ui-rounded,system-ui,sans-serif'; ctx.fillText(banner.sub, W / 2, H / 2 + 22);
    }
  }
  function resize(w, h) { W = w; H = h; if (cards.length) layout(); }
  resize(W, H);
  return {
    resize: resize, update: update, draw: draw, result: result,
    start: () => { deal(); hud(); },
    idle: dt => { t += dt; cards.forEach(c => { c.f += (c.tf - c.f) * Math.min(1, dt * 12); }); },
    down: (x, y) => tap(x, y),
    hudIdle: () => api.hud('<span>🃏 3 Runden</span>'),
    _dbg: { cards: () => cards, tap: tap, state: () => state, solve: () => { const seen = {}; cards.forEach((c, i) => { (seen[c.id] = seen[c.id] || []).push(c); }); return seen; } }
  };
};

/* ================================================================
   MINISPIEL: Katzen-Merge – zwei gleiche Kätzchen werden zu einer größeren Katze
   ================================================================ */
const MERGE_TIERS = [
  { n: 'Flöckchen', r: 16, b: '#f7f5f2', l: '#ffffff', d: '#c9c3bc', e: '#7cc0f0' },
  { n: 'Siam-Bohne', r: 21, b: '#f1e3cf', l: '#fbf4ea', d: '#6e5444', e: '#6fb6ee', mask: 1 },
  { n: 'Ingwer', r: 27, b: '#e39a55', l: '#f8dcb4', d: '#b0642a', e: '#8fc65a', stripes: 1 },
  { n: 'Grauchen', r: 34, b: '#a3a2ab', l: '#e6e4ea', d: '#5d5c67', e: '#e8b64a', stripes: 1 },
  { n: 'Glückskatze', r: 42, b: '#f6efe6', l: '#ffffff', d: '#b8ab9c', e: '#e0a33e', calico: 1 },
  { n: 'Schattenpfote', r: 51, b: '#3a3437', l: '#5a5154', d: '#1c191a', e: '#d7d34a' },
  { n: 'Frackkater', r: 61, b: '#36312f', l: '#f7f5f2', d: '#1a1716', e: '#9cc95a', tux: 1 },
  { n: 'Kuschelmonster', r: 73, b: '#e6b3d4', l: '#fbe6f2', d: '#b2789e', e: '#7cc0f0' },
  { n: 'Mondkatze', r: 86, b: '#bcb6ee', l: '#e8e6ff', d: '#6f68bc', e: '#ffe27a', moon: 1 },
  { n: 'Goldkatze', r: 101, b: '#f2c14e', l: '#fff0a0', d: '#b8862a', e: '#6fb6ee', crown: 1 },
  { n: 'Regenbogenkatze', r: 118, b: '#ffffff', l: '#ffffff', d: '#c8b4ec', e: '#ff8ab8', rainbow: 1 }
];
const MERGE_PTS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66];
function drawKitty(ctx, x, y, r, T, t, look, blink, squish) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + (squish || 0), 1 - (squish || 0));
  // Ohren
  const ear = (sx) => {
    ctx.save(); ctx.scale(sx, 1);
    ctx.fillStyle = T.tux || T.mask ? T.d : T.calico && sx < 0 ? '#d98a44' : T.calico ? '#3a3234' : T.b;
    ctx.beginPath(); ctx.moveTo(r * 0.28, -r * 0.78); ctx.quadraticCurveTo(r * 0.62, -r * 1.32, r * 0.86, -r * 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3a9b4';
    ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.72); ctx.quadraticCurveTo(r * 0.62, -r * 1.12, r * 0.76, -r * 0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  ear(1); ear(-1);
  // Kopf/Körper
  let g;
  if (T.rainbow) {
    g = ctx.createLinearGradient(-r, -r, r, r);
    ['#ff9aa8', '#ffc46a', '#f6e35a', '#8ad67a', '#6ab8ff', '#b88aff'].forEach((c, k) => g.addColorStop(k / 5, c));
  } else {
    g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, T.l); g.addColorStop(0.55, T.b); g.addColorStop(1, T.d);
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  if (T.calico) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = '#d98a44'; ctx.beginPath(); ctx.ellipse(-r * 0.55, -r * 0.55, r * 0.6, r * 0.45, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3a3234'; ctx.beginPath(); ctx.ellipse(r * 0.6, -r * 0.5, r * 0.5, r * 0.4, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  if (T.mask) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip(); const mg = ctx.createRadialGradient(0, r * 0.3, 1, 0, r * 0.3, r * 0.7); mg.addColorStop(0, T.d); mg.addColorStop(1, 'rgba(110,84,68,0)'); ctx.fillStyle = mg; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore(); }
  if (T.tux) { ctx.fillStyle = T.l; ctx.beginPath(); ctx.moveTo(0, -r * 0.1); ctx.quadraticCurveTo(-r * 0.5, r * 0.5, 0, r * 0.98); ctx.quadraticCurveTo(r * 0.5, r * 0.5, 0, -r * 0.1); ctx.fill(); }
  if (T.stripes) { ctx.strokeStyle = T.d; ctx.globalAlpha = 0.45; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.09; [[-0.18, -0.95, -0.12, -0.62], [0, -0.98, 0, -0.66], [0.18, -0.95, 0.12, -0.62], [-0.98, -0.05, -0.7, 0.02], [0.98, -0.05, 0.7, 0.02], [-0.92, 0.25, -0.68, 0.24], [0.92, 0.25, 0.68, 0.24]].forEach(s => { ctx.beginPath(); ctx.moveTo(s[0] * r, s[1] * r); ctx.lineTo(s[2] * r, s[3] * r); ctx.stroke(); }); ctx.globalAlpha = 1; }
  if (T.moon) { ctx.fillStyle = 'rgba(255,255,255,.7)'; [[-0.6, -0.5, 0.06], [0.55, -0.65, 0.05], [0.7, 0.4, 0.04], [-0.75, 0.3, 0.05]].forEach(s => { ctx.beginPath(); ctx.arc(s[0] * r, s[1] * r, s[2] * r, 0, Math.PI * 2); ctx.fill(); }); }
  // Glanz
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.5, r * 0.3, r * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
  // Augen
  const ex = r * 0.36, ey = -r * 0.05, er = r * 0.2;
  const lx = clamp(look || 0, -1, 1) * er * 0.25;
  if (blink) {
    ctx.strokeStyle = '#2a1c18'; ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.lineCap = 'round';
    [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(s * ex, ey - er * 0.2, er * 0.7, 0.2, Math.PI - 0.2); ctx.stroke(); });
  } else {
    [-1, 1].forEach(s => {
      ctx.fillStyle = '#1c1410'; ctx.beginPath(); ctx.ellipse(s * ex, ey, er * 1.05, er * 1.12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = T.e; ctx.beginPath(); ctx.ellipse(s * ex, ey + er * 0.05, er * 0.86, er * 0.92, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0d0907'; ctx.beginPath(); ctx.ellipse(s * ex + lx, ey + er * 0.05, er * 0.42, er * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * ex - er * 0.32 + lx, ey - er * 0.38, er * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * ex + er * 0.35 + lx, ey + er * 0.35, er * 0.14, 0, Math.PI * 2); ctx.fill();
    });
  }
  // Wangen, Nase, Mund
  ctx.fillStyle = 'rgba(255,140,160,.35)';
  [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(s * r * 0.6, r * 0.28, r * 0.17, r * 0.1, 0, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = '#ef8f9c'; ctx.beginPath(); ctx.moveTo(-r * 0.07, r * 0.18); ctx.lineTo(r * 0.07, r * 0.18); ctx.lineTo(0, r * 0.26); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2420'; ctx.lineWidth = Math.max(1.2, r * 0.045); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, r * 0.26); ctx.quadraticCurveTo(-r * 0.08, r * 0.36, -r * 0.16, r * 0.3); ctx.moveTo(0, r * 0.26); ctx.quadraticCurveTo(r * 0.08, r * 0.36, r * 0.16, r * 0.3); ctx.stroke();
  if (r > 30) { ctx.strokeStyle = T.b === '#3a3437' || T.tux ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; [-1, 1].forEach(s => { ctx.beginPath(); ctx.moveTo(s * r * 0.3, r * 0.24); ctx.lineTo(s * r * 0.85, r * 0.16); ctx.moveTo(s * r * 0.3, r * 0.3); ctx.lineTo(s * r * 0.85, r * 0.36); ctx.stroke(); }); }
  if (T.crown) { ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#b8862a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.86); ctx.lineTo(-r * 0.36, -r * 1.2); ctx.lineTo(-r * 0.14, -r * 1.02); ctx.lineTo(0, -r * 1.28); ctx.lineTo(r * 0.14, -r * 1.02); ctx.lineTo(r * 0.36, -r * 1.2); ctx.lineTo(r * 0.3, -r * 0.86); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
GAME_IMPL.merge = function (api) {
  const BW = 400, BH = 600, LINE = 92, GR = 1500;
  let W = 360, H = 640, K = 1, ox = 0, oy = 0;
  let t = 0, balls = [], parts = [], pops = [], score = 0, merges = 0, best = 0, cur = 0, next = 0, aim = BW / 2, cool = 0, danger = 0, ended = false, quip = '', idc = 0;
  function rollTier() { const r = Math.random(); return r < 0.32 ? 0 : r < 0.6 ? 1 : r < 0.82 ? 2 : r < 0.95 ? 3 : 4; }
  function resize(w, h) {
    W = w; H = h;
    K = Math.min((W - 20) / BW, (H - 30) / (BH + 40));
    ox = (W - BW * K) / 2; oy = H - BH * K - 12;
  }
  function reset() { balls = []; parts = []; pops = []; score = 0; merges = 0; best = 0; cur = rollTier(); next = rollTier(); cool = 0; danger = 0; ended = false; quip = ''; hud(); }
  function hud() { api.hud('<span>⭐ ' + fmt(score) + '</span><span>🐱 ' + MERGE_TIERS[best].n + '</span>'); }
  function drop() {
    if (cool > 0 || ended) return;
    const T = MERGE_TIERS[cur];
    const x = clamp(aim, T.r + 2, BW - T.r - 2);
    balls.push({ id: ++idc, x: x, y: LINE - T.r - 6, vx: 0, vy: 0, tier: cur, r: T.r, born: t, sq: 0, blinkAt: t + rnd(1, 4) });
    cur = next; next = rollTier(); cool = 0.55;
    api.sfx('hop');
  }
  function burst(x, y, cs, n, sp) { if (api.reduced) return; for (let k = 0; k < n; k++) parts.push({ x: x, y: y, vx: rnd(-1, 1) * sp, vy: rnd(-1, 0.3) * sp, life: rnd(0.4, 0.9), c: pick(cs), r: rnd(2, 6) }); }
  function step(dt) {
    balls.forEach(b => { b.vy += GR * dt; b.x += b.vx * dt; b.y += b.vy * dt; });
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.dead) continue;
        if (a.x < a.r) { a.x = a.r; a.vx = Math.abs(a.vx) * 0.2; }
        if (a.x > BW - a.r) { a.x = BW - a.r; a.vx = -Math.abs(a.vx) * 0.2; }
        if (a.y > BH - a.r) { a.y = BH - a.r; if (a.vy > 0) { if (a.vy > 200) a.sq = 0.12; a.vy *= -0.15; } a.vx *= 0.96; }
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, rs = a.r + b.r;
          if (d2 >= rs * rs || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = rs - d;
          if (a.tier === b.tier && !a.m && !b.m && a.tier < MERGE_TIERS.length) { a.m = b; b.m = a; continue; }
          const ma = a.r * a.r, mb = b.r * b.r, tot = ma + mb;
          a.x -= nx * ov * (mb / tot); a.y -= ny * ov * (mb / tot);
          b.x += nx * ov * (ma / tot); b.y += ny * ov * (ma / tot);
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) {
            const j2 = -(1.15) * rv / (1 / ma + 1 / mb);
            a.vx -= j2 * nx / ma; a.vy -= j2 * ny / ma;
            b.vx += j2 * nx / mb; b.vy += j2 * ny / mb;
            const tx = -ny, ty = nx, tv = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
            a.vx += tx * tv * 0.04; a.vy += ty * tv * 0.04; b.vx -= tx * tv * 0.04; b.vy -= ty * tv * 0.04;
          }
        }
      }
    }
    // Verschmelzen
    const add = [];
    balls.forEach(a => {
      if (!a.m || a.dead) return;
      const b = a.m;
      if (b.dead || b.m !== a) { a.m = null; return; }
      a.dead = b.dead = true;
      const nt = a.tier + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      merges++;
      if (nt >= MERGE_TIERS.length) {
        score += 200; burst(x, y, ['#ff9aa8', '#ffc46a', '#f6e35a', '#8ad67a', '#6ab8ff', '#b88aff'], 60, 420); api.sfx('record'); api.vib(80);
        pops.push({ x: x, y: y, txt: '🌈 +200', t: 0 });
        return;
      }
      const T = MERGE_TIERS[nt];
      add.push({ id: ++idc, x: x, y: y, vx: (a.vx + b.vx) / 2, vy: Math.min(0, (a.vy + b.vy) / 2) - 120, tier: nt, r: T.r * 0.6, grow: T.r, born: t - 2, sq: 0.25, blinkAt: t + 1 });
      score += MERGE_PTS[nt];
      if (nt > best) { best = nt; if (nt >= 5) { pops.push({ x: x, y: y - T.r, txt: '✨ ' + T.n + '!', t: 0 }); api.sfx('power'); } }
      burst(x, y, [T.b, T.l, '#ffffff', '#ffd6f0'], 10 + nt * 2, 180 + nt * 20);
      api.sfx(nt >= 6 ? 'power' : 'pop');
      pops.push({ x: x, y: y, txt: '+' + MERGE_PTS[nt], t: 0, small: true });
    });
    balls = balls.filter(b => !b.dead).concat(add);
    balls.forEach(b => { if (b.grow) { b.r = Math.min(b.grow, b.r + dt * 260); if (b.r >= b.grow) b.grow = 0; } b.vx *= 0.999; });
    if (add.length) hud();
  }
  function update(dt) {
    t += dt;
    if (ended) return;
    cool = Math.max(0, cool - dt);
    const sub = 4;
    for (let k = 0; k < sub; k++) step(dt / sub);
    balls.forEach(b => { if (b.sq > 0) b.sq = Math.max(0, b.sq - dt); if (t > b.blinkAt) b.blinkAt = t + rnd(2, 5); });
    // Gefahr: über der Linie
    const over = balls.some(b => t - b.born > 1.2 && b.y - b.r < LINE && Math.abs(b.vy) < 120);
    danger = over ? danger + dt : Math.max(0, danger - dt * 2);
    if (danger > 2.6) { ended = true; quip = 'Das Glas ist voll! Die Kätzchen stapeln sich bis zur Decke.'; api.sfx('hit'); setTimeout(() => api.over(result()), 700); }
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 600 * dt; q.life -= dt; });
    parts = parts.filter(q => q.life > 0);
    pops.forEach(p => { p.t += dt; });
    pops = pops.filter(p => p.t < 1.2);
  }
  function result() { return { pts: score, fish: Math.floor(merges / 2), why: quip || undefined, extra: '🐱 Größte Katze: ' + MERGE_TIERS[best].n + ' · 🔀 ' + merges + ' Verschmelzungen' }; }
  function draw(ctx) {
    // Hintergrund: gemütliches Zimmer
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f6dcc6'); bg.addColorStop(0.75, '#efcaa9'); bg.addColorStop(0.75, '#c98f5e'); bg.addColorStop(1, '#a66d40');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(232,191,156,.5)';
    for (let yy = 20; yy < H * 0.72; yy += 44) for (let xx = (yy / 44 % 2) * 22; xx < W; xx += 44) { ctx.beginPath(); ctx.arc(xx, yy, 2.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate(ox, oy); ctx.scale(K, K);
    // Glas
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -10, 0, BW + 20, BH + 10, 28); ctx.fill();
    ctx.fillStyle = 'rgba(214,238,255,.28)'; rr(ctx, 0, 0, BW, BH, 22); ctx.fill();
    // Gefahrenlinie
    ctx.setLineDash([10, 10]); ctx.lineWidth = 3;
    ctx.strokeStyle = danger > 0 ? 'rgba(242,90,110,' + (0.5 + Math.sin(t * 14) * 0.4) + ')' : 'rgba(160,122,94,.4)';
    ctx.beginPath(); ctx.moveTo(6, LINE); ctx.lineTo(BW - 6, LINE); ctx.stroke(); ctx.setLineDash([]);
    // Zielhilfe + aktuelle Katze
    if (!ended) {
      const T = MERGE_TIERS[cur], ax = clamp(aim, T.r + 2, BW - T.r - 2);
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.moveTo(ax, LINE - 10); ctx.lineTo(ax, BH); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = cool > 0 ? 0.4 : 1;
      drawKitty(ctx, ax, LINE - T.r - 14 + Math.sin(t * 3) * 3, T.r, T, t, 0, false, 0);
      ctx.globalAlpha = 1;
    }
    balls.forEach(b => { const T = MERGE_TIERS[b.tier]; drawKitty(ctx, b.x, b.y, b.r, T, t, b.vx / 300, t > b.blinkAt - 0.15, b.sq * 0.6); });
    parts.forEach(q => { ctx.globalAlpha = clamp(q.life * 1.6, 0, 1); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    pops.forEach(p => { ctx.globalAlpha = 1 - p.t / 1.2; ctx.fillStyle = p.small ? '#fff' : '#d0567c'; ctx.strokeStyle = 'rgba(90,61,43,.5)'; ctx.lineWidth = 4; ctx.font = '900 ' + (p.small ? 20 : 30) + 'px ui-rounded,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.strokeText(p.txt, p.x, p.y - p.t * 60); ctx.fillText(p.txt, p.x, p.y - p.t * 60); });
    ctx.globalAlpha = 1;
    // Glasrand
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 6; rr(ctx, 0, 0, BW, BH, 22); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, 12, 40, 12, BH - 120, 6); ctx.fill();
    ctx.restore();
    // Vorschau „Als Nächstes“
    const N = MERGE_TIERS[next], pr = Math.min(26, N.r) * Math.min(1.2, K * 1.3);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; rr(ctx, W - 86, 8, 76, 64, 18); ctx.fill();
    ctx.fillStyle = '#a07a5e'; ctx.font = '800 11px ui-rounded,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('NÄCHSTE', W - 48, 22);
    drawKitty(ctx, W - 48, 48, pr * 0.7, N, t, 0, false, 0);
  }
  function setAim(x) { aim = (x - ox) / K; }
  resize(W, H);
  reset();
  return {
    resize: resize, update: update, draw: draw, result: result,
    idle: dt => { t += dt; },
    down: x => setAim(x),
    move: (x, y, pressed) => setAim(x),
    up: x => { setAim(x); drop(); },
    key: (k, down) => { if (!down) return; if (k === 'ArrowLeft' || k === 'a') aim -= 24; if (k === 'ArrowRight' || k === 'd') aim += 24; if (k === ' ' || k === 'ArrowDown' || k === 'Enter') drop(); },
    _dbg: { balls: () => balls, drop: (x, tier) => { aim = x; if (tier !== undefined) cur = tier; cool = 0; drop(); }, score: () => score, best: () => best }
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
   KATZENZIMMER: Kätzchen-Zeichnung (halb-realistisch, eigene Zeichnung)
   ================================================================ */
const PET_BREEDS = [
  { id: 'orange', name: 'Rotes Tigerkätzchen', base: '#e39a55', light: '#f8dcb4', mid: '#d0823e', dark: '#a85a22', nose: '#e88a8a', eye: '#8fc65a', eye2: '#5e9a2e', pat: 'tabby' },
  { id: 'grey', name: 'Graues Tigerkätzchen', base: '#9b9aa3', light: '#e6e4ea', mid: '#83828c', dark: '#4d4c57', nose: '#d98b96', eye: '#e8b64a', eye2: '#b9822a', pat: 'tabby' },
  { id: 'calico', name: 'Glückskätzchen', base: '#f6efe6', light: '#ffffff', mid: '#e6dccf', dark: '#b8ab9c', nose: '#f0a0a8', eye: '#e0a33e', eye2: '#a8711e', pat: 'calico' },
  { id: 'black', name: 'Schwarzes Kätzchen', base: '#2c2729', light: '#4a4245', mid: '#231f21', dark: '#151213', nose: '#5a4246', eye: '#d7d34a', eye2: '#9aa324', pat: 'none' },
  { id: 'siam', name: 'Siamkätzchen', base: '#f1e3cf', light: '#fbf4ea', mid: '#dfcbb0', dark: '#5e4636', nose: '#7a5a50', eye: '#6fb6ee', eye2: '#2f6fb0', pat: 'points' },
  { id: 'tux', name: 'Frack-Kätzchen', base: '#2e2a2d', light: '#f7f5f2', mid: '#262225', dark: '#141113', nose: '#e8a0a8', eye: '#9cc95a', eye2: '#5f8f2a', pat: 'tux' },
  { id: 'white', name: 'Schneeflöckchen', base: '#f7f5f2', light: '#ffffff', mid: '#e2dfdb', dark: '#bdb8b2', nose: '#f2a7b0', eye: '#8fd0f6', eye2: '#3f86c8', pat: 'none', odd: true }
];
const PET_BREED = {};
PET_BREEDS.forEach(b => { PET_BREEDS[b.id] = b; PET_BREED[b.id] = b; b.isDark = petLum(b.base) < 0.3; });

let petUid = 0;
function petLum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
function petRand(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

// Fellstriche (kurze, leicht gebogene Linien) in einem Ellipsenbereich
function furStrokes(r, cx, cy, rx, ry, n, col, op, len, dir) {
  let d = '';
  for (let k = 0; k < n; k++) {
    const a = r() * Math.PI * 2, rr2 = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * rr2, y = cy + Math.sin(a) * ry * rr2;
    const ang = (dir === undefined ? Math.atan2(y - cy, x - cx) : dir) + (r() - 0.5) * 0.6;
    const l = len * (0.6 + r() * 0.8);
    const x2 = x + Math.cos(ang) * l, y2 = y + Math.sin(ang) * l;
    d += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'Q' + ((x + x2) / 2 + (r() - 0.5) * 3).toFixed(1) + ' ' + ((y + y2) / 2 + (r() - 0.5) * 3).toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
  }
  return '<path d="' + d + '" stroke="' + col + '" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="' + op + '"/>';
}

/* Gemeinsame Verläufe und Filter */
function petDefs(b, u, extra) {
  const B = b.base, L = b.light, Mi = b.mid, pts = b.pat === 'points';
  return '<defs><filter id="' + u + 'f" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    '<filter id="' + u + 'b"><feGaussianBlur stdDeviation="6"/></filter>' +
    '<filter id="' + u + 's"><feGaussianBlur stdDeviation="2.2"/></filter>' +
    '<radialGradient id="' + u + 'bd" cx="45%" cy="30%" r="75%"><stop offset="0" stop-color="' + L + '"/><stop offset=".45" stop-color="' + B + '"/><stop offset="1" stop-color="' + Mi + '"/></radialGradient>' +
    '<radialGradient id="' + u + 'hd" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="' + (pts ? L : B) + '"/><stop offset=".7" stop-color="' + B + '"/><stop offset="1" stop-color="' + Mi + '"/></radialGradient>' +
    '<radialGradient id="' + u + 'ir" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="' + b.eye + '"/><stop offset=".75" stop-color="' + b.eye2 + '"/><stop offset="1" stop-color="#1c1410"/></radialGradient>' +
    (b.odd ? '<radialGradient id="' + u + 'ir2" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="#f6d27a"/><stop offset=".75" stop-color="#c88a28"/><stop offset="1" stop-color="#1c1410"/></radialGradient>' : '') +
    '<linearGradient id="' + u + 'ea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9a2a8"/><stop offset="1" stop-color="#f6c7c4"/></linearGradient>' +
    '<radialGradient id="' + u + 'no" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#ffd0d4"/><stop offset="1" stop-color="' + b.nose + '"/></radialGradient>' +
    '<linearGradient id="' + u + 'to" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8707f"/><stop offset="1" stop-color="#ff9fae"/></linearGradient>' +
    '<radialGradient id="' + u + 'gd" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8862a"/></radialGradient>' +
    '<clipPath id="' + u + 'ch"><ellipse cx="200" cy="150" rx="96" ry="80"/></clipPath>' +
    (extra || '') + '</defs>';
}

/* Halsband & Co. (liegt hinter dem Kinn, Anhänger davor) */
const PET_NECK = {
  red: { c: '#d9474f', c2: '#a8323a', tag: 'bell' },
  blue: { c: '#5b8fd6', c2: '#3d6db0', tag: 'heart' },
  mint: { c: '#7cc7a4', c2: '#4f9d7b', tag: 'scarf' },
  bow: { c: '#f28bab', c2: '#d46a8c', tag: 'bow' },
  pearl: { c: '#fffaf2', c2: '#d9cfc2', tag: 'pearl' },
  xscarf: { c: '#d9363e', c2: '#2f7d4a', tag: 'xscarf' },
  pumpkin: { c: '#f08a2c', c2: '#c2621a', tag: 'bowtie2' }
};
function petNeckBack(a) {
  const n = PET_NECK[a];
  if (!n || n.tag === 'scarf' || n.tag === 'pearl' || n.tag === 'xscarf') return '';
  return '<path d="M138 222Q200 266 262 222" fill="none" stroke="' + n.c2 + '" stroke-width="13" stroke-linecap="round"/><path d="M138 220Q200 262 262 220" fill="none" stroke="' + n.c + '" stroke-width="9" stroke-linecap="round"/>';
}
function petNeckFront(a, u) {
  const n = PET_NECK[a];
  if (!n) return '';
  if (n.tag === 'bell') return '<circle cx="200" cy="252" r="10" fill="url(#' + u + 'gd)" stroke="#9a6d1e" stroke-width="1.5"/><path d="M193 254h14" stroke="#7a5214" stroke-width="2"/><circle cx="200" cy="258" r="2" fill="#5a3a10"/><circle cx="196" cy="248" r="2.4" fill="#fff" opacity=".8"/>';
  if (n.tag === 'heart') return '<path d="M200 264C190 256 186 250 190 245C193 241 198 243 200 246C202 243 207 241 210 245C214 250 210 256 200 264Z" fill="url(#' + u + 'gd)" stroke="#9a6d1e" stroke-width="1.4"/>';
  if (n.tag === 'bow') return '<g><path d="M200 246L174 234Q168 248 174 262Z" fill="' + n.c + '" stroke="' + n.c2 + '" stroke-width="2"/><path d="M200 246L226 234Q232 248 226 262Z" fill="' + n.c + '" stroke="' + n.c2 + '" stroke-width="2"/><circle cx="200" cy="247" r="7" fill="' + n.c2 + '"/><circle cx="183" cy="246" r="2" fill="#fff" opacity=".7"/><circle cx="217" cy="246" r="2" fill="#fff" opacity=".7"/></g>';
  if (n.tag === 'scarf') return '<path d="M140 222Q200 252 260 222L248 238Q200 262 152 238Z" fill="' + n.c + '"/><path d="M168 240L200 290L232 240Q200 256 168 240Z" fill="' + n.c + '" stroke="' + n.c2 + '" stroke-width="2"/><g fill="#fff" opacity=".85"><circle cx="190" cy="254" r="2.5"/><circle cx="208" cy="256" r="2.5"/><circle cx="199" cy="270" r="2.5"/><circle cx="178" cy="243" r="2"/><circle cx="222" cy="243" r="2"/></g>';
  if (n.tag === 'xscarf') {
    let st = '';
    for (let k = 0; k < 4; k++) st += '<path d="M' + (226 + k * 0.5) + ' ' + (262 + k * 16) + 'h28" stroke="' + n.c2 + '" stroke-width="6"/>';
    return '<path d="M136 220Q200 262 264 220L262 244Q200 280 138 244Z" fill="' + n.c + '"/><path d="M150 236Q200 262 250 236" stroke="' + n.c2 + '" stroke-width="5" fill="none" stroke-dasharray="10 8"/>' +
      '<path d="M222 244L258 244L262 330L226 330Z" fill="' + n.c + '"/>' + st + '<path d="M228 330v12M236 330v14M244 330v12M252 330v14M260 330v12" stroke="' + n.c + '" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M144 226Q200 258 256 226" stroke="#fff" stroke-width="2" fill="none" opacity=".35"/>';
  }
  if (n.tag === 'bowtie2') return '<g><path d="M200 248L172 232Q166 248 172 264Z" fill="' + n.c + '" stroke="' + n.c2 + '" stroke-width="2"/><path d="M200 248L228 232Q234 248 228 264Z" fill="' + n.c + '" stroke="' + n.c2 + '" stroke-width="2"/><circle cx="200" cy="248" r="8" fill="#3a2a1a"/><path d="M178 244l6 4-6 4M222 244l-6 4 6 4" stroke="#3a2a1a" stroke-width="2" fill="none"/></g>';
  if (n.tag === 'pearl') { let p = ''; for (let k = 0; k <= 10; k++) { const t = k / 10, x = 150 + t * 100, y = 236 + Math.sin(t * Math.PI) * 16; p += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" fill="#fffaf2" stroke="#d9cfc2"/><circle cx="' + (x - 1.5).toFixed(1) + '" cy="' + (y - 1.5).toFixed(1) + '" r="1.6" fill="#fff"/>'; } return p; }
  return '';
}
const PET_HAT = ['bow', 'flower', 'crown', 'party', 'frog', 'chef', 'santa', 'antlers', 'witch', 'bunny'];
function petHatEar(a, side) {
  if (a === 'bow' && side === 'R') return '<g transform="translate(262 62) rotate(18)"><path d="M0 0L-22-12Q-28 2-22 14Z" fill="#f28bab" stroke="#d46a8c" stroke-width="2"/><path d="M0 0L22-12Q28 2 22 14Z" fill="#f28bab" stroke="#d46a8c" stroke-width="2"/><circle r="6" fill="#d46a8c"/><circle cx="-14" cy="-3" r="2" fill="#fff" opacity=".7"/></g>';
  if (a === 'flower' && side === 'L') return '<g transform="translate(130 70)">' + [0, 72, 144, 216, 288].map(d => '<ellipse cx="0" cy="-11" rx="7" ry="11" fill="#fff4f8" stroke="#f2b6c8" stroke-width="1.5" transform="rotate(' + d + ')"/>').join('') + '<circle r="6" fill="#f6c94e"/></g>';
  return '';
}
function petHatTop(a, u) {
  if (a === 'crown') return '<g transform="translate(200 78)"><path d="M-30 0L-34-30L-16-14L0-36L16-14L34-30L30 0Z" fill="url(#' + u + 'gd)" stroke="#9a6d1e" stroke-width="2" stroke-linejoin="round"/><circle cx="0" cy="-12" r="4.5" fill="#e0526a"/><circle cx="-18" cy="-8" r="3" fill="#5b8fd6"/><circle cx="18" cy="-8" r="3" fill="#7cc7a4"/></g>';
  if (a === 'party') return '<g transform="translate(212 74) rotate(12)"><path d="M-24 0L0-62L24 0Z" fill="#8fb6e8"/><path d="M-17-18L-8-40M-4 0L8-50M12 0L16-28" stroke="#f6e27a" stroke-width="6" opacity=".9"/><ellipse cx="0" cy="0" rx="25" ry="6" fill="#6f98d0"/><circle cx="0" cy="-64" r="8" fill="#f28bab"/></g>';
  if (a === 'frog') return '<g><path d="M128 108C128 60 166 46 200 46C234 46 272 60 272 108C250 96 150 96 128 108Z" fill="#8cc46a" stroke="#5e9a44" stroke-width="2.5"/><circle cx="168" cy="54" r="16" fill="#8cc46a" stroke="#5e9a44" stroke-width="2.5"/><circle cx="232" cy="54" r="16" fill="#8cc46a" stroke="#5e9a44" stroke-width="2.5"/><circle cx="168" cy="52" r="9" fill="#fff"/><circle cx="232" cy="52" r="9" fill="#fff"/><circle cx="170" cy="53" r="4.5" fill="#1c1410"/><circle cx="230" cy="53" r="4.5" fill="#1c1410"/><path d="M182 84Q200 94 218 84" fill="none" stroke="#3e6e2c" stroke-width="3" stroke-linecap="round"/><ellipse cx="160" cy="80" rx="7" ry="4" fill="#f2a0a8" opacity=".7"/><ellipse cx="240" cy="80" rx="7" ry="4" fill="#f2a0a8" opacity=".7"/></g>';
  if (a === 'santa') return '<g><path d="M134 96C136 50 180 28 222 32C266 36 294 72 306 120C292 108 278 92 262 84C264 88 266 92 268 96Z" fill="#d9363e"/><path d="M180 40C214 30 256 44 280 76" stroke="#f0636a" stroke-width="6" fill="none" opacity=".6" stroke-linecap="round"/>' +
    '<path d="M130 98Q200 78 270 98" stroke="#fff" stroke-width="20" stroke-linecap="round" fill="none" filter="url(#' + u + 'f)"/><circle cx="306" cy="122" r="14" fill="#fff" filter="url(#' + u + 'f)"/></g>';
  if (a === 'antlers') { const br = (m) => '<g transform="translate(200 0) scale(' + m + ' 1) translate(-200 0)"><path d="M164 84C156 60 150 40 134 22M152 52C140 50 128 44 120 34M146 36C150 24 150 14 146 4" stroke="#9a6a44" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M164 84C156 60 150 40 134 22" stroke="#c08a5e" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/></g>'; return br(1) + br(-1) + '<g transform="translate(200 72)"><ellipse cx="-8" cy="0" rx="10" ry="5" fill="#2f7d4a" transform="rotate(-20)"/><ellipse cx="8" cy="0" rx="10" ry="5" fill="#2f7d4a" transform="rotate(20)"/><circle cx="-3" cy="-2" r="4" fill="#d9363e"/><circle cx="4" cy="-1" r="4" fill="#d9363e"/></g>'; }
  if (a === 'witch') return '<g><ellipse cx="200" cy="90" rx="96" ry="16" fill="#3e2a5a"/><path d="M146 88C160 56 178 20 196 -4C204 -14 222 -20 236 -12C222 -8 214 2 214 18C220 44 238 68 254 88Z" fill="#4a3270"/><path d="M152 80Q200 66 250 80L252 88Q200 76 150 88Z" fill="#f2c14e"/><rect x="188" y="68" width="22" height="16" rx="3" fill="none" stroke="#f2c14e" stroke-width="3"/><path d="M170 50l4 6M226 38l-3 6" stroke="#f2c14e" stroke-width="2" stroke-linecap="round" opacity=".6"/></g>';
  if (a === 'bunny') return '<g><path d="M174 82C160 40 156 -6 170 -20C186 -30 196 20 192 82Z" fill="#fff" stroke="#eee" stroke-width="2"/><path d="M178 76C170 44 168 6 174 -8C182 -10 188 30 186 76Z" fill="#f6b6c2"/>' +
    '<g transform="rotate(24 222 80)"><path d="M210 82C208 40 214 -4 228 -10C244 -14 240 40 232 82Z" fill="#fff" stroke="#eee" stroke-width="2"/><path d="M216 76C214 44 218 8 226 2C232 6 232 40 226 76Z" fill="#f6b6c2"/></g></g>';
  if (a === 'chef') return '<g><path d="M150 88C134 84 132 58 152 54C152 34 178 28 190 40C200 24 228 28 230 46C252 42 266 66 250 88Z" fill="#fff" stroke="#e2dcd4" stroke-width="2.5"/><rect x="150" y="80" width="100" height="22" rx="6" fill="#fff" stroke="#e2dcd4" stroke-width="2.5"/></g>';
  return '';
}

/* Kopf. o: mood, acc, headS */
function petHead(b, u, r, o) {
  const mood = o.mood || 'ok', acc = o.acc || {};
  const B = b.base, L = b.light, D = b.dark, Mi = b.mid;
  const pts = b.pat === 'points', tux = b.pat === 'tux';
  const turn = mood === 'disgust' ? 'rotate(-11deg) translateX(-10px)' : mood === 'goofy' ? 'rotate(13deg)' : mood === 'bleh' ? 'rotate(-5deg)' : '';
  let s = '<g class="cz-head" style="transform-origin:200px 210px"><g style="transform:' + (turn ? turn + ' ' : '') + 'scale(' + o.headS + ');transform-origin:200px 200px">';
  s += petNeckBack(acc.neck);
  const earC = pts ? D : (b.pat === 'calico' ? '#d98a44' : B);
  const earC2 = pts ? D : (b.pat === 'calico' ? '#3a3234' : B);
  const earL = mood === 'sad' ? -22 : mood === 'disgust' ? -30 : mood === 'shock' ? -38 : mood === 'goofy' ? -44 : 0;
  const earR = mood === 'sad' ? 22 : mood === 'disgust' ? 30 : mood === 'shock' ? 38 : mood === 'goofy' ? 6 : 0;
  s += '<g class="cz-earL" style="transform-origin:150px 110px;transform:rotate(' + earL + 'deg)"><path d="M118 118C112 84 116 52 126 34C142 44 166 64 180 88Z" fill="' + earC + '" filter="url(#' + u + 'f)"/><path d="M128 104C126 82 128 62 132 50C144 60 158 74 166 90Z" fill="url(#' + u + 'ea)"/>' +
    '<path d="M134 96l-6-16M140 92l-4-18M146 94l0-14" stroke="#fff" stroke-width="1.4" opacity=".75" stroke-linecap="round"/>' + petHatEar(acc.hat, 'L') + '</g>';
  s += '<g class="cz-earR" style="transform-origin:250px 110px;transform:rotate(' + earR + 'deg)"><path d="M282 118C288 84 284 52 274 34C258 44 234 64 220 88Z" fill="' + earC2 + '" filter="url(#' + u + 'f)"/><path d="M272 104C274 82 272 62 268 50C256 60 242 74 234 90Z" fill="url(#' + u + 'ea)"/>' +
    '<path d="M266 96l6-16M260 92l4-18M254 94l0-14" stroke="#fff" stroke-width="1.4" opacity=".75" stroke-linecap="round"/>' + petHatEar(acc.hat, 'R') + '</g>';
  s += '<path d="M200 70C140 70 104 108 104 152C104 174 110 190 118 200L108 210L126 212L120 222L140 220C156 232 176 238 200 238C224 238 244 232 260 220L280 222L274 212L292 210L282 200C290 190 296 174 296 152C296 108 260 70 200 70Z" fill="url(#' + u + 'hd)" filter="url(#' + u + 'f)"/>';
  s += '<g filter="url(#' + u + 'f)"><g clip-path="url(#' + u + 'ch)">';
  if (b.pat === 'tabby') s += '<g stroke="' + D + '" stroke-linecap="round" fill="none" opacity=".6" filter="url(#' + u + 's)"><path d="M200 80v34M184 84l6 28M216 84l-6 28" stroke-width="6"/><path d="M110 150q18 2 30-8M108 170q20 0 32-10M290 150q-18 2-30-8M292 170q-20 0-32-10" stroke-width="6"/></g>';
  if (b.pat === 'calico') s += '<g filter="url(#' + u + 's)"><ellipse cx="150" cy="104" rx="46" ry="32" fill="#d98a44"/><ellipse cx="258" cy="102" rx="40" ry="30" fill="#3a3234"/></g>';
  if (pts) s += '<ellipse cx="200" cy="176" rx="62" ry="54" fill="' + D + '" opacity=".78" filter="url(#' + u + 'b)"/>';
  if (tux) s += '<path d="M200 150C180 160 168 186 172 214C180 230 220 230 228 214C232 186 220 160 200 150Z" fill="#f7f5f2" filter="url(#' + u + 'f)"/>';
  s += '</g></g>' + furStrokes(r, 200, 150, 88, 70, 120, D, 0.14, 7) + furStrokes(r, 200, 150, 88, 70, 70, L, 0.2, 6);
  const pad = tux || !pts ? (b.isDark ? '#3a3336' : L) : '#3e2e26';
  s += '<ellipse cx="184" cy="190" rx="20" ry="15" fill="' + pad + '" opacity=".9" filter="url(#' + u + 's)"/><ellipse cx="216" cy="190" rx="20" ry="15" fill="' + pad + '" opacity=".9" filter="url(#' + u + 's)"/>';
  s += '<g fill="' + (b.isDark ? '#6a5a5c' : Mi) + '" opacity=".6"><circle cx="176" cy="188" r="1.6"/><circle cx="184" cy="194" r="1.6"/><circle cx="174" cy="196" r="1.6"/><circle cx="224" cy="188" r="1.6"/><circle cx="216" cy="194" r="1.6"/><circle cx="226" cy="196" r="1.6"/></g>';
  // Augen
  const Y = 146;
  const pupW = mood === 'happy' ? 9 : mood === 'shock' ? 3.2 : mood === 'sad' || mood === 'disgust' ? 5 : 6.5;
  const pupH = mood === 'shock' ? 4 : 15;
  const lid = mood === 'sad' ? { ly: -4, t: 6 } : mood === 'disgust' ? { ly: 0, t: -6 } : mood === 'bleh' ? { ly: -3, t: 0 } : mood === 'sleepy' ? { ly: 4, t: 2 } : null;
  const shut = mood === 'yawn' || mood === 'love' || mood === 'lick';
  const eye = (cx, grad, flip, pdx, ps) => {
    let top = null, bot = mood === 'disgust';
    if (lid) {
      const a = Y + lid.ly, c1 = a - 4 + (flip ? -lid.t : lid.t), c2 = a - 4 + (flip ? lid.t : -lid.t);
      top = 'M' + (cx - 28) + ' ' + a + 'C' + (cx - 10) + ' ' + c1 + ' ' + (cx + 10) + ' ' + c2 + ' ' + (cx + 28) + ' ' + a;
    }
    const botC = 'C' + (cx + 10) + ' ' + (Y + 6) + ' ' + (cx - 10) + ' ' + (Y + 6) + ' ' + (cx - 28) + ' ' + (Y + 13);
    const cid = u + 'e' + cx;
    let e = '<g class="cz-eye" transform="translate(' + cx + ' ' + Y + ') scale(' + eyeS + ') translate(' + (-cx) + ' ' + (-Y) + ')">';
    if (top) e += '<clipPath id="' + cid + '"><path d="' + top + 'L' + (cx + 28) + ' ' + (bot ? Y + 13 + botC : (Y + 30) + 'L' + (cx - 28) + ' ' + (Y + 30)) + 'Z"/></clipPath><g clip-path="url(#' + cid + ')">';
    e += '<path d="M' + (cx - 25) + ' ' + Y + 'C' + (cx - 18) + ' ' + (Y - 22) + ' ' + (cx + 18) + ' ' + (Y - 22) + ' ' + (cx + 25) + ' ' + Y + 'C' + (cx + 18) + ' ' + (Y + 20) + ' ' + (cx - 18) + ' ' + (Y + 20) + ' ' + (cx - 25) + ' ' + Y + 'Z" fill="#1c1410"/>' +
      '<ellipse cx="' + cx + '" cy="' + (Y + 1) + '" rx="20" ry="17" fill="url(#' + grad + ')"/>' +
      '<g class="cz-look"><ellipse class="cz-pupil" cx="' + (cx + pdx) + '" cy="' + (Y + 1) + '" rx="' + (pupW * ps) + '" ry="' + (pupH * ps) + '" fill="#0d0907"/>' +
      '<ellipse cx="' + cx + '" cy="' + (Y + 10) + '" rx="13" ry="5" fill="#fff" opacity=".16"/><ellipse cx="' + (cx - 7) + '" cy="' + (Y - (top ? 1 : 7)) + '" rx="6" ry="5" fill="#fff" opacity=".95"/><circle cx="' + (cx - 12) + '" cy="' + (Y + (top ? 3 : -1)) + '" r="1.8" fill="#fff" opacity=".9"/><circle cx="' + (cx + 8) + '" cy="' + (Y + 7) + '" r="2.4" fill="#fff" opacity=".8"/>' +
      '</g><path d="M' + (cx - 26) + ' ' + (Y + 1) + 'C' + (cx - 18) + ' ' + (Y - 23) + ' ' + (cx + 18) + ' ' + (Y - 23) + ' ' + (cx + 26) + ' ' + (Y + 1) + '" fill="none" stroke="#1c1410" stroke-width="3" stroke-linecap="round"/>';
    if (top) e += '</g><path d="' + top.replace('M' + (cx - 28), 'M' + (cx - 26)) + '" fill="none" stroke="#1c1410" stroke-width="3.2" stroke-linecap="round"/>';
    if (bot) e += '<path d="M' + (cx + 22) + ' ' + (Y + 11) + 'C' + (cx + 10) + ' ' + (Y + 6.5) + ' ' + (cx - 10) + ' ' + (Y + 6.5) + ' ' + (cx - 22) + ' ' + (Y + 11) + '" fill="none" stroke="#1c1410" stroke-width="2" opacity=".7"/>';
    return e + '</g>';
  };
  const goofy = mood === 'goofy';
  const eyeS = o.eyeS || 1.08;
  if (shut) {
    // geschlossene Augen: Gähnen = zusammengekniffen, Liebe/Putzen = zufriedene Bögen
    s += mood === 'yawn' ? '<path d="M136 140l22 8-22 8M264 140l-22 8 22 8" fill="none" stroke="#1c1410" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<path d="M136 152q24-18 48 0M216 152q24-18 48 0" fill="none" stroke="#1c1410" stroke-width="4" stroke-linecap="round"/><path d="M140 150l-6 4M260 150l6 4" stroke="#1c1410" stroke-width="2.5" stroke-linecap="round"/>';
  } else s += '<g class="cz-eyes" style="transform-origin:200px ' + Y + 'px">' + eye(160, u + 'ir', false, goofy ? 9 : 0, goofy ? 0.8 : 1) + eye(240, b.odd ? u + 'ir2' : u + 'ir', true, goofy ? -6 : 0, goofy ? 1.25 : 1) + '</g>';
  s += '<g class="cz-closed" opacity="0"><path d="M136 148q24 14 48 0M216 148q24 14 48 0" fill="none" stroke="#1c1410" stroke-width="3.5" stroke-linecap="round"/></g>';
  if (mood === 'disgust') s += '<path d="M146 112l24 8M254 112l-24 8" stroke="' + (b.isDark || tux ? '#a89a9c' : D) + '" stroke-width="4" stroke-linecap="round" opacity=".55"/>';
  // Nase & Mund
  s += '<path d="M188 174C188 168 212 168 212 174C212 180 204 186 200 188C196 186 188 180 188 174Z" fill="url(#' + u + 'no)"/><ellipse cx="196" cy="172" rx="4" ry="2" fill="#fff" opacity=".6"/>';
  const ink = 'stroke="#3a2420" stroke-width="2.4" stroke-linecap="round" fill="none"';
  if (mood === 'hungry') s += '<path d="M200 188v6M186 198q14 16 28 0q-14 6-28 0Z" fill="#c45a6a" stroke="#3a2420" stroke-width="2.2" stroke-linejoin="round"/>';
  else if (mood === 'disgust') s += '<path d="M200 188v6M182 204q6-8 12-2t12 0t12-6" ' + ink + '/><path d="M207 203Q212 214 218 206Z" fill="url(#' + u + 'to)" opacity=".9"/>';
  else if (mood === 'yawn') s += '<path d="M200 186v4" ' + ink + '/><path d="M178 196Q200 186 222 196Q226 236 200 244Q174 236 178 196Z" fill="#7a2a36" stroke="#3a2420" stroke-width="2.4"/><path d="M186 230Q200 220 214 230Q206 242 200 242Q194 242 186 230Z" fill="url(#' + u + 'to)"/><path d="M184 198l3 7 3-6M216 198l-3 7-3-6" fill="#fff"/>';
  else if (mood === 'lick') s += '<path d="M200 188v6M190 196q10 6 20 0" ' + ink + '/><path d="M194 198C193 210 198 216 204 214C208 212 208 204 206 198Z" fill="url(#' + u + 'to)" stroke="#c45a6a" stroke-width="1.4"/>';
  else if (mood === 'shock') s += '<path d="M200 188v5" ' + ink + '/><ellipse cx="200" cy="203" rx="6" ry="8" fill="#3a2420"/><ellipse cx="200" cy="206" rx="4" ry="3.5" fill="#c45a6a"/>';
  else if (mood === 'bleh') s += '<path d="M200 188v6" ' + ink + '/><path d="M184 198q16 10 32 0" fill="#3a2420" stroke="#3a2420" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<g class="cz-tongue" style="transform-origin:200px 200px"><path d="M188 200C186 222 192 236 200 236C208 236 214 222 212 200Z" fill="url(#' + u + 'to)" stroke="#c45a6a" stroke-width="1.6"/><path d="M200 204v22" stroke="#c45a6a" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><ellipse cx="194" cy="214" rx="2.4" ry="5" fill="#fff" opacity=".45"/></g>';
  else s += '<path d="M200 188v7M200 195q-8 8-16 2M200 195q8 8 16 2" ' + ink + '/>' + (goofy ? '<path d="M206 199C206 210 214 214 219 208C222 204 220 199 216 198Z" fill="url(#' + u + 'to)" stroke="#c45a6a" stroke-width="1.4"/>' : '');
  const blush = mood === 'love' ? 0.6 : mood === 'happy' || goofy || mood === 'bleh' || mood === 'lick' ? 0.4 : mood === 'shock' || mood === 'disgust' ? 0 : 0.22;
  if (blush) s += '<ellipse cx="148" cy="182" rx="15" ry="8" fill="#ff8fa0" opacity="' + blush + '" filter="url(#' + u + 's)"/><ellipse cx="252" cy="182" rx="15" ry="8" fill="#ff8fa0" opacity="' + blush + '" filter="url(#' + u + 's)"/>';
  const wc = b.isDark || tux ? '#e8e2dc' : '#ffffff';
  s += '<g stroke="' + wc + '" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".85"><path d="M172 190q-44-8-80-2M172 196q-42 2-78 12M174 202q-36 10-66 28M228 190q44-8 80-2M228 196q42 2 78 12M226 202q36 10 66 28"/></g>';
  s += '<g fill="' + wc + '" opacity=".8"><circle cx="150" cy="118" r="1.4"/><circle cx="156" cy="114" r="1.4"/><circle cx="250" cy="118" r="1.4"/><circle cx="244" cy="114" r="1.4"/></g>';
  s += petHatTop(acc.hat, u) + petNeckFront(acc.neck, u);
  s += '</g></g>';
  return s;
}

/* Sitzende Katze von vorn. o: { mood, age: 0..1, acc: {neck, hat} } */
function petCatSVG(b, o) {
  o = o || {};
  const u = 'pc' + (++petUid);
  const r = petRand(7);
  const age = o.age === undefined ? 1 : o.age;
  const headS = 1.14 - age * 0.14;
  const bodyS = (0.84 + age * 0.16) * (o.mood === 'shock' ? 1.06 : 1);
  const B = b.base, L = b.light, D = b.dark, Mi = b.mid;
  const pts = b.pat === 'points', tux = b.pat === 'tux';
  let s = '<svg class="cz-cat" viewBox="0 0 400 420" xmlns="http://www.w3.org/2000/svg">' +
    petDefs(b, u, '<clipPath id="' + u + 'cb"><path d="M200 172C150 172 128 214 124 262C119 318 126 362 150 382L250 382C274 362 281 318 276 262C272 214 250 172 200 172Z"/></clipPath>');
  s += '<ellipse cx="200" cy="392" rx="120" ry="16" fill="#5a3a24" opacity=".22" filter="url(#' + u + 'b)"/>';
  s += '<g class="cz-breath" style="transform-origin:200px 390px">';
  const tailC = pts ? D : B;
  const tailD = o.mood === 'shock' ? 'M262 372C318 378 340 330 336 280C334 250 330 226 330 196' : 'M262 372C318 378 352 350 344 304C338 270 312 262 304 236';
  s += '<g class="cz-tail" style="transform-origin:262px 372px"><path d="' + tailD + '" fill="none" stroke="' + Mi + '" stroke-width="' + (o.mood === 'shock' ? 42 : 30) + '" stroke-linecap="round" filter="url(#' + u + 'f)"/>' +
    '<path d="' + tailD + '" fill="none" stroke="' + tailC + '" stroke-width="' + (o.mood === 'shock' ? 34 : 24) + '" stroke-linecap="round"/>' +
    (b.pat === 'tabby' && o.mood !== 'shock' ? '<path d="M330 352l18-10M346 318l20-2M342 290l18 4M318 262l16 8" stroke="' + D + '" stroke-width="7" stroke-linecap="round" opacity=".7" filter="url(#' + u + 's)"/>' : '') +
    (b.pat === 'calico' ? '<path d="' + tailD.replace(/^M262 372C318 378/, 'M300 330C330 300') + '" fill="none" stroke="#d98a44" stroke-width="20" stroke-linecap="round" opacity=".9" filter="url(#' + u + 's)"/>' : '') + '</g>';
  s += '<g style="transform:scale(' + bodyS + ');transform-origin:200px 390px">';
  s += '<g filter="url(#' + u + 'f)"><ellipse cx="146" cy="352" rx="42" ry="40" fill="' + Mi + '"/><ellipse cx="254" cy="352" rx="42" ry="40" fill="' + Mi + '"/>' +
    '<path d="M200 172C150 172 128 214 124 262C119 318 126 362 150 382L250 382C274 362 281 318 276 262C272 214 250 172 200 172Z" fill="url(#' + u + 'bd)"/></g>';
  s += '<g filter="url(#' + u + 'f)"><g clip-path="url(#' + u + 'cb)">';
  if (b.pat === 'tabby') s += '<g stroke="' + D + '" stroke-width="10" stroke-linecap="round" fill="none" opacity=".55" filter="url(#' + u + 's)"><path d="M126 250q16 8 22 26M124 292q18 6 26 22M130 334q16 4 22 18M274 250q-16 8-22 26M276 292q-18 6-26 22M270 334q-16 4-22 18"/></g>';
  if (b.pat === 'calico') s += '<g filter="url(#' + u + 's)" opacity=".95"><ellipse cx="140" cy="270" rx="34" ry="44" fill="#d98a44"/><ellipse cx="266" cy="320" rx="30" ry="40" fill="#3a3234"/><ellipse cx="250" cy="226" rx="22" ry="18" fill="#d98a44"/></g>';
  if (pts) s += '<rect x="100" y="330" width="200" height="60" fill="' + D + '" opacity=".25" filter="url(#' + u + 'b)"/>';
  s += furStrokes(r, 200, 285, 70, 95, 140, D, 0.18, 9) + furStrokes(r, 200, 285, 70, 95, 90, L, 0.22, 8);
  s += '</g></g>';
  const chest = tux ? '#f7f5f2' : L;
  s += '<path d="M200 196C176 200 164 228 166 262C168 298 184 318 200 322C216 318 232 298 234 262C236 228 224 200 200 196Z" fill="' + chest + '" opacity="' + (tux ? 1 : 0.85) + '" filter="url(#' + u + 'f)"/>';
  s += '<path d="M200 206C186 212 178 236 180 258M200 210C214 214 222 236 220 258" stroke="' + Mi + '" stroke-width="1.4" fill="none" opacity=".25"/>';
  s += '<path d="M170 232l8 12 6-10 7 14 9-12 9 12 7-14 6 10 8-12C226 262 214 276 200 278C186 276 174 262 170 232Z" fill="' + chest + '" opacity="' + (tux ? 1 : 0.9) + '" filter="url(#' + u + 'f)"/>';
  const leg = tux ? '#f7f5f2' : (pts ? D : B), paw = tux ? '#ffffff' : (pts ? D : L);
  const stripe = (x) => b.pat === 'tabby' ? '<path d="M' + x + ' 320h20M' + (x - 1) + ' 336h22M' + x + ' 352h20" stroke="' + D + '" stroke-width="5" stroke-linecap="round" opacity=".35" filter="url(#' + u + 's)"/>' : '';
  const bean = (x) => '<g class="cz-beans" opacity="0"><ellipse cx="' + x + '" cy="378" rx="7" ry="5.5" fill="#f2a7b0"/><circle cx="' + (x - 9) + '" cy="368" r="3.2" fill="#f2a7b0"/><circle cx="' + (x - 3) + '" cy="364" r="3.2" fill="#f2a7b0"/><circle cx="' + (x + 3) + '" cy="364" r="3.2" fill="#f2a7b0"/><circle cx="' + (x + 9) + '" cy="368" r="3.2" fill="#f2a7b0"/></g>';
  s += '<g class="cz-armL" style="transform-origin:178px 300px"><path d="M166 300C164 330 164 356 166 378L192 378C194 352 194 326 190 298Z" fill="' + leg + '" filter="url(#' + u + 'f)"/>' + stripe(168) +
    '<ellipse cx="178" cy="380" rx="19" ry="11" fill="' + paw + '"/><path d="M172 384v-6M178 385v-7M184 384v-6" stroke="' + Mi + '" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></g>';
  s += '<g class="cz-armR" style="transform-origin:222px 300px"><path d="M234 300C236 330 236 356 234 378L208 378C206 352 206 326 210 298Z" fill="' + leg + '" filter="url(#' + u + 'f)"/>' + stripe(212) +
    '<ellipse cx="222" cy="380" rx="19" ry="11" fill="' + paw + '"/><path d="M216 384v-6M222 385v-7M228 384v-6" stroke="' + Mi + '" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>' + bean(222) + '</g>';
  s += '</g>';
  s += petHead(b, u, r, { mood: o.mood, acc: o.acc, headS: headS, eyeS: 1.06 + (1 - age) * 0.1 });
  s += '</g></svg>';
  return s;
}

/* Kastenbrot-Pose: Pfoten eingezogen, rund wie ein Brotlaib */
function petLoafSVG(b, o) {
  o = o || {};
  const u = 'pl' + (++petUid);
  const r = petRand(9);
  const age = o.age === undefined ? 1 : o.age;
  const headS = 1.14 - age * 0.14, bodyS = 0.86 + age * 0.14;
  const B = b.base, L = b.light, D = b.dark, Mi = b.mid, pts = b.pat === 'points', tux = b.pat === 'tux';
  const loaf = 'M200 214C128 214 88 262 88 318C88 362 110 386 150 388L250 388C290 386 312 362 312 318C312 262 272 214 200 214Z';
  let s = '<svg class="cz-cat" viewBox="0 0 400 420" xmlns="http://www.w3.org/2000/svg">' + petDefs(b, u, '<clipPath id="' + u + 'cl"><path d="' + loaf + '"/></clipPath>');
  s += '<ellipse cx="200" cy="394" rx="138" ry="16" fill="#5a3a24" opacity=".22" filter="url(#' + u + 'b)"/>';
  s += '<g class="cz-breath" style="transform-origin:200px 390px"><g style="transform:scale(' + bodyS + ');transform-origin:200px 392px">';
  s += '<path d="' + loaf + '" fill="url(#' + u + 'bd)" filter="url(#' + u + 'f)"/>';
  s += '<g filter="url(#' + u + 'f)"><g clip-path="url(#' + u + 'cl)">';
  if (b.pat === 'tabby') s += '<g stroke="' + D + '" stroke-width="11" stroke-linecap="round" fill="none" opacity=".5" filter="url(#' + u + 's)"><path d="M96 290q24 6 30 34M98 336q22 4 30 30M304 290q-24 6-30 34M302 336q-22 4-30 30M130 250q12 12 12 30M270 250q-12 12-12 30"/></g>';
  if (b.pat === 'calico') s += '<g filter="url(#' + u + 's)"><ellipse cx="116" cy="310" rx="40" ry="50" fill="#d98a44"/><ellipse cx="286" cy="300" rx="36" ry="46" fill="#3a3234"/><ellipse cx="250" cy="370" rx="30" ry="18" fill="#d98a44"/></g>';
  if (pts) s += '<rect x="80" y="340" width="240" height="60" fill="' + D + '" opacity=".28" filter="url(#' + u + 'b)"/>';
  s += furStrokes(r, 200, 310, 104, 80, 170, D, 0.17, 9) + furStrokes(r, 200, 310, 104, 80, 100, L, 0.22, 8);
  s += '</g></g>';
  s += '<path d="M200 250C168 252 150 282 152 318C154 350 176 372 200 374C224 372 246 350 248 318C250 282 232 252 200 250Z" fill="' + (tux ? '#f7f5f2' : L) + '" opacity="' + (tux ? 1 : 0.8) + '" filter="url(#' + u + 'f)"/>';
  const paw = tux ? '#ffffff' : (pts ? D : L);
  s += '<g filter="url(#' + u + 'f)"><ellipse cx="176" cy="384" rx="17" ry="7" fill="' + paw + '"/><ellipse cx="224" cy="384" rx="17" ry="7" fill="' + paw + '"/></g>';
  const tc = pts ? D : B;
  s += '<g class="cz-tail" style="transform-origin:300px 370px"><path d="M300 360C312 384 270 396 236 392" fill="none" stroke="' + Mi + '" stroke-width="28" stroke-linecap="round" filter="url(#' + u + 'f)"/><path d="M300 360C312 384 270 396 236 392" fill="none" stroke="' + tc + '" stroke-width="22" stroke-linecap="round"/></g>';
  s += '</g>';
  s += '<g style="transform:translateY(' + (50 + (1 - age) * 6) + 'px)">' + petHead(b, u, r, { mood: o.mood, acc: o.acc, headS: headS, eyeS: 1.06 + (1 - age) * 0.1 }) + '</g>';
  s += '</g></svg>';
  return s;
}

/* Schlafende, eingerollte Katze */
function petSleepSVG(b, o) {
  o = o || {};
  const u = 'ps' + (++petUid);
  const r = petRand(11);
  const B = b.base, L = b.light, D = b.dark, Mi = b.mid, pts = b.pat === 'points', tux = b.pat === 'tux';
  let s = '<svg class="cz-cat" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<filter id="' + u + 'f" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    '<filter id="' + u + 'b"><feGaussianBlur stdDeviation="6"/></filter><filter id="' + u + 's"><feGaussianBlur stdDeviation="2.2"/></filter>' +
    '<radialGradient id="' + u + 'g" cx="45%" cy="30%" r="80%"><stop offset="0" stop-color="' + L + '"/><stop offset=".5" stop-color="' + B + '"/><stop offset="1" stop-color="' + Mi + '"/></radialGradient>' +
    '<clipPath id="' + u + 'c"><ellipse cx="200" cy="200" rx="130" ry="72"/></clipPath></defs>';
  s += '<ellipse cx="200" cy="268" rx="150" ry="16" fill="#5a3a24" opacity=".22" filter="url(#' + u + 'b)"/>';
  s += '<g class="cz-sleepbreath" style="transform-origin:200px 268px">';
  s += '<ellipse cx="200" cy="200" rx="130" ry="72" fill="url(#' + u + 'g)" filter="url(#' + u + 'f)"/>';
  s += '<g clip-path="url(#' + u + 'c)">';
  if (b.pat === 'tabby') s += '<g stroke="' + D + '" stroke-width="11" stroke-linecap="round" fill="none" opacity=".5" filter="url(#' + u + 's)"><path d="M140 134q10 30 0 60M180 128q12 34 2 70M220 128q12 34 2 70M262 134q10 30 0 60M300 148q6 24-2 46"/></g>';
  if (b.pat === 'calico') s += '<g filter="url(#' + u + 's)"><ellipse cx="160" cy="170" rx="50" ry="36" fill="#d98a44"/><ellipse cx="270" cy="200" rx="44" ry="34" fill="#3a3234"/></g>';
  if (pts) s += '<ellipse cx="320" cy="210" rx="60" ry="50" fill="' + D + '" opacity=".3" filter="url(#' + u + 'b)"/>';
  if (tux) s += '<ellipse cx="120" cy="240" rx="60" ry="30" fill="#f7f5f2" filter="url(#' + u + 's)"/>';
  s += furStrokes(r, 200, 200, 120, 64, 160, D, 0.17, 9) + furStrokes(r, 200, 200, 120, 64, 100, L, 0.2, 8);
  s += '</g>';
  // Schwanz um den Körper
  const tc = pts ? D : B;
  s += '<path d="M318 230C300 262 220 270 150 262C120 258 100 250 96 240" fill="none" stroke="' + Mi + '" stroke-width="30" stroke-linecap="round" filter="url(#' + u + 'f)"/>' +
    '<path d="M318 230C300 262 220 270 150 262C120 258 100 250 96 240" fill="none" stroke="' + tc + '" stroke-width="24" stroke-linecap="round"/>';
  if (b.pat === 'tabby') s += '<path d="M280 254v14M240 262v14M200 264v14M160 262v14M124 254v14" stroke="' + D + '" stroke-width="7" stroke-linecap="round" opacity=".55" filter="url(#' + u + 's)"/>';
  // Kopf auf den Pfoten
  const hc = pts ? D : B;
  s += '<g filter="url(#' + u + 'f)"><path d="M72 120C66 96 70 78 78 64C92 76 110 92 118 108Z" fill="' + (b.pat === 'calico' ? '#d98a44' : hc) + '"/><path d="M150 108C160 88 174 76 190 70C192 88 188 106 180 120Z" fill="' + (b.pat === 'calico' ? '#3a3234' : hc) + '"/>' +
    '<ellipse cx="130" cy="164" rx="76" ry="62" fill="' + B + '"/></g>';
  s += '<path d="M82 112C80 98 82 86 86 78C94 86 102 96 106 104Z" fill="#eba6ad" opacity=".85"/><path d="M164 106C170 94 176 86 184 82C184 94 182 104 178 112Z" fill="#eba6ad" opacity=".85"/>';
  if (pts) s += '<ellipse cx="130" cy="178" rx="52" ry="42" fill="' + D + '" opacity=".75" filter="url(#' + u + 'b)"/>';
  if (b.pat === 'tabby') s += '<path d="M130 106v22M116 110l4 18M144 110l-4 18" stroke="' + D + '" stroke-width="6" stroke-linecap="round" opacity=".55" filter="url(#' + u + 's)"/>';
  if (tux) s += '<path d="M130 160C112 170 104 196 112 212C124 224 144 222 152 210C158 190 148 168 130 160Z" fill="#f7f5f2" filter="url(#' + u + 'f)"/>';
  s += '<path d="M92 160q16 10 32 0M140 160q16 10 32 0" fill="none" stroke="#1c1410" stroke-width="3.5" stroke-linecap="round"/>';
  s += '<path d="M124 182C124 177 140 177 140 182C140 186 135 190 132 191C129 190 124 186 124 182Z" fill="' + b.nose + '"/>';
  s += '<path d="M132 191v5M132 196q-6 6-11 1M132 196q6 6 11 1" fill="none" stroke="#3a2420" stroke-width="2.2" stroke-linecap="round"/>';
  s += '<g stroke="' + (b.isDark || tux ? '#e8e2dc' : '#fff') + '" stroke-width="1.4" fill="none" opacity=".8"><path d="M112 190q-34-2-60 8M114 196q-30 8-52 22M152 190q30-4 54 4M150 196q26 8 46 22"/></g>';
  // Pfoten vorn
  const paw = tux ? '#ffffff' : (pts ? D : L);
  s += '<g filter="url(#' + u + 'f)"><ellipse cx="96" cy="232" rx="34" ry="16" fill="' + paw + '"/><ellipse cx="168" cy="236" rx="34" ry="16" fill="' + paw + '"/></g>';
  s += '</g></svg>';
  return s;
}

/* ================================================================
   KATZENZIMMER: Weitere Posen – Sphinx (liegend) und Bauch-oben
   ================================================================ */
function petPatClip(b, u, D, L, clipId, cx, cy, rx, ry) {
  let s = '<g filter="url(#' + u + 'f)"><g clip-path="url(#' + clipId + ')">';
  if (b.pat === 'tabby') { s += '<g stroke="' + D + '" stroke-width="11" stroke-linecap="round" fill="none" opacity=".5" filter="url(#' + u + 's)">'; for (let k = -3; k <= 3; k++) s += '<path d="M' + (cx + k * rx * 0.28) + ' ' + (cy - ry) + 'q' + (k * 4) + ' ' + ry + ' 0 ' + (ry * 2) + '"/>'; s += '</g>'; }
  if (b.pat === 'calico') s += '<g filter="url(#' + u + 's)"><ellipse cx="' + (cx - rx * 0.45) + '" cy="' + (cy - ry * 0.2) + '" rx="' + rx * 0.38 + '" ry="' + ry * 0.55 + '" fill="#d98a44"/><ellipse cx="' + (cx + rx * 0.5) + '" cy="' + (cy + ry * 0.1) + '" rx="' + rx * 0.32 + '" ry="' + ry * 0.5 + '" fill="#3a3234"/></g>';
  if (b.pat === 'points') s += '<ellipse cx="' + (cx + rx * 0.7) + '" cy="' + cy + '" rx="' + rx * 0.5 + '" ry="' + ry + '" fill="' + D + '" opacity=".3" filter="url(#' + u + 'b)"/>';
  s += furStrokes(petRand(13), cx, cy, rx * 0.92, ry * 0.85, 150, D, 0.16, 9) + furStrokes(petRand(14), cx, cy, rx * 0.92, ry * 0.85, 90, L, 0.2, 8);
  return s + '</g></g>';
}
/* Sphinx: liegt flach, Vorderpfoten nach vorn gestreckt */
function petSphinxSVG(b, o) {
  o = o || {};
  const u = 'px' + (++petUid), age = o.age === undefined ? 1 : o.age;
  const headS = 1.1 - age * 0.14, bodyS = 0.86 + age * 0.14;
  const B = b.base, L = b.light, D = b.dark, Mi = b.mid, pts = b.pat === 'points', tux = b.pat === 'tux';
  const body = 'M58 404C54 336 112 286 200 286C288 286 346 336 342 404Z';
  let s = '<svg class="cz-cat" viewBox="0 0 400 420" xmlns="http://www.w3.org/2000/svg">' + petDefs(b, u, '<clipPath id="' + u + 'cl"><path d="' + body + '"/></clipPath>');
  s += '<ellipse cx="200" cy="404" rx="160" ry="16" fill="#5a3a24" opacity=".22" filter="url(#' + u + 'b)"/>';
  s += '<g class="cz-breath" style="transform-origin:200px 404px"><g style="transform:scale(' + bodyS + ');transform-origin:200px 404px">';
  const tc = pts ? D : B;
  s += '<g class="cz-tail" style="transform-origin:330px 390px"><path d="M330 392C368 392 384 360 372 330" fill="none" stroke="' + Mi + '" stroke-width="28" stroke-linecap="round" filter="url(#' + u + 'f)"/><path d="M330 392C368 392 384 360 372 330" fill="none" stroke="' + tc + '" stroke-width="22" stroke-linecap="round"/></g>';
  s += '<path d="' + body + '" fill="url(#' + u + 'bd)" filter="url(#' + u + 'f)"/>';
  s += petPatClip(b, u, D, L, u + 'cl', 200, 345, 140, 60);
  // Vorderpfoten nach vorn
  const leg = tux ? '#f7f5f2' : (pts ? D : B), paw = tux ? '#ffffff' : (pts ? D : L);
  s += '<g filter="url(#' + u + 'f)"><path d="M132 360C126 380 130 400 150 410L186 410C190 392 184 370 170 356Z" fill="' + leg + '"/><path d="M268 360C274 380 270 400 250 410L214 410C210 392 216 370 230 356Z" fill="' + leg + '"/>' +
    '<ellipse cx="160" cy="408" rx="28" ry="12" fill="' + paw + '"/><ellipse cx="240" cy="408" rx="28" ry="12" fill="' + paw + '"/></g>';
  s += '<path d="M150 412v-6M160 413v-7M170 412v-6M230 412v-6M240 413v-7M250 412v-6" stroke="' + Mi + '" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>';
  s += '</g>';
  s += '<g style="transform:translateY(' + (118 + (1 - age) * 8) + 'px)">' + petHead(b, u, petRand(7), { mood: o.mood, acc: o.acc, headS: headS, eyeS: 1.06 + (1 - age) * 0.1 }) + '</g>';
  return s + '</g></svg>';
}
/* Auf dem Rücken liegend, Bauch nach oben, Pfötchen in der Luft */
function petBellySVG(b, o) {
  o = o || {};
  const u = 'pb' + (++petUid);
  const B = b.base, L = b.light, D = b.dark, Mi = b.mid, pts = b.pat === 'points', tux = b.pat === 'tux';
  const paw = tux ? '#ffffff' : (pts ? D : L), leg = tux ? '#f7f5f2' : (pts ? D : B);
  let s = '<svg class="cz-cat" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">' + petDefs(b, u, '<clipPath id="' + u + 'cl"><ellipse cx="230" cy="196" rx="124" ry="62"/></clipPath>');
  s += '<ellipse cx="220" cy="270" rx="170" ry="16" fill="#5a3a24" opacity=".22" filter="url(#' + u + 'b)"/>';
  s += '<g class="cz-sleepbreath" style="transform-origin:220px 260px">';
  // Schwanz
  const tc = pts ? D : B;
  s += '<g class="cz-tail" style="transform-origin:350px 210px"><path d="M346 214C376 220 392 244 384 262" fill="none" stroke="' + Mi + '" stroke-width="26" stroke-linecap="round" filter="url(#' + u + 'f)"/><path d="M346 214C376 220 392 244 384 262" fill="none" stroke="' + tc + '" stroke-width="20" stroke-linecap="round"/></g>';
  // Beine nach oben (hinter dem Körper beginnend)
  const legUp = (x, lean, cls) => '<g class="' + cls + '" style="transform-origin:' + x + 'px 160px"><path d="M' + (x - 14) + ' 170C' + (x - 16 + lean) + ' 130 ' + (x - 8 + lean) + ' 108 ' + (x + lean) + ' 100C' + (x + 10 + lean) + ' 108 ' + (x + 16 + lean) + ' 130 ' + (x + 14) + ' 170Z" fill="' + leg + '" filter="url(#' + u + 'f)"/>' +
    '<ellipse cx="' + (x + lean) + '" cy="98" rx="17" ry="13" fill="' + paw + '" filter="url(#' + u + 'f)"/><ellipse cx="' + (x + lean) + '" cy="101" rx="7" ry="5.5" fill="#f2a7b0"/>' +
    '<circle cx="' + (x + lean - 8) + '" cy="92" r="3" fill="#f2a7b0"/><circle cx="' + (x + lean) + '" cy="89" r="3" fill="#f2a7b0"/><circle cx="' + (x + lean + 8) + '" cy="92" r="3" fill="#f2a7b0"/></g>';
  s += legUp(176, -10, 'cz-legA') + legUp(214, 6, 'cz-legB') + legUp(290, -4, 'cz-legC') + legUp(326, 10, 'cz-legD');
  s += '<ellipse cx="230" cy="196" rx="124" ry="62" fill="url(#' + u + 'bd)" filter="url(#' + u + 'f)"/>';
  s += petPatClip(b, u, D, L, u + 'cl', 230, 196, 124, 62);
  // heller, flauschiger Bauch
  s += '<ellipse cx="242" cy="184" rx="78" ry="36" fill="' + (tux ? '#f7f5f2' : L) + '" opacity="' + (tux ? 1 : 0.9) + '" filter="url(#' + u + 'f)"/>';
  s += '<path d="M190 184q10 6 20 0M224 178q10 6 20 0M258 184q10 6 20 0M216 196q10 6 20 0M250 198q10 6 20 0" stroke="' + Mi + '" stroke-width="1.5" fill="none" opacity=".35"/>';
  // Kopf links, leicht verdreht
  s += '<g transform="translate(104 186) rotate(-26) scale(.72) translate(-200 -150)">' + petHead(b, u, petRand(7), { mood: o.mood || 'love', acc: o.acc, headS: 1, eyeS: 1.08 }) + '</g>';
  return s + '</g></svg>';
}
const CSS_PET_POSES = `
.cz-catbox .cz-look{transform:translate(calc(var(--lx,0) * 6px),calc(var(--ly,0) * 4px));transition:transform .18s ease-out}
.cz-legA,.cz-legB,.cz-legC,.cz-legD{animation:czlegs 3.4s ease-in-out infinite}
.cz-legB{animation-delay:-.8s}.cz-legC{animation-delay:-1.7s}.cz-legD{animation-delay:-2.4s}
@keyframes czlegs{0%,100%{transform:rotate(0)}50%{transform:rotate(5deg)}}
.cz-catbox.kick .cz-legC,.cz-catbox.kick .cz-legD{animation:czbunny .16s ease-in-out infinite alternate}
.cz-catbox.kick .cz-legA,.cz-catbox.kick .cz-legB{animation:czgrab .3s ease-out forwards}
@keyframes czbunny{from{transform:rotate(-14deg) translateY(4px)}to{transform:rotate(12deg) translateY(-6px)}}
@keyframes czgrab{to{transform:rotate(16deg) translateY(10px)}}
.cz-catbox.groom .cz-armR{animation:czgroom 2.6s ease-in-out}
.cz-catbox.groom .cz-head{animation:czgroomhead 2.6s ease-in-out}
@keyframes czgroom{0%,100%{transform:rotate(0)}18%,82%{transform:rotate(168deg)}30%,54%{transform:rotate(160deg)}42%,66%{transform:rotate(172deg)}}
@keyframes czgroomhead{0%,100%{transform:none}20%,80%{transform:rotate(-6deg) translateY(6px)}}
.cz-catbox.stretch svg.cz-cat{animation:czstretch 2.4s ease-in-out}
@keyframes czstretch{0%,100%{transform:none}30%,70%{transform:scale(1.08,.86) translateY(7%)}}
.cz-catbox.lovebl .cz-head{animation:cztilt 1.6s ease-in-out}
`;

/* ================================================================
   KATZENZIMMER: ein Tamagotchi mit eigenem, gemütlichem Look
   ================================================================ */
const PET_HOUR = 3600 * 1000;
const PET_STAT = [
  { k: 'h', name: 'Sattheit', icon: '🍗', col: '#f0a35e' },
  { k: 'f', name: 'Laune', icon: '🧶', col: '#f28bab' },
  { k: 'e', name: 'Energie', icon: '🌙', col: '#8fb6e8' },
  { k: 'c', name: 'Pflege', icon: '🫧', col: '#8cc9a6' }
];
const PET_WISHES = [
  { k: 'tuna', txt: 'Ich hätte so gern Thunfisch …' },
  { k: 'cake', txt: 'Ein Lachs-Törtchen wäre jetzt traumhaft.' },
  { k: 'play', txt: 'Spielst du mit mir? Bitte, bitte!' },
  { k: 'brush', txt: 'Mein Fell fühlt sich so zerzaust an …' },
  { k: 'pet', txt: 'Ich möchte einfach nur gekuschelt werden.' },
  { k: 'toy', txt: 'Ich will mit einem Spielzeug spielen!' },
  { k: 'shrimp', txt: 'Garnelen … ich träume von Garnelen.' },
  { k: 'trick', txt: 'Soll ich dir ein Kunststück zeigen?' }
];
const PET_TALK = {
  happy: ['Prrr … ich hab dich lieb.', 'Das Leben ist schön. Vor allem mit dir.', 'Heute ist ein perfekter Tag.', '*schnurrt zufrieden*', 'Du bist mein Lieblingsmensch.'],
  ok: ['Hallo du!', 'Was machen wir heute?', 'Ich hab dich vermisst.', '*schaut dich mit großen Augen an*'],
  sleepy: ['Ich bin sooo müde …', '*gähnt herzhaft*', 'Kann ich in mein Körbchen?'],
  hungry: ['Mein Bauch knurrt …', 'Miau! Futter? Bitte?', 'Ich hab Huuunger.'],
  bored: ['Mir ist langweilig …', 'Spielst du mit mir?', '*schubst etwas vom Regal*'],
  dirty: ['Mein Fell ist ganz zerzaust …', 'Bürstest du mich?'],
  litter: ['Das Katzenklo … bitte …', 'Hier riecht es komisch.'],
  sleep: ['Zzz …', '*träumt von Fischen*', '*zuckt im Schlaf mit den Pfoten*']
};

function petDefault() { return null; }
function petNow() { return Date.now(); }
function petAgeDays(p) { return (petNow() - p.born) / 86400000; }
function petAgeVal(p) { const d = petAgeDays(p); return d < 2 ? 0.15 : d < 6 ? 0.55 : 1; }
function petStage(p) { const d = petAgeDays(p); return d < 2 ? 'Kätzchen' : d < 6 ? 'Jungkatze' : 'Erwachsene Katze'; }
function petMood(p) {
  if (!p) return 0;
  return clamp((p.h + p.f + p.e + p.c) / 4 - (S.home ? S.home.litter : 0) * 6, 0, 100);
}
function petMoodName(m) { return m >= 85 ? 'Überglücklich' : m >= 70 ? 'Glücklich' : m >= 50 ? 'Zufrieden' : m >= 30 ? 'Etwas traurig' : 'Traurig'; }
function petMoodFace(m) { return m >= 85 ? '😻' : m >= 70 ? '😺' : m >= 50 ? '🙂' : m >= 30 ? '😿' : '🙀'; }
function petLvlNeed(l) { return 40 + l * 20; }
function petBonusPct() {
  const all = petAll();
  if (!all.length) return 0;
  const m = all.reduce((a, p) => a + petMood(p), 0) / all.length;
  const lv = all.reduce((a, p) => a + p.lvl, 0);
  return Math.round(((m >= 85 ? 15 : m >= 70 ? 10 : m >= 50 ? 5 : 0) + Math.min(20, lv * 0.5) + (all.length - 1) * 3) * (S.pUp.p33 ? 1.5 : 1) * (S.sUp.st14 ? 2 : 1));
}
function petMult() { return 1 + petBonusPct() / 100; }
function petNeedsCare() {
  return petAll().some(p => p.h < 30 || p.f < 30 || p.c < 30 || (!p.sleep && p.e < 20) || !!p.wish) || (!!S.home && S.home.litter >= 3);
}

/* ---------- Zeit vergeht (auch offline) ---------- */
function petSim(ms, p) {
  p = p || S.pet;
  if (!p || ms <= 0) return;
  const h = H();
  const pm = { h: p.pers === 'foodie' ? 1.3 : 1, f: p.pers === 'playful' ? 1.3 : 1, e: p.pers === 'lazy' ? 0.7 : 1 };
  let left = Math.min(ms, 72 * PET_HOUR);
  while (left > 0) {
    const step = Math.min(left, 10 * 60000), hr = step / PET_HOUR * petDecayMult(), hs = step / PET_HOUR * petSleepMult();
    left -= step;
    if (p.sleep) {
      p.e = Math.min(100, p.e + 24 * hs * (p.pers === 'lazy' ? 0.85 : 1)); p.h -= 2.5 * hr * pm.h; p.f -= 1 * hr; p.c -= 1 * hr;
      if (p.e >= 100) { p.sleep = false; p.log.unshift([petNow() - left, '☀️ ' + p.name + ' ist ausgeschlafen aufgewacht.']); }
    } else {
      p.h -= 6 * hr * pm.h; p.f -= 5 * hr * pm.f; p.e -= 4.5 * hr * pm.e; p.c -= 3 * hr;
      h.litAcc = (h.litAcc || 0) + hr;
      if (h.litAcc >= 3.5) { h.litAcc = 0; h.litter = Math.min(4, h.litter + 1); }
      if (p.e <= 5) { p.sleep = true; p.log.unshift([petNow() - left, '😴 ' + p.name + ' ist vor Müdigkeit einfach eingeschlafen.']); }
    }
    p.h = clamp(p.h, 0, 100); p.f = clamp(p.f, 0, 100); p.e = clamp(p.e, 0, 100); p.c = clamp(p.c - h.litter * 0.8 * hr, 0, 100);
  }
  const now = petNow();
  if (p.wish && now > p.wish.until) { p.wish = null; }
  if (!p.wish && !p.sleep && now > (p.nextWish || 0)) {
    let w = pick(PET_WISHES);
    if (p.pers === 'cuddly' && Math.random() < 0.4) w = PET_WISHES.find(x => x.k === 'pet');
    if (w.k === 'trick' && !PET_TRICKS.some(t => petTrickAvail(p, t))) w = PET_WISHES[0];
    p.wish = { k: w.k, txt: w.txt, until: now + 3 * PET_HOUR };
    p.nextWish = now + rnd(3, 5) * PET_HOUR;
  }
  p.log = p.log.slice(0, 30);
}
function petTick() {
  const now = petNow();
  petAll().forEach(p => { petSim(now - p.last, p); p.last = now; });
}

/* ---------- Pflege-Aktionen ---------- */
function petXp(n) {
  const p = S.pet;
  p.xp += n;
  while (p.xp >= petLvlNeed(p.lvl)) {
    p.xp -= petLvlNeed(p.lvl); p.lvl++;
    petLog('💕 Eure Freundschaft ist jetzt Stufe ' + p.lvl + '!');
    petFx('lvl');
    sfx('rare');
    if (cz.el) czToast('💕 Freundschaft Stufe ' + p.lvl + '! (+1 % Fische in der Fabrik)');
  }
}
function petLog(t) { S.pet.log.unshift([petNow(), t]); S.pet.log = S.pet.log.slice(0, 30); }
function petCared() {
  const p = S.pet, d = dayKey();
  if (p.careDay === d) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  p.streak = p.careDay === dayKey(y) ? p.streak + 1 : 1;
  p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
  p.careDay = d;
  const c = addCoins(10 + Math.min(p.streak, 7) * 3);
  petLog('📅 Tag ' + p.streak + ' in Folge umsorgt – +' + c + ' Katzentaler.');
}
function petGain(stat, amt) {
  const p = S.pet;
  const before = p[stat];
  p[stat] = clamp(p[stat] + amt, 0, 100);
  return Math.max(0, p[stat] - before);
}
function petWishDone(k) {
  const p = S.pet;
  if (!p.wish || p.wish.k !== k) return;
  p.wish = null;
  const c = addCoins(8);
  petXp(20);
  p.wishes = (p.wishes || 0) + 1;
  petLog('🌟 Wunsch erfüllt! +20 Freundschaft, +' + c + ' Katzentaler.');
  czToast('🌟 Wunsch erfüllt! ' + S.pet.name + ' ist überglücklich.');
}
function petPet() {
  const p = S.pet;
  if (!p || cz.busy) return;
  const now = petNow();
  if (now - (cz.lastPet || 0) < 700) return;
  cz.lastPet = now;
  if (p.sleep) { czSay(pick(PET_TALK.sleep)); petFx('zzz'); return; }
  const g = petGain('f', p.pers === 'cuddly' ? 5 : 3);
  if (g > 0 && (p.petXpHour || 0) < 15) { petXp(1); p.petXpHour = (p.petXpHour || 0) + 1; }
  p.pets = (p.pets || 0) + 1;
  if (p.pets % 5 === 0) petWishDone('pet');
  if (Math.random() < 0.08 && !cz.face) { setTimeout(() => petBleh(false), 500); }
  petCared();
  petTask('pet');
  petFx('heart');
  czPurr();
  czHeadTilt();
}
function petBrush(dist) {
  const p = S.pet;
  if (!p || p.sleep) return;
  cz.brushAcc = (cz.brushAcc || 0) + dist;
  while (cz.brushAcc > 26) {
    cz.brushAcc -= 26;
    const g = petGain('c', 1.4);
    if (g > 0) { cz.brushGain = (cz.brushGain || 0) + g; if (Math.random() < 0.25) petFx('fluff'); }
    if (cz.brushGain >= 8) { cz.brushGain = 0; petXp(2); petGain('f', 2); petFx('heart'); czPurr(); }
  }
  if (p.c >= 99 && !cz.brushDone) { cz.brushDone = true; petTask('brush'); petWishDone('brush'); petCared(); petLog('🪮 Frisch gebürstet und flauschig wie eine Wolke.'); czSay('So weich! Danke!'); save(); }
}
function petClean() {
  const p = S.pet;
  if (!p || !H().litter) { czSay('Das Katzenklo ist schon blitzsauber.'); return; }
  H().litter = 0; H().litAcc = 0;
  petTask('litter');
  petGain('c', 15);
  petXp(5);
  petCared();
  petLog('🧹 Katzenklo gereinigt. Ein Held ohne Umhang.');
  czAnim('clean', 900);
  sfx('swish');
  save();
}
function petSleepToggle() {
  const p = S.pet;
  if (!p || cz.busy) return;
  if (p.sleep) {
    if (p.e < 60) { czSay('*murmelt* … nur noch fünf Minuten …'); return; }
    p.sleep = false; petLog('☀️ ' + p.name + ' wurde sanft geweckt.');
  } else {
    if (p.e > 85) { czSay('Ich bin doch gar nicht müde!'); return; }
    p.sleep = true; petLog('🌙 ' + p.name + ' kuschelt sich ins Körbchen.');
    petCared();
  }
  czRender(true);
  save();
}
function petBath() {
  const p = S.pet;
  if (!p || cz.busy) return;
  if (p.sleep) { czSay('Zzz …'); return; }
  petTask('bath');
  petGain('c', 35);
  petGain('f', -20);
  p.baths = (p.baths || 0) + 1;
  S.flags.petBath = 1;
  petLog('🛁 Baden?! ' + p.name + ' ist empört geflüchtet. Sauber ist sie trotzdem.');
  czAnim('bath', 2400);
  sfx('no');
  save();
}
function petPlayStart() {
  const p = S.pet;
  if (!p || cz.busy) return;
  if (p.sleep) { czSay('Zzz …'); return; }
  if (p.e < 15) { czSay('Ich bin zu müde zum Spielen …'); return; }
  cz.pose = 'sit';
  cz.play = { catches: 0, until: petNow() + 14000 };
  cz.busy = 'play';
  czRender(true);
  czMoveBall();
  czSay('Wollknäuel! Fang es für mich!');
}
function petPlayCatch() {
  const pl = cz.play, p = S.pet;
  if (!pl) return;
  pl.catches++;
  petTask('play');
  petGain('f', 8); petGain('e', -3);
  petXp(2);
  czPounce();
  sfx('hop');
  if (pl.catches >= 6 || p.e < 8) petPlayEnd(); else czMoveBall();
}
function petPlayEnd() {
  const pl = cz.play;
  if (!pl) return;
  cz.play = null; cz.busy = '';
  if (pl.catches > 0) {
    petCared();
    if (pl.catches >= 3) petWishDone('play');
    petLog('🧶 Mit dem Wollknäuel gespielt (' + pl.catches + '× gefangen).');
    S.pet.plays = (S.pet.plays || 0) + 1;
  }
  czRender(true);
  save();
}
function petAdopt(breed, name) {
  const now = petNow();
  const kid = { name: name || 'Mimi', breed: breed, born: now, last: now, h: 80, f: 80, e: 90, c: 90, sleep: false,
    xp: 0, lvl: 0, wish: null, nextWish: now + PET_HOUR, log: [], streak: 0, careDay: '', fed: 0, pets: 0, plays: 0, baths: 0, wishes: 0 };
  petEnsure(kid, {}, H());
  if (S.pet) S.pets2.push(S.pet);
  S.pet = kid;
  petLog('🏡 ' + kid.name + ' ist eingezogen. Willkommen zu Hause!');
  petCared();
  afterChange();
  save();
}
function petLoad(o, home) {
  if (!o || typeof o !== 'object' || !(PET_BREED[o.breed] || (o.breed === 'mix' && petLookLoad(o.look)))) return null;
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const p = {
    name: typeof o.name === 'string' ? o.name.slice(0, 18) : 'Mimi', breed: o.breed, born: num(o.born, Date.now()), last: num(o.last, Date.now()),
    h: clamp(num(o.h, 70), 0, 100), f: clamp(num(o.f, 70), 0, 100), e: clamp(num(o.e, 70), 0, 100), c: clamp(num(o.c, 70), 0, 100),
    sleep: !!o.sleep, xp: Math.max(0, num(o.xp, 0)), lvl: Math.max(0, Math.floor(num(o.lvl, 0))),
    wish: o.wish && typeof o.wish.k === 'string' ? { k: o.wish.k, txt: String(o.wish.txt || ''), until: num(o.wish.until, 0) } : null,
    nextWish: num(o.nextWish, 0), log: Array.isArray(o.log) ? o.log.filter(x => Array.isArray(x) && typeof x[1] === 'string').slice(0, 30) : [],
    streak: Math.floor(num(o.streak, 0)), bestStreak: Math.floor(num(o.bestStreak, 0)), careDay: typeof o.careDay === 'string' ? o.careDay : '',
    fed: num(o.fed, 0), pets: num(o.pets, 0), plays: num(o.plays, 0), baths: num(o.baths, 0), wishes: num(o.wishes, 0), petXpHour: 0
  };
  return petEnsure(p, o, home);
}

/* ================================================================
   KATZENZIMMER: Oberfläche (eigenes Design)
   ================================================================ */
const cz = { el: null, busy: '', play: null, sig: '', sayT: 0, view: 'room', adoptBreed: 'orange' };
function petOpen() {
  if (!cz.el) {
    cz.el = document.createElement('div');
    cz.el.className = 'cz';
    cz.el.id = 'cz';
    cz.el.innerHTML = '<div class="cz-main"></div><div class="cz-sheet" id="cz-sheet" data-cz="sheetbg" hidden></div><div class="cz-toast" id="cz-toast" hidden></div>';
    cz.main = cz.el.firstChild;
    document.body.appendChild(cz.el);
    cz.el.addEventListener('click', czClick);
    cz.el.addEventListener('pointerdown', czDown);
    cz.el.addEventListener('pointermove', e => { czParPointer(e); if (e.target.closest && e.target.closest('#cz-scene')) czLookAt(e.clientX, e.clientY); });
    cz.el.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#cz-scene')) czLookAt(e.clientX, e.clientY); });
    cz.el.addEventListener('pointermove', czMove);
    cz.el.addEventListener('pointerup', () => { cz.drag = null; });
    cz.el.addEventListener('pointercancel', () => { cz.drag = null; });
  }
  petTick();
  cz.el.hidden = false;
  document.documentElement.classList.add('ccx-lock', 'cz-open');
  cz.sig = '';
  cz.view = 'room';
  czRender(true);
  czParStart();
  if (S.pet) setTimeout(() => czSay(czGreeting()), 500);
}
function petClose() {
  if (!cz.el) return;
  if (cz.play) petPlayEnd();
  czSheet('');
  cz.brush = false;
  cz.pose = 'sit'; cz.face = null; cz.goofyUntil = 0; cz.spot = 'rug'; cz.place = 'room';
  cz.el.hidden = true;
  document.documentElement.classList.remove('ccx-lock', 'cz-open');
  save();
  updateActions();
}
function czGreeting() {
  const p = S.pet;
  if (p.sleep) return pick(PET_TALK.sleep);
  if (p.wish) return p.wish.txt;
  if (p.h < 30) return pick(PET_TALK.hungry);
  if (H().litter >= 3) return pick(PET_TALK.litter);
  if (p.e < 25) return pick(PET_TALK.sleepy);
  if (p.f < 30) return pick(PET_TALK.bored);
  if (p.c < 30) return pick(PET_TALK.dirty);
  return pick(petMood(p) >= 70 ? PET_TALK.happy : PET_TALK.ok);
}
function czSkyHour() { if (typeof cz.forceHour === 'number') return cz.forceHour; const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function czStatHtml() {
  const p = S.pet;
  return PET_STAT.map(st => {
    const v = Math.round(p[st.k]);
    return '<div class="cz-stat' + (v < 30 ? ' low' : '') + '"><span class="cz-si">' + st.icon + '</span><div class="cz-sm"><div class="cz-sl"><b>' + st.name + '</b><span>' + v + ' %</span></div>' +
      '<div class="cz-bar"><i style="width:' + v + '%;background:' + st.col + '"></i></div></div></div>';
  }).join('');
}
function czRender(force) {
  if (!cz.el || cz.el.hidden) return;
  const p = S.pet;
  if (cz.view === 'baby') return;
  if (!p || cz.view === 'adopt2') { if (force || !cz.main.querySelector('.adopt')) czAdoptView(); return; }
  const mood = petMood(p), all = petAll(), h = H();
  const sig = [p.name, petSeasonSig(), p.sleep, petAgeVal(p), h.litter, p.h > 60, czSkyHour() | 0, cz.busy === 'play', !!cz.brush, JSON.stringify(h.room), h.orn.length, h.deco, czAdventOpenable().length, p.wish ? p.wish.k : '', all.map(x => x.name + x.sleep + petAgeVal(x) + (petMood(x) / 35 | 0) + x.acc.hat + x.acc.neck).join(','), czPar.tilt, cz.place, czGardenSig(), czEventSig()].join('|');
  if (force || sig !== cz.sig) {
    cz.sig = sig;
    const L = czPlaceLayers();
    const bok = L.night || p.sleep ? '<i class="cz-bokeh" style="left:-4%;top:-6%;width:16%;aspect-ratio:1;background:#ffd27a"></i><i class="cz-bokeh" style="right:-3%;top:4%;width:12%;aspect-ratio:1;background:#ffb3c1;animation-delay:-3s"></i>' : '<i class="cz-bokeh" style="left:-5%;top:-8%;width:14%;aspect-ratio:1;background:#fff3c4"></i>';
    if (p.sleep) h.dreams++;
    cz.main.innerHTML =
      '<div class="cz-wrap"><header class="cz-head"><button class="cz-back" data-cz="close" aria-label="Zurück zur Fabrik">←</button>' +
        '<div class="cz-title"><b>' + esc(p.name) + '</b><small><span class="cz-persn">' + PET_PERS[p.pers].icon + ' ' + PET_PERS[p.pers].name + '</span>' + petStage(p) + ' · ' + Math.max(1, Math.floor(petAgeDays(p)) + 1) + '. Tag</small></div>' +
        '<span class="cz-coin" id="cz-coins">🪙 ' + fmt(S.coins) + '</span>' +
        '<div class="cz-lvl" title="Freundschaft"><span>💕 ' + p.lvl + '</span><div class="cz-bar mini"><i id="cz-xp"></i></div></div></header>' +
      '<div class="cz-scene" id="cz-scene">' +
        '<div class="cz-layer l0">' + L.back + '</div><div class="cz-layer l1">' + L.mid + '</div><div class="cz-layer lsh">' + L.shade + '</div>' +
        '<div class="cz-catwrap" id="cz-catwrap"></div>' + (L.front ? '<div class="cz-layer l2">' + L.front + '</div>' : '') +
        '<div class="cz-catwrap cz-otherwrap" id="cz-otherwrap"></div>' +
        '<div class="cz-layer fg">' + bok + '<div class="cz-vignette"></div></div>' +
        '<div class="cz-bubble" id="cz-bubble" hidden></div><div class="cz-fx" id="cz-fx"></div>' +
        '<button class="cz-tiltbtn' + (czPar.tilt ? ' on' : '') + '" data-cz="tilt" aria-label="Neigen ein/aus" title="Zimmer mit dem Handy neigen">📱</button>' +
        (cz.busy === 'play' ? '<button class="cz-ball" id="cz-ball" data-cz="ball" aria-label="Wollknäuel">🧶</button>' : '') +
        (cz.brush ? '<div class="cz-brushhint">🪮 Streich mit dem Finger über ' + esc(p.name) + '</div>' : '') +
        '</div>' +
      '<div class="cz-panel">' +
        (all.length > 1 ? '<div class="cz-switch">' + all.map((x, k) => '<button class="' + (k === 0 ? 'on' : '') + (k && (x.h < 30 || x.f < 30 || x.c < 30 || x.wish) ? ' need' : '') + '" data-cz="' + (k ? 'switch' : 'family') + '" data-i="' + (k - 1) + '">' + czMiniFace(x) + esc(x.name) + '</button>').join('') + '</div>' : '') +
        '<div class="cz-mood"><span class="cz-face" id="cz-face">' + petMoodFace(mood) + '</span><div><b id="cz-moodname">' + petMoodName(mood) + '</b>' +
          '<small id="cz-bonus">Fabrik-Bonus: +' + petBonusPct() + ' % Fische</small></div>' +
          '<div class="cz-comfy">' + (p.streak > 1 ? '<span class="cz-streak">🔥 ' + p.streak + ' Tage</span><br>' : '') + '🛋️ Gemütlichkeit ' + petComfy() + '</div></div>' +
        '<div class="cz-stats" id="cz-stats">' + czStatHtml() + '</div>' +
        (p.wish ? '<div class="cz-wish">🌟 <b>Wunsch:</b> ' + esc(p.wish.txt) + '</div>' : '') +
        czEventsHtml() + czTasksHtml() +
        '<div class="cz-acts">' +
          '<button class="cz-act" data-cz="feedmenu"><span>🍽️</span>Füttern</button>' +
          '<button class="cz-act" data-cz="toys"' + (p.sleep ? ' disabled' : '') + '><span>🧸</span>Spielen</button>' +
          '<button class="cz-act" data-cz="tricks"' + (p.sleep ? ' disabled' : '') + '><span>🎓</span>Tricks</button>' +
          '<button class="cz-act' + (cz.brush ? ' on' : '') + '" data-cz="brush"' + (p.sleep ? ' disabled' : '') + '><span>🪮</span>' + (cz.brush ? 'Fertig' : 'Bürsten') + '</button>' +
          '<button class="cz-act" data-cz="litter"><span>🧹</span>Klo' + (h.litter ? ' <em>' + h.litter + '</em>' : '') + '</button>' +
          '<button class="cz-act" data-cz="sleep"><span>' + (p.sleep ? '☀️' : '🌙') + '</span>' + (p.sleep ? 'Wecken' : 'Schlafen') + '</button>' +
          '<button class="cz-act" data-cz="bleh"' + (p.sleep ? ' disabled' : '') + '><span>😛</span>Bleh!</button>' +
          '<button class="cz-act" data-cz="bath"' + (p.sleep ? ' disabled' : '') + '><span>🛁</span>Baden</button>' +
          '<button class="cz-act" data-cz="shop"><span>🛋️</span>Einrichten</button>' +
          '<button class="cz-act" data-cz="family"><span>🐾</span>Familie</button>' +
          '<button class="cz-act" data-cz="fish"' + (p.sleep ? ' disabled' : '') + '><span>🎣</span>Angeln</button>' +
          '<button class="cz-act" data-cz="photo"><span>📸</span>Foto</button>' +
          '<button class="cz-act' + (czPlace() !== 'room' ? ' on' : '') + '" data-cz="places"' + (p.sleep ? ' disabled' : '') + '><span>🗺️</span>Orte</button>' +
          '<button class="cz-act" data-cz="cookmenu"><span>👩‍🍳</span>Kochen</button>' +
          '<button class="cz-act" data-cz="show"><span>🏆</span>Schau' + (H().showDay !== dayKey() ? ' <em>!</em>' : '') + '</button>' +
          '<button class="cz-act" data-cz="stats"><span>📖</span>Tagebuch</button>' +
        '</div>' +
        '<div class="cz-tip">' + (czSeason() === 'xmas' && h.deco ? '🎄 Tipp den Weihnachtsbaum an, um ihn zu schmücken – unter den Geschenken wartet der Adventskalender! ' : '') + 'Tippe ' + esc(p.name) + ' zum Streicheln an. Je glücklicher deine Katzen sind, desto mehr Fische fängt deine Fabrik.</div>' +
        '<details class="cz-diary"><summary>📖 Tagebuch</summary>' + p.log.slice(0, 12).map(l => '<div><small>' + new Date(l[0]).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + '</small> ' + esc(l[1]) + '</div>').join('') + '</details>' +
      '</div></div>';
    czCatUpdate(true);
  } else {
    setHtml(document.getElementById('cz-stats'), czStatHtml());
    setText(document.getElementById('cz-moodname'), petMoodName(mood));
    setText(document.getElementById('cz-face'), petMoodFace(mood));
    setText(document.getElementById('cz-bonus'), 'Fabrik-Bonus: +' + petBonusPct() + ' % Fische');
    const lv = document.querySelector('.cz-lvl span'); if (lv) lv.textContent = '💕 ' + p.lvl;
    czCatUpdate();
  }
  setText(document.getElementById('cz-coins'), '🪙 ' + fmt(S.coins));
  const xp = document.getElementById('cz-xp');
  if (xp) xp.style.width = Math.min(100, p.xp / petLvlNeed(p.lvl) * 100) + '%';
}
function petSeasonSig() { return czSeason(); }
function czAdoptView() {
  const b = PET_BREED[cz.adoptBreed];
  const extra = !!S.pet, cost = extra ? petAdoptCost() : 0;
  cz.main.innerHTML = '<div class="cz-wrap adopt"><header class="cz-head"><button class="cz-back" data-cz="' + (extra ? 'adoptback' : 'close') + '" aria-label="Zurück">←</button><div class="cz-title"><b>' + (extra ? 'Tierheim' : 'Ein Kätzchen adoptieren') + '</b><small>' + (extra ? 'Ein Geschwisterchen für ' + esc(S.pet.name) + ' – 🪙 ' + cost + ' Schutzgebühr' : 'Such dir deinen neuen besten Freund aus') + '</small></div>' + (extra ? '<span class="cz-coin">🪙 ' + fmt(S.coins) + '</span>' : '') + '</header>' +
    '<div class="cz-adoptcat">' + petCatSVG(b, { mood: 'happy', age: 0.15, acc: {} }) + '</div>' +
    '<div class="cz-panel"><div class="cz-breeds">' + PET_BREEDS.map(x => '<button class="cz-breed' + (x.id === cz.adoptBreed ? ' on' : '') + '" data-cz="breed" data-id="' + x.id + '"><i style="background:linear-gradient(135deg,' + x.base + ' 50%,' + (x.pat === 'calico' ? '#d98a44' : x.pat === 'points' || x.pat === 'tux' ? x.dark : x.mid) + ' 50%)"></i>' + x.name + '</button>').join('') + '</div>' +
    '<label class="cz-namel">Wie soll es heißen?<input id="cz-name" maxlength="18" placeholder="z. B. Mimi, Mochi, Krümel …" value="' + esc(cz.adoptName || '') + '"></label>' +
    '<button class="cz-big" data-cz="adopt">🏡 ' + esc(b.name) + ' adoptieren' + (extra ? ' · 🪙 ' + cost : '') + '</button>' +
    '<div class="cz-tip">Dein Kätzchen braucht Futter, Spiel, Schlaf und Pflege – auch wenn du nicht da bist, vergeht die Zeit. Es kann nicht sterben, wird aber traurig, wenn du es vergisst. Glückliche Katzen bringen deiner Fischfabrik zusätzliche Fische.</div></div></div>';
}
function czSay(t, ms) {
  const el = document.getElementById('cz-bubble');
  if (!el) return;
  el.textContent = t;
  el.hidden = false;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  clearTimeout(cz.sayT);
  cz.sayT = setTimeout(() => { el.hidden = true; }, ms || 3200);
}
function czToast(t) {
  const el = document.getElementById('cz-toast');
  if (!el) return;
  el.textContent = t; el.hidden = false;
  clearTimeout(cz.toastT);
  cz.toastT = setTimeout(() => { el.hidden = true; }, 2800);
}
function petFx(kind) {
  const box = document.getElementById('cz-fx'), cat = document.querySelector('.cz-catbox');
  if (!box || !cat || reducedMotion()) return;
  const sr = box.getBoundingClientRect(), cr = cat.getBoundingClientRect();
  const n = kind === 'lvl' ? 10 : kind === 'heart' ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const e = document.createElement('i');
    e.className = 'cz-p ' + kind;
    e.textContent = kind === 'heart' || kind === 'lvl' ? pick(['💗', '💕', '💖']) : kind === 'zzz' ? 'z' : kind === 'fluff' ? '✨' : kind;
    e.style.left = (cr.left - sr.left + cr.width * rnd(0.3, 0.7)) + 'px';
    e.style.top = (cr.top - sr.top + cr.height * rnd(0.15, 0.4)) + 'px';
    e.style.setProperty('--dx', rnd(-50, 50) + 'px');
    e.addEventListener('animationend', () => e.remove());
    box.appendChild(e);
  }
}
function czPurr() {
  const c = document.querySelector('.cz-catbox');
  if (c) { c.classList.remove('purr'); void c.offsetWidth; c.classList.add('purr'); }
  if (!cz.purrT || Date.now() - cz.purrT > 2500) { cz.purrT = Date.now(); sfx('purr'); }
}
function czHeadTilt() { const c = document.querySelector('.cz-catbox'); if (c) { c.classList.remove('tilt'); void c.offsetWidth; c.classList.add('tilt'); } }
function czPounce() { const c = document.querySelector('.cz-catbox'); if (c) { c.classList.remove('pounce'); void c.offsetWidth; c.classList.add('pounce'); } }
function czAnim(kind, ms, icon, after) {
  cz.busy = kind;
  czRender(true);
  if (kind === 'eat') {
    const box = document.getElementById('cz-fx');
    if (box) { const e = document.createElement('div'); e.className = 'cz-dish'; e.textContent = icon || '🥣'; box.appendChild(e); }
    let k = 0; const iv = setInterval(() => { petFx('heart'); if (++k > 3) clearInterval(iv); }, 550);
  }
  if (kind === 'bath') { czSay('NEIN! KEIN WASSER! 😾', 2200); }
  setTimeout(() => {
    cz.busy = '';
    czRender(true);
    if (kind === 'eat') { czSay(after || pick(['Mmmh! Danke!', 'Lecker! Mehr davon!', '*leckt sich das Mäulchen*'])); if (Math.random() < 0.35) setTimeout(() => czFace('bleh', 1600), 900); }
    if (kind === 'bath') czSay('… Ich rede nicht mehr mit dir. (Für 5 Minuten.)');
    afterChange();
  }, ms);
}
function czMoveBall() {
  const ball = document.getElementById('cz-ball'), sc = document.getElementById('cz-scene');
  if (!ball || !sc) return;
  ball.style.left = rnd(8, 84) + '%';
  ball.style.top = rnd(58, 84) + '%';
  ball.style.transform = 'rotate(' + rnd(-180, 180) + 'deg)';
}
function czClick(e) {
  const t = e.target.closest('[data-cz]');
  if (!t) return;
  const a = t.getAttribute('data-cz');
  if (a === 'close') petClose();
  else if (a === 'breed') { const nm = document.getElementById('cz-name'); cz.adoptName = nm ? nm.value : ''; cz.adoptBreed = t.getAttribute('data-id'); czAdoptView(); sfx('tick'); }
  else if (a === 'adopt') {
    const nm = (document.getElementById('cz-name').value || '').trim().slice(0, 18) || pick(['Mimi', 'Mochi', 'Krümel', 'Luna', 'Peanut', 'Minka']);
    if (S.pet) {
      const cost = petAdoptCost();
      if (petAll().length >= PET_FAMILY_MAX) { czToast('Euer Zuhause ist voll.'); return; }
      if (S.coins < cost) { czToast('🪙 Dir fehlen noch ' + (cost - S.coins) + ' Katzentaler.'); return; }
      S.coins -= cost;
    }
    cz.view = 'room';
    petAdopt(cz.adoptBreed, nm);
    cz.el.scrollTop = 0;
    sfx('rare');
    cz.sig = '';
    czRender(true);
    setTimeout(() => czSay('Hallo! Ich bin ' + nm + '. Hier gefällt es mir!', 3600), 300);
  }
  else if (a === 'cat') { if (S.pet && S.pet.sleep && czBellyTap()) return; if (!cz.brush && cz.busy !== 'play' && !String(cz.busy).startsWith('trick')) petPet(); }
  else if (a === 'feedmenu') czFeedSheet();
  else if (a === 'feed') { czSheet(''); petFeed(t.getAttribute('data-id')); }
  else if (a === 'sheetclose' || (a === 'sheetbg' && e.target === t)) { cz.pending = ''; czSheet(''); }
  else if (a === 'play') { if (cz.busy === 'play') petPlayEnd(); else petPlayStart(); }
  else if (a === 'ball') petPlayCatch();
  else if (a === 'brush') { cz.brush = !cz.brush; cz.brushDone = false; cz.sig = ''; czRender(true); if (cz.brush) czSay('Oh, die Bürste! *schnurrt schon vorher*'); }
  else if (a === 'litter') petClean();
  else if (a === 'bed' || a === 'sleep') { if (czPlace() !== 'room' && S.pet && !S.pet.sleep) { cz.place = 'room'; cz.spot = 'rug'; } petSleepToggle(); }
  else if (czMoreClick(a, t)) {}
  else if (a === 'stats') { const d = document.querySelector('.cz-diary'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
  else if (a === 'bowl') czFeedSheet();
  else if (a === 'bath') petBath();
  else if (a === 'bleh') petBleh(true);
  else if (a === 'tricks') { czTrickSheet(); }
  else if (a === 'trick') petTrick(t.getAttribute('data-id'), false);
  else if (a === 'tricktreat') petTrick(t.getAttribute('data-id'), true);
  else if (a === 'family') { cz.pending = ''; czFamilySheet(); }
  else if (a === 'switch') petSwitch(+t.getAttribute('data-i'));
  else if (a === 'breed') petBreed(+t.getAttribute('data-i'));
  else if (a === 'adopt2') petAdoptExtra();
  else if (a === 'adoptback') { cz.view = 'room'; cz.sig = ''; czRender(true); }
  else if (a === 'babyok') petBabyConfirm();
  else if (a === 'xtree') petDecorate();
  else if (a === 'advent') czAdventSheet();
  else if (a === 'door') petAdventOpen(+t.getAttribute('data-id'));
  else if (a === 'tilt') czTiltToggle();
  else if (a === 'fish') pondOpen();
  else if (a === 'photo') czPhoto();
  else if (a === 'photoshare') czPhotoOut(true);
  else if (a === 'photodl') czPhotoOut(false);
  else if (a === 'feedfresh') { czSheet(''); petFeedFish(t.getAttribute('data-id')); }
  else if (a === 'decotoggle') { H().deco = !H().deco; cz.sig = ''; czRender(true); czShopSheet(); save(); }
  else if (a === 'toys') { cz.pending = ''; czToySheet(); }
  else if (a === 'toy') petBuyToy(t.getAttribute('data-id'));
  else if (a === 'shop') { cz.pending = ''; czShopSheet(); }
  else if (a === 'shoptab') { cz.shopTab = t.getAttribute('data-id'); cz.pending = ''; czShopSheet(); }
  else if (a === 'shopslot') { cz.shopSlot = t.getAttribute('data-id'); cz.pending = ''; czShopSheet(); }
  else if (a === 'buyroom') petBuyRoom(t.getAttribute('data-slot'), t.getAttribute('data-id'));
  else if (a === 'buyacc') petBuyAcc(t.getAttribute('data-slot'), t.getAttribute('data-id'));
  else if (a === 'rename') {
    const n = prompt('Neuer Name für ' + S.pet.name + ':', S.pet.name);
    if (n && n.trim()) { S.pet.name = n.trim().slice(0, 18); petLog('✏️ Heißt jetzt ' + S.pet.name + '.'); cz.sig = ''; czSheet(''); czRender(true); save(); }
  }
}
function czSheet(html) {
  const sh = document.getElementById('cz-sheet');
  if (!sh) return;
  sh.innerHTML = html;
  sh.hidden = !html;
}
function czFeedSheet() {
  const p = S.pet;
  czSheet('<div class="cz-sheetbox"><b>Was gibt es heute?</b>' + PET_FOOD.map(fd => {
    const cost = fd.coins ? '🪙 ' + fd.coins : fd.fishSecs ? '🐟 ' + fmt(Math.max(100, cpsNoBuff() * fd.fishSecs)) : 'gratis';
    const wish = p.wish && p.wish.k === fd.id;
    return '<button class="cz-food' + (wish ? ' wish' : '') + '" data-cz="feed" data-id="' + fd.id + '"><span>' + fd.icon + '</span><div><b>' + fd.name + (wish ? ' 🌟' : '') + '</b><small>+' + fd.h + ' Sattheit' + (fd.f ? ', +' + fd.f + ' Laune' : '') + '</small></div><em>' + cost + '</em></button>';
  }).join('') + '<button class="cz-link" data-cz="sheetclose">Abbrechen</button></div>');
}
function czDown(e) {
  if (!cz.brush) return;
  const cat = e.target.closest('.cz-catbox');
  if (!cat) return;
  cz.drag = { x: e.clientX, y: e.clientY };
  e.preventDefault();
}
function czMove(e) {
  if (!cz.brush || !cz.drag) return;
  const cat = document.querySelector('.cz-catbox');
  if (!cat) return;
  const r = cat.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  const d = Math.hypot(e.clientX - cz.drag.x, e.clientY - cz.drag.y);
  cz.drag = { x: e.clientX, y: e.clientY };
  petBrush(d);
  if (Math.random() < 0.3) setHtml(document.getElementById('cz-stats'), czStatHtml());
}
function czLoop() {
  if (!cz.el || cz.el.hidden || !S.pet) return;
  petTick();
  if (cz.play && petNow() > cz.play.until) petPlayEnd();
  czRender(false);
  czIdle();
  if (!cz.busy && Math.random() < 0.01) czSay(czGreeting());
}

/* ---------- Erfolge ---------- */
ACH_CATS.splice(ACH_CATS.length - 1, 0, 'Kätzchen');
[
  ['apet0', '🏡', 'Neues Familienmitglied', 'Adoptiere ein Kätzchen im Katzenzimmer.', () => !!S.pet],
  ['apet1', '💕', 'Beste Freunde', 'Erreiche Freundschaftsstufe 5 mit deinem Kätzchen.', () => S.pet && S.pet.lvl >= 5],
  ['apet2', '💞', 'Seelenverwandt', 'Erreiche Freundschaftsstufe 15.', () => S.pet && S.pet.lvl >= 15],
  ['apet3', '💖', 'Unzertrennlich', 'Erreiche Freundschaftsstufe 30.', () => S.pet && S.pet.lvl >= 30],
  ['apet4', '😻', 'Rundum glücklich', 'Bring alle Werte deines Kätzchens gleichzeitig auf mindestens 90 %.', () => S.pet && S.pet.h >= 90 && S.pet.f >= 90 && S.pet.e >= 90 && S.pet.c >= 90 && !(S.home && S.home.litter)],
  ['apet5', '📅', 'Treue Seele', 'Kümmere dich 7 Tage in Folge um dein Kätzchen.', () => S.pet && (S.pet.bestStreak || 0) >= 7],
  ['apet6', '🌟', 'Wunscherfüller', 'Erfülle deinem Kätzchen 10 Wünsche.', () => S.pet && (S.pet.wishes || 0) >= 10],
  ['apet7', '🐈', 'Groß geworden', 'Zieh dein Kätzchen zu einer erwachsenen Katze groß.', () => S.pet && petAgeDays(S.pet) >= 6],
  ['apet8', '🛁', 'Wasserscheu', 'Versuche, dein Kätzchen zu baden. Mutig.', () => !!S.flags.petBath, true]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

/* ---------- Aussehen ---------- */
const CSS_PET = `
.cz{position:fixed;inset:0;z-index:1150;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;background:#fbeee0;color:#5a3d2b;
  font-family:ui-rounded,"SF Pro Rounded","Nunito","Quicksand","Varela Round",system-ui,-apple-system,sans-serif;
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.cz[hidden]{display:none}
.cz button{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.cz-wrap{max-width:980px;margin:0 auto;padding:10px 12px 28px}
@media(min-width:900px){.cz-wrap:not(.adopt){display:grid;grid-template-columns:1.35fr 1fr;gap:16px;align-items:start}.cz-head{grid-column:1/-1}}
.cz-head{display:flex;align-items:center;gap:12px;padding:4px 2px 10px}
.cz-back{width:44px;height:44px;border-radius:50%;border:0;background:#fff;box-shadow:0 4px 12px rgba(150,90,50,.18);font-size:1.3rem;cursor:pointer}
.cz-title{flex:1;min-width:0}
.cz-title b{display:block;font-size:1.35rem;font-weight:800;color:#5a3d2b}
.cz-title small{color:#a07a5e;font-size:.85rem}
.cz-lvl{text-align:right;font-weight:800;color:#d66f8c;min-width:76px}
.cz-bar{height:10px;border-radius:999px;background:#f3dfcc;overflow:hidden}
.cz-bar.mini{height:6px;margin-top:4px}
.cz-bar i{display:block;height:100%;border-radius:999px;background:#f28bab;transition:width .6s ease}
.cz-scene{position:relative;isolation:isolate;width:100%;aspect-ratio:1000/760;border-radius:28px;overflow:hidden;box-shadow:0 14px 36px rgba(150,90,50,.25),inset 0 0 0 4px #fff;background:#f3d4b8;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.cz-room{position:absolute;inset:0;width:100%;height:100%;display:block}
.cz-hit{cursor:pointer}
.cz-catbox{position:absolute;left:31%;bottom:4%;width:38%;cursor:pointer;transform-origin:50% 100%;transition:left .6s ease,bottom .6s ease,width .6s ease}
.cz-catbox svg{width:100%;height:auto;display:block;overflow:visible}
.cz-catbox.sleep{left:6%;bottom:17%;width:28%}
.cz-catbox.eat{left:46%;width:34%}
.cz-catbox.eat .cz-head{animation:czeat .5s ease-in-out infinite alternate}
@keyframes czeat{from{transform:translateY(8px) rotate(4deg)}to{transform:translateY(22px) rotate(-2deg)}}
.cz-catbox.bath{animation:czflee 2.4s ease-in-out forwards}
@keyframes czflee{0%{transform:none}12%{transform:translateY(-30%) scale(1.05)}30%{transform:translateX(180%) translateY(-10%)}70%{transform:translateX(180%)}100%{transform:none}}
.cz-catbox.purr svg{animation:czpurr .09s linear 12}
@keyframes czpurr{0%,100%{transform:translateX(0)}50%{transform:translateX(1.5px)}}
.cz-catbox.tilt .cz-head{animation:cztilt .9s ease-in-out}
@keyframes cztilt{0%,100%{transform:rotate(0)}40%{transform:rotate(-9deg)}70%{transform:rotate(4deg)}}
.cz-catbox.pounce{animation:czpounce .45s ease-out}
@keyframes czpounce{0%{transform:none}40%{transform:translateY(-14%) scale(1.04,.96)}100%{transform:none}}
.cz-catbox.play .cz-head{animation:czwatch 1.6s ease-in-out infinite}
@keyframes czwatch{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
.cz-breath{animation:czbreath 3.6s ease-in-out infinite}
@keyframes czbreath{0%,100%{transform:scale(1,1)}50%{transform:scale(1.008,1.018)}}
.cz-sleepbreath{animation:czbreath 4.6s ease-in-out infinite}
.cz-tail{animation:cztail 4.2s ease-in-out infinite}
@keyframes cztail{0%,100%{transform:rotate(0)}50%{transform:rotate(-7deg)}}
.cz-eyes{animation:czblink 6s infinite}
@keyframes czblink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
.cz-earL{animation:czear 9s ease-in-out infinite}
@keyframes czear{0%,90%,100%{rotate:0deg}93%{rotate:-8deg}96%{rotate:3deg}}
.cz-zzz{position:absolute;left:12%;top:-8%;font-weight:800;color:#6f7fc8}
.cz-zzz i{position:absolute;font-style:normal;animation:czz 3s ease-out infinite;opacity:0}
.cz-zzz i:nth-child(2){animation-delay:1s;font-size:1.2em}.cz-zzz i:nth-child(3){animation-delay:2s;font-size:1.5em}
@keyframes czz{0%{transform:translate(0,0);opacity:0}20%{opacity:1}100%{transform:translate(30px,-60px);opacity:0}}
.cz-twk{animation:cztwk 3s ease-in-out infinite}
@keyframes cztwk{0%,100%{opacity:1}50%{opacity:.3}}
.cz-bulb{animation:czbulb 2.4s ease-in-out infinite}
@keyframes czbulb{0%,100%{opacity:1}50%{opacity:.55}}
.cz-cloudmove{animation:czcloud 30s linear infinite}
@keyframes czcloud{from{transform:translateX(-60px)}to{transform:translateX(60px)}}
.cz-lampglow{animation:czglow 4s ease-in-out infinite}
@keyframes czglow{0%,100%{opacity:.7}50%{opacity:1}}
.cz-stink{animation:czbulb 2s ease-in-out infinite}
.cz-bubble{position:absolute;left:50%;top:6%;transform:translateX(-50%);max-width:78%;padding:10px 16px;border-radius:20px;background:#fff;color:#5a3d2b;font-weight:700;font-size:clamp(.82rem,2.6vw,1rem);box-shadow:0 8px 20px rgba(120,70,40,.2);text-align:center;z-index:5}
.cz-bubble::after{content:'';position:absolute;left:50%;bottom:-9px;margin-left:-9px;border:9px solid transparent;border-top-color:#fff;border-bottom:0}
.cz-bubble.pop{animation:czpop .3s ease-out}
@keyframes czpop{from{transform:translateX(-50%) scale(.7);opacity:0}to{transform:translateX(-50%) scale(1);opacity:1}}
.cz-fx{position:absolute;inset:0;pointer-events:none;z-index:4}
.cz-p{position:absolute;font-style:normal;font-size:clamp(18px,4vw,28px);animation:czfloat 1.6s ease-out forwards}
.cz-p.zzz{color:#6f7fc8;font-weight:800}
@keyframes czfloat{from{transform:translate(0,0) scale(.6);opacity:0}20%{opacity:1}to{transform:translate(var(--dx),-90px) scale(1.15);opacity:0}}
.cz-dish{position:absolute;left:56%;bottom:4%;font-size:clamp(26px,6vw,44px);animation:czpop2 .3s ease-out}
@keyframes czpop2{from{transform:scale(.4)}to{transform:scale(1)}}
.cz-ball{position:absolute;z-index:6;width:clamp(48px,10vw,64px);height:clamp(48px,10vw,64px);margin:-24px 0 0 -24px;border:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 6%,rgba(255,255,255,0) 30%),#f28bab;font-size:clamp(26px,6vw,36px);box-shadow:0 6px 14px rgba(120,70,40,.3);cursor:pointer;transition:left .45s cubic-bezier(.3,1.4,.5,1),top .45s cubic-bezier(.3,1.4,.5,1),transform .45s}
.cz-brushhint{position:absolute;left:50%;bottom:3%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.9);font-weight:700;font-size:.85rem;white-space:nowrap;z-index:5}
.cz-toast{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);padding:10px 18px;font-size:.92rem;box-shadow:0 8px 24px rgba(90,61,43,.3);border-radius:18px;background:rgba(90,61,43,.92);color:#fff;font-weight:800;text-align:center;z-index:30;max-width:86%;animation:czdrop .3s ease-out}
@keyframes czdrop{from{transform:translate(-50%,-30px);opacity:0}to{transform:translateX(-50%);opacity:1}}
.cz-toast[hidden]{display:none}
.cz-panel{display:grid;gap:12px;margin-top:14px}
@media(min-width:900px){.cz-panel{margin-top:0}}
.cz-mood{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:22px;background:#fff;box-shadow:0 6px 18px rgba(150,90,50,.12)}
.cz-face{font-size:2.2rem}
.cz-mood b{display:block;font-size:1.1rem}
.cz-mood small{color:#a07a5e}
.cz-streak{margin-left:auto;padding:4px 10px;border-radius:999px;background:#fff0dc;color:#d9822b;font-weight:800;font-size:.85rem}
.cz-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cz-stat{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:18px;background:#fff;box-shadow:0 4px 12px rgba(150,90,50,.1)}
.cz-stat.low{box-shadow:0 0 0 2px #f28b8b,0 4px 12px rgba(150,90,50,.1);animation:czlow 1.6s ease-in-out infinite}
@keyframes czlow{0%,100%{background:#fff}50%{background:#fff0f0}}
.cz-si{font-size:1.4rem}
.cz-sm{flex:1;min-width:0}
.cz-sl{display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:4px}
.cz-sl span{color:#a07a5e;font-weight:700}
.cz-wish{padding:12px 16px;border-radius:18px;background:linear-gradient(90deg,#fff6d6,#ffe9f0);border:2px dashed #f2c46a;font-size:.92rem}
.cz-acts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.cz-act{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px;border:0;border-radius:20px;background:#fff;box-shadow:0 5px 0 #efd6bf,0 8px 16px rgba(150,90,50,.12);font-weight:800;font-size:.86rem;cursor:pointer;transition:transform .1s}
.cz-act span{font-size:1.7rem}
.cz-act:active{transform:translateY(3px);box-shadow:0 2px 0 #efd6bf}
.cz-act.on{background:#ffe3ec}
.cz-act[disabled]{opacity:.45}
.cz-act em{position:absolute;top:6px;right:10px;font-style:normal;min-width:20px;height:20px;border-radius:10px;background:#f28b8b;color:#fff;font-size:.72rem;line-height:20px}
.cz-tip{font-size:.82rem;color:#a07a5e;line-height:1.45;text-align:center}
.cz-diary{padding:10px 14px;border-radius:18px;background:#fff;box-shadow:0 4px 12px rgba(150,90,50,.1);font-size:.85rem;line-height:1.5}
.cz-diary summary{font-weight:800;cursor:pointer}
.cz-diary div{padding:4px 0;border-top:1px dashed #f0dcc6}
.cz-diary small{color:#b08a6e}
.cz-link{border:0;background:none;color:#c0705a;font-weight:700;cursor:pointer;justify-self:center;padding:6px}
.cz-sheet{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-end;justify-content:center;background:rgba(90,61,43,.35)}
.cz-sheet[hidden]{display:none}
.cz-sheetbox{width:100%;max-width:520px;display:grid;gap:10px;padding:18px 16px calc(18px + env(safe-area-inset-bottom));border-radius:26px 26px 0 0;background:#fbeee0;animation:czsheet .25s ease-out}
@keyframes czsheet{from{transform:translateY(100%)}to{transform:none}}
.cz-sheetbox>b{font-size:1.15rem;text-align:center}
.cz-food{display:flex;align-items:center;gap:12px;padding:12px 14px;border:0;border-radius:18px;background:#fff;box-shadow:0 4px 0 #efd6bf;cursor:pointer;text-align:left}
.cz-food span{font-size:2rem}
.cz-food div{flex:1}
.cz-food b{display:block}
.cz-food small{color:#a07a5e}
.cz-food em{font-style:normal;font-weight:800;color:#c0705a;white-space:nowrap}
.cz-food.wish{box-shadow:0 0 0 2px #f2c46a,0 4px 0 #efd6bf}
.cz-adoptcat{width:min(320px,70vw);margin:0 auto;filter:drop-shadow(0 10px 18px rgba(150,90,50,.25))}
.cz-adoptcat svg{width:100%;height:auto;display:block}
.cz-breeds{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.cz-breed{display:flex;align-items:center;gap:8px;padding:10px;border:0;border-radius:16px;background:#fff;box-shadow:0 3px 0 #efd6bf;font-weight:700;font-size:.85rem;cursor:pointer;text-align:left}
.cz-breed.on{box-shadow:0 0 0 3px #f28bab,0 3px 0 #efd6bf;background:#fff5f8}
.cz-breed i{width:26px;height:26px;border-radius:50%;flex:0 0 auto;box-shadow:inset 0 0 0 2px rgba(0,0,0,.08)}
.cz-namel{display:grid;gap:6px;font-weight:800}
.cz-namel input{font:inherit;font-size:1.05rem;padding:12px 14px;border-radius:16px;border:2px solid #f0d6bd;background:#fff;color:#5a3d2b;outline:none}
.cz-namel input:focus{border-color:#f28bab}
.cz-big{padding:16px;border:0;border-radius:22px;background:linear-gradient(180deg,#f7a3bb,#ee8aa8);color:#fff!important;font-weight:900;font-size:1.1rem;box-shadow:0 6px 0 #d3708e;cursor:pointer}
.cz-big:active{transform:translateY(3px);box-shadow:0 3px 0 #d3708e}
html.cz-open .ccx-notes>*{background:#fff!important;color:#5a3d2b!important;border:0!important;box-shadow:0 8px 22px rgba(150,90,50,.25)!important;border-radius:18px!important;font-family:ui-rounded,"SF Pro Rounded",Nunito,system-ui,sans-serif;font-weight:700}
@media(prefers-reduced-motion:reduce){.cz *{animation:none!important;transition:none!important}}
`;

/* ================================================================
   KATZENZIMMER: Möbel, Einrichtung und Zeichnung des Zimmers
   ================================================================ */
// comfy = Gemütlichkeit (verlangsamt, wie schnell die Bedürfnisse sinken)
const ROOM_SLOTS = [
  { id: 'wall', name: 'Tapete', icon: '🖼️', items: [
    { id: 'peach', name: 'Pfirsich-Pünktchen', icon: '🍑', cost: 0, comfy: 0 },
    { id: 'mint', name: 'Minz-Streifen', icon: '🌿', cost: 40, comfy: 3 },
    { id: 'lav', name: 'Lavendel-Herzchen', icon: '💜', cost: 60, comfy: 4 },
    { id: 'wood', name: 'Holzhütte', icon: '🪵', cost: 110, comfy: 6 },
    { id: 'night', name: 'Sternentapete', icon: '🌌', cost: 150, comfy: 7 }] },
  { id: 'floor', name: 'Boden', icon: '🟫', items: [
    { id: 'honey', name: 'Honig-Parkett', icon: '🍯', cost: 0, comfy: 0 },
    { id: 'walnut', name: 'Nussbaum-Dielen', icon: '🌰', cost: 50, comfy: 3 },
    { id: 'tiles', name: 'Rosa Fliesen', icon: '🌸', cost: 70, comfy: 3 },
    { id: 'moss', name: 'Moos-Teppichboden', icon: '🍀', cost: 90, comfy: 6 }] },
  { id: 'rug', name: 'Teppich', icon: '🧶', items: [
    { id: 'rose', name: 'Rosen-Teppich', icon: '🌹', cost: 0, comfy: 0 },
    { id: 'blue', name: 'Wolken-Teppich', icon: '☁️', cost: 30, comfy: 3 },
    { id: 'catface', name: 'Katzengesicht-Teppich', icon: '😺', cost: 80, comfy: 5 },
    { id: 'rainbow', name: 'Regenbogen-Teppich', icon: '🌈', cost: 100, comfy: 6 },
    { id: 'none', name: 'Kein Teppich', icon: '🚫', cost: 0, comfy: 0 }] },
  { id: 'bed', name: 'Bett', icon: '🛏️', items: [
    { id: 'basket', name: 'Weidenkörbchen', icon: '🧺', cost: 0, comfy: 0, sleep: 1 },
    { id: 'box', name: 'Karton', icon: '📦', cost: 20, comfy: 4, sleep: 1.1, txt: 'Ein Karton! Das beste Bett der Welt.' },
    { id: 'cloud', name: 'Wolkenkissen', icon: '☁️', cost: 70, comfy: 6, sleep: 1.25 },
    { id: 'cave', name: 'Filzhöhle', icon: '🛖', cost: 130, comfy: 8, sleep: 1.4 },
    { id: 'royal', name: 'Himmelbett', icon: '👑', cost: 280, comfy: 12, sleep: 1.6, txt: 'Endlich ein Bett, das meiner würdig ist.' }] },
  { id: 'deco', name: 'Wand-Deko', icon: '🪴', items: [
    { id: 'shelf', name: 'Bücherregal', icon: '📚', cost: 0, comfy: 0 },
    { id: 'clock', name: 'Katzenuhr', icon: '🕰️', cost: 45, comfy: 3 },
    { id: 'garland', name: 'Fotos & Wimpel', icon: '📸', cost: 55, comfy: 4 },
    { id: 'mona', name: 'Mona Miau (Gemälde)', icon: '🖼️', cost: 90, comfy: 5, txt: 'Diese Dame hat Stil.' },
    { id: 'aqua', name: 'Aquarium', icon: '🐠', cost: 160, comfy: 8, txt: 'FISCHE. Ich werde sie stundenlang anstarren.' }] },
  { id: 'lamp', name: 'Lampe', icon: '💡', items: [
    { id: 'floor', name: 'Stehlampe', icon: '🛋️', cost: 0, comfy: 0 },
    { id: 'shroom', name: 'Pilzlampe', icon: '🍄', cost: 60, comfy: 4 },
    { id: 'lava', name: 'Lavalampe', icon: '🫧', cost: 90, comfy: 5 },
    { id: 'moon', name: 'Mondlampe', icon: '🌙', cost: 120, comfy: 6 }] },
  { id: 'tree', name: 'Kratzbaum', icon: '🌳', items: [
    { id: 'post', name: 'Kratzpfosten', icon: '🪵', cost: 0, comfy: 0 },
    { id: 'cactus', name: 'Kaktus-Kratzer', icon: '🌵', cost: 70, comfy: 4 },
    { id: 'tower', name: 'Kratzturm', icon: '🏰', cost: 150, comfy: 9, txt: 'Ein Turm! Von da oben sehe ich alles.' }] },
  { id: 'plant', name: 'Pflanze', icon: '🌱', items: [
    { id: 'none', name: 'Keine Pflanze', icon: '🚫', cost: 0, comfy: 0 },
    { id: 'grass', name: 'Katzengras', icon: '🌾', cost: 35, comfy: 4, txt: 'Katzengras! *knabber knabber*' },
    { id: 'monstera', name: 'Monstera', icon: '🪴', cost: 45, comfy: 4 },
    { id: 'sun', name: 'Sonnenblume', icon: '🌻', cost: 55, comfy: 5 }] },
  { id: 'bowl', name: 'Napf', icon: '🥣', items: [
    { id: 'red', name: 'Roter Napf', icon: '🔴', cost: 0, comfy: 0 },
    { id: 'fish', name: 'Fisch-Keramiknapf', icon: '🐟', cost: 30, comfy: 2 },
    { id: 'gold', name: 'Goldener Napf', icon: '🏆', cost: 200, comfy: 5, txt: 'Aus Gold schmeckt alles besser.' }] },
  { id: 'lights', name: 'Lichterkette', icon: '✨', items: [
    { id: 'pastel', name: 'Pastell', icon: '🎀', cost: 0, comfy: 0 },
    { id: 'warm', name: 'Warmweiß', icon: '🕯️', cost: 20, comfy: 2 },
    { id: 'stars', name: 'Sternchen', icon: '⭐', cost: 50, comfy: 4 },
    { id: 'rainbow', name: 'Regenbogen', icon: '🌈', cost: 40, comfy: 3 },
    { id: 'none', name: 'Keine', icon: '🚫', cost: 0, comfy: 0 }] },
  { id: 'win', name: 'Vorhänge', icon: '🪟', items: [
    { id: 'rose', name: 'Altrosa', icon: '🌷', cost: 0, comfy: 0 },
    { id: 'sage', name: 'Salbeigrün', icon: '🌿', cost: 25, comfy: 2 },
    { id: 'sun', name: 'Sonnengelb', icon: '🌼', cost: 25, comfy: 2 },
    { id: 'lace', name: 'Spitzenvorhang', icon: '🤍', cost: 45, comfy: 3 }] }
];
const ROOM_SLOT = {}, ROOM_ITEM = {};
ROOM_SLOTS.forEach(sl => { ROOM_SLOT[sl.id] = sl; sl.items.forEach(it => { ROOM_ITEM[sl.id + ':' + it.id] = it; }); });
const ROOM_DEFAULT = {};
ROOM_SLOTS.forEach(sl => { ROOM_DEFAULT[sl.id] = sl.items[0].id; });

const PET_ACC = [
  { slot: 'neck', id: 'red', name: 'Rotes Halsband mit Glöckchen', icon: '🔔', cost: 30 },
  { slot: 'neck', id: 'blue', name: 'Blaues Halsband mit Herz', icon: '💙', cost: 35 },
  { slot: 'neck', id: 'mint', name: 'Minz-Halstuch', icon: '🧣', cost: 40 },
  { slot: 'neck', id: 'bow', name: 'Fliege', icon: '🎀', cost: 50 },
  { slot: 'neck', id: 'pearl', name: 'Perlenkette', icon: '📿', cost: 120 },
  { slot: 'hat', id: 'bow', name: 'Ohr-Schleife', icon: '🎀', cost: 35 },
  { slot: 'hat', id: 'flower', name: 'Blümchen', icon: '🌼', cost: 35 },
  { slot: 'hat', id: 'party', name: 'Partyhut', icon: '🥳', cost: 45 },
  { slot: 'hat', id: 'chef', name: 'Kochmütze', icon: '👨‍🍳', cost: 60 },
  { slot: 'hat', id: 'frog', name: 'Froschmütze', icon: '🐸', cost: 80 },
  { slot: 'hat', id: 'crown', name: 'Krönchen', icon: '👑', cost: 200 }
];

function petRoom() { return Object.assign({}, ROOM_DEFAULT, S.home ? S.home.room : {}); }
function petComfy() {
  const r = petRoom();
  let c = 0;
  ROOM_SLOTS.forEach(sl => { const it = ROOM_ITEM[sl.id + ':' + r[sl.id]]; if (it) c += it.comfy; });
  return c;
}
function petDecayMult() { return 1 - Math.min(0.35, petComfy() / 150); }
function petSleepMult() { const it = ROOM_ITEM['bed:' + petRoom().bed]; return it && it.sleep ? it.sleep : 1; }


/* ---------- Zeichnung ---------- */
const RW = {
  peach: { a: '#f7dcc4', b: '#efc9a8', base: '#e7b48c', base2: '#c58f62' },
  mint: { a: '#e3f2e6', b: '#cfe6d5', base: '#a9cfb3', base2: '#7fae8c' },
  lav: { a: '#f0e6f6', b: '#e2d2ee', base: '#c9b2dc', base2: '#a088b8' },
  wood: { a: '#e2b98c', b: '#d2a274', base: '#a9744a', base2: '#83552f' },
  night: { a: '#3b4278', b: '#2c3264', base: '#4f5794', base2: '#323870' }
};
function roomWall(id) {
  const w = RW[id] || RW.peach;
  let s = '<linearGradient id="czw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + w.a + '"/><stop offset="1" stop-color="' + w.b + '"/></linearGradient>';
  let pat = '';
  if (id === 'peach') pat = '<pattern id="czp" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="3" fill="#e8bf9c" opacity=".55"/><circle cx="0" cy="0" r="3" fill="#e8bf9c" opacity=".55"/><circle cx="60" cy="0" r="3" fill="#e8bf9c" opacity=".55"/><circle cx="0" cy="60" r="3" fill="#e8bf9c" opacity=".55"/><circle cx="60" cy="60" r="3" fill="#e8bf9c" opacity=".55"/></pattern>';
  if (id === 'mint') pat = '<pattern id="czp" width="56" height="56" patternUnits="userSpaceOnUse"><rect width="22" height="56" fill="#cbe5d2" opacity=".8"/><rect x="26" width="3" height="56" fill="#fff" opacity=".5"/></pattern>';
  if (id === 'lav') pat = '<pattern id="czp" width="70" height="70" patternUnits="userSpaceOnUse"><path d="M35 44C26 37 22 31 26 27C29 24 33 25 35 28C37 25 41 24 44 27C48 31 44 37 35 44Z" fill="#d7bfe8" opacity=".8"/><path d="M0 9C-4 6-6 3-4 1C-2 0 0 1 0 2M70 9C66 6 64 3 66 1C68 0 70 1 70 2" fill="#d7bfe8" opacity=".8"/></pattern>';
  if (id === 'wood') pat = '<pattern id="czp" width="1000" height="46" patternUnits="userSpaceOnUse"><rect width="1000" height="44" fill="none"/><path d="M0 45H1000" stroke="#b98656" stroke-width="3"/><path d="M180 0v45M520 0v45M840 0v45" stroke="#b98656" stroke-width="2" opacity=".6"/><ellipse cx="320" cy="22" rx="16" ry="5" fill="none" stroke="#c0905e" stroke-width="1.5" opacity=".6"/></pattern>';
  if (id === 'night') pat = '<pattern id="czp" width="120" height="120" patternUnits="userSpaceOnUse"><path d="M30 26l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z" fill="#f6e3a0" opacity=".75"/><circle cx="90" cy="80" r="2.2" fill="#fff" opacity=".7"/><circle cx="74" cy="30" r="1.5" fill="#fff" opacity=".6"/><path d="M96 96a9 9 0 1 0 0 1a7 7 0 1 1 0-1" fill="#f6e3a0" opacity=".5"/></pattern>';
  return { defs: s + pat, draw: '<rect width="1000" height="520" fill="url(#czw)"/><rect width="1000" height="520" fill="url(#czp)"/>' +
    '<rect y="490" width="1000" height="30" fill="' + w.base + '"/><rect y="514" width="1000" height="8" fill="' + w.base2 + '"/>' };
}
// Boden mit Perspektive (Fluchtpunkt hinter dem Fenster) – sorgt für Tiefe
function floorPt(u, v) { return [500 + u * (560 + 520 * v), 520 + 240 * v]; }
function roomFloor(id) {
  const vs = [0, 0.07, 0.16, 0.28, 0.43, 0.62, 0.84, 1.08];
  const ao = '<linearGradient id="czao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2216" stop-opacity=".32"/><stop offset="1" stop-color="#3a2216" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="czfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient>';
  const aoDraw = '<rect y="520" width="1000" height="240" fill="url(#czfl)"/><rect y="518" width="1000" height="46" fill="url(#czao)"/>';
  if (id === 'walnut' || id === 'honey') {
    const c = id === 'walnut' ? ['#8a5a3b', '#6b4229', '#4d2d1a', '#9c6a48'] : ['#cf955f', '#ad7142', '#8f5c34', '#dba574'];
    let d = '<rect y="520" width="1000" height="240" fill="url(#czf)"/>';
    // Dielen laufen in die Tiefe
    for (let k = -14; k <= 14; k++) {
      const u = k / 9, p0 = floorPt(u, 0), p1 = floorPt(u, 1.1);
      d += '<path d="M' + p0[0].toFixed(1) + ' 520L' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + '" stroke="' + c[2] + '" stroke-width="' + (1.2 + Math.abs(k % 3) * 0.3) + '" opacity=".38"/>';
      if (k % 2 === 0) { const q0 = floorPt(u, 0), q1 = floorPt(u + 1 / 9, 0), q2 = floorPt(u + 1 / 9, 1.1), q3 = floorPt(u, 1.1); d += '<path d="M' + q0[0] + ' 520L' + q1[0] + ' 520L' + q2[0] + ' ' + q2[1] + 'L' + q3[0] + ' ' + q3[1] + 'Z" fill="' + c[3] + '" opacity=".22"/>'; }
    }
    for (let k = 0; k < 26; k++) {
      const u = (k * 0.37) % 3 - 1.5, v = vs[1 + k % 6], p = floorPt(u, v), q = floorPt(u + 1 / 9, v);
      d += '<path d="M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + '" stroke="' + c[2] + '" stroke-width="1.5" opacity=".4"/>';
    }
    return { defs: ao + '<linearGradient id="czf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient>', draw: d + aoDraw };
  }
  if (id === 'tiles') {
    let d = '<rect y="520" width="1000" height="240" fill="#f6dfe0"/>';
    for (let r = 0; r < vs.length - 1; r++) for (let k = -12; k < 12; k++) {
      if ((k + r) % 2 === 0) continue;
      const u0 = k / 6, u1 = (k + 1) / 6, a = floorPt(u0, vs[r]), b = floorPt(u1, vs[r]), c = floorPt(u1, vs[r + 1]), e = floorPt(u0, vs[r + 1]);
      d += '<path d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + 'L' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + 'L' + e[0].toFixed(1) + ' ' + e[1].toFixed(1) + 'Z" fill="#efc4ca"/>';
    }
    d += '<rect y="520" width="1000" height="240" fill="url(#czfs)"/>';
    return { defs: ao + '<linearGradient id="czfs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#8a5060" stop-opacity=".16"/></linearGradient>', draw: d + aoDraw };
  }
  // Moos-Teppichboden
  let d = '<rect y="520" width="1000" height="240" fill="url(#czf)"/>';
  for (let k = 0; k < 120; k++) { const v = ((k * 53) % 100) / 100, p = floorPt(((k * 137) % 300) / 100 - 1.5, v); d += '<circle cx="' + p[0].toFixed(0) + '" cy="' + p[1].toFixed(0) + '" r="' + (1 + v * 3).toFixed(1) + '" fill="' + (k % 2 ? '#93b884' : '#bcd8ac') + '" opacity=".55"/>'; }
  return { defs: ao + '<linearGradient id="czf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3c394"/><stop offset="1" stop-color="#8db07e"/></linearGradient>', draw: d + aoDraw };
}
function roomRug(id) {
  if (id === 'none') return '';
  if (id === 'blue') return '<ellipse cx="500" cy="664" rx="320" ry="66" fill="#a9c8ea"/><ellipse cx="500" cy="664" rx="270" ry="52" fill="#c3dbf3"/><ellipse cx="500" cy="664" rx="200" ry="36" fill="#d9e9f9"/><ellipse cx="500" cy="664" rx="300" ry="60" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round" opacity=".8"/>';
  if (id === 'rainbow') { let s = ''; ['#f4a6a6', '#f7c99a', '#f6e39a', '#b9e0a5', '#a6cdee', '#c8b4ec'].forEach((c, k) => { s += '<ellipse cx="500" cy="664" rx="' + (330 - k * 42) + '" ry="' + (70 - k * 9) + '" fill="' + c + '"/>'; }); return s; }
  if (id === 'catface') return '<path d="M260 640L230 590L320 612Z" fill="#e9c4a0"/><path d="M740 640L770 590L680 612Z" fill="#e9c4a0"/><path d="M262 630L246 602L296 614Z" fill="#f2b8b8"/><path d="M738 630L754 602L704 614Z" fill="#f2b8b8"/>' +
    '<ellipse cx="500" cy="664" rx="300" ry="68" fill="#f2d2b0"/><ellipse cx="420" cy="652" rx="22" ry="12" fill="#5a3d2b"/><ellipse cx="580" cy="652" rx="22" ry="12" fill="#5a3d2b"/><path d="M490 672h20l-10 8Z" fill="#e88a8a"/><path d="M500 680q-12 10-24 4M500 680q12 10 24 4" stroke="#5a3d2b" stroke-width="3" fill="none"/><path d="M380 676h-70M384 686l-64 10M620 676h70M616 686l64 10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';
  return '<ellipse cx="500" cy="660" rx="330" ry="70" fill="url(#czr)"/><ellipse cx="500" cy="660" rx="290" ry="56" fill="none" stroke="#fbe0d8" stroke-width="5" stroke-dasharray="14 12" opacity=".8"/>';
}
function roomWindow(id, sky, night, dusk, season) {
  const snowy = season === 'xmas' || season === 'winter';
  const cur = { rose: ['#c9898c', '#b07478'], sage: ['#9fbf9a', '#82a37d'], sun: ['#f2cf7a', '#d9b25a'], lace: ['#fffaf4', '#e8dccd'] }[id] || ['#c9898c', '#b07478'];
  let s = '<g><rect x="380" y="70" width="260" height="250" rx="14" fill="#fff4e6"/><rect x="396" y="86" width="228" height="218" rx="8" fill="url(#czs)"/>';
  if (night) {
    s += '<circle cx="580" cy="128" r="22" fill="#fff3c4"/><circle cx="590" cy="122" r="20" fill="url(#czs)"/>';
    for (let k = 0; k < 14; k++) s += '<circle class="cz-twk" style="animation-delay:-' + (k * 0.37).toFixed(2) + 's" cx="' + (410 + (k * 61) % 200) + '" cy="' + (100 + (k * 37) % 150) + '" r="' + (1.4 + (k % 3) * 0.6) + '" fill="#fff"/>';
  } else {
    s += '<circle cx="' + (dusk ? 450 : 580) + '" cy="' + (dusk ? 260 : 130) + '" r="26" fill="' + (dusk ? '#ffd27a' : '#fff6c8') + '"/>';
    s += '<g class="cz-cloudmove" fill="#fff" opacity=".9"><ellipse cx="460" cy="160" rx="34" ry="14"/><ellipse cx="482" cy="150" rx="22" ry="14"/><ellipse cx="560" cy="220" rx="28" ry="11"/></g>';
  }
  const hill = snowy ? (night ? '#a9b2d6' : '#f3f6fb') : season === 'autumn' || season === 'halloween' ? (night ? '#4a3a50' : '#d9a05a') : season === 'spring' || season === 'easter' ? (night ? '#2b4a54' : '#a8d68a') : (night ? '#2b3164' : '#9cc89a');
  s += '<clipPath id="czwin"><rect x="396" y="86" width="228" height="218" rx="8"/></clipPath><g clip-path="url(#czwin)">';
  s += '<path d="M396 262q50-26 104 4t124-12V304H396Z" fill="' + hill + '" opacity=".75"/>';
  // kleiner Baum am Horizont
  s += '<g transform="translate(596 236)"><rect x="-3" y="0" width="6" height="22" fill="#7a5a3a"/>' + (snowy ? '<path d="M0-40L22 4H-22Z" fill="#5e8a6a"/><path d="M0-40L10-20H-10Z" fill="#fff"/><path d="M-14-8h28" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' : season === 'autumn' || season === 'halloween' ? '<circle cy="-16" r="20" fill="#e0823a"/><circle cx="10" cy="-8" r="12" fill="#c8602a"/>' : season === 'spring' || season === 'easter' ? '<circle cy="-16" r="20" fill="#f6c2d2"/><circle cx="-8" cy="-22" r="4" fill="#fff"/><circle cx="8" cy="-10" r="4" fill="#fff"/>' : '<circle cy="-16" r="20" fill="#6fae6a"/>') + '</g>';
  s += '<path d="M396 240q60-30 120 10t108 -6V304H396Z" fill="' + hill + '" opacity=".95"/>';
  if (snowy) { for (let k = 0; k < 26; k++) s += '<circle class="cz-snow" style="animation-duration:' + (5 + (k % 5)) + 's;animation-delay:-' + (k * 0.73).toFixed(2) + 's" cx="' + (400 + (k * 89) % 224) + '" cy="80" r="' + (1.6 + (k % 3) * 0.9) + '" fill="#fff" opacity=".9"/>'; }
  if (season === 'autumn' || season === 'halloween') { for (let k = 0; k < 8; k++) s += '<path class="cz-leaf" style="animation-duration:' + (6 + k % 4) + 's;animation-delay:-' + (k * 1.3).toFixed(1) + 's" d="M' + (410 + (k * 67) % 200) + ' 80c4-6 10-6 12 0c-2 6-8 6-12 0Z" fill="' + ['#e0823a', '#c8602a', '#f2b14e'][k % 3] + '"/>'; }
  if (season === 'halloween') s += '<g class="cz-bats" fill="#2a1f3a"><path d="M440 140q6-8 12 0q6-8 12 0q-6 2-12 8q-6-6-12-8Z"/><path d="M520 120q5-6 10 0q5-6 10 0q-5 2-10 6q-5-4-10-6Z"/></g>';
  if (season === 'spring' || season === 'easter') { for (let k = 0; k < 8; k++) s += '<circle class="cz-leaf" style="animation-duration:' + (7 + k % 4) + 's;animation-delay:-' + (k * 1.1).toFixed(1) + 's" cx="' + (410 + (k * 67) % 200) + '" cy="80" r="3" fill="#f8c8d8"/>'; }
  s += '</g>';
  if (snowy) s += '<path d="M396 300q30-10 60-2t60-4 60 4 48-2V304H396Z" fill="#fff" opacity=".95"/><path d="M370 316q70-10 140-2t140-2" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>';
  s += '<rect x="506" y="86" width="8" height="218" fill="#fff4e6"/><rect x="396" y="190" width="228" height="8" fill="#fff4e6"/>';
  s += '<rect x="370" y="316" width="280" height="16" rx="6" fill="#e8c9a6"/></g>';
  const op = id === 'lace' ? ' opacity=".82"' : '';
  s += '<path d="M352 52h70c-6 90 10 180 -20 290h-50z" fill="' + cur[0] + '"' + op + '/><path d="M598 52h70v290h-50c-30-110 -14-200 -20-290z" fill="' + cur[0] + '"' + op + '/>';
  s += '<path d="M362 60v270M380 60c-2 90 4 180 -6 270M680 60v270M660 60c2 90-4 180 6 270" stroke="' + cur[1] + '" stroke-width="3" fill="none" opacity=".6"/>';
  if (id === 'lace') { let sc = ''; for (let k = 0; k < 5; k++) sc += '<circle cx="' + (360 + k * 12) + '" cy="338" r="6" fill="#fffaf4" opacity=".85"/><circle cx="' + (624 + k * 12) + '" cy="338" r="6" fill="#fffaf4" opacity=".85"/>'; s += sc; }
  s += '<rect x="340" y="44" width="340" height="12" rx="6" fill="#8a5a3a"/>';
  return s;
}
function roomLights(id) {
  if (id === 'none') return '';
  const cols = id === 'warm' ? ['#ffe08a', '#ffd27a', '#ffe9b0', '#ffcf6a'] : id === 'rainbow' ? ['#ff8a8a', '#ffc46a', '#f6e35a', '#8ad67a', '#6ab8ff', '#b88aff'] : id === 'stars' ? ['#ffe08a', '#fff2c0'] : ['#ffd27a', '#ffb3c1', '#bfe3ff', '#c8f0b8'];
  let s = '<path d="M60 40Q260 110 470 40T980 46" fill="none" stroke="#6a4a36" stroke-width="2.5"/>';
  for (let k = 0; k < 14; k++) {
    const t = k / 13, x = 60 + t * 920, y = 48 + Math.sin(t * Math.PI * 2) * 24 + 26 * (1 - Math.abs(Math.cos(t * Math.PI * 2)));
    const c = cols[k % cols.length], st = 'animation-delay:-' + (k * 0.41).toFixed(2) + 's';
    if (id === 'stars') s += '<path class="cz-bulb" style="' + st + '" transform="translate(' + x.toFixed(0) + ' ' + (y + 4).toFixed(0) + ')" d="M0-11l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill="' + c + '"/>';
    else s += '<circle class="cz-bulb" style="' + st + '" cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="7" fill="' + c + '"/><circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="16" fill="' + c + '" opacity=".18"/>';
  }
  return s;
}
function roomDeco(id) {
  if (id === 'clock') return '<g transform="translate(190 210)"><g class="cz-pend"><path d="M0 40C-8 80 10 96 4 120" stroke="#2c2729" stroke-width="10" fill="none" stroke-linecap="round"/></g>' +
    '<rect x="-34" y="-30" width="68" height="84" rx="30" fill="#2c2729"/><circle cy="10" r="26" fill="#fff6e6"/><path d="M0 10V-6M0 10l10 6" stroke="#2c2729" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M-30-14L-34-62L-10-34Z" fill="#2c2729"/><path d="M30-14L34-62L10-34Z" fill="#2c2729"/><ellipse cx="-12" cy="-18" rx="7" ry="8" fill="#fff"/><ellipse cx="12" cy="-18" rx="7" ry="8" fill="#fff"/>' +
    '<circle class="cz-clockeye" cx="-12" cy="-18" r="4" fill="#2c2729"/><circle class="cz-clockeye" cx="12" cy="-18" r="4" fill="#2c2729"/><path d="M-6-4q6 6 12 0" stroke="#fff" stroke-width="2" fill="none"/></g>';
  if (id === 'garland') {
    let s = '<path d="M80 150Q190 200 300 150" fill="none" stroke="#8a5a3a" stroke-width="2"/>';
    ['#f4a6a6', '#f6e39a', '#a6cdee', '#b9e0a5', '#c8b4ec'].forEach((c, k) => { const x = 104 + k * 44, y = 160 + Math.sin((k + 0.5) / 5 * Math.PI) * 20; s += '<path d="M' + (x - 14) + ' ' + y + 'h28l-14 26Z" fill="' + c + '"/>'; });
    s += '<g transform="translate(120 236) rotate(-6)"><rect x="-26" y="-22" width="52" height="58" fill="#fff" stroke="#e6d6c4"/><rect x="-20" y="-16" width="40" height="36" fill="#f6c9a0"/><circle cx="0" cy="2" r="9" fill="#e39a55"/><path d="M-8-6l3-8 4 6M8-6l-3-8-4 6" fill="#e39a55"/></g>';
    s += '<g transform="translate(200 246) rotate(4)"><rect x="-26" y="-22" width="52" height="58" fill="#fff" stroke="#e6d6c4"/><rect x="-20" y="-16" width="40" height="36" fill="#bfe3ff"/><path d="M-20 20l14-16 10 10 6-6 10 12Z" fill="#9cc89a"/></g>';
    s += '<g transform="translate(268 228) rotate(-3)"><rect x="-22" y="-20" width="44" height="50" fill="#fff" stroke="#e6d6c4"/><rect x="-16" y="-14" width="32" height="30" fill="#f2b8c6"/><path d="M0 8C-8 2-10-3-7-6C-5-8-2-7 0-5C2-7 5-8 7-6C10-3 8 2 0 8Z" fill="#fff"/></g>';
    return s;
  }
  if (id === 'mona') return '<g transform="translate(190 210)"><rect x="-70" y="-80" width="140" height="170" rx="6" fill="#b8862a"/><rect x="-60" y="-70" width="120" height="150" fill="#5c6b4a"/><rect x="-60" y="10" width="120" height="70" fill="#4a3a2a"/>' +
    '<path d="M-46 80C-46 30-20 10 0 10C20 10 46 30 46 80Z" fill="#3a2e28"/><ellipse cx="0" cy="-14" rx="34" ry="30" fill="#c98f5e"/><path d="M-30-30L-32-62L-10-40Z" fill="#c98f5e"/><path d="M30-30L32-62L10-40Z" fill="#c98f5e"/>' +
    '<path d="M-38-30C-40-60 40-60 38-30C36-44-36-44-38-30Z" fill="#2a2420"/><ellipse cx="-12" cy="-16" rx="6" ry="4" fill="#3a5a2a"/><ellipse cx="12" cy="-16" rx="6" ry="4" fill="#3a5a2a"/><path d="M-8 2q8 4 16 0" stroke="#5a3d2b" stroke-width="2" fill="none"/><path d="M-4-6h8l-4 4Z" fill="#d98b8b"/>' +
    '<path d="M-24 50q24 10 48 0" stroke="#c98f5e" stroke-width="10" stroke-linecap="round" fill="none"/><rect x="-24" y="92" width="48" height="12" rx="3" fill="#b8862a"/></g>';
  if (id === 'aqua') {
    let s = '<rect x="90" y="276" width="200" height="12" rx="4" fill="#a66d40"/><path d="M110 288l10 24M270 288l-10 24" stroke="#8a5a3a" stroke-width="6"/>' +
      '<rect x="104" y="160" width="172" height="116" rx="10" fill="#bfe3ff" opacity=".55" stroke="#e6f4ff" stroke-width="4"/><rect x="108" y="180" width="164" height="92" rx="6" fill="url(#czaq)"/>' +
      '<path d="M112 272q20-12 40 0t40 0 40 0 36 0V272Z" fill="#e8d3a6"/><path d="M128 272c-4-20 6-36 0-52M138 272c4-16-4-30 4-44M250 272c-6-18 4-30-2-46" stroke="#6fae6a" stroke-width="5" fill="none" stroke-linecap="round"/>';
    [['#ff9a5c', 150, 214, 7], ['#ffd25a', 210, 236, 9], ['#6ab8ff', 240, 204, 11]].forEach((f, k) => {
      s += '<g class="cz-fish" style="animation-duration:' + f[3] + 's;animation-delay:-' + k * 2 + 's"><g transform="translate(' + f[1] + ' ' + f[2] + ')"><ellipse rx="12" ry="7" fill="' + f[0] + '"/><path d="M10 0l10-7v14Z" fill="' + f[0] + '"/><circle cx="-6" cy="-2" r="1.8" fill="#1c1410"/></g></g>';
    });
    s += '<g fill="#fff" opacity=".7"><circle class="cz-bub" cx="236" cy="250" r="3"/><circle class="cz-bub" style="animation-delay:-1s" cx="232" cy="240" r="2"/><circle class="cz-bub" style="animation-delay:-2s" cx="240" cy="236" r="2.5"/></g>';
    return s;
  }
  // Bücherregal (Standard)
  return '<rect x="90" y="250" width="200" height="12" rx="4" fill="#a66d40"/><path d="M110 262l10 24M270 262l-10 24" stroke="#8a5a3a" stroke-width="6"/>' +
    '<rect x="108" y="196" width="18" height="54" rx="3" fill="#7aa6c8"/><rect x="128" y="204" width="16" height="46" rx="3" fill="#e0a35e"/><rect x="146" y="190" width="20" height="60" rx="3" fill="#c97a86"/><rect x="168" y="210" width="14" height="40" rx="3" fill="#9cc5a1" transform="rotate(12 175 250)"/>' +
    '<path d="M232 250h44l-6-36h-32z" fill="#d9825c"/><g fill="#6fae6a"><ellipse cx="240" cy="200" rx="10" ry="24" transform="rotate(-25 240 200)"/><ellipse cx="256" cy="192" rx="10" ry="28"/><ellipse cx="272" cy="202" rx="10" ry="22" transform="rotate(28 272 202)"/></g>';
}
function roomLamp(id, dark) {
  if (id === 'shroom') return '<g><rect x="872" y="470" width="26" height="50" rx="10" fill="#fff3e0"/><path d="M836 478C836 430 934 430 934 478Z" fill="#e0526a"/><g fill="#fff"><circle cx="864" cy="456" r="7"/><circle cx="898" cy="446" r="9"/><circle cx="918" cy="466" r="5"/></g><ellipse cx="885" cy="478" rx="50" ry="6" fill="#c2405a"/>' +
    '<ellipse class="cz-lampglow" cx="885" cy="470" rx="130" ry="100" fill="url(#czl)"/></g>';
  if (id === 'lava') return '<g><path d="M866 520h38l-6-24h-26z" fill="#7a6a8a"/><path d="M872 496L862 400h46l-10 96Z" fill="#c8b4ec" opacity=".85"/><path d="M866 400h38l-6-20h-26z" fill="#7a6a8a"/>' +
    '<ellipse class="cz-lava" cx="884" cy="470" rx="10" ry="13" fill="#ff7aa8"/><ellipse class="cz-lava" style="animation-delay:-2.5s" cx="888" cy="430" rx="8" ry="10" fill="#ff7aa8"/><ellipse cx="885" cy="490" rx="14" ry="5" fill="#ff7aa8"/>' +
    '<ellipse class="cz-lampglow" cx="885" cy="450" rx="120" ry="110" fill="url(#czlp)"/></g>';
  if (id === 'moon') return '<g><rect x="880" y="470" width="10" height="50" fill="#8a5a3a"/><ellipse cx="885" cy="520" rx="26" ry="7" fill="#6a4a36"/><circle cx="885" cy="440" r="36" fill="#fff6d8"/><g fill="#efe0b0"><circle cx="872" cy="430" r="8"/><circle cx="898" cy="452" r="6"/><circle cx="894" cy="424" r="4"/></g>' +
    '<ellipse class="cz-lampglow" cx="885" cy="440" rx="150" ry="130" fill="url(#czl)"/></g>';
  return '<g><rect x="880" y="380" width="10" height="140" fill="#8a5a3a"/><ellipse cx="885" cy="520" rx="30" ry="8" fill="#6a4a36"/><path d="M845 380h80l-16-54h-48z" fill="#f2c98a"/>' +
    '<ellipse class="cz-lampglow" cx="885" cy="400" rx="140" ry="120" fill="url(#czl)"/></g>';
}
function roomTree(id) {
  if (id === 'cactus') return '<g><rect x="912" y="636" width="84" height="22" rx="8" fill="#d9825c"/><path d="M936 640V500C936 470 976 470 976 500V640Z" fill="#7cb86a"/><path d="M936 560h-12c-12 0-14-10-14-24v-20c0-10 14-10 14 0v18h12M976 540h12c10 0 12-8 12-20v-16c0-10-12-10-12 0v14h-12" fill="#7cb86a"/>' +
    '<path d="M946 500v130M956 486v148M966 500v130" stroke="#5e9a4e" stroke-width="2" opacity=".6"/><circle cx="956" cy="474" r="9" fill="#f28bab"/><circle cx="956" cy="474" r="4" fill="#f6e27a"/></g>';
  if (id === 'tower') {
    let s = '<g><rect x="934" y="250" width="30" height="400" fill="#d8b98a"/>';
    for (let k = 0; k < 18; k++) s += '<path d="M934 ' + (262 + k * 21) + 'l30 8" stroke="#b9945e" stroke-width="3"/>';
    s += '<rect x="896" y="236" width="104" height="20" rx="8" fill="#9a7aa8"/><rect x="900" y="420" width="100" height="20" rx="8" fill="#9a7aa8"/><rect x="890" y="636" width="110" height="22" rx="8" fill="#9a7aa8"/>' +
      '<g class="cz-dangle"><path d="M904 440v40" stroke="#6a4a36" stroke-width="2"/><circle cx="904" cy="488" r="9" fill="#f28bab"/></g>' +
      '<path d="M906 236c0-30 20-44 46-44s46 14 46 44" fill="#b89ac6"/><ellipse cx="952" cy="226" rx="26" ry="18" fill="#6a4a76"/></g>';
    return s;
  }
  let s = '<g><rect x="934" y="440" width="34" height="200" fill="#d8b98a"/>';
  for (let k = 0; k < 9; k++) s += '<path d="M934 ' + (450 + k * 21) + 'l34 8" stroke="#b9945e" stroke-width="3"/>';
  return s + '<rect x="912" y="420" width="80" height="22" rx="8" fill="#9a7aa8"/><rect x="900" y="636" width="100" height="22" rx="8" fill="#9a7aa8"/></g>';
}
function roomPlant(id) {
  if (id === 'grass') return '<g transform="translate(724 0)"><path d="M-26 520h52l-6 36h-40z" fill="#e8c9a6"/><path d="M-26 520h52v8h-52z" fill="#d7b48e"/>' +
    [-18, -12, -6, 0, 6, 12, 18].map((x, k) => '<path class="cz-sway" style="animation-delay:-' + k * 0.3 + 's" d="M' + x + ' 520q' + (k % 2 ? 6 : -6) + '-30 ' + (k % 3 - 1) * 8 + '-' + (50 + (k * 7) % 22) + '" stroke="#7cb86a" stroke-width="4" fill="none" stroke-linecap="round"/>').join('') + '</g>';
  if (id === 'monstera') return '<g transform="translate(724 0)"><path d="M-30 520h60l-8 44h-44z" fill="#e6e0d8"/><path d="M-30 520h60v8h-60z" fill="#d4ccc0"/><path d="M0 520V430M0 500l-30-50M0 490l34-60" stroke="#5e9a4e" stroke-width="4" fill="none"/>' +
    '<path d="M0 430c-30-14-40-50-10-70c20 10 30 40 10 70Z" fill="#6fae6a"/><path d="M-30 452c-34-4-52-34-30-58c24 4 40 30 30 58Z" fill="#7cb86a"/><path d="M34 432c34-10 44-44 18-62c-24 8-34 38-18 62Z" fill="#7cb86a"/>' +
    '<path d="M-6 400l-10 6M-4 380l-10 4M-44 420l-8 8M44 400l10 6" stroke="#e6e0d8" stroke-width="4" stroke-linecap="round"/></g>';
  if (id === 'sun') return '<g transform="translate(724 0)"><path d="M-24 520h48l-6 40h-36z" fill="#d9825c"/><path d="M0 520V410" stroke="#6fae6a" stroke-width="5"/><path d="M0 470c-20-4-30-18-26-28c14 2 24 14 26 28ZM0 450c20-4 30-18 26-28c-14 2-24 14-26 28Z" fill="#7cb86a"/>' +
    '<g class="cz-sway">' + [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(d => '<ellipse cx="0" cy="388" rx="7" ry="16" fill="#f6c94e" transform="rotate(' + d + ' 0 404)"/>').join('') + '<circle cy="404" r="13" fill="#8a5a2a"/></g></g>';
  return '';
}
function roomBowl(id, name) {
  const full = S.pet && S.pet.h > 60;
  let s = '<g data-cz="bowl" class="cz-hit"><ellipse cx="660" cy="676" rx="54" ry="12" fill="#5a3a24" opacity=".2" filter="url(#czbl)"/>';
  if (id === 'gold') s += '<path d="M612 650h96l-10 24h-76z" fill="url(#czgold)"/><ellipse cx="660" cy="650" rx="48" ry="10" fill="#c9962a"/><path class="cz-twk" d="M700 636l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#fff"/>';
  else if (id === 'fish') s += '<path d="M612 650h96l-10 24h-76z" fill="#f6f2ec"/><ellipse cx="660" cy="650" rx="48" ry="10" fill="#e2dcd2"/><g transform="translate(660 664)"><ellipse rx="12" ry="6" fill="#7aaed6"/><path d="M10 0l8-6v12Z" fill="#7aaed6"/></g>';
  else s += '<path d="M612 650h96l-10 24h-76z" fill="#e07b7b"/><ellipse cx="660" cy="650" rx="48" ry="10" fill="#c45a5a"/>';
  if (full) s += '<g fill="#b8743e"><circle cx="646" cy="648" r="5"/><circle cx="660" cy="646" r="5"/><circle cx="672" cy="649" r="5"/><circle cx="654" cy="652" r="4"/></g>';
  if (id === 'red') s += '<text x="660" y="668" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#fff">' + esc(name.toUpperCase()).slice(0, 8) + '</text>';
  s += '</g><g><path d="M720 652h74l-8 22h-58z" fill="' + (id === 'gold' ? 'url(#czgold)' : '#7aaed6') + '"/><ellipse cx="757" cy="652" rx="37" ry="8" fill="#bfe3ff"/></g>';
  return s;
}
function roomBed(id) {
  let s = '<g data-cz="bed" class="cz-hit"><ellipse cx="190" cy="640" rx="150" ry="34" fill="#5a3a24" opacity=".18" filter="url(#czbl)"/>';
  if (id === 'box') s += '<path d="M60 560h260l10 30H50Z" fill="#b8865a"/><path d="M60 560l-30-28 70 10 20 18Z" fill="#d6a476"/><path d="M320 560l34-26-74 8-20 18Z" fill="#d6a476"/><rect x="50" y="586" width="280" height="10" fill="#8a5e3a" opacity=".5"/>';
  else if (id === 'cloud') s += '<g fill="#fff4f8"><circle cx="90" cy="600" r="40"/><circle cx="150" cy="582" r="48"/><circle cx="220" cy="580" r="50"/><circle cx="286" cy="600" r="40"/><rect x="70" y="600" width="236" height="44" rx="22"/></g><path d="M80 630q110 24 220 0" stroke="#f2c6d6" stroke-width="4" fill="none"/><g fill="#f7c9da" opacity=".6"><circle cx="130" cy="572" r="10"/><circle cx="236" cy="566" r="12"/></g>';
  else if (id === 'cave') s += '<path d="M50 640C40 520 120 450 190 450C260 450 340 520 330 640Z" fill="#b48bc0"/><path d="M60 640C54 536 124 470 190 470C256 470 326 536 320 640" fill="none" stroke="#9a72a8" stroke-width="3" stroke-dasharray="8 8"/><path d="M90 640C88 572 132 528 190 528C248 528 292 572 290 640Z" fill="#5e3e6a"/><ellipse cx="190" cy="626" rx="100" ry="18" fill="#f2b8c6"/>';
  else if (id === 'royal') s += '<path d="M60 430h260v-14H60Z" fill="#b8862a"/><path d="M66 430c30 60 0 150 4 200M314 430c-30 60 0 150-4 200" stroke="#a0384c" stroke-width="22" fill="none" opacity=".9"/><path d="M60 430q130 40 260 0" fill="#c94a62"/><rect x="62" y="430" width="8" height="210" fill="#b8862a"/><rect x="310" y="430" width="8" height="210" fill="#b8862a"/><circle cx="66" cy="420" r="8" fill="url(#czgold)"/><circle cx="314" cy="420" r="8" fill="url(#czgold)"/>' +
    '<rect x="56" y="590" width="268" height="54" rx="18" fill="#7a2a3e"/><ellipse cx="190" cy="592" rx="128" ry="22" fill="#e05a78"/><path d="M80 600q110 22 220 0" stroke="url(#czgold)" stroke-width="4" fill="none"/>';
  else s += '<path d="M50 590q140 60 280 0l-12 54q-128 40-256 0z" fill="#c9965a"/><path d="M60 600q130 52 260 0" fill="none" stroke="#a87a44" stroke-width="4"/><path d="M66 616q124 46 248 0M72 632q118 40 236 0" fill="none" stroke="#a87a44" stroke-width="3" opacity=".6"/>' +
    '<ellipse cx="190" cy="592" rx="138" ry="26" fill="#f2b8c6"/><path d="M90 590q100 20 200 0" stroke="#e79aae" stroke-width="3" fill="none"/>';
  return s + '</g>';
}
// Teile, die VOR der Katze liegen (Kartonwand, Höhlenrand)
function roomFront(r) {
  let s = '';
  if (r.bed === 'box') s += '<path d="M50 596h280l-8 62H58Z" fill="#c99668"/><path d="M50 596h280" stroke="#a8784e" stroke-width="4"/><path d="M150 616h80" stroke="#8a5e3a" stroke-width="3" opacity=".4"/><text x="190" y="644" text-anchor="middle" font-size="16" font-family="sans-serif" font-weight="800" fill="#8a5e3a" opacity=".55">FRAGILE ♥</text>';
  if (r.bed === 'cave') s += '<path d="M60 640C60 628 90 620 190 620C290 620 320 628 320 640C300 652 80 652 60 640Z" fill="#b48bc0"/>';
  if (r.bed === 'basket') s += '<path d="M58 618q132 48 264 0l-4 26q-128 40-256 0z" fill="#c9965a"/><path d="M64 630q126 44 252 0" fill="none" stroke="#a87a44" stroke-width="3" opacity=".6"/>';
  return s;
}
const CSS_PET_ROOM = `
.cz-front{pointer-events:none;z-index:3}
.cz-pend,.cz-dangle{transform-box:fill-box;transform-origin:50% 0}
.cz-sway{transform-box:fill-box;transform-origin:50% 100%}
.cz-pend{animation:czpend 1s ease-in-out infinite alternate}
@keyframes czpend{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
.cz-clockeye{animation:czcleye 2s ease-in-out infinite alternate}
@keyframes czcleye{from{transform:translateX(-3px)}to{transform:translateX(3px)}}
.cz-fish{animation:czfish 8s ease-in-out infinite alternate}
@keyframes czfish{0%{transform:translateX(-30px)}100%{transform:translateX(30px)}}
.cz-bub{animation:czbub 3s linear infinite}
@keyframes czbub{from{transform:translateY(0);opacity:.8}to{transform:translateY(-70px);opacity:0}}
.cz-lava{animation:czlava 6s ease-in-out infinite alternate}
@keyframes czlava{from{transform:translateY(20px)}to{transform:translateY(-40px)}}
.cz-sway{animation:czsway 4s ease-in-out infinite alternate}
@keyframes czsway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
.cz-dangle{animation:czsway 2.4s ease-in-out infinite alternate}
`;

/* ================================================================
   KATZENZIMMER: Futter-Vorlieben, Spielzeug, Posen, Laden, Bleh!
   ================================================================ */
const PET_FOOD = [
  { id: 'dry', icon: '🥣', name: 'Trockenfutter', h: 25, f: 0, txt: 'Knusper, knusper. Solide.' },
  { id: 'wet', icon: '🥫', name: 'Nassfutter', h: 40, f: 6, fishSecs: 60, txt: 'Schön saftig!' },
  { id: 'tuna', icon: '🐟', name: 'Thunfisch', h: 45, f: 12, fishSecs: 120, txt: 'THUNFISCH! Der beste Tag meines Lebens.' },
  { id: 'chicken', icon: '🍗', name: 'Hühnchen', h: 50, f: 14, coins: 6, txt: 'Zartes Hühnchen. Mjam.' },
  { id: 'shrimp', icon: '🦐', name: 'Garnelen', h: 35, f: 20, coins: 10, txt: 'Garnelen! Wie im Urlaub.' },
  { id: 'treat', icon: '🍪', name: 'Leckerli', h: 8, f: 12, coins: 3, txt: 'Ein Leckerli! Mehr! MEHR!' },
  { id: 'cake', icon: '🍰', name: 'Lachs-Törtchen', h: 70, f: 30, coins: 15, txt: 'Ein Törtchen nur für mich? Ich schmelze dahin.' }
];
const PET_TOYS = [
  { id: 'yarn', icon: '🧶', name: 'Wollknäuel', cost: 0, desc: 'Fang-Spiel: tippe das Knäuel an.' },
  { id: 'feather', icon: '🪶', name: 'Federangel', cost: 30, desc: 'Wedeln, springen, schnappen.' },
  { id: 'mouse', icon: '🐭', name: 'Spielmaus', cost: 25, desc: 'Quietscht und flitzt über den Boden.' },
  { id: 'laser', icon: '🔴', name: 'Laserpointer', cost: 40, desc: 'Der rote Punkt. Der Erzfeind.' },
  { id: 'bell', icon: '🔔', name: 'Glöckchenball', cost: 20, desc: 'Bimmelt beim Rollen.' },
  { id: 'plush', icon: '🐟', name: 'Plüschfisch', cost: 35, desc: 'Zum Festhalten und Wegtreten.' },
  { id: 'box', icon: '📦', name: 'Karton', cost: 15, desc: 'Wenn ich passe, sitz ich.' },
  { id: 'catnip', icon: '🌿', name: 'Katzenminze', cost: 50, desc: 'Macht sehr, sehr albern. Alle 5 Minuten.' },
  { id: 'cuke', icon: '🥒', name: 'Gurke', cost: 10, desc: 'Ein Klassiker aus dem Internet. Fies!' }
];
const PET_TOY = {};
PET_TOYS.forEach(t => { PET_TOY[t.id] = t; });
const TOY_SAY = {
  love: ['Das ist mein ABSOLUTES Lieblingsspielzeug!!', 'NOCHMAL! NOCHMAL!', 'Ich liebe das so sehr!'],
  like: ['Hihi, macht Spaß!', 'Gleich hab ich dich!', 'Hehe, noch mal!'],
  meh: ['Pff. Langweilig.', '*gähnt demonstrativ*', 'Das ist unter meiner Würde.', 'Nö.']
};

/* ---------- fehlende Felder ergänzen (neue und alte Spielstände) ---------- */
function petHomeLoad(o, legacy) {
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  o = obj(o); const L = obj(legacy);
  const src = Object.keys(o).length ? o : L;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d;
  const h = { room: {}, owned: {}, toys: { yarn: 1 }, accOwned: {} };
  Object.keys(obj(src.owned)).forEach(k => { if (ROOM_ITEM[k]) h.owned[k] = 1; });
  const r = obj(src.room);
  ROOM_SLOTS.forEach(sl => { const it = ROOM_ITEM[sl.id + ':' + r[sl.id]]; h.room[sl.id] = it && (it.cost === 0 || h.owned[sl.id + ':' + r[sl.id]]) ? r[sl.id] : ROOM_DEFAULT[sl.id]; });
  Object.keys(obj(src.toys)).forEach(k => { if (PET_TOY[k]) h.toys[k] = 1; });
  Object.keys(obj(src.accOwned)).forEach(k => { if (PET_ACC.some(x => x.slot + ':' + x.id === k)) h.accOwned[k] = 1; });
  h.bought = Math.floor(num(src.bought, 0));
  h.litter = clamp(Math.floor(num(src.litter, 0)), 0, 4);
  h.litAcc = num(src.litAcc, 0);
  h.deco = o.deco !== false;
  h.orn = Array.isArray(o.orn) ? o.orn.filter(x => typeof x === 'number' && x >= 0 && x < 14).slice(0, 14) : [];
  h.ornYear = num(o.ornYear, 0);
  const ad = obj(o.advent);
  h.advent = { y: num(ad.y, 0), open: {} };
  Object.keys(obj(ad.open)).forEach(k => { const d = +k; if (d >= 1 && d <= 24) h.advent.open[d] = 1; });
  h.cuddleAt = num(o.cuddleAt, 0);
  h.babies = Math.floor(num(o.babies, 0));
  h.dreams = Math.floor(num(o.dreams, 0));
  h.bag = {}; Object.keys(obj(o.bag)).forEach(k => { if (POND_BY[k] && !POND_BY[k].junk) h.bag[k] = Math.floor(num(o.bag[k], 0)); });
  h.book = {}; Object.keys(obj(o.book)).forEach(k => { if (POND_BY[k]) h.book[k] = Math.floor(num(o.book[k], 0)); });
  h.fishCaught = Math.floor(num(o.fishCaught, 0));
  h.pondDay = typeof o.pondDay === 'string' ? o.pondDay : '';
  h.pondToday = Math.floor(num(o.pondToday, 0));
  h.photos = Math.floor(num(o.photos, 0));
  petMoreLoad(h, o);
  return h;
}
function H() { if (!S.home) S.home = petHomeLoad(null, S.pet); return S.home; }
function petEnsure(p, o, home) {
  o = o || {};
  home = home || H();
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  const ac = obj(o.acc);
  p.acc = { neck: home.accOwned['neck:' + ac.neck] ? ac.neck : '', hat: home.accOwned['hat:' + ac.hat] ? ac.hat : '' };
  const pr = obj(o.prefs);
  const foods = PET_FOOD.map(x => x.id), toys = PET_TOYS.map(x => x.id).filter(x => x !== 'yarn' && x !== 'cuke');
  p.prefs = {
    ff: foods.includes(pr.ff) ? pr.ff : pick(foods.filter(x => x !== 'dry')),
    bf: foods.includes(pr.bf) ? pr.bf : '',
    ft: toys.includes(pr.ft) ? pr.ft : pick(toys),
    bt: toys.includes(pr.bt) ? pr.bt : ''
  };
  if (!p.prefs.bf || p.prefs.bf === p.prefs.ff) p.prefs.bf = pick(foods.filter(x => x !== p.prefs.ff && x !== 'cake'));
  if (!p.prefs.bt || p.prefs.bt === p.prefs.ft) p.prefs.bt = pick(toys.filter(x => x !== p.prefs.ft));
  p.known = {};
  Object.keys(obj(o.known)).forEach(k => { if (typeof k === 'string' && k.length < 20) p.known[k] = 1; });
  ['blehs', 'refused', 'toyUses', 'loafs', 'cukes', 'nips', 'boxes', 'tricksDone'].forEach(k => { p[k] = (typeof o[k] === 'number' && isFinite(o[k]) && o[k] >= 0) ? Math.floor(o[k]) : 0; });
  p.nipAt = typeof o.nipAt === 'number' ? o.nipAt : 0;
  p.pers = PET_PERS[o.pers] ? o.pers : pick(Object.keys(PET_PERS));
  p.tricks = {};
  Object.keys(obj(o.tricks)).forEach(k => { if (PET_TRICK[k] && typeof o.tricks[k] === 'number') p.tricks[k] = clamp(o.tricks[k], 0, 100); });
  p.look = petLookLoad(o.look);
  if (p.breed === 'mix' && !p.look) p.breed = 'orange';
  p.parents = Array.isArray(o.parents) ? o.parents.filter(x => typeof x === 'string').slice(0, 2).map(x => x.slice(0, 18)) : [];
  return p;
}
function petOwnedIn(slot, id) { const it = ROOM_ITEM[slot + ':' + id]; return !!it && (it.cost === 0 || !!H().owned[slot + ':' + id]); }

/* ---------- Geräusche nur fürs Katzenzimmer ---------- */
function czVoice(fn) {
  if (!soundOn()) return;
  try { const a = audioOut(); if (a) fn(a.c, a.o, a.c.currentTime); } catch (e) {}
}
function czNoise(c, dur) {
  const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(); n.buffer = buf;
  return n;
}
// „Bleeeh“ – wackelige, nasale Stimme mit Zungen-Pfft am Anfang
function czBlehSound() {
  czVoice((c, out, t) => {
    const g = c.createGain(); g.connect(out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.05);
    g.gain.setValueAtTime(0.16, t + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1300, t); bp.frequency.linearRampToValueAtTime(800, t + 0.7); bp.Q.value = 2.2;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    bp.connect(lp); lp.connect(g);
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(330, t + 0.12); o.frequency.linearRampToValueAtTime(250, t + 0.72);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 24; lg.gain.value = 26; lfo.connect(lg); lg.connect(o.frequency);
    const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.setValueAtTime(190, t); o2.frequency.linearRampToValueAtTime(125, t + 0.72);
    const g2 = c.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(bp);
    o.connect(bp);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + 0.8); });
    const n = czNoise(c, 0.07), hp = c.createBiquadFilter(), ng = c.createGain();
    hp.type = 'highpass'; hp.frequency.value = 2500; ng.gain.setValueAtTime(0.12, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(hp); hp.connect(ng); ng.connect(out); n.start(t);
  });
}
function czHiss() {
  czVoice((c, out, t) => {
    const n = czNoise(c, 0.55), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    n.connect(f); f.connect(g); g.connect(out); n.start(t);
  });
}
function czYuck() {
  czVoice((c, out, t) => {
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(240, t); o.frequency.linearRampToValueAtTime(150, t + 0.35);
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
  });
}
function czJingle() {
  czVoice((c, out, t) => {
    [1568, 2093, 1760, 2349].forEach((fr, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = fr;
      g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.4);
      o.connect(g); g.connect(out); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.42);
    });
  });
}

/* ---------- Gesicht & Pose ---------- */
function czFace(mood, ms) { cz.face = { mood: mood, until: petNow() + (ms || 2500) }; czCatUpdate(); }
function czPose(pose, secs) { cz.pose = pose; cz.poseUntil = petNow() + secs * 1000; czCatUpdate(); }
function czCurMood(p) {
  const now = petNow();
  if (cz.face && now < cz.face.until) return cz.face.mood;
  if (cz.goofyUntil && now < cz.goofyUntil) return 'goofy';
  const m = petMood(p);
  return p.h < 30 ? 'hungry' : p.e < 25 ? 'sleepy' : m >= 70 ? 'happy' : m < 35 ? 'sad' : 'ok';
}
function czCatHtml(p) {
  const b = petLookOf(p), age = petAgeVal(p), acc = czPartyAcc(p.acc);
  if (p.sleep) {
    if (!cz.sleepPose) cz.sleepPose = Math.random() < 0.35 ? 'belly' : 'curl';
    return czOthersHtml('bed') + '<div class="cz-catbox sleep' + (cz.sleepPose === 'belly' ? ' belly' : '') + '" data-cz="cat">' + (cz.sleepPose === 'belly' ? petBellySVG(b, { acc: acc }) : petSleepSVG(b)) + '<div class="cz-zzz"><i>z</i><i>z</i><i>Z</i></div>' + czDreamHtml(p) + '</div>';
  }
  cz.sleepPose = null;
  const mood = czCurMood(p), goofy = cz.goofyUntil && petNow() < cz.goofyUntil;
  const cls = 'cz-catbox' + (cz.busy ? ' ' + cz.busy : '') + (goofy ? ' goofy' : '') + (cz.pose === 'loaf' ? ' loaf' : '') + (cz.pose === 'box' ? ' inbox' : '');
  const svg = cz.pose === 'loaf' ? petLoafSVG(b, { mood: mood, age: age, acc: acc }) : cz.pose === 'sphinx' ? petSphinxSVG(b, { mood: mood, age: age, acc: acc }) : petCatSVG(b, { mood: mood, age: age, acc: acc });
  const free = !cz.busy || cz.busy === 'groom' || cz.busy === 'stretch' || cz.busy === 'yawnonly' || String(cz.busy).indexOf('trick') === 0;
  const spot = czSpotStyle(!free);
  const box = cz.pose === 'box' ? '<svg class="cz-boxfront" viewBox="0 0 400 200" preserveAspectRatio="none"><path d="M10 40L-20 0 80 30Z" fill="#d6a476"/><path d="M390 40L420 0 320 30Z" fill="#d6a476"/><rect x="10" y="36" width="380" height="164" fill="#c99668"/><path d="M10 38h380" stroke="#a8784e" stroke-width="6"/><path d="M150 110h100" stroke="#8a5e3a" stroke-width="5" opacity=".35"/><text x="200" y="160" text-anchor="middle" font-size="26" font-family="sans-serif" font-weight="800" fill="#8a5e3a" opacity=".5">IF I FITS</text></svg>' : '';
  return czOthersHtml('bed') + '<div class="' + cls + '" data-cz="cat"' + (spot ? ' style="' + spot + '"' : '') + '>' + svg + box + '</div>';
}
function czCatSig(p) {
  return [p.name, p.sleep, cz.sleepPose, czCurMood(p), petAgeVal(p), p.breed, cz.busy, cz.pose, !!(cz.goofyUntil && petNow() < cz.goofyUntil), p.acc.neck, p.acc.hat, !!(cz.partyUntil && petNow() < cz.partyUntil), (S.pets2 || []).map(o => o.name + o.sleep + (petMood(o) / 35 | 0) + o.acc.hat + o.acc.neck).join(',')].join('|');
}
function czCatUpdate(force) {
  const w = document.getElementById('cz-catwrap'), p = S.pet;
  if (!w || !p) return;
  const sig = czCatSig(p);
  if (!force && sig === cz.catSig) return;
  cz.catSig = sig;
  w.innerHTML = czCatHtml(p);
  const ow = document.getElementById('cz-otherwrap');
  if (ow) ow.innerHTML = czOthersHtml('room');
}

/* ---------- Bleh! ---------- */
function petBleh(manual) {
  const p = S.pet;
  if (!p || p.sleep || (cz.busy && cz.busy !== '')) return;
  if (manual && petNow() - (cz.blehAt || 0) < 900) return;
  cz.blehAt = petNow();
  czFace('bleh', 2400);
  czBlehSound();
  const c = document.querySelector('.cz-catbox');
  if (c) { c.classList.remove('blehbob'); void c.offsetWidth; c.classList.add('blehbob'); }
  czSay(pick(['Bleeeh :P', 'Blehh.', '*mlem*', 'Bleh! 😛', 'Bläääh.']), 1800);
  p.blehs++;
  if (manual) { petGain('f', 1); if (p.blehs % 5 === 0) petXp(1); }
}

/* ---------- Spielzeug ---------- */
function petToyReaction(id) {
  const p = S.pet;
  if (id === 'cuke') return 'scare';
  if (id === p.prefs.ft) return 'love';
  if (id === p.prefs.bt) return 'meh';
  return 'like';
}
function czToyFx(cls, html, ms) {
  const box = document.getElementById('cz-fx');
  if (!box) return null;
  const e = document.createElement('div');
  e.className = 'cz-toy ' + cls;
  e.innerHTML = html;
  box.appendChild(e);
  setTimeout(() => e.remove(), ms);
  return e;
}
function petUseToy(id) {
  const p = S.pet, t = PET_TOY[id];
  if (!p || !t || cz.busy) return;
  if (p.sleep) { czSay('Zzz …'); return; }
  if (!H().toys[id]) return;
  if (id === 'yarn') { petPlayStart(); return; }
  if (p.e < 12) { czSay('Ich bin zu müde zum Spielen …'); return; }
  if (id === 'catnip' && petNow() - p.nipAt < 5 * 60000) { czSay('Noch nicht wieder … mir ist noch ganz schwindelig. (in ' + Math.ceil((5 * 60000 - (petNow() - p.nipAt)) / 60000) + ' Min.)'); return; }
  const re = petToyReaction(id);
  cz.pose = 'sit';
  p.toyUses++;
  petTask('toy');
  petGain('e', -4);
  petCared();
  const known = !p.known['t:' + id];
  if (re === 'meh') {
    czToyFx('t-' + id + ' still', '<span>' + t.icon + '</span>', 1800);
    czFace('disgust', 2600);
    czYuck();
    petGain('f', 1);
    czSay(pick(TOY_SAY.meh));
    p.known['t:' + id] = 1;
    if (known) petLog('👎 ' + p.name + ' findet ' + t.name + ' doof. Gut zu wissen.');
    save(); czRender(false);
    return;
  }
  const dur = { feather: 3200, mouse: 3000, laser: 3600, bell: 3000, plush: 3000, box: 1200, catnip: 2000, cuke: 2600, bubbles: 3000, wand: 3200, banana: 3000, tunnel: 3200 }[id] || 2600;
  const anim = { feather: 'swat', mouse: 'hunt', laser: 'zoom', bell: 'chase', plush: 'kick', box: '', catnip: 'roll', cuke: 'leap', bubbles: 'swat', wand: 'chase', banana: 'kick', tunnel: 'hunt' }[id];
  czToyExtra(id, dur);
  if (id === 'feather') czToyFx('t-feather', '<i class="stick"></i><span>🪶</span>', dur);
  if (id === 'mouse') czToyFx('t-mouse', '<span>🐭</span>', dur);
  if (id === 'laser') czToyFx('t-laser', '<i></i>', dur);
  if (id === 'bell') { czToyFx('t-bell', '<span>🔔</span>', dur); czJingle(); setTimeout(czJingle, 1300); }
  if (id === 'plush') czToyFx('t-plush', '<span>🐟</span>', dur);
  if (id === 'catnip') czToyFx('t-catnip', '<span>🌿</span><span>🌿</span><span>✨</span><span>🌿</span>', dur);
  if (id === 'cuke') czToyFx('t-cuke', '<span>🥒</span>', dur + 600);
  if (id === 'cuke') {
    cz.busy = 'tz sneak'; czCatUpdate();
    setTimeout(() => { cz.busy = 'tz leap'; czFace('shock', 1900); czHiss(); sfx('boing'); czSay('AAAH! EINE SCHLANGE!!', 2200); }, 900);
    setTimeout(() => { cz.busy = ''; czFace('disgust', 2200); czSay('… Das war nicht witzig.'); czCatUpdate(); }, 2700);
    petGain('f', -6); p.cukes++;
    if (known) { p.known['t:cuke'] = 1; petLog('🥒 ' + p.name + ' hat eine Gurke gesehen und ist einen Meter hoch gesprungen.'); }
    save();
    return;
  }
  if (id === 'box') {
    czPose('box', 25);
    czFace('happy', 3000);
    czSay(re === 'love' ? 'Ein Karton!! Mein Karton! MEINER!' : 'Wenn ich passe, sitz ich.');
    p.boxes++;
  } else {
    cz.busy = anim ? 'tz ' + anim : '';
    czCatUpdate();
    setTimeout(() => { cz.busy = ''; czCatUpdate(); }, dur);
  }
  if (id === 'catnip') {
    p.nipAt = petNow(); p.nips++;
    setTimeout(() => { cz.goofyUntil = petNow() + 30000; czCatUpdate(); czSay(pick(['Wuuuiii … alles dreht sich …', 'Hihihi … ich bin ein Toast …', '*rollt sich hin und her*'])); }, dur);
    for (let k = 1; k <= 4; k++) setTimeout(() => { if (cz.goofyUntil > petNow() && !cz.busy && !S.pet.sleep) petBleh(false); }, dur + k * 6500);
  }
  const love = re === 'love';
  petGain('f', (love ? 18 : 10) + (p.pers === 'playful' ? 6 : 0));
  petXp(love ? 5 : 2);
  petWishDone('play');
  petWishDone('toy');
  if (id !== 'catnip' && id !== 'box') setTimeout(() => czSay(pick(TOY_SAY[love ? 'love' : 'like'])), 400);
  let k = 0; const iv = setInterval(() => { petFx('heart'); if (++k >= (love ? 5 : 2)) clearInterval(iv); }, 450);
  if (love) { p.known['t:' + id] = 1; if (known) { petLog('❤️ Lieblingsspielzeug entdeckt: ' + t.name + '!'); czToast('❤️ Lieblingsspielzeug entdeckt: ' + t.name + '!'); } }
  sfx(id === 'mouse' ? 'squeak' : 'hop');
  save();
  czRender(false);
}

/* ---------- Futter mit Vorlieben ---------- */
function petFeed(id) {
  const p = S.pet, fd = PET_FOOD.find(x => x.id === id);
  if (!p || !fd || cz.busy) return;
  if (p.sleep) { czSay('Zzz … (sie schläft gerade)'); return; }
  if (p.h >= 96 && id !== 'treat') { czSay('Ich bin pappsatt. Noch ein Bissen und ich platze!'); return; }
  let cost = 0;
  if (fd.coins && S.coins < fd.coins) { czToast('🪙 Dafür brauchst du ' + fd.coins + ' Katzentaler.'); return; }
  if (fd.fishSecs) { cost = Math.max(100, cpsNoBuff() * fd.fishSecs); if (S.fish < cost) { czToast('🐟 Dafür brauchst du ' + fmt(cost) + ' Fische.'); return; } }
  cz.pose = 'sit'; cz.spot = 'rug';
  const fav = id === p.prefs.ff, bad = id === p.prefs.bf;
  const picky = p.pers !== 'foodie' && !fav && !bad && p.h > 55 && Math.random() < (p.pers === 'cheeky' ? 0.25 : 0.15);
  if ((bad && p.h >= 20) || picky) {
    // Sie mag nicht – nichts wird verbraucht
    const firstBad = bad && !p.known['f:' + id];
    if (bad) p.known['f:' + id] = 1;
    p.refused++;
    czFeedRefuse(fd, bad);
    if (firstBad) petLog('🤢 ' + p.name + ' mag kein ' + fd.name + '. Notiert!');
    save();
    return;
  }
  if (fd.coins) S.coins -= fd.coins;
  if (fd.fishSecs) S.fish -= cost;
  const mult = bad ? 0.5 : 1;
  const g = petGain('h', fd.h * mult) + petGain('f', (fd.f + (fav ? 15 : 0) + (p.pers === 'foodie' ? 5 : 0)) * mult);
  petXp(Math.round(g / 5) + (fd.coins ? 4 : 0) + (fav ? 6 : 0));
  petCared();
  petWishDone(id);
  petTask('feed');
  p.fed = (p.fed || 0) + 1;
  if (fav && !p.known['f:' + id]) { p.known['f:' + id] = 1; petLog('❤️ Lieblingsessen entdeckt: ' + fd.name + '!'); setTimeout(() => czToast('❤️ Lieblingsessen entdeckt: ' + fd.name + '!'), 600); }
  petLog(fd.icon + ' ' + fd.name + ' gefressen.' + (bad ? ' (widerwillig)' : ' „' + fd.txt + '“'));
  czAnim('eat', 2600, fd.icon, bad ? 'Na gut … aber nur, weil ich so Hunger hab.' : fav ? 'MEIN LIEBLINGSESSEN!! ❤️' : null);
  if (fav) setTimeout(() => { petFx('lvl'); }, 700);
  sfx('pop');
  save();
}
function czFeedRefuse(fd, bad) {
  const box = document.getElementById('cz-fx');
  if (box) { const e = document.createElement('div'); e.className = 'cz-dish refuse'; e.textContent = fd.icon; box.appendChild(e); setTimeout(() => e.remove(), 2600); }
  czFace('disgust', 2800);
  czYuck();
  czSay(bad ? pick(['Bäh! Das esse ich nicht.', 'Igitt. Nimm das weg.', '*dreht sich demonstrativ weg*', 'Das? Ernsthaft?']) : pick(['Hmm … heute nicht.', 'Nö. Heute nicht in Stimmung.', '*schnuppert … und geht weg*']), 2800);
}

/* ---------- Laden & Einrichten ---------- */
function petBuyRoom(slot, id) {
  const p = S.pet, it = ROOM_ITEM[slot + ':' + id];
  if (!p || !it) return;
  if (!petOwnedIn(slot, id)) {
    if (cz.pending !== 'r:' + slot + ':' + id) { cz.pending = 'r:' + slot + ':' + id; czShopSheet(); return; }
    if (S.coins < it.cost) { czToast('🪙 Dir fehlen noch ' + (it.cost - S.coins) + ' Katzentaler.'); cz.pending = ''; czShopSheet(); return; }
    S.coins -= it.cost; H().owned[slot + ':' + id] = 1; H().bought++;
    petLog('🛋️ Neu gekauft: ' + it.name + '.');
    czJingle();
  }
  cz.pending = '';
  H().room[slot] = id;
  cz.sig = '';
  czRender(true);
  czShopSheet();
  if (!p.sleep) {
    czFace('happy', 2600);
    czSay(it.txt || (it.cost ? pick(['Oooh, schick!', 'Das gefällt mir!', 'Wie gemütlich!', '*inspiziert alles ganz genau*']) : 'Ah, der Klassiker.'), 2600);
    petFx('heart');
  }
  afterChange();
  save();
}
function petBuyAcc(slot, id) {
  const p = S.pet;
  if (!p) return;
  if (!id) { p.acc[slot] = ''; czCatUpdate(); czShopSheet(); save(); return; }
  const a = PET_ACC.find(x => x.slot === slot && x.id === id);
  if (!a) return;
  if (!H().accOwned[slot + ':' + id]) {
    if (cz.pending !== 'a:' + slot + ':' + id) { cz.pending = 'a:' + slot + ':' + id; czShopSheet(); return; }
    if (S.coins < a.cost) { czToast('🪙 Dir fehlen noch ' + (a.cost - S.coins) + ' Katzentaler.'); cz.pending = ''; czShopSheet(); return; }
    S.coins -= a.cost; H().accOwned[slot + ':' + id] = 1; H().bought++;
    petLog('🎀 Neu: ' + a.name + '.');
    czJingle();
  }
  cz.pending = '';
  p.acc[slot] = id;
  czCatUpdate(true);
  czShopSheet();
  if (!p.sleep) { czFace('happy', 2200); czSay(pick(['Steht mir, oder?', 'Ich sehe fabelhaft aus.', 'Foto! Mach ein Foto!']), 2400); petFx('heart'); }
  save();
}
function petBuyToy(id) {
  const p = S.pet, t = PET_TOY[id];
  if (!p || !t) return;
  if (H().toys[id]) { czSheet(''); petUseToy(id); return; }
  if (cz.pending !== 't:' + id) { cz.pending = 't:' + id; czToySheet(); return; }
  if (S.coins < t.cost) { czToast('🪙 Dir fehlen noch ' + (t.cost - S.coins) + ' Katzentaler.'); cz.pending = ''; czToySheet(); return; }
  S.coins -= t.cost; H().toys[id] = 1; H().bought++;
  cz.pending = '';
  petLog('🧸 Neues Spielzeug: ' + t.name + '.');
  czJingle();
  czToySheet();
  save();
}
function czSheetHead(title) {
  return '<div class="cz-shead"><b>' + title + '</b><span class="cz-coin">🪙 ' + fmt(S.coins) + '</span><button class="cz-x" data-cz="sheetclose" aria-label="Schließen">✕</button></div>';
}
function czPriceBtn(owned, on, cost, pend) {
  if (on) return '<em class="on">✓ Aktiv</em>';
  if (owned) return '<em class="use">Benutzen</em>';
  if (pend) return '<em class="buy pend">' + (S.coins >= cost ? 'Kaufen? 🪙 ' + cost : 'Zu teuer') + '</em>';
  return '<em class="buy' + (S.coins < cost ? ' no' : '') + '">🪙 ' + cost + '</em>';
}
function czShopSheet() {
  const p = S.pet;
  if (!p) return;
  const tab = cz.shopTab || 'room';
  let h = '<div class="cz-sheetbox shop">' + czSheetHead('🛋️ Einrichten & Anziehen') +
    '<div class="cz-tabs"><button data-cz="shoptab" data-id="room" class="' + (tab === 'room' ? 'on' : '') + '">Möbel</button><button data-cz="shoptab" data-id="acc" class="' + (tab === 'acc' ? 'on' : '') + '">Accessoires</button></div>';
  if (tab === 'room') {
    const slot = cz.shopSlot || 'bed', sl = ROOM_SLOT[slot];
    h += '<div class="cz-chips">' + ROOM_SLOTS.map(x => '<button data-cz="shopslot" data-id="' + x.id + '" class="' + (x.id === slot ? 'on' : '') + '">' + x.icon + ' ' + x.name + '</button>').join('') + '</div>';
    h += '<div class="cz-items">' + sl.items.map(it => {
      const owned = petOwnedIn(slot, it.id), on = H().room[slot] === it.id, pend = cz.pending === 'r:' + slot + ':' + it.id;
      return '<button class="cz-item' + (on ? ' on' : '') + '" data-cz="buyroom" data-slot="' + slot + '" data-id="' + it.id + '"><span>' + it.icon + '</span><b>' + esc(it.name) + '</b>' +
        (it.comfy ? '<small>🛋️ +' + it.comfy + ' Gemütlichkeit' + (it.sleep && it.sleep > 1 ? ' · 😴 +' + Math.round((it.sleep - 1) * 100) + ' % Schlaf' : '') + '</small>' : '<small>&nbsp;</small>') + czPriceBtn(owned, on, it.cost, pend) + '</button>';
    }).join('') + '</div>';
    const se = czSeason();
    if (se === 'xmas' || se === 'halloween' || se === 'easter') h += '<button class="cz-big soft" data-cz="decotoggle">' + ({ xmas: '🎄', halloween: '🎃', easter: '🐣' }[se]) + ' Saison-Deko ' + (H().deco ? 'wegräumen' : 'aufstellen') + '</button>';
    h += '<div class="cz-tip">Gemütlichkeit gesamt: <b>' + petComfy() + '</b> – deine Katze wird dadurch ' + Math.round((1 - petDecayMult()) * 100) + ' % langsamer hungrig, müde und gelangweilt.</div>';
  } else {
    [['neck', 'Halsband & Co.'], ['hat', 'Auf dem Kopf']].forEach(g => {
      h += '<div class="cz-sub">' + g[1] + '</div><div class="cz-items">';
      h += '<button class="cz-item' + (!p.acc[g[0]] ? ' on' : '') + '" data-cz="buyacc" data-slot="' + g[0] + '" data-id=""><span>🚫</span><b>Nichts</b><small>&nbsp;</small>' + czPriceBtn(true, !p.acc[g[0]], 0, false) + '</button>';
      h += PET_ACC.filter(a => a.slot === g[0] && (a.secret ? !!H().accOwned[a.slot + ':' + a.id] : (!a.season || a.season === czSeason() || H().accOwned[a.slot + ':' + a.id]))).map(a => {
        const owned = !!H().accOwned[a.slot + ':' + a.id], on = p.acc[a.slot] === a.id, pend = cz.pending === 'a:' + a.slot + ':' + a.id;
        return '<button class="cz-item' + (on ? ' on' : '') + '" data-cz="buyacc" data-slot="' + a.slot + '" data-id="' + a.id + '"><span>' + a.icon + '</span><b>' + esc(a.name) + '</b><small>&nbsp;</small>' + czPriceBtn(owned, on, a.cost, pend) + '</button>';
      }).join('') + '</div>';
    });
  }
  czSheet(h + '</div>');
}
function czToySheet() {
  const p = S.pet;
  let h = '<div class="cz-sheetbox shop">' + czSheetHead('🧸 Spielzeugkiste') + '<div class="cz-items">';
  h += PET_TOYS.map(t => {
    const owned = !!H().toys[t.id], pend = cz.pending === 't:' + t.id;
    const tag = p.known['t:' + t.id] ? (t.id === p.prefs.ft ? '<i class="tag love">❤️ Liebling</i>' : t.id === p.prefs.bt ? '<i class="tag meh">👎 mag sie nicht</i>' : '') : '';
    return '<button class="cz-item" data-cz="toy" data-id="' + t.id + '"><span>' + t.icon + '</span><b>' + esc(t.name) + '</b><small>' + esc(t.desc) + '</small>' + tag +
      (owned ? '<em class="use">Spielen</em>' : czPriceBtn(false, false, t.cost, pend)) + '</button>';
  }).join('');
  czSheet(h + '</div><div class="cz-tip">Jede Katze hat ein Lieblingsspielzeug – und eins, das sie total doof findet. Probier aus, was deine mag!</div></div>');
}
function czFeedSheet() {
  const p = S.pet;
  let h = '<div class="cz-sheetbox shop">' + czSheetHead('🍽️ Was gibt es heute?') + '<div class="cz-foods">';
  h += PET_FOOD.map(fd => {
    const cost = fd.coins ? '🪙 ' + fd.coins : fd.fishSecs ? '🐟 ' + fmt(Math.max(100, cpsNoBuff() * fd.fishSecs)) : 'gratis';
    const wish = p.wish && p.wish.k === fd.id;
    const tag = p.known['f:' + fd.id] ? (fd.id === p.prefs.ff ? '<i class="tag love">❤️ Lieblingsessen</i>' : fd.id === p.prefs.bf ? '<i class="tag meh">🤢 mag sie nicht</i>' : '') : '';
    return '<button class="cz-food' + (wish ? ' wish' : '') + '" data-cz="feed" data-id="' + fd.id + '"><span>' + fd.icon + '</span><div><b>' + fd.name + (wish ? ' 🌟' : '') + '</b>' + tag + '<small>+' + fd.h + ' Sattheit' + (fd.f ? ', +' + fd.f + ' Laune' : '') + '</small></div><em>' + cost + '</em></button>';
  }).join('');
  const bag = H().bag || {}, fresh = POND_FISH.filter(f => bag[f.id] > 0);
  if (fresh.length) h += '</div><div class="cz-sub">🎣 Frischer Fang</div><div class="cz-foods">' + fresh.map(f => '<button class="cz-food" data-cz="feedfresh" data-id="' + f.id + '"><span class="czf-fishic sm">' + pondFishSVG(f) + '</span><div><b>' + f.n + '</b><small>+' + f.h + ' Sattheit, +' + (f.f + 6) + ' Laune</small></div><em>' + bag[f.id] + '×</em></button>').join('');
  h += czMealsHtml();
  czSheet(h + '</div><div class="cz-tip">Katzen sind wählerisch: Deine hat ein Lieblingsessen und eins, das sie verschmäht. Manchmal hat sie auch einfach keine Lust.</div></div>');
}

/* ---------- Was die Katze so von sich aus macht ---------- */
function czIdle() {
  const p = S.pet, now = petNow();
  if (!p || p.sleep || cz.busy || cz.brush) return;
  if ((cz.pose === 'loaf' || cz.pose === 'box' || cz.pose === 'sphinx') && now > (cz.poseUntil || 0)) { cz.pose = 'sit'; czCatUpdate(); return; }
  if (czLife()) return;
  if ((cz.pose === 'loaf' || cz.pose === 'box') && now > (cz.poseUntil || 0)) { cz.pose = 'sit'; czCatUpdate(); return; }
  if (cz.face && now < cz.face.until) return;
  const r = Math.random(), pers = p.pers;
  const loafP = (p.e < 50 ? 0.03 : 0.016) * (pers === 'lazy' ? 2 : 1);
  const blehP = pers === 'cheeky' ? 0.016 : 0.006;
  if (cz.pose !== 'loaf' && cz.pose !== 'box' && cz.pose !== 'sphinx' && cz.spot !== 'tower' && r < loafP) {
    czPose('loaf', rnd(25, 60));
    p.loafs++;
    if (Math.random() < 0.5) czSay(pick(['*wird zum Brotlaib*', '*Pfötchen eingeklappt*', 'Ich bin jetzt ein Toast.', '*Kastenbrot-Modus*']));
  } else if (r > 1 - blehP) petBleh(false);
  else if (r > 1 - blehP - 0.004 && cz.pose !== 'box') { czFace('goofy', 3000); czSay(pick(['*schielt*', 'Hehehe.', '*guckt sehr dumm*'])); }
  else if (pers === 'cheeky' && r > 0.5 && r < 0.506) { czToyFx('t-fall', '<span>' + pick(['📕', '🖊️', '🪴', '🧦']) + '</span>', 1600); czSay(pick(['*schubst etwas vom Regal*', 'Ups. Das war ich nicht.', '*guckt dich an und schubst weiter*'])); }
  else if (pers === 'cuddly' && r > 0.6 && r < 0.605) { petFx('heart'); czSay(pick(['*schmiegt sich an dein Bein*', 'Prrrr …', 'Streichelst du mich?'])); }
  else if ((S.pets2 || []).length && r > 0.7 && r < 0.708) {
    const o = pick(S.pets2.filter(x => !x.sleep).concat([null]));
    if (o) { czHearts(5); czSay(pick(['*stupst ' + o.name + ' mit der Nase an*', '*putzt ' + o.name + ' das Ohr*', o.name + '! Spiel mit mir!', '*kuschelt sich an ' + o.name + '*'])); }
  }
}

/* ---------- Erfolge ---------- */
[
  ['apet9', '😛', 'Bleeeh', 'Lass dein Kätzchen 10-mal „Bleh“ machen.', () => S.pet && S.pet.blehs >= 10],
  ['apet10', '🛋️', 'Innenarchitektin', 'Kaufe 8 Möbel, Spielzeuge oder Accessoires für dein Kätzchen.', () => !!S.home && S.home.bought >= 8],
  ['apet11', '🧸', 'Volle Spielzeugkiste', 'Besitze alle Spielzeuge.', () => !!S.home && PET_TOYS.every(t => S.home.toys[t.id])],
  ['apet12', '❤️', 'Feinschmecker', 'Finde das Lieblingsessen deiner Katze heraus.', () => S.pet && !!S.pet.known['f:' + S.pet.prefs.ff]],
  ['apet13', '🍞', 'Kastenbrot', 'Erwische dein Kätzchen in der Brotlaib-Pose.', () => S.pet && S.pet.loafs >= 1],
  ['apet14', '📦', 'If I fits, I sits', 'Gib deinem Kätzchen einen Karton.', () => S.pet && S.pet.boxes >= 1],
  ['apet15', '🌿', 'Katzenminze-Party', 'Gib deinem Kätzchen Katzenminze.', () => S.pet && S.pet.nips >= 1],
  ['apet16', '🙄', 'Mäkelig', 'Dein Kätzchen hat 5-mal Futter verschmäht.', () => S.pet && S.pet.refused >= 5],
  ['apet17', '🥒', 'Gurken-Panik', 'Erschrecke dein Kätzchen mit einer Gurke. Gemein!', () => S.pet && S.pet.cukes >= 1, true],
  ['apet18', '🏰', 'Traumzimmer', 'Erreiche 50 Gemütlichkeit im Katzenzimmer.', () => S.pet && petComfy() >= 50]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

const CSS_PET_TOYS = `
.cz-acts{grid-template-columns:repeat(4,1fr)!important;gap:8px!important}
.cz-act{padding:10px 4px!important;font-size:.78rem!important}
.cz-act span{font-size:1.5rem!important}
.cz-head .cz-coin{padding:6px 12px;border-radius:999px;background:#fff;box-shadow:0 4px 12px rgba(150,90,50,.14);font-weight:800;color:#b07a1e;white-space:nowrap}
.cz-comfy{margin-left:auto;text-align:right;font-size:.8rem;color:#a07a5e;font-weight:700}
.cz-catwrap{position:absolute;inset:0;z-index:2;pointer-events:none}
.cz-catwrap .cz-catbox{pointer-events:auto}
.cz-catbox.loaf{bottom:3%}
.cz-boxfront{position:absolute;left:-8%;bottom:-2%;width:116%;height:38%;filter:drop-shadow(0 4px 6px rgba(90,58,36,.25))}
.cz-catbox.inbox svg.cz-cat{transform:translateY(12%)}
.cz-catbox.blehbob svg.cz-cat{animation:czbob .5s ease-in-out 2}
@keyframes czbob{0%,100%{transform:none}50%{transform:translateY(-2%) rotate(-2deg)}}
.cz-tongue{transform-box:fill-box;transform-origin:50% 0;animation:cztongue .18s ease-in-out infinite alternate}
@keyframes cztongue{from{transform:scaleY(.92)}to{transform:scaleY(1.1)}}
.cz-catbox.goofy{animation:czgoofy 1.6s ease-in-out infinite}
@keyframes czgoofy{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(7deg) translateY(-2%)}}
.cz-catbox.tz.swat{animation:czswat .8s ease-in-out 4}
@keyframes czswat{0%,100%{transform:none}35%{transform:translateY(-16%) rotate(-6deg) scale(1.02,.98)}60%{transform:translateY(-8%) rotate(5deg)}}
.cz-catbox.tz.hunt{animation:czhunt 3s ease-in-out forwards}
@keyframes czhunt{0%{transform:none}30%{transform:scale(1.06,.88)}38%{transform:scale(1.04,.9) translateX(-1%)}46%{transform:scale(1.06,.88) translateX(1%)}62%{transform:translate(30%,-14%) rotate(10deg)}78%{transform:translate(40%,0)}100%{transform:none}}
.cz-catbox.tz.zoom{animation:czzoom 3.6s ease-in-out forwards}
@keyframes czzoom{0%{transform:none}15%{transform:translateX(-60%)}16%{transform:translateX(-60%) scaleX(-1)}35%{transform:translateX(70%) scaleX(-1)}36%{transform:translateX(70%)}55%{transform:translateX(-40%) translateY(-10%)}56%{transform:translateX(-40%) translateY(-10%) scaleX(-1)}75%{transform:translateX(50%) scaleX(-1)}76%{transform:translateX(50%)}100%{transform:none}}
.cz-catbox.tz.chase{animation:czchase 3s ease-in-out forwards}
@keyframes czchase{0%{transform:none}40%{transform:translateX(-45%)}41%{transform:translateX(-45%) scaleX(-1)}80%{transform:translateX(20%) scaleX(-1)}81%{transform:translateX(20%)}100%{transform:none}}
.cz-catbox.tz.kick{animation:czkick .22s ease-in-out 12}
@keyframes czkick{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg) translateY(-2%)}}
.cz-catbox.tz.roll{animation:czroll 2s ease-in-out}
@keyframes czroll{0%{transform:none}50%{transform:rotate(-24deg) translateY(4%)}100%{transform:none}}
.cz-catbox.tz.sneak{transform:none}
.cz-catbox.tz.leap{animation:czleap 1.8s cubic-bezier(.2,.9,.3,1) forwards}
@keyframes czleap{0%{transform:none}20%{transform:translate(18%,-55%) rotate(14deg) scale(1.08)}45%{transform:translate(34%,-8%) rotate(4deg)}100%{transform:translate(10%,0)}}
.cz-toy{position:absolute;pointer-events:none;font-size:clamp(26px,6vw,44px);z-index:3}
.cz-toy.t-fall{left:16%;top:30%;animation:czfall 1.6s ease-in forwards}
@keyframes czfall{0%{transform:none}100%{transform:translate(20px,180px) rotate(200deg);opacity:.2}}
.cz-toy.still{left:62%;bottom:8%;animation:czpop2 .3s ease-out}
.cz-toy.t-feather{left:50%;top:18%;transform-origin:50% -60%;animation:czfeather .8s ease-in-out infinite alternate}
.cz-toy.t-feather .stick{position:absolute;left:50%;bottom:100%;width:3px;height:120px;background:#8a5a3a;border-radius:2px}
@keyframes czfeather{from{transform:translateX(-80%) rotate(-30deg)}to{transform:translateX(60%) rotate(30deg)}}
.cz-toy.t-mouse{bottom:4%;animation:czmouse 3s ease-in-out forwards}
@keyframes czmouse{0%{left:95%}55%{left:72%}62%{left:74%}100%{left:105%}}
.cz-toy.t-laser{inset:0}
.cz-toy.t-laser i{position:absolute;width:14px;height:14px;border-radius:50%;background:#ff2a2a;box-shadow:0 0 12px 4px rgba(255,40,40,.7);animation:czlaser 3.6s linear forwards}
@keyframes czlaser{0%{left:50%;top:88%}15%{left:14%;top:84%}35%{left:86%;top:92%}55%{left:28%;top:78%}75%{left:80%;top:86%}100%{left:52%;top:90%}}
.cz-toy.t-bell{bottom:5%;animation:czbell 3s ease-in-out forwards}
.cz-toy.t-bell span{display:inline-block;animation:czspin .5s linear infinite}
@keyframes czbell{0%{left:60%}40%{left:12%}80%{left:58%}100%{left:66%}}
@keyframes czspin{to{transform:rotate(360deg)}}
.cz-toy.t-plush{left:44%;bottom:6%;animation:czkick .22s ease-in-out 12}
.cz-toy.t-catnip{inset:0}
.cz-toy.t-catnip span{position:absolute;bottom:10%;animation:czfloat 2s ease-out forwards}
.cz-toy.t-catnip span:nth-child(1){left:38%}.cz-toy.t-catnip span:nth-child(2){left:55%;animation-delay:.3s}.cz-toy.t-catnip span:nth-child(3){left:47%;animation-delay:.6s}.cz-toy.t-catnip span:nth-child(4){left:62%;animation-delay:.9s}
.cz-toy.t-cuke{left:26%;bottom:4%;animation:czpop2 .3s ease-out}
.cz-toy.t-cuke span{display:inline-block;transform:rotate(-70deg)}
.cz-dish.refuse{animation:czrefuse 2.6s ease-in-out forwards}
@keyframes czrefuse{0%{transform:scale(.4)}12%{transform:scale(1)}70%{transform:none;opacity:1}100%{transform:translateX(60px) rotate(30deg);opacity:0}}
.cz-shead{display:flex;align-items:center;gap:10px}
.cz-shead b{flex:1;font-size:1.1rem;text-align:left}
.cz-coin{padding:5px 11px;border-radius:999px;background:#fff;font-weight:800;color:#b07a1e;font-size:.9rem}
.cz-x{width:34px;height:34px;border:0;border-radius:50%;background:#fff;font-size:1rem;cursor:pointer}
.cz-sheetbox.shop{max-height:82vh;overflow-y:auto;-webkit-overflow-scrolling:touch}
.cz-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:16px;background:#f3dfcc}
.cz-tabs button{border:0;padding:9px;border-radius:12px;background:none;font-weight:800;cursor:pointer}
.cz-tabs button.on{background:#fff;box-shadow:0 3px 8px rgba(150,90,50,.15)}
.cz-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none}
.cz-chips::-webkit-scrollbar{display:none}
.cz-chips button{flex:0 0 auto;border:0;padding:8px 12px;border-radius:999px;background:#fff;font-weight:700;font-size:.85rem;cursor:pointer;box-shadow:0 2px 0 #efd6bf}
.cz-chips button.on{background:#f28bab;color:#fff!important}
.cz-sub{font-weight:800;font-size:.9rem;margin-top:4px}
.cz-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.cz-item{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:12px 8px 10px;border:0;border-radius:18px;background:#fff;box-shadow:0 4px 0 #efd6bf;cursor:pointer;text-align:center}
.cz-item.on{box-shadow:0 0 0 3px #8cc9a6,0 4px 0 #efd6bf}
.cz-item>span{font-size:2rem;line-height:1.1}
.cz-item b{font-size:.85rem;line-height:1.2}
.cz-item small{font-size:.72rem;color:#a07a5e;line-height:1.25}
.cz-item em{margin-top:4px;font-style:normal;font-weight:800;font-size:.8rem;padding:4px 10px;border-radius:999px;background:#fff0dc;color:#c0705a}
.cz-item em.on{background:#e4f4ea;color:#4f9d7b}
.cz-item em.use{background:#eef3ff;color:#5b7fc0}
.cz-item em.no{opacity:.55}
.cz-item em.pend{background:#f28bab;color:#fff;animation:czlow 1s ease-in-out infinite}
.cz-item .tag,.cz-food .tag{display:inline-block;font-style:normal;font-size:.7rem;font-weight:800;padding:2px 8px;border-radius:999px;margin:2px 0}
.tag.love{background:#ffe3ec;color:#d0567c}
.tag.meh{background:#eef0e4;color:#7a8a4a}
.cz-foods{display:grid;gap:8px}
.cz-food .tag{margin-left:6px}
`;

/* ================================================================
   KATZENZIMMER 3.0: Familie, Babys, Persönlichkeit, Tricks, Träume,
   Jahreszeiten, Adventskalender und das 2,5D-Zimmer
   ================================================================ */
const PET_PERS = {
  cuddly: { name: 'Verschmust', icon: '🥰', desc: 'Liebt Streicheleinheiten über alles und schnurrt ständig.' },
  cheeky: { name: 'Frech', icon: '😼', desc: 'Macht viel Quatsch, streckt gern die Zunge raus und ist wählerisch.' },
  lazy: { name: 'Faul', icon: '😴', desc: 'Wird langsamer müde, liegt aber am liebsten als Brotlaib herum.' },
  foodie: { name: 'Verfressen', icon: '🍗', desc: 'Hat schnell wieder Hunger, freut sich aber riesig über jedes Essen.' },
  playful: { name: 'Verspielt', icon: '🧶', desc: 'Langweilt sich schnell, lernt Tricks aber besonders flott.' }
};
const PET_TRICKS = [
  { id: 'paw', name: 'Pfötchen', icon: '🐾', lvl: 0, ms: 1700 },
  { id: 'situp', name: 'Männchen', icon: '🙆', lvl: 2, ms: 1900 },
  { id: 'wave', name: 'Winken', icon: '👋', lvl: 4, ms: 2000 },
  { id: 'roll', name: 'Rolle', icon: '🔄', lvl: 6, ms: 1500 },
  { id: 'five', name: 'High-Five', icon: '✋', lvl: 8, ms: 1700 },
  { id: 'dead', name: 'Peng! (Tot stellen)', icon: '💥', lvl: 10, ms: 2600 },
  { id: 'spin', name: 'Pirouette', icon: '💫', lvl: 12, ms: 1700 }
];
const PET_TRICK = {};
PET_TRICKS.forEach(t => { PET_TRICK[t.id] = t; });
const PET_FAMILY_MAX = 4;
const PET_ADOPT_COST = [0, 120, 250, 400];
const HEX6 = /^#[0-9a-f]{6}$/i;

/* ---------- Aussehen (Rasse oder eigenes, vererbtes Aussehen) ---------- */
function petLookLoad(o) {
  if (!o || typeof o !== 'object') return null;
  const k = ['base', 'light', 'mid', 'dark', 'nose', 'eye', 'eye2'];
  if (!k.every(x => typeof o[x] === 'string' && HEX6.test(o[x]))) return null;
  if (!['tabby', 'calico', 'points', 'tux', 'none'].includes(o.pat)) return null;
  const l = { id: 'mix', name: typeof o.name === 'string' ? o.name.slice(0, 30) : 'Mischling', pat: o.pat, odd: !!o.odd };
  k.forEach(x => { l[x] = o[x].toLowerCase(); });
  return l;
}
function petLookOf(p) {
  const l = p.look || PET_BREED[p.breed] || PET_BREEDS[0];
  if (l.isDark === undefined) l.isDark = petLum(l.base) < 0.3;
  return l;
}
function hexMix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1);
}
function petMixLook(A, B) {
  const a = petLookOf(A), b = petLookOf(B);
  const P = Math.random() < 0.5 ? a : b, Q = P === a ? b : a;
  const r = Math.random();
  let pat = r < 0.45 ? a.pat : r < 0.9 ? b.pat : pick(['tabby', 'none', 'calico', 'points', 'tux']);
  const t = Math.random() < 0.55 ? rnd(0.25, 0.5) : 0;
  const L = { id: 'mix', pat: pat, odd: Math.random() < 0.1 || (a.odd && b.odd) };
  ['base', 'light', 'mid', 'dark'].forEach(k => { L[k] = t ? hexMix(P[k], Q[k], t) : P[k]; });
  const E = Math.random() < 0.7 ? Q : P;
  L.eye = E.eye; L.eye2 = E.eye2; L.nose = P.nose;
  // Muster brauchen passende Grundfarben
  if (pat === 'calico' && petLum(L.base) < 0.7) { const c = PET_BREED.calico; ['base', 'light', 'mid', 'dark'].forEach(k => { L[k] = hexMix(c[k], L[k], 0.15); }); }
  if (pat === 'tux' && petLum(L.base) > 0.35) { const c = PET_BREED.tux; ['base', 'mid', 'dark'].forEach(k => { L[k] = hexMix(c[k], L[k], 0.2); }); L.light = '#f7f5f2'; }
  if (pat === 'points') { if (petLum(L.base) < 0.6) { const c = PET_BREED.siam; L.base = c.base; L.light = c.light; L.mid = c.mid; } L.dark = petLum(L.dark) > 0.4 ? PET_BREED.siam.dark : L.dark; }
  const tone = petLum(L.base) < 0.3 ? 'dunkles' : petLum(L.base) > 0.8 ? 'helles' : 'buntes';
  L.name = { tabby: 'Getigertes', calico: 'Glücks-', points: 'Maskiertes', tux: 'Frack-', none: tone.charAt(0).toUpperCase() + tone.slice(1) }[pat] + (pat === 'calico' || pat === 'tux' ? 'Mischlingskätzchen' : ' Mischlingskätzchen');
  L.isDark = petLum(L.base) < 0.3;
  return L;
}

/* ---------- Mehrere Katzen ---------- */
function petAll() { return S.pet ? [S.pet].concat(S.pets2 || []) : []; }
function petSwitch(i) {
  const o = S.pets2[i];
  if (!o || !S.pet) return;
  S.pets2[i] = S.pet;
  S.pet = o;
  cz.pose = 'sit'; cz.face = null; cz.goofyUntil = 0; cz.brush = false; cz.spot = 'rug'; cz.sleepPose = null;
  if (cz.play) petPlayEnd();
  cz.sig = '';
  czRender(true);
  czSheet('');
  setTimeout(() => czSay(czGreeting()), 400);
  sfx('tick');
  save();
}
function petAdoptCost() { return PET_ADOPT_COST[Math.min(PET_ADOPT_COST.length - 1, petAll().length)] || 400; }
function petCanBreed(i) {
  const a = S.pet, b = S.pets2[i];
  if (!a || !b) return 'Keine zweite Katze.';
  if (petAll().length >= PET_FAMILY_MAX) return 'Euer Zuhause ist voll (höchstens ' + PET_FAMILY_MAX + ' Katzen).';
  if (petAgeDays(a) < 2 || petAgeDays(b) < 2) return 'Beide müssen mindestens Jungkatzen sein.';
  if (a.lvl < 3 || b.lvl < 3) return 'Beide brauchen Freundschaftsstufe 3.';
  if (petMood(a) < 65 || petMood(b) < 65) return 'Beide müssen glücklich sein (Laune-Durchschnitt ab 65 %).';
  if (a.sleep || b.sleep) return 'Eine der beiden schläft gerade.';
  const left = H().cuddleAt + 2 * 86400000 - petNow();
  if (left > 0) return 'Noch ' + Math.ceil(left / 3600000) + ' Std. warten – das letzte Baby ist noch ganz frisch.';
  return '';
}
function petBreed(i) {
  const why = petCanBreed(i);
  if (why) { czToast(why); return; }
  const a = S.pet, b = S.pets2[i];
  cz.baby = { look: petMixLook(a, b), pers: Math.random() < 0.8 ? (Math.random() < 0.5 ? a.pers : b.pers) : pick(Object.keys(PET_PERS)), parents: [a.name, b.name] };
  czSheet('');
  czFace('happy', 3000);
  czHearts(16);
  czSay(a.name + ' und ' + b.name + ' kuscheln ganz doll … 💞', 2600);
  sfx('rare');
  setTimeout(() => { cz.view = 'baby'; czBabyView(); }, 2400);
}
function czBabyView() {
  const B = cz.baby;
  if (!B) return;
  cz.main.innerHTML = '<div class="cz-wrap adopt"><header class="cz-head"><div class="cz-title"><b>Ein Baby! 🍼</b><small>' + esc(B.parents[0]) + ' & ' + esc(B.parents[1]) + ' haben Nachwuchs bekommen</small></div></header>' +
    '<div class="cz-adoptcat baby">' + petCatSVG(B.look, { mood: 'happy', age: 0.05, acc: {} }) + '<div class="cz-sparkles"><i>✨</i><i>💕</i><i>✨</i><i>💖</i></div></div>' +
    '<div class="cz-panel"><div class="cz-babyinfo"><b>' + esc(B.look.name) + '</b><span>' + PET_PERS[B.pers].icon + ' ' + PET_PERS[B.pers].name + '</span><small>' + esc(PET_PERS[B.pers].desc) + '</small></div>' +
    '<label class="cz-namel">Wie soll das Baby heißen?<input id="cz-name" maxlength="18" placeholder="z. B. Bohne, Tofu, Keks …"></label>' +
    '<button class="cz-big" data-cz="babyok">🍼 Willkommen in der Familie!</button></div></div>';
}
function petBabyConfirm() {
  const B = cz.baby;
  if (!B) return;
  const nm = (document.getElementById('cz-name').value || '').trim().slice(0, 18) || pick(['Bohne', 'Tofu', 'Keks', 'Muffin', 'Pünktchen', 'Mini']);
  const now = petNow();
  const kid = { name: nm, breed: 'mix', born: now, last: now, h: 85, f: 90, e: 90, c: 95, sleep: false, xp: 0, lvl: 0, wish: null, nextWish: now + PET_HOUR, log: [], streak: 0, careDay: '', fed: 0, pets: 0, plays: 0, baths: 0, wishes: 0 };
  petEnsure(kid, { look: B.look, pers: B.pers, parents: B.parents }, H());
  kid.log.unshift([now, '🍼 ' + nm + ' ist auf die Welt gekommen. Mama und Papa: ' + B.parents.join(' & ') + '.']);
  S.pets2.push(S.pet);
  S.pet = kid;
  H().cuddleAt = now; H().babies++;
  cz.baby = null; cz.view = 'room'; cz.sig = '';
  czRender(true);
  setTimeout(() => czSay('Miu! 🍼', 2400), 300);
  checkAch(); afterChange(); save();
}
function petAdoptExtra() {
  if (petAll().length >= PET_FAMILY_MAX) { czToast('Euer Zuhause ist voll (höchstens ' + PET_FAMILY_MAX + ' Katzen).'); return; }
  cz.view = 'adopt2';
  czSheet('');
  czAdoptView();
}

/* ---------- Tricks ---------- */
function petTrickAvail(p, t) { return p.lvl >= t.lvl; }
function petTrick(id, treat) {
  const p = S.pet, t = PET_TRICK[id];
  if (!p || !t || cz.busy) return;
  if (p.sleep) { czSay('Zzz …'); return; }
  if (!petTrickAvail(p, t)) { czToast('🔒 Ab Freundschaftsstufe ' + t.lvl); return; }
  if (p.e < 8) { czSay('Ich bin zu müde für Kunststücke …'); return; }
  if (treat && S.coins < 3) { czToast('🪙 Ein Leckerli kostet 3 Katzentaler.'); return; }
  if (treat) S.coins -= 3;
  czSheet('');
  cz.pose = 'sit';
  const sk = p.tricks[id] || 0, learned = sk >= 100;
  const chance = learned ? 1 : 0.15 + sk / 100 * 0.8 + (treat ? 0.15 : 0);
  const ok = Math.random() < chance;
  petGain('e', -2);
  petCared();
  if (!learned) {
    const pm = p.pers === 'playful' ? 1.35 : p.pers === 'lazy' ? 0.7 : 1;
    const mm = petMood(p) >= 70 ? 1.2 : petMood(p) < 40 ? 0.6 : 1;
    p.tricks[id] = Math.min(100, sk + (9 + (treat ? 7 : 0) + (ok ? 5 : 0)) * pm * mm);
  }
  if (ok) {
    cz.busy = 'trick-' + id + (id === 'dead' ? ' eyesclosed' : '');
    if (id === 'dead') { czFace('bleh', t.ms); czToyFx('t-bang', '<span>💥</span>', 900); czSay('Peng!', 900); }
    if (id === 'five') setTimeout(() => czToyFx('t-five', '<span>✋</span>', 900), 500);
    czCatUpdate(true);
    sfx('hop');
    setTimeout(() => {
      cz.busy = ''; czCatUpdate(true);
      petFx('heart');
      p.tricksDone++;
      petTask('trick');
      petGain('f', learned ? 4 : 6);
      if ((p.petXpHour || 0) < 25) { petXp(learned ? 1 : 3); p.petXpHour = (p.petXpHour || 0) + 1; }
      if (!learned && p.tricks[id] >= 100) {
        const c = addCoins(15);
        petXp(10);
        petLog('🎓 ' + p.name + ' kann jetzt „' + t.name + '“!');
        czToast('🎓 ' + p.name + ' hat „' + t.name + '“ gelernt! +' + c + ' 🪙');
        czJingle();
      } else czSay(pick(learned ? ['Ta-daa!', 'Hab ich gut gemacht, oder?', '*verbeugt sich*'] : ['Hab ich das richtig gemacht?', 'So?', 'Ooh, das klappt ja!']));
      if (treat) czFace('happy', 1500);
      petWishDone('trick');
      save(); czRender(false);
    }, t.ms);
  } else {
    const r = Math.random();
    if (r < 0.3) { czFace('goofy', 1800); czSay(pick(['… Was?', '*legt den Kopf schief*', 'Hä?'])); czToyFx('t-q', '<span>❓</span>', 1400); }
    else if (r < 0.5) petBleh(false);
    else if (r < 0.7) { czPose('loaf', 6); czSay(pick(['*legt sich einfach hin*', 'Nö. Ich bin jetzt ein Brot.'])); }
    else { czFace('ok', 1500); czSay(pick(['*leckt sich lieber die Pfote*', '*schaut aus dem Fenster*', 'Fast!'])); }
    if (treat) setTimeout(() => czSay('*mampft trotzdem das Leckerli*'), 1400);
    save(); czRender(false);
  }
}
function czTrickSheet() {
  const p = S.pet;
  let h = '<div class="cz-sheetbox shop">' + czSheetHead('🎓 Tricks beibringen') + '<div class="cz-tricks">';
  h += PET_TRICKS.map(t => {
    const av = petTrickAvail(p, t), sk = Math.floor(p.tricks[t.id] || 0), done = sk >= 100;
    return '<div class="cz-trick' + (av ? '' : ' lock') + (done ? ' done' : '') + '"><span class="ti">' + (av ? t.icon : '🔒') + '</span><div class="tm"><b>' + t.name + '</b>' +
      (av ? '<div class="cz-bar"><i style="width:' + sk + '%;background:' + (done ? '#8cc9a6' : '#f2c46a') + '"></i></div><small>' + (done ? 'Kann sie perfekt!' : 'Übung ' + sk + ' %') + '</small>' : '<small>Ab Freundschaftsstufe ' + t.lvl + '</small>') + '</div>' +
      (av ? (done ? '<button class="cz-tb go" data-cz="trick" data-id="' + t.id + '">Vorführen</button>' :
        '<div class="cz-tbs"><button class="cz-tb" data-cz="trick" data-id="' + t.id + '">Üben</button><button class="cz-tb treat" data-cz="tricktreat" data-id="' + t.id + '">🍪 3</button></div>') : '') + '</div>';
  }).join('');
  czSheet(h + '</div><div class="cz-tip">' + PET_PERS[p.pers].icon + ' ' + esc(p.name) + ' ist ' + PET_PERS[p.pers].name.toLowerCase() + (p.pers === 'playful' ? ' und lernt besonders schnell.' : p.pers === 'lazy' ? ' und braucht etwas mehr Geduld.' : '.') + ' Mit Leckerli klappt es öfter, und gute Laune hilft beim Lernen.</div></div>');
}

/* ---------- Familie ---------- */
function czMiniFace(p) {
  const l = petLookOf(p);
  const sec = l.pat === 'calico' ? '#d98a44' : l.pat === 'tux' ? l.light : l.pat === 'points' ? l.dark : l.mid;
  return '<i class="cz-mini" style="background:radial-gradient(circle at 30% 30%,' + l.light + ' 0 18%,transparent 19%),linear-gradient(135deg,' + l.base + ' 55%,' + sec + ' 55%)"></i>';
}
function czFamilySheet() {
  const all = petAll();
  let h = '<div class="cz-sheetbox shop">' + czSheetHead('🐾 Familie') + '<div class="cz-fam">';
  all.forEach((p, k) => {
    const m = Math.round(petMood(p)), active = k === 0;
    h += '<div class="cz-famcat' + (active ? ' on' : '') + '">' + czMiniFace(p) + '<div class="fm"><b>' + esc(p.name) + '</b><small>' + PET_PERS[p.pers].icon + ' ' + PET_PERS[p.pers].name + ' · ' + petStage(p) + ' · 💕 ' + p.lvl + '</small>' +
      '<div class="cz-bar mini"><i style="width:' + m + '%;background:' + (m >= 70 ? '#8cc9a6' : m >= 40 ? '#f2c46a' : '#f28b8b') + '"></i></div>' + (p.parents.length ? '<small>Kind von ' + esc(p.parents.join(' & ')) + '</small>' : '') + '</div>' +
      (active ? '<em>Ausgewählt</em>' : '<div class="cz-tbs"><button class="cz-tb go" data-cz="switch" data-i="' + (k - 1) + '">Zu ' + esc(p.name) + '</button><button class="cz-tb" data-cz="breed" data-i="' + (k - 1) + '">💞</button></div>') + '</div>';
  });
  h += '</div>';
  if (all.length < PET_FAMILY_MAX) h += '<button class="cz-big soft" data-cz="adopt2">🏡 Noch ein Kätzchen adoptieren · 🪙 ' + petAdoptCost() + '</button>';
  else h += '<div class="cz-tip">Euer Zuhause ist voll – ' + PET_FAMILY_MAX + ' Katzen sind ein ganz schönes Gewusel!</div>';
  h += '<div class="cz-tip">💞 Wenn zwei Katzen Freundschaftsstufe 3 haben und glücklich sind, können sie ein Baby bekommen – mit einer Mischung aus Mamas und Papas Fell und Augen. Jede Katze im Haus gibt +5 % Fische.</div>';
  h += '<button class="cz-link" data-cz="rename">✏️ ' + esc(S.pet.name) + ' umbenennen</button>';
  czSheet(h + '</div>');
}

/* ---------- Jahreszeiten, Weihnachtsbaum & Adventskalender ---------- */
function czEaster(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
function czSeason() {
  if (cz.forceSeason) return cz.forceSeason;
  const t = new Date(), m = t.getMonth(), d = t.getDate();
  if ((m === 11) || (m === 0 && d <= 6)) return 'xmas';
  if ((m === 9 && d >= 15) || (m === 10 && d <= 2)) return 'halloween';
  const e = czEaster(t.getFullYear()), diff = (t - e) / 86400000;
  if (diff > -8 && diff < 8) return 'easter';
  if (m <= 1 || (m === 10 && d >= 15)) return 'winter';
  if (m <= 4) return 'spring';
  if (m <= 7) return 'summer';
  return 'autumn';
}
const ORN_SPOTS = [[-30, -40, '#d9363e'], [24, -30, '#f2c14e'], [-10, -70, '#5b8fd6'], [36, -2, '#f28bab'], [-44, 4, '#8cc46a'], [8, -12, '#c8b4ec'], [-20, 30, '#f2c14e'], [30, 34, '#d9363e'], [0, -100, '#f28bab'], [-38, -20, '#5b8fd6'], [16, 56, '#8cc46a'], [-6, 14, '#ff9a5c'], [44, -52, '#fff'], [-50, 46, '#d9363e']];
function roomSeasonBack(season) {
  const h = H();
  if (!h.deco) return '';
  if (season === 'xmas') {
    let s = '<g data-cz="xtree" class="cz-hit"><ellipse cx="724" cy="560" rx="90" ry="14" fill="#3a2216" opacity=".22"/>';
    s += '<rect x="700" y="520" width="48" height="36" rx="6" fill="#b8562e"/><rect x="700" y="520" width="48" height="8" fill="#d06a3e"/><rect x="718" y="500" width="12" height="24" fill="#6b4229"/>';
    [[0, 96, 504], [30, 82, 452], [60, 66, 402], [92, 48, 356], [120, 30, 316]].forEach((l, k) => {
      s += '<path d="M' + (724 - l[1]) + ' ' + l[2] + 'Q724 ' + (l[2] + 14) + ' ' + (724 + l[1]) + ' ' + l[2] + 'L724 ' + (l[2] - 96 + k * 6) + 'Z" fill="' + ['#2f6b46', '#357a50', '#3b8558', '#41905f', '#479a66'][k] + '"/>';
      s += '<path d="M' + (724 - l[1] + 8) + ' ' + (l[2] - 4) + 'Q724 ' + (l[2] + 8) + ' ' + (724 + l[1] - 8) + ' ' + (l[2] - 4) + '" stroke="#5fb07a" stroke-width="3" fill="none" opacity=".5"/>';
    });
    // Lichterkette am Baum
    s += '<path d="M650 470Q724 500 790 452M666 420Q724 444 776 404M680 372Q724 392 762 358" stroke="#7a5a3a" stroke-width="1.5" fill="none" opacity=".6"/>';
    [[660, 476], [690, 486], [724, 490], [760, 478], [678, 426], [708, 436], [744, 428], [770, 412], [692, 378], [724, 386], [754, 368]].forEach((p, k) => {
      s += '<circle class="cz-bulb" style="animation-delay:-' + (k * 0.37).toFixed(2) + 's" cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="' + ['#ffe08a', '#ffb3c1', '#bfe3ff'][k % 3] + '"/>';
    });
    h.orn.forEach(i => { const o = ORN_SPOTS[i]; s += '<g transform="translate(' + (724 + o[0]) + ' ' + (440 + o[1]) + ')"><path d="M0-12v4" stroke="#c9a24e" stroke-width="2"/><circle r="9" fill="' + o[2] + '"/><circle cx="-3" cy="-3" r="3" fill="#fff" opacity=".7"/></g>'; });
    if (h.orn.length >= 12) s += '<path class="cz-star" d="M724 196l8 16 18 2-13 12 4 18-17-9-17 9 4-18-13-12 18-2Z" fill="#ffd84a" stroke="#e0a82e" stroke-width="2"/>';
    else s += '<path d="M724 212l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z" fill="#c9b38a" opacity=".5"/>';
    s += '</g>';
    // Geschenke = Adventskalender
    s += '<g data-cz="advent" class="cz-hit cz-gifts"><rect x="770" y="526" width="44" height="34" rx="4" fill="#d9363e"/><rect x="788" y="526" width="8" height="34" fill="#f2c14e"/><path d="M780 526q12-16 12 0q0-16 12 0" stroke="#f2c14e" stroke-width="4" fill="none"/>' +
      '<rect x="640" y="534" width="40" height="28" rx="4" fill="#5b8fd6"/><rect x="656" y="534" width="8" height="28" fill="#fff"/><rect x="816" y="540" width="30" height="22" rx="3" fill="#8cc46a"/><rect x="828" y="540" width="6" height="22" fill="#fff"/>' +
      (czAdventOpenable().length ? '<circle class="cz-pulse" cx="810" cy="520" r="11" fill="#f28bab"/><text x="810" y="525" text-anchor="middle" font-size="14" font-weight="800" fill="#fff" font-family="sans-serif">' + czAdventOpenable().length + '</text>' : '') + '</g>';
    // Strümpfe am Regal
    s += '<g transform="translate(120 290)"><path d="M0 0h18v26l10 8q4 10-8 10l-16-6Z" fill="#d9363e"/><rect x="-2" y="-4" width="22" height="9" rx="3" fill="#fff"/></g><g transform="translate(240 290)"><path d="M0 0h18v26l10 8q4 10-8 10l-16-6Z" fill="#2f7d4a"/><rect x="-2" y="-4" width="22" height="9" rx="3" fill="#fff"/></g>';
    return s;
  }
  if (season === 'halloween') {
    const jack = (x, y, sc) => '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><ellipse cx="0" cy="0" rx="34" ry="28" fill="#f08a2c"/><path d="M-14-26q-4 26 0 52M14-26q4 26 0 52" stroke="#c2621a" stroke-width="3" fill="none"/><rect x="-4" y="-36" width="8" height="12" rx="3" fill="#5e8a3a"/>' +
      '<path class="cz-glowface" d="M-18-6l8-8 6 8ZM18-6l-8-8-6 8ZM-20 8q20 16 40 0l-6 4-4-4-6 6-4-6-6 6-4-6-6 4Z" fill="#ffe27a"/></g>';
    return jack(724, 530, 1) + jack(800, 540, 0.7) + '<path d="M0 0L120 0M0 0L0 120M0 0L100 80M0 0L60 110M30 0Q20 20 0 30M70 0Q50 40 0 70M100 0Q80 60 0 100" stroke="#fff" stroke-width="1.5" opacity=".55" fill="none"/>';
  }
  if (season === 'easter') {
    let s = '<g transform="translate(724 540)"><path d="M-50-10h100l-10 30h-80Z" fill="#c9965a"/><path d="M-46-10q46-60 92 0" stroke="#a87a44" stroke-width="5" fill="none"/>';
    [['#f6b6c2', -26], ['#a6cdee', 0], ['#f6e39a', 24], ['#b9e0a5', -12], ['#c8b4ec', 12]].forEach((e, k) => { s += '<ellipse cx="' + e[1] + '" cy="' + (k < 3 ? -16 : -26) + '" rx="12" ry="15" fill="' + e[0] + '"/><path d="M' + (e[1] - 10) + ' ' + (k < 3 ? -16 : -26) + 'h20" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 3" opacity=".8"/>'; });
    return s + '</g>';
  }
  return '';
}
function czAdventOk() { return czSeason() === 'xmas' || cz.forceSeason === 'xmas'; }
function czAdventOpenable() {
  if (!czAdventOk()) return [];
  const h = H(), t = new Date(), y = t.getMonth() === 0 ? t.getFullYear() - 1 : t.getFullYear();
  if (h.advent.y !== y) { h.advent = { y: y, open: {} }; }
  const max = t.getMonth() === 11 ? Math.min(24, t.getDate()) : 24;
  const out = [];
  for (let d = 1; d <= max; d++) if (!h.advent.open[d]) out.push(d);
  return out;
}
const ADVENT_GIFTS = { 6: { acc: 'hat:santa', txt: 'eine Weihnachtsmütze (Nikolaus!)' }, 13: { acc: 'neck:xscarf', txt: 'einen Winterschal' }, 24: { acc: 'hat:antlers', txt: 'ein Rentiergeweih + 100 Taler', coins: 100 } };
function petAdventOpen(d) {
  const h = H();
  if (!czAdventOpenable().includes(d)) return;
  h.advent.open[d] = 1;
  const g = ADVENT_GIFTS[d];
  let txt;
  if (g) { h.accOwned[g.acc] = 1; if (g.coins) addCoins(g.coins); txt = '🎁 Türchen ' + d + ': ' + g.txt + '!'; }
  else { const c = addCoins(10 + (d * 7) % 16); txt = '🎁 Türchen ' + d + ': +' + c + ' Katzentaler!'; }
  petLog(txt);
  czToast(txt);
  czJingle();
  czHearts(6);
  if (S.pet && !S.pet.sleep) { czFace('happy', 1800); czSay(pick(['Ein Geschenk! Darf ich mit dem Papier spielen?', 'Ooooh!', '*raschel raschel*'])); }
  czAdventSheet();
  cz.sig = ''; czRender(false);
  save();
}
function czAdventSheet() {
  const op = czAdventOpenable(), h = H();
  let s = '<div class="cz-sheetbox shop">' + czSheetHead('🎄 Adventskalender') + '<div class="cz-advent">';
  const order = [7, 15, 2, 20, 11, 24, 4, 18, 9, 13, 1, 22, 16, 6, 10, 19, 3, 23, 12, 8, 17, 5, 21, 14];
  order.forEach(d => {
    const opened = !!h.advent.open[d], can = op.includes(d);
    s += '<button class="cz-door' + (opened ? ' open' : '') + (can ? ' can' : '') + (d === 24 ? ' big' : '') + '" data-cz="door" data-id="' + d + '"' + (can ? '' : ' disabled') + '><span>' + (opened ? (ADVENT_GIFTS[d] ? '🎁' : '🪙') : d) + '</span></button>';
  });
  czSheet(s + '</div><div class="cz-tip">Jeden Tag ein Türchen! Verpasste Türchen kannst du nachholen. An Nikolaus, am 13. und an Heiligabend gibt es besondere Geschenke.</div></div>');
}
function petDecorate() {
  const h = H(), y = new Date().getFullYear();
  if (h.ornYear !== y && new Date().getMonth() === 11) { h.orn = []; h.ornYear = y; }
  if (h.orn.length >= 14) { czSay(pick(['Oh Tannenbaum … 🎶', 'Der schönste Baum der Welt!', '*starrt fasziniert auf die Kugeln*'])); if (S.pet && !S.pet.sleep) czFace('happy', 1600); return; }
  const free = ORN_SPOTS.map((x, i) => i).filter(i => !h.orn.includes(i));
  h.orn.push(free[0]);
  czJingle();
  if (h.orn.length === 12) { czToast('⭐ Der Baum ist fertig geschmückt! Der Stern leuchtet.'); petLog('🎄 Den Weihnachtsbaum fertig geschmückt.'); czHearts(10); }
  else if (S.pet && !S.pet.sleep && Math.random() < 0.3) czSay(pick(['Darf ich die Kugel runterschubsen?', 'Glitzer!', '*patscht nach der Kugel*']));
  cz.sig = ''; czRender(false);
  save();
}
const PET_ACC_SEASON = [
  { slot: 'hat', id: 'santa', name: 'Weihnachtsmütze', icon: '🎅', cost: 40, season: 'xmas' },
  { slot: 'hat', id: 'antlers', name: 'Rentiergeweih', icon: '🦌', cost: 60, season: 'xmas' },
  { slot: 'neck', id: 'xscarf', name: 'Winterschal', icon: '🧣', cost: 35, season: 'xmas' },
  { slot: 'hat', id: 'witch', name: 'Hexenhut', icon: '🧙', cost: 50, season: 'halloween' },
  { slot: 'neck', id: 'pumpkin', name: 'Kürbis-Fliege', icon: '🎃', cost: 30, season: 'halloween' },
  { slot: 'hat', id: 'bunny', name: 'Hasenohren', icon: '🐰', cost: 40, season: 'easter' }
];
PET_ACC_SEASON.forEach(a => PET_ACC.push(a));

/* ---------- Träume ---------- */
function czDreamHtml(p) {
  const fav = PET_FOOD.find(x => x.id === p.prefs.ff), toy = PET_TOY[p.prefs.ft];
  const items = [fav ? fav.icon : '🐟', '🦋', toy ? toy.icon : '🧶', '❤️', '🐭', czSeason() === 'xmas' ? '🎁' : '🌙'];
  return '<div class="cz-dream"><i class="d1"></i><i class="d2"></i><div class="cz-cloud">' + items.map((x, k) => '<span style="animation-delay:' + (k * 2.5) + 's">' + x + '</span>').join('') + '</div></div>';
}

/* ---------- Die anderen Katzen im Zimmer ---------- */
const OTHER_SLOTS = [
  { left: 3, bottom: 3, w: 24 },
  { left: 70, bottom: 2, w: 22 },
  { left: 52, bottom: 57, w: 14, sill: true }
];
function czOthersHtml(part) {
  const others = S.pets2 || [];
  const p = S.pet;
  let bedUsed = !!(p && p.sleep);
  const garden = czPlace() !== 'room';
  return others.map((o, i) => {
    if (garden && (o.sleep || part === 'bed')) return '';
    const inBed = o.sleep && !bedUsed;
    if ((part === 'bed') !== inBed) { if (inBed) bedUsed = true; return ''; }
    const l = petLookOf(o), age = petAgeVal(o);
    if (o.sleep && !bedUsed) { bedUsed = true; return '<div class="cz-catbox other sleep" data-cz="switch" data-i="' + i + '">' + petSleepSVG(l) + '<div class="cz-zzz"><i>z</i><i>z</i><i>Z</i></div></div>'; }
    const sl = czSlotsFor()[i % OTHER_SLOTS.length];
    const st = 'left:' + sl.left + '%;bottom:' + sl.bottom + '%;width:' + (sl.w * (0.8 + age * 0.2)) + '%';
    if (o.sleep) return '<div class="cz-catbox other" style="' + st + '" data-cz="switch" data-i="' + i + '">' + petSleepSVG(l) + '</div>';
    const m = petMood(o), mood = o.h < 30 ? 'hungry' : m >= 70 ? 'happy' : m < 35 ? 'sad' : 'ok';
    const loaf = ((o.born / 1000) | 0) % 2 === 0 || sl.sill;
    return '<div class="cz-catbox other" style="' + st + '" data-cz="switch" data-i="' + i + '"><div class="cz-name">' + esc(o.name) + '</div>' + (loaf ? petLoafSVG(l, { mood: mood, age: age, acc: czPartyAcc(o.acc) }) : petCatSVG(l, { mood: mood, age: age, acc: czPartyAcc(o.acc) })) + '</div>';
  }).join('') + (part !== 'bed' ? czVisitorHtml() : '');
}
function czHearts(n) {
  const box = document.getElementById('cz-fx');
  if (!box || reducedMotion()) return;
  for (let k = 0; k < n; k++) {
    const e = document.createElement('i');
    e.className = 'cz-p heart';
    e.textContent = pick(['💗', '💕', '💖', '✨']);
    e.style.left = rnd(25, 75) + '%';
    e.style.top = rnd(35, 70) + '%';
    e.style.setProperty('--dx', rnd(-60, 60) + 'px');
    e.style.animationDelay = (k * 0.08).toFixed(2) + 's';
    e.addEventListener('animationend', () => e.remove());
    box.appendChild(e);
  }
}

/* ---------- Das Zimmer in Ebenen (2,5D) ---------- */
function czRoomLayers() {
  const hr = czSkyHour(), r = petRoom(), season = czSeason();
  const night = hr < 6.5 || hr >= 21, dusk = (hr >= 18 && hr < 21) || (hr >= 6.5 && hr < 8);
  const sky = night ? ['#1d2350', '#3b3f7a'] : dusk ? ['#f6a77a', '#fbd8a6'] : (season === 'xmas' || season === 'winter') ? ['#a9c6e6', '#e6eef8'] : ['#8ccbf2', '#d6efff'];
  const wall = roomWall(r.wall), floor = roomFloor(r.floor);
  const defs = '<defs>' + wall.defs + floor.defs +
    '<linearGradient id="czs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient>' +
    '<radialGradient id="czl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe3a0" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="czlp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffb3d1" stop-opacity=".7"/><stop offset="1" stop-color="#ffb3d1" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="czr" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f3b8b0"/><stop offset=".7" stop-color="#eaa49e"/><stop offset="1" stop-color="#d98c88"/></radialGradient>' +
    '<linearGradient id="czaq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0f0"/><stop offset="1" stop-color="#4a9cc8"/></linearGradient>' +
    '<linearGradient id="czgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8862a"/></linearGradient>' +
    '<linearGradient id="czbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></linearGradient>' +
    '<filter id="czbl"><feGaussianBlur stdDeviation="8"/></filter><filter id="czbl2"><feGaussianBlur stdDeviation="14"/></filter></defs>';
  const open = '<svg class="cz-room" viewBox="0 0 1000 760" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">';
  // Hinten: Wand, Fenster, Deko
  let back = open + defs + wall.draw + roomWindow(r.win, sky, night, dusk, season) + roomLights(r.lights) + roomDeco(r.deco);
  if (r.deco !== 'mona') back += '<rect x="760" y="140" width="130" height="100" rx="8" fill="#8a5a3a"/><rect x="770" y="150" width="110" height="80" rx="4" fill="#f6e7d0"/><path d="M780 220l30-36 22 22 16-14 22 28z" fill="#9cc5a1"/><circle cx="855" cy="172" r="9" fill="#ffd27a"/>';
  back += czTrophyShelf() + '</svg>';
  // Mitte: Boden & Möbel
  const seasonOn = H().deco && (season === 'xmas' || season === 'halloween' || season === 'easter');
  let mid = open + defs + floor.draw;
  if (!night) mid += '<path d="M396 520L624 520L800 760L250 760Z" fill="url(#czbeam)" opacity="' + (dusk ? 0.5 : 0.8) + '"/>';
  mid += (seasonOn ? '' : roomPlant(r.plant)) + roomLamp(r.lamp) + roomRug(r.rug) + roomSeasonBack(season) + roomBed(r.bed) + roomTree(r.tree);
  const lit = H().litter;
  mid += '<g data-cz="litter" class="cz-hit"><ellipse cx="835" cy="672" rx="80" ry="10" fill="#3a2216" opacity=".18" filter="url(#czbl)"/><path d="M770 600h130l-12 70h-106z" fill="#8fb8d8"/><path d="M760 596h150v14H760z" fill="#a9cbe6"/><ellipse cx="835" cy="603" rx="66" ry="6" fill="#efe2c6"/>';
  for (let k = 0; k < lit; k++) mid += '<ellipse cx="' + (805 + k * 20) + '" cy="600" rx="8" ry="5" fill="#9a7650"/>';
  if (lit >= 2) mid += '<g class="cz-stink" stroke="#9aa86a" stroke-width="3" fill="none" opacity=".6"><path d="M810 580q-8-12 0-24t0-24"/><path d="M850 580q-8-12 0-24t0-24"/></g>';
  mid += '</g>' + roomBowl(r.bowl, S.pet ? S.pet.name : '') + '</svg>';
  // Licht & Schatten (über Wand und Boden, unter den Katzen)
  const dim = night || (S.pet && S.pet.sleep);
  let shade = open + defs;
  if (!night) shade += '<g class="cz-dust">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => '<circle style="animation-delay:-' + (k * 1.7).toFixed(1) + 's;animation-duration:' + (9 + k % 4) + 's" cx="' + (430 + (k * 47) % 260) + '" cy="' + (380 + (k * 61) % 300) + '" r="' + (1.5 + k % 3) + '" fill="#fff8e0"/>').join('') + '</g>';
  if (dim) shade += '<rect width="1000" height="760" fill="#2a2050" opacity="' + (night ? 0.32 : 0.18) + '"/><ellipse cx="885" cy="430" rx="240" ry="200" fill="url(#czl)" opacity=".85"/>' + (H().deco && season === 'xmas' ? '<ellipse cx="724" cy="420" rx="160" ry="150" fill="url(#czl)" opacity=".6"/>' : '');
  else if (dusk) shade += '<rect width="1000" height="760" fill="#ff9a5c" opacity=".08"/>';
  shade += '</svg>';
  // Vorne: Bettkanten
  const f = roomFront(r);
  const front = f ? open + f + '</svg>' : '';
  return { back: back, mid: mid, shade: shade, front: front, night: night };
}

/* ---------- Bewegung: Neigen (iPhone) oder Maus (Computer) ---------- */
const czPar = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, last: 0, tilt: false, base: null };
function czParStart() {
  if (czPar.raf || reducedMotion()) return;
  const step = (t) => {
    if (!cz.el || cz.el.hidden) { czPar.raf = 0; return; }
    const idle = t - czPar.last > 2500;
    if (idle) { czPar.tx = Math.sin(t / 3800) * 0.35; czPar.ty = Math.sin(t / 5100) * 0.18; }
    czPar.x += (czPar.tx - czPar.x) * 0.07;
    czPar.y += (czPar.ty - czPar.y) * 0.07;
    const sc = document.getElementById('cz-scene');
    if (sc) { sc.style.setProperty('--px', czPar.x.toFixed(3)); sc.style.setProperty('--py', czPar.y.toFixed(3)); }
    czPar.raf = requestAnimationFrame(step);
  };
  czPar.raf = requestAnimationFrame(step);
}
function czParPointer(e) {
  const sc = document.getElementById('cz-scene');
  if (!sc || czPar.tilt || e.pointerType === 'touch') return;
  const r = sc.getBoundingClientRect();
  czPar.tx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
  czPar.ty = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
  czPar.last = performance.now();
}
function czParOrient(e) {
  if (!czPar.tilt || e.gamma === null) return;
  if (!czPar.base) czPar.base = { b: e.beta || 0 };
  czPar.tx = clamp((e.gamma || 0) / 22, -1, 1);
  czPar.ty = clamp(((e.beta || 0) - czPar.base.b) / 22, -1, 1);
  czPar.last = performance.now();
}
function czTiltToggle() {
  if (czPar.tilt) { czPar.tilt = false; czToast('📱 Neigen aus'); czRender(true); return; }
  const go = () => { czPar.tilt = true; czPar.base = null; window.addEventListener('deviceorientation', czParOrient); czToast('📱 Neig dein Handy – das Zimmer bewegt sich mit!'); czRender(true); };
  try {
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') go(); else czToast('Ohne Erlaubnis geht das Neigen leider nicht.'); }).catch(() => czToast('Neigen wird hier nicht unterstützt.'));
    } else if ('ondeviceorientation' in window) go();
    else czToast('Neigen wird auf diesem Gerät nicht unterstützt – bewege einfach die Maus.');
  } catch (e) { czToast('Neigen wird hier nicht unterstützt.'); }
}

/* ---------- Erfolge ---------- */
[
  ['apet19', '👯', 'Zu zweit', 'Hab zwei Katzen im Katzenzimmer.', () => petAll().length >= 2],
  ['apet20', '🏠', 'Großfamilie', 'Hab vier Katzen gleichzeitig.', () => petAll().length >= 4],
  ['apet21', '🍼', 'Nachwuchs', 'Zwei deiner Katzen bekommen ein Baby.', () => !!S.home && S.home.babies >= 1],
  ['apet22', '🎪', 'Zirkuskatze', 'Bring einer Katze 3 Tricks perfekt bei.', () => petAll().some(p => Object.values(p.tricks).filter(v => v >= 100).length >= 3)],
  ['apet23', '🎓', 'Meisterschülerin', 'Bring einer Katze alle Tricks perfekt bei.', () => petAll().some(p => PET_TRICKS.every(t => (p.tricks[t.id] || 0) >= 100))],
  ['apet24', '🎄', 'Oh Tannenbaum', 'Schmücke den Weihnachtsbaum fertig.', () => !!S.home && S.home.orn.length >= 12],
  ['apet25', '🎁', 'Türchen für Türchen', 'Öffne 10 Türchen im Adventskalender.', () => !!S.home && Object.keys(S.home.advent.open).length >= 10],
  ['apet26', '💭', 'Süße Träume', 'Schau deinem Kätzchen beim Träumen zu.', () => !!S.home && S.home.dreams >= 1]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

const CSS_PET_FAMILY = `
.cz-scene{--px:0;--py:0}
.cz-layer,.cz-catwrap{position:absolute;inset:0;will-change:transform;transform-origin:50% 100%}
.cz-layer svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.cz-layer.l0{transform:translate3d(calc(var(--px) * -7px),calc(var(--py) * -4px),0) scale(1.045)}
.cz-layer.lsh{transform:translate3d(calc(var(--px) * -10px),calc(var(--py) * -6px),0) scale(1.045);pointer-events:none}
.cz-layer.l1,.cz-catwrap,.cz-layer.l2{transform:translate3d(calc(var(--px) * -16px),calc(var(--py) * -9px),0) scale(1.045)}
.cz-layer.l2{pointer-events:none;z-index:3}
.cz-catwrap{z-index:2}
.cz-catwrap.cz-otherwrap{z-index:3;pointer-events:none}
.cz-otherwrap .cz-catbox{pointer-events:auto}
.cz-layer.fg{transform:translate3d(calc(var(--px) * -34px),calc(var(--py) * -18px),0) scale(1.06);pointer-events:none;z-index:4}
.cz-bokeh{position:absolute;border-radius:50%;filter:blur(10px);opacity:.5;animation:czbokeh 7s ease-in-out infinite alternate}
@keyframes czbokeh{from{opacity:.25;transform:scale(.9)}to{opacity:.6;transform:scale(1.1)}}
.cz-vignette{position:absolute;inset:-4%;background:radial-gradient(ellipse at 50% 45%,transparent 58%,rgba(70,40,20,.28) 100%)}
.cz-tiltbtn{position:absolute;right:10px;top:10px;z-index:6;width:38px;height:38px;border:0;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 4px 12px rgba(90,58,36,.2);font-size:1.1rem;cursor:pointer}
.cz-tiltbtn.on{background:#f28bab}
.cz-dust circle{animation:czdust 10s ease-in-out infinite alternate;opacity:.65}
@keyframes czdust{from{transform:translate(0,0)}to{transform:translate(22px,-40px)}}
.cz-snow{animation:czsnow 7s linear infinite}
@keyframes czsnow{from{transform:translate(0,0)}to{transform:translate(-18px,240px)}}
.cz-leaf{animation:czsnow 8s linear infinite}
.cz-bats{animation:czcloud 9s ease-in-out infinite alternate}
.cz-glowface{animation:czglow 2s ease-in-out infinite}
.cz-star{transform-box:fill-box;transform-origin:50% 50%;animation:czstar 2.4s ease-in-out infinite}
@keyframes czstar{0%,100%{transform:scale(1);filter:drop-shadow(0 0 4px #ffe27a)}50%{transform:scale(1.12);filter:drop-shadow(0 0 14px #ffe27a)}}
.cz-pulse{transform-box:fill-box;transform-origin:50% 50%;animation:czpulse 1.2s ease-in-out infinite}
@keyframes czpulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
.cz-catbox.other{transition:none;filter:saturate(.95)}
.cz-catbox.other:not(.sleep){bottom:3%}
.cz-catbox.other .cz-name{position:absolute;left:50%;top:-4%;transform:translateX(-50%);padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.85);font-size:clamp(.6rem,1.8vw,.78rem);font-weight:800;white-space:nowrap;opacity:0;transition:opacity .3s}
.cz-catbox.other:hover .cz-name{opacity:1}
.cz-dream{position:absolute;left:58%;top:-48%;width:44%;aspect-ratio:1.3;pointer-events:none}
.cz-dream .d1,.cz-dream .d2{position:absolute;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(90,58,36,.15)}
.cz-dream .d1{left:2%;bottom:2%;width:9%;aspect-ratio:1}.cz-dream .d2{left:14%;bottom:16%;width:14%;aspect-ratio:1}
.cz-cloud{position:absolute;right:0;top:0;width:76%;height:68%;border-radius:50%;background:#fff;box-shadow:0 4px 14px rgba(90,58,36,.18);animation:czfloaty 3s ease-in-out infinite alternate}
.cz-cloud span{position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(16px,4vw,30px);opacity:0;animation:czdreamitem 15s ease-in-out infinite}
@keyframes czdreamitem{0%{opacity:0;transform:scale(.6)}3%,14%{opacity:1;transform:scale(1)}17%,100%{opacity:0;transform:scale(.8)}}
@keyframes czfloaty{from{transform:translateY(0)}to{transform:translateY(-6px)}}
.cz-catbox.eyesclosed .cz-eyes{opacity:0}.cz-catbox.eyesclosed .cz-closed{opacity:1}
.cz-catbox[class*="trick-"]{transition:none}
.cz-catbox.trick-paw .cz-armR{animation:czpawup 1.7s ease-in-out}
@keyframes czpawup{0%,100%{transform:rotate(0)}25%,75%{transform:rotate(-62deg)}}
.cz-catbox.trick-five .cz-armR{animation:czfive 1.7s ease-in-out}
.cz-catbox.trick-five .cz-beans{opacity:1;transition:opacity .2s .3s}
@keyframes czfive{0%,100%{transform:rotate(0)}25%,70%{transform:rotate(-150deg)}45%{transform:rotate(-138deg)}}
.cz-catbox.trick-wave .cz-armR{animation:czwave 2s ease-in-out}
@keyframes czwave{0%,100%{transform:rotate(0)}15%{transform:rotate(-140deg)}30%{transform:rotate(-112deg)}45%{transform:rotate(-145deg)}60%{transform:rotate(-112deg)}75%{transform:rotate(-140deg)}}
.cz-catbox.trick-situp{animation:czsitup 1.9s ease-in-out}
.cz-catbox.trick-situp .cz-armL{animation:czarmL 1.9s ease-in-out}
.cz-catbox.trick-situp .cz-armR{animation:czarmR 1.9s ease-in-out}
@keyframes czsitup{0%,100%{transform:none}25%,75%{transform:translateY(-9%) scaleY(1.05)}}
@keyframes czarmL{0%,100%{transform:rotate(0)}25%,75%{transform:rotate(148deg)}}
@keyframes czarmR{0%,100%{transform:rotate(0)}25%,75%{transform:rotate(-148deg)}}
.cz-catbox.trick-roll{animation:czroll2 1.5s ease-in-out}
@keyframes czroll2{0%{transform:none}50%{transform:translateX(-30%) translateY(-4%) rotate(-200deg) scale(.9)}100%{transform:rotate(-360deg)}}
.cz-catbox.trick-dead{animation:czdead 2.6s ease-in-out}
@keyframes czdead{0%{transform:none}18%{transform:translateY(-6%) rotate(8deg)}35%,80%{transform:translate(-28%,-1%) rotate(84deg)}100%{transform:none}}
.cz-catbox.trick-spin{animation:czspin2 1.7s ease-in-out}
@keyframes czspin2{0%{transform:none}20%{transform:translateY(-8%) scaleX(-1)}40%{transform:translateY(-12%) scaleX(1)}60%{transform:translateY(-8%) scaleX(-1)}80%{transform:translateY(-3%) scaleX(1)}100%{transform:none}}
.cz-toy.t-bang{left:58%;top:30%;animation:czpop2 .3s ease-out}
.cz-toy.t-five{left:58%;top:34%;animation:czfloat 1s ease-out forwards}
.cz-toy.t-q{left:56%;top:26%;animation:czfloat 1.4s ease-out forwards}
.cz-acts{grid-template-columns:repeat(4,1fr)!important}
@media(min-width:900px){.cz-acts{grid-template-columns:repeat(4,1fr)!important}}
.cz-act{font-size:.72rem!important}
.cz-act span{font-size:1.4rem!important}
.cz-persn{display:inline-block;margin-right:4px;padding:1px 8px;border-radius:999px;background:#fff0dc;color:#b0703a;font-weight:800;font-size:.75rem}
.cz-switch{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.cz-switch::-webkit-scrollbar{display:none}
.cz-switch button{flex:0 0 auto;display:flex;align-items:center;gap:6px;border:0;padding:6px 12px 6px 6px;border-radius:999px;background:#fff;box-shadow:0 3px 0 #efd6bf;font-weight:800;font-size:.85rem;cursor:pointer}
.cz-switch button.on{box-shadow:0 0 0 3px #f28bab,0 3px 0 #efd6bf}
.cz-switch button.need::after{content:'!';display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:#f28b8b;color:#fff;font-size:.7rem}
.cz-mini{display:inline-block;width:26px;height:26px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(0,0,0,.08);flex:0 0 auto}
.cz-fam{display:grid;gap:8px}
.cz-famcat{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:18px;background:#fff;box-shadow:0 4px 0 #efd6bf}
.cz-famcat.on{box-shadow:0 0 0 3px #f28bab,0 4px 0 #efd6bf}
.cz-famcat .cz-mini{width:40px;height:40px}
.cz-famcat .fm{flex:1;min-width:0;display:grid;gap:3px}
.cz-famcat small{color:#a07a5e;font-size:.75rem}
.cz-famcat em{font-style:normal;font-weight:800;font-size:.78rem;color:#d0567c}
.cz-tbs{display:flex;gap:6px}
.cz-tb{border:0;padding:8px 12px;border-radius:14px;background:#fff0dc;color:#c0705a!important;font-weight:800;font-size:.8rem;cursor:pointer;white-space:nowrap}
.cz-tb.go{background:#f28bab;color:#fff!important}
.cz-tb.treat{background:#fff6d6;color:#b07a1e!important}
.cz-big.soft{background:linear-gradient(180deg,#9fd3b4,#7cc29c);box-shadow:0 6px 0 #5ea57f}
.cz-tricks{display:grid;gap:8px}
.cz-trick{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:18px;background:#fff;box-shadow:0 4px 0 #efd6bf}
.cz-trick.lock{opacity:.55}
.cz-trick.done{box-shadow:0 0 0 2px #8cc9a6,0 4px 0 #efd6bf}
.cz-trick .ti{font-size:1.8rem}
.cz-trick .tm{flex:1;display:grid;gap:4px}
.cz-trick small{color:#a07a5e;font-size:.75rem}
.cz-advent{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.cz-door{aspect-ratio:1;border:0;border-radius:12px;background:linear-gradient(160deg,#c94a5a,#a8323a);color:#fff!important;font-weight:900;font-size:1.05rem;box-shadow:inset 0 0 0 2px rgba(255,255,255,.25),0 3px 0 #7a2028;cursor:pointer}
.cz-door:nth-child(3n){background:linear-gradient(160deg,#3b8558,#2a6b44);box-shadow:inset 0 0 0 2px rgba(255,255,255,.25),0 3px 0 #1d4a30}
.cz-door:nth-child(4n){background:linear-gradient(160deg,#e0b04e,#c08a2a);box-shadow:inset 0 0 0 2px rgba(255,255,255,.25),0 3px 0 #8a6218}
.cz-door.big{grid-column:span 2;grid-row:span 2;aspect-ratio:auto;font-size:1.6rem}
.cz-door[disabled]:not(.open){opacity:.55;cursor:default}
.cz-door.can{animation:czdoor 1.4s ease-in-out infinite;outline:3px solid #ffe27a}
@keyframes czdoor{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
.cz-door.open{background:#fff6ea!important;color:#5a3d2b!important;box-shadow:inset 0 0 0 2px #efd6bf!important;font-size:1.3rem}
.cz-adoptcat.baby{position:relative;width:min(260px,60vw)}
.cz-sparkles i{position:absolute;font-style:normal;font-size:1.6rem;animation:czfloat 2.4s ease-out infinite}
.cz-sparkles i:nth-child(1){left:6%;top:30%}.cz-sparkles i:nth-child(2){right:6%;top:20%;animation-delay:.6s}.cz-sparkles i:nth-child(3){left:20%;top:6%;animation-delay:1.2s}.cz-sparkles i:nth-child(4){right:18%;top:50%;animation-delay:1.8s}
.cz-babyinfo{display:grid;gap:4px;text-align:center;padding:12px;border-radius:18px;background:#fff}
.cz-babyinfo span{font-weight:800;color:#d0567c}
.cz-babyinfo small{color:#a07a5e}
@media(prefers-reduced-motion:reduce){.cz-layer,.cz-catwrap{transform:none!important}}
`;

/* ================================================================
   KATZENZIMMER: Angeln am Teich – Fang Fische für deine Katzen
   ================================================================ */
const POND_FISH = [
  { id: 'stickle', n: 'Stichling', w: 40, diff: 0.22, coins: 2, cm: [5, 9], c: ['#9fb8a0', '#6f8f74'], rar: 'Häufig', h: 12, f: 4 },
  { id: 'gold', n: 'Goldfisch', w: 24, diff: 0.36, coins: 4, cm: [8, 16], c: ['#ffb347', '#ff7a2a'], rar: 'Häufig', h: 16, f: 8 },
  { id: 'carp', n: 'Karpfen', w: 16, diff: 0.5, coins: 6, cm: [30, 70], c: ['#c9a46a', '#8a6a3a'], rar: 'Gewöhnlich', h: 30, f: 8 },
  { id: 'salmon', n: 'Lachs', w: 10, diff: 0.62, coins: 9, cm: [50, 90], c: ['#f29a8a', '#9aa6b8'], rar: 'Selten', h: 35, f: 16 },
  { id: 'koi', n: 'Koi', w: 6, diff: 0.72, coins: 14, cm: [40, 80], c: ['#ffffff', '#ff5a3a'], rar: 'Selten', h: 30, f: 22, koi: 1 },
  { id: 'tuna', n: 'Thunfisch', w: 3.5, diff: 0.84, coins: 22, cm: [90, 180], c: ['#5b7fc0', '#c8d6e8'], rar: 'Episch', h: 55, f: 26 },
  { id: 'moon', n: 'Mondfisch', w: 1.2, diff: 0.95, coins: 45, cm: [120, 220], c: ['#c8c4f6', '#7a72d6'], rar: 'Legendär', h: 60, f: 40, night: 1 },
  { id: 'boot', n: 'Alter Stiefel', w: 5, diff: 0.1, coins: 1, cm: [28, 32], junk: 1, rar: 'Müll' },
  { id: 'cuke', n: 'Gurke', w: 2, diff: 0.14, coins: 1, cm: [18, 24], junk: 1, rar: '???' }
];
const POND_BY = {};
POND_FISH.forEach(f => { POND_BY[f.id] = f; });
const pond = { el: null, cv: null, ctx: null, raf: 0, st: 'idle', t: 0, W: 360, H: 640, catImg: {}, fx: [], ripples: [] };

function pondDay() { const h = H(); if (h.pondDay !== dayKey()) { h.pondDay = dayKey(); h.pondToday = 0; } return h; }
function pondOpen() {
  const p = S.pet;
  if (!p) return;
  if (p.sleep) { czSay('Zzz … (schläft – Angeln geht später)'); return; }
  czSheet('');
  if (!pond.el) {
    pond.el = document.createElement('div');
    pond.el.className = 'czf';
    pond.el.innerHTML = '<div class="czf-top"><button class="cz-back" data-pf="close" aria-label="Zurück">←</button><div class="czf-title"><b>Am Teich</b><small id="czf-sub"></small></div><span class="cz-coin" id="czf-coins"></span><button class="cz-x" data-pf="book" aria-label="Fischbuch">📖</button></div>' +
      '<div class="czf-wrap"><canvas id="czf-cv"></canvas><div class="czf-hint" id="czf-hint"></div><div class="czf-card" id="czf-card" hidden></div><div class="czf-book" id="czf-book" hidden></div></div>';
    cz.el.appendChild(pond.el);
    pond.cv = pond.el.querySelector('#czf-cv');
    pond.ctx = pond.cv.getContext('2d');
    pond.el.addEventListener('click', e => { const b = e.target.closest('[data-pf]'); if (b) pondAct(b.getAttribute('data-pf')); });
    pond.cv.addEventListener('pointerdown', e => { e.preventDefault(); pondDown(); });
    pond.cv.addEventListener('pointerup', e => { e.preventDefault(); pondUp(); });
    pond.cv.addEventListener('pointercancel', () => pondUp());
    pond.cv.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    window.addEventListener('resize', pondResize);
    document.addEventListener('keydown', e => { if (!pond.el || pond.el.hidden) return; if (e.key === ' ' && !e.repeat) { e.preventDefault(); pondDown(); } if (e.key === 'Escape') pondAct('close'); });
    document.addEventListener('keyup', e => { if (!pond.el || pond.el.hidden) return; if (e.key === ' ') { e.preventDefault(); pondUp(); } });
  }
  pond.el.hidden = false;
  pond.st = 'idle'; pond.power = 0; pond.hold = false; pond.fish = null;
  pondCatArt();
  pondResize();
  pondHud();
  pondHint('👆 Halten zum Ausholen, loslassen zum Werfen');
  if (!pond.raf) { pond.last = 0; pond.raf = requestAnimationFrame(pondLoop); }
}
function pondClose() {
  if (!pond.el) return;
  pond.el.hidden = true;
  cancelAnimationFrame(pond.raf); pond.raf = 0;
  cz.sig = ''; czRender(true);
  save();
}
function pondAct(a) {
  if (a === 'close') pondClose();
  else if (a === 'book') pondBook();
  else if (a === 'again') { setHidden(document.getElementById('czf-card'), true); pond.st = 'idle'; pondHint('👆 Halten zum Ausholen, loslassen zum Werfen'); }
  else if (a === 'feed') { const id = pond.lastId; setHidden(document.getElementById('czf-card'), true); pond.st = 'idle'; pondFeedFresh(id); }
  else if (a === 'bookclose') setHidden(document.getElementById('czf-book'), true);
}
function pondResize() {
  if (!pond.cv) return;
  const wrap = pond.cv.parentElement;
  const w = wrap.clientWidth, h = wrap.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  pond.W = w; pond.H = h;
  pond.cv.width = Math.round(w * dpr); pond.cv.height = Math.round(h * dpr);
  pond.cv.style.width = w + 'px'; pond.cv.style.height = h + 'px';
  pond.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pond.lily = Array.from({ length: 6 }, (x, k) => ({ x: (0.12 + (k * 0.17) % 0.8) * w, y: h * (0.5 + (k * 0.13) % 0.32), r: 14 + (k * 7) % 14, a: k }));
}
function pondCatArt() {
  const p = S.pet, l = petLookOf(p);
  ['happy', 'ok', 'shock', 'disgust'].forEach(m => {
    const key = p.name + m;
    if (pond.catImg[m] && pond.catImg[m].key === key) return;
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent((m === 'ok' ? petLoafSVG : petCatSVG)(l, { mood: m, age: petAgeVal(p), acc: p.acc }));
    im.key = key;
    pond.catImg[m] = im;
  });
}
function pondHud() {
  const h = pondDay();
  setText(document.getElementById('czf-coins'), '🪙 ' + fmt(S.coins));
  setText(document.getElementById('czf-sub'), S.pet.name + ' schaut zu · heute ' + h.pondToday + ' gefangen');
}
function pondHint(t) { const e = document.getElementById('czf-hint'); if (e) { e.textContent = t; e.hidden = !t; } }
function pondRoll() {
  const hr = czSkyHour(), night = hr < 6.5 || hr >= 21;
  const pool = POND_FISH.map(f => ({ f: f, w: f.w * (f.night ? (night ? 3 : 0.4) : 1) }));
  let r = Math.random() * pool.reduce((a, x) => a + x.w, 0);
  for (const x of pool) { r -= x.w; if (r <= 0) return x.f; }
  return POND_FISH[0];
}
function pondDown() {
  if (pond.st === 'idle') { pond.st = 'charge'; pond.power = 0; pond.dir = 1; pondHint(''); }
  else if (pond.st === 'bite') pondHook();
  else if (pond.st === 'wait') { pond.st = 'idle'; pondHint('Zu früh! Der Fisch ist weg. Nochmal auswerfen.'); sfx('no'); pond.bob = null; }
  else if (pond.st === 'reel') pond.hold = true;
}
function pondUp() {
  if (pond.st === 'charge') pondCast();
  else if (pond.st === 'reel') pond.hold = false;
}
function pondCast() {
  const pw = pond.power;
  pond.st = 'cast';
  const W = pond.W, H = pond.H;
  const tx = W * (0.62 - pw * 0.3), ty = H * (0.62 - pw * 0.3);
  pond.bob = { x0: W * 0.78, y0: H * 0.38, x: W * 0.78, y: H * 0.38, tx: tx, ty: ty, k: 0, dip: 0 };
  sfx('swish');
  pond.fish = pondRoll();
  pond.waitT = rnd(1.6, 4.5);
  pond.nibbles = Math.floor(rnd(0, 3));
}
function pondHook() {
  pond.st = 'reel';
  const f = pond.fish;
  pond.reel = { zone: 0.4, zv: 0, fy: 0.5, fv: 0, ft: 0.5, prog: 0.3, diff: f.diff, tt: 0 };
  pondHint('Halten ⬆️ · Loslassen ⬇️ – Fisch im grünen Feld halten!');
  sfx('hop');
  try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
}
function pondCatch() {
  const f = pond.fish, h = pondDay();
  const cm = Math.round(rnd(f.cm[0], f.cm[1]));
  pond.st = 'caught';
  h.pondToday++;
  h.fishCaught = (h.fishCaught || 0) + 1;
  if (!f.junk) petTask('fish');
  h.book = h.book || {};
  const rec = h.book[f.id] || 0;
  h.book[f.id] = Math.max(rec, cm);
  const mult = (h.pondToday <= 20 ? 1 : 0.25) * (S.pUp.p34 ? 2 : 1);
  const c = addCoins(f.coins * mult);
  if (!f.junk) { h.bag = h.bag || {}; h.bag[f.id] = (h.bag[f.id] || 0) + 1; }
  pond.lastId = f.id;
  const p = S.pet;
  const react = f.id === 'cuke' ? 'shock' : f.junk ? 'disgust' : 'happy';
  pond.react = { m: react, t: 2.5 };
  if (f.id === 'cuke') { czHiss(); p.cukes++; }
  else if (!f.junk) { petGain('f', 4); petXp(f.coins >= 14 ? 4 : 2); }
  petCared();
  petLog('🎣 ' + (f.junk ? 'Geangelt: ' + f.n + '. Na ja.' : f.n + ' gefangen (' + cm + ' cm)!'));
  const line = f.id === 'cuke' ? 'AAAH! Wer wirft denn Gurken in den Teich?!' : f.junk ? pick(['Ein Stiefel? Den kannst du behalten.', 'Bäh. Das riecht nach Teich.']) : f.rar === 'Legendär' ? 'DER MONDFISCH! Ich werde ihn für immer ehren. Und dann essen.' : pick(['Für mich?! FÜR MICH?!', 'Wow, was für ein Fang!', 'Ich hab beim Fangen geholfen. Mental.', '*leckt sich das Mäulchen*']);
  const card = document.getElementById('czf-card');
  card.innerHTML = '<div class="czf-fishic">' + pondFishSVG(f) + '</div><b>' + f.n + '</b><span class="czf-rar r-' + f.rar.replace(/[^a-zA-ZäöüÄÖÜ]/g, '') + '">' + f.rar + '</span>' +
    '<small>' + cm + ' cm' + (cm > rec && rec ? ' · 🏆 neuer Rekord!' : !rec ? ' · ✨ neu im Fischbuch!' : '') + ' · +' + c + ' 🪙' + (h.pondToday > 20 ? ' (ab dem 21. Fang heute weniger)' : '') + '</small>' +
    '<p>„' + esc(line) + '“ – ' + esc(p.name) + '</p>' +
    '<div class="row">' + (!f.junk ? '<button class="cz-tb go" data-pf="feed">🍽️ ' + esc(p.name) + ' geben</button>' : '') + '<button class="cz-tb" data-pf="again">🎣 Weiter angeln</button></div>';
  card.hidden = false;
  sfx(f.rar === 'Legendär' || f.rar === 'Episch' ? 'record' : 'coin');
  pondSplash(pond.bob ? pond.bob.x : pond.W / 2, pond.bob ? pond.bob.y : pond.H / 2, 18);
  pond.bob = null;
  pondHud(); pondHint('');
  checkAch(); save();
}
function pondLost(why) {
  pond.st = 'idle';
  pond.bob = null;
  pond.react = { m: 'disgust', t: 1.8 };
  pondHint(why || 'Entwischt! Nochmal auswerfen.');
  sfx('no');
}
function pondFeedFresh(id) {
  const f = POND_BY[id], h = H(), p = S.pet;
  if (!f || !h.bag || !h.bag[id]) return;
  if (p.h >= 96) { pondHint(p.name + ' ist pappsatt. Der Fisch kommt in den Vorrat.'); return; }
  h.bag[id]--;
  petGain('h', f.h); petGain('f', f.f + 6);
  petXp(3);
  pond.react = { m: 'happy', t: 2.4 };
  pondHint('😻 ' + p.name + ' schmatzt glücklich. Frischer geht’s nicht!');
  petLog('🐟 Frisch gefangenen ' + f.n + ' gefressen. Himmlisch!');
  sfx('pop'); save();
}
function petFeedFish(id) {
  const f = POND_BY[id], h = H(), p = S.pet;
  if (!f || !h.bag || !h.bag[id] || cz.busy) return;
  if (p.sleep) { czSay('Zzz …'); return; }
  if (p.h >= 96) { czSay('Ich bin pappsatt!'); return; }
  h.bag[id]--;
  petGain('h', f.h); petGain('f', f.f + 6);
  petXp(3); petCared();
  petLog('🐟 Frisch gefangenen ' + f.n + ' gefressen. Himmlisch!');
  czAnim('eat', 2400, '🐟', pick(['Selbst gefangen schmeckt es am besten!', 'FRISCHER FISCH! 😻', 'Mmmh, wie am Meer!']));
  sfx('pop'); save();
}
function pondSplash(x, y, n) {
  for (let k = 0; k < n; k++) pond.fx.push({ x: x, y: y, vx: rnd(-90, 90), vy: rnd(-220, -60), life: rnd(0.5, 0.9), r: rnd(2, 4) });
  pond.ripples.push({ x: x, y: y, r: 4, life: 1 });
}
function pondBook() {
  const h = H(), b = h.book || {};
  const el = document.getElementById('czf-book');
  el.innerHTML = '<div class="czf-bookbox"><div class="cz-shead"><b>📖 Fischbuch</b><button class="cz-x" data-pf="bookclose">✕</button></div><div class="czf-grid">' +
    POND_FISH.map(f => '<div class="czf-entry' + (b[f.id] ? '' : ' unk') + '"><div class="czf-fishic sm">' + (b[f.id] ? pondFishSVG(f) : '❔') + '</div><b>' + (b[f.id] ? f.n : '???') + '</b><small>' + (b[f.id] ? 'Rekord ' + b[f.id] + ' cm' : f.night ? 'Nachts aktiv …' : 'Noch nicht gefangen') + '</small>' + (h.bag && h.bag[f.id] ? '<em>' + h.bag[f.id] + '× im Vorrat</em>' : '') + '</div>').join('') +
    '</div><div class="cz-tip">Gefangene Fische landen im Vorrat – du findest sie beim Füttern unter „Frischer Fang“. Manche Fische beißen nur nachts.</div></div>';
  el.hidden = false;
}
function pondFishSVG(f) {
  if (f.id === 'boot') return '<svg viewBox="0 0 100 70"><path d="M30 6h26v34l30 8c8 2 10 14 0 16H22c-6 0-8-4-8-8V40l16-6Z" fill="#7a5236"/><path d="M30 6h26v10H30Z" fill="#5a3a22"/><path d="M14 58h76" stroke="#3a2416" stroke-width="5"/><circle cx="40" cy="24" r="2" fill="#c9a46a"/><circle cx="46" cy="30" r="2" fill="#c9a46a"/></svg>';
  if (f.id === 'cuke') return '<svg viewBox="0 0 100 70"><g transform="rotate(-18 50 35)"><rect x="10" y="22" width="80" height="26" rx="13" fill="#5e9a3a"/><rect x="14" y="26" width="72" height="8" rx="4" fill="#7cc05a" opacity=".6"/><g fill="#3e6e2a">' + [20, 34, 48, 62, 76].map(x => '<circle cx="' + x + '" cy="' + (x % 2 ? 40 : 32) + '" r="1.8"/>').join('') + '</g></g></svg>';
  const a = f.c[0], b = f.c[1], gid = 'pf' + f.id + (++petUid);
  return '<svg viewBox="0 0 100 70"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + b + '"/><stop offset=".55" stop-color="' + a + '"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>' +
    '<path d="M78 35L98 18V52Z" fill="' + b + '"/><ellipse cx="46" cy="35" rx="36" ry="' + (f.id === 'moon' ? 26 : 20) + '" fill="url(#' + gid + ')"/>' +
    (f.koi ? '<ellipse cx="40" cy="28" rx="12" ry="8" fill="' + b + '"/><ellipse cx="60" cy="40" rx="8" ry="6" fill="' + b + '"/>' : '') +
    (f.id === 'salmon' ? '<g fill="' + b + '" opacity=".6"><circle cx="50" cy="26" r="2"/><circle cx="60" cy="30" r="2"/><circle cx="40" cy="24" r="2"/></g>' : '') +
    '<path d="M40 16q8-10 18 0" fill="' + b + '"/><path d="M58 48q-6 10-14 4" fill="' + b + '" opacity=".8"/><circle cx="22" cy="31" r="5" fill="#fff"/><circle cx="21" cy="31" r="3" fill="#1c1410"/><circle cx="20" cy="30" r="1" fill="#fff"/><path d="M12 38q4 3 8 1" stroke="#3a2420" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
    (f.id === 'moon' ? '<g fill="#fff" opacity=".8"><circle cx="50" cy="26" r="1.5"/><circle cx="62" cy="40" r="1.2"/><circle cx="38" cy="44" r="1.2"/></g>' : '') + '</svg>';
}
function pondLoop(ts) {
  if (!pond.el || pond.el.hidden) { pond.raf = 0; return; }
  pond.raf = requestAnimationFrame(pondLoop);
  const dt = pond.last ? Math.min(0.05, (ts - pond.last) / 1000) : 0;
  pond.last = ts;
  pond.t += dt;
  try { pondUpdate(dt); pondDraw(); } catch (e) { if (!pond.err) { pond.err = 1; console.error(e); } }
}
function pondUpdate(dt) {
  const st = pond.st;
  if (pond.react) { pond.react.t -= dt; if (pond.react.t <= 0) pond.react = null; }
  if (st === 'charge') { pond.power += pond.dir * dt * 0.9; if (pond.power >= 1) { pond.power = 1; pond.dir = -1; } if (pond.power <= 0) { pond.power = 0; pond.dir = 1; } }
  const b = pond.bob;
  if (st === 'cast' && b) {
    b.k = Math.min(1, b.k + dt * 1.6);
    const e = b.k;
    b.x = b.x0 + (b.tx - b.x0) * e; b.y = b.y0 + (b.ty - b.y0) * e - Math.sin(e * Math.PI) * pond.H * 0.18;
    if (b.k >= 1) { pond.st = 'wait'; pondSplash(b.x, b.y, 8); sfx('pop'); pondHint('Warte, bis der Schwimmer untertaucht …'); }
  }
  if (st === 'wait' && b) {
    pond.waitT -= dt;
    b.dip = Math.max(0, b.dip - dt * 4);
    if (pond.nibbles > 0 && pond.waitT < pond.nibbles * 0.9 && Math.random() < dt * 2) { b.dip = 0.35; pond.nibbles--; pond.ripples.push({ x: b.x, y: b.y, r: 3, life: 0.7 }); }
    if (pond.waitT <= 0) { pond.st = 'bite'; pond.biteT = 0.85; b.dip = 1; pondSplash(b.x, b.y, 10); sfx('tick'); pondHint('❗ JETZT TIPPEN!'); try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {} }
  }
  if (st === 'bite') { pond.biteT -= dt; if (pond.biteT <= 0) pondLost('Zu langsam – der Fisch hat nur den Köder geklaut.'); }
  if (st === 'reel') {
    const r = pond.reel;
    r.tt += dt;
    // Fisch zappelt
    if (Math.random() < dt * (0.8 + r.diff * 2.5)) r.ft = clamp(r.fy + rnd(-0.5, 0.5) * (0.4 + r.diff), 0.02, 0.98);
    r.fv += (r.ft - r.fy) * dt * (6 + r.diff * 10);
    r.fv *= 1 - dt * 3;
    r.fy = clamp(r.fy + r.fv * dt, 0.02, 0.98);
    // Kescher
    r.zv += (pond.hold ? 2.6 : -2.2) * dt;
    r.zv = clamp(r.zv, -1.4, 1.4);
    r.zone += r.zv * dt;
    const zh = 0.26 - r.diff * 0.08;
    if (r.zone < 0) { r.zone = 0; r.zv = Math.max(0, r.zv) * -0.3; }
    if (r.zone > 1 - zh) { r.zone = 1 - zh; r.zv = Math.min(0, r.zv) * -0.3; }
    const inZone = r.fy >= r.zone && r.fy <= r.zone + zh;
    r.prog += (inZone ? 0.32 : -(0.18 + r.diff * 0.12)) * dt;
    r.zh = zh; r.inZone = inZone;
    if (r.prog >= 1) pondCatch();
    else if (r.prog <= 0) pondLost('Die Leine ist gerissen! Der Fisch winkt zum Abschied.');
  }
  pond.fx.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.life -= dt; });
  pond.fx = pond.fx.filter(q => q.life > 0);
  pond.ripples.forEach(q => { q.r += dt * 40; q.life -= dt * 0.8; });
  pond.ripples = pond.ripples.filter(q => q.life > 0);
}
function pondDraw() {
  const ctx = pond.ctx, W = pond.W, H = pond.H, t = pond.t;
  const hr = czSkyHour(), night = hr < 6.5 || hr >= 21, dusk = (hr >= 17 && hr < 21) || (hr >= 6.5 && hr < 8.5);
  const se = czSeason(), snowy = se === 'xmas' || se === 'winter';
  // Himmel
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.4);
  const sc = night ? ['#1d2350', '#4a4a8a'] : dusk ? ['#f39a7a', '#fcd9a8'] : ['#8ccbf2', '#e2f3ff'];
  sky.addColorStop(0, sc[0]); sky.addColorStop(1, sc[1]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.42);
  if (night) { ctx.fillStyle = '#fff'; for (let k = 0; k < 40; k++) { ctx.globalAlpha = 0.4 + Math.sin(t * 2 + k) * 0.3; ctx.fillRect((k * 97) % W, (k * 53) % (H * 0.35), 1.6, 1.6); } ctx.globalAlpha = 1; }
  ctx.fillStyle = night ? '#fff3c4' : dusk ? '#ffd27a' : '#fff6c8';
  ctx.beginPath(); ctx.arc(W * 0.8, H * (dusk ? 0.3 : 0.12), Math.min(W, H) * 0.06, 0, Math.PI * 2); ctx.fill();
  // Hügel & Bäume
  ctx.fillStyle = snowy ? (night ? '#a9b2d6' : '#eef2f8') : night ? '#2b3f4a' : '#8cc07a';
  ctx.beginPath(); ctx.moveTo(0, H * 0.4); ctx.quadraticCurveTo(W * 0.25, H * 0.3, W * 0.5, H * 0.38); ctx.quadraticCurveTo(W * 0.78, H * 0.28, W, H * 0.36); ctx.lineTo(W, H * 0.42); ctx.lineTo(0, H * 0.42); ctx.fill();
  for (let k = 0; k < 7; k++) {
    const x = (k + 0.3) * W / 7, y = H * (0.36 + (k % 3) * 0.015), s = Math.min(W, H) * (0.05 + (k % 2) * 0.02);
    ctx.fillStyle = night ? '#1e3a3a' : snowy ? '#5e8a6a' : '#4f8f5a';
    ctx.beginPath(); ctx.moveTo(x, y - s * 2.4); ctx.lineTo(x + s, y); ctx.lineTo(x - s, y); ctx.fill();
    if (snowy) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, y - s * 2.4); ctx.lineTo(x + s * 0.4, y - s * 1.4); ctx.lineTo(x - s * 0.4, y - s * 1.4); ctx.fill(); }
  }
  // Wasser
  const wg = ctx.createLinearGradient(0, H * 0.42, 0, H);
  wg.addColorStop(0, night ? '#2a3a6a' : dusk ? '#c98a8a' : '#7cc0d8'); wg.addColorStop(1, night ? '#101a3a' : '#2f7a96');
  ctx.fillStyle = wg; ctx.fillRect(0, H * 0.42, W, H * 0.58);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
  for (let k = 0; k < 14; k++) { const y = H * (0.45 + k * 0.04), off = Math.sin(t * 0.8 + k) * 20; ctx.beginPath(); ctx.moveTo(W * 0.1 + off + (k * 37) % (W * 0.4), y); ctx.lineTo(W * 0.1 + off + (k * 37) % (W * 0.4) + 30 + k * 3, y); ctx.stroke(); }
  // Spiegelung von Mond/Sonne
  ctx.fillStyle = 'rgba(255,240,200,.25)'; for (let k = 0; k < 6; k++) { const y = H * (0.45 + k * 0.03); ctx.fillRect(W * 0.8 - 20 + Math.sin(t * 2 + k) * 6, y, 40 - k * 4, 3); }
  // Seerosen
  (pond.lily || []).forEach(l => { ctx.fillStyle = '#5e9a5a'; ctx.beginPath(); ctx.ellipse(l.x + Math.sin(t * 0.6 + l.a) * 3, l.y, l.r, l.r * 0.45, 0, 0.3, Math.PI * 2 - 0.1); ctx.lineTo(l.x, l.y); ctx.fill(); if (l.a % 2) { ctx.fillStyle = '#f6b6c8'; ctx.beginPath(); ctx.arc(l.x + 4, l.y - 3, l.r * 0.3, 0, Math.PI * 2); ctx.fill(); } });
  // Schilf
  for (let k = 0; k < 9; k++) { const x = W * 0.02 + k * 9, base = H * 0.72 + (k % 3) * 8; ctx.strokeStyle = '#5e8a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + Math.sin(t + k) * 6, base - 60, x + Math.sin(t + k) * 10, base - 90 - (k % 3) * 14); ctx.stroke(); if (k % 2) { ctx.fillStyle = '#7a5236'; ctx.beginPath(); ctx.ellipse(x + Math.sin(t + k) * 9, base - 80 - (k % 3) * 14, 3, 9, 0, 0, Math.PI * 2); ctx.fill(); } }
  // Glühwürmchen nachts
  if (night) for (let k = 0; k < 10; k++) { ctx.globalAlpha = 0.5 + Math.sin(t * 3 + k * 2) * 0.5; ctx.fillStyle = '#fff6a0'; ctx.beginPath(); ctx.arc(W * (0.1 + (k * 0.09) % 0.8) + Math.sin(t + k) * 20, H * (0.45 + (k * 0.07) % 0.3) + Math.cos(t * 0.8 + k) * 12, 2.4, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1;
  // Fischschatten in der Nähe
  const b = pond.bob;
  if (b && (pond.st === 'wait' || pond.st === 'bite')) { const a = t * 1.3; ctx.fillStyle = 'rgba(20,40,60,.25)'; ctx.beginPath(); ctx.ellipse(b.x + Math.cos(a) * 40 * Math.max(0.2, pond.waitT / 4), b.y + 14 + Math.sin(a) * 12, 18, 7, Math.cos(a) * 0.4, 0, Math.PI * 2); ctx.fill(); }
  pond.ripples.forEach(q => { ctx.strokeStyle = 'rgba(255,255,255,' + q.life * 0.6 + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * 0.35, 0, 0, Math.PI * 2); ctx.stroke(); });
  // Steg
  const dy = H * 0.78;
  ctx.fillStyle = '#7a5236'; ctx.fillRect(-10, dy + 30, W * 0.5, H);
  ctx.fillStyle = '#a8784a';
  for (let k = 0; k < 7; k++) { ctx.fillRect(k * W * 0.075 - 6, dy, W * 0.07, H - dy); }
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 7; k++) ctx.fillRect(k * W * 0.075 + W * 0.07 - 7, dy, 2, H - dy);
  ctx.fillStyle = '#6a4228'; ctx.fillRect(W * 0.46, dy - 10, 12, H);
  // Katze auf dem Steg
  const rm = pond.react ? pond.react.m : (pond.st === 'reel' || pond.st === 'bite' ? 'ok' : 'ok');
  const ci = pond.catImg[rm === 'ok' && (pond.st === 'reel') ? 'happy' : rm] || pond.catImg.ok;
  if (ci && ci.complete && ci.naturalWidth) {
    const cw = Math.min(W * 0.34, H * 0.3), chh = cw * 1.05;
    const hop = pond.react && pond.react.m === 'shock' ? Math.abs(Math.sin(pond.react.t * 8)) * 30 : pond.react && pond.react.m === 'happy' ? Math.abs(Math.sin(pond.react.t * 6)) * 8 : 0;
    ctx.drawImage(ci, W * 0.05, dy - chh * 0.82 - hop, cw, chh);
  }
  // Angel
  const rx0 = W * 0.98, ry0 = H * 0.98;
  const bend = pond.st === 'reel' ? 0.12 + Math.sin(t * 20) * 0.02 : pond.st === 'charge' ? -pond.power * 0.1 : 0;
  const tipx = W * (0.74 - (pond.st === 'charge' ? -pond.power * 0.1 : 0)), tipy = H * (0.36 + bend);
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.quadraticCurveTo(W * 0.9, H * (0.55 + bend), tipx, tipy); ctx.stroke();
  ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.quadraticCurveTo(W * 0.9, H * (0.55 + bend), tipx, tipy); ctx.stroke();
  ctx.fillStyle = '#d0d4dc'; ctx.beginPath(); ctx.arc(W * 0.94, H * 0.86, 10, 0, Math.PI * 2); ctx.fill();
  if (b) {
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.quadraticCurveTo((tipx + b.x) / 2, Math.max(tipy, b.y) + 30, b.x, b.y); ctx.stroke();
    const by = b.y + b.dip * 8 + Math.sin(t * 3) * 1.5;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, by, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2444e'; ctx.beginPath(); ctx.arc(b.x, by - 2, 7, Math.PI, 0); ctx.fill();
    if (pond.st === 'bite') { ctx.fillStyle = '#fff'; ctx.font = '900 34px ui-rounded,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = '#d0384c'; ctx.lineWidth = 5; ctx.strokeText('!', b.x, b.y - 26); ctx.fillText('!', b.x, b.y - 26); }
  } else if (pond.st !== 'caught') {
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(tipx, tipy + 40); ctx.stroke();
    ctx.fillStyle = '#e2444e'; ctx.beginPath(); ctx.arc(tipx, tipy + 46, 6, 0, Math.PI * 2); ctx.fill();
  }
  pond.fx.forEach(q => { ctx.globalAlpha = clamp(q.life * 1.6, 0, 1); ctx.fillStyle = '#e6f6ff'; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill(); });
  ctx.globalAlpha = 1;
  // Kraftanzeige beim Ausholen
  if (pond.st === 'charge') {
    const bw = Math.min(260, W * 0.6), bx = (W - bw) / 2, byy = H * 0.12;
    ctx.fillStyle = 'rgba(255,255,255,.9)'; rr(ctx, bx - 6, byy - 6, bw + 12, 26, 13); ctx.fill();
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, '#8cc9a6'); g.addColorStop(0.7, '#f2c46a'); g.addColorStop(1, '#f28b8b');
    ctx.fillStyle = g; rr(ctx, bx, byy, bw * pond.power, 14, 7); ctx.fill();
  }
  // Kescher-Minispiel
  if (pond.st === 'reel') {
    const r = pond.reel, bh = Math.min(H * 0.62, 380), bw = 54, bx = W - bw - 18, by = (H - bh) / 2 - 10;
    ctx.fillStyle = 'rgba(255,248,236,.95)'; rr(ctx, bx - 8, by - 8, bw + 30, bh + 16, 18); ctx.fill();
    ctx.fillStyle = '#7cc0d8'; rr(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.fillStyle = r.inZone ? 'rgba(140,220,150,.9)' : 'rgba(140,220,150,.55)';
    rr(ctx, bx + 3, by + bh * (1 - r.zone - r.zh), bw - 6, bh * r.zh, 10); ctx.fill();
    ctx.strokeStyle = '#5ea57f'; ctx.lineWidth = 2; ctx.stroke();
    const fy = by + bh * (1 - r.fy);
    ctx.save(); ctx.translate(bx + bw / 2, fy); ctx.rotate(Math.sin(t * 14) * 0.25);
    drawFishIcon(ctx, 0, 0, 11, pond.fish.junk ? '#8a6a4a' : pond.fish.c[1]);
    ctx.restore();
    ctx.fillStyle = '#e8dccd'; rr(ctx, bx + bw + 6, by, 12, bh, 6); ctx.fill();
    ctx.fillStyle = r.prog > 0.66 ? '#8cc9a6' : r.prog > 0.33 ? '#f2c46a' : '#f28b8b';
    rr(ctx, bx + bw + 6, by + bh * (1 - r.prog), 12, bh * r.prog, 6); ctx.fill();
  }
}
const CSS_PET_FISH = `
.czf{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;background:#fbeee0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.czf[hidden]{display:none}
.czf-top{display:flex;align-items:center;gap:10px;padding:10px 12px}
.czf-title{flex:1;min-width:0}.czf-title b{display:block;font-size:1.2rem}.czf-title small{color:#a07a5e}
.czf-wrap{position:relative;flex:1;margin:0 10px 10px;border-radius:24px;overflow:hidden;box-shadow:0 12px 30px rgba(90,58,36,.25);touch-action:none;user-select:none;-webkit-user-select:none}
.czf-wrap canvas{display:block;width:100%;height:100%}
.czf-hint{position:absolute;left:50%;top:12px;transform:translateX(-50%);max-width:90%;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.92);font-weight:800;font-size:.88rem;text-align:center;box-shadow:0 4px 12px rgba(90,58,36,.18);pointer-events:none}
.czf-hint[hidden]{display:none}
.czf-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(320px,86%);display:grid;gap:6px;justify-items:center;text-align:center;padding:18px;border-radius:24px;background:#fffaf2;box-shadow:0 16px 40px rgba(60,30,10,.35);animation:czpop .35s ease-out}
.czf-card[hidden]{display:none}
.czf-card b{font-size:1.3rem}.czf-card small{color:#a07a5e}.czf-card p{margin:4px 0;font-style:italic;color:#7a5a44;font-size:.9rem}
.czf-card .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.czf-fishic{width:120px;animation:czfloaty 1.6s ease-in-out infinite alternate}.czf-fishic.sm{width:64px;animation:none;font-size:2rem;text-align:center}
.czf-fishic svg{width:100%;height:auto;display:block}
.czf-rar{padding:2px 10px;border-radius:999px;font-weight:800;font-size:.75rem;background:#eef0e4;color:#6a7a4a}
.czf-rar.r-Selten{background:#e4f0ff;color:#3d6db0}.czf-rar.r-Episch{background:#f0e4ff;color:#7a4ab0}.czf-rar.r-Legendär{background:#fff2c8;color:#b0781e}.czf-rar.r-Müll{background:#eee;color:#888}
.czf-book{position:absolute;inset:0;display:grid;place-items:center;background:rgba(90,61,43,.35)}
.czf-book[hidden]{display:none}
.czf-bookbox{width:min(520px,94%);max-height:90%;overflow:auto;display:grid;gap:10px;padding:16px;border-radius:24px;background:#fbeee0}
.czf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.czf-entry{display:grid;justify-items:center;gap:2px;padding:10px;border-radius:16px;background:#fff;text-align:center;box-shadow:0 3px 0 #efd6bf}
.czf-entry.unk{opacity:.6}.czf-entry b{font-size:.85rem}.czf-entry small{font-size:.72rem;color:#a07a5e}.czf-entry em{font-style:normal;font-size:.7rem;font-weight:800;color:#3d8a5e}
`;
[
  ['apet27', '🎣', 'Petri Heil', 'Fang deinen ersten Fisch am Teich.', () => !!S.home && (S.home.fishCaught || 0) >= 1],
  ['apet28', '🛶', 'Anglerkönigin', 'Fang 50 Fische am Teich.', () => !!S.home && (S.home.fishCaught || 0) >= 50],
  ['apet29', '🌕', 'Mondfischer', 'Fang den legendären Mondfisch.', () => !!S.home && !!(S.home.book || {}).moon],
  ['apet30', '📖', 'Volles Fischbuch', 'Trag jeden Fisch (und jeden Unsinn) ins Fischbuch ein.', () => !!S.home && POND_FISH.every(f => (S.home.book || {})[f.id])]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

/* ================================================================
   KATZENZIMMER: Fotomodus – ein Polaroid deiner Katzen
   ================================================================ */
function czImgOf(svgEl) {
  return new Promise(res => {
    const im = new Image();
    let src = svgEl.outerHTML;
    if (src.indexOf('xmlns=') < 0) src = src.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  });
}
async function czPhoto() {
  petTask('photo');
  const sc = document.getElementById('cz-scene'), p = S.pet;
  if (!sc || !p) return;
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('📸 Foto') + '<div class="cz-photo"><div class="cz-photowait">📸 Klick … das Foto wird entwickelt …</div></div></div>');
  const sr = sc.getBoundingClientRect();
  const scale = 2, pad = 26, cap = 84;
  const W = Math.round(sr.width), Hh = Math.round(sr.height);
  const cv = document.createElement('canvas');
  cv.width = (W + pad * 2) * scale; cv.height = (Hh + pad + cap) * scale;
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W + pad * 2, Hh + pad + cap);
  ctx.save();
  rr(ctx, pad, pad, W, Hh, 14); ctx.clip();
  ctx.fillStyle = '#f3d4b8'; ctx.fillRect(pad, pad, W, Hh);
  // Ebenen in Reihenfolge einsammeln
  const items = [];
  sc.querySelectorAll('.cz-layer.l0 svg, .cz-layer.l1 svg, .cz-layer.lsh svg, #cz-catwrap .cz-catbox svg.cz-cat, .cz-layer.l2 svg, #cz-otherwrap .cz-catbox svg.cz-cat, .cz-boxfront').forEach(el => items.push(el));
  for (const el of items) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const im = await czImgOf(el);
    if (im) { try { ctx.drawImage(im, pad + r.left - sr.left, pad + r.top - sr.top, r.width, r.height); } catch (e) {} }
  }
  const vg = ctx.createRadialGradient(pad + W / 2, pad + Hh * 0.45, Math.min(W, Hh) * 0.4, pad + W / 2, pad + Hh * 0.45, Math.max(W, Hh) * 0.75);
  vg.addColorStop(0, 'rgba(70,40,20,0)'); vg.addColorStop(1, 'rgba(70,40,20,.25)');
  ctx.fillStyle = vg; ctx.fillRect(pad, pad, W, Hh);
  ctx.restore();
  // Beschriftung
  const names = petAll().map(x => x.name);
  const title = names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1] : names[0];
  ctx.fillStyle = '#5a3d2b';
  ctx.font = '800 ' + Math.min(26, W / 16) + 'px "Segoe Print","Bradley Hand","Comic Sans MS",ui-rounded,system-ui,sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title + ' ♡', pad + W / 2, Hh + pad + cap * 0.42);
  ctx.fillStyle = '#b08a6e';
  ctx.font = '600 ' + Math.min(15, W / 28) + 'px ui-rounded,system-ui,sans-serif';
  ctx.fillText(new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · Katzenzimmer', pad + W / 2, Hh + pad + cap * 0.74);
  let url;
  try { url = cv.toDataURL('image/png'); } catch (e) { czSheet(''); czToast('Das Foto konnte auf diesem Gerät leider nicht erstellt werden.'); return; }
  cz.photo = cv;
  H().photos = (H().photos || 0) + 1;
  sfx('pop');
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('📸 Foto') + '<div class="cz-photo"><img src="' + url + '" alt="Foto deiner Katzen"></div>' +
    '<div class="cz-tbs" style="justify-content:center"><button class="cz-tb go" data-cz="photoshare">📤 Teilen / Sichern</button><button class="cz-tb" data-cz="photodl">⬇️ Herunterladen</button></div>' +
    '<div class="cz-tip">Auf dem iPhone: „Teilen“ antippen und dann „Bild sichern“ – schon ist das Foto in deiner Galerie.</div></div>');
  checkAch(); save();
}
function czPhotoOut(share) {
  const cv = cz.photo;
  if (!cv) return;
  const name = 'Katzenfoto-' + dayKey() + '.png';
  cv.toBlob(b => {
    if (!b) return;
    const file = typeof File === 'function' ? new File([b], name, { type: 'image/png' }) : null;
    if (share && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Mein Katzenzimmer' }).catch(() => {});
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }, 'image/png');
}
const CSS_PET_PHOTO = `
.cz-photo{display:grid;place-items:center;min-height:180px}
.cz-photo img{width:100%;max-width:460px;height:auto;border-radius:6px;box-shadow:0 12px 30px rgba(90,58,36,.3);transform:rotate(-1.5deg);animation:czdevelop .9s ease-out}
@keyframes czdevelop{from{filter:brightness(1.8) saturate(0);opacity:.3}to{filter:none;opacity:1}}
.cz-photowait{font-weight:800;color:#a07a5e;animation:czlow 1s ease-in-out infinite;padding:30px;border-radius:16px}
.cz{animation:czopen .35s ease-out}
@keyframes czopen{from{opacity:0;transform:scale(.985)}to{opacity:1;transform:none}}
#cc-petbtn{display:inline-flex;align-items:center;gap:8px}
#cc-petbtn .cz-mini{width:22px;height:22px;box-shadow:0 0 0 2px #1c1530}
#cc-petbtn .cz-minis{display:inline-flex}
#cc-petbtn .cz-minis .cz-mini+.cz-mini{margin-left:-8px}
`;
A('apet31', 'Kätzchen', '📸', 'Erinnerungsfoto', 'Mach ein Foto im Katzenzimmer.', () => !!S.home && (S.home.photos || 0) >= 1);
ACH_BY_ID.apet31 = ACH[ACH.length - 1];

/* ================================================================
   KATZENZIMMER: Lebendiges Verhalten – herumhüpfen, aus dem Fenster
   schauen, Schmetterlinge jagen, putzen, gähnen, Augen folgen dir
   ================================================================ */
const CZ_SPOTS = {
  rug: { left: 31, bottom: 4, w: 38, name: 'Teppich' },
  sill: { left: 45, bottom: 57.5, w: 18, name: 'Fensterbank' },
  tower: { left: 83, bottom: 44, w: 16, name: 'Kratzturm' },
  bedsit: { left: 9, bottom: 13, w: 25, name: 'Körbchen' },
  lawn: { left: 36, bottom: 3, w: 28, name: 'Wiese' },
  path: { left: 43.5, bottom: 31, w: 13, name: 'Weg' },
  wall: { left: 79, bottom: 43, w: 13, name: 'Mauer' }
};
function czSpotsAvail() {
  if (cz.place === 'garden') return ['lawn', 'lawn', 'path'].concat((S.pets2 || []).length < 3 ? ['wall'] : []);
  const r = petRoom(), n = (S.pets2 || []).length, sleepOther = (S.pets2 || []).some(o => o.sleep);
  const out = ['rug', 'rug'];
  if (n < 3) out.push('sill');
  if (r.tree === 'tower') out.push('tower');
  if (!sleepOther) out.push('bedsit');
  return out;
}
const GARDEN_SPOTS = ['lawn', 'path', 'wall'];
const GARDEN_SLOTS = [
  { left: 19, bottom: 23, w: 18 },
  { left: 63, bottom: 23, w: 18 },
  { left: 79, bottom: 43, w: 13, sill: true }
];
function czSpotStyle(base) {
  const garden = cz.place === 'garden';
  let s = cz.spot || 'rug';
  if (base) s = garden ? 'lawn' : 'rug';
  if (garden && GARDEN_SPOTS.indexOf(s) < 0) s = 'lawn';
  if (!garden && GARDEN_SPOTS.indexOf(s) >= 0) s = 'rug';
  const sp = CZ_SPOTS[s];
  if (!sp || s === 'rug') return '';
  return 'left:' + sp.left + '%;bottom:' + sp.bottom + '%;width:' + sp.w + '%';
}
function czMainBox() { return document.querySelector('#cz-catwrap .cz-catbox:not(.other)'); }
function czMoveTo(spot, after) {
  const el = czMainBox(), sp = CZ_SPOTS[spot];
  if (!el || !sp || cz.busy) return;
  if (cz.pose === 'box') return;
  cz.spot = spot;
  cz.pose = 'sit';
  el.classList.add('hopping');
  el.style.left = sp.left + '%'; el.style.bottom = sp.bottom + '%'; el.style.width = sp.w + '%';
  cz.moving = true;
  setTimeout(() => {
    cz.moving = false;
    const e2 = czMainBox(); if (e2) e2.classList.remove('hopping');
    czCatUpdate(true);
    if (after) after();
  }, 950);
  sfx('hop');
}
/* ---------- Augen folgen dem Finger / der Maus ---------- */
function czLookAt(x, y) {
  const el = czMainBox();
  if (!el) return;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height * 0.35;
  el.style.setProperty('--lx', clamp((x - cx) / (r.width * 1.2), -1, 1).toFixed(2));
  el.style.setProperty('--ly', clamp((y - cy) / (r.height * 1.2), -1, 1).toFixed(2));
  cz.lookT = petNow();
}
function czLookReset() {
  const el = czMainBox();
  if (el && petNow() - (cz.lookT || 0) > 2500 && !cz.bug) { el.style.setProperty('--lx', 0); el.style.setProperty('--ly', 0); }
}
/* ---------- Schmetterling / Vogel ---------- */
const BUG_SVG = {
  fly: '<svg viewBox="0 0 40 30"><g class="cz-wing"><ellipse cx="13" cy="10" rx="10" ry="7" fill="#f6b6c8" stroke="#d0567c" stroke-width="1.5"/><ellipse cx="14" cy="21" rx="7" ry="5" fill="#ffd6e2" stroke="#d0567c" stroke-width="1.5"/></g><g class="cz-wing r"><ellipse cx="27" cy="10" rx="10" ry="7" fill="#f6b6c8" stroke="#d0567c" stroke-width="1.5"/><ellipse cx="26" cy="21" rx="7" ry="5" fill="#ffd6e2" stroke="#d0567c" stroke-width="1.5"/></g><rect x="18.5" y="6" width="3" height="20" rx="1.5" fill="#5a3d2b"/><path d="M20 6l-4-5M20 6l4-5" stroke="#5a3d2b" stroke-width="1.2"/></svg>',
  bird: '<svg viewBox="0 0 50 34"><path d="M8 20q10-14 24-6l10-4-6 8q-2 10-16 10Q8 28 8 20Z" fill="#7aa6c8"/><path class="cz-wing" d="M18 18q6-16 18-12q-8 8-18 12Z" fill="#5b8ab0"/><circle cx="35" cy="14" r="1.8" fill="#1c1410"/><path d="M42 15l6 1-6 2Z" fill="#f2b14e"/><path d="M14 26l-4 4M18 27l-2 5" stroke="#f2b14e" stroke-width="1.6"/></svg>'
};
function czBug(kind) {
  const sc = document.getElementById('cz-scene'), fx = document.getElementById('cz-fx');
  if (!sc || !fx || cz.bug || reducedMotion()) return;
  const e = document.createElement('div');
  e.className = 'cz-bug ' + kind;
  e.innerHTML = BUG_SVG[kind];
  fx.appendChild(e);
  const t0 = performance.now(), dur = kind === 'bird' ? 4200 : 6500;
  const win = kind === 'bird';
  cz.bug = { el: e, kind: kind };
  const step = (t) => {
    if (!e.isConnected) { cz.bug = null; return; }
    const k = (t - t0) / dur;
    let x, y;
    if (win) { x = 38 + k * 26; y = 16 + Math.sin(k * 9) * 3; }
    else { x = 50 + Math.sin(k * 7.3) * 30 + Math.sin(k * 17) * 6; y = 30 + Math.cos(k * 5.1) * 18 + Math.sin(k * 23) * 4; }
    e.style.left = x + '%'; e.style.top = y + '%';
    e.style.transform = 'scaleX(' + (Math.cos(k * 7.3) > 0 ? 1 : -1) + ')';
    const r = e.getBoundingClientRect();
    czLookAt(r.left + r.width / 2, r.top + r.height / 2);
    if (k < 1) requestAnimationFrame(step);
    else { e.remove(); cz.bug = null; czBugEnd(kind); }
  };
  requestAnimationFrame(step);
  if (win) czSay(pick(['*keckert* ekekekek!', '*starrt den Vogel an*', 'Vogel! VOGEL!', '*Schwanz zuckt aufgeregt*']), 3000);
}
function czBugEnd(kind) {
  const p = S.pet;
  if (!p || p.sleep) return;
  H().birds = (H().birds || 0) + (kind === 'bird' ? 1 : 0);
  if (kind === 'fly' && !cz.busy) {
    cz.busy = 'trick-paw'; czCatUpdate(true);
    setTimeout(() => {
      cz.busy = ''; czCatUpdate(true);
      if (Math.random() < 0.5) { czFace('happy', 1800); czSay(pick(['Hab ihn! … Ach nee, er ist weggeflogen.', 'Fast! Beim nächsten Mal!'])); }
      else { czFace('love', 1800); petFx('heart'); petGain('f', 4); czSay(pick(['Ich hab ihn sanft angestupst. Wir sind jetzt Freunde.', '*stolz*'])); }
    }, 1700);
  }
}
/* ---------- Kleine Gewohnheiten ---------- */
function czGroom() {
  if (cz.busy || cz.pose !== 'sit') return;
  cz.busy = 'groom'; czFace('lick', 2600);
  czCatUpdate(true);
  setTimeout(() => { cz.busy = ''; czCatUpdate(true); if (Math.random() < 0.4) czSay(pick(['*putzt sich gründlich*', 'Schönheit braucht Zeit.', '*leck leck*'])); }, 2600);
  petGain('c', 2);
}
function czYawn() {
  if (cz.busy) return;
  cz.busy = cz.pose === 'sit' ? 'stretch' : 'yawnonly';
  czFace('yawn', 2200);
  czCatUpdate(true);
  setTimeout(() => { cz.busy = ''; czCatUpdate(true); }, 2300);
  czVoice((c, out, t) => { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(760, t + 0.4); o.frequency.linearRampToValueAtTime(380, t + 1.1); f.type = 'lowpass'; f.frequency.value = 1400; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 1.2); });
}
function czLoveBlink() {
  if (cz.busy) return;
  czFace('love', 1700);
  const el = czMainBox(); if (el) { el.classList.remove('lovebl'); void el.offsetWidth; el.classList.add('lovebl'); }
  if (!cz.blinkTold) { cz.blinkTold = 1; czSay('*blinzelt dich ganz langsam an* (Das heißt bei Katzen: Ich hab dich lieb!)', 3600); }
  else czSay(pick(['*blinzelt langsam*', '💕']), 1800);
}
/* ---------- Bauch-Falle beim Schlafen auf dem Rücken ---------- */
function czBellyTap() {
  const p = S.pet, el = document.querySelector('#cz-catwrap .cz-catbox.sleep');
  if (!p || !el || cz.sleepPose !== 'belly') return false;
  if (Math.random() < 0.55) {
    el.classList.add('kick');
    czSay(pick(['Bauch-Falle! 😼', '*packt deine Hand und tritt*', 'HA! Reingefallen!']), 2200);
    czHiss();
    setTimeout(() => el.classList.remove('kick'), 1600);
    H().traps = (H().traps || 0) + 1;
  } else { czPurr(); petFx('heart'); czSay(pick(['Prrr … *dreht sich genüsslich*', '*schnurrt im Schlaf*'])); petGain('f', 2); }
  return true;
}
/* ---------- Zwei Katzen zusammen ---------- */
function czTogether() {
  const others = (S.pets2 || []).filter(o => !o.sleep);
  if (!others.length || cz.busy) return;
  const o = pick(others);
  const boxes = document.querySelectorAll('#cz-otherwrap .cz-catbox.other');
  const ob = [...boxes].find(b => b.getAttribute('data-i') === String(S.pets2.indexOf(o)));
  const r = Math.random();
  if (r < 0.5) {
    // Fangen spielen
    const me = czMainBox();
    [me, ob].forEach(b => { if (b) { b.classList.remove('pounce'); void b.offsetWidth; b.classList.add('pounce'); } });
    czToyFx('t-zoom', '<span>💨</span>', 900);
    czSay(pick(['Fang mich doch, ' + o.name + '!', '*jagt ' + o.name + ' durchs Zimmer*', o.name + ' hat angefangen!']), 2400);
    petGain('f', 5); o.f = Math.min(100, o.f + 5);
  } else {
    czFace('love', 2200);
    czHearts(6);
    czSay(pick(['*putzt ' + o.name + ' liebevoll das Ohr*', '*kuschelt sich an ' + o.name + '*', '*stupst ' + o.name + ' mit der Nase an*']), 2600);
    petGain('c', 3); o.c = Math.min(100, o.c + 4);
  }
}
/* ---------- Ein Schritt im Tagesablauf (1× pro Sekunde) ---------- */
function czLife() {
  const p = S.pet;
  if (!p || p.sleep || cz.busy || cz.brush || cz.moving || cz.play) return false;
  if (cz.face && petNow() < cz.face.until) return false;
  czLookReset();
  const r = Math.random(), garden = cz.place === 'garden';
  if (r < 0.012) { const sp = pick(czSpotsAvail().filter(x => x !== cz.spot)); if (sp) czMoveTo(sp, () => { if (sp === 'sill' && Math.random() < 0.7) setTimeout(() => czBug('bird'), 400); else if (sp === 'tower') czSay(pick(['Von hier oben sehe ich alles!', '*thront majestätisch*'])); else if (sp === 'bedsit') czSay(pick(['*tritt das Kissen weich*', 'Mein Körbchen!'])); }); return true; }
  if (r < 0.02) { czGroom(); return true; }
  if (r < 0.025) { czYawn(); return true; }
  if (r < 0.03) { czLoveBlink(); return true; }
  if (r < (garden ? 0.045 : 0.034)) { czBug('fly'); return true; }
  if (r < 0.042 && cz.spot !== 'sill' && cz.spot !== 'tower') { czPose('sphinx', rnd(20, 45)); return true; }
  if (r < 0.048 && (S.pets2 || []).length) { czTogether(); return true; }
  if (cz.spot === 'sill' && r < 0.06) { czBug('bird'); return true; }
  return false;
}
const CSS_PET_LIFE = `
.cz-catwrap .cz-catbox:not(.other){transition:left .9s cubic-bezier(.45,.05,.35,1),bottom .9s cubic-bezier(.45,.05,.35,1),width .9s ease}
.cz-catbox.hopping svg.cz-cat{animation:czhopmove .9s ease-in-out}
@keyframes czhopmove{0%{transform:none}15%{transform:scale(1.06,.9)}50%{transform:translateY(-22%) scale(.97,1.05)}85%{transform:scale(1.05,.92)}100%{transform:none}}
.cz-bug{position:absolute;width:clamp(38px,9vw,60px);z-index:5;pointer-events:none;filter:drop-shadow(0 3px 3px rgba(60,30,10,.25))}
.cz-bug.bird{width:clamp(30px,6vw,46px)}
.cz-bug svg{width:100%;height:auto;display:block}
.cz-bug .cz-wing{transform-box:fill-box;transform-origin:100% 50%;animation:czflap .14s ease-in-out infinite alternate}
.cz-bug .cz-wing.r{transform-origin:0 50%}
.cz-bug.bird .cz-wing{transform-origin:50% 100%;animation-duration:.18s}
@keyframes czflap{from{transform:scaleX(1)}to{transform:scaleX(.25)}}
.cz-toy.t-zoom{left:46%;top:58%;animation:czfloat .9s ease-out forwards}
`;
[
  ['apet32', '🐦', 'Vogelbeobachterin', 'Deine Katze hat 5 Vögel vom Fenster aus beobachtet.', () => !!S.home && (S.home.birds || 0) >= 5],
  ['apet33', '😼', 'Bauch-Falle!', 'Tappe in die Bauch-Falle einer schlafenden Katze.', () => !!S.home && (S.home.traps || 0) >= 1, true]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

/* ================================================================
   KATZENZIMMER: Mehr zu tun – Tagesaufgaben, Garten, Kochen,
   Katzenschau mit Pokalen
   ================================================================ */
const GARDEN_CROPS = [
  { id: 'grass', n: 'Katzengras', ic: '🌱', cost: 3, min: 10, y: 3, txt: 'Wächst superschnell. Gut für die Verdauung.' },
  { id: 'catnip', n: 'Katzenminze', ic: '🌿', cost: 5, min: 20, y: 2, txt: 'Macht Katzen ganz albern.' },
  { id: 'carrot', n: 'Möhren', ic: '🥕', cost: 6, min: 30, y: 3, txt: 'Knackig und süß.' },
  { id: 'berry', n: 'Erdbeeren', ic: '🍓', cost: 8, min: 45, y: 3, txt: 'Für Nachtisch und Salat.' },
  { id: 'sunflower', n: 'Sonnenblume', ic: '🌻', cost: 10, min: 120, y: 1, txt: 'Bringt beim Ernten 30 Katzentaler.', coins: 30 },
  { id: 'pumpkin', n: 'Kürbis', ic: '🎃', cost: 15, min: 180, y: 1, txt: 'Groß, rund, perfekt für Suppe.' }
];
const CROP = {}; GARDEN_CROPS.forEach(c => { CROP[c.id] = c; });
const RECIPES = [
  { id: 'smoothie', n: 'Katzengras-Smoothie', ic: '🥤', need: { grass: 2 }, h: 12, f: 14, c: 6, xp: 6, txt: 'Grün, gesund, überraschend lecker.' },
  { id: 'cookies', n: 'Katzenminz-Kekse', ic: '🍪', need: { catnip: 2, carrot: 1 }, h: 14, f: 30, xp: 10, goofy: 1, txt: 'Achtung: macht albern!' },
  { id: 'salad', n: 'Erdbeer-Fischsalat', ic: '🥗', need: { berry: 2, anyfish: 1 }, h: 35, f: 25, xp: 14, txt: 'Fruchtig mit frischem Fisch.' },
  { id: 'pan', n: 'Lachs-Möhren-Pfanne', ic: '🍳', need: { salmon: 1, carrot: 2 }, h: 50, f: 30, xp: 20, txt: 'Brutzelt herrlich.' },
  { id: 'sushi', n: 'Sushi-Platte', ic: '🍣', need: { carp: 1, salmon: 1, grass: 1 }, h: 60, f: 45, xp: 28, txt: 'Wie im feinsten Restaurant.' },
  { id: 'soup', n: 'Kürbis-Thunfisch-Suppe', ic: '🍲', need: { pumpkin: 1, tuna: 1 }, h: 75, f: 45, xp: 36, txt: 'Wärmt Bauch und Herz.' },
  { id: 'feast', n: 'Mondfisch-Festmahl', ic: '🌙', need: { moon: 1, pumpkin: 1, berry: 2 }, h: 100, f: 70, c: 20, xp: 80, txt: 'Das Beste vom Besten.' }
];
const RECIPE = {}; RECIPES.forEach(r => { RECIPE[r.id] = r; });
const TASK_POOL = [
  { k: 'pet', n: 10, t: 'Streichle deine Katzen 10-mal', ic: '🤲' },
  { k: 'feed', n: 3, t: 'Füttere 3-mal', ic: '🍽️' },
  { k: 'play', n: 5, t: 'Fange 5-mal das Wollknäuel', ic: '🧶' },
  { k: 'trick', n: 3, t: 'Zeige 3 Tricks', ic: '🎓' },
  { k: 'brush', n: 1, t: 'Bürste eine Katze ganz flauschig', ic: '🪮' },
  { k: 'fish', n: 3, t: 'Angle 3 Fische', ic: '🎣' },
  { k: 'water', n: 2, t: 'Gieße 2 Beete im Garten', ic: '💧' },
  { k: 'harvest', n: 1, t: 'Ernte etwas im Garten', ic: '🧺' },
  { k: 'cook', n: 1, t: 'Koche ein Gericht', ic: '👩‍🍳' },
  { k: 'show', n: 1, t: 'Nimm an der Katzenschau teil', ic: '🏆' },
  { k: 'photo', n: 1, t: 'Mach ein Katzenfoto', ic: '📸' },
  { k: 'bath', n: 1, t: 'Bade eine Katze (viel Glück!)', ic: '🛁' },
  { k: 'plant', n: 2, t: 'Pflanze 2 Samen ein', ic: '🌱' }
];
const SHOW_CATS = [
  { id: 'fluff', n: 'Flauschigstes Fell', ic: '☁️' },
  { id: 'trick', n: 'Bester Trick', ic: '🎓' },
  { id: 'style', n: 'Schönstes Outfit', ic: '🎀' },
  { id: 'happy', n: 'Glücklichste Katze', ic: '😻' }
];
const SHOW_JUDGES = [
  { n: 'Lady Schnurrington', breed: 'white', hat: 'crown' },
  { n: 'Herr Pfotenbach', breed: 'grey', hat: 'bow' },
  { n: 'Madame Miau', breed: 'siam', hat: 'flower' }
];
const SHOW_RIVALS = ['Baron von Flausch', 'Prinzessin Pfötchen', 'Tiger aus der Nachbarschaft', 'Sir Schnurrbart', 'Lilli Samtpfote', 'Gustav Grummel'];

function G() {
  const h = H();
  if (!h.garden) h.garden = { plots: [null, null, null, null], pantry: {}, meals: {}, harvests: 0, cooked: 0 };
  return h.garden;
}
function petMoreLoad(h, o) {
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d;
  h.birds = Math.floor(num(o.birds, 0));
  h.traps = Math.floor(num(o.traps, 0));
  const g = obj(o.garden);
  h.garden = { plots: [0, 1, 2, 3].map(i => { const p = obj((g.plots || [])[i]); return CROP[p.id] && num(p.t0, 0) ? { id: p.id, t0: p.t0, w: num(p.w, 0) } : null; }), pantry: {}, meals: {}, harvests: Math.floor(num(g.harvests, 0)), cooked: Math.floor(num(g.cooked, 0)), feastEver: g.feastEver ? 1 : 0 };
  Object.keys(obj(g.pantry)).forEach(k => { if (CROP[k]) h.garden.pantry[k] = Math.floor(num(g.pantry[k], 0)); });
  Object.keys(obj(g.meals)).forEach(k => { if (RECIPE[k]) h.garden.meals[k] = Math.floor(num(g.meals[k], 0)); });
  const t = obj(o.tasks);
  h.tasks = typeof t.day === 'string' ? { day: t.day, list: (Array.isArray(t.list) ? t.list : []).filter(x => x && TASK_POOL.some(p => p.k === x.k)).slice(0, 3).map(x => ({ k: x.k, n: Math.floor(num(x.n, 1)), have: Math.floor(num(x.have, 0)), done: !!x.done })), bonus: !!t.bonus } : null;
  h.taskDays = Math.floor(num(o.taskDays, 0));
  h.showDay = typeof o.showDay === 'string' ? o.showDay : '';
  const tr = obj(o.trophies);
  h.trophies = { gold: Math.floor(num(tr.gold, 0)), silver: Math.floor(num(tr.silver, 0)), bronze: Math.floor(num(tr.bronze, 0)) };
  h.shows = Math.floor(num(o.shows, 0));
}

/* ---------- Tagesaufgaben ---------- */
function petTasks() {
  const h = H(), d = dayKey();
  if (!h.tasks || h.tasks.day !== d) {
    let seed = 0; for (const ch of d) seed = (seed * 31 + ch.charCodeAt(0)) % 100003;
    const pool = TASK_POOL.slice(), list = [];
    while (list.length < 3) { seed = (seed * 9301 + 49297) % 233280; const k = Math.floor(seed / 233280 * pool.length); const t = pool.splice(k, 1)[0]; list.push({ k: t.k, n: t.n, have: 0, done: false }); }
    h.tasks = { day: d, list: list, bonus: false };
  }
  return h.tasks;
}
function petTask(k, n) {
  if (!S.home || !S.pet) return;
  const ts = petTasks();
  let changed = false;
  ts.list.forEach(t => { if (t.k === k && t.have < t.n) { t.have = Math.min(t.n, t.have + (n || 1)); changed = true; if (t.have >= t.n) setTimeout(() => czToast('📋 Aufgabe geschafft: ' + TASK_POOL.find(p => p.k === k).t + '! Hol dir die Belohnung ab.'), 400); } });
  if (changed) czTasksRefresh();
}
function czTasksHtml() {
  const ts = petTasks();
  const all = ts.list.every(t => t.done);
  return '<div class="cz-tasks" id="cz-tasks"><div class="cz-taskhead"><b>📋 Tagesaufgaben</b><small>' + (all ? (ts.bonus ? '✨ Alles erledigt – bis morgen!' : '') : ts.list.filter(t => t.done).length + ' / 3 · alle drei: +50 🪙 Bonus') + '</small></div>' +
    ts.list.map((t, i) => {
      const P = TASK_POOL.find(p => p.k === t.k), ready = t.have >= t.n && !t.done;
      return '<div class="cz-task' + (t.done ? ' done' : '') + (ready ? ' ready' : '') + '"><span class="ic">' + P.ic + '</span><div><b>' + P.t + '</b><div class="cz-bar mini"><i style="width:' + (t.have / t.n * 100) + '%"></i></div></div>' +
        (t.done ? '<em class="ok">✓</em>' : ready ? '<button class="cz-claim" data-cz="taskclaim" data-i="' + i + '">+20 🪙</button>' : '<em>' + t.have + '/' + t.n + '</em>') + '</div>';
    }).join('') + '</div>';
}
function czTasksRefresh() {
  const el = document.getElementById('cz-tasks');
  if (el) el.outerHTML = czTasksHtml();
}
function petTaskClaim(i) {
  const ts = petTasks(), t = ts.list[i];
  if (!t || t.done || t.have < t.n) return;
  t.done = true;
  const c = addCoins(20);
  petXp(10);
  sfx('up');
  czToast('📋 +' + c + ' Katzentaler, +10 Freundschaft!');
  if (ts.list.every(x => x.done) && !ts.bonus) {
    ts.bonus = true;
    H().taskDays = (H().taskDays || 0) + 1;
    const b = addCoins(50);
    setTimeout(() => { czToast('🌟 Alle Tagesaufgaben geschafft! +' + b + ' Bonus-Taler'); petFx('lvl'); sfx('rare'); }, 900);
    petLog('📋 Alle Tagesaufgaben erledigt!');
  }
  czTasksRefresh();
  const co = document.getElementById('cz-coins'); if (co) co.textContent = '🪙 ' + fmt(S.coins);
  save();
}

/* ---------- Garten ---------- */
function plotProg(pl, now) {
  if (!pl) return 0;
  const dur = CROP[pl.id].min * 60000;
  const p = pl.w ? (Math.min(pl.w, now) - pl.t0) / dur + 2 * Math.max(0, now - pl.w) / dur : (now - pl.t0) / dur;
  return clamp(p, 0, 1);
}
function plotStage(pl, now) { if (!pl) return -1; const p = plotProg(pl, now); return p >= 1 ? 3 : p >= 0.55 ? 2 : p >= 0.15 ? 1 : 0; }
function czGardenSig() {
  if (cz.place !== 'garden' || !S.home) return '';
  const now = petNow();
  return G().plots.map(p => p ? p.id + plotStage(p, now) + (p.w ? 'w' : '') : '-').join(',');
}
function czGoPlace(pl) {
  if (cz.busy || cz.brush) return;
  if (pl === 'garden' && S.pet.sleep) { czSay('Zzz … (erst wecken)'); return; }
  cz.place = pl;
  cz.spot = pl === 'garden' ? 'lawn' : 'rug';
  cz.pose = 'sit';
  if (cz.play) petPlayEnd();
  cz.sig = '';
  czRender(true);
  sfx('swish');
  setTimeout(() => czSay(pl === 'garden' ? pick(['Frische Luft! 🌻', 'Ooh, Schmetterlinge!', 'Der Garten! Mein Revier!', '*schnuppert an allem*']) : pick(['Wieder drinnen. Gemütlich!', '*rollt sich auf den Teppich*'])), 350);
}
function gardenPlantSVG(id, st, x, y, s) {
  const g = (inner) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + inner + '</g>';
  if (st === 0) return g('<ellipse cx="0" cy="0" rx="16" ry="6" fill="#5a3a22"/><circle cx="-5" cy="-2" r="2" fill="#c9a46a"/><circle cx="4" cy="-3" r="2" fill="#c9a46a"/>');
  const leaf = (a, l, c) => '<path d="M0 0q' + (l * 0.5) + ' -' + (l * 0.45) + ' ' + l + ' 0q-' + (l * 0.5) + ' ' + (l * 0.35) + ' -' + l + ' 0Z" fill="' + c + '" transform="rotate(' + a + ')"/>';
  const sprout = '<path d="M0 0v-16" stroke="#5f9a3e" stroke-width="3"/><g transform="translate(0 -16)">' + leaf(-150, 16, '#7cc05a') + leaf(-30, 16, '#8fd06a') + '</g>';
  if (st === 1) return g(sprout);
  if (id === 'grass') {
    const n = st === 2 ? 7 : 11, hgt = st === 2 ? 30 : 48;
    let b = ''; for (let k = 0; k < n; k++) { const dx = (k - n / 2) * 3.4, hh = hgt * (0.7 + ((k * 37) % 10) / 30); b += '<path d="M' + dx + ' 0q' + (dx * 0.4) + ' -' + (hh * 0.6) + ' ' + (dx * 0.9 + (k % 2 ? 4 : -4)) + ' -' + hh + '" stroke="' + (k % 3 ? '#6fbf4a' : '#8fd468') + '" stroke-width="3.2" fill="none" stroke-linecap="round"/>'; }
    return g(b);
  }
  if (id === 'catnip') {
    const hgt = st === 2 ? 32 : 46;
    let b = '<path d="M0 0v-' + hgt + 'M0 -10l-8 -14M0 -14l9 -12" stroke="#5e8f45" stroke-width="3" fill="none"/>';
    for (let k = 0; k < 4; k++) b += '<g transform="translate(0 -' + (8 + k * hgt / 4.6) + ')">' + leaf(-160 + k * 4, 13 - k, '#7fb86a') + leaf(-20 - k * 4, 13 - k, '#92c87a') + '</g>';
    if (st === 3) b += '<g fill="#b9a2e6">' + [[0, -hgt], [-8, -26], [9, -28]].map(p => '<ellipse cx="' + p[0] + '" cy="' + (p[1] - 4) + '" rx="4" ry="8"/>').join('') + '</g>';
    return g(b);
  }
  if (id === 'carrot') {
    let b = '';
    for (let k = 0; k < 5; k++) b += '<path d="M0 0q' + ((k - 2) * 6) + ' -18 ' + ((k - 2) * 10) + ' -' + (st === 2 ? 26 : 38) + '" stroke="#6fbf4a" stroke-width="3" fill="none"/><circle cx="' + ((k - 2) * 10) + '" cy="-' + (st === 2 ? 26 : 38) + '" r="5" fill="#86cc60"/>';
    if (st === 3) b = '<path d="M-9 -2q9 6 18 0l-3 10h-12Z" fill="#f08a2c"/><path d="M-6 2h12" stroke="#c96a1a" stroke-width="1.5"/>' + b;
    return g(b);
  }
  if (id === 'berry') {
    let b = '';
    [[-14, -14], [0, -22], [14, -14], [-6, -8], [8, -6]].forEach((p, k) => { b += '<path d="M0 0L' + p[0] + ' ' + p[1] + '" stroke="#5e9a3e" stroke-width="2.4"/><g transform="translate(' + p[0] + ' ' + p[1] + ')">' + leaf(-90 + (k - 2) * 30, 12, k % 2 ? '#78b858' : '#5fa042') + '</g>'; });
    if (st === 3) [[-12, -4], [10, -2], [2, 2]].forEach(p => { b += '<g transform="translate(' + p[0] + ' ' + p[1] + ')"><path d="M-6 -4q6 -4 12 0q0 10 -6 14q-6 -4 -6 -14Z" fill="#e8384a"/><path d="M-4 -6l4 3 4 -3" stroke="#5fa042" stroke-width="2.4" fill="none"/><g fill="#ffd36a"><circle cx="-2" cy="0" r=".9"/><circle cx="2" cy="3" r=".9"/><circle cx="0" cy="6" r=".9"/></g></g>'; });
    else b += '<circle cx="-8" cy="-4" r="3" fill="#fff"/><circle cx="-8" cy="-4" r="1.2" fill="#ffd36a"/>';
    return g(b);
  }
  if (id === 'sunflower') {
    const hgt = st === 2 ? 60 : 120;
    let b = '<path d="M0 0v-' + hgt + '" stroke="#5a8f3a" stroke-width="5"/><g transform="translate(0 -' + (hgt * 0.35) + ')">' + leaf(-170, 24, '#6fae4a') + '</g><g transform="translate(0 -' + (hgt * 0.55) + ')">' + leaf(-12, 24, '#7cc05a') + '</g>';
    if (st === 3) { b += '<g transform="translate(0 -' + hgt + ')" class="cz-sunfl">'; for (let k = 0; k < 14; k++) b += '<ellipse cx="0" cy="-22" rx="7" ry="15" fill="' + (k % 2 ? '#ffc93a' : '#ffd95a') + '" transform="rotate(' + (k * 360 / 14) + ')"/>'; b += '<circle r="15" fill="#7a4a22"/><circle r="10" fill="#5a3416"/><g fill="#9a6a3a">' + [0, 60, 120, 180, 240, 300].map(a => '<circle cx="' + (Math.cos(a / 57.3) * 6).toFixed(1) + '" cy="' + (Math.sin(a / 57.3) * 6).toFixed(1) + '" r="1.4"/>').join('') + '</g></g>'; }
    else b += '<circle cy="-' + hgt + '" r="9" fill="#8fc65a"/>';
    return g(b);
  }
  if (id === 'pumpkin') {
    let b = '<path d="M-30 0q10 -16 30 -10q18 -10 34 4" stroke="#5e9a3e" stroke-width="3.5" fill="none"/>';
    [[-28, -10], [30, -12], [0, -20]].forEach((p, k) => { b += '<g transform="translate(' + p[0] + ' ' + p[1] + ')"><circle r="' + (st === 2 ? 9 : 11) + '" fill="' + (k % 2 ? '#6fae4a' : '#5f9a3e') + '"/><path d="M-6 0h12M0 -6v12" stroke="#4e8a32" stroke-width="1.5"/></g>'; });
    if (st === 3) b += '<g transform="translate(0 -12)"><ellipse cx="-12" cy="0" rx="14" ry="17" fill="#e8822a"/><ellipse cx="12" cy="0" rx="14" ry="17" fill="#e8822a"/><ellipse cx="0" cy="0" rx="14" ry="18" fill="#f49a3a"/><path d="M0 -17q2 -8 7 -10" stroke="#6a8f3a" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="-4" cy="-6" rx="4" ry="7" fill="#fff" opacity=".25"/></g>';
    else b += '<circle cx="0" cy="-8" r="5" fill="#ffd34a"/>';
    return g(b);
  }
  return g(sprout);
}
const GARDEN_BEDS = [
  { x: 150, y: 470, w: 220, s: 0.85 },
  { x: 630, y: 470, w: 220, s: 0.85 },
  { x: 20, y: 610, w: 280, s: 1.08 },
  { x: 700, y: 610, w: 280, s: 1.08 }
];
function gardenBedSVG(i, now) {
  const b = GARDEN_BEDS[i], pl = G().plots[i], st = plotStage(pl, now), d = b.s;
  const hgt = 34 * d, cx = b.x + b.w / 2;
  let s = '<g data-cz="plot" data-i="' + i + '" class="cz-hit cz-plot">' +
    '<ellipse cx="' + cx + '" cy="' + (b.y + hgt + 6) + '" rx="' + (b.w * 0.56) + '" ry="' + (12 * d) + '" fill="#2a4a1a" opacity=".25"/>' +
    '<path d="M' + b.x + ' ' + b.y + 'h' + b.w + 'l-6 ' + hgt + 'H' + (b.x + 6) + 'Z" fill="#a8764a"/>' +
    '<path d="M' + b.x + ' ' + (b.y + hgt * 0.5) + 'h' + b.w + '" stroke="#8a5a34" stroke-width="2.5"/>' +
    [0.02, 0.98].map(f => '<rect x="' + (b.x + b.w * f - 6) + '" y="' + (b.y - 4) + '" width="12" height="' + (hgt + 6) + '" rx="3" fill="#8a5a34"/>').join('') +
    '<ellipse cx="' + cx + '" cy="' + b.y + '" rx="' + (b.w / 2) + '" ry="' + (14 * d) + '" fill="' + (pl && pl.w ? '#3e2616' : '#6a4428') + '"/>' +
    (pl && pl.w ? '<ellipse cx="' + (cx - b.w * 0.15) + '" cy="' + (b.y - 3) + '" rx="' + (b.w * 0.18) + '" ry="' + (3 * d) + '" fill="#fff" opacity=".12"/>' : '');
  if (pl) {
    const xs = pl.id === 'pumpkin' || pl.id === 'sunflower' ? [0] : [-0.28, 0, 0.28];
    xs.forEach((f, k) => { s += gardenPlantSVG(pl.id, st, cx + f * b.w, b.y + 2 + (k % 2) * 3, d * (pl.id === 'sunflower' ? 1.1 : pl.id === 'pumpkin' ? 1.6 : 1.5)); });
    if (st === 3) s += '<g class="cz-ripe">' + [[-0.3, -60], [0.25, -48], [0.05, -80]].map(p => '<path d="M0 -7L2 -2 7 0 2 2 0 7 -2 2 -7 0 -2 -2Z" fill="#fff6b0" transform="translate(' + (cx + p[0] * b.w) + ' ' + (b.y + p[1] * d) + ')"/>').join('') + '</g>';
    else if (!pl.w) s += '<g class="cz-thirst" transform="translate(' + (cx + b.w * 0.42) + ' ' + (b.y - 54 * d) + ') scale(' + d + ')"><circle r="17" fill="#fff" opacity=".92"/><path d="M0 -10q9 11 0 19q-9 -8 0 -19Z" fill="#5ab0e8"/></g>';
  } else {
    s += '<g class="cz-plus" transform="translate(' + cx + ' ' + (b.y - 26 * d) + ') scale(' + d + ')"><circle r="16" fill="#fff" opacity=".85"/><path d="M-7 0h14M0 -7v14" stroke="#6a9a3e" stroke-width="4" stroke-linecap="round"/></g>';
  }
  return s + '</g>';
}
function czGardenLayers() {
  const hr = czSkyHour(), season = czSeason(), now = petNow();
  const night = hr < 6.5 || hr >= 21, dusk = (hr >= 18 && hr < 21) || (hr >= 6.5 && hr < 8);
  const winter = season === 'xmas' || season === 'winter';
  const sky = night ? ['#1d2350', '#3b3f7a'] : dusk ? ['#f6a77a', '#fbd8a6'] : winter ? ['#a9c6e6', '#e6eef8'] : ['#7cc4f0', '#d6efff'];
  const grass = winter ? ['#a8c890', '#cfe0c0'] : ['#8fcf6a', '#5fae48'];
  const open = '<svg class="cz-room" viewBox="0 0 1000 760" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">';
  const defs = '<defs><linearGradient id="czgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient>' +
    '<linearGradient id="czgg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + grass[1] + '"/><stop offset="1" stop-color="' + grass[0] + '"/></linearGradient>' +
    '<radialGradient id="czgsun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".4" stop-color="#ffe27a" stop-opacity=".8"/><stop offset="1" stop-color="#ffe27a" stop-opacity="0"/></radialGradient>' +
    '<filter id="czbl"><feGaussianBlur stdDeviation="8"/></filter></defs>';
  let back = open + defs + '<rect width="1000" height="440" fill="url(#czgs)"/>';
  back += night ? '<circle cx="760" cy="110" r="36" fill="#fff6d8"/><circle cx="776" cy="100" r="34" fill="' + sky[0] + '"/>' + [[120, 60], [300, 120], [460, 50], [620, 150], [900, 70], [220, 200]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.2" fill="#fff" class="cz-twinkle"/>').join('')
    : '<circle cx="770" cy="120" r="110" fill="url(#czgsun)"/><circle cx="770" cy="120" r="40" fill="#fff2a8"/>';
  back += '<g class="cz-cloud" fill="#fff" opacity=".9"><ellipse cx="180" cy="110" rx="70" ry="24"/><ellipse cx="220" cy="94" rx="44" ry="26"/><ellipse cx="520" cy="70" rx="56" ry="18"/><ellipse cx="548" cy="58" rx="30" ry="18"/></g>';
  back += '<path d="M0 340q160 -90 330 -30t340 -40t330 30V440H0Z" fill="' + (winter ? '#d6e4ee' : '#9fcf88') + '"/><path d="M0 380q220 -60 460 -10t540 -20V440H0Z" fill="' + (winter ? '#e6eef4' : '#86c070') + '"/>';
  // Baum hinten rechts
  back += '<path d="M880 430V250" stroke="#7a5236" stroke-width="22"/><path d="M880 300l-40 -40M880 280l36 -36" stroke="#7a5236" stroke-width="10"/>' +
    (winter ? '<g fill="#eef4f8"><circle cx="880" cy="200" r="70"/><circle cx="830" cy="230" r="50"/><circle cx="935" cy="225" r="52"/></g><g fill="#fff"><circle cx="860" cy="170" r="30"/><circle cx="910" cy="190" r="22"/></g>'
      : '<g fill="#5fa04a"><circle cx="880" cy="200" r="76"/><circle cx="824" cy="236" r="54"/><circle cx="940" cy="232" r="56"/></g><g fill="#78b85a"><circle cx="858" cy="172" r="34"/><circle cx="912" cy="196" r="26"/></g>' + (season === 'spring' || season === 'easter' ? '<g fill="#ffc2d6">' + [[850, 190], [900, 160], [930, 230], [830, 240], [880, 250]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6"/>').join('') + '</g>' : '<g fill="#e8384a">' + [[850, 200], [905, 170], [930, 236], [836, 246]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7"/>').join('') + '</g>'));
  // Zaun
  let fence = '<path d="M0 352h1000M0 396h1000" stroke="#d9b98a" stroke-width="10"/>';
  for (let x = 6; x < 1000; x += 46) fence += '<path d="M' + x + ' 430V330l14 -16 14 16V430Z" fill="#f3e2c4" stroke="#c9a676" stroke-width="2"/>' + (winter ? '<path d="M' + (x - 1) + ' 332l15 -18 15 18q-15 -4 -30 0Z" fill="#fff"/>' : '');
  back += fence;
  // Hauswand mit Tür links
  back += '<path d="M0 120h140v320H0Z" fill="#f2d9b8"/><path d="M0 120h150l-10 -14H0Z" fill="#b5654a"/>' +
    '<g data-cz="place" class="cz-hit cz-door"><rect x="22" y="230" width="96" height="200" rx="10" fill="#9a5f3e"/><rect x="32" y="242" width="76" height="80" rx="6" fill="#ffe7b0" opacity=".85"/><path d="M70 242v80M32 282h76" stroke="#9a5f3e" stroke-width="5"/><circle cx="100" cy="350" r="6" fill="#f2c14e"/><text x="70" y="412" text-anchor="middle" font-size="22" font-family="sans-serif" font-weight="800" fill="#fff" opacity=".9">⌂</text></g>' +
    '<rect x="2" y="140" width="40" height="40" rx="4" fill="#bfe0f2" stroke="#fff" stroke-width="5"/>';
  // Steinmauer rechts
  back += '<g><path d="M760 345h200v85H760Z" fill="#b8b0a4"/>' + [[760, 345, 60], [820, 345, 70], [890, 345, 70], [775, 373, 70], [845, 373, 60], [905, 373, 55], [760, 401, 55], [815, 401, 75], [890, 401, 70]].map(r => '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + (r[2] - 4) + '" height="25" rx="7" fill="#cfc7ba" stroke="#9c9488" stroke-width="2"/>').join('') + (winter ? '<path d="M758 346q100 -16 204 0v-6q-100 -14 -204 0Z" fill="#fff"/>' : '<path d="M770 345q10 -20 22 0M930 345q6 -16 14 0" fill="#6fae4a"/>') + '</g>';
  back += '</svg>';
  let mid = open + defs + '<path d="M0 420H1000V760H0Z" fill="url(#czgg)"/>';
  for (let k = 0; k < 7; k++) mid += '<path d="M' + (500 - 60 - k * 140) + ' 760L' + (500 - 12 - k * 22) + ' 420H' + (500 + 12 - k * 22 + 22) + '" fill="none"/><path d="M' + (-300 + k * 260) + ' 760L' + (380 + k * 44) + ' 420L' + (400 + k * 44) + ' 420L' + (-170 + k * 260) + ' 760Z" fill="#fff" opacity="' + (winter ? 0.05 : 0.06) + '"/>';
  // Trittsteine
  [[500, 720, 46], [486, 640, 38], [510, 572, 32], [494, 516, 26], [506, 470, 20], [498, 436, 15]].forEach(s => { mid += '<ellipse cx="' + s[0] + '" cy="' + (s[1] + 4) + '" rx="' + s[2] + '" ry="' + (s[2] * 0.36) + '" fill="#6a7a5a" opacity=".35"/><ellipse cx="' + s[0] + '" cy="' + s[1] + '" rx="' + s[2] + '" ry="' + (s[2] * 0.34) + '" fill="#d8d2c6"/>'; });
  if (winter) mid += '<g fill="#fff" opacity=".75"><ellipse cx="220" cy="560" rx="160" ry="22"/><ellipse cx="800" cy="545" rx="140" ry="18"/><ellipse cx="500" cy="740" rx="420" ry="30"/></g>';
  else mid += '<g>' + [[60, 470, '#ff8fb0'], [420, 445, '#ffd34a'], [580, 450, '#fff'], [940, 470, '#b9a2e6'], [400, 700, '#ffd34a'], [610, 690, '#ff8fb0']].map(f => '<g transform="translate(' + f[0] + ' ' + f[1] + ')"><path d="M0 0v12" stroke="#4e8a32" stroke-width="2"/>' + [0, 72, 144, 216, 288].map(a => '<circle cx="' + (Math.cos(a / 57.3) * 4).toFixed(1) + '" cy="' + (Math.sin(a / 57.3) * 4).toFixed(1) + '" r="3.4" fill="' + f[2] + '"/>').join('') + '<circle r="2.4" fill="#f2b14e"/></g>').join('') + '</g>';
  [0, 1, 2, 3].forEach(i => { mid += gardenBedSVG(i, now); });
  // Gießkanne
  mid += '<g transform="translate(340 690) scale(.9)"><ellipse cx="0" cy="30" rx="42" ry="8" fill="#2a4a1a" opacity=".2"/><path d="M-30 -10h50l-4 40h-42Z" fill="#7fb8d8"/><path d="M20 -2l34 -22" stroke="#7fb8d8" stroke-width="8" stroke-linecap="round"/><path d="M-26 -12q20 -26 40 0" stroke="#5a98b8" stroke-width="6" fill="none"/></g>';
  mid += '</svg>';
  let shade = open + defs;
  if (night) shade += '<rect width="1000" height="760" fill="#1a1846" opacity=".36"/>' + (winter ? '' : '<g class="cz-flies">' + [[200, 500], [420, 380], [700, 460], [860, 560], [300, 640]].map((p, k) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#fff59a" style="animation-delay:-' + k * 0.7 + 's"/>').join('') + '</g>');
  else if (dusk) shade += '<rect width="1000" height="760" fill="#ff9a5c" opacity=".1"/>';
  else shade += '<path d="M620 0L1000 0 1000 380Z" fill="#fff6c8" opacity=".12"/>';
  if (winter && !night) shade += '<g class="cz-snow">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => '<circle cx="' + ((k * 83) % 1000) + '" cy="' + ((k * 57) % 300) + '" r="' + (2 + k % 3) + '" fill="#fff" style="animation-delay:-' + (k * 0.9).toFixed(1) + 's"/>').join('') + '</g>';
  shade += '</svg>';
  const front = open + '<g fill="' + (winter ? '#b9d0a8' : '#5fa042') + '">' + [[0, 760], [40, 760], [80, 760], [880, 760], [930, 760], [970, 760]].map((p, k) => '<path d="M' + p[0] + ' ' + p[1] + 'q' + (6 + k % 3 * 4) + ' -40 ' + (-6 + k * 3 % 10) + ' -' + (60 + (k * 13) % 30) + 'q10 30 14 ' + (60 + (k * 13) % 30) + 'Z"/>').join('') + '</g></svg>';
  return { back: back, mid: mid, shade: shade, front: front, night: night };
}
function czPlotTap(i) {
  const g = G(), pl = g.plots[i], now = petNow();
  if (!pl) { czSeedSheet(i); return; }
  const st = plotStage(pl, now);
  if (st === 3) { gardenHarvest(i); return; }
  if (!pl.w) {
    pl.w = now;
    petTask('water');
    sfx('swish');
    czDrops(i);
    if (Math.random() < 0.5 && S.pet && !S.pet.sleep) setTimeout(() => czSay(pick(['Iiih, Wasser! *springt zur Seite*', '*beobachtet die Tropfen skeptisch*', 'Wächst das jetzt schneller?'])), 500);
    cz.sig = ''; czRender(true); save();
    return;
  }
  const left = Math.max(0, (1 - plotProg(pl, now)) * CROP[pl.id].min * 60000 / 2);
  czToast(CROP[pl.id].ic + ' ' + CROP[pl.id].n + ' – noch etwa ' + czDur(left) + '. Gegossen ✓');
}
function czDur(ms) { const m = Math.ceil(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' Std. ' + (m % 60 ? (m % 60) + ' Min.' : '') : m + ' Min.'; }
function czDrops(i) {
  const fx = document.getElementById('cz-fx'), b = GARDEN_BEDS[i];
  if (!fx || reducedMotion()) return;
  for (let k = 0; k < 9; k++) {
    const e = document.createElement('i');
    e.className = 'cz-drop';
    e.style.left = ((b.x + b.w * (0.15 + 0.7 * Math.random())) / 10) + '%';
    e.style.top = ((b.y - 110) / 7.6) + '%';
    e.style.animationDelay = (k * 0.07) + 's';
    fx.appendChild(e);
    setTimeout(() => e.remove(), 1300);
  }
}
function gardenHarvest(i) {
  const g = G(), pl = g.plots[i], c = CROP[pl.id];
  const n = c.y + (pl.w ? 1 : 0) - (c.id === 'pumpkin' || c.id === 'sunflower' ? (pl.w ? 1 : 0) : 0);
  g.plots[i] = null;
  g.harvests++;
  if (c.coins) { const got = addCoins(c.coins); czToast('🌻 Sonnenblume geerntet – verkauft für ' + got + ' Katzentaler!'); }
  else { g.pantry[c.id] = (g.pantry[c.id] || 0) + n; czToast('🧺 ' + n + '× ' + c.n + ' geerntet! Ab in die Vorratskammer.'); }
  petTask('harvest');
  petXp(4);
  petLog('🧺 ' + c.n + ' geerntet.');
  sfx('up');
  const fx = document.getElementById('cz-fx'), b = GARDEN_BEDS[i];
  if (fx && !reducedMotion()) for (let k = 0; k < 5; k++) { const e = document.createElement('i'); e.className = 'cz-p harvest'; e.textContent = c.ic; e.style.left = ((b.x + b.w * (0.2 + 0.6 * Math.random())) / 10) + '%'; e.style.top = ((b.y - 40) / 7.6) + '%'; e.style.animationDelay = (k * 0.08) + 's'; fx.appendChild(e); setTimeout(() => e.remove(), 1600); }
  if (S.pet && !S.pet.sleep) setTimeout(() => { czFace(c.id === 'catnip' ? 'goofy' : 'happy', 1800); czSay(c.id === 'catnip' ? '*schnüffel* … OH. OH JA. 🌿' : pick(['Ich hab mitgeholfen! (Hab ich nicht.)', 'Lecker aussehend!', '*inspiziert die Ernte*'])); }, 400);
  cz.sig = ''; czRender(true); save();
}
function czSeedSheet(i) {
  cz.seedPlot = i;
  const g = G();
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('🌱 Was pflanzen wir?') + czPantryHtml() + '<div class="cz-foods">' + GARDEN_CROPS.map(c => '<button class="cz-food" data-cz="plant" data-id="' + c.id + '"><span>' + c.ic + '</span><div><b>' + c.n + '</b><small>' + czDur(c.min * 60000) + ' · ' + (c.coins ? '+' + c.coins + ' 🪙' : c.y + '× Ernte') + ' — ' + c.txt + '</small></div><em class="buy' + (S.coins < c.cost ? ' no' : '') + '">🪙 ' + c.cost + '</em></button>').join('') +
    '</div><div class="cz-tip">💧 Tipp: Gießen lässt die Pflanze doppelt so schnell wachsen und bringt eine Extra-Ernte. Pflanzen wachsen auch, wenn du nicht da bist.' + (g.harvests ? '' : ' Aus der Ernte kannst du unter „Kochen“ leckere Gerichte zaubern!') + '</div></div>');
}
function gardenPlant(id) {
  const c = CROP[id], g = G(), i = cz.seedPlot;
  if (!c || i == null || g.plots[i]) return;
  if (S.coins < c.cost) { czToast('🪙 Dir fehlen ' + (c.cost - S.coins) + ' Katzentaler.'); return; }
  S.coins -= c.cost;
  g.plots[i] = { id: id, t0: petNow(), w: 0 };
  petTask('plant');
  czSheet('');
  sfx('buy');
  cz.sig = ''; czRender(true); save();
  if (S.pet && !S.pet.sleep) setTimeout(() => czSay(pick(['*buddelt hilfsbereit mit* … oh, falsches Loch.', 'Wann ist es fertig? Jetzt? Und jetzt?', '*setzt sich neben das Beet und wartet*'])), 400);
}
function czPantryHtml() {
  const g = G(), bag = H().bag || {};
  const items = GARDEN_CROPS.filter(c => g.pantry[c.id] > 0).map(c => '<span class="cz-chip">' + c.ic + ' ' + g.pantry[c.id] + '</span>')
    .concat(POND_FISH.filter(f => bag[f.id] > 0).map(f => '<span class="cz-chip fish">🐟 ' + f.n + ' ' + bag[f.id] + '</span>'));
  return '<div class="cz-pantry"><small>Vorratskammer</small>' + (items.length ? items.join('') : '<i>noch leer – ernte im Garten oder geh angeln</i>') + '</div>';
}

/* ---------- Kochen ---------- */
function recipeHave(k) {
  const g = G(), bag = H().bag || {};
  if (k === 'anyfish') return POND_FISH.filter(f => !f.junk).reduce((a, f) => a + (bag[f.id] || 0), 0);
  if (CROP[k]) return g.pantry[k] || 0;
  return bag[k] || 0;
}
function recipeName(k) { return k === 'anyfish' ? '🐟 Fisch' : CROP[k] ? CROP[k].ic + ' ' + CROP[k].n : '🐟 ' + POND_BY[k].n; }
function recipeCan(r) { return Object.keys(r.need).every(k => recipeHave(k) >= r.need[k]); }
function czCookSheet() {
  const g = G();
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('👩‍🍳 Katzenküche') + czPantryHtml() +
    '<div class="cz-recipes">' + RECIPES.map(r => {
      const can = recipeCan(r);
      return '<div class="cz-recipe' + (can ? ' can' : '') + '"><span class="ic">' + r.ic + '</span><div><b>' + r.n + (g.meals[r.id] ? ' <i class="tag love">' + g.meals[r.id] + '× fertig</i>' : '') + '</b><small>' + r.txt + ' +' + r.h + ' Sattheit, +' + r.f + ' Laune</small><div class="cz-need">' + Object.keys(r.need).map(k => '<span class="' + (recipeHave(k) >= r.need[k] ? 'ok' : 'no') + '">' + r.need[k] + '× ' + recipeName(k) + '</span>').join('') + '</div></div>' +
        '<button class="cz-claim' + (can ? '' : ' off') + '" data-cz="cook" data-id="' + r.id + '"' + (can ? '' : ' disabled') + '>Kochen</button></div>';
    }).join('') + '</div><div class="cz-tip">Selbst Gekochtes findest du beim Füttern unter „Aus der Katzenküche“. Es macht viel satter und glücklicher als normales Futter.</div></div>');
}
function petCook(id) {
  const r = RECIPE[id], g = G(), bag = H().bag || {};
  if (!r || !recipeCan(r)) return;
  Object.keys(r.need).forEach(k => {
    let n = r.need[k];
    if (k === 'anyfish') { POND_FISH.filter(f => !f.junk).sort((a, b) => a.coins - b.coins).forEach(f => { const t = Math.min(n, bag[f.id] || 0); bag[f.id] = (bag[f.id] || 0) - t; n -= t; }); }
    else if (CROP[k]) g.pantry[k] -= n;
    else bag[k] -= n;
  });
  g.meals[id] = (g.meals[id] || 0) + 1;
  g.cooked++;
  if (id === 'feast') g.feastEver = 1;
  petTask('cook');
  petLog('👩‍🍳 ' + r.n + ' gekocht.');
  sfx('up');
  const sh = document.querySelector('#cz-sheet .cz-sheetbox');
  if (sh) {
    const pot = document.createElement('div');
    pot.className = 'cz-pot';
    pot.innerHTML = '<div class="cz-potin"><svg viewBox="0 0 160 120"><g class="cz-steam" stroke="#d8c2ae" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"><path d="M54 30q-8 -10 0 -20t0 -20"/><path d="M80 26q-8 -10 0 -20t0 -20"/><path d="M106 30q-8 -10 0 -20t0 -20"/></g><path d="M20 50h120l-10 58q-2 8 -12 8H42q-10 0 -12 -8Z" fill="#d84a3a"/><rect x="12" y="42" width="136" height="14" rx="7" fill="#e86a5a"/><path d="M6 60h14M140 60h14" stroke="#a83a2a" stroke-width="8" stroke-linecap="round"/><ellipse cx="56" cy="78" rx="10" ry="16" fill="#fff" opacity=".18"/></svg><b>' + r.ic + ' ' + r.n + '</b><small>blubb … blubb … fertig!</small></div>';
    sh.appendChild(pot);
    setTimeout(() => { czCookSheet(); }, 1500);
  }
  save();
}
function petEatMeal(id) {
  const r = RECIPE[id], g = G(), p = S.pet;
  if (!r || !g.meals[id] || cz.busy) return;
  if (p.sleep) { czSay('Zzz …'); return; }
  if (p.h >= 96) { czSay('Ich bin pappsatt! Heb es mir auf.'); return; }
  g.meals[id]--;
  petGain('h', r.h); petGain('f', r.f); if (r.c) petGain('c', r.c);
  petXp(r.xp); petCared();
  petTask('feed');
  p.fed = (p.fed || 0) + 1;
  petLog(r.ic + ' ' + r.n + ' gegessen – ein Festmahl!');
  cz.pose = 'sit'; cz.spot = cz.place === 'garden' ? 'lawn' : 'rug';
  czAnim('eat', 2600, r.ic, pick(['SELBST GEKOCHT?! Für MICH?! 😻', 'Das ist das Beste, was ich je gegessen hab!', 'Mmmmh … *schnurrt beim Kauen*', 'Kompliment an die Küche!']));
  if (r.goofy) cz.goofyUntil = petNow() + 12000;
  if (r.party) setTimeout(() => czParty(S.pet, true), 2700);
  setTimeout(() => petFx('lvl'), 700);
  sfx('pop'); save();
}
function czMealsHtml() {
  const g = G(), have = RECIPES.filter(r => g.meals[r.id] > 0);
  if (!have.length) return '';
  return '</div><div class="cz-sub">👩‍🍳 Aus der Katzenküche</div><div class="cz-foods">' + have.map(r => '<button class="cz-food meal" data-cz="feedmeal" data-id="' + r.id + '"><span>' + r.ic + '</span><div><b>' + r.n + '</b><small>+' + r.h + ' Sattheit, +' + r.f + ' Laune</small></div><em>' + g.meals[r.id] + '×</em></button>').join('');
}

/* ---------- Katzenschau ---------- */
function showCatOfDay() { const d = dayKey(); let s = 0; for (const ch of d) s += ch.charCodeAt(0); return SHOW_CATS[s % SHOW_CATS.length]; }
function showScore(p, cat) {
  const m = petMood(p);
  let base;
  if (cat.id === 'fluff') base = p.c / 100 * 6 + (p.c >= 95 ? 1.5 : 0);
  else if (cat.id === 'trick') { const learned = Object.keys(p.tricks || {}).filter(k => p.tricks[k] >= 100).length; base = Math.min(6, learned * 1.1 + (p.tricksDone || 0) / 40); }
  else if (cat.id === 'style') base = (p.acc.hat ? 2.4 : 0) + (p.acc.neck ? 2.2 : 0) + (p.acc.hat === 'crown' || p.acc.neck === 'pearl' ? 1.2 : 0) + petComfy() / 40;
  else base = m / 100 * 6;
  base += Math.min(1.5, p.lvl * 0.08) + (m >= 70 ? 0.6 : m < 35 ? -1 : 0);
  return SHOW_JUDGES.map(() => clamp(Math.round((base + 1.4 + Math.random() * 2.4) * 2) / 2, 1, 10));
}
function czShowSheet() {
  const h = H(), cat = showCatOfDay(), done = h.showDay === dayKey(), all = petAll();
  const judges = SHOW_JUDGES.map(j => '<div class="czs-judge"><div class="czs-jface">' + petCatSVG(PET_BREED[j.breed], { mood: 'ok', age: 1, acc: { hat: j.hat } }) + '</div><small>' + j.n + '</small></div>').join('');
  const tr = h.trophies || {};
  czSheet('<div class="cz-sheetbox shop show">' + czSheetHead('🏆 Katzenschau') +
    '<div class="czs-banner"><span>' + cat.ic + '</span><div><small>Heutige Kategorie</small><b>' + cat.n + '</b></div></div>' +
    '<div class="czs-judges">' + judges + '</div>' +
    (done ? '<div class="cz-tip">Für heute ist die Schau vorbei. Morgen gibt es eine neue Kategorie! 🗓️</div>'
      : '<div class="cz-sub">Wer tritt an?</div><div class="czs-pick">' + all.map((p, k) => '<button class="czs-cand' + (p.sleep ? ' off' : '') + '" data-cz="showgo" data-i="' + k + '"' + (p.sleep ? ' disabled' : '') + '>' + czMiniFace(p) + '<b>' + esc(p.name) + '</b><small>' + (p.sleep ? 'schläft' : 'Antreten!') + '</small></button>').join('') + '</div>' +
        '<div class="cz-tip">Tipp: ' + (cat.id === 'fluff' ? 'Bürste deine Katze vorher, bis die Pflege bei 100 % ist.' : cat.id === 'trick' ? 'Je mehr Tricks sie perfekt kann, desto besser.' : cat.id === 'style' ? 'Halsband und Hut machen Eindruck – und ein gemütliches Zuhause auch.' : 'Eine glückliche, satte Katze strahlt am meisten.') + '</div>') +
    '<div class="czs-trophies">🥇 ' + (tr.gold || 0) + ' · 🥈 ' + (tr.silver || 0) + ' · 🥉 ' + (tr.bronze || 0) + '</div></div>');
}
function petShowGo(k) {
  const h = H(), all = petAll(), p = all[k], cat = showCatOfDay();
  if (!p || p.sleep || h.showDay === dayKey()) return;
  h.showDay = dayKey();
  h.shows = (h.shows || 0) + 1;
  petTask('show');
  const sc = showScore(p, cat), tot = sc.reduce((a, b) => a + b, 0);
  const rivals = SHOW_RIVALS.slice().sort(() => Math.random() - 0.5).slice(0, 3).map(n => ({ n: n, s: Math.round((16 + Math.random() * 11) * 2) / 2 }));
  const board = rivals.concat([{ n: p.name, s: tot, me: 1 }]).sort((a, b) => b.s - a.s || (a.me ? -1 : 1));
  const place = board.findIndex(x => x.me) + 1;
  const sh = document.querySelector('#cz-sheet .cz-sheetbox');
  if (!sh) return;
  sh.innerHTML = czSheetHead('🏆 Katzenschau · ' + cat.n) +
    '<div class="czs-stage"><div class="czs-spot"></div><div class="czs-cat">' + petCatSVG(petLookOf(p), { mood: 'happy', age: petAgeVal(p), acc: p.acc }) + '</div><div class="czs-podest">' + esc(p.name) + '</div></div>' +
    '<div class="czs-judges">' + SHOW_JUDGES.map((j, i) => '<div class="czs-judge"><div class="czs-jface">' + petCatSVG(PET_BREED[j.breed], { mood: 'ok', age: 1, acc: { hat: j.hat } }) + '</div><div class="czs-card" id="czs-c' + i + '">?</div></div>').join('') + '</div>' +
    '<div id="czs-res"></div>';
  sc.forEach((v, i) => setTimeout(() => {
    const c = document.getElementById('czs-c' + i);
    if (c) { c.textContent = v.toLocaleString('de-DE'); c.classList.add('on'); if (v >= 9) c.classList.add('top'); }
    tone(440 + v * 50, 0, 0.12, 'triangle', 0.05);
  }, 900 + i * 900));
  setTimeout(() => {
    const prize = [60, 35, 20, 10][place - 1], tro = ['gold', 'silver', 'bronze'][place - 1];
    const got = addCoins(prize);
    if (tro) h.trophies[tro] = (h.trophies[tro] || 0) + 1;
    if (place === 1) { const a = S.pet; S.pet = p; petXp(30); S.pet = a; } else { const a = S.pet; S.pet = p; petXp(10); S.pet = a; }
    petLog('🏆 Katzenschau „' + cat.n + '“: ' + p.name + ' wird ' + place + '.!');
    const r = document.getElementById('czs-res');
    if (r) r.innerHTML = '<div class="czs-result p' + place + '"><b>' + ['🥇 1. Platz!', '🥈 2. Platz!', '🥉 3. Platz!', '🎀 4. Platz – Teilnahme-Schleife'][place - 1] + '</b><small>' + ['Die Jury ist hin und weg!', 'Knapp daneben – fast perfekt!', 'Ein Pokal ist ein Pokal!', 'Nächstes Mal klappt es bestimmt.'][place - 1] + ' +' + got + ' Katzentaler' + (tro ? ' · Pokal kommt ins Regal' : '') + '</small></div>' +
      '<ol class="czs-board">' + board.map(x => '<li class="' + (x.me ? 'me' : '') + '"><span>' + esc(x.n) + '</span><em>' + x.s.toLocaleString('de-DE') + '</em></li>').join('') + '</ol>' +
      '<button class="cz-big" data-cz="sheetclose">Zurück ins Zimmer</button>';
    sfx(place === 1 ? 'rare' : 'up');
    if (place === 1) czHearts(10);
    cz.sig = '';
    save();
  }, 900 + 3 * 900 + 500);
}
function czTrophyShelf() {
  const t = (S.home && S.home.trophies) || {};
  const list = [].concat(Array(Math.min(3, t.gold || 0)).fill('#f2c14e'), Array(Math.min(2, t.silver || 0)).fill('#cfd6de'), Array(Math.min(2, t.bronze || 0)).fill('#d08a4e')).slice(0, 5);
  if (!list.length) return '';
  let s = '<g class="cz-trophy"><rect x="748" y="262" width="154" height="9" rx="3" fill="#8a5a3a"/><path d="M760 271l8 12M890 271l-8 12" stroke="#6a4028" stroke-width="5"/>';
  list.forEach((c, k) => { const x = 772 + k * 27; s += '<g transform="translate(' + x + ' 262) scale(1.25)"><path d="M-9 -30h18q0 16 -9 18q-9 -2 -9 -18Z" fill="' + c + '"/><path d="M-9 -27q-7 0 -6 6t7 4M9 -27q7 0 6 6t-7 4" stroke="' + c + '" stroke-width="2.4" fill="none"/><rect x="-2" y="-13" width="4" height="7" fill="' + c + '"/><rect x="-7" y="-6" width="14" height="6" rx="1.5" fill="#6a4028"/><path d="M-5 -27q2 6 2 10" stroke="#fff" stroke-width="2" opacity=".5"/></g>'; });
  return s + '</g>';
}

/* ---------- Klicks ---------- */
function czMoreClick(a, t) {
  if (a === 'taskclaim') petTaskClaim(+t.getAttribute('data-i'));
  else if (a === 'place') czGoPlace(cz.place === 'garden' ? 'room' : 'garden');
  else if (a === 'plot') czPlotTap(+t.getAttribute('data-i'));
  else if (a === 'plant') gardenPlant(t.getAttribute('data-id'));
  else if (a === 'cookmenu') { cz.pending = ''; czCookSheet(); }
  else if (a === 'cook') petCook(t.getAttribute('data-id'));
  else if (a === 'feedmeal') { czSheet(''); petEatMeal(t.getAttribute('data-id')); }
  else if (a === 'show') { cz.pending = ''; czShowSheet(); }
  else if (a === 'showgo') petShowGo(+t.getAttribute('data-i'));
  else return false;
  return true;
}

const CSS_PET_MORE = `
.cz-tasks{background:#fffaf2;border:1px solid #f0dcc4;border-radius:18px;padding:10px 12px;margin:0 0 12px;box-shadow:0 2px 0 #f2e2cc}
.cz-taskhead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px}
.cz-taskhead b{font-size:15px;color:#6a4028}.cz-taskhead small{font-size:11.5px;color:#a07a58}
.cz-task{display:grid;grid-template-columns:30px 1fr auto;align-items:center;gap:8px;padding:6px 0;border-top:1px dashed #f0dcc4}
.cz-task .ic{font-size:20px;text-align:center}.cz-task b{font-size:13px;font-weight:700;color:#5a3a22;display:block;margin-bottom:4px}
.cz-task em{font-style:normal;font-size:12px;font-weight:800;color:#b08a66}.cz-task em.ok{color:#4fa05a;font-size:18px}
.cz-task.done b{text-decoration:line-through;opacity:.55}.cz-task .cz-bar.mini{height:6px}
.cz-task .cz-bar.mini i{background:linear-gradient(90deg,#9ad37a,#5fb05a)}
.cz-claim{border:0;border-radius:999px;padding:7px 12px;font:800 12.5px inherit;font-family:inherit;color:#fff;background:linear-gradient(180deg,#ffb35a,#f08a2c);box-shadow:0 3px 0 #c86a1a;cursor:pointer;white-space:nowrap}
.cz-claim:active{transform:translateY(2px);box-shadow:0 1px 0 #c86a1a}
.cz-claim.off{background:#e6dccf;box-shadow:0 3px 0 #cbbca8;color:#a08a74;cursor:default}
.cz-task.ready .cz-claim{animation:czclaim 1.2s ease-in-out infinite}
@keyframes czclaim{50%{transform:scale(1.08)}}
.cz-plot{cursor:pointer}
.cz-plot:hover>path:first-of-type{filter:brightness(1.08)}
.cz-thirst{animation:czbob 1.6s ease-in-out infinite;transform-box:fill-box}
.cz-plus{opacity:.9;animation:czbob 2.4s ease-in-out infinite;transform-box:fill-box}
@keyframes czbob{50%{translate:0 -6px}}
.cz-ripe path{animation:cztw 1.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.cz-ripe path:nth-child(2){animation-delay:-.5s}.cz-ripe path:nth-child(3){animation-delay:-.9s}
@keyframes cztw{0%,100%{opacity:.2;scale:.6}50%{opacity:1;scale:1.15}}
.cz-twinkle{animation:cztw 3s ease-in-out infinite}
.cz-cloud{animation:czcloud 40s linear infinite alternate}
@keyframes czcloud{to{transform:translateX(60px)}}
.cz-sunfl{animation:czsway 5s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
@keyframes czsway{50%{rotate:5deg}}
.cz-flies circle{animation:czfly 4s ease-in-out infinite;transform-box:fill-box}
@keyframes czfly{0%,100%{opacity:.2;translate:0 0}50%{opacity:1;translate:20px -16px}}
.cz-snow circle{animation:czsnow 9s linear infinite}
@keyframes czsnow{from{transform:translateY(-40px)}to{transform:translateY(780px)}}
.cz-door{cursor:pointer}.cz-door:hover rect:first-child{filter:brightness(1.1)}
.cz-drop{position:absolute;width:6px;height:10px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#6ab8ec;animation:czdrop .9s ease-in forwards;pointer-events:none}
@keyframes czdrop{from{transform:translateY(0);opacity:1}to{transform:translateY(90px);opacity:0}}
.cz-p.harvest{font-size:24px;animation:czharv 1.5s ease-out forwards}
@keyframes czharv{0%{transform:translateY(0) scale(.6);opacity:0}20%{opacity:1;transform:translateY(-30px) scale(1.2)}100%{transform:translateY(-80px) scale(1);opacity:0}}
.cz-pantry{display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:#fbf2e4;border-radius:14px;padding:8px 10px;margin:0 0 10px}
.cz-pantry small{width:100%;font-weight:800;color:#a07a58;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.cz-pantry i{font-size:12px;color:#a08a74}
.cz-chip{background:#fff;border:1px solid #f0dcc4;border-radius:999px;padding:3px 9px;font-size:12.5px;font-weight:700;color:#5a3a22}
.cz-chip.fish{background:#eef6fb;border-color:#cfe4f0}
.cz-recipes{display:flex;flex-direction:column;gap:8px}
.cz-recipe{display:grid;grid-template-columns:42px 1fr auto;gap:10px;align-items:center;background:#fff;border:1px solid #f0e2d0;border-radius:16px;padding:10px;opacity:.78}
.cz-recipe.can{opacity:1;border-color:#ffd29a;box-shadow:0 2px 0 #ffe2bc}
.cz-recipe .ic{font-size:30px;text-align:center}.cz-recipe b{font-size:14px;color:#5a3a22}.cz-recipe small{display:block;font-size:11.5px;color:#9a7a5a;margin:2px 0 5px}
.cz-need{display:flex;flex-wrap:wrap;gap:4px}.cz-need span{font-size:11px;font-weight:700;border-radius:999px;padding:2px 7px}
.cz-need .ok{background:#e6f5dc;color:#3f8a3a}.cz-need .no{background:#f8e6e2;color:#b25a4a}
.cz-food.meal{border-color:#ffd29a;background:linear-gradient(180deg,#fffaf0,#fff3dc)}
.cz-pot{position:absolute;inset:0;background:rgba(255,248,238,.94);display:flex;align-items:center;justify-content:center;border-radius:inherit;z-index:5;animation:czfade .25s ease}
.cz-potin{text-align:center}.cz-potin svg{width:150px;animation:czpot .5s ease-in-out infinite alternate}
.cz-potin b{display:block;font-size:17px;color:#5a3a22;margin-top:8px}.cz-potin small{color:#a07a58}
.cz-steam{animation:czsteam 1.2s ease-in-out infinite}
@keyframes czsteam{from{transform:translateY(6px);opacity:.3}to{transform:translateY(-4px);opacity:.9}}
@keyframes czpot{to{transform:rotate(3deg) translateY(-2px)}}
@keyframes czfade{from{opacity:0}}
.cz-sheetbox{position:relative}
.czs-banner{display:flex;gap:12px;align-items:center;background:linear-gradient(135deg,#ffe7b8,#ffd0dc);border-radius:18px;padding:10px 14px;margin-bottom:10px}
.czs-banner span{font-size:32px}.czs-banner small{display:block;font-size:11px;font-weight:800;color:#a0604a;text-transform:uppercase;letter-spacing:.06em}.czs-banner b{font-size:18px;color:#5a2a1a}
.czs-judges{display:flex;justify-content:space-around;gap:6px;margin:6px 0 10px}
.czs-judge{display:flex;flex-direction:column;align-items:center;gap:4px;width:30%}
.czs-jface{width:74px;height:58px;overflow:hidden;border-radius:16px 16px 12px 12px;background:radial-gradient(circle at 50% 110%,#fff4e0,#ffe2c0)}
.czs-jface svg{width:100%;height:auto;display:block;margin-top:2px}
.czs-judge small{font-size:10.5px;font-weight:700;color:#8a6a4a;text-align:center;line-height:1.15}
.czs-card{width:52px;height:40px;border-radius:10px;background:#fff;border:2px solid #f0dcc4;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:18px;color:#c8b8a4;transform:rotateY(90deg) scale(.8);transition:transform .35s cubic-bezier(.3,1.6,.5,1)}
.czs-card{transform:none}
.czs-card.on{color:#5a3a22;border-color:#ffb35a;transform:scale(1.12);animation:czcard .45s ease}
.czs-card.top{background:#fff3c8;color:#b8761a}
@keyframes czcard{from{transform:rotateY(90deg)}to{transform:scale(1.12)}}
.czs-pick{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.czs-cand{flex:1 1 40%;display:flex;flex-direction:column;align-items:center;gap:3px;border:2px solid #f0dcc4;background:#fff;border-radius:16px;padding:10px 6px;cursor:pointer;font-family:inherit}
.czs-cand b{font-size:14px;color:#5a3a22}.czs-cand small{font-size:11px;font-weight:800;color:#f08a2c}
.czs-cand.off{opacity:.5}.czs-cand .cz-mini{width:30px;height:30px}
.czs-cand:not(.off):hover{border-color:#ffb35a;transform:translateY(-2px)}
.czs-trophies{text-align:center;font-weight:800;color:#8a6a4a;font-size:13px;margin-top:6px}
.czs-stage{position:relative;height:190px;border-radius:18px;background:linear-gradient(180deg,#5a2a4a,#8a3a5a 70%,#6a2a3a);overflow:hidden;margin-bottom:8px}
.czs-spot{position:absolute;left:50%;top:-20px;width:240px;height:260px;margin-left:-120px;background:radial-gradient(ellipse at 50% 100%,rgba(255,240,200,.55),transparent 65%);clip-path:polygon(40% 0,60% 0,100% 100%,0 100%)}
.czs-cat{position:absolute;left:50%;bottom:30px;width:130px;margin-left:-65px;animation:czshowcat 2.4s ease-in-out infinite}
.czs-cat svg{width:100%;display:block}
@keyframes czshowcat{50%{transform:translateY(-3px) rotate(-1.5deg)}}
.czs-podest{position:absolute;left:50%;bottom:6px;width:150px;margin-left:-75px;height:30px;border-radius:8px 8px 4px 4px;background:linear-gradient(180deg,#ffd36a,#d89a2a);color:#6a3a0a;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center}
.czs-result{text-align:center;padding:10px;border-radius:16px;background:#fff3dc;margin:6px 0 8px;animation:czcard .5s ease}
.czs-result b{display:block;font-size:20px;color:#5a3a22}.czs-result small{color:#8a6a4a;font-size:12.5px}
.czs-result.p1{background:linear-gradient(135deg,#fff1b8,#ffd86a)}
.czs-board{margin:0 0 10px;padding:0 0 0 22px;font-size:13px;color:#6a4a2a}
.czs-board li{padding:3px 0}.czs-board li span{display:inline-block;min-width:70%}.czs-board li em{font-style:normal;font-weight:800}
.czs-board li.me{font-weight:900;color:#c8601a}
`;
[
  ['apet34', '🧺', 'Grüner Daumen', 'Ernte 10-mal etwas im Garten.', () => !!S.home && !!S.home.garden && S.home.garden.harvests >= 10],
  ['apet35', '👩‍🍳', 'Sterne-Köchin', 'Koche 10 Gerichte in der Katzenküche.', () => !!S.home && !!S.home.garden && S.home.garden.cooked >= 10],
  ['apet36', '🏆', 'Champion', 'Gewinne einen goldenen Pokal bei der Katzenschau.', () => !!S.home && !!S.home.trophies && S.home.trophies.gold >= 1],
  ['apet37', '📋', 'Fleißige Katzenmama', 'Erledige an 7 Tagen alle Tagesaufgaben.', () => !!S.home && (S.home.taskDays || 0) >= 7],
  ['apet38', '🌙', 'Festmahl', 'Koche das Mondfisch-Festmahl.', () => !!S.home && !!S.home.garden && ((S.home.garden.meals.feast || 0) > 0 || S.home.garden.feastEver), true]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

/* ================================================================
   KATZENZIMMER: Mehr Sachen – Möbel, Outfits, Rassen, Spielzeug,
   Pflanzen und Rezepte
   ================================================================ */
[
  ['wall', { id: 'sakura', name: 'Kirschblüten', icon: '🌸', cost: 130, comfy: 6 }],
  ['wall', { id: 'check', name: 'Himmelblaues Karo', icon: '🟦', cost: 70, comfy: 4 }],
  ['wall', { id: 'fishy', name: 'Fischchen-Tapete', icon: '🐟', cost: 95, comfy: 5, txt: 'Überall Fische! Das ist das Paradies.' }],
  ['floor', { id: 'check', name: 'Schachbrett-Fliesen', icon: '♟️', cost: 60, comfy: 3 }],
  ['floor', { id: 'marble', name: 'Marmorboden', icon: '🤍', cost: 150, comfy: 6 }],
  ['rug', { id: 'paw', name: 'Pfötchen-Teppich', icon: '🐾', cost: 60, comfy: 4 }],
  ['rug', { id: 'fish', name: 'Fisch-Teppich', icon: '🐠', cost: 75, comfy: 4 }],
  ['bed', { id: 'donut', name: 'Donut-Bett', icon: '🍩', cost: 110, comfy: 7, sleep: 1.3, txt: 'Ein Donut, in dem man schlafen kann. Genial.' }],
  ['bed', { id: 'teepee', name: 'Katzen-Tipi', icon: '⛺', cost: 190, comfy: 9, sleep: 1.45 }],
  ['deco', { id: 'neon', name: 'Neon-Schild „MIAU“', icon: '💡', cost: 100, comfy: 5 }],
  ['deco', { id: 'climb', name: 'Kletterwand', icon: '🧗', cost: 130, comfy: 7, txt: 'Eine Wand nur zum Klettern? Für mich?' }],
  ['deco', { id: 'hang', name: 'Hängepflanzen', icon: '🪴', cost: 70, comfy: 4 }],
  ['lamp', { id: 'lantern', name: 'Papierlaternen', icon: '🏮', cost: 50, comfy: 3 }],
  ['lamp', { id: 'catlamp', name: 'Katzenlampe', icon: '🐱', cost: 110, comfy: 6 }],
  ['tree', { id: 'rope', name: 'Sisal-Säule mit Hängematte', icon: '🪢', cost: 110, comfy: 7 }],
  ['tree', { id: 'house', name: 'Katzenhäuschen', icon: '🏠', cost: 200, comfy: 10, txt: 'Ein eigenes Haus! Mit Dach!' }],
  ['plant', { id: 'tulips', name: 'Tulpen', icon: '🌷', cost: 45, comfy: 4 }],
  ['plant', { id: 'cacti', name: 'Kakteen-Trio', icon: '🌵', cost: 40, comfy: 3 }],
  ['plant', { id: 'bonsai', name: 'Bonsai', icon: '🌳', cost: 95, comfy: 5 }],
  ['bowl', { id: 'paw', name: 'Pfoten-Napf', icon: '🐾', cost: 45, comfy: 3 }],
  ['bowl', { id: 'fountain', name: 'Trinkbrunnen', icon: '⛲', cost: 130, comfy: 6, txt: 'Fließendes Wasser! Wie ein Bergbach!' }],
  ['lights', { id: 'hearts', name: 'Herzchen', icon: '💗', cost: 45, comfy: 3 }],
  ['lights', { id: 'snow', name: 'Schneeflocken', icon: '❄️', cost: 50, comfy: 3 }],
  ['win', { id: 'stars', name: 'Sternenvorhang', icon: '🌙', cost: 50, comfy: 3 }],
  ['win', { id: 'plaid', name: 'Karo-Vorhang', icon: '🟥', cost: 40, comfy: 3 }]
].forEach(x => {
  const sl = ROOM_SLOT[x[0]], it = x[1];
  const noneAt = sl.items.findIndex(i => i.id === 'none' && i !== sl.items[0]);
  if (noneAt > 0) sl.items.splice(noneAt, 0, it); else sl.items.push(it);
  ROOM_ITEM[x[0] + ':' + it.id] = it;
});

/* ---------- Tapeten ---------- */
Object.assign(RW, {
  sakura: { a: '#fdeef2', b: '#f8dbe4', base: '#e8a8b8', base2: '#c88090' },
  check: { a: '#eef4fb', b: '#dde8f5', base: '#9fb8d8', base2: '#7a96bc' },
  fishy: { a: '#eaf7f6', b: '#d5ecea', base: '#8ccac6', base2: '#5fa8a4' }
});
const _roomWall = roomWall;
roomWall = function (id) {
  const r = _roomWall(id);
  let pat = '';
  if (id === 'sakura') {
    const bl = (x, y, s, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + [0, 72, 144, 216, 288].map(a => '<ellipse cx="0" cy="-6" rx="4.4" ry="6.5" fill="' + c + '" transform="rotate(' + a + ')"/>').join('') + '<circle r="2.2" fill="#f6c94e"/></g>';
    pat = '<pattern id="czp" width="140" height="120" patternUnits="userSpaceOnUse"><path d="M-10 100Q40 70 70 74T150 40" stroke="#b98a7a" stroke-width="3" fill="none" opacity=".5"/>' + bl(40, 80, 1.2, '#f7b8c8') + bl(92, 64, 0.9, '#fbd0dc') + bl(128, 44, 1.1, '#f7b8c8') + bl(20, 26, 0.7, '#fbd0dc') + '<ellipse cx="70" cy="20" rx="3" ry="2" fill="#f7b8c8" opacity=".7" transform="rotate(30 70 20)"/></pattern>';
  }
  if (id === 'check') pat = '<pattern id="czp" width="48" height="48" patternUnits="userSpaceOnUse"><rect width="24" height="48" fill="#b8cde8" opacity=".35"/><rect width="48" height="24" fill="#b8cde8" opacity=".35"/><path d="M0 47.5h48M47.5 0v48" stroke="#fff" stroke-width="1" opacity=".5"/></pattern>';
  if (id === 'fishy') {
    const f = (x, y, c, fl) => '<g transform="translate(' + x + ' ' + y + ')' + (fl ? ' scale(-1 1)' : '') + '"><ellipse rx="12" ry="6.5" fill="' + c + '"/><path d="M10 0l9-6v12Z" fill="' + c + '"/><circle cx="-6" cy="-1.5" r="1.6" fill="#2a4a4a"/></g>';
    pat = '<pattern id="czp" width="120" height="100" patternUnits="userSpaceOnUse">' + f(30, 26, '#f6a77a', 0) + f(90, 70, '#7fc0e0', 1) + f(96, 18, '#f6d36a', 1) + '<g fill="#fff" opacity=".6"><circle cx="54" cy="58" r="3"/><circle cx="60" cy="48" r="2"/><circle cx="20" cy="80" r="2.4"/></g></pattern>';
  }
  if (pat) r.defs = r.defs.replace(/<pattern id="czp"[\s\S]*<\/pattern>/, '') + pat;
  return r;
};
/* ---------- Böden ---------- */
const _roomFloor = roomFloor;
roomFloor = function (id) {
  if (id !== 'check' && id !== 'marble') return _roomFloor(id);
  const vs = [0, 0.07, 0.16, 0.28, 0.43, 0.62, 0.84, 1.08];
  const ao = '<linearGradient id="czao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2216" stop-opacity=".3"/><stop offset="1" stop-color="#3a2216" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="czfs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#5a4050" stop-opacity=".14"/></linearGradient>';
  const aoDraw = '<rect y="520" width="1000" height="240" fill="url(#czfs)"/><rect y="518" width="1000" height="46" fill="url(#czao)"/>';
  const quad = (u0, u1, v0, v1, fill, extra) => { const a = floorPt(u0, v0), b = floorPt(u1, v0), c = floorPt(u1, v1), e = floorPt(u0, v1); return '<path d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + 'L' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + 'L' + e[0].toFixed(1) + ' ' + e[1].toFixed(1) + 'Z" fill="' + fill + '"' + (extra || '') + '/>'; };
  let d;
  if (id === 'check') {
    d = '<rect y="520" width="1000" height="240" fill="#f4ead8"/>';
    for (let r = 0; r < vs.length - 1; r++) for (let k = -12; k < 12; k++) if ((k + r) % 2) d += quad(k / 6, (k + 1) / 6, vs[r], vs[r + 1], '#6a4a3a');
  } else {
    d = '<rect y="520" width="1000" height="240" fill="#f2eeea"/>';
    for (let r = 0; r < vs.length - 1; r++) for (let k = -8; k < 8; k++) d += quad(k / 4, (k + 1) / 4, vs[r], vs[r + 1], (k + r) % 2 ? '#ebe5df' : '#f6f2ee', ' stroke="#d8d0c8" stroke-width="1.2"');
    for (let k = 0; k < 9; k++) { const p = floorPt(((k * 0.71) % 2.4) - 1.2, (k * 0.13) % 1), q = floorPt(((k * 0.71) % 2.4) - 1.05, ((k * 0.13) % 1) + 0.1); d += '<path d="M' + p[0].toFixed(0) + ' ' + p[1].toFixed(0) + 'q20 6 ' + ((q[0] - p[0]) / 2).toFixed(0) + ' ' + ((q[1] - p[1]) / 2).toFixed(0) + 't' + ((q[0] - p[0]) / 2).toFixed(0) + ' ' + ((q[1] - p[1]) / 2).toFixed(0) + '" stroke="#c8bcb4" stroke-width="1.6" fill="none" opacity=".7"/>'; }
  }
  return { defs: ao, draw: d + aoDraw };
};
/* ---------- Teppiche ---------- */
const _roomRug = roomRug;
roomRug = function (id) {
  if (id === 'paw') {
    let s = '<ellipse cx="500" cy="664" rx="320" ry="68" fill="#e9d6c0"/><ellipse cx="500" cy="664" rx="300" ry="60" fill="none" stroke="#d8bf9e" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/>';
    [[360, 650, -10], [470, 676, 6], [600, 648, -4], [700, 674, 10], [300, 684, 4]].forEach(p => { s += '<g transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + p[2] + ') scale(1 .42)" fill="#c99a7a"><ellipse cx="0" cy="8" rx="18" ry="15"/><circle cx="-17" cy="-12" r="7"/><circle cx="-6" cy="-20" r="7"/><circle cx="7" cy="-20" r="7"/><circle cx="18" cy="-12" r="7"/></g>'; });
    return s;
  }
  if (id === 'fish') return '<path d="M220 664C300 600 600 590 700 640L790 600 770 664 790 728 700 688C600 738 300 728 220 664Z" fill="#8ec8e0"/><path d="M270 664C340 624 580 616 680 652" stroke="#bfe3f2" stroke-width="8" fill="none" stroke-linecap="round"/>' +
    '<g fill="#6fb0cc">' + [360, 440, 520, 600].map((x, k) => '<path d="M' + x + ' ' + (640 + (k % 2) * 6) + 'q20 24 0 48q-14-24 0-48Z" opacity=".5"/>').join('') + '</g><circle cx="282" cy="654" r="12" fill="#fff"/><circle cx="279" cy="654" r="6" fill="#2a4a5a"/><path d="M240 676q14 8 26 2" stroke="#2a4a5a" stroke-width="3" fill="none" stroke-linecap="round"/>';
  return _roomRug(id);
};
/* ---------- Betten ---------- */
const _roomBed = roomBed;
roomBed = function (id) {
  if (id !== 'donut' && id !== 'teepee') return _roomBed(id);
  let s = '<g data-cz="bed" class="cz-hit"><ellipse cx="190" cy="640" rx="150" ry="34" fill="#5a3a24" opacity=".18" filter="url(#czbl)"/>';
  if (id === 'donut') {
    s += '<ellipse cx="190" cy="610" rx="146" ry="48" fill="#d9a066"/><ellipse cx="190" cy="600" rx="140" ry="42" fill="#f7a6c4"/>' +
      '<path d="M54 604q20 26 40 4q16 22 34 2q18 24 40 2q20 24 40 0q20 22 40 0q18 24 38 2q14 18 22 -6" fill="#f7a6c4"/>' +
      '<ellipse cx="190" cy="598" rx="70" ry="18" fill="#c48a52"/><ellipse cx="190" cy="600" rx="62" ry="14" fill="#a86f3e"/>';
    const sp = ['#fff', '#7ac6f0', '#f6e27a', '#9ad07a', '#c8a2f0'];
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2, rr = k % 2 ? 108 : 96, x = 190 + Math.cos(a) * rr, y = 598 + Math.sin(a) * rr * 0.3; s += '<rect x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" width="10" height="3.4" rx="1.7" fill="' + sp[k % 5] + '" transform="rotate(' + ((k * 47) % 180) + ' ' + x.toFixed(0) + ' ' + y.toFixed(0) + ')"/>'; }
  } else {
    s += '<path d="M40 640L190 380L340 640Z" fill="#f2e2c8"/><path d="M190 380L120 640H80Z" fill="#e6cfae"/><path d="M190 380L300 640H260Z" fill="#e6cfae"/>' +
      '<path d="M98 540h184M74 584h232" stroke="#e07a6a" stroke-width="10"/><path d="M110 520l10 -12 10 12 10 -12 10 12" stroke="#5aa0c8" stroke-width="4" fill="none"/><path d="M230 520l10 -12 10 12 10 -12 10 12" stroke="#5aa0c8" stroke-width="4" fill="none"/>' +
      '<path d="M190 380L170 350M190 380L214 348M190 380L190 344" stroke="#9a6a44" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M190 470C160 520 146 600 140 640H240C234 600 220 520 190 470Z" fill="#6a4a3a"/><path d="M190 470C170 530 160 600 156 640" stroke="#f2e2c8" stroke-width="8" fill="none"/>' +
      '<g fill="#f6e27a"><circle cx="96" cy="430" r="4"/><circle cx="114" cy="412" r="3"/><circle cx="280" cy="420" r="4"/></g>' +
      '<ellipse cx="190" cy="626" rx="112" ry="20" fill="#f6c0c8"/>';
  }
  return s + '</g>';
};
/* ---------- Wand-Deko ---------- */
const _roomDeco = roomDeco;
roomDeco = function (id) {
  if (id === 'neon') return '<g transform="translate(190 200)"><rect x="-110" y="-46" width="220" height="92" rx="16" fill="#2a2440" opacity=".9"/>' +
    '<text x="0" y="16" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="54" fill="none" stroke="#ff7ab8" stroke-width="9" opacity=".35" class="cz-neon">miau</text>' +
    '<text x="0" y="16" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="54" fill="#ffe0f0" stroke="#ff7ab8" stroke-width="2" class="cz-neon">miau</text>' +
    '<path d="M72-30l7 4-4 7 8 2-3 8" stroke="#7af0ff" stroke-width="4" fill="none" stroke-linecap="round" class="cz-neon"/><path d="M-96 -20q10 -16 20 0q10 -16 20 0" stroke="#7af0ff" stroke-width="4" fill="none" class="cz-neon"/></g>';
  if (id === 'climb') {
    let s = '';
    [[100, 300, 90], [210, 240, 80], [110, 170, 86], [230, 110, 70]].forEach((b, k) => { s += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="16" rx="5" fill="#c99a68"/><rect x="' + (b[0] + 4) + '" y="' + (b[1] - 4) + '" width="' + (b[2] - 8) + '" height="6" rx="3" fill="#a8d0a0"/><path d="M' + (b[0] + 12) + ' ' + (b[1] + 16) + 'l10 14M' + (b[0] + b[2] - 12) + ' ' + (b[1] + 16) + 'l-10 14" stroke="#8a5a3a" stroke-width="5"/>'; });
    s += '<path d="M300 90C300 60 340 60 340 90V300H300Z" fill="#d8b98a"/>';
    for (let k = 0; k < 9; k++) s += '<path d="M300 ' + (100 + k * 22) + 'l40 6" stroke="#b9945e" stroke-width="3"/>';
    s += '<g class="cz-dangle"><path d="M150 186v36" stroke="#6a4a36" stroke-width="2"/><circle cx="150" cy="228" r="8" fill="#7ac6f0"/></g>';
    return s;
  }
  if (id === 'hang') {
    let s = '<rect x="80" y="64" width="240" height="10" rx="5" fill="#8a5a3a"/>';
    [[120, 210, '#e6a07a'], [200, 170, '#f2e2c8'], [280, 230, '#a6c6d8']].forEach((p, k) => {
      s += '<path d="M' + p[0] + ' 74L' + (p[0] - 22) + ' ' + (p[1] - 10) + 'M' + p[0] + ' 74L' + (p[0] + 22) + ' ' + (p[1] - 10) + 'M' + p[0] + ' 74V' + (p[1] - 10) + '" stroke="#e8d6b8" stroke-width="2.5"/>' +
        '<g class="cz-sway" style="animation-delay:-' + k + 's;transform-origin:' + p[0] + 'px 74px"><path d="M' + (p[0] - 26) + ' ' + (p[1] - 10) + 'h52l-8 34h-36Z" fill="' + p[2] + '"/>' +
        [-16, -6, 4, 14].map((dx, j) => '<path d="M' + (p[0] + dx) + ' ' + (p[1] - 6) + 'q' + (dx * 0.6) + ' ' + (30 + j * 12) + ' ' + (dx * 1.2 + (j % 2 ? 6 : -6)) + ' ' + (60 + j * 16) + '" stroke="#6fae6a" stroke-width="4" fill="none" stroke-linecap="round"/>').join('') +
        '<g fill="#7cb86a">' + [0, 1, 2, 3, 4].map(j => '<ellipse cx="' + (p[0] - 18 + j * 9) + '" cy="' + (p[1] + 24 + (j % 3) * 14) + '" rx="6" ry="4"/>').join('') + '</g></g>';
    });
    return s;
  }
  return _roomDeco(id);
};
/* ---------- Lampen ---------- */
const _roomLamp = roomLamp;
roomLamp = function (id, dark) {
  if (id === 'lantern') return '<g>' + [[850, 300, 30, '#ffb07a'], [910, 250, 24, '#ffd27a'], [960, 330, 28, '#ff8fa8']].map((l, k) => '<path d="M' + l[0] + ' 0V' + (l[1] - l[2]) + '" stroke="#6a4a36" stroke-width="2"/><g class="cz-sway" style="animation-delay:-' + k * 1.3 + 's;transform-origin:' + l[0] + 'px 0px"><ellipse cx="' + l[0] + '" cy="' + l[1] + '" rx="' + l[2] + '" ry="' + (l[2] * 1.1) + '" fill="' + l[3] + '"/><path d="M' + (l[0] - l[2]) + ' ' + l[1] + 'h' + (l[2] * 2) + 'M' + (l[0] - l[2] * 0.9) + ' ' + (l[1] - l[2] * 0.5) + 'h' + (l[2] * 1.8) + 'M' + (l[0] - l[2] * 0.9) + ' ' + (l[1] + l[2] * 0.5) + 'h' + (l[2] * 1.8) + '" stroke="#fff" stroke-width="1.5" opacity=".4"/><rect x="' + (l[0] - 8) + '" y="' + (l[1] - l[2] * 1.1 - 6) + '" width="16" height="7" rx="2" fill="#6a4a36"/></g>').join('') +
    '<ellipse class="cz-lampglow" cx="900" cy="300" rx="150" ry="120" fill="url(#czl)"/></g>';
  if (id === 'catlamp') return '<g><path d="M856 520h58l-6-14h-46z" fill="#6a4a36"/><path d="M885 506C850 506 846 470 852 440C856 418 866 404 885 404C904 404 914 418 918 440C924 470 920 506 885 506Z" fill="#fff4d8"/>' +
    '<path d="M858 420L854 384L876 404Z" fill="#fff4d8"/><path d="M912 420L916 384L894 404Z" fill="#fff4d8"/><path d="M872 440q4 -4 8 0M890 440q4 -4 8 0" stroke="#c9a06a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M882 452h6l-3 3Z" fill="#f2a0a8"/>' +
    '<path d="M918 490q30 -4 26 -40" stroke="#fff4d8" stroke-width="9" fill="none" stroke-linecap="round"/><ellipse class="cz-lampglow" cx="885" cy="450" rx="140" ry="120" fill="url(#czl)"/></g>';
  return _roomLamp(id, dark);
};
/* ---------- Kratzbäume ---------- */
const _roomTree = roomTree;
roomTree = function (id) {
  if (id === 'rope') {
    let s = '<g><rect x="940" y="330" width="34" height="310" fill="#d8b98a"/>';
    for (let k = 0; k < 14; k++) s += '<path d="M940 ' + (340 + k * 21) + 'l34 8" stroke="#b9945e" stroke-width="3"/>';
    s += '<rect x="900" y="636" width="100" height="22" rx="8" fill="#7a9ab8"/><rect x="918" y="316" width="80" height="18" rx="7" fill="#7a9ab8"/>' +
      '<path d="M940 430C900 430 880 470 870 500" stroke="#8a6a4a" stroke-width="3" fill="none"/><path d="M974 430C990 450 996 480 990 500" stroke="#8a6a4a" stroke-width="3" fill="none"/>' +
      '<path d="M866 496Q930 540 994 496L990 506Q930 556 870 506Z" fill="#f2c4cc"/><path d="M876 502Q930 534 986 502" stroke="#e8a0b0" stroke-width="2" fill="none" stroke-dasharray="6 6"/></g>';
    return s;
  }
  if (id === 'house') {
    let s = '<g><rect x="940" y="420" width="30" height="220" fill="#d8b98a"/>';
    for (let k = 0; k < 10; k++) s += '<path d="M940 ' + (430 + k * 21) + 'l30 8" stroke="#b9945e" stroke-width="3"/>';
    s += '<rect x="900" y="636" width="100" height="22" rx="8" fill="#c97a6a"/><rect x="888" y="330" width="124" height="96" rx="8" fill="#f2d6a8"/><path d="M878 336L950 270L1022 336Z" fill="#c96a5a"/><path d="M878 336L950 270L1022 336" stroke="#a8503f" stroke-width="5" fill="none"/>' +
      '<path d="M932 426V388C932 372 968 372 968 388V426Z" fill="#5a3a2a"/><rect x="898" y="350" width="26" height="24" rx="4" fill="#bfe3ff" stroke="#fff" stroke-width="3"/><path d="M944 300h12" stroke="#a8503f" stroke-width="4"/><circle cx="950" cy="310" r="6" fill="#f6e27a"/></g>';
    return s;
  }
  return _roomTree(id);
};
/* ---------- Pflanzen ---------- */
const _roomPlant = roomPlant;
roomPlant = function (id) {
  if (id === 'tulips') return '<g transform="translate(724 0)"><path d="M-28 520h56l-6 38h-44z" fill="#a6c6e8"/><path d="M-28 520h56v8h-56z" fill="#8aaed6"/>' +
    [[-14, 440, '#f27a8a'], [0, 420, '#f6c94e'], [14, 444, '#c88ae0'], [-4, 454, '#ff9a6a']].map((t, k) => '<g class="cz-sway" style="animation-delay:-' + k * 0.7 + 's;transform-origin:' + t[0] + 'px 520px"><path d="M' + t[0] + ' 520V' + (t[1] + 10) + '" stroke="#5e9a4e" stroke-width="4"/><path d="M' + (t[0] - 10) + ' ' + t[1] + 'q0 22 10 22q10 0 10 -22l-5 6 -5 -8 -5 8Z" fill="' + t[2] + '"/></g>').join('') +
    '<path d="M-10 520q-18 -30 -8 -50q10 20 8 50ZM12 520q18 -26 8 -46q-12 18 -8 46Z" fill="#7cb86a"/></g>';
  if (id === 'cacti') return '<g transform="translate(724 0)">' + [[-30, 0.8, '#e8a07a'], [0, 1.1, '#a6c6e8'], [30, 0.9, '#f2d38a']].map(c => '<g transform="translate(' + c[0] + ' 0)"><path d="M-14 520h28l-4 30h-20z" fill="' + c[2] + '"/><path d="M-8 520V' + (520 - 50 * c[1]) + 'q8 -12 16 0V520Z" fill="#7cb86a"/><path d="M0 ' + (520 - 44 * c[1]) + 'v40" stroke="#5e9a4e" stroke-width="1.5"/>' + (c[1] > 1 ? '<circle cx="0" cy="' + (520 - 56 * c[1]) + '" r="6" fill="#f28bab"/>' : '') + '</g>').join('') + '</g>';
  if (id === 'bonsai') return '<g transform="translate(724 0)"><path d="M-40 528h80l-8 24h-64z" fill="#4a6a8a"/><rect x="-44" y="520" width="88" height="10" rx="3" fill="#5a7a9a"/><path d="M0 524C-4 500 10 490 4 470C0 456 -16 452 -18 440M4 470C14 464 24 458 30 446" stroke="#7a5236" stroke-width="7" fill="none" stroke-linecap="round"/>' +
    '<g fill="#5f9a4a"><ellipse cx="-22" cy="432" rx="26" ry="14"/><ellipse cx="30" cy="438" rx="24" ry="13"/><ellipse cx="6" cy="420" rx="22" ry="12"/></g><g fill="#78b85a"><ellipse cx="-26" cy="428" rx="14" ry="7"/><ellipse cx="26" cy="434" rx="13" ry="6"/></g></g>';
  return _roomPlant(id);
};
/* ---------- Näpfe ---------- */
const _roomBowl = roomBowl;
roomBowl = function (id, name) {
  if (id !== 'paw' && id !== 'fountain') return _roomBowl(id, name);
  const full = S.pet && S.pet.h > 60;
  let s = '<g data-cz="bowl" class="cz-hit"><ellipse cx="660" cy="676" rx="54" ry="12" fill="#5a3a24" opacity=".2" filter="url(#czbl)"/>';
  if (id === 'paw') s += '<path d="M612 650h96l-10 24h-76z" fill="#a6d0e8"/><ellipse cx="660" cy="650" rx="48" ry="10" fill="#7ab0d0"/><g fill="#fff" transform="translate(660 662) scale(.5)"><ellipse cx="0" cy="6" rx="12" ry="9"/><circle cx="-12" cy="-8" r="5"/><circle cx="-4" cy="-13" r="5"/><circle cx="5" cy="-13" r="5"/><circle cx="13" cy="-8" r="5"/></g>';
  else s += '<path d="M612 650h96l-10 24h-76z" fill="#f6f2ec"/><ellipse cx="660" cy="650" rx="48" ry="10" fill="#e2dcd2"/>';
  if (full) s += '<g fill="#b8743e"><circle cx="646" cy="648" r="5"/><circle cx="660" cy="646" r="5"/><circle cx="672" cy="649" r="5"/><circle cx="654" cy="652" r="4"/></g>';
  s += '</g>';
  if (id === 'fountain') s += '<g><path d="M716 674h84l-6 -40h-72z" fill="#f6f2ec"/><ellipse cx="758" cy="634" rx="42" ry="9" fill="#bfe3ff"/><path d="M752 634v-26h12v26" fill="#e2dcd2"/><ellipse cx="758" cy="606" rx="14" ry="4" fill="#bfe3ff"/>' +
    '<path class="cz-fount" d="M758 604q-14 -18 -22 26M758 604q14 -18 22 26" stroke="#8fd0f0" stroke-width="3" fill="none" stroke-linecap="round"/><path class="cz-fount" style="animation-delay:-.4s" d="M758 604q-6 -22 -12 26M758 604q6 -22 12 26" stroke="#bfe8ff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>';
  else s += '<g><path d="M720 652h74l-8 22h-58z" fill="#a6d0e8"/><ellipse cx="757" cy="652" rx="37" ry="8" fill="#bfe3ff"/></g>';
  return s;
};
/* ---------- Lichterketten ---------- */
const _roomLights = roomLights;
roomLights = function (id) {
  if (id !== 'hearts' && id !== 'snow') return _roomLights(id);
  let s = '<path d="M60 40Q260 110 470 40T980 46" fill="none" stroke="#6a4a36" stroke-width="2.5"/>';
  for (let k = 0; k < 14; k++) {
    const t = k / 13, x = 60 + t * 920, y = 48 + Math.sin(t * Math.PI * 2) * 24 + 26 * (1 - Math.abs(Math.cos(t * Math.PI * 2)));
    const st = 'animation-delay:-' + (k * 0.41).toFixed(2) + 's', tr = 'translate(' + x.toFixed(0) + ' ' + (y + 6).toFixed(0) + ')';
    if (id === 'hearts') s += '<path class="cz-bulb" style="' + st + '" transform="' + tr + '" d="M0 9C-9 3-12-2-9-6C-6-9-2-8 0-5C2-8 6-9 9-6C12-2 9 3 0 9Z" fill="' + (k % 2 ? '#ff8fb0' : '#ffb8cc') + '"/>';
    else s += '<g class="cz-bulb" style="' + st + '" transform="' + tr + '" stroke="#e8f6ff" stroke-width="2.6" stroke-linecap="round"><path d="M0-10V10M-9-5L9 5M-9 5L9-5"/><circle r="2.4" fill="#fff"/></g>';
    s += '<circle cx="' + x.toFixed(0) + '" cy="' + (y + 6).toFixed(0) + '" r="16" fill="' + (id === 'hearts' ? '#ff8fb0' : '#bfe8ff') + '" opacity=".18"/>';
  }
  return s;
};
/* ---------- Vorhänge ---------- */
const _roomWindow = roomWindow;
roomWindow = function (id, sky, night, dusk, season) {
  if (id !== 'stars' && id !== 'plaid') return _roomWindow(id, sky, night, dusk, season);
  const c = id === 'stars' ? ['#3e4680', '#2c3264'] : ['#c94a4a', '#9a3434'];
  let s = _roomWindow('rose', sky, night, dusk, season).split('#c9898c').join(c[0]).split('#b07478').join(c[1]);
  const pat = id === 'stars'
    ? '<pattern id="czcur" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M12 8l2 5 5 .6-4 3.4 1 5-4-2.6-4 2.6 1-5-4-3.4 5-.6Z" fill="#f6e3a0"/><circle cx="34" cy="30" r="2" fill="#fff" opacity=".8"/><circle cx="30" cy="8" r="1.2" fill="#fff" opacity=".6"/></pattern>'
    : '<pattern id="czcur" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="12" y="14" fill="#2a2a4a" opacity=".22"/><rect height="40" width="12" x="14" fill="#2a2a4a" opacity=".22"/><path d="M0 4h40M4 0v40" stroke="#f6e27a" stroke-width="1.6" opacity=".5"/></pattern>';
  const over = '<defs>' + pat + '</defs><path d="M352 52h70c-6 90 10 180 -20 290h-50z" fill="url(#czcur)"/><path d="M598 52h70v290h-50c-30-110 -14-200 -20-290z" fill="url(#czcur)"/>';
  const rod = '<rect x="340" y="44" width="340" height="12" rx="6" fill="#8a5a3a"/>';
  const i = s.lastIndexOf(rod);
  return i >= 0 ? s.slice(0, i) + over + s.slice(i) : s + over;
};

/* ---------- Outfits ---------- */
PET_HAT.push('beret', 'sunhat', 'halo', 'phones', 'tophat', 'elf');
PET_ACC.push(
  { slot: 'hat', id: 'beret', name: 'Baskenmütze', icon: '🎨', cost: 55 },
  { slot: 'hat', id: 'phones', name: 'Kopfhörer', icon: '🎧', cost: 90 },
  { slot: 'hat', id: 'halo', name: 'Heiligenschein', icon: '😇', cost: 150 },
  { slot: 'hat', id: 'sunhat', name: 'Sonnenhut', icon: '👒', cost: 0, secret: 'Sammle 5 verschiedene Muscheln am Strand.' },
  { slot: 'hat', id: 'tophat', name: 'Zylinder', icon: '🎩', cost: 0, secret: 'Finde 6 Schätze auf dem Dachboden.' },
  { slot: 'hat', id: 'elf', name: 'Wichtelmütze', icon: '🧝', cost: 0, secret: 'Ein Weihnachtsgeschenk.' },
  { slot: 'neck', id: 'star', name: 'Sternen-Halsband', icon: '⭐', cost: 45 },
  { slot: 'neck', id: 'tie', name: 'Krawatte', icon: '👔', cost: 60 },
  { slot: 'neck', id: 'bandana', name: 'Bandana', icon: '🟥', cost: 40 },
  { slot: 'neck', id: 'pinkbell', name: 'Rosa Glöckchen', icon: '🩷', cost: 30 }
);
Object.assign(PET_NECK, {
  star: { c: '#3e3a6a', c2: '#2a2650', tag: 'star' },
  tie: { c: '#2f5fa8', c2: '#1f4078', tag: 'tie' },
  bandana: { c: '#d9474f', c2: '#a8323a', tag: 'scarf' },
  pinkbell: { c: '#f28bab', c2: '#d46a8c', tag: 'bell' }
});
const _petNeckFront = petNeckFront;
petNeckFront = function (a, u) {
  const n = PET_NECK[a];
  if (n && n.tag === 'star') return '<path d="M200 240l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3-9.3-4.9-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.5Z" fill="url(#' + u + 'gd)" stroke="#9a6d1e" stroke-width="1.4" stroke-linejoin="round"/>';
  if (n && n.tag === 'tie') return '<g><path d="M190 240h20l-4 12h-12Z" fill="' + n.c2 + '"/><path d="M194 252h12l10 56-16 18-16-18Z" fill="' + n.c + '"/><path d="M196 268l14 14M194 286l16 16" stroke="#f6e27a" stroke-width="3" opacity=".7"/></g>';
  return _petNeckFront(a, u);
};
const _petHatTop = petHatTop;
petHatTop = function (a, u) {
  if (a === 'beret') return '<g transform="rotate(-10 200 80)"><ellipse cx="204" cy="76" rx="66" ry="24" fill="#d9474f"/><ellipse cx="196" cy="68" rx="44" ry="12" fill="#f0636a" opacity=".5"/><path d="M140 86Q204 100 268 86" stroke="#a8323a" stroke-width="5" fill="none"/><path d="M204 52v-10" stroke="#a8323a" stroke-width="6" stroke-linecap="round"/></g>';
  if (a === 'sunhat') return '<g><ellipse cx="200" cy="92" rx="110" ry="24" fill="#f2d38a" stroke="#c9a45a" stroke-width="2.5"/><path d="M146 92C146 46 254 46 254 92Z" fill="#f6dc9a" stroke="#c9a45a" stroke-width="2.5"/><path d="M148 82Q200 96 252 82L254 92Q200 106 146 92Z" fill="#f28bab"/>' +
    '<g transform="translate(244 84)">' + [0, 72, 144, 216, 288].map(d => '<ellipse cx="0" cy="-7" rx="5" ry="7" fill="#fff" transform="rotate(' + d + ')"/>').join('') + '<circle r="4" fill="#f6c94e"/></g><path d="M110 96q30 10 60 6" stroke="#c9a45a" stroke-width="1.5" fill="none" opacity=".6"/></g>';
  if (a === 'halo') return '<g class="cz-halo"><ellipse cx="200" cy="26" rx="54" ry="13" fill="none" stroke="#fff3b0" stroke-width="14" opacity=".35"/><ellipse cx="200" cy="26" rx="50" ry="11" fill="none" stroke="url(#' + u + 'gd)" stroke-width="7"/></g>';
  if (a === 'phones') return '<g><path d="M116 130C110 40 290 40 284 130" stroke="#3a3a4a" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M122 120C120 56 280 56 278 120" stroke="#5a5a6e" stroke-width="3" fill="none" opacity=".6"/>' +
    '<rect x="98" y="112" width="34" height="50" rx="14" fill="#ff7aa8"/><rect x="268" y="112" width="34" height="50" rx="14" fill="#ff7aa8"/><rect x="104" y="120" width="10" height="34" rx="5" fill="#fff" opacity=".35"/><rect x="286" y="120" width="10" height="34" rx="5" fill="#fff" opacity=".35"/></g>';
  if (a === 'tophat') return '<g transform="rotate(-6 200 80)"><ellipse cx="204" cy="86" rx="62" ry="13" fill="#2a2428"/><rect x="166" y="22" width="76" height="64" rx="6" fill="#2f292d"/><rect x="166" y="64" width="76" height="12" fill="#c94a62"/><ellipse cx="204" cy="22" rx="38" ry="8" fill="#3e383c"/><path d="M176 30v40" stroke="#fff" stroke-width="4" opacity=".12"/></g>';
  if (a === 'elf') return '<g><path d="M140 98C146 50 196 14 262 24C286 28 300 44 298 60C286 46 270 44 258 50C262 66 262 84 262 98Z" fill="#3e9a5a"/><path d="M180 40C214 24 252 26 278 38" stroke="#5ab878" stroke-width="5" fill="none" opacity=".6"/>' +
    '<path d="M134 100Q200 80 266 100" stroke="#d9363e" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M140 96Q200 78 262 96" stroke="#f0636a" stroke-width="5" fill="none" opacity=".6"/><circle cx="298" cy="62" r="11" fill="url(#' + u + 'gd)" stroke="#9a6d1e" stroke-width="1.5"/></g>';
  return _petHatTop(a, u);
};

/* ---------- Neue Rassen ---------- */
[
  { id: 'blue', name: 'Russisch Blau', base: '#8d99ad', light: '#c9d1de', mid: '#7a869a', dark: '#566074', nose: '#8a8aa0', eye: '#7cd08a', eye2: '#3e9a5a', pat: 'none' },
  { id: 'cream', name: 'Cremekätzchen', base: '#f2d6a8', light: '#fbeedb', mid: '#e6c08a', dark: '#c9985a', nose: '#f0a0a0', eye: '#e8a83e', eye2: '#b0701a', pat: 'tabby' },
  { id: 'lilac', name: 'Lilac-Point', base: '#f4eef1', light: '#fdf9fb', mid: '#e4d8de', dark: '#a8949e', nose: '#c8a0b0', eye: '#8ac0f0', eye2: '#3f7ac0', pat: 'points' },
  { id: 'brown', name: 'Brauner Tiger', base: '#8a6646', light: '#dcc4a4', mid: '#6e4c30', dark: '#3e2a18', nose: '#c07a6a', eye: '#d0a63e', eye2: '#8a6a1a', pat: 'tabby' }
].forEach(b => { PET_BREEDS.push(b); PET_BREED[b.id] = b; });

/* ---------- Neues Spielzeug ---------- */
PET_TOYS.push(
  { id: 'bubbles', icon: '🫧', name: 'Seifenblasen', cost: 30, desc: 'Schillernde Blasen zum Zerplatzen.' },
  { id: 'wand', icon: '🎀', name: 'Bänderstab', cost: 35, desc: 'Flatternde Bänder – unwiderstehlich.' },
  { id: 'banana', icon: '🍌', name: 'Kick-Banane', cost: 25, desc: 'Mit Katzenminze gefüllt. Zum Umklammern und Treten.' },
  { id: 'tunnel', icon: '🌀', name: 'Raschel-Tunnel', cost: 45, desc: 'Rein, raus, rein, raus …' }
);
PET_TOYS.slice(-4).forEach(t => { PET_TOY[t.id] = t; });
function czToyExtra(id, dur) {
  if (id === 'bubbles') {
    const box = document.getElementById('cz-fx');
    if (box && !reducedMotion()) for (let k = 0; k < 9; k++) { const e = document.createElement('i'); e.className = 'cz-bubble2'; e.style.left = rnd(20, 80) + '%'; e.style.top = rnd(30, 70) + '%'; e.style.width = e.style.height = rnd(14, 30) + 'px'; e.style.animationDelay = (k * 0.25) + 's'; box.appendChild(e); setTimeout(() => e.remove(), dur + 600); }
  }
  if (id === 'wand') czToyFx('t-feather', '<i class="stick"></i><span>🎀</span>', dur);
  if (id === 'banana') czToyFx('t-plush', '<span>🍌</span>', dur);
  if (id === 'tunnel') czToyFx('t-tunnel', '<svg viewBox="0 0 160 70"><ellipse cx="80" cy="60" rx="78" ry="8" fill="#3a2216" opacity=".2"/><path d="M10 58C10 10 150 10 150 58Z" fill="#8a6ac8"/><path d="M30 58C30 24 130 24 130 58" stroke="#a98ae0" stroke-width="6" fill="none"/><path d="M50 58C50 34 110 34 110 58" stroke="#a98ae0" stroke-width="5" fill="none"/><ellipse cx="150" cy="40" rx="8" ry="18" fill="#4a3478"/></svg>', dur);
}

/* ---------- Garten: neue Pflanzen & Rezepte ---------- */
GARDEN_CROPS.push(
  { id: 'blueberry', n: 'Blaubeeren', ic: '🫐', cost: 9, min: 60, y: 3, txt: 'Klein, blau, lecker.' },
  { id: 'melon', n: 'Wassermelone', ic: '🍉', cost: 18, min: 240, y: 1, txt: 'Riesig und erfrischend.' }
);
GARDEN_CROPS.slice(-2).forEach(c => { CROP[c.id] = c; });
const _gardenPlantSVG = gardenPlantSVG;
gardenPlantSVG = function (id, st, x, y, s) {
  if ((id !== 'blueberry' && id !== 'melon') || st < 2) return _gardenPlantSVG(id, st, x, y, s);
  const g = (inner) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + inner + '</g>';
  const leaf = (a, l, c) => '<path d="M0 0q' + (l * 0.5) + ' -' + (l * 0.45) + ' ' + l + ' 0q-' + (l * 0.5) + ' ' + (l * 0.35) + ' -' + l + ' 0Z" fill="' + c + '" transform="rotate(' + a + ')"/>';
  if (id === 'blueberry') {
    let b = '<path d="M0 0v-30M0 -12l-12 -10M0 -20l12 -8" stroke="#6a5a3a" stroke-width="2.6" fill="none"/>';
    [[-12, -22, -150], [12, -28, -30], [0, -30, -90], [-6, -12, -170], [8, -14, -10]].forEach(p => { b += '<g transform="translate(' + p[0] + ' ' + p[1] + ')">' + leaf(p[2], 12, '#6fa85a') + '</g>'; });
    if (st === 3) [[-10, -14], [-4, -8], [10, -18], [4, -24], [14, -10]].forEach(p => { b += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.2" fill="#4a5ab8"/><circle cx="' + (p[0] - 1.2) + '" cy="' + (p[1] - 1.4) + '" r="1.2" fill="#9aa6e8"/>'; });
    return g(b);
  }
  let b = '<path d="M-30 -2q14 -12 30 -4q18 -10 32 4" stroke="#5e9a3e" stroke-width="3" fill="none"/>';
  [[-26, -8], [26, -8], [-8, -14]].forEach(p => { b += '<g transform="translate(' + p[0] + ' ' + p[1] + ')"><circle r="9" fill="#6fae4a"/><path d="M-5 -3l5 3 5 -3" stroke="#4e8a32" stroke-width="1.5" fill="none"/></g>'; });
  if (st === 3) b += '<g transform="translate(4 -10)"><ellipse rx="26" ry="17" fill="#3e8a3a"/><path d="M-22 -6q22 8 44 0M-24 4q24 8 48 0" stroke="#7cc05a" stroke-width="4" fill="none"/><ellipse cx="-8" cy="-7" rx="8" ry="4" fill="#fff" opacity=".2"/></g>';
  else b += '<circle cx="0" cy="-6" r="6" fill="#ffd34a"/>';
  return g(b);
};
RECIPES.push(
  { id: 'muffin', n: 'Blaubeer-Muffins', ic: '🧁', need: { blueberry: 2, grass: 1 }, h: 30, f: 28, xp: 14, txt: 'Fluffig und voller Beeren.' },
  { id: 'icecream', n: 'Melonen-Eis', ic: '🍧', need: { melon: 1, berry: 1 }, h: 24, f: 40, c: 6, xp: 18, txt: 'Eiskalt und fruchtig – Hirnfrost inklusive.' },
  { id: 'bdaycake', n: 'Geburtstagstorte', ic: '🎂', need: { berry: 2, blueberry: 2, anyfish: 1 }, h: 60, f: 60, xp: 40, party: 1, txt: 'Für ganz besondere Tage. Macht eine kleine Party!' }
);
RECIPES.slice(-3).forEach(r => { RECIPE[r.id] = r; });
TASK_POOL.push(
  { k: 'search', n: 3, t: 'Durchstöbere 3 Kisten auf dem Dachboden', ic: '🕯️' },
  { k: 'shell', n: 3, t: 'Sammle 3 Muscheln am Strand', ic: '🐚' },
  { k: 'toy', n: 3, t: 'Spiele 3-mal mit Spielzeug', ic: '🧸' }
);

const CSS_PET_CONTENT = `
.cz-neon{animation:czneon 4s ease-in-out infinite}
@keyframes czneon{0%,100%{opacity:1}46%{opacity:1}48%{opacity:.35}50%{opacity:1}52%{opacity:.5}54%{opacity:1}}
.cz-fount{animation:czfount .8s ease-in-out infinite alternate}
@keyframes czfount{from{opacity:.5;transform:translateY(1px)}to{opacity:1;transform:translateY(-1px)}}
.cz-halo{animation:czhalo 2.6s ease-in-out infinite}
@keyframes czhalo{50%{transform:translateY(-5px)}}
.cz-bubble2{position:absolute;border-radius:50%;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.95) 0 12%,rgba(190,230,255,.35) 13% 60%,rgba(255,180,230,.5) 61% 100%);box-shadow:inset 0 0 6px rgba(255,255,255,.7);animation:czbub2 2.4s ease-in-out forwards;pointer-events:none}
@keyframes czbub2{0%{transform:translateY(20px) scale(.3);opacity:0}20%{opacity:1}80%{transform:translateY(-50px) scale(1);opacity:1}100%{transform:translateY(-60px) scale(1.4);opacity:0}}
.cz-toy.t-tunnel{left:56%;bottom:6%;width:34%;animation:czfade .3s ease}
.cz-toy.t-tunnel svg{width:100%;display:block}
`;

/* ================================================================
   KATZENZIMMER: Neue Orte (Dachboden, Strand) & Ereignisse
   (Geburtstage, Feiertage, Besucher-Katze)
   ================================================================ */
const PLACES = [
  { id: 'room', n: 'Zimmer', ic: '🏠', d: 'Euer gemütliches Zuhause.' },
  { id: 'garden', n: 'Garten', ic: '🌻', d: 'Beete pflanzen, gießen, ernten.' },
  { id: 'attic', n: 'Dachboden', ic: '🕯️', d: 'Alte Kisten voller Schätze – und eine Maus.' },
  { id: 'beach', n: 'Strand', ic: '🏖️', d: 'Muscheln sammeln, Krabben jagen, Wellen.' }
];
const PLACE_SPOTS = { room: ['rug', 'sill', 'tower', 'bedsit'], garden: ['lawn', 'path', 'wall'], attic: ['attfloor', 'attwin', 'trunk'], beach: ['sand', 'towel', 'rock'] };
Object.assign(CZ_SPOTS, {
  attfloor: { left: 36, bottom: 3, w: 28, name: 'Dielen' },
  attwin: { left: 44, bottom: 64.5, w: 12, name: 'Rundfenster' },
  trunk: { left: 7, bottom: 22, w: 18, name: 'Truhe' },
  sand: { left: 36, bottom: 3, w: 28, name: 'Sand' },
  towel: { left: 12, bottom: 16, w: 21, name: 'Handtuch' },
  rock: { left: 79, bottom: 11.5, w: 15, name: 'Felsen' }
});
const PLACE_SLOTS = {
  attic: [{ left: 7, bottom: 22, w: 17 }, { left: 77, bottom: 36.5, w: 15 }, { left: 44, bottom: 64.5, w: 12, sill: true }],
  beach: [{ left: 12, bottom: 16, w: 20 }, { left: 64, bottom: 5, w: 16 }, { left: 79, bottom: 11.5, w: 15, sill: true }]
};
function czPlace() { return cz.place || 'room'; }
function czSlotsFor() { const p = czPlace(); return p === 'garden' ? GARDEN_SLOTS : PLACE_SLOTS[p] || OTHER_SLOTS; }
czSpotsAvail = function () {
  const pl = czPlace(), n = (S.pets2 || []).length;
  if (pl === 'room') {
    const r = petRoom(), sleepOther = (S.pets2 || []).some(o => o.sleep);
    const out = ['rug', 'rug'];
    if (n < 3) out.push('sill');
    if (r.tree === 'tower') out.push('tower');
    if (!sleepOther) out.push('bedsit');
    return out;
  }
  if (pl === 'garden') return ['lawn', 'lawn', 'path'].concat(n < 3 ? ['wall'] : []);
  if (pl === 'attic') return ['attfloor', 'attfloor'].concat(n < 3 ? ['attwin'] : [], n < 1 ? ['trunk'] : []);
  return ['sand', 'sand'].concat(n < 1 ? ['towel'] : [], n < 3 ? ['rock'] : []);
};
czSpotStyle = function (base) {
  const list = PLACE_SPOTS[czPlace()];
  let s = cz.spot || list[0];
  if (base || list.indexOf(s) < 0) s = list[0];
  const sp = CZ_SPOTS[s];
  if (!sp || s === 'rug') return '';
  return 'left:' + sp.left + '%;bottom:' + sp.bottom + '%;width:' + sp.w + '%';
};
czGoPlace = function (pl) {
  if (cz.busy || cz.brush) return;
  if (pl !== 'room' && S.pet.sleep) { czSay('Zzz … (erst wecken)'); return; }
  cz.place = pl;
  cz.spot = PLACE_SPOTS[pl][0];
  cz.pose = 'sit';
  if (cz.play) petPlayEnd();
  czSheet('');
  cz.sig = '';
  czRender(true);
  sfx('swish');
  const winter = czSeason() === 'xmas' || czSeason() === 'winter';
  const say = {
    room: ['Wieder drinnen. Gemütlich!', '*rollt sich auf den Teppich*'],
    garden: ['Frische Luft! 🌻', 'Ooh, Schmetterlinge!', 'Der Garten! Mein Revier!', '*schnuppert an allem*'],
    attic: ['Hier oben riecht es nach Abenteuer … und Staub.', '*schnüffel* Ich rieche eine Maus!', 'Ooh, so viele Kisten!'],
    beach: winter ? ['Brrr! Der Sand ist ja eiskalt!', 'Das Meer! … Warum ist es so laut?'] : ['DAS MEER! So viel Wasser … ich bleibe hier im Sand.', 'Warmer Sand unter den Pfoten! 🏖️', '*starrt misstrauisch die Wellen an*']
  }[pl];
  setTimeout(() => czSay(pick(say)), 350);
};
function czPlacesSheet() {
  const at = atticDay(), be = beachDay();
  const info = { attic: '🕯️ heute noch ' + at.left + ' Kisten', beach: '🐚 heute noch ' + beachShellsLeft() + ' Muscheln', garden: '🌱 ' + G().plots.filter(p => p && plotStage(p, petNow()) === 3).length + ' Beete erntereif', room: '' };
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('🗺️ Wohin gehen wir?') + '<div class="cz-places">' + PLACES.map(p => '<button class="cz-placebtn' + (czPlace() === p.id ? ' on' : '') + '" data-cz="goplace" data-id="' + p.id + '"><span class="ic">' + p.ic + '</span><div><b>' + p.n + (czPlace() === p.id ? ' <i class="tag love">Hier seid ihr</i>' : '') + '</b><small>' + p.d + '</small>' + (info[p.id] ? '<em>' + info[p.id] + '</em>' : '') + '</div></button>').join('') + '</div></div>');
}
function czPlaceLayers() {
  const p = czPlace();
  return p === 'garden' ? czGardenLayers() : p === 'attic' ? czAtticLayers() : p === 'beach' ? czBeachLayers() : czRoomLayers();
}
const _czGardenSig = czGardenSig;
czGardenSig = function () {
  const p = czPlace();
  if (p === 'garden') return _czGardenSig() + '|' + (visHere() ? 'v' + H().vis.fed : '');
  if (p === 'attic') return 'a' + atticDay().left;
  if (p === 'beach') { const b = beachDay(); return 'b' + b.got.join('.') + (b.castle === dayKey() ? 'x' : ''); }
  return '';
};
function czSky() {
  const hr = czSkyHour(), season = czSeason();
  const night = hr < 6.5 || hr >= 21, dusk = (hr >= 18 && hr < 21) || (hr >= 6.5 && hr < 8);
  const winter = season === 'xmas' || season === 'winter';
  const sky = night ? ['#1d2350', '#3b3f7a'] : dusk ? ['#f6a77a', '#fbd8a6'] : winter ? ['#a9c6e6', '#e6eef8'] : ['#7cc4f0', '#d6efff'];
  return { night: night, dusk: dusk, winter: winter, sky: sky };
}

/* ======================= DACHBODEN ======================= */
const ATTIC_FINDS = [
  { id: 'musicbox', ic: '🎶', n: 'Spieluhr', d: 'Spielt eine leise Melodie, wenn man sie aufzieht.', w: 10 },
  { id: 'glasses', ic: '👓', n: 'Opas Lesebrille', d: 'Ein Bügel ist mit Klebeband geflickt.', w: 10 },
  { id: 'sock', ic: '🧦', n: 'Einzelne Wollsocke', d: 'Wo ist bloß die andere?', w: 12 },
  { id: 'postcard', ic: '💌', n: 'Postkarte aus Paris', d: '„Liebe Grüße! Die Katzen hier tragen Baskenmützen.“', w: 9 },
  { id: 'button', ic: '🟡', n: 'Goldener Knopf', d: 'Glänzt verdächtig schön. Perfekt zum Herumschubsen.', w: 10 },
  { id: 'teddy', ic: '🧸', n: 'Alter Teddybär', d: 'Ein Auge fehlt, aber er ist sehr kuschelig.', w: 8 },
  { id: 'record', ic: '💿', n: 'Schallplatte', d: '„Die schönsten Schnurr-Lieder, Vol. 2“.', w: 8 },
  { id: 'compass', ic: '🧭', n: 'Kompass', d: 'Zeigt immer Richtung Futternapf.', w: 7 },
  { id: 'watch', ic: '⏱️', n: 'Taschenuhr', d: 'Tickt noch! Es ist … Fütterungszeit.', w: 6 },
  { id: 'album', ic: '📔', n: 'Fotoalbum', d: 'Voller Bilder von Katzen, die hier früher gewohnt haben.', w: 6 },
  { id: 'porcelain', ic: '🐈', n: 'Porzellankatze', d: 'Sehr wertvoll. Bitte NICHT vom Regal schubsen.', w: 3 },
  { id: 'map', ic: '🗺️', n: 'Schatzkarte', d: 'X markiert die Stelle … unter dem Sofa?', w: 2 }
];
const ATTIC_BOXES = ['Alter Schrank', 'Truhe', 'Kartonstapel'];
function atticDay() {
  const h = H();
  if (!h.attic) h.attic = { day: '', left: 5, found: {}, mice: 0, total: 0 };
  if (h.attic.day !== dayKey()) { h.attic.day = dayKey(); h.attic.left = 5; }
  return h.attic;
}
function czAtticLayers() {
  const k = czSky(), a = atticDay(), night = k.night;
  const open = '<svg class="cz-room" viewBox="0 0 1000 760" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">';
  const fl = roomFloor('walnut');
  const defs = '<defs><linearGradient id="czs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + k.sky[0] + '"/><stop offset="1" stop-color="' + k.sky[1] + '"/></linearGradient>' +
    '<linearGradient id="czaw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6648"/><stop offset="1" stop-color="#a47c58"/></linearGradient>' +
    '<radialGradient id="czl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe3a0" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="czbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8" stop-opacity=".5"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></linearGradient>' +
    '<filter id="czbl"><feGaussianBlur stdDeviation="8"/></filter>' + fl.defs + '</defs>';
  const sparkle = (x, y) => a.left > 0 ? '<g class="cz-ripe"><path d="M0 -8L2 -2 8 0 2 2 0 8 -2 2 -8 0 -2 -2Z" fill="#fff6b0" transform="translate(' + x + ' ' + y + ')"/><path d="M0 -6L1.5 -1.5 6 0 1.5 1.5 0 6 -1.5 1.5 -6 0 -1.5 -1.5Z" fill="#fff6b0" transform="translate(' + (x + 26) + ' ' + (y + 18) + ')"/></g>' : '';
  let back = open + defs + '<rect width="1000" height="520" fill="url(#czaw)"/>';
  for (let x = 0; x < 1000; x += 58) back += '<path d="M' + x + ' 0V520" stroke="#6e5038" stroke-width="3" opacity=".55"/><rect x="' + (x + 6) + '" y="0" width="46" height="520" fill="' + ((x / 58) % 3 ? '#9a7454' : '#a07a5a') + '" opacity=".35"/>';
  // Rundfenster
  back += '<circle cx="500" cy="200" r="86" fill="#5a3a24"/><circle cx="500" cy="200" r="72" fill="url(#czs)"/>';
  back += night ? '<circle cx="530" cy="170" r="16" fill="#fff3c4"/><circle cx="538" cy="165" r="14" fill="url(#czs)"/>' + [[470, 160], [490, 230], [520, 240], [455, 200]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.8" fill="#fff" class="cz-twinkle"/>').join('') : '<circle cx="530" cy="172" r="18" fill="#fff6c8"/><ellipse cx="470" cy="214" rx="26" ry="9" fill="#fff" opacity=".85"/>';
  if (k.winter) back += '<path d="M428 236q72 30 144 0v10q-72 34 -144 0Z" fill="#fff" opacity=".9"/>';
  back += '<path d="M500 128V272M428 200H572" stroke="#5a3a24" stroke-width="8"/><circle cx="500" cy="200" r="72" fill="none" stroke="#7a5236" stroke-width="5"/><path d="M410 286h180" stroke="#6a4a30" stroke-width="12" stroke-linecap="round"/>';
  // Dachschrägen & Balken
  back += '<path d="M0 0H330L0 300Z" fill="#5e4230"/><path d="M1000 0H670L1000 300Z" fill="#5e4230"/>';
  for (let k2 = 0; k2 < 6; k2++) back += '<path d="M' + (k2 * 55) + ' 0L0 ' + (k2 * 50) + '" stroke="#4a3222" stroke-width="3" opacity=".6"/><path d="M' + (1000 - k2 * 55) + ' 0L1000 ' + (k2 * 50) + '" stroke="#4a3222" stroke-width="3" opacity=".6"/>';
  back += '<path d="M0 300L330 0" stroke="#4a3020" stroke-width="22"/><path d="M1000 300L670 0" stroke="#4a3020" stroke-width="22"/><rect x="0" y="56" width="1000" height="22" fill="#5a3a26"/><rect x="0" y="56" width="1000" height="5" fill="#7a5638"/>';
  // Spinnweben
  back += '<g stroke="#fff" stroke-width="1.4" fill="none" opacity=".45"><path d="M330 78L300 140M330 78L350 150M330 78L380 120M330 78L392 84"/><path d="M314 112q24 -4 34 14q14 -14 34 -16M306 128q28 0 44 18q18 -20 42 -16"/></g>';
  // Glühbirne
  back += '<path d="M700 78V180" stroke="#2a2020" stroke-width="2.5"/><rect x="692" y="178" width="16" height="14" rx="3" fill="#6a6060"/><circle cx="700" cy="204" r="15" fill="' + (night ? '#fff2b0' : '#f6efe0') + '"/>' + (night ? '<circle cx="700" cy="204" r="70" fill="url(#czl)"/>' : '');
  // Schrank
  back += '<g data-cz="abox" data-i="0" class="cz-hit cz-abox"><rect x="96" y="250" width="180" height="272" rx="8" fill="#6e4628"/><rect x="88" y="240" width="196" height="20" rx="5" fill="#5a3820"/><rect x="108" y="270" width="74" height="236" rx="5" fill="#82562e"/><rect x="190" y="270" width="74" height="236" rx="5" fill="#82562e" transform="rotate(-3 190 270)"/>' +
    '<path d="M120 300h50v60h-50ZM202 300h50v60h-50Z" fill="none" stroke="#6a4224" stroke-width="3"/><circle cx="176" cy="390" r="5" fill="#f2c14e"/><circle cx="198" cy="390" r="5" fill="#f2c14e"/><path d="M190 272v232" stroke="#2a1a10" stroke-width="3" opacity=".5"/>' +
    '<path d="M196 330q20 10 14 40" stroke="#e86a8a" stroke-width="5" fill="none" stroke-linecap="round"/>' + sparkle(240, 300) + '</g>';
  // Mauseloch
  back += '<rect x="0" y="502" width="1000" height="18" fill="#5a3a24"/><path d="M296 520v-18a18 18 0 0 1 36 0v18Z" fill="#1c120c"/>';
  back += '</svg>';
  let mid = open + defs + fl.draw;
  if (!night) mid += '<path d="M430 520L570 520L700 760L300 760Z" fill="url(#czbeam)" opacity=".7"/>';
  mid += '<g data-cz="mouse" class="cz-hit cz-mouse"><g transform="translate(-330 0)"><g class="cz-mousein"><ellipse cx="644" cy="514" rx="13" ry="9" fill="#9a9aa6"/><circle cx="634" cy="506" r="6" fill="#b0b0bc"/><circle cx="634" cy="506" r="3" fill="#f2a0b0"/><circle cx="638" cy="512" r="1.8" fill="#1c1410"/><circle cx="630" cy="514" r="1.4" fill="#f2a0b0"/><path d="M622 514l-10 -2M622 516l-10 2" stroke="#6a6a76" stroke-width="1"/></g></g></g>';
  // Bücherstapel & Bilderrahmen hinten
  mid += '<g><rect x="600" y="496" width="70" height="12" rx="2" fill="#7aa6c8"/><rect x="606" y="484" width="60" height="12" rx="2" fill="#c97a86"/><rect x="598" y="472" width="66" height="12" rx="2" fill="#e0a35e"/></g>';
  mid += '<g transform="rotate(-8 370 470)"><rect x="330" y="420" width="90" height="110" rx="4" fill="#b8862a"/><rect x="340" y="430" width="70" height="90" fill="#d8c8a8"/><path d="M340 500l20 -24 16 14 12 -10 22 20v20h-70Z" fill="#9cc5a1"/></g>';
  // Kartonstapel
  mid += '<g data-cz="abox" data-i="2" class="cz-hit cz-abox"><ellipse cx="840" cy="690" rx="140" ry="16" fill="#2a1a10" opacity=".3" filter="url(#czbl)"/><rect x="720" y="576" width="244" height="110" fill="#c99668"/><path d="M720 576h244" stroke="#a8784e" stroke-width="5"/><path d="M842 576v110" stroke="#a8784e" stroke-width="3" opacity=".5"/>' +
    '<rect x="760" y="478" width="170" height="100" fill="#d6a476" transform="rotate(2 845 528)"/><path d="M760 480l-20 -22 64 10ZM930 484l26 -20 -60 8Z" fill="#e2b488"/><rect x="790" y="512" width="110" height="34" rx="3" fill="#f6ead2" transform="rotate(2 845 528)"/><text x="845" y="535" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="800" fill="#8a5e3a" transform="rotate(2 845 528)">OMAS SACHEN</text>' +
    '<path d="M752 620h60" stroke="#8a5e3a" stroke-width="4" opacity=".4"/>' + sparkle(900, 470) + '</g>';
  // Truhe
  mid += '<g data-cz="abox" data-i="1" class="cz-hit cz-abox"><ellipse cx="170" cy="700" rx="150" ry="16" fill="#2a1a10" opacity=".35" filter="url(#czbl)"/><rect x="40" y="600" width="260" height="96" rx="8" fill="#8a4a2a"/><path d="M40 604C40 560 300 560 300 604Z" fill="#9a5632"/>' +
    '<path d="M80 566v130M260 566v130" stroke="#c9a45a" stroke-width="12"/><path d="M40 604h260" stroke="#5a2e1a" stroke-width="5"/><rect x="152" y="596" width="36" height="34" rx="5" fill="#e2b84a"/><circle cx="170" cy="610" r="5" fill="#5a3a10"/><path d="M170 612v10" stroke="#5a3a10" stroke-width="4"/>' +
    '<path d="M60 640h220M60 668h220" stroke="#6e3a20" stroke-width="2" opacity=".6"/>' + sparkle(270, 560) + '</g>';
  mid += '</svg>';
  let shade = open + defs + '<rect width="1000" height="760" fill="#2a1408" opacity="' + (night ? 0.42 : 0.14) + '"/>';
  if (!night) shade += '<path d="M440 270L560 270L720 760L280 760Z" fill="#fff6d8" opacity=".1"/><g class="cz-dust">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => '<circle style="animation-delay:-' + (i * 1.6).toFixed(1) + 's;animation-duration:' + (9 + i % 4) + 's" cx="' + (430 + (i * 47) % 160) + '" cy="' + (330 + (i * 61) % 320) + '" r="' + (1.5 + i % 3) + '" fill="#fff8e0"/>').join('') + '</g>';
  else shade += '<ellipse cx="700" cy="230" rx="300" ry="260" fill="url(#czl)" opacity=".7"/>';
  shade += '</svg>';
  return { back: back, mid: mid, shade: shade, front: '', night: night };
}
function atticSearch(i, el) {
  const a = atticDay();
  if (cz.searching) return;
  if (a.left <= 0) { czToast('🕯️ Für heute ist genug gestöbert. Morgen gibt es neue Kisten!'); return; }
  a.left--; a.total++;
  cz.searching = true;
  if (el) { el.classList.remove('cz-shake'); void el.getBBox; el.classList.add('cz-shake'); }
  sfx('swish');
  petTask('search');
  if (S.pet && !S.pet.sleep) czSay(pick(['*steckt den Kopf in die Kiste*', 'Lass mich helfen! *wühl wühl*', 'Was ist da drin? WAS IST DA DRIN?']), 1200);
  setTimeout(() => {
    cz.searching = false;
    const r = Math.random(), notFound = ATTIC_FINDS.filter(f => !a.found[f.id]);
    let html;
    if (r < 0.14) {
      const c = addCoins(2);
      html = atticResult('💨', 'Nur Staub!', 'Hatschi! … Wenigstens lag eine Münze drin (+' + c + ' 🪙).');
      czFace('shock', 1200); setTimeout(() => czSay('HATSCHI! 🤧'), 200);
    } else if (r < 0.55 || !notFound.length) {
      const c = addCoins(Math.round(rnd(6, 18)) + (notFound.length ? 0 : 10));
      html = atticResult('🪙', c + ' Katzentaler', 'In einer alten Manteltasche gefunden!');
    } else {
      let tot = notFound.reduce((s, f) => s + f.w, 0), x = Math.random() * tot, f = notFound[0];
      for (const g of notFound) { x -= g.w; if (x <= 0) { f = g; break; } }
      a.found[f.id] = 1;
      const n = Object.keys(a.found).length;
      let extra = '';
      if (n === 6 && !H().accOwned['hat:tophat']) { H().accOwned['hat:tophat'] = 1; extra = '<div class="cz-unlock">🎩 Freigeschaltet: <b>Zylinder</b> – findest du unter Einrichten → Accessoires!</div>'; }
      if (n === ATTIC_FINDS.length) { const c = addCoins(250); extra += '<div class="cz-unlock">🏆 Alle Schätze gefunden! +' + c + ' Katzentaler</div>'; }
      html = atticResult(f.ic, f.n, f.d + '<br><small class="cz-found">Schatz ' + n + ' von ' + ATTIC_FINDS.length + '</small>' + extra, true);
      petLog('🕯️ Auf dem Dachboden gefunden: ' + f.n + '.');
      sfx('rare');
      if (S.pet && !S.pet.sleep) setTimeout(() => czFace('happy', 1600), 100);
    }
    czSheet('<div class="cz-sheetbox shop">' + czSheetHead('🕯️ Dachboden') + html + '<div class="cz-row2"><button class="cz-big" data-cz="sheetclose">Weiterstöbern (' + a.left + ' übrig)</button><button class="cz-link" data-cz="atticbook">📖 Schatzkiste ansehen</button></div></div>');
    cz.sig = ''; czRender(true); save();
  }, 900);
}
function atticResult(ic, title, txt, rare) {
  return '<div class="cz-find' + (rare ? ' rare' : '') + '"><div class="cz-findic">' + ic + '</div><b>' + title + '</b><p>' + txt + '</p></div>';
}
function czAtticBook() {
  const a = atticDay();
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('📖 Schatzkiste') + '<div class="cz-coll">' + ATTIC_FINDS.map(f => '<div class="cz-collit' + (a.found[f.id] ? '' : ' unk') + '"><span>' + (a.found[f.id] ? f.ic : '❔') + '</span><b>' + (a.found[f.id] ? f.n : '???') + '</b></div>').join('') + '</div><div class="cz-tip">' + Object.keys(a.found).length + ' von ' + ATTIC_FINDS.length + ' gefunden. Bei 6 Schätzen gibt es einen Zylinder, bei allen 12 eine große Belohnung. Jeden Tag kannst du 5 Kisten durchstöbern. 🐭 Mäuse erwischt: ' + (a.mice || 0) + '</div></div>');
}
function atticMouse() {
  const a = atticDay(), el = document.querySelector('.cz-mouse');
  const out = el && el.classList.contains('peek');
  const me = czMainBox();
  if (me) { me.classList.remove('pounce'); void me.offsetWidth; me.classList.add('pounce'); }
  sfx('squeak');
  if (out && Math.random() < 0.55) {
    a.mice = (a.mice || 0) + 1;
    petGain('f', 8); petXp(3);
    czSay(pick(['Erwischt! … und gleich wieder freigelassen. 🐭', 'HAB DICH! *lässt sie stolz wieder laufen*', 'Die Maus und ich sind jetzt Freunde.']));
    if (el) el.classList.remove('peek');
    save();
  } else czSay(pick(['Zu langsam! Sie ist im Loch verschwunden.', '*starrt das Mauseloch an* Ich warte.', 'Ich weiß, dass du da drin bist!']));
}
function atticMousePeek() {
  const el = document.querySelector('.cz-mouse');
  if (!el || el.classList.contains('peek')) return;
  el.classList.add('peek');
  setTimeout(() => { el.classList.remove('peek'); }, 3600);
  if (S.pet && !S.pet.sleep && Math.random() < 0.5) czSay(pick(['!!! Da war was!', '*Ohren nach vorn* Eine MAUS!', '*wackelt mit dem Po*']), 1800);
}

/* ======================= STRAND ======================= */
const SHELLS = [
  { id: 'scallop', n: 'Jakobsmuschel', w: 20, r: 'Häufig' },
  { id: 'spiral', n: 'Schneckenhaus', w: 20, r: 'Häufig' },
  { id: 'cowrie', n: 'Kaurimuschel', w: 16, r: 'Häufig' },
  { id: 'clam', n: 'Herzmuschel', w: 18, r: 'Häufig' },
  { id: 'star', n: 'Seestern', w: 9, r: 'Selten' },
  { id: 'dollar', n: 'Sanddollar', w: 8, r: 'Selten' },
  { id: 'glass', n: 'Meerglas', w: 7, r: 'Selten' },
  { id: 'conch', n: 'Tritonshorn', w: 3.5, r: 'Episch' },
  { id: 'pearl', n: 'Muschel mit Perle', w: 2.5, r: 'Episch' },
  { id: 'bottle', n: 'Flaschenpost', w: 1.2, r: 'Legendär' }
];
const SHELL_BY = {}; SHELLS.forEach(s => { SHELL_BY[s.id] = s; });
const SHELL_POS = [[120, 690], [300, 560], [420, 720], [560, 520], [640, 700], [700, 600], [880, 560], [230, 520], [80, 600], [600, 600], [380, 620], [930, 650]];
const BOTTLE_NOTES = ['„Wer das findet, ist eine sehr gute Katze.“', '„Hilfe! Ich bin auf einer Insel ohne Thunfisch!“', '„Grüße von Kapitän Schnurrbart. Der Schatz ist im Karton.“'];
function shellSVG(id, big) {
  const v = big ? '-30 -30 60 60' : '-22 -22 44 44';
  let s = '';
  if (id === 'scallop') { s = '<path d="M-16 8L0 -16L16 8Q0 16 -16 8Z" fill="#f6b08a"/>'; for (let k = -3; k <= 3; k++) s += '<path d="M0 -14L' + (k * 5) + ' 10" stroke="#e08a6a" stroke-width="1.6"/>'; s += '<path d="M-6 10h12l-2 5h-8Z" fill="#e8987a"/>'; }
  else if (id === 'spiral') s = '<path d="M-14 10C-18 -4 -4 -18 10 -12C18 -8 16 4 8 8C2 11 -6 8 -6 2C-6 -3 0 -5 3 -2" fill="#f2dcc0" stroke="#c49a6a" stroke-width="2"/><path d="M-14 10L14 12L8 8" fill="#e8c8a0"/>';
  else if (id === 'cowrie') s = '<ellipse rx="15" ry="10" fill="#e8b878"/><ellipse rx="15" ry="10" fill="none" stroke="#c48a4a" stroke-width="1.5"/><g fill="#8a5a2a">' + [[-8, -3], [-2, -5], [5, -3], [-5, 3], [3, 4], [9, 1]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.6"/>').join('') + '</g>';
  else if (id === 'clam') { s = '<path d="M-14 6C-14 -10 14 -10 14 6Q0 14 -14 6Z" fill="#fff6ec" stroke="#d8c4b0" stroke-width="1.5"/>'; for (let k = -2; k <= 2; k++) s += '<path d="M' + (k * 5) + ' -6Q' + (k * 6) + ' 2 ' + (k * 6) + ' 9" stroke="#e8c8c8" stroke-width="1.4" fill="none"/>'; }
  else if (id === 'star') s = '<path d="M0 -16L4 -5 16 -5 6 2 10 14 0 6 -10 14 -6 2 -16 -5 -4 -5Z" fill="#f08a4a" stroke="#c8622a" stroke-width="1.4" stroke-linejoin="round"/><g fill="#ffd0a8"><circle cy="-6" r="1.4"/><circle cx="-5" cy="0" r="1.2"/><circle cx="5" cy="0" r="1.2"/></g>';
  else if (id === 'dollar') s = '<circle r="14" fill="#f2e4c8" stroke="#d4c09a" stroke-width="1.5"/><g fill="#c8b088">' + [0, 72, 144, 216, 288].map(a => '<ellipse cx="0" cy="-6" rx="2" ry="4.5" transform="rotate(' + a + ')"/>').join('') + '</g>';
  else if (id === 'glass') s = '<path d="M-12 -4Q-8 -14 6 -10Q16 -4 10 8Q0 14 -10 8Q-16 2 -12 -4Z" fill="#7fd0b0" opacity=".8"/><path d="M-6 -6Q0 -10 6 -6" stroke="#fff" stroke-width="2" opacity=".7" fill="none"/>';
  else if (id === 'conch') s = '<path d="M-16 6L10 -14Q18 -8 14 4Q6 14 -16 6Z" fill="#f6c6a8" stroke="#d08a6a" stroke-width="1.5"/><path d="M-10 4Q0 -2 8 -10" stroke="#ff9a8a" stroke-width="3" fill="none"/><path d="M10 -14l4 -4M14 -8l5 -2M15 -1l5 1" stroke="#d08a6a" stroke-width="2.4" stroke-linecap="round"/>';
  else if (id === 'pearl') s = '<path d="M-16 2C-16 -12 16 -12 16 2Z" fill="#c8b4e8"/><path d="M-16 2Q0 14 16 2Q0 8 -16 2Z" fill="#a890d0"/><circle cy="-1" r="6" fill="#fffaf2"/><circle cx="-2" cy="-3" r="2" fill="#fff"/>';
  else if (id === 'bottle') s = '<g transform="rotate(-30)"><rect x="-8" y="-10" width="16" height="24" rx="6" fill="#9ad0c0" opacity=".85"/><rect x="-4" y="-17" width="8" height="8" rx="2" fill="#9ad0c0"/><rect x="-4" y="-20" width="8" height="5" rx="1" fill="#b8865a"/><rect x="-5" y="-4" width="10" height="12" rx="2" fill="#f6ead2"/></g>';
  return '<svg viewBox="' + v + '">' + s + '</svg>';
}
function beachDay() {
  const h = H();
  if (!h.beach) h.beach = { day: '', got: [], book: {}, castle: '', crabs: 0, pinched: 0, notes: 0 };
  if (h.beach.day !== dayKey()) { h.beach.day = dayKey(); h.beach.got = []; }
  return h.beach;
}
function beachShells() {
  let seed = 7; for (const ch of dayKey()) seed = (seed * 31 + ch.charCodeAt(0)) % 100003;
  const rnd2 = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const pos = SHELL_POS.slice(), out = [];
  for (let k = 0; k < 6; k++) {
    const p = pos.splice(Math.floor(rnd2() * pos.length), 1)[0];
    let tot = SHELLS.reduce((s, x) => s + x.w, 0), x = rnd2() * tot, sh = SHELLS[0];
    for (const g of SHELLS) { x -= g.w; if (x <= 0) { sh = g; break; } }
    out.push({ i: k, x: p[0], y: p[1], id: sh.id });
  }
  return out;
}
function beachShellsLeft() { const b = beachDay(); return beachShells().filter(s => b.got.indexOf(s.i) < 0).length; }
function czBeachLayers() {
  const k = czSky(), b = beachDay(), night = k.night, w = k.winter;
  const open = '<svg class="cz-room" viewBox="0 0 1000 760" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">';
  const sea = night ? ['#1e3a6a', '#2c5288'] : w ? ['#6a98b8', '#9ac0d4'] : ['#3a9ad0', '#7fd0e6'];
  const sand = night ? ['#a89878', '#8a7a60'] : w ? ['#e8dcc4', '#d8c8a8'] : ['#f8e0aa', '#ecc888'];
  const defs = '<defs><linearGradient id="czbs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + k.sky[0] + '"/><stop offset="1" stop-color="' + k.sky[1] + '"/></linearGradient>' +
    '<linearGradient id="czsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sea[0] + '"/><stop offset="1" stop-color="' + sea[1] + '"/></linearGradient>' +
    '<linearGradient id="czsand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sand[0] + '"/><stop offset="1" stop-color="' + sand[1] + '"/></linearGradient>' +
    '<radialGradient id="czgsun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".4" stop-color="#ffe27a" stop-opacity=".8"/><stop offset="1" stop-color="#ffe27a" stop-opacity="0"/></radialGradient>' +
    '<filter id="czbl"><feGaussianBlur stdDeviation="8"/></filter></defs>';
  let back = open + defs + '<rect width="1000" height="330" fill="url(#czbs)"/>';
  back += night ? '<circle cx="760" cy="110" r="34" fill="#fff6d8"/><circle cx="774" cy="102" r="32" fill="' + k.sky[0] + '"/>' + [[120, 60], [300, 120], [460, 50], [620, 150], [900, 70]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2" fill="#fff" class="cz-twinkle"/>').join('')
    : '<circle cx="760" cy="120" r="110" fill="url(#czgsun)"/><circle cx="760" cy="120" r="38" fill="#fff2a8"/>';
  back += '<g class="cz-cloud" fill="#fff" opacity="' + (night ? 0.25 : 0.9) + '"><ellipse cx="200" cy="100" rx="70" ry="22"/><ellipse cx="236" cy="86" rx="40" ry="24"/><ellipse cx="540" cy="70" rx="50" ry="16"/></g>';
  back += '<path d="M700 330q40 -40 90 -10q30 -24 60 10Z" fill="' + (night ? '#2a3a5a' : '#7aa88a') + '" opacity=".8"/>';
  back += '<rect y="320" width="1000" height="180" fill="url(#czsea)"/>';
  back += '<g class="cz-waves" stroke="#fff" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round">' + [[80, 350], [320, 372], [560, 356], [820, 384], [180, 410], [460, 430], [740, 420]].map(p => '<path d="M' + p[0] + ' ' + p[1] + 'q15 -8 30 0t30 0"/>').join('') + '</g>';
  if (night) back += '<path d="M740 330L780 330 800 500 720 500Z" fill="#fff6d8" opacity=".12"/>';
  back += '<g class="cz-boat"><path d="M300 326h60l-8 10h-44Z" fill="#8a5a3a"/><path d="M330 324V280L356 320Z" fill="#fff"/><path d="M328 324V288L308 320Z" fill="#f2b8c6"/></g>';
  if (!night) back += '<g class="cz-gull" stroke="#5a5a6a" stroke-width="3" fill="none" stroke-linecap="round"><path d="M0 0q8 -8 16 0q8 -8 16 0"/><path d="M40 20q6 -6 12 0q6 -6 12 0"/></g>';
  back += '</svg>';
  let mid = open + defs + '<path d="M0 470Q250 450 500 466T1000 460V760H0Z" fill="url(#czsand)"/>';
  mid += '<path d="M0 470Q250 450 500 466T1000 460V492Q750 500 500 494T0 500Z" fill="' + (night ? '#7a6a50' : '#d8b878') + '" opacity=".55"/>';
  mid += '<path class="cz-foam" d="M0 474Q60 464 120 474T240 472T360 476T480 470T600 474T720 470T840 474T1000 468" stroke="#fff" stroke-width="7" fill="none" opacity=".85" stroke-linecap="round"/>';
  for (let i = 0; i < 40; i++) mid += '<circle cx="' + ((i * 137) % 1000) + '" cy="' + (500 + (i * 71) % 250) + '" r="' + (1 + i % 3) + '" fill="' + (night ? '#6a5a40' : '#d4b070') + '" opacity=".5"/>';
  // Sonnenschirm & Handtuch
  mid += '<path d="M90 640L340 640 360 600 120 600Z" fill="#fff"/><path d="M110 600L90 640M150 600L135 640M190 600L180 640M230 600L225 640M270 600L270 640M310 600L315 640M350 600L360 640" stroke="#5ab0e0" stroke-width="12"/>' +
    '<path d="M240 600L234 380" stroke="#e8e0d4" stroke-width="7"/><path d="M110 400Q234 300 360 400Z" fill="#f0636a"/>' + [0, 1, 2, 3, 4].map(i => '<path d="M' + (110 + i * 50) + ' 400Q' + (150 + i * 46) + ' 340 234 344L' + (135 + i * 50) + ' 400Z" fill="#fff" opacity="' + (i % 2 ? 0 : 0.95) + '"/>').join('') + '<path d="M110 400q25 12 50 0t50 0 50 0 50 0 50 0" fill="none" stroke="#c84a50" stroke-width="3"/>';
  // Sandburg
  const broken = b.castle === dayKey();
  mid += '<g data-cz="castle" class="cz-hit">' + (broken ? '<path d="M700 560Q780 500 870 560Z" fill="' + sand[1] + '"/><path d="M730 548l14 -8 10 6M800 532l10 -6 12 8" stroke="' + sand[0] + '" stroke-width="5" fill="none"/>'
    : '<rect x="710" y="500" width="150" height="60" fill="#e8c080"/><rect x="700" y="470" width="40" height="90" fill="#eccb8e"/><rect x="830" y="470" width="40" height="90" fill="#eccb8e"/><rect x="760" y="450" width="50" height="60" fill="#f0d29a"/>' +
      [700, 830].map(x => '<path d="M' + x + ' 470h8v-8h8v8h8v-8h8v8h8" fill="#eccb8e"/>').join('') + '<path d="M760 450h10v-8h10v8h10v-8h10v8h10" fill="#f0d29a"/><path d="M785 450V412" stroke="#8a5a3a" stroke-width="3"/><path d="M785 412l24 8 -24 8Z" fill="#f0636a" class="cz-flag"/><path d="M770 560v-26a15 15 0 0 1 30 0v26Z" fill="#c89a5a"/>') +
    '</g><g transform="translate(900 560)"><path d="M-20 0h40l-6 34h-28Z" fill="#5ab0e0"/><path d="M-20 0q20 -20 40 0" stroke="#3a8ab8" stroke-width="3" fill="none"/><path d="M22 -30L30 30" stroke="#f6c94e" stroke-width="5"/></g>';
  // Muscheln
  beachShells().forEach(s => { if (b.got.indexOf(s.i) >= 0) return; mid += '<g data-cz="shell" data-i="' + s.i + '" class="cz-hit cz-shell"><g transform="translate(' + s.x + ' ' + s.y + ')"><ellipse cy="12" rx="18" ry="5" fill="#000" opacity=".1"/><g transform="scale(1.4)">' + shellSVG(s.id).replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g><path class="cz-glint" d="M14 -16l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" fill="#fff"/></g></g>'; });
  // Krabbe
  mid += '<g data-cz="crab" class="cz-hit cz-crab"><g class="cz-crabwalk"><ellipse cx="0" cy="0" rx="20" ry="13" fill="#e8584a"/><path d="M-18 4l-10 8M-16 8l-8 10M18 4l10 8M16 8l8 10" stroke="#c8402e" stroke-width="3" stroke-linecap="round"/><path d="M-16 -6l-12 -10M16 -6l12 -10" stroke="#c8402e" stroke-width="3"/><circle cx="-30" cy="-18" r="7" fill="#e8584a"/><circle cx="30" cy="-18" r="7" fill="#e8584a"/><path d="M-6 -12v-8M6 -12v-8" stroke="#c8402e" stroke-width="2"/><circle cx="-6" cy="-21" r="3" fill="#fff"/><circle cx="6" cy="-21" r="3" fill="#fff"/><circle cx="-6" cy="-21" r="1.5" fill="#1c1410"/><circle cx="6" cy="-21" r="1.5" fill="#1c1410"/></g></g>';
  // Felsen
  mid += '<g><path d="M760 760C760 690 800 650 870 650C940 650 1000 690 1000 760Z" fill="#8a8a94"/><path d="M790 690C820 664 880 660 930 680" stroke="#a8a8b2" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M770 740q20 -24 40 -6M940 700q20 -20 50 0" stroke="#5e9a6a" stroke-width="6" fill="none" stroke-linecap="round"/></g>';
  mid += '</svg>';
  let shade = open + defs;
  if (night) shade += '<rect width="1000" height="760" fill="#1a1846" opacity=".36"/>';
  else if (k.dusk) shade += '<rect width="1000" height="760" fill="#ff9a5c" opacity=".12"/>';
  else shade += '<path d="M620 0L1000 0 1000 380Z" fill="#fff6c8" opacity=".14"/>';
  shade += '</svg>';
  return { back: back, mid: mid, shade: shade, front: '', night: night };
}
function beachShellTap(i) {
  const b = beachDay(), s = beachShells().find(x => x.i === i);
  if (!s || b.got.indexOf(i) >= 0) return;
  b.got.push(i);
  const sh = SHELL_BY[s.id], first = !b.book[s.id];
  b.book[s.id] = (b.book[s.id] || 0) + 1;
  petTask('shell');
  sfx(sh.w < 4 ? 'rare' : 'pop');
  let txt = '🐚 ' + sh.n + (first ? ' – neu in der Sammlung!' : '') + ' (' + sh.r + ')';
  if (s.id === 'bottle') { const c = addCoins(50); b.notes = (b.notes || 0) + 1; txt = '🍾 Eine Flaschenpost! ' + pick(BOTTLE_NOTES) + ' (+' + c + ' 🪙)'; }
  else addCoins(sh.w < 4 ? 15 : sh.w < 10 ? 5 : 2);
  const kinds = Object.keys(b.book).length;
  if (kinds >= 5 && !H().accOwned['hat:sunhat']) { H().accOwned['hat:sunhat'] = 1; setTimeout(() => czToast('👒 Freigeschaltet: Sonnenhut! (Einrichten → Accessoires)'), 2900); }
  if (kinds === SHELLS.length && first) { const c = addCoins(200); setTimeout(() => czToast('🏆 Alle Muscheln gesammelt! +' + c + ' Katzentaler'), 5600); }
  czToast(txt);
  if (S.pet && !S.pet.sleep) setTimeout(() => czSay(s.id === 'star' ? 'Ein Stern! Ist der vom Himmel gefallen?' : s.id === 'bottle' ? 'Post! Für MICH?' : pick(['*schnuppert an der Muschel* Riecht nach Fisch!', 'Ooh, glänzt die schön!', 'Darf ich die behalten?'])), 300);
  petLog('🐚 Am Strand gefunden: ' + sh.n + '.');
  cz.sig = ''; czRender(true); save();
}
function czShellBook() {
  const b = beachDay();
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('🐚 Muschelsammlung') + '<div class="cz-coll">' + SHELLS.map(s => '<div class="cz-collit' + (b.book[s.id] ? '' : ' unk') + '"><span class="sv">' + (b.book[s.id] ? shellSVG(s.id, true) : '❔') + '</span><b>' + (b.book[s.id] ? s.n : '???') + '</b><small>' + (b.book[s.id] ? b.book[s.id] + '× · ' + s.r : s.r) + '</small></div>').join('') + '</div><div class="cz-tip">' + Object.keys(b.book).length + ' von ' + SHELLS.length + ' Arten. Jeden Tag spült das Meer 6 neue Muscheln an. Bei 5 Arten gibt es einen Sonnenhut! 🦀 Krabben gejagt: ' + (b.crabs || 0) + '</div></div>');
}
function beachCrab() {
  const b = beachDay(), me = czMainBox();
  if (!S.pet || S.pet.sleep || cz.busy) return;
  b.crabs = (b.crabs || 0) + 1;
  if (me) { me.classList.remove('pounce'); void me.offsetWidth; me.classList.add('pounce'); }
  const cr = document.querySelector('.cz-crab'); if (cr) { cr.classList.remove('flee'); void cr.getBBox; cr.classList.add('flee'); setTimeout(() => cr.classList.remove('flee'), 1400); }
  if (Math.random() < 0.4) { b.pinched = (b.pinched || 0) + 1; czFace('shock', 1600); czHiss(); czSay(pick(['AUA! Sie hat mich gezwickt! 😾', 'Die Krabbe hat Scheren! Das ist unfair!'])); }
  else { petGain('f', 6); czSay(pick(['Sie läuft SEITWÄRTS! Wie macht sie das?!', '*jagt die Krabbe im Kreis*', 'Komm zurück, kleiner roter Freund!'])); }
  sfx('hop'); save();
}
function beachCastle() {
  const b = beachDay();
  if (b.castle === dayKey()) { czSay('Die Sandburg ist … äh … abgerissen worden. Von jemandem. Nicht von mir.'); return; }
  b.castle = dayKey();
  const me = czMainBox(); if (me) { me.classList.remove('pounce'); void me.offsetWidth; me.classList.add('pounce'); }
  sfx('boing');
  setTimeout(() => czSay(pick(['*tritt die Sandburg um* Ups. … Nicht ups.', 'Ich bin Godzilla! RAWR! 🏰💥', 'Das war Kunst. Moderne Kunst.'])), 300);
  cz.sig = ''; setTimeout(() => czRender(true), 250); save();
}

/* ======================= EREIGNISSE ======================= */
const CZ_EVENTS = [
  { k: 'nikolaus', m: 12, d: [6, 6], ic: '🥾', t: 'Nikolaus war da!', s: 'In den Stiefeln liegen Leckereien.', coins: 40 },
  { k: 'xmas', m: 12, d: [24, 26], ic: '🎁', t: 'Frohe Weihnachten!', s: 'Unter dem Baum liegt ein Geschenk für euch.', coins: 100, acc: 'hat:elf' },
  { k: 'silvester', m: 12, d: [31, 31], ic: '🎆', t: 'Silvester!', s: 'Heute Nacht leuchtet Feuerwerk am Himmel.', coins: 50, fw: 1 },
  { k: 'newyear', m: 1, d: [1, 1], ic: '🍀', t: 'Frohes neues Jahr!', s: 'Ein Glücksklee für das neue Jahr.', coins: 60, fw: 1 },
  { k: 'valentin', m: 2, d: [14, 14], ic: '💝', t: 'Valentinstag', s: 'Deine Katzen haben dich ganz doll lieb.', coins: 40, love: 1 },
  { k: 'catday', m: 2, d: [17, 17], ic: '🐱', t: 'Tag der Katze!', s: 'Heute werden alle Katzen gefeiert.', coins: 80, boost: 1 },
  { k: 'spring', m: 3, d: [20, 21], ic: '🌷', t: 'Frühlingsanfang', s: 'Die Sonne kitzelt die Schnurrhaare.', coins: 30 },
  { k: 'catday2', m: 8, d: [8, 8], ic: '🐱', t: 'Internationaler Katzentag!', s: 'Heute werden alle Katzen gefeiert.', coins: 80, boost: 1 },
  { k: 'halloween', m: 10, d: [31, 31], ic: '🎃', t: 'Halloween', s: 'Süßes oder Saures!', coins: 50 }
];
function czEventNow() {
  if (cz.forceEvent) return CZ_EVENTS.find(e => e.k === cz.forceEvent);
  const d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
  return CZ_EVENTS.find(e => e.m === m && dd >= e.d[0] && dd <= e.d[1]);
}
function petBdayMonths(p) { return Math.floor(petAgeDays(p) / 30); }
function czBdayCat() { return petAll().find(p => petBdayMonths(p) >= 1 && (p.bdayM || 0) < petBdayMonths(p)); }
function czEventSig() { const e = czEventNow(), b = czBdayCat(); return (e && !czEvClaimed(e) ? e.k : '') + (b ? b.name : '') + (visHere() && czPlace() !== 'garden' ? 'v' : ''); }
function czEvClaimed(e) { const ev = H().ev || {}; return ev[e.k] === new Date().getFullYear(); }
function czEventsHtml() {
  let s = '';
  const b = czBdayCat();
  if (b) { const m = petBdayMonths(b); s += '<div class="cz-event bday"><span class="ic">🎂</span><div><b>' + esc(b.name) + ' hat Geburtstag!</b><small>Heute wird ' + esc(b.name) + ' ' + m + (m === 1 ? ' Monat' : ' Monate') + ' alt.</small></div><button class="cz-claim" data-cz="party" data-i="' + petAll().indexOf(b) + '">Party! 🎉</button></div>'; }
  const e = czEventNow();
  if (e && !czEvClaimed(e)) s += '<div class="cz-event"><span class="ic">' + e.ic + '</span><div><b>' + e.t + '</b><small>' + e.s + '</small></div><button class="cz-claim" data-cz="evgift">Öffnen 🎁</button></div>';
  if (visHere() && czPlace() !== 'garden') s += '<div class="cz-event vis"><span class="ic">👀</span><div><b>Besuch im Garten</b><small>' + (H().vis.fed >= 3 ? esc(H().vis.name) + ' sitzt auf dem Zaun.' : 'Eine fremde Katze sitzt auf dem Gartenzaun …') + '</small></div><button class="cz-claim" data-cz="goplace" data-id="garden">Hinsehen</button></div>';
  return s ? '<div class="cz-events">' + s + '</div>' : '';
}
function czEventClaim() {
  const e = czEventNow();
  if (!e || czEvClaimed(e)) return;
  H().ev = H().ev || {};
  H().ev[e.k] = new Date().getFullYear();
  const c = addCoins(e.coins);
  let txt = e.ic + ' ' + e.t + ' +' + c + ' Katzentaler';
  if (e.acc && !H().accOwned[e.acc]) { H().accOwned[e.acc] = 1; const a = PET_ACC.find(x => x.slot + ':' + x.id === e.acc); txt += ' und ' + (a ? a.icon + ' ' + a.name : 'ein Accessoire') + '!'; }
  if (e.love) { petAll().forEach(p => { p.f = Math.min(100, p.f + 15); }); czHearts(12); czLoveBlink(); }
  if (e.boost) petAll().forEach(p => { ['h', 'f', 'e', 'c'].forEach(k => { p[k] = Math.min(100, p[k] + 20); }); });
  if (e.fw) czFireworkShow();
  czConfetti(30);
  sfx('rare');
  czToast(txt);
  petLog(e.ic + ' ' + e.t);
  cz.sig = ''; czRender(true); save();
}
/* ---------- Geburtstag ---------- */
function czPartyAcc(acc) { return cz.partyUntil && petNow() < cz.partyUntil ? Object.assign({}, acc, { hat: 'party' }) : acc; }
function czParty(p, cake) {
  cz.partyUntil = petNow() + 45000;
  czConfetti(50);
  czBirthdaySong();
  cz.sig = ''; czRender(true);
  setTimeout(() => { cz.catSig = ''; czCatUpdate(true); }, 50);
  setTimeout(() => { cz.catSig = ''; czCatUpdate(true); }, 45200);
  if (cake) return;
  const m = petBdayMonths(p);
  p.bdayM = m;
  H().parties = (H().parties || 0) + 1;
  const a = S.pet; S.pet = p; petXp(30); petGain('f', 25); S.pet = a;
  const toys = PET_TOYS.filter(t => t.cost && !H().toys[t.id]), accs = PET_ACC.filter(x => x.cost && !x.season && !x.secret && !H().accOwned[x.slot + ':' + x.id]);
  let gift;
  if (toys.length && Math.random() < 0.5) { const t = pick(toys); H().toys[t.id] = 1; gift = t.icon + ' ' + t.name; }
  else if (accs.length) { const x = pick(accs); H().accOwned[x.slot + ':' + x.id] = 1; gift = x.icon + ' ' + x.name; }
  else gift = '🪙 ' + addCoins(60) + ' Katzentaler';
  petLog('🎂 ' + p.name + ' ist ' + m + (m === 1 ? ' Monat' : ' Monate') + ' alt geworden! Geschenk: ' + gift);
  setTimeout(() => { czToast('🎁 Geburtstagsgeschenk für ' + p.name + ': ' + gift + '!'); }, 1800);
  setTimeout(() => czSay(p === S.pet ? pick(['Alles für MICH?! 🥳', 'Das ist der beste Tag meines Lebens!', '*trägt stolz den Partyhut*']) : 'Hoch soll ' + p.name + ' leben! 🎉'), 600);
  save();
}
function czBirthdaySong() {
  if (!soundOn()) return;
  const N = { G: 392, A: 440, B: 494, C: 523, D: 587, E: 659, F: 698, G2: 784 };
  const seq = [['G', 0.3], ['G', 0.15], ['A', 0.45], ['G', 0.45], ['C', 0.45], ['B', 0.9], ['G', 0.3], ['G', 0.15], ['A', 0.45], ['G', 0.45], ['D', 0.45], ['C', 0.9]];
  let t = 0.1;
  seq.forEach(n => { try { tone(N[n[0]], 0, n[1] * 0.9, 'triangle', 0.05, t); } catch (e) {} t += n[1]; });
}
function czConfetti(n) {
  const fx = document.getElementById('cz-fx');
  if (!fx || reducedMotion()) return;
  const cols = ['#ff7aa8', '#ffd34a', '#7ac6f0', '#9ad07a', '#c8a2f0', '#ff9a5c'];
  for (let k = 0; k < n; k++) {
    const e = document.createElement('i');
    e.className = 'cz-confetti';
    e.style.left = rnd(2, 98) + '%';
    e.style.background = cols[k % cols.length];
    e.style.animationDelay = (Math.random() * 0.8) + 's';
    e.style.animationDuration = rnd(1.8, 3.2) + 's';
    e.style.setProperty('--rx', rnd(-60, 60) + 'px');
    fx.appendChild(e);
    setTimeout(() => e.remove(), 4400);
  }
}
/* ---------- Feuerwerk ---------- */
function czFirework(x, y) {
  const fx = document.getElementById('cz-fx');
  if (!fx || reducedMotion()) return;
  const c = pick(['#ff7aa8', '#ffd34a', '#7af0ff', '#b8ff7a', '#c8a2f0', '#ff9a5c']);
  const box = document.createElement('div');
  box.className = 'cz-fw';
  box.style.left = (x != null ? x : rnd(40, 60)) + '%';
  box.style.top = (y != null ? y : rnd(10, 30)) + '%';
  for (let k = 0; k < 18; k++) { const e = document.createElement('i'); e.style.background = c; e.style.color = c; e.style.setProperty('--a', (k * 20) + 'deg'); box.appendChild(e); }
  fx.appendChild(box);
  setTimeout(() => box.remove(), 1500);
  try { tone(120 + Math.random() * 60, 40, 0.25, 'sawtooth', 0.02); } catch (e) {}
}
function czFireworkShow() {
  const room = czPlace() === 'room';
  for (let k = 0; k < 12; k++) setTimeout(() => czFirework(room ? rnd(41, 60) : rnd(15, 85), room ? rnd(10, 32) : rnd(6, 30)), k * 420);
  const p = S.pet;
  if (p && !p.sleep) setTimeout(() => {
    if (p.pers === 'cuddly' || p.pers === 'lazy') { czFace('shock', 2000); czSay('WAS IST DAS FÜR EIN KRACH?! *versteckt sich*'); if (czPlace() === 'room') czPose('box', 20); }
    else { czFace('love', 2400); czSay(pick(['Ooooooh! 🎆', 'Aaaaah! So bunt!', '*starrt mit riesigen Augen in den Himmel*'])); }
  }, 900);
}
/* ---------- Besucher-Katze ---------- */
const VIS_NAMES = ['Socke', 'Pepper', 'Kiwi', 'Mogli', 'Fritzi', 'Bruno', 'Nala', 'Pünktchen', 'Rocky', 'Zimt'];
function visDay() {
  const h = H();
  if (!h.vis) h.vis = { day: '', here: false, fed: 0, fedDay: '', name: '', breed: '', gen: 0 };
  const v = h.vis;
  if (!v.name) { v.name = pick(VIS_NAMES); v.breed = pick(['brown', 'grey', 'black', 'orange', 'cream', 'white', 'tux']); }
  if (v.day !== dayKey()) { v.day = dayKey(); v.here = Math.random() < (v.fed >= 3 ? 0.75 : 0.55); }
  return v;
}
function visHere() { if (!S.home || !S.pet) return false; const v = visDay(), hr = czSkyHour(); return v.here && hr >= 7 && hr < 21; }
function czVisitorHtml() {
  if (czPlace() !== 'garden' || !visHere()) return '';
  const v = H().vis, b = PET_BREED[v.breed] || PET_BREEDS[0];
  return '<div class="cz-catbox other visitor" data-cz="visitor" style="left:16%;bottom:53%;width:11%"><div class="cz-name">' + (v.fed >= 3 ? esc(v.name) : '???') + '</div>' + petLoafSVG(b, { mood: v.fedDay === dayKey() ? 'happy' : 'ok', age: 1, acc: {} }) + '</div>';
}
function czVisitorSheet() {
  const v = visDay(), fedToday = v.fedDay === dayKey(), full = petAll().length >= PET_FAMILY_MAX;
  const hearts = Array.from({ length: 7 }, (_, k) => k < v.fed ? '💗' : '🤍').join('');
  let body = '<div class="cz-find"><div class="cz-findic sv">' + petLoafSVG(PET_BREED[v.breed] || PET_BREEDS[0], { mood: fedToday ? 'happy' : 'ok', age: 1, acc: {} }) + '</div><b>' + (v.fed >= 3 ? esc(v.name) : 'Eine fremde Katze') + '</b><p>' +
    (v.fed === 0 ? 'Sie sitzt auf dem Zaun und beobachtet euch neugierig. Vielleicht hat sie Hunger?' : v.fed < 3 ? 'Sie kommt immer wieder. Langsam fasst sie Vertrauen.' : v.fed < 7 ? esc(v.name) + ' freut sich jedes Mal, euch zu sehen – und bringt manchmal Geschenke mit!' : esc(v.name) + ' würde so gern bei euch wohnen …') + '</p><div class="cz-hearts">' + hearts + '</div></div>';
  body += fedToday ? '<div class="cz-tip">Heute hat ' + (v.fed >= 3 ? esc(v.name) : 'sie') + ' schon etwas bekommen. Komm morgen wieder vorbei!</div>' : '<button class="cz-big" data-cz="visfeed">🍪 Leckerli geben · 🪙 3</button>';
  if (v.fed >= 7) body += full ? '<div class="cz-tip">🏡 ' + esc(v.name) + ' möchte bei euch einziehen – aber euer Zuhause ist schon voll (höchstens ' + PET_FAMILY_MAX + ' Katzen).</div>' : '<button class="cz-big alt" data-cz="visadopt">🏡 ' + esc(v.name) + ' bei euch aufnehmen</button>';
  czSheet('<div class="cz-sheetbox shop">' + czSheetHead('👀 Besuch am Zaun') + body + '</div>');
}
function visFeed() {
  const v = visDay();
  if (v.fedDay === dayKey()) return;
  if (S.coins < 3) { czToast('🪙 Dir fehlen Katzentaler.'); return; }
  S.coins -= 3;
  v.fedDay = dayKey(); v.fed++;
  let msg = '🍪 *mampf* ' + (v.fed >= 3 ? v.name : 'Die fremde Katze') + ' schnurrt.';
  if (v.fed === 3) msg = '💗 Sie vertraut euch! Ihr Name ist ' + v.name + '.';
  else if (v.fed > 3) {
    const r = Math.random();
    if (r < 0.5) { const c = addCoins(Math.round(rnd(10, 25))); msg = '🎁 ' + v.name + ' hat dir ' + c + ' Katzentaler mitgebracht! (Woher auch immer …)'; }
    else if (r < 0.75) { const toys = PET_TOYS.filter(t => t.cost && !H().toys[t.id]); if (toys.length) { const t = pick(toys); H().toys[t.id] = 1; msg = '🎁 ' + v.name + ' hat dir etwas mitgebracht: ' + t.icon + ' ' + t.name + '!'; } else { const c = addCoins(15); msg = '🎁 ' + v.name + ' bringt ' + c + ' Katzentaler.'; } }
    else { const c = addCoins(5); msg = '🎁 ' + v.name + ' legt dir stolz ' + pick(['ein Blatt', 'eine Feder', 'einen Kronkorken', 'eine (zum Glück) Spielzeugmaus']) + ' vor die Füße. (+' + c + ' 🪙)'; }
  }
  if (v.fed === 7) msg += ' 🏡 ' + v.name + ' möchte bei euch wohnen!';
  czToast(msg);
  sfx('pop');
  if (S.pet && !S.pet.sleep) setTimeout(() => czSay(pick(['Wer ist DAS? … Na gut, die darf bleiben.', '*beobachtet den Besuch eifersüchtig*', 'Hallo, Nachbarskatze! 👋'])), 600);
  czVisitorSheet();
  cz.sig = ''; czRender(true); save();
}
function visAdopt() {
  const v = visDay();
  if (v.fed < 7 || petAll().length >= PET_FAMILY_MAX) return;
  const nm = v.name, br = PET_BREED[v.breed] ? v.breed : 'brown';
  H().visAdopted = (H().visAdopted || 0) + 1;
  H().vis = { day: dayKey(), here: false, fed: 0, fedDay: '', name: '', breed: '', gen: (v.gen || 0) + 1 };
  czSheet('');
  petAdopt(br, nm);
  S.pet.born = petNow() - 7 * 86400000;
  petLog('🏡 ' + nm + ' kam immer wieder zu Besuch – jetzt wohnt ' + nm + ' hier!');
  cz.place = 'room'; cz.spot = 'rug';
  cz.sig = ''; czRender(true);
  czConfetti(40); sfx('rare');
  setTimeout(() => czSay('Ich hab schon immer gewusst, dass ich hierher gehöre. 💗', 3600), 400);
  save();
}

/* ---------- Laden & Klicks ---------- */
const _petMoreLoad = petMoreLoad;
petMoreLoad = function (h, o) {
  _petMoreLoad(h, o);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d;
  const str = v => typeof v === 'string' ? v.slice(0, 24) : '';
  const a = obj(o.attic);
  h.attic = { day: str(a.day), left: clamp(Math.floor(num(a.left, 5)), 0, 5), found: {}, mice: Math.floor(num(a.mice, 0)), total: Math.floor(num(a.total, 0)) };
  Object.keys(obj(a.found)).forEach(k => { if (ATTIC_FINDS.some(f => f.id === k)) h.attic.found[k] = 1; });
  const b = obj(o.beach);
  h.beach = { day: str(b.day), got: (Array.isArray(b.got) ? b.got : []).filter(x => typeof x === 'number' && x >= 0 && x < 6), book: {}, castle: str(b.castle), crabs: Math.floor(num(b.crabs, 0)), pinched: Math.floor(num(b.pinched, 0)), notes: Math.floor(num(b.notes, 0)) };
  Object.keys(obj(b.book)).forEach(k => { if (SHELL_BY[k]) h.beach.book[k] = Math.floor(num(b.book[k], 0)); });
  const v = obj(o.vis);
  h.vis = { day: str(v.day), here: !!v.here, fed: Math.floor(num(v.fed, 0)), fedDay: str(v.fedDay), name: VIS_NAMES.indexOf(v.name) >= 0 ? v.name : '', breed: PET_BREED[v.breed] ? v.breed : '', gen: Math.floor(num(v.gen, 0)) };
  h.visAdopted = Math.floor(num(o.visAdopted, 0));
  h.parties = Math.floor(num(o.parties, 0));
  h.ev = {}; Object.keys(obj(o.ev)).forEach(k => { if (CZ_EVENTS.some(e => e.k === k)) h.ev[k] = Math.floor(num(o.ev[k], 0)); });
  ['tophat', 'sunhat', 'elf'].forEach(id => { if (obj(o.accOwned)['hat:' + id]) h.accOwned['hat:' + id] = 1; });
};
const _petEnsure = petEnsure;
petEnsure = function (p, o, home) {
  const r = _petEnsure(p, o, home);
  const v = o && o.bdayM;
  p.bdayM = typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : (p.bdayM || 0);
  if (o && o.acc && typeof o.acc.hat === 'string' && !p.acc.hat && home.accOwned['hat:' + o.acc.hat]) p.acc.hat = o.acc.hat;
  return r === undefined ? p : r;
};
const _czMoreClick = czMoreClick;
czMoreClick = function (a, t) {
  if (a === 'places') { cz.pending = ''; czPlacesSheet(); }
  else if (a === 'goplace') { czSheet(''); czGoPlace(t.getAttribute('data-id')); }
  else if (a === 'place') czGoPlace(czPlace() !== 'room' ? 'room' : 'garden');
  else if (a === 'abox') atticSearch(+t.getAttribute('data-i'), t);
  else if (a === 'atticbook') czAtticBook();
  else if (a === 'mouse') atticMouse();
  else if (a === 'shell') beachShellTap(+t.getAttribute('data-i'));
  else if (a === 'shellbook') czShellBook();
  else if (a === 'crab') beachCrab();
  else if (a === 'castle') beachCastle();
  else if (a === 'party') { const p = petAll()[+t.getAttribute('data-i')]; if (p) czParty(p, false); }
  else if (a === 'evgift') czEventClaim();
  else if (a === 'visitor') czVisitorSheet();
  else if (a === 'visfeed') visFeed();
  else if (a === 'visadopt') visAdopt();
  else return _czMoreClick(a, t);
  return true;
};
const _czLife = czLife;
czLife = function () {
  const p = S.pet, pl = czPlace();
  if (p && !p.sleep && !cz.busy && !cz.moving) {
    const r = Math.random();
    if (pl === 'attic' && r < 0.03) { atticMousePeek(); return true; }
    if (pl === 'beach' && r < 0.02) { czBug('bird'); return true; }
    if ((pl === 'attic' && cz.spot === 'attwin') && r < 0.05) { czBug('bird'); return true; }
    const e = czEventNow();
    if (e && e.fw && pl === 'room' && czSkyHour() >= 17 && r < 0.12) { czFirework(rnd(42, 60), rnd(12, 30)); return false; }
  }
  return _czLife();
};

const CSS_PET_PLACES = `
.cz-places{display:flex;flex-direction:column;gap:8px}
.cz-placebtn{display:grid;grid-template-columns:52px 1fr;gap:12px;align-items:center;text-align:left;background:#fff;border:2px solid #f0e2d0;border-radius:18px;padding:12px;cursor:pointer;font-family:inherit}
.cz-placebtn .ic{font-size:34px;text-align:center}.cz-placebtn b{font-size:16px;color:#5a3a22}.cz-placebtn small{display:block;font-size:12.5px;color:#9a7a5a;margin-top:2px}
.cz-placebtn em{display:inline-block;margin-top:5px;font-style:normal;font-size:11.5px;font-weight:800;color:#c8601a;background:#fff1de;border-radius:999px;padding:2px 9px}
.cz-placebtn.on{border-color:#ffb35a;background:#fffaf0}.cz-placebtn:not(.on):hover{transform:translateY(-2px);border-color:#ffd29a}
.cz-abox{cursor:pointer}.cz-abox:hover{filter:brightness(1.08)}
.cz-shake{animation:czshake .5s ease-in-out 2;transform-box:fill-box;transform-origin:50% 100%}
@keyframes czshake{25%{transform:rotate(-2deg)}75%{transform:rotate(2deg)}}
.cz-mousein{transform:translateX(30px);opacity:0;transition:transform .5s ease,opacity .3s}
.cz-mouse.peek .cz-mousein{transform:none;opacity:1}
.cz-mouse{cursor:pointer}
.cz-shell{cursor:pointer}.cz-shell:hover{filter:brightness(1.1)}
.cz-glint{animation:cztw 2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.cz-waves{animation:czwave 3s ease-in-out infinite alternate}
@keyframes czwave{to{transform:translateX(24px)}}
.cz-foam{animation:czfoam 3.4s ease-in-out infinite}
@keyframes czfoam{50%{transform:translateY(10px);opacity:.5}}
.cz-boat{animation:czboat 60s linear infinite alternate}
@keyframes czboat{from{transform:translateX(-200px)}to{transform:translateX(400px)}}
.cz-gull{animation:czgull 22s linear infinite}
@keyframes czgull{from{transform:translate(-80px,140px)}to{transform:translate(1080px,60px)}}
.cz-flag{animation:czsway 1.6s ease-in-out infinite;transform-box:fill-box;transform-origin:0 50%}
.cz-crab{cursor:pointer}
.cz-crabwalk{animation:czcrab 14s ease-in-out infinite}
@keyframes czcrab{0%{transform:translate(680px,640px)}25%{transform:translate(740px,700px)}50%{transform:translate(660px,610px)}75%{transform:translate(720px,620px)}100%{transform:translate(680px,640px)}}
.cz-crab.flee .cz-crabwalk{animation:czcrabflee 1.3s ease-in forwards}
@keyframes czcrabflee{from{transform:translate(690px,650px)}to{transform:translate(1080px,600px)}}
.cz-catbox.pounce svg.cz-cat{animation:czpounce2 .7s ease}
@keyframes czpounce2{30%{transform:scale(1.06,.86)}60%{transform:translateY(-14%) rotate(-4deg)}100%{transform:none}}
.cz-find{text-align:center;padding:10px 6px 12px}
.cz-findic{font-size:64px;line-height:1.1;animation:czcard .5s ease}
.cz-findic.sv{width:120px;margin:0 auto}.cz-findic.sv svg{width:100%}
.cz-find b{display:block;font-size:20px;color:#5a3a22;margin:6px 0 4px}.cz-find p{margin:0;color:#8a6a4a;font-size:14px}
.cz-find.rare .cz-findic{filter:drop-shadow(0 0 14px rgba(255,210,90,.9))}
.cz-found{color:#c8601a;font-weight:800}
.cz-unlock{margin-top:10px;background:linear-gradient(135deg,#fff1b8,#ffd86a);border-radius:14px;padding:8px 10px;font-size:13.5px;color:#5a3a12}
.cz-row2{display:flex;flex-direction:column;gap:6px;align-items:center}
.cz-coll{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.cz-collit{background:#fff;border:1px solid #f0e2d0;border-radius:14px;padding:8px 4px;text-align:center}
.cz-collit span{display:block;font-size:30px;height:40px;line-height:40px}.cz-collit span.sv svg{width:42px;height:42px}
.cz-collit b{display:block;font-size:11.5px;color:#5a3a22}.cz-collit small{display:block;font-size:10.5px;color:#a07a58}
.cz-collit.unk{opacity:.55;background:#faf4ec}
.cz-hearts{font-size:18px;letter-spacing:2px;margin-top:6px}
.cz-big.alt{background:linear-gradient(180deg,#9ad37a,#5fb05a);box-shadow:0 4px 0 #3e8a3a;margin-top:8px}
.cz-events{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}
.cz-event{display:grid;grid-template-columns:38px 1fr auto;align-items:center;gap:10px;background:linear-gradient(135deg,#fff3dc,#ffe4ec);border:1px solid #ffd0b8;border-radius:18px;padding:10px 12px;animation:czcard .4s ease}
.cz-event .ic{font-size:28px;text-align:center}.cz-event b{font-size:14.5px;color:#5a2a1a;display:block}.cz-event small{font-size:12px;color:#9a6a5a}
.cz-event.bday{background:linear-gradient(135deg,#ffe6f2,#e8e0ff)}
.cz-event.vis{background:linear-gradient(135deg,#eef8e8,#fff6dc)}
.cz-confetti{position:absolute;top:-4%;width:8px;height:12px;border-radius:2px;animation:czconf 2.6s ease-in forwards;pointer-events:none}
@keyframes czconf{from{transform:translate(0,0) rotate(0)}to{transform:translate(var(--rx),120%) rotate(720deg);top:100%;opacity:.8}}
.cz-fw{position:absolute;width:0;height:0;pointer-events:none}
.cz-fw i{position:absolute;width:7px;height:7px;border-radius:50%;box-shadow:0 0 8px currentColor;animation:czfw 1.4s cubic-bezier(.2,.7,.4,1) forwards;transform:rotate(var(--a)) translateY(0)}
@keyframes czfw{0%{transform:rotate(var(--a)) translateY(0);opacity:1}70%{opacity:1}100%{transform:rotate(var(--a)) translateY(-78px) scale(.5);opacity:0}}
.cz-catbox.visitor{cursor:pointer;filter:drop-shadow(0 0 0 transparent)}
.cz-catbox.visitor .cz-name{background:#fff7d8}
`;
[
  ['apet39', '🕯️', 'Dachboden-Detektiv', 'Finde alle 12 Schätze auf dem Dachboden.', () => !!S.home && !!S.home.attic && Object.keys(S.home.attic.found).length >= 12],
  ['apet40', '🐚', 'Muschelsammlerin', 'Sammle alle 10 Muschelarten am Strand.', () => !!S.home && !!S.home.beach && Object.keys(S.home.beach.book).length >= 10],
  ['apet41', '🎂', 'Party-Katze', 'Feiere den Geburtstag einer Katze.', () => !!S.home && (S.home.parties || 0) >= 1],
  ['apet42', '🏡', 'Ein Herz für Streuner', 'Nimm die Besucher-Katze bei euch auf.', () => !!S.home && (S.home.visAdopted || 0) >= 1],
  ['apet43', '🐭', 'Mäusejägerin', 'Erwische 5-mal die Dachboden-Maus.', () => !!S.home && !!S.home.attic && (S.home.attic.mice || 0) >= 5],
  ['apet44', '🍾', 'Flaschenpost', 'Finde eine Flaschenpost am Strand.', () => !!S.home && !!S.home.beach && (S.home.beach.notes || 0) >= 1, true],
  ['apet45', '🦀', 'Gezwickt!', 'Lass dich von einer Krabbe zwicken.', () => !!S.home && !!S.home.beach && (S.home.beach.pinched || 0) >= 1, true]
].forEach(x => { A(x[0], 'Kätzchen', x[1], x[2], x[3], x[4], x[5]); ACH_BY_ID[x[0]] = ACH[ACH.length - 1]; });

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
  if (S.pet) {
    if (cz.el && !cz.el.hidden) { if (tickN % 10 === 0) czLoop(); }
    else if (tickN % 50 === 0) petTick();
    if (tickN % 36000 === 0) S.pet.petXpHour = 0;
  }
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
      case 'petopen': petOpen(); break;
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
  if (cz.el && !cz.el.hidden) petClose();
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
    cardBonus: cardBonus, save: save, petOpen: petOpen, petClose: petClose, petTick: petTick, petSim: petSim, petFeed: petFeed, petPet: petPet, petBrush: petBrush, petClean: petClean, petPlayStart: petPlayStart, petPlayCatch: petPlayCatch, petBath: petBath, petSleepToggle: petSleepToggle, petBonusPct: petBonusPct, petMood: petMood, get cz() { return cz; }, petUseToy: petUseToy, petBleh: petBleh, petBuyRoom: petBuyRoom, petBuyAcc: petBuyAcc, petBuyToy: petBuyToy, czIdle: czIdle, czPose: czPose, czFace: czFace, petComfy: petComfy, petLoad: petLoad, czRender: czRender, czShopSheet: czShopSheet, petSwitch: petSwitch, petBreed: petBreed, petBabyConfirm: petBabyConfirm, petTrick: petTrick, petAdventOpen: petAdventOpen, petDecorate: petDecorate, czSeason: czSeason, petAll: petAll, petMixLook: petMixLook, H: H, petHomeLoad: petHomeLoad, applySave: applySave, czAdventOpenable: czAdventOpenable, czTrickSheet: czTrickSheet, czFamilySheet: czFamilySheet, pondOpen: pondOpen, get pond() { return pond; }, pondDown: pondDown, pondUp: pondUp, petFeedFish: petFeedFish, czPhoto: czPhoto, czCatUpdate: czCatUpdate, czMoveTo: czMoveTo, petCatSVG: petCatSVG, PET_BREED: PET_BREED, PET_BREEDS: PET_BREEDS, czPlacesSheet: czPlacesSheet, atticDay: atticDay, atticSearch: atticSearch, atticMousePeek: atticMousePeek, beachDay: beachDay, beachShells: beachShells, beachShellTap: beachShellTap, czParty: czParty, czEventClaim: czEventClaim, czFireworkShow: czFireworkShow, visDay: visDay, visFeed: visFeed, visAdopt: visAdopt, czVisitorSheet: czVisitorSheet, czShellBook: czShellBook, czAtticBook: czAtticBook, petUseToy: petUseToy, czShopSheet: czShopSheet, G: G, petTasks: petTasks, petTask: petTask, czPlotTap: czPlotTap, gardenPlant: gardenPlant, czGoPlace: czGoPlace, czCookSheet: czCookSheet, petCook: petCook, czShowSheet: czShowSheet, petShowGo: petShowGo, petEatMeal: petEatMeal, czBug: czBug, czGroom: czGroom, czYawn: czYawn, czLoveBlink: czLoveBlink, czTogether: czTogether, czBellyTap: czBellyTap, uniqueCards: uniqueCards, skinCount: skinCount, permMult: permMult, UPGRADES: UPGRADES, upAvail: upAvail, permMult: permMult, kittenMult: kittenMult, catSVG: catSVG, SKIN_BY_ID: SKIN_BY_ID, B: B, PUP: PUP, STAR: STAR
  }
};
})();
