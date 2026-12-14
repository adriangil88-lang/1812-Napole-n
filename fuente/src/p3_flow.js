// ===== Flujo: mazos, manos, recursos, OPS, selección y colocación de órdenes =====
function cardInfo(id) { return D.cards[id]; }
function hasIcon(id, ic) { return cardInfo(id).icons.indexOf(ic) >= 0; }
var MONTH_OPT = {
  FR: { 7: [17, 2], 8: [8, 4], 9: [15, 19], 10: [20, 53], 11: [50, 52] },
  RU: { 7: [19, 10], 8: [17, 16], 9: [18, 26], 10: [15, 48], 11: [49, 25] }
};
function cardKey(side, n) { return side + n; }
function deckCards(S, side) {
  var out = [];
  for (var n = 1; n <= 53; n++) {
    var id = cardKey(side, n); var c = D.cards[id]; if (!c) continue;
    if (S.removed[side].indexOf(id) >= 0) continue;
    if (c.season === 'summer' && S.winter) continue;
    if (c.season === 'winter' && !S.winter) continue;
    out.push(id);
  }
  return out;
}
function buildDecks(S) {
  ['FR', 'RU'].forEach(function (side) {
    var h = S.scn[side.toLowerCase()];
    (h.removed || []).forEach(function (n) { S.removed[side].push(cardKey(side, n)); });
    S.draw[side] = shuffle(S, deckCards(S, side));
    // Regla opcional: sin «Desenganche fallido» (#7) en el turno 1 de los escenarios con despliegue de junio
    if (side === 'FR' && S.rules.noCard7 && S.scn.start[0] === 6) { var i7 = S.draw.FR.indexOf('FR7'); if (i7 >= 0) { S.draw.FR.splice(i7, 1); S.discard.FR.push('FR7'); } }
    if (side === 'RU' && h.topOfDraw) { h.topOfDraw.forEach(function (n) { var id = cardKey(side, n); var i = S.draw[side].indexOf(id); if (i >= 0) { S.draw[side].splice(i, 1); S.draw[side].push(id); } }); }
  });
}
function takeFromDraw(S, side, id) { var i = S.draw[side].indexOf(id); if (i >= 0) { S.draw[side].splice(i, 1); return true; } return false; }
function sideTag(side) { return side === 'FR' ? 'Francia' : 'Rusia'; }

// Roba una carta del mazo (Must-Play se juega de inmediato). Devuelve id o null
function* drawCard(S, side, silent) {
  while (true) {
    if (!S.draw[side].length) return null;
    var id = S.draw[side].pop();
    if (hasIcon(id, 'M')) {
      yield { k: 'info', side: side, title: 'Evento obligatorio', text: sideTag(side) + ' roba «' + cardInfo(id).name + '» (carta #' + cardInfo(id).n + ') y debe jugarla de inmediato.\n\n' + cardInfo(id).text, card: id };
      yield* playEventCard(S, side, id, { must: true });
      if (hasIcon(id, 'rm')) S.removed[side].push(id); else S.discard[side].push(id);
      if (side === 'RU' && id === 'RU14') { /* RU14 pide robar una carta: ya la maneja el efecto */ }
      return null;   // el Must-Play no entra a la mano; "volver a robar" solo en el setup
    }
    S.hand[side].push(id);
    return id;
  }
}
function* drawCardSetup(S, side) {   // En el setup, los Must-Play se descartan y se vuelve a robar
  while (S.draw[side].length) {
    var id = S.draw[side].pop();
    if (hasIcon(id, 'M')) { S.discard[side].push(id); continue; }
    S.hand[side].push(id); return id;
  }
  return null;
}

// ---------- Setup de manos ----------
function* setupHands(S) {
  for (var s = 0; s < 2; s++) {
    var side = ['FR', 'RU'][s];
    var h = S.scn[side.toLowerCase()];
    var picked = yield { k: 'startHand', side: side, n: h.hand, choices: h.mayChoose.map(function (n) { return cardKey(side, n); }.bind(null)), info: 'Mano inicial: ' + h.hand + ' cartas + Dummy. Puedes elegir cualquiera de estas cartas en vez de robarlas al azar.' };
    picked = (picked || []).filter(function (id) { return h.mayChoose.map(function (n) { return cardKey(side, n); }).indexOf(id) >= 0; }).slice(0, h.hand);
    picked.forEach(function (id) { if (takeFromDraw(S, side, id)) S.hand[side].push(id); });
    while (S.hand[side].length < h.hand) { var r = yield* drawCardSetup(S, side); if (!r) break; }
  }
}

// ---------- Fase de recursos ----------
function* resourcesPhase(S) {
  winterCheck(S);
  var sp = S.scn.special || [];
  if (S.month === 10 && sp.indexOf('winterInOctober') >= 0) {
    // quitar cartas de verano, añadir invierno (mazos de robo y descarte)
    ['FR', 'RU'].forEach(function (side) {
      S.draw[side] = S.draw[side].filter(function (id) { return cardInfo(id).season !== 'summer'; });
      S.discard[side] = S.discard[side].filter(function (id) { return cardInfo(id).season !== 'summer'; });
      for (var n = 1; n <= 53; n++) { var id = cardKey(side, n); var c = D.cards[id]; if (c && c.season === 'winter' && S.removed[side].indexOf(id) < 0 && S.hand[side].indexOf(id) < 0 && S.draw[side].indexOf(id) < 0 && S.discard[side].indexOf(id) < 0) S.draw[side].push(id); }
    });
  }
  if (S.winter && (sp.indexOf('initShiftOctNov') >= 0 || sp.indexOf('winterFromStart') >= 0)) shiftInit(S, 'RU', 1);
  yield { k: 'info', side: 'ALL', title: 'Fase de recursos — ' + MONTHNAME[S.month], text: 'Comienza el mes de ' + MONTHNAME[S.month] + ': reemplazos gratuitos, reemplazos adicionales y nuevas cartas.' + (S.winter && S.month >= 10 ? '\nSe desplaza la Iniciativa 1 a favor de Rusia (reglas especiales de invierno).' : '') };
  // reemplazos gratuitos
  var fr = [{ area: area('Kovno'), t: 'I' }];
  var ru = [{ area: area('Moscow'), t: 'I' }, { area: area('Smolensk'), t: 'I' }, { area: area('Kiev'), t: 'I' }, { area: area('Kaluga'), t: 'I' }, { area: area('Voronezh'), t: 'K' }];
  var lists = { FR: fr, RU: ru }, msg = {};
  ['FR', 'RU'].forEach(function (side) {
    msg[side] = [];
    lists[side].forEach(function (r) {
      // "en cada lugar relevante que controles"
      if (S.areas[r.area].ctrl !== side) return;
      if (poolCount(S, side, r.t) <= 0) return;
      addUnit(S, side, r.t, true, r.area); msg[side].push(TYPENAME[r.t] + ' en ' + D.nodes[r.area].name);
    });
  });
  yield { k: 'info', side: 'ALL', title: 'Reemplazos gratuitos', text: 'Francia: ' + (msg.FR.join(', ') || 'ninguno') + '\nRusia: ' + (msg.RU.join(', ') || 'ninguno') };
  updateAllControl(S, true);
  // reemplazos adicionales (descartar cartas) y cartas nuevas — por bando
  for (var i = 0; i < 2; i++) {
    var side = ['FR', 'RU'][i];
    var r = yield { k: 'extraRepl', side: side, hand: S.hand[side].slice(), places: replacementPlaces(S, side), options: replacementOptions(S, side) };
    r = r || { discard: [], picks: [] };
    var places = r.discard.filter(function (id) { return S.hand[side].indexOf(id) >= 0; });
    for (var j = 0; j < places.length; j++) {
      var pk = r.picks[j]; if (!pk) continue;           // {types:['I','I'] | ['C'], where: area}
      var h = S.hand[side]; h.splice(h.indexOf(places[j]), 1); S.discard[side].push(places[j]);
      var tys = pk.types, okAll = true;
      var wh = pk.wheres || tys.map(function () { return pk.where; });
      var avail = {}; tys.forEach(function (t) { avail[t] = (avail[t] || 0) + 1; });
      for (var t in avail) if (poolCount(S, side, t) < avail[t]) okAll = false;
      var okShape = (tys.length === 2 && tys[0] === 'I' && tys[1] === 'I') || (tys.length === 1 && tys[0] !== 'I');
      var okWhere = wh.length === tys.length && wh.every(function (w) { return replacementPlaceOK(S, side, w); });
      if (!okAll || !okShape || !okWhere) { S.hand[side].push(places[j]); S.discard[side].pop(); continue; }
      tys.forEach(function (t, q) { addUnit(S, side, t, true, wh[q]); });
      logmsg(S, sideTag(side) + ' descarta carta y recibe ' + tys.map(function (t, q) { return t + ' en ' + D.nodes[wh[q]].name; }).join(' + '));
    }
    updateAllControl(S, true);
    // nuevas cartas
    S.draw[side] = S.draw[side].concat(S.discard[side]); S.discard[side] = [];
    var opts = (MONTH_OPT[side][S.month] || []).map(function (n) { return cardKey(side, n); });
    var inHand = opts.filter(function (id) { return S.hand[side].indexOf(id) >= 0; });
    var take = 2;
    if (inHand.length === 2) take = 3;
    else {
      var avail2 = opts.filter(function (id) { return S.draw[side].indexOf(id) >= 0 && S.hand[side].indexOf(id) < 0; });
      if (avail2.length) {
        var pick = avail2[0];
        if (avail2.length > 1) pick = yield { k: 'monthCard', side: side, options: avail2 };
        if (avail2.indexOf(pick) < 0) pick = avail2[0];
        takeFromDraw(S, side, pick); S.hand[side].push(pick);
        yield { k: 'info', side: side, title: 'Carta del mes', text: sideTag(side) + ' toma «' + cardInfo(pick).name + '» (#' + cardInfo(pick).n + ') a su mano.', card: pick, hideFrom: OTHER[side] };
      }
    }
    shuffle(S, S.draw[side]);
    for (var d = 0; d < take; d++) yield* drawCard(S, side);
  }
}
function replacementPlaces(S, side) { var o = []; for (var a = 0; a < N; a++) { try { if (replacementPlaceOK(S, side, a)) o.push(a); } catch (e) { } } return o; }
function replacementOptions(S, side) { var o = []; if (poolCount(S, side, 'I') >= 2) o.push(['I', 'I']); ['G', 'C', 'K', 'P', 'A'].forEach(function (t) { if (poolCount(S, side, t) >= 1 && (TOTALS[side][t] || 0) > 0) o.push([t]); }); return o; }
function replacementPlaceOK(S, side, a) {
  if (a === undefined || a === null || a < 0) return false;
  var n = D.nodes[a];
  var hasLeader = seniorLeader(S, a, side) !== null;
  var keyCity = n.keyCity && S.areas[a].ctrl === side;
  var depot = S.areas[a].depot === side && S.areas[a].ctrl === side;   // «friendly-controlled and in-supply key city or Depot Marker»
  if (!(hasLeader || keyCity || depot)) return false;
  return inSupply(S, side, a);
}

// ---------- Turno ----------
function initiativeSide(S) { return S.init.side; }
function realOrderCount(S, side) { return S.turnFlags.ops[side] + 2 + (S.turnFlags.extraOrders ? (S.turnFlags.extraOrders[side] || 0) : 0); }

function* turn(S) {
  S.turnFlags = { ops: { FR: 0, RU: 0 }, extraOrders: { FR: 0, RU: 0 }, freeOrders: { FR: [], RU: [] }, played: { FR: [], RU: [] }, resolved: {}, noForced: false, noPD: { FR: false, RU: false }, noForage: false, maxMove1: false, fm1: false };
  S.turnN = (S.turnN || 0) + 1;
  S.vpHist = S.vpHist || {}; S.vpHist[S.turnN] = (S.vp.side === 'FR' ? 1 : -1) * S.vp.n;
  if (S.turnN === 1 && (S.scn.special || []).indexOf('frLogistic') >= 0) { S.turnFlags.freeOrders.FR.push('PD', 'MA'); S.turnFlags.kovnoDepot = true; S.turnFlags.logisticPD = true; }
  // carry-over de efectos de la partida
  if (S.ev.noFMNext) { S.turnFlags.noForced = true; S.ev.noFMNext = false; if (S.ev.extremeNext) { S.turnFlags.extremeWeather = { exhaustMarch: true }; S.ev.extremeNext = false; } }
  if (S.ev.carry) { for (var key in S.ev.carry) S.turnFlags[key] = S.ev.carry[key]; S.ev.carry = null; }
  yield { k: 'info', side: 'ALL', title: MONTHNAME[S.month] + ' 1812 — Turno ' + S.turn, text: 'Inicia el turno ' + S.turn + ' de ' + MONTHNAME[S.month] + '.\nIniciativa: ' + SIDENAME[S.init.side] + ' ' + S.init.n + '. PV: ' + SIDENAME[S.vp.side] + ' ' + S.vp.n + '.' };
  // 1. Robar carta
  yield* drawCard(S, 'FR'); yield* drawCard(S, 'RU');
  if (S.over) return;
  // 2. Jugar carta para órdenes adicionales
  var plays = {};
  for (var i = 0; i < 2; i++) { var side = ['FR', 'RU'][i]; plays[side] = yield { k: 'opsCard', side: side, hand: S.hand[side].slice() }; }
  ['FR', 'RU'].forEach(function (side) {
    var c = plays[side]; var id = c && c.card;
    if (id && id !== 0 && S.hand[side].indexOf(id) >= 0 && !hasIcon(id, 'M')) {
      S.hand[side].splice(S.hand[side].indexOf(id), 1); S.turnFlags.ops[side] = cardInfo(id).ops || 0; S.turnFlags.played[side].push({ card: id, ops: true });
      S.discard[side].push(id);
    } else { S.turnFlags.ops[side] = 0; id = 0; }
    plays[side] = { card: id };
  });
  yield { k: 'info', side: 'ALL', title: 'Cartas de OPS reveladas', text: 'Francia: ' + (plays.FR.card ? cardInfo(plays.FR.card).name + ' (' + cardInfo(plays.FR.card).ops + ' OPS)' : 'Dummy (0)') + '\nRusia: ' + (plays.RU.card ? cardInfo(plays.RU.card).name + ' (' + cardInfo(plays.RU.card).ops + ' OPS)' : 'Dummy (0)') };
  // Eventos jugados junto con la carta de OPS: primero el no-iniciativa, luego el de iniciativa
  var order2 = [OTHER[S.init.side], S.init.side];
  for (var q = 0; q < 2; q++) {
    var sd = order2[q];
    var ev = yield { k: 'playEvents', side: sd, phase: 'ops', hand: S.hand[sd].slice(), opsCard: plays[sd].card };
    ev = ev || [];
    for (var e = 0; e < ev.length; e++) {
      var cid = ev[e]; if (S.hand[sd].indexOf(cid) < 0) continue;
      if (!canPlayEvent(S, sd, cid, 'ops')) continue;
      S.hand[sd].splice(S.hand[sd].indexOf(cid), 1);
      yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: sideTag(sd) + ' juega «' + cardInfo(cid).name + '» (#' + cardInfo(cid).n + '):\n' + cardInfo(cid).text, card: cid };
      yield* playEventCard(S, sd, cid, { phase: 'ops' });
      if (hasIcon(cid, 'rm')) S.removed[sd].push(cid); else S.discard[sd].push(cid);
    }
  }
  if (S.over) return;
  // 3. Selección de órdenes
  var sel = {};
  for (var i2 = 0; i2 < 2; i2++) {
    var s2 = ['FR', 'RU'][i2];
    var nOrd = Math.max(0, S.turnFlags.ops[s2] + 2 + S.turnFlags.extraOrders[s2]);
    var free = (s2 === 'FR' ? ['FG'] : ['CP']).concat(S.turnFlags.freeOrders[s2]);
    if (S.turnFlags.noForage && s2 === 'FR') free = free.filter(function (t) { return t !== 'FG'; });
    sel[s2] = yield { k: 'selectOrders', side: s2, n: nOrd, free: free, avail: JSON.parse(JSON.stringify(S.blocks[s2])), noForced: S.turnFlags.noForced, noForage: S.turnFlags.noForage && s2 === 'FR', noPD: S.turnFlags.noPD[s2] };
  }
  var hands = {};
  ['FR', 'RU'].forEach(function (sd) { hands[sd] = validateSelection(S, sd, sel[sd]); });
  S.orderHand = hands;
  // 4. Colocación de órdenes
  yield* placeOrders(S);
  // 5-.. Ejecución
  yield* executeAll(S);
  if (S.over) return;
  endOfTurn(S);
}
function validateSelection(S, side, sel) {
  var nOrd = Math.max(0, S.turnFlags.ops[side] + 2 + S.turnFlags.extraOrders[side]);
  var free = (side === 'FR' ? ['FG'] : ['CP']).concat(S.turnFlags.freeOrders[side]);
  if (S.turnFlags.noForage && side === 'FR') free = free.filter(function (t) { return t !== 'FG'; });
  var chosen = (sel || []).filter(function (t) { return S.blocks[side][t] !== undefined && t !== 'DM'; });
  if (S.turnFlags.noForced) chosen = chosen.filter(function (t) { return t !== 'FM'; });
  if (S.turnFlags.noForage && side === 'FR') chosen = chosen.filter(function (t) { return t !== 'FG'; });
  chosen = chosen.slice(0, nOrd);
  var all = free.concat(chosen), counts = {}, out = [];
  all.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; if (counts[t] <= S.blocks[side][t]) out.push(t); });
  for (var d = 0; d < 4; d++) out.push('DM');
  return out;
}
function* placeOrders(S) {
  var first = OTHER[S.init.side];
  var hands = S.orderHand;
  var turnOrder = [first, OTHER[first]];
  var total = { FR: hands.FR.length, RU: hands.RU.length };
  var pend = { FR: hands.FR.slice(), RU: hands.RU.slice() };
  var oid = 1; S.oidN = S.oidN || 1;
  // eventos "Place Orders" (FR8 Infighting, FR53 Persecución letárgica, RU42 Fricción de mando, ...) se declaran al inicio
  yield* resolveCommanders(S);
  yield* eventsAtStartOfPlacement(S);
  // Regla opcional: en verano, con Napoleón en suministro, Francia recibe una orden gratuita de Patrulla de caballería en el área de Napoleón
  if (S.rules.frCP && !S.winter && S.leaders.napoleon && S.leaders.napoleon.a >= 0 && inSupply(S, 'FR', S.leaders.napoleon.a)) {
    var na = S.leaders.napoleon.a;
    yield { k: 'info', side: 'ALL', title: 'Regla opcional: mando francés', text: 'Verano con Napoleón en suministro: Francia recibe 1 orden gratuita de Patrullas de caballería, colocada en ' + D.nodes[na].name + '.', area: na };
    S.areas[na].orders.push({ id: S.oidN++, side: 'FR', type: 'CP', done: false, free: true });
  }
  while (pend.FR.length || pend.RU.length) {
    for (var q = 0; q < 2; q++) {
      var side = turnOrder[q];
      if (!pend[side].length) continue;
      // si el otro ya no tiene, este coloca todas seguidas
      var areas = []; for (var a = 0; a < N; a++) if (cnt(S, a, side) > 0 && placementAllowed(S, side, a)) areas.push(a);
      var r = yield { k: 'placeOrder', side: side, pending: pend[side].slice(), areas: areas, first: first === side && pend.FR.length + pend.RU.length === total.FR + total.RU };
      var t = r && pend[side].indexOf(r.type) >= 0 ? r.type : pend[side][0];
      var areasT = areas;
      if (side === 'FR' && t === 'PD' && S.turnFlags.logisticPD) { areasT = areas.slice(); if (areasT.indexOf(area('Kovno')) < 0) areasT.push(area('Kovno')); }
      var ar = r && areasT.indexOf(r.area) >= 0 ? r.area : areas[0];
      if (ar === undefined) { pend[side].splice(pend[side].indexOf(t), 1); continue; }
      pend[side].splice(pend[side].indexOf(t), 1);
      var isFree = side === 'FR' && t === 'PD' && S.turnFlags.logisticPD; if (isFree) S.turnFlags.logisticPD = false;
      S.areas[ar].orders.push({ id: S.oidN++, side: side, type: t, done: false, free: isFree });
    }
  }
  yield* eventsAtEndOfPlacement(S);
}
function placementAllowed(S, side, a) {
  if (S.turnFlags.cmdFriction && S.turnFlags.cmdFriction.side === side && S.turnFlags.cmdFriction.area === a && !S.turnFlags.cmdFriction.paid) return S.hand[side].length > 0;
  return true;
}
function endOfTurn(S) {
  for (var a = 0; a < N; a++) { S.areas[a].orders = []; S.areas[a].ent = null; }   // «conexiones usadas por el enemigo para entrar» solo valen en el turno en que se usaron
  for (var id in S.units) { S.units[id].mv = 0; S.units[id].fm = 0; S.units[id].xf = 0; S.units[id].raid = 0; }
  S.turnFlags.endScen = false;
  // Santa Madre Rusia (RU11): el bando que controla la ciudad clave designada al final del turno desplaza 1 PV a su favor
  if (S.turnFlags.hmrRU != null) {
    var ctl = S.areas[S.turnFlags.hmrRU].ctrl; S.turnFlags.hmrRU = null;
    if (ctl === 'RU' || ctl === 'FR') { logmsg(S, 'Santa Madre Rusia: ' + SIDENAME[ctl] + ' controla la ciudad clave designada'); shiftVP(S, ctl, 1); }
  }
}
