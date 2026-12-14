// ===== Cartas de evento =====
function dirCounts(S, a, side) {
  var m = {}; unitsIn(S, a, side).forEach(function (u) { if (u.attacker && u.entFrom !== undefined) m[u.entFrom] = (m[u.entFrom] || 0) + 1; });
  return m;
}
function numDirs(S, a, side) { return Object.keys(dirCounts(S, a, side)).length; }
function leaderIn(S, a, l) { return S.leaders[l] && S.leaders[l].a === a; }
function leaderOnMap(S, l) { return S.leaders[l] && S.leaders[l].a >= 0; }
function* chooseAreaReq(S, side, options, why) { var r = yield { k: 'chooseArea', side: side, options: options, why: why }; return options.indexOf(r) >= 0 ? r : options[0]; }
function* placeUnits(S, side, t, n, a) { for (var i = 0; i < n; i++) { if (poolCount(S, side, t) <= 0) break; addUnit(S, side, t, true, a); } updateControl(S, a); }
function* rallyPick(S, side, pool, n, why) {
  // el jugador elige qué SP agotados se reagrupan (hasta n)
  for (var i = 0; i < n; i++) {
    var ex = pool.filter(function (u) { return !u.f && S.units[u.id]; }); if (!ex.length) break;
    var kinds = {}; ex.forEach(function (u) { kinds[u.t] = u; });
    var opts = Object.keys(kinds).map(function (t) { return kinds[t].id; });
    var u1 = ex[0];
    if (opts.length > 1) { var pk = yield { k: 'chooseUnit', side: side, why: why + ' (' + (i + 1) + '/' + n + ')', options: opts }; if (S.units[pk] && opts.indexOf(pk) >= 0) u1 = S.units[pk]; }
    u1.f = true;
  }
}
function* exhaustPick(S, side, pool, why) {   // el jugador elige (por tipo) qué SP fresco se agota
  var fr = pool.filter(function (u) { return u.f && S.units[u.id]; }); if (!fr.length) return;
  var kinds = {}; fr.forEach(function (u) { kinds[u.t] = u; });
  var opts = Object.keys(kinds).map(function (t) { return kinds[t].id; }), u1 = fr[0];
  if (opts.length > 1) { var pk = yield { k: 'chooseUnit', side: side, why: why, options: opts }; if (S.units[pk] && opts.indexOf(pk) >= 0) u1 = S.units[pk]; }
  u1.f = false;
}
function placeLeader(S, l, a) { var L = S.leaders[l]; if (L.a === -2) return false; if (L.a >= 0) { var ld = S.areas[L.a].ld; ld.splice(ld.indexOf(l), 1); } L.a = a; S.areas[a].ld.push(l); return true; }
function removeLeaderFromPlay(S, l) { var L = S.leaders[l]; if (!L || L.a === -2) return; if (L.a >= 0) { var ld = S.areas[L.a].ld; ld.splice(ld.indexOf(l), 1); } L.a = -2; }
function garrisonPathOK(S, from, to) {
  // la ruta no puede cruzar áreas ocupadas por el enemigo (FR)
  if (from === to) return true; var seen = {}; seen[from] = 1; var q = [from];
  while (q.length) { var z = q.shift(); for (var i = 0; i < ADJ[z].length; i++) { var t = ADJ[z][i].to; if (seen[t]) continue; if (cnt(S, t, 'FR') > 0) continue; if (t === to) return true; seen[t] = 1; q.push(t); } }
  return false;
}
function frAreaOccupied(S, a) { return cnt(S, a, 'FR') > 0 && cnt(S, a, 'RU') === 0; }
function areasWithDev(S) { var l = []; for (var a = 0; a < N; a++) if (S.areas[a].dev > 0) l.push(a); return l; }
function hasCardInHand(S, side, id) { return S.hand[side].indexOf(id) >= 0; }

var CARD = {};
function def(id, spec) { CARD[id] = spec; }
// spec: m: momentos ['ops','placeStart','placeEnd','beforeFM','beforeCP','afterCP','march','beforeEv','evade','beforeAtt','endAtt','forcedMarchDone','battle','resp:...'] ; can(S,side,opt) ; fx*(S,side,opt)

// ----- Eventos "junto con la carta de OPS" -----
def('FR1', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) { shiftInit(S, 'FR', 1); S.turnFlags.freeOrders.FR.push('FM'); S.turnFlags.fm1 = S.turnFlags.fm1 || {}; S.turnFlags.fm1.FR = true; S.turnFlags.hardMarch = S.turnFlags.hardMarch || {}; S.turnFlags.hardMarch.FR = true; } });
CARD['FR2'] = CARD['FR1'];
def('FR3', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) {
  var n = 0, names = ['Moscow', 'Torzhok', 'Bezhanitzy', 'Ostrov', 'Venden']; names.forEach(function (nm) { if (S.areas[area(nm)].ctrl === 'FR') n++; });
  for (var l in S.leaders) if (S.leaders[l].side === 'RU' && S.leaders[l].elim) n++;   // «eliminated RU leader»: eliminados, no retirados por carta/escenario
  yield { k: 'info', side: 'ALL', title: 'Cansancio de la guerra', text: 'Francia avanza ' + n + ' en el marcador de PV.' }; shiftVP(S, 'FR', n); } });
def('FR4', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) {
  var keys = []; D.nodes.forEach(function (n) { if (n.keyCity) keys.push(n.id); });
  var a = yield* chooseAreaReq(S, side, keys, 'Santa Madre Rusia: designa una ciudad clave'); S.turnFlags.hmr = { area: a }; } });
def('FR5', { m: ['ops'], can: function (S) { var l = S.leaders.napoleon; return l && ['Kovno', 'Vilna', 'Vitebsk'].some(function (n) { return l.a === area(n); }); }, fx: function* (S, side) {
  var a = S.leaders.napoleon.a; yield* placeUnits(S, 'FR', 'I', 2, a); yield* drawCard(S, 'FR'); } });
def('FR8', { m: ['placeStart'], can: function () { return true; }, fx: function* (S, side) { var l = []; for (var a = 0; a < N; a++) if (leadersIn(S, a, 'RU').length) l.push(a); if (!l.length) return; S.turnFlags.infight = yield* chooseAreaReq(S, side, l, 'Disputas e intrigas: designa un área con líderes rusos'); } });
def('FR9', { m: ['march'], can: function () { return true; }, fx: function* (S, side, opt) { opt.fast = true; } });
CARD['FR10'] = CARD['FR9'];
def('FR15', { m: ['ops'], can: function (S) { return frAreaOccupied(S, area('Moscow')); }, fx: function* (S, side) {
  shiftVP(S, 'FR', 1); shiftInit(S, 'RU', 2); var n = 0; ['Kiev', 'Tver', 'Riga', 'Ostrov', 'Bezhanitzy'].forEach(function (nm) { if (frAreaOccupied(S, area(nm))) n++; }); shiftVP(S, 'FR', 2 * n); } });
def('FR17', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) {
  var l = []; for (var a = 0; a < N; a++) if (frAreaOccupied(S, a)) l.push(a); if (!l.length) return;
  var a2 = yield* chooseAreaReq(S, side, l, 'Davout toma el mando: elige un área ocupada por Francia'); if (S.leaders.davout.a !== -2) placeLeader(S, 'davout', a2); yield* placeUnits(S, 'FR', 'I', 1, a2); } });
function offmapOrKeyFR(S) { var l = []; D.nodes.forEach(function (n) { if ((n.offmap === 'FR') || (n.keyCity && S.areas[n.id].ctrl === 'FR')) l.push(n.id); }); return l; }
def('FR19', { m: ['ops'], can: function (S) { return S.month >= 8; }, fx: function* (S, side) { var a = yield* chooseAreaReq(S, side, offmapOrKeyFR(S), 'IX Corps: elige dónde colocar 4 SP de infantería'); yield* placeUnits(S, 'FR', 'I', 4, a); } });
def('FR20', { m: ['ops'], can: function (S) { return S.month >= 9; }, fx: function* (S, side) { var a = yield* chooseAreaReq(S, side, offmapOrKeyFR(S), 'XI Corps: elige dónde colocar 5 SP de infantería'); yield* placeUnits(S, 'FR', 'I', 5, a); } });
def('FR25', { m: ['afterCP'], can: function () { return true; }, fx: function* (S, side) {
  var r = yield { k: 'goodLeadership', side: 'FR' };   // {place:{area,type}|null, leader:{id,area}|null}
  r = r || {};
  if (r.place && S.blocks.FR[r.place.type] !== undefined && cnt(S, r.place.area, 'FR') > 0 && frAreaOccupied(S, r.place.area)) {
    var os = S.areas[r.place.area].orders.filter(function (o) { return o.side === 'FR' && !o.done; });
    if (r.change !== undefined) { var o = S.areas[r.change.area] && S.areas[r.change.area].orders.filter(function (x) { return x.id === r.change.id && x.side === 'FR'; })[0]; if (o) { o.type = r.place.type; } }
    else S.areas[r.place.area].orders.push({ id: S.oidN++, side: 'FR', type: r.place.type, done: false });
  }
  if (r.leader && S.leaders[r.leader.id] && S.leaders[r.leader.id].side === 'FR' && S.leaders[r.leader.id].a >= 0) placeLeader(S, r.leader.id, r.leader.area);
} });
def('FR37', { m: ['marchUnits'], can: function () { return true; }, fx: function* (S, side, opt) { yield* rallyPick(S, 'FR', opt.units.filter(function (u) { return isInf(u.t); }), 2, 'Poniatowski: elige el SP de infantería agotado a reagrupar'); } });
def('FR22', { must: true, fx: function* (S, side) { S.turnFlags.poorComm = true; } });
def('FR24', { must: true, fx: function* (S, side) { removeLeaderFromPlay(S, 'jerome'); } });
def('FR39', { must: true, fx: function* (S, side) {
  var left = 2;
  while (left > 0) {
    var cand = []; areasWithDev(S).forEach(function (a) { var us = unitsIn(S, a, 'FR'); if (us.some(function (u) { return u.f; }) || us.length >= 2) cand.push(a); });   // solo áreas donde la pérdida puede aplicarse (agotar 1 fresco o eliminar 2 agotados)
    if (!cand.length) break;
    var a = yield* chooseAreaReq(S, 'FR', cand, 'Caos en la retaguardia: elige un área con devastación para sufrir 1 pérdida de atrición');
    yield* takeAttritionLoss(S, 'FR', a, 1); left--;
  } } });
def('FR40', { must: true, fx: function* (S, side) {
  if (depotsOnMap(S, 'FR') >= 4) { if (S.hand.FR.length) { var c = yield { k: 'discardCard', side: 'FR', options: S.hand.FR.slice(), why: 'Líneas de suministro vulnerables: descarta una carta' }; if (S.hand.FR.indexOf(c) < 0) c = S.hand.FR[0]; S.hand.FR.splice(S.hand.FR.indexOf(c), 1); S.discard.FR.push(c); }
    for (var a = 0; a < N; a++) if (S.areas[a].depot === 'FR' && cnt(S, a, 'FR') === 0) S.areas[a].depot = null; } } });
def('FR41', { must: true, fx: function* (S, side) {
  if (S.month === 10) return;
  S.turnFlags.noPD.FR = true; S.turnFlags.noForage = true; S.turnFlags.maxMove1Side = { FR: true }; S.turnFlags.fm1 = S.turnFlags.fm1 || {}; S.turnFlags.fmAllFR = true; } });
def('FR42', { must: true, fx: function* (S, side) { S.turnFlags.extraOrders.FR -= 2; S.turnFlags.extraOrders.RU -= 2; S.turnFlags.noForced = true; S.ev.noFMNext = true; S.turnFlags.extremeWeather = { exhaustMarch: true }; S.ev.extremeNext = true; } });
def('FR43', { must: true, fx: function* (S, side) { S.ev.pdCostCard = S.ev.pdCostCard || {}; S.ev.pdCostCard.FR = true; } });
def('FR44', { must: true, fx: function* (S, side) {
  var l = []; for (var a = 0; a < N; a++) if (S.areas[a].depot === 'FR') l.push(a);
  if (l.length) { var a2 = yield* chooseAreaReq(S, 'FR', l, 'Reparto caótico de comida: elige un depósito francés a retirar'); S.areas[a2].depot = null; yield* rallyPick(S, 'FR', unitsIn(S, a2, 'FR'), 1, 'Reparto caótico de comida: elige el SP agotado a reagrupar'); }
  yield* drawCard(S, 'FR'); } });
def('FR45', { m: ['beforeAtt'], can: function (S) { return depotsOnMap(S, 'FR') > 0; }, fx: function* (S, side) {
  var l = []; for (var a = 0; a < N; a++) if (S.areas[a].depot === 'FR') l.push(a);
  var a2 = yield* chooseAreaReq(S, 'FR', l, 'Víveres muy necesarios: elige un depósito a retirar'); S.areas[a2].depot = null;
  S.turnFlags.noAttrition = S.turnFlags.noAttrition || {}; S.turnFlags.noAttrition[a2] = 'FR';
  yield* rallyPick(S, 'FR', unitsIn(S, a2, 'FR').filter(function (u) { return isInf(u.t); }), 2, 'Víveres muy necesarios: elige el SP de infantería agotado a reagrupar'); } });
def('FR46', { m: ['beforeFM', 'beforeCP', 'beforeMA', 'beforeEv', 'beforeRA', 'beforeCR', 'beforePD'], can: function () { return true; }, fx: function* (S, side, opt) { opt.chooser = 'FR'; yield* drawCard(S, 'FR'); } });
def('FR48', { m: ['endAtt'], can: function () { return S0().leaders.napoleon.a >= 0; }, fx: function* (S, side) { removeLeaderFromPlay(S, 'napoleon'); } });
def('FR53', { m: ['placeStart'], can: function () { return true; }, fx: function* (S, side) { var l = []; for (var a = 0; a < N; a++) if (cnt(S, a, 'RU') > 0) l.push(a); if (!l.length) return; var a2 = yield* chooseAreaReq(S, 'FR', l, 'Persecución letárgica: designa un área ocupada por Rusia'); S.turnFlags.lethargic = a2; } });
function S0() { return CUR; }
var CUR = null;
// ----- Rusia -----
def('RU1', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) { S.turnFlags.noEvadeExhaust = S.turnFlags.noEvadeExhaust || {}; S.turnFlags.noEvadeExhaust.RU = true; S.ev.carry = S.ev.carry || {}; S.ev.carry.noEvadeExhaust = { RU: true }; } });
def('RU2', { m: ['afterCP', 'beforeCP', 'duringCP'], can: function () { return true; }, fx: function* (S, side) {
  shiftInit(S, 'FR', 1);
  var l = []; for (var a = 0; a < N; a++) if (cnt(S, a, 'RU') > 0) l.push(a);
  var r = yield { k: 'chooseAreas', side: 'RU', options: l, max: 2, why: 'Retirada confusa: coloca hasta 2 órdenes de Evadir' };
  (r || []).filter(function (a, i, arr) { return l.indexOf(a) >= 0 && arr.indexOf(a) === i; }).slice(0, 2).forEach(function (a2) { if (S.blocks.RU.EV > 0) S.areas[a2].orders.push({ id: S.oidN++, side: 'RU', type: 'EV', done: false }); }); } });
def('RU3', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) { ['Moscow', 'Kaluga', 'Smolensk', 'Pskov', 'Kiev'].forEach(function (nm) { var a = area(nm); if (S.areas[a].ctrl === 'RU') { for (var i = 0; i < 2; i++) if (poolCount(S, 'RU', 'I') > 0) addUnit(S, 'RU', 'I', false, a); } }); } });
def('RU4', { m: ['beforeFM'], can: function () { return true; }, fx: function* (S, side, opt) { opt.allFirst = 'RU'; S.turnFlags.evasive = true; } });
def('RU10', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) {
  if (S.init.side === 'FR') shiftInit(S, 'RU', 1);
  var cand = []; for (var a = 0; a < N; a++) { var near = cnt(S, a, 'RU') > 0 || ADJ[a].some(function (c) { return cnt(S, c.to, 'RU') > 0; }); if (near && S.areas[a].dev < 3) cand.push(a); }
  var r = yield { k: 'chooseAreas', side: 'RU', options: cand, max: 5, why: 'Tierra quemada: aumenta la devastación en hasta 5 áreas con o adyacentes a SP rusos' };
  (r || []).filter(function (a, i, arr) { return cand.indexOf(a) >= 0 && arr.indexOf(a) === i; }).slice(0, 5).forEach(function (a) { S.areas[a].dev = Math.min(3, S.areas[a].dev + 1); });
  S.turnFlags.freeOrders.RU.push('EV'); } });
def('RU11', { must: true, fx: function* (S, side) {
  var keys = []; D.nodes.forEach(function (n) { if (n.keyCity && S.areas[n.id].ctrl === 'RU') keys.push(n.id); });
  if (!keys.length) { S.turnFlags.extraOrders.RU += 2; return; }
  var a = yield* chooseAreaReq(S, 'FR', keys, 'Santa Madre Rusia: Francia designa una ciudad clave controlada por Rusia'); S.turnFlags.extraOrders.RU += 2; S.turnFlags.hmrRU = a; } });
def('RU13', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) {
  var cand = []; for (var a = 0; a < N; a++) { if (leadersIn(S, a, 'RU').length === 0 && cnt(S, a, 'RU') > 0 && inSupply(S, 'RU', a)) cand.push(a); }
  var r = yield { k: 'garrison', side: 'RU' };   // {units:[ids], to:area}
  if (!r || !r.units || !r.units.length) return;
  var tos = []; for (var a2 = 0; a2 < N; a2++) if (seniorLeader(S, a2, 'RU') && inSupply(S, 'RU', a2)) tos.push(a2);
  if (tos.indexOf(r.to) < 0) return;
  r.units.slice(0, 5).forEach(function (id) { var u = S.units[id]; if (u && u.side === 'RU' && leadersIn(S, u.a, 'RU').length === 0 && inSupply(S, 'RU', u.a) && garrisonPathOK(S, u.a, r.to)) moveUnit(S, id, r.to); });
  updateAllControl(S, false); } });
def('RU14', { must: true, fx: function* (S, side) { yield* drawCard(S, 'RU'); S.turnFlags.extraOrders.FR -= 2; S.turnFlags.extremeWeather = { exhaustForce: true }; } });
def('RU15', { m: ['ops'], can: function (S) { return S.areas[area('Moscow')].ctrl === 'FR'; }, fx: function* (S, side) { shiftInit(S, 'RU', 1); S.turnFlags.prideHesitation = true; } });
def('RU16', { m: ['ops'], can: function (S) { return S.month >= 8; }, fx: function* (S, side) {
  var best = 0, l = []; for (var a = 0; a < N; a++) { var c = cnt(S, a, 'RU'); if (c > best) { best = c; l = [a]; } else if (c === best && c > 0) l.push(a); }
  if (!l.length) return; var a2 = yield* chooseAreaReq(S, 'RU', l, 'Nombramiento de Kutuzov: área con más SP rusos'); placeLeader(S, 'kutuzov', a2); yield* placeUnits(S, 'RU', 'I', 1, a2); yield* placeUnits(S, 'RU', 'K', 1, a2); S.turnFlags.freeOrders.RU.push('RA'); if (S.ruRallyOut) { S.blocks.RU.RA++; S.ruRallyOut = false; } } });
def('RU17', { m: ['ops'], can: function (S) { return S.month >= 8; }, fx: function* (S, side) {
  var cand = {}; ['Riga', 'Livonia', 'Pskov'].forEach(function (nm) { var b = area(nm); cand[b] = 1; ADJ[b].forEach(function (c) { cand[c.to] = 1; }); });
  var l = Object.keys(cand).map(Number).filter(function (a) { return S.areas[a].ctrl === 'RU' && !isOffmapFor(a, 'RU'); });
  for (var i = 0; i < 3; i++) { var a = yield* chooseAreaReq(S, 'RU', l, 'El Cuerpo de Finlandia: coloca 1 SP de infantería (' + (i + 1) + '/3)'); yield* placeUnits(S, 'RU', 'I', 1, a); } } });
def('RU18', { m: ['ops'], can: function (S) { return S.month >= 8; }, fx: function* (S, side) {
  var l = [area('Ukraine'), area('Moldavia')]; var a = yield* chooseAreaReq(S, 'RU', l, 'Tratado de Bucarest: elige Ucrania o Moldavia para Chichagov'); placeLeader(S, 'chichagov', a); for (var i = 0; i < 3; i++) { var a3 = yield* chooseAreaReq(S, 'RU', l, 'Tratado de Bucarest: coloca 1 SP de infantería en Ucrania o Moldavia (' + (i + 1) + '/3)'); yield* placeUnits(S, 'RU', 'I', 1, a3); } } });
def('RU19', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) { removeLeaderFromPlay(S, 'alexander'); yield* drawCard(S, 'RU'); } });
def('RU20', { m: ['beforeCP'], can: function () { return true; }, fx: function* (S, side) {
  shiftInit(S, 'RU', 1);
  var l = []; for (var a = 0; a < N; a++) if (unitsIn(S, a, 'RU').some(function (u) { return u.t === 'K'; })) l.push(a); if (!l.length) return;
  var r = yield { k: 'chooseAreas', side: 'RU', options: l, max: 2, why: 'Columnas volantes: coloca hasta 2 órdenes de Incursión cosaca en áreas con SP cosacos' };
  (r || []).filter(function (a, i, arr) { return l.indexOf(a) >= 0 && arr.indexOf(a) === i; }).slice(0, 2).forEach(function (a2) { S.areas[a2].orders.push({ id: S.oidN++, side: 'RU', type: 'CR', done: false }); }); } });
def('RU21', { m: ['beforeAtt'], can: function () { return true; }, fx: function* (S, side) {
  var l = []; for (var a = 0; a < N; a++) if (S.areas[a].depot === 'FR') l.push(a);
  var ch = l.length ? yield { k: 'choose2', side: 'FR', why: 'Logística sobreextendida: ¿retiras un depósito (A) o sumas 1 a la distancia de atrición (B)?', options: ['A', 'B'] } : 'B';
  if (ch === 'A') { var a2 = yield* chooseAreaReq(S, 'FR', l, 'Elige el depósito a retirar'); S.areas[a2].depot = null; } else { S.turnFlags.supplyPlus = S.turnFlags.supplyPlus || {}; S.turnFlags.supplyPlus.FR = 1; } } });
def('RU24', { m: ['placeEnd'], can: function () { return true; }, fx: function* (S, side) {
  var r = yield { k: 'newPosting', side: 'RU' };   // [{leader, area}]
  (r || []).forEach(function (x) { var L = S.leaders[x.leader]; if (L && L.side === 'RU' && L.a >= 0 && inSupply(S, 'RU', L.a) && inSupply(S, 'RU', x.area) && cnt(S, x.area, 'RU') > 0) placeLeader(S, x.leader, x.area); }); } });
def('RU27', { m: ['beforeEv'], can: function () { return true; }, fx: function* (S, side) { S.turnFlags.unexpectedRetreat = true; } });
def('RU29', { m: ['beforeEv'], can: function () { return true; }, fx: function* (S, side) {
  var l = []; for (var a = 0; a < N; a++) if (unitsIn(S, a, 'RU').some(function (u) { return isCav(u.t); })) l.push(a); if (!l.length) return;
  var r = yield { k: 'chooseAreas', side: 'RU', options: l, max: 2, why: 'Pantalla de caballería: coloca hasta 2 órdenes de Evadir en áreas con caballería/cosacos' };
  (r || []).filter(function (a, i, arr) { return l.indexOf(a) >= 0 && arr.indexOf(a) === i; }).slice(0, 2).forEach(function (a2) { if (S.blocks.RU.EV > 0) S.areas[a2].orders.push({ id: S.oidN++, side: 'RU', type: 'EV', done: false }); }); } });
def('RU30', { m: ['beforeAtt'], can: function () { return true; }, fx: function* (S, side) {
  for (var a = 0; a < N; a++) S.areas[a].orders = S.areas[a].orders.filter(function (o) { return o.type !== 'FG'; }); S.turnFlags.devMult = 2; } });
def('RU42', { must: true, fx: function* (S, side) { var l = []; for (var a = 0; a < N; a++) if (leadersIn(S, a, 'RU').length > 1) l.push(a); if (!l.length) return; var a2 = yield* chooseAreaReq(S, 'FR', l, 'Fricción de mando: Francia designa un área con más de 1 líder ruso'); S.turnFlags.cmdFriction = { side: 'RU', area: a2, paid: false }; } });
def('RU43', { m: ['placeEnd'], can: function () { return true; }, fx: function* (S, side) {
  // 2 pérdidas de atrición entre los SP de caballería franceses en el mapa: cada pérdida agota 1 SP fresco o elimina 2 SP agotados (tabla de atrición); elige el jugador francés
  for (var i = 0; i < 2; i++) {
    var cav = Object.keys(S.units).map(function (k) { return S.units[k]; }).filter(function (u) { return u.side === 'FR' && u.t === 'C' && u.a >= 0; });
    if (!cav.length) break;
    var nEx = cav.filter(function (u) { return !u.f; }).length;
    var opts = cav.filter(function (u) { return u.f || nEx >= 2; });
    if (!opts.length) break;   // un único SP agotado: la pérdida no puede aplicarse (hacen falta 2)
    var pk = yield { k: 'chooseUnit', side: 'FR', why: 'Caballos agotados: elige un SP de caballería para la pérdida de atrición (' + (i + 1) + '/2); un SP agotado elegido se elimina junto a otro agotado', options: opts.map(function (u) { return u.id; }) };
    var u = S.units[pk] && opts.indexOf(S.units[pk]) >= 0 ? S.units[pk] : opts[0];
    if (u.f) u.f = false;
    else { var other = cav.filter(function (x) { return !x.f && x.id !== u.id; })[0]; killUnit(S, u.id); if (other) killUnit(S, other.id); }
  }
  S.turnFlags.maxMove1 = true; } });
def('RU44', { m: ['beforeAtt'], can: function () { return true; }, fx: function* (S, side) {
  var l = []; for (var a = 0; a < N; a++) if (S.areas[a].dev >= 2 && unitsIn(S, a, 'FR').some(function (u) { return !u.f; })) l.push(a);
  var r = yield { k: 'chooseAreas', side: 'RU', options: l, max: 4, why: 'Enfermedad y hambruna: elige áreas con devastación ≥2 para eliminar SP agotados franceses (hasta 4 en total)' };
  var left = 4; (r || []).filter(function (a, i, arr) { return l.indexOf(a) >= 0 && arr.indexOf(a) === i; }).forEach(function (a) { unitsIn(S, a, 'FR').filter(function (u) { return !u.f; }).forEach(function (u) { if (left > 0) { killUnit(S, u.id); left--; } }); }); } });
def('RU45', { must: true, fx: function* (S, side) { S.turnFlags.noPD.RU = true; } });
def('RU46', { must: true, fx: function* (S, side) { S.turnFlags.devMult = 2; } });
def('RU48', { m: ['placeEnd'], can: function () { return true; }, fx: function* (S, side) {
  shiftInit(S, 'RU', 1); var l = []; for (var a = 0; a < N; a++) l.push(a); var a2 = yield* chooseAreaReq(S, 'RU', l, 'Marcha desordenada: designa un área');
  S.areas[a2].orders = S.areas[a2].orders.filter(function (o) { return !(o.side === 'FR' && (o.type === 'DF' || o.type === 'FG' || o.type === 'PD')); }); S.turnFlags.disorderly = a2; } });
def('RU49', { m: ['beforeAtt'], can: function () { return true; }, fx: function* (S, side) {
  var seen = {}; for (var a = 0; a < N; a++) if (unitsIn(S, a, 'RU').some(function (u) { return u.t === 'K'; })) ADJ[a].forEach(function (c) { if (cnt(S, c.to, 'FR') > 0) seen[c.to] = 1; });
  Object.keys(seen).forEach(function (k) { var ex = unitsIn(S, +k, 'FR').filter(function (u) { return !u.f; }); S.areas[+k].orders = S.areas[+k].orders.filter(function (o) { return !(o.type === 'FG' && o.side === 'FR'); }); });
  var gen = []; Object.keys(seen).forEach(function (k) { gen.push(+k); });
  for (var i = 0; i < gen.length; i++) { var ex2 = unitsIn(S, gen[i], 'FR').filter(function (u) { return !u.f; }); if (!ex2.length) continue; var pk = yield { k: 'chooseUnit', side: 'FR', why: 'Patrullas cosacas: elimina 1 SP agotado en ' + D.nodes[gen[i]].name, options: ex2.map(function (u) { return u.id; }) }; var uu = S.units[pk] && !S.units[pk].f ? S.units[pk] : ex2[0]; killUnit(S, uu.id); } } });
def('RU52', { must: true, fx: function* (S, side) { if (S.leaders.kutuzov.a >= 0) removeLeaderFromPlay(S, 'barclay'); } });
// ----- Reacciones (R) ----- solo se registran; se usan desde ganchos
def('FR7', { m: [], resp: 'evade' }); def('FR30', { m: [], resp: 'loseBattle' }); def('RU23', { m: [], resp: 'loseBattle' });
def('RU6', { m: [] }); def('RU7', { m: [], resp: 'napoleon' }); def('RU22', { m: [], resp: 'keycity' }); def('RU25', { m: [], resp: 'forced' }); def('RU26', { m: [], resp: 'forced' });
def('FR49', { m: [], resp: 'evadeExec' });

function canPlayEvent(S, side, id, phase) {
  var c = CARD[id]; if (!c || c.must) return false; if (hasIcon(id, 'B') && phase !== 'battle') return false;
  CUR = S;
  if (phase === 'ops') return !!(c.m && c.m.indexOf('ops') >= 0 && c.can(S, side));
  return true;
}
function* playEventCard(S, side, id, opt) {
  CUR = S; var c = CARD[id]; if (!c || !c.fx) return;
  yield* c.fx(S, side, opt || {});
}
function playableAt(S, side, moment) {
  CUR = S; var l = [];
  S.hand[side].forEach(function (id) { var c = CARD[id]; if (c && c.m && c.m.indexOf(moment) >= 0 && c.fx && (!c.can || c.can(S, side))) l.push(id); });
  return l;
}
function* momentEvents(S, moment, opt) {
  CUR = S; opt = opt || {};
  var order = [OTHER[S.init.side], S.init.side];
  for (var q = 0; q < 2; q++) {
    var side = order[q]; var pl = playableAt(S, side, moment); if (!pl.length) continue;
    if (opt.onlySide && opt.onlySide !== side) continue;
    var r = yield { k: 'playEvents', side: side, phase: moment, hand: pl, opsCard: 0 };
    (r || []).forEach(function () { });
    for (var i = 0; i < (r || []).length; i++) {
      var id = r[i]; if (pl.indexOf(id) < 0 || S.hand[side].indexOf(id) < 0) continue;
      S.hand[side].splice(S.hand[side].indexOf(id), 1);
      yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: sideTag(side) + ' juega «' + cardInfo(id).name + '» (#' + cardInfo(id).n + '):\n' + cardInfo(id).text, card: id };
      yield* playEventCard(S, side, id, opt);
      if (hasIcon(id, 'rm')) S.removed[side].push(id); else S.discard[side].push(id);
    }
  }
}
// Ganchos del flujo
function* eventsAtStartOfPlacement(S) { yield* momentEvents(S, 'placeStart'); }
function* eventsAtEndOfPlacement(S) {
  yield* platovFree(S);
  yield* momentEvents(S, 'placeEnd');
  if (S.turnFlags.poorComm) {
    var l = []; for (var a = 0; a < N; a++) S.areas[a].orders.forEach(function (o, i) { if (o.side === 'FR') l.push({ a: a, id: o.id }); });
    if (l.length) { var pk = yield { k: 'removeFrOrder', side: 'RU', options: l.map(function (x) { return { area: x.a, id: x.id }; }) }; var t = l.filter(function (x) { return pk && x.id === pk.id; })[0] || l[0]; var os = S.areas[t.a].orders; os.splice(os.findIndex(function (o) { return o.id === t.id; }), 1); yield { k: 'info', side: 'ALL', title: 'Malas comunicaciones', text: 'Rusia designa una orden francesa oculta en ' + D.nodes[t.a].name + ' que Francia debe retirar.' }; }
  }
  S.turnFlags.poorComm = false;
}
function* fastMarchHook(S, side, moment, opt) { if (moment === 'moveStart' && !opt.forced) {} }
// Quién ejecuta primero un tipo de órdenes: el jugador con la Iniciativa decide (FR46: decide Francia; RU4: Rusia ejecuta TODAS sus órdenes de ese tipo primero)
var FIRST_MOMENT = { FM: 'beforeFM', CP: 'beforeCP', MA: 'beforeMA', EV: 'beforeEv', RA: 'beforeRA', CR: 'beforeCR', PD: 'beforePD' };
function* chooseFirstSide(S, type) {
  var o = {};
  if (type === 'EV') yield* hookBeforeEvade(S, o); else yield* momentEvents(S, FIRST_MOMENT[type], o);
  var chooser = o.chooser || S.init.side;
  var f = yield { k: 'whoFirst', side: chooser, step: type };
  f = f === OTHER[chooser] ? f : chooser;
  return { first: o.allFirst || f, allFirst: o.allFirst || null };
}
function* hookBeforeCP(S) { }
function* afterPatrolEvents(S, side) { }
function* hookBeforeEvade(S, o) { yield* momentEvents(S, 'beforeEv', o || {}); if (S.turnFlags.unexpectedRetreat) { for (var a = 0; a < N; a++) if (unitsIn(S, a, 'FR').some(function (u) { return u.t === 'A'; }) && cnt(S, a, 'RU') > 0) S.areas[a].orders.push({ id: S.oidN++, side: 'FR', type: 'EV', done: false, forceA: true }); } }
function* hookBeforeAttrition(S) { yield* momentEvents(S, 'beforeAtt'); }
function* afterRallyEvents(S, side, a, ids) { }
function* afterMoveEvents(S, side, chk, act, forced, a0) {
  if (S.turnFlags.hmr && side === 'RU' && S.turnFlags.hmr.area === a0) shiftVP(S, 'FR', 1);
  if (S.turnFlags.prideHesitation && side === 'FR' && (act.leaders || []).length && a0 === area('Moscow')) shiftVP(S, 'RU', 1);
  if (forced && S.turnFlags.hardMarch && S.turnFlags.hardMarch[side]) yield* exhaustPick(S, side, chk.units, 'Marcha dura: elige el SP fresco de la fuerza que queda agotado');
  if (S.turnFlags.extremeWeather && S.turnFlags.extremeWeather.exhaustForce) {
    var cv = chk.units.filter(function (u) { return u.f && isCav(u.t); });
    yield* exhaustPick(S, side, cv.length ? cv : chk.units, 'Clima extremo: elige el SP fresco que queda agotado' + (cv.length ? ' (debe ser de Caballería)' : ''));
  }
  if (S.turnFlags.extremeWeather && S.turnFlags.extremeWeather.exhaustMarch && !forced) yield* exhaustPick(S, side, chk.units, 'Clima extremo: elige el SP fresco que queda agotado');
  // respuesta rusa: Marcha agotadora (RU25/26) tras Marcha forzada francesa
  if (forced && side === 'FR') {
    var opts = S.hand.RU.filter(function (id) { return id === 'RU25' || id === 'RU26'; });
    if (opts.length) {
      var r = yield { k: 'playEvents', side: 'RU', phase: 'resp:forced', hand: opts, opsCard: 0 };
      if (r && r.length && opts.indexOf(r[0]) >= 0) {
        var id = r[0]; S.hand.RU.splice(S.hand.RU.indexOf(id), 1); S.discard.RU.push(id);
        var dest = chk.dest; var us = chk.units.filter(function (u) { return S.units[u.id] && S.units[u.id].a === dest; });   // solo la fuerza que se movió con la orden
        var tracks = 0, cur = a0; act.path.forEach(function (p) { var c = conn(cur, p); if (c && c.track) tracks++; cur = p; });
        var L = Math.ceil(us.length / 5) + tracks;
        yield { k: 'info', side: 'ALL', title: 'Marcha agotadora', text: 'Rusia juega «Marcha agotadora»: la fuerza francesa sufre ' + L + ' pérdidas de atrición.', card: id };
        yield* takeAttritionLoss(S, 'FR', dest, L);
      }
    }
  }
}
function* hookEvadeCard(S, side, a) {
  if (side === 'RU') {
    var opts = S.hand.FR.filter(function (id) { return id === 'FR7'; });
    if (opts.length) {
      var r = yield { k: 'playEvents', side: 'FR', phase: 'resp:evade', hand: opts, opsCard: 0 };
      if (r && r.length) { S.hand.FR.splice(S.hand.FR.indexOf('FR7'), 1); S.discard.FR.push('FR7'); S.turnFlags.evadeCancelled = S.turnFlags.evadeCancelled || {}; S.turnFlags.evadeCancelled[a] = true; S.turnFlags.lossDec = S.turnFlags.lossDec || {}; S.turnFlags.lossDec[a] = 1; S.areas[a].orders = S.areas[a].orders.filter(function (o) { return !(o.type === 'EV' && o.side === 'RU'); }); yield { k: 'info', side: 'ALL', title: 'Desenganche fallido', text: 'Francia cancela las órdenes de Evadir en ' + D.nodes[a].name + ' y reduce las pérdidas de ambos bandos en 1 en la batalla.' }; }
    }
  }
  if (side === 'RU' || side === 'FR') {
    var o2 = S.hand[side].filter(function (id) { return id === 'FR49'; });
    if (side === 'FR' && o2.length) { var r2 = yield { k: 'playEvents', side: 'FR', phase: 'resp:evadeExec', hand: o2, opsCard: 0 }; if (r2 && r2.length) { S.hand.FR.splice(S.hand.FR.indexOf('FR49'), 1); S.discard.FR.push('FR49'); S.turnFlags.tough1 = { side: 'FR', area: a }; yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Francia juega «Retaguardia tenaz» en ' + D.nodes[a].name + ': la fuerza que evade no sufre agotamiento y, si no deja retaguardia, inflige 1 agotamiento a los rusos.', card: 'FR49' }; } }
  }
}
function battleCardUsable(S, ctx, side, id) {
  var a = ctx.a, att = ctx.att, def = ctx.def, fx = BCARD[id]; if (!fx) return false;
  CUR = S; return fx.can(S, ctx, side);
}
var BCARD = {};
function bdef(id, can, apply) { BCARD[id] = { can: can, apply: apply }; }
function hasL(S, a, side) { return leadersIn(S, a, side).length > 0; }
function frInf(S, a) { return unitsIn(S, a, 'FR').filter(function (u) { return u.f && (isInf(u.t) || u.t === 'G'); }); }
function addMul(ctx, side, id, pred, n, f) { ctx.extraMul = ctx.extraMul || {}; (ctx.extraMul[side] = ctx.extraMul[side] || []).push({ id: id, pred: pred, n: n, f: f }); }
function setTM(ctx, side, t, v) { ctx.typeMult = ctx.typeMult || {}; (ctx.typeMult[side] = ctx.typeMult[side] || {})[t] = v; }
function addLossInc(ctx, side, n) { ctx.lossInc[side] = (ctx.lossInc[side] || 0) + n; }
function isAtt(ctx, side) { return ctx.att === side; }
// Flanqueo genérico: reduce CV del enemigo en nº de SP propios que entran por conexiones distintas de la principal
function outflank(S, ctx, side, designer) {
  var dc = dirCounts(S, ctx.a, side), keys = Object.keys(dc);
  return function* () {
    // la parte afectada designa la conexión principal (decisión suya: popup / aprendizaje de la IA)
    var vict = OTHER[side];
    var pk = yield { k: 'chooseArea', side: vict, options: keys.map(Number), why: 'Flanqueo: designa la conexión principal del ataque (el valor de combate se reduce en los SP que entran por las demás)' };
    var main = keys.map(Number).indexOf(pk) >= 0 ? String(pk) : keys[0];
    var red = 0; keys.forEach(function (k) { if (k !== main) red += dc[k]; });
    ctx.cvAdd[OTHER[side]] -= red; ctx.flags['outflank' + side] = red;
    yield { k: 'info', side: 'ALL', title: 'Flanqueo', text: SIDENAME[OTHER[side]] + ' designa la conexión principal; el valor de combate de ' + SIDENAME[OTHER[side]] + ' se reduce en ' + red + '.' };
  };
}
bdef('FR6', function (S, ctx, side) { return isAtt(ctx, side) && numDirs(S, ctx.a, side) > 1; }, function* (S, ctx, side) { if (!(ctx.cancelOutflank && ctx.cancelOutflank[side])) yield* outflank(S, ctx, side)(); });
BCARD['FR18'] = { can: function (S, ctx, side) { return isAtt(ctx, side) && hasL(S, ctx.a, side) && numDirs(S, ctx.a, side) > 1; }, apply: BCARD['FR6'].apply };
bdef('RU12', function (S, ctx, side) { return isAtt(ctx, side) && hasL(S, ctx.a, side) && numDirs(S, ctx.a, side) > 1; }, function* (S, ctx, side) { if (!(ctx.cancelOutflank && ctx.cancelOutflank[side])) yield* outflank(S, ctx, side)(); });
bdef('FR11', function (S, ctx, side) { return leaderIn(S, ctx.a, 'napoleon'); }, function* (S, ctx, side) { addLossInc(ctx, 'RU', ctx.def === 'RU' ? 1 : 2); ctx.flags.grandBattery = true; });
bdef('FR12', function (S, ctx, side) { return leaderIn(S, ctx.a, 'murat'); }, function* (S, ctx, side) { addMul(ctx, 'FR', 'FR12', function (u) { return u.t === 'C'; }, 2, 3); });
bdef('FR13', function (S, ctx, side) { return leaderIn(S, ctx.a, 'murat'); }, function* (S, ctx, side) { addMul(ctx, 'FR', 'FR13', function (u) { return u.t === 'C'; }, 2, 2); ctx.flags.muratExh = true; ctx.pursuitCavMult = ctx.pursuitCavMult || {}; ctx.pursuitCavMult.FRif = 2; });
bdef('FR14', function (S, ctx, side) { return isAtt(ctx, side) && hasL(S, ctx.a, side) && numDirs(S, ctx.a, side) > 1; }, function* (S, ctx, side) {
  var ch = yield { k: 'choose2', side: 'FR', why: 'Skillful Maneuvers: ¿anular el efecto de un río (A) o de una orden Defender (B)?', options: ['A', 'B'] };
  if (ch === 'B') ctx.defendEff = 0; else { ctx.ignoreRiver = ctx.ignoreRiver || {}; ctx.ignoreRiver.FR = true; } });
bdef('FR16', function (S, ctx, side) { return frInf(S, ctx.a).length >= 2; }, function* (S, ctx, side) { setTM(ctx, 'RU', 'C', 0); ctx.firstLossCav = ctx.firstLossCav || {}; ctx.firstLossCav.RU = true; });
bdef('RU36', function (S, ctx, side) { return unitsIn(S, ctx.a, 'RU').filter(function (u) { return u.f && u.t === 'I'; }).length >= 4; }, function* (S, ctx, side) { setTM(ctx, 'FR', 'C', 0); ctx.firstLossCav = ctx.firstLossCav || {}; ctx.firstLossCav.FR = true; ctx.flags.squaresRU = true; });
bdef('FR21', function (S, ctx, side) { return leaderIn(S, ctx.a, 'kutuzov'); }, function* (S, ctx, side) {
  var ru = ctx.cards.RU.slice(0, 2); ru.forEach(function (id) { ctx.cancelled[id] = true; }); if (ru.length) yield { k: 'info', side: 'ALL', title: 'Órdenes confusas', text: 'Se cancelan los efectos de: ' + ru.map(function (id) { return cardInfo(id).name; }).join(', ') }; });
bdef('FR23', function (S, ctx, side) { return numDirs(S, ctx.a, 'RU') > 1 && ctx.att === 'RU' || (ctx.def === 'RU' && false); }, function* (S, ctx, side) { ctx.cvAdd.RU -= 2 * numDirs(S, ctx.a, 'RU'); });
bdef('FR26', function (S, ctx, side) { return hasL(S, ctx.a, 'FR'); }, function* (S, ctx, side) { addMul(ctx, 'FR', 'FR26c', function (u) { return u.t === 'C'; }, 1, 2); addMul(ctx, 'FR', 'FR26i', function (u) { return isInf(u.t); }, 3, 2); ctx.cancelCard = ctx.cancelCard || {}; ctx.cancelCard.RU36 = true; });
bdef('FR27', function (S, ctx, side) { return ctx.def === 'FR'; }, function* (S, ctx, side) { addLossInc(ctx, 'FR', -2); addLossInc(ctx, 'RU', -1); ctx.forceLoser = 'FR'; ctx.noPursuit = true; ctx.flags.tied27 = true; });
bdef('FR28', function (S, ctx, side) { return ctx.def === 'FR'; }, function* (S, ctx, side) { if (!ctx.defend) { ctx.defend = 1; ctx.defendEff = unitsIn(S, ctx.a, 'FR').some(function (u) { return isInf(u.t) || u.t === 'G'; }) ? 1 : 0; } addMul(ctx, 'FR', 'FR28', function (u) { return isInf(u.t); }, 2, 2); });
bdef('FR29', function (S, ctx, side) { return hasL(S, ctx.a, 'FR'); }, function* (S, ctx, side) { ctx.ignoreRiver = ctx.ignoreRiver || {}; ctx.ignoreRiver.FR = true; });
bdef('FR31', function (S, ctx, side) { return leaderIn(S, ctx.a, 'napoleon'); }, function* (S, ctx, side) { setTM(ctx, 'FR', 'G', 3); ctx.flags.guard31 = true; });
bdef('FR32', function (S, ctx, side) { return numDirs(S, ctx.a, 'RU') > 1; }, function* (S, ctx, side) {
  var dc = dirCounts(S, ctx.a, 'RU'), keys = Object.keys(dc); var pk = yield { k: 'chooseArea', side: 'FR', options: keys.map(Number), why: 'Fuerzas retrasadas: elige la conexión rusa cuyos SP tendrán valor de combate 0' };
  ctx.zeroConn = ctx.zeroConn || {}; ctx.zeroConn.RU = keys.map(Number).indexOf(pk) >= 0 ? pk : +keys[0]; ctx.cancelOutflank = ctx.cancelOutflank || {}; ctx.cancelOutflank.RU = true; });
bdef('FR33', function (S, ctx, side) { return hasL(S, ctx.a, 'FR'); }, function* (S, ctx, side) { ctx.flags.rallyBeforeLoss = (ctx.flags.rallyBeforeLoss || 0) + 1; ctx.winDraw = ctx.winDraw || {}; ctx.winDraw.FR = (ctx.winDraw.FR || 0) + 1; });
bdef('FR34', function (S, ctx, side) { return hasL(S, ctx.a, 'FR'); }, function* (S, ctx, side) { addLossInc(ctx, 'FR', 1); addLossInc(ctx, 'RU', 2); ctx.flags.killRULeader = true; });
bdef('FR35', function (S, ctx, side) { return hasL(S, ctx.a, 'FR'); }, function* (S, ctx, side) { addMul(ctx, 'FR', 'FR35', function (u) { return isInf(u.t); }, 3, 2); ctx.flags.rallyAfter = (ctx.flags.rallyAfter || 0) + 1; });
bdef('FR36', function (S, ctx, side) { return leaderIn(S, ctx.a, 'eugene'); }, function* (S, ctx, side) { addMul(ctx, 'FR', 'FR36', function (u) { return isInf(u.t); }, 3, 2); });
bdef('FR38', function (S, ctx, side) { return ctx.def === 'FR'; }, function* (S, ctx, side) { addMul(ctx, 'RU', 'FR38', function (u) { return isInf(u.t); }, 8, 0.5); });
bdef('FR47', function (S, ctx, side) { return ctx.def === 'FR'; }, function* (S, ctx, side) { addLossInc(ctx, 'FR', -1); });
bdef('FR50', function (S, ctx, side) { return S.init.side === 'RU'; }, function* (S, ctx, side) { yield* cardRally(S, 'FR', unitsIn(S, ctx.a, 'FR').map(function (u) { return u.id; }), 'carta, de inmediato'); ctx.exhMult = ctx.exhMult || {}; ctx.exhMult.FR = { n: 4, left: 4 }; });
bdef('FR51', function (S, ctx, side) { return unitsIn(S, ctx.a, 'FR').some(function (u) { return u.t === 'G'; }); }, function* (S, ctx, side) { setTM(ctx, 'FR', 'G', 2); addLossInc(ctx, 'FR', -1); ctx.cancelOutflank = ctx.cancelOutflank || {}; ctx.cancelOutflank.RU = true; });
bdef('FR52', function (S, ctx, side) { return true; }, function* (S, ctx, side) { ctx.forceLoser = 'FR'; ctx.retreatAny = ctx.retreatAny || {}; ctx.retreatAny.FR = true; ctx.flags.tied52 = true; });
// Rusia (batalla)
bdef('RU5', function (S, ctx, side) { return ctx.def === 'RU'; }, function* (S, ctx, side) { if (!ctx.cards.FR.some(function (id) { return id === 'FR31'; })) setTM(ctx, 'FR', 'G', 0); });
bdef('RU8', function (S, ctx, side) { return ctx.def === 'RU'; }, function* (S, ctx, side) { addLossInc(ctx, 'FR', -2); addLossInc(ctx, 'RU', -2); ctx.noPursuit = true; ctx.forceLoser = 'RU'; });
bdef('RU9', function (S, ctx, side) { return ctx.def === 'RU' && (D.nodes[ctx.a].fortress || ctx.defend); }, function* (S, ctx, side) { addLossInc(ctx, 'FR', 1); });
bdef('RU28', function (S, ctx, side) { return ctx.att === 'FR'; }, function* (S, ctx, side) { var dc = dirCounts(S, ctx.a, 'FR'); var tr = 0; Object.keys(dc).forEach(function (k) { var c = conn(+k, ctx.a); if (c && c.track) tr++; }); ctx.cvAdd.FR -= 3 * tr; ctx.cancelOutflank = ctx.cancelOutflank || {}; ctx.cancelOutflank.FR = true; });
bdef('RU31', function (S, ctx, side) { return ctx.def === 'RU' && unitsIn(S, ctx.a, 'RU').some(function (u) { return isInf(u.t) && u.f; }); }, function* (S, ctx, side) { ctx.flags.stoic = 2; });
bdef('RU32', function (S, ctx, side) { return hasL(S, ctx.a, 'RU'); }, function* (S, ctx, side) { addLossInc(ctx, 'FR', 1 + (ctx.cards.FR.indexOf('FR16') >= 0 ? 1 : 0)); });
bdef('RU33', function (S, ctx, side) { return ctx.def === 'RU' && hasL(S, ctx.a, 'RU'); }, function* (S, ctx, side) { var ruHasInf = unitsIn(S, ctx.a, 'RU').some(function (u) { return isInf(u.t) || u.t === 'G'; }); if (!ctx.defend) { ctx.defend = 1; ctx.defendEff = ruHasInf ? 1 : 0; } else ctx.defendEff = (ctx.defendEff || 0) * 2; ctx.cancelOutflank = ctx.cancelOutflank || {}; ctx.cancelOutflank.FR = true; });
bdef('RU34', function (S, ctx, side) { return leaderIn(S, ctx.a, 'platov'); }, function* (S, ctx, side) { setTM(ctx, 'RU', 'K', 1); var n = unitsIn(S, ctx.a, 'RU').filter(function (u) { return u.t === 'K' && u.f; }).length; ctx.cvAdd.FR -= n; });
bdef('RU35', function (S, ctx, side) { return leaderIn(S, ctx.a, 'schwarzenberg'); }, function* (S, ctx, side) { addLossInc(ctx, 'FR', -1); addLossInc(ctx, 'RU', -1); ctx.drawWinner = 'RU'; });
bdef('RU37', function (S, ctx, side) { return isAtt(ctx, side) && hasL(S, ctx.a, side); }, function* (S, ctx, side) { ctx.flags.enveloping = true; });
bdef('RU38', function (S, ctx, side) { return hasL(S, ctx.a, 'RU'); }, function* (S, ctx, side) { addMul(ctx, 'RU', 'RU38', function (u) { return isInf(u.t); }, 3, 2); ctx.winDraw = ctx.winDraw || {}; ctx.winDraw.RU = (ctx.winDraw.RU || 0) + 1; });
bdef('RU39', function (S, ctx, side) { return hasL(S, ctx.a, 'RU'); }, function* (S, ctx, side) { addMul(ctx, 'RU', 'RU39', function (u) { return u.t === 'C'; }, 2, 2); ctx.winDraw = ctx.winDraw || {}; ctx.winDraw.RU = (ctx.winDraw.RU || 0) + 1; });
bdef('RU40', function (S, ctx, side) { return ctx.def === 'RU' && numDirs(S, ctx.a, 'FR') > 1; }, function* (S, ctx, side) {
  var dc = dirCounts(S, ctx.a, 'FR'), keys = Object.keys(dc).map(Number); var pk = yield { k: 'chooseArea', side: 'FR', options: keys, why: 'Fuerzas retrasadas (RU): Francia designa la conexión cuyos SP conservan valor; las demás tendrán 0' };
  var keep = keys.indexOf(pk) >= 0 ? pk : keys[0]; ctx.zeroConnOther = ctx.zeroConnOther || {}; ctx.zeroConnOther.FR = keep; ctx.cancelOutflank = ctx.cancelOutflank || {}; ctx.cancelOutflank.FR = true; });
bdef('RU41', function (S, ctx, side) { return ctx.def === 'RU' && hasL(S, ctx.a, 'RU'); }, function* (S, ctx, side) { addLossInc(ctx, 'FR', 2); addLossInc(ctx, 'RU', 2); ctx.noPursuit = true; });
bdef('RU47', function (S, ctx, side) { return D.nodes.some(function (n) { return false; }) || true; }, function* (S, ctx, side) {
  var vil = area('Vilna'); var near = false; var dist = {}; dist[vil] = 0; var q = [vil]; while (q.length) { var z = q.shift(); if (cnt(S, z, 'RU') > 0) near = true; if (dist[z] >= 2) continue; ADJ[z].forEach(function (c) { if (dist[c.to] === undefined) { dist[c.to] = dist[z] + 1; q.push(c.to); } }); }
  if (!near) return;
  ctx.cardElim = ctx.cardElim || { FR: 0, RU: 0 };
  unitsIn(S, ctx.a, 'FR').filter(function (u) { return u.t === 'P' || u.t === 'A'; }).forEach(function (u) { killUnit(S, u.id); ctx.cardElim.FR++; });   // cuentan como SP eliminados para los PV (reglamento, paso 6: «Battle Event Cards»)
  if (S.leaders.schwarzenberg.a === ctx.a) eliminateLeader(S, 'schwarzenberg', 'RU', ctx.a); });
bdef('RU50', function (S, ctx, side) { return isAtt(ctx, side); }, function* (S, ctx, side) { shiftInit(S, 'RU', 1); setTM(ctx, 'RU', 'K', S.init.side === 'RU' ? S.init.n : 0); });
bdef('RU51', function (S, ctx, side) { return S.init.side === 'RU'; }, function* (S, ctx, side) { setTM(ctx, 'FR', 'P', 0); setTM(ctx, 'FR', 'A', 0); setTM(ctx, 'FR', 'I', 0.5); setTM(ctx, 'FR', 'C', 0.5); });
bdef('RU53', function (S, ctx, side) { return S.init.side === 'RU'; }, function* (S, ctx, side) { setTM(ctx, 'RU', 'K', 2); });
function* applyBattleCards(S, ctx) {
  CUR = S;
  ctx.leaderPresent = { FR: hasL(S, ctx.a, 'FR'), RU: hasL(S, ctx.a, 'RU') };
  var order = [ctx.att, ctx.def];
  // cancelaciones previas (RU7 vs FR31 se gestiona como respuesta aparte)
  for (var q = 0; q < 2; q++) {
    var sd = order[q];
    for (var i = 0; i < ctx.cards[sd].length; i++) {
      var id = ctx.cards[sd][i];
      if (ctx.cancelled[id]) continue;
      var b = BCARD[id]; if (!b) continue;
      if (ctx.cancelCard && ctx.cancelCard[id]) continue;
      if (id === 'FR31' && S.hand.RU.indexOf('RU7') >= 0) {
        var r7 = yield { k: 'playEvents', side: 'RU', phase: 'resp:napoleon', hand: ['RU7'], opsCard: 0 };
        if (r7 && r7.length) { S.hand.RU.splice(S.hand.RU.indexOf('RU7'), 1); S.discard.RU.push('RU7'); yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Rusia juega «Indecisión»: se cancela «La Guardia Imperial».', card: 'RU7' }; continue; }
      }
      yield* b.apply(S, ctx, sd);
    }
  }
  // efectos que dependen del orden
  if (ctx.zeroConnOther && ctx.zeroConnOther.FR !== undefined) { var keep = ctx.zeroConnOther.FR; ctx.zeroPred = ctx.zeroPred || {}; ctx.zeroPred.FR = function (u) { return u.attacker && u.entFrom !== keep; }; }
  if (ctx.flags.grandBattery && ctx.cards.RU.indexOf('RU36') >= 0 && !ctx.cancelled.RU36) addLossInc(ctx, 'RU', 1);
}
