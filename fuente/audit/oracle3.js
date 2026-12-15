// Tercer oráculo independiente: invariantes globales y pruebas metamórficas (no recalcula reglas de combate; esas las cubre oracle.js).
// Comprueba: determinismo, conservación de cartas, líderes, coherencia del final de partida, serialización, monotonía del tiempo, rangos de mano.
// Uso: node audit/oracle3.js <partidas> <semilla>
var G = require(process.env.ENGINE || '../engine.js');
var N = G.N, NG = +process.argv[2] || 100, SEED = +process.argv[3] || 1;
var viols = {}, oks = {};
function viol(id, msg, g) { (viols[id] = viols[id] || []).push(msg + ' [g' + g + ']'); }
function ok(id) { oks[id] = (oks[id] || 0) + 1; }
var ALL = { FR: [], RU: [] };
var GD = {}; (function () { var fs = require('fs'), path = require('path'); var src = fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8'); var f = new Function(src.replace(/var GDATA\s*=/, 'GD=') + ';return GD;'); GD = f(); })();
Object.keys(GD.cards).forEach(function (id) { if (/^FR\d+$/.test(id) && id !== 'FR0') ALL.FR.push(id); else if (/^RU\d+$/.test(id) && id !== 'RU0') ALL.RU.push(id); });
var rebased = {}, initTot = {}, GN = 0, lastT = null, reqN = 0, maxHand = { FR: 0, RU: 0 };
function hash(S) { var h = 5381, s = JSON.stringify({ u: S.units, a: S.areas, l: S.leaders, vp: S.vp, init: S.init, hand: S.hand, draw: S.draw, d: S.discard, r: S.removed, t: S.turn, m: S.month, w: S.winner, o: S.over }); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
function inPlayCards(S) { var a = []; ['FR', 'RU'].forEach(function (sd) { (S.ev && S.ev.played && S.ev.played[sd] || []).forEach(function (c) { a.push(c); }); }); return a; }
function check(S, r) {
  var g = GN; reqN++;
  // tiempo monótono
  var t = S.month * 10 + 0, tt = [S.month, S.turn];
  if (lastT && (tt[0] < lastT[0])) viol('O3-TIME', 'el mes retrocede ' + lastT + ' → ' + tt, g);
  lastT = tt;
  // cartas: ninguna repetida entre mazo/mano/descarte/retiradas
  ['FR', 'RU'].forEach(function (sd) {
    var seen = {}, dup = 0, foreign = 0;
    [S.draw[sd], S.hand[sd], S.discard[sd], S.removed[sd]].forEach(function (L) { (L || []).forEach(function (c) { if (seen[c]) dup++; seen[c] = 1; if (ALL[sd].indexOf(c) < 0 && c !== sd + '0') foreign++; }); });
    if (dup) viol('O3-CARD', sd + ': ' + dup + ' cartas duplicadas entre mazo/mano/descarte/retiradas', g); else ok('O3-CARD');
    if (foreign) viol('O3-CARD', sd + ': carta ajena en zona', g);
    if (S.hand[sd].length > maxHand[sd]) maxHand[sd] = S.hand[sd].length;
  });
  // al inicio de turno: todas las cartas del bando contabilizadas (mazo+mano+descarte+retiradas [+ en juego])
  if (r.k === 'info' && /Inicia el turno/.test(r.text || '')) {
    ['FR', 'RU'].forEach(function (sd) {
      var tot = S.draw[sd].length + S.hand[sd].length + S.discard[sd].length + S.removed[sd].length;
      if (initTot[sd] == null || (S.month >= 10 && !rebased[sd])) { initTot[sd] = tot; if (S.month >= 10) rebased[sd] = 1; }   // en octubre se cambian las cartas de verano por las de invierno
      var wn = S.month >= 10 ? 0 : ALL[sd].filter(function (c) { return GD.cards[c].season === 'winter'; }).length;
      if (tot < initTot[sd] || tot > initTot[sd] + wn) viol('O3-CARDN', sd + ' m' + S.month + ' t' + S.turn + ': cartas contabilizadas ' + tot + ' fuera de [' + initTot[sd] + ', +' + wn + ' de invierno]', g); else ok('O3-CARDN');
    });
    // líderes: en el mapa deben estar con SP amigas
    Object.keys(S.leaders).forEach(function (l) {
      var L = S.leaders[l]; if (L.a == null || L.a < 0) return;
      var side = G.D.leaders && G.D.leaders[l] ? G.D.leaders[l].side : null; if (!side) return;
      var mine = 0, enemyFresh = 0; S.areas[L.a].u.forEach(function (id) { var u = S.units[id]; if (u.side === side) mine++; else if (u.f) enemyFresh++; });
      if (!mine && enemyFresh) viol('O3-LDR', 'líder ' + l + ' solo con SP enemigas frescas en ' + L.a + ' al inicio de turno (debía eliminarse)', g); else ok('O3-LDR');
    });
  }
  // serialización: el estado debe ser JSON puro e idempotente
  if (reqN % 400 === 0) {
    var j1 = JSON.stringify(S), j2 = JSON.stringify(JSON.parse(j1));
    if (j1 !== j2) viol('O3-JSON', 'el estado no sobrevive a un viaje JSON idéntico', g); else ok('O3-JSON');
  }
}
function mkPol(seedPol) {
  return function (S, r) {
    check(S, r);
    if (r.k === 'playEvents') {
      var pl = r.hand.filter(function (id) { return G.CARD[id] && !G.CARD[id].must && (r.phase !== 'ops' || (G.CARD[id].m && G.CARD[id].m.indexOf('ops') >= 0)); });
      if (r.phase === 'ops') pl = pl.filter(function (id) { try { return G.CARD[id].can(S, r.side); } catch (e) { return false; } });
      if (pl.length && G.rngNext(S) < 0.5) return [pl[Math.floor(G.rngNext(S) * pl.length)]];
      return [];
    }
    return G.randomPolicy(S, r);
  };
}
var t0 = Date.now(), done = 0, detOK = 0, detN = 0, ends = { FR: 0, RU: 0, other: 0 };
for (var gi = 0; gi < NG; gi++) {
  GN = gi; lastT = null; reqN = 0; initTot = {}; rebased = {};
  var scn = [1, 2, 3, 4, 5, 6][gi % 6], seed = SEED * 1000 + gi;
  var S;
  try { S = G.newState(scn, { seed: seed }); G.runGame(S, { FR: mkPol(), RU: mkPol() }, 400000); done++; }
  catch (e) { viol('O3-CRASH', e.message.slice(0, 120), gi); continue; }
  // final coherente
  if (!S.over) viol('O3-END', 'la partida no terminó en el límite de pasos', gi);
  else { if (S.winner !== 'FR' && S.winner !== 'RU' && S.winner !== 'DRAW' && S.winner !== 'draw' && S.winner !== null) viol('O3-END', 'ganador raro: ' + S.winner, gi); else ok('O3-END'); ends[S.winner === 'FR' || S.winner === 'RU' ? S.winner : 'other']++; if (S.month > 12 + 1 || S.month < 6) viol('O3-END', 'mes final fuera de campaña ' + S.month, gi); }
  // determinismo: misma semilla y misma política → mismo estado final
  if (gi % 5 === 0) {
    detN++; var h1 = hash(S);
    lastT = null; initTot = {}; rebased = {}; var S2 = G.newState(scn, { seed: seed }); G.runGame(S2, { FR: mkPol(), RU: mkPol() }, 400000);
    if (hash(S2) === h1) { detOK++; ok('O3-DET'); } else viol('O3-DET', 'dos partidas con la misma semilla y política dieron estados finales distintos', gi);
  }
}
var ids = Object.keys(viols);
console.log('Tercer oráculo: partidas ' + done + '/' + NG + ' (' + Math.round((Date.now() - t0) / 1000) + ' s); determinismo ' + detOK + '/' + detN + '; finales ' + JSON.stringify(ends) + '; mano máx ' + JSON.stringify(maxHand));
console.log('Comprobaciones superadas:', JSON.stringify(oks));
if (!ids.length) console.log('SIN VIOLACIONES (oráculo 3)');
else { console.log('VIOLACIONES:'); ids.forEach(function (k) { console.log('  ' + k + ' ×' + viols[k].length); viols[k].slice(0, 4).forEach(function (m) { console.log('      ' + m); }); }); }
