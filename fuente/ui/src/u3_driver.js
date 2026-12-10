// ===== Driver: peticiones del motor ↔ interfaz humana / IA =====
var HUM = {};
function P(fn) { return new Promise(fn); }
function sideTxt(s) { return G.SIDENAME[s] || s; }
function msgBar(t) { var b = document.getElementById('msgbar'); b.textContent = t || ''; b.style.display = t ? 'block' : 'none'; }
function pickArea(options, text, color) {
  return P(function (res) { msgBar(text); setHighlight(options, function (a) { clearHighlight(); msgBar(''); res(a); }, color); if (options.length) focusArea(options[0]); });
}
HUM.info = function (r) {
  return P(function (res) {
    var b = el('div'); (r.text || '').split('\n').forEach(function (l) { b.appendChild(el('div', 'txt', l)); });
    if (r.card) { var im = el('img', 'cardbig'); im.src = cardSrc(r.card); b.appendChild(im); }
    if (r.attr) { b.appendChild(el('div', 'meta', 'Tabla de atrición (fila = tamaño modificado, columna = distancia al suministro):')); b.appendChild(attritionTableEl(r.attr.size, r.attr.col)); }
    if (r.area !== undefined && r.area !== null) focusArea(r.area);
    popup({ title: r.title || 'Aviso', body: b, noClose: true, width: 340, buttons: [{ label: 'OK', primary: true, cb: function () { res(true); } }] });
  });
};
HUM.patrolReveal = function (r) {
  return P(function (res) {
    var b = el('div'); (r.text || '').split('\n').forEach(function (l) { b.appendChild(el('div', 'txt', l)); });
    var S = UI.S;
    if (r.units) b.appendChild(el('div', 'meta', 'Unidades vistas: ' + (Array.isArray(r.units) ? r.units.map(function (x) { return typeof x === 'object' ? JSON.stringify(x) : x; }).join(', ') : JSON.stringify(r.units))));
    if (r.orders) b.appendChild(el('div', 'meta', 'Órdenes: ' + (Array.isArray(r.orders) ? r.orders.map(function (x) { return typeof x === 'object' ? (G.ORDER_NAME[x.type] || x.type) : (G.ORDER_NAME[x] || x); }).join(', ') : JSON.stringify(r.orders))));
    if (r.leaders && r.leaders.length) b.appendChild(el('div', 'meta', 'Líderes: ' + r.leaders.join(', ')));
    focusArea(r.area);
    popup({ title: r.title, body: b, noClose: true, width: 340, buttons: [{ label: 'OK', primary: true, cb: function () { res(true); } }] });
  });
};
HUM.roll = function (r) {
  return P(function (res) {
    var S = UI.S, b = el('div'), isW = r.die === 'W', side = r.die;
    b.insertBefore(el('div', 'txt', isW ? 'Dado de clima: la tabla muestra el modificador por cada resultado.' : 'Tabla de caras del dado de ' + sideTxt(side) + ' (valor aplicable ahora):'), b.firstChild);
    b.appendChild(diceTable(isW ? 'W' : side, S));
    var area = el('div', 'rollarea'); b.appendChild(area); b.appendChild(el('div', 'meta', 'Pulsa «Tirar el dado» para ver el resultado.'));
    var faces = DIEFACES[isW ? 'W' : side];
    if (r.area !== undefined && r.area !== null) focusArea(r.area);
    var p = popup({ title: r.title, body: b, noClose: true, width: 360, buttons: [{ id: 'go', label: '🎲 Tirar el dado', primary: true, close: false, cb: function (api) {
      api.go.disabled = true; area.innerHTML = '';
      area.appendChild(rollDie(faces, r.face, function () { (r.text || '').split('\n').forEach(function (l, i) { area.appendChild(el('div', i === 0 ? 'txt big' : 'txt', l)); }); var ok = el('button', 'btn prim', 'OK'); ok.addEventListener('click', function () { api.close(); res(true); }); area.appendChild(ok); }));
    } }] });
  });
};
HUM.battleTable = function (r) {
  return P(function (res) {
    var b = el('div'); (r.text || '').split('\n').forEach(function (l) { b.appendChild(el('div', 'txt', l)); });
    var vals = []; if (r.cv) ['FR', 'RU'].forEach(function (s) { if (r.cv[s]) vals.push(r.cv[s].total); });
    b.appendChild(battleTableEl(vals)); focusArea(r.area);
    popup({ title: r.title, body: b, noClose: true, width: 340, buttons: [{ label: 'OK', primary: true, cb: function () { res(true); } }] });
  });
};
HUM.startHand = function (r) {
  return P(function (res) { var units = r.choices.map(function (id) { return { card: id }; }); res(cardsPick({ title: 'Mano inicial (' + r.n + ' cartas)', text: r.info, cards: r.choices, min: 0, max: r.choices.length, multi: true })); });
};
function cardsPick(o) {
  return P(function (res) {
    var sel = {}, body = el('div'); if (o.text) body.appendChild(el('div', 'meta', o.text)); var row = el('div', 'crow'); body.appendChild(row); var cn = el('div', 'meta'); body.appendChild(cn); var pop;
    function ref() { row.innerHTML = ''; o.cards.forEach(function (id) { var d = cardEl(id, { label: sel[id] ? 'Quitar' : (o.label || 'Elegir'), btn: function () { if (sel[id]) delete sel[id]; else { if (o.max && Object.keys(sel).length >= o.max) { if (o.max === 1) sel = {}; else return; } sel[id] = 1; } ref(); } }); if (sel[id]) d.classList.add('sel'); row.appendChild(d); }); var n = Object.keys(sel).length; cn.textContent = 'Elegidas: ' + n + (o.max ? ' / ' + o.max : ''); if (pop && pop.ok) pop.ok.disabled = n < (o.min || 0); }
    var btns = [{ id: 'ok', label: o.okLabel || 'Confirmar', primary: true, cb: function () { res(Object.keys(sel)); } }]; (o.extra || []).forEach(function (b) { btns.push({ label: b.label, cb: function () { res(b.value); } }); });
    pop = popup({ title: o.title, body: body, buttons: btns, noClose: true, width: Math.min(420, window.innerWidth - 12) }); ref();
  });
}
HUM.startHand = function (r) { return cardsPick({ title: 'Mano inicial', text: r.info, cards: r.choices, min: 0, max: r.choices.length }); };
HUM.extraRepl = async function (r) {
  var out = { discard: [], picks: [] };
  if (!r.hand.length || !r.options.length || !r.places.length) return out;
  var S = UI.S, side = r.side, used = {};
  function left(t) { return G.poolCount(S, side, t) - (used[t] || 0); }
  var chosen = await cardsPick({ title: 'Reemplazos adicionales', text: 'Puedes descartar cualquier número de cartas de tu mano. Por cada carta descartada recibes 2 SP de infantería o 1 SP de otro tipo disponible, colocables con un líder en suministro, o en una ciudad clave amiga o depósito en suministro.', cards: r.hand, min: 0, max: r.hand.length, multi: true, okLabel: 'Descartar las elegidas', extra: [{ label: 'No descartar', value: [] }] });
  for (var i = 0; i < chosen.length; i++) {
    var opts = r.options.filter(function (o) { return o.length === 2 ? left('I') >= 2 : left(o[0]) >= 1; });
    if (!opts.length) break;
    var o = opts[0];
    if (opts.length > 1) o = await new Promise(function (res) {
      var b = el('div'); b.appendChild(el('div', 'meta', 'Carta descartada #' + (i + 1) + ': elige qué recibes.'));
      popup({ title: 'Elige los reemplazos', body: b, noClose: true, buttons: opts.map(function (op) { return { label: op.length === 2 ? '2 ' + G.TYPENAME.I : '1 ' + G.TYPENAME[op[0]], primary: op.length === 2, cb: function () { res(op); } }; }) });
    });
    var wh = [];
    for (var q = 0; q < o.length; q++) wh.push(await pickArea(r.places, 'Coloca ' + G.TYPENAME[o[q]] + ' (' + (q + 1) + '/' + o.length + ') con un líder, ciudad clave o depósito en suministro'));
    o.forEach(function (t) { used[t] = (used[t] || 0) + 1; });
    out.discard.push(chosen[i]); out.picks.push({ types: o.slice(), wheres: wh });
  }
  return out;
};
HUM.monthCard = function (r) { return cardsPick({ title: 'Elige la carta del mes', cards: r.options, min: 1, max: 1 }).then(function (a) { return a[0]; }); };
HUM.discardCard = function (r) { return cardsPick({ title: r.why || 'Descarta una carta', cards: r.options, min: 1, max: 1 }).then(function (a) { return a[0]; }); };
HUM.opsCard = function (r) {
  var S = UI.S, ok = r.hand.filter(function (id) { return !G.hasIcon(id, 'M') && G.cardInfo(id).ops > 0; });
  return cardsPick({ title: 'Elige tu carta de OPS (turno ' + S.turn + ')', text: 'Su valor de OPS son las órdenes extra. También puedes jugar el Dummy (0 órdenes).', cards: ok, min: 0, max: 1, label: 'Jugar OPS', extra: [], okLabel: 'Confirmar (sin elegir = Dummy)' }).then(function (a) { return { card: a[0] || 0 }; });
};
HUM.playEvents = function (r) {
  var S = UI.S, cards = r.hand.filter(function (id) { if (r.phase === 'ops') return CARDX(id) && canOps(id, r.side); return true; });
  if (!cards.length) return Promise.resolve([]);
  var title = r.phase === 'ops' ? 'Evento junto a la carta de OPS' : (r.phase.indexOf('resp') === 0 ? 'Reacción (carta de respuesta)' : 'Evento: ' + r.phase);
  return cardsPick({ title: title, text: 'Puedes jugar una carta de evento ahora o pasar.', cards: cards, min: 0, max: r.phase === 'ops' ? 2 : 1, label: 'Jugar', okLabel: 'Confirmar (sin elegir = no jugar)' }).then(function (a) { return a; });
};
function CARDX(id) { return !!G.CARD[id]; }
function canOps(id, side) { var c = G.CARD[id]; try { return !!(c && !c.must && c.m && c.m.indexOf('ops') >= 0 && c.can(UI.S, side)); } catch (e) { return false; } }
HUM.battleCards = function (r) {
  var opts = r.options.filter(function (x) { return x !== 0; });
  return cardsPick({ title: 'Cartas de batalla (máx. ' + r.max + ')', text: 'Juega cartas de batalla o el Comodín como farol. Sin elegir = ninguna.', cards: opts, min: 0, max: r.max, label: 'Jugar', extra: [{ label: 'Farol (Dummy)', value: ['__dummy'] }] }).then(function (a) { if (a[0] === '__dummy') return [0]; return a; });
};
HUM.whoFirst = function (r) {
  return P(function (res) { popup({ title: 'Orden de resolución', body: 'Paso ' + (G.ORDER_NAME[r.step] || r.step) + '. Como jugador con la Iniciativa decides quién resuelve primero.', noClose: true, buttons: [{ label: 'Yo primero', primary: true, cb: function () { res(r.side); } }, { label: 'El rival primero', cb: function () { res(G.OTHER[r.side]); } }] }); });
};
HUM.choose2 = function (r) {
  return P(function (res) { popup({ title: 'Decisión', body: r.why, noClose: true, buttons: r.options.map(function (o, i) { return { label: (r.leaders && G.D.leaders[o] ? G.D.leaders[o].name : String(o)), primary: i === 0, cb: function () { res(o); } }; }) }); });
};
HUM.selectOrders = function (r) {
  return P(function (res) {
    var S = UI.S, side = r.side, cnt = {}, tot = 0, b = el('div');
    b.appendChild(el('div', 'meta', 'Elige ' + r.n + ' órdenes además de las gratuitas (' + (r.free || []).map(function (t) { return G.ORDER_NAME[t] || t; }).join(', ') + '). Disponibles según tus bloques.'));
    var grid = el('div', 'ogrid'); b.appendChild(grid); var info = el('div', 'meta'); b.appendChild(info); var pop;
    var order = ['FM', 'CP', 'MA', 'EV', 'DF', 'RA', 'CR', 'PD', 'FG'];
    function ref() { tot = 0; Object.keys(cnt).forEach(function (k) { tot += cnt[k]; }); grid.innerHTML = '';
      order.forEach(function (t) { var av = r.avail[t]; if (!av) return; if (t === 'FM' && r.noForced) return; if (t === 'FG' && r.noForage) return; if (t === 'PD' && r.noPD) return;
        var c = el('div', 'ocell'); c.appendChild(imgEl(OKEY[side][t], 'oimg')); c.appendChild(el('div', 'small', G.ORDER_NAME[t] + ' (' + av + ')'));
        var row = el('div', 'orow'); var mi = el('button', 'btn small', '−'), pl = el('button', 'btn small', '+'); var nn = el('span', 'onum', String(cnt[t] || 0));
        mi.addEventListener('click', function () { if (cnt[t]) { cnt[t]--; ref(); } }); pl.addEventListener('click', function () { if (tot < r.n && (cnt[t] || 0) < av) { cnt[t] = (cnt[t] || 0) + 1; ref(); } });
        row.appendChild(mi); row.appendChild(nn); row.appendChild(pl); c.appendChild(row); grid.appendChild(c); });
      info.textContent = 'Elegidas ' + tot + ' / ' + r.n; if (pop && pop.ok) pop.ok.disabled = tot < r.n; }
    pop = popup({ title: 'Selección de órdenes', body: b, noClose: true, width: Math.min(420, window.innerWidth - 12), buttons: [{ id: 'ok', label: 'Confirmar', primary: true, cb: function () { var out = []; Object.keys(cnt).forEach(function (t) { for (var i = 0; i < cnt[t]; i++) out.push(t); }); res(out); } }] }); ref();
    // si no hay suficientes bloques distintos, permitir confirmar con menos
    var possible = 0; order.forEach(function (t) { if (r.avail[t] && !(t === 'FM' && r.noForced) && !(t === 'FG' && r.noForage) && !(t === 'PD' && r.noPD)) possible += r.avail[t]; });
    if (possible < r.n) { r.n = possible; ref(); }
  });
};
HUM.placeOrder = function (r) {
  return P(function (res) {
    var S = UI.S, side = r.side, types = r.pending.filter(function (t, i, a) { return a.indexOf(t) === i && t !== 'DM'; }), dm = r.pending.indexOf('DM') >= 0;
    var all = types.slice(); if (dm) all.push('DM');
    var b = el('div'); b.appendChild(el('div', 'meta', 'Coloca una orden (quedan ' + r.pending.length + '). Elige el tipo y luego toca un área con tus tropas.'));
    var row = el('div', 'orow2'); b.appendChild(row); var chosen = null, pop;
    all.forEach(function (t) { var c = el('div', 'ocell sel0'); c.appendChild(imgEl(OKEY[side][t], 'oimg')); c.appendChild(el('div', 'small', t === 'DM' ? 'Dummy' : G.ORDER_NAME[t])); var cb = el('button', 'btn small', 'Elegir'); c.appendChild(cb);
      cb.addEventListener('click', function () { chosen = t; pop.close(); msgBar('Toca el área destino de la orden ' + (t === 'DM' ? 'Dummy' : G.ORDER_NAME[t])); setHighlight(r.areas, function (a) { clearHighlight(); msgBar(''); res({ type: t === 'DM' ? 'DM' : t, area: a }); }); });
      row.appendChild(c); });
    pop = popup({ title: 'Colocar órdenes', body: b, noClose: true, width: Math.min(420, window.innerWidth - 12) });
  });
};
HUM.chooseOrder = function (r) {
  return P(function (res) {
    var areas = r.options.map(function (o) { return o.area; }).filter(function (a, i, ar) { return ar.indexOf(a) === i; });
    msgBar('Elige la orden «' + (G.ORDER_NAME[r.type] || r.type) + '» a resolver ahora');
    setHighlight(areas, function (a) { clearHighlight(); msgBar(''); var opts = r.options.filter(function (o) { return o.area === a; }); res(opts[0]); });
    if (areas.length === 1) { }
  });
};
HUM.patrolTarget = function (r) { return pickArea(r.options, 'Patrulla: elige el área adyacente a examinar'); };
HUM.raidTarget = function (r) { return pickArea(r.options, 'Incursión cosaca: elige el área objetivo'); };
HUM.chooseBattle = function (r) { return pickArea(r.options, 'Empate de prioridad: elige qué batalla se resuelve primero'); };
HUM.chooseArea = function (r) { return pickArea(r.options, r.why || 'Elige un área'); };
HUM.chooseAreas = function (r) {
  return P(function (res) { var sel = []; msgBar((r.why || 'Elige áreas') + ' (toca para marcar, máx. ' + (r.max || 1) + ')'); var pop;
    function show() { setHighlight(r.options.filter(function (a) { return sel.indexOf(a) < 0; }), function (a) { if (sel.length < (r.max || 1)) sel.push(a); show(); }); drawPath(sel.length > 1 ? sel : [], 0x66ccff); pop.body.textContent = 'Elegidas: ' + sel.map(function (a) { return D.nodes[a].name; }).join(', '); }
    pop = popup({ title: 'Elegir áreas', body: '', noClose: true, width: 320, buttons: [{ label: 'Confirmar', primary: true, cb: function () { clearHighlight(); clearPath(); msgBar(''); res(sel); } }, { label: 'Deshacer', close: false, cb: function () { sel.pop(); show(); } }] }); show(); });
};
HUM.removeFrOrder = function (r) { return pickArea(r.options.map(function (o) { return o.area; }), 'Retira una orden francesa oculta').then(function (a) { return r.options.filter(function (o) { return o.area === a; })[0]; }); };
function unitList(S, ids) { return ids.map(function (id) { return S.units[id]; }).filter(Boolean); }
HUM.rally = function (r) {
  return P(function (res) { var S = UI.S; focusArea(r.area); pickPieces({ title: 'Reagrupar en ' + D.nodes[r.area].name, text: 'Elige el SP agotado a reagrupar' + (r.two ? ' (puedes elegir hasta 2 de infantería, o más con Kutuzov)' : ''), units: unitList(S, r.options), min: 1, max: r.two ? 3 : 1, noClose: true, done: res }); });
};
HUM.assignLosses = function (r) {
  return P(function (res) { var S = UI.S; focusArea(r.area); pickPieces({ title: 'Asignar pérdidas (' + r.n + ')', text: 'Elige los SP frescos en orden: 1º agotado, 2º eliminado, 3º agotado… Mín. caballería: ' + r.mustCav + (r.firstCav ? ' (el primero debe ser caballería)' : ''), units: unitList(S, r.fresh), min: r.n, max: r.n, noClose: true, done: function (ids) { res(ids); } }); });
};
HUM.pursuitLoss = function (r) { return P(function (res) { var S = UI.S; pickPieces({ title: 'Persecución: elimina ' + r.n + ' SP', units: unitList(S, r.options), min: r.n, max: r.n, noClose: true, done: res }); }); };
HUM.retreatExhaust = function (r) { return P(function (res) { var S = UI.S; focusArea(r.area); pickPieces({ title: (r.why ? 'Retirada: agota ' : 'Sin ruta de retirada: agota ') + r.n + ' SP frescos', text: r.why, units: unitList(S, r.options), min: r.n, max: r.n, noClose: true, done: res }); }); };
HUM.chooseUnit = function (r) { return P(function (res) { var S = UI.S; pickPieces({ title: r.why || 'Elige una unidad', units: unitList(S, r.options), min: 1, max: 1, noClose: true, done: function (a) { res(a[0]); } }); }); };
HUM.attLoss = function (r) {
  return P(function (res) { var S = UI.S; focusArea(r.area); var us = unitList(S, r.fresh.concat(r.exhausted || []));
    pickPieces({ title: 'Pérdidas de atrición (' + r.L + ')', text: 'Cada pérdida agota 1 SP fresco o elimina 2 agotados. Elige los SP afectados. Caballería mínima: ' + r.cavNeeded, units: us, min: 1, max: r.L, noClose: true, done: function (ids) { res(ids.map(function (id) { return { x: id }; })); } }); });
};
HUM.removeDepots = function (r) {
  return P(function (res) { var sel = []; var b = el('div', 'meta', 'Puedes retirar depósitos propios antes de la atrición (opcional).'); var row = el('div', 'prow'); r.options.forEach(function (a) { var c = el('div', 'piece'); c.appendChild(el('div', 'plab', D.nodes[a].name)); var bt = el('button', 'btn small', 'Retirar'); bt.addEventListener('click', function () { var i = sel.indexOf(a); if (i < 0) { sel.push(a); bt.textContent = 'Quitar'; c.classList.add('sel'); } else { sel.splice(i, 1); bt.textContent = 'Retirar'; c.classList.remove('sel'); } }); c.appendChild(bt); row.appendChild(c); });
    var w = el('div'); w.appendChild(b); w.appendChild(row); popup({ title: 'Depósitos', body: w, noClose: true, buttons: [{ label: 'Confirmar', primary: true, cb: function () { res(sel); } }] }); });
};
HUM.retreat = function (r) {
  return P(function (res) { focusArea(r.area); msgBar('Retirada: elige el área de destino'); setHighlight(r.options, function (a) { clearHighlight(); msgBar(''); res({ groups: [{ dest: a, units: r.units, leaders: r.leaders }] }); }); });
};
HUM.evadeForce = function (r) {
  return P(function (res) { var S = UI.S; focusArea(r.area); var us = unitList(S, r.avail), lds = G.leadersIn(S, r.area, r.side);
    var items = us.concat(lds.map(function (l) { return { leader: l }; }));
    pickPieces({ title: 'Evadir desde ' + D.nodes[r.area].name, text: 'Elige la fuerza que evade (hasta 4 SP sin líder).', units: items, min: 1, preselect: us.slice(0, 4).map(function (u) { return u.id; }), noClose: true, okLabel: 'Elegir destino', done: function (ids) {
      var units = ids.filter(function (x) { return typeof x === 'number'; }), leaders = ids.filter(function (x) { return typeof x === 'string'; });
      msgBar('Elige el área de destino de la evasión'); setHighlight(r.options, function (a) { clearHighlight(); msgBar(''); res({ units: units, leaders: leaders, dest: a }); }); } }); });
};
HUM.leaderAbility = function (r) {
  return P(function (res) { var L = D.leaders[r.leader]; var b = el('div'); b.appendChild(el('div', 'txt', L.name + ': habilidad disponible (paso ' + r.step + ').'));
    var btns = r.options.map(function (o, i) { var t = o.kind === 'place' ? 'Descartar carta y colocar ' + G.ORDER_NAME[o.to] : 'Cambiar ' + G.ORDER_NAME[o.from] + ' → ' + G.ORDER_NAME[o.to]; return { label: t + ' (' + D.nodes[o.area].name + ')', cb: function () { if (o.kind === 'place' && r.hand.length) { cardsPick({ title: 'Carta a descartar', cards: r.hand, min: 1, max: 1 }).then(function (a) { res({ index: i, discard: a[0] }); }); } else res({ index: i }); } }; });
    btns.push({ label: 'No usar', primary: true, cb: function () { res(null); } });
    popup({ title: 'Habilidad de líder', body: b, noClose: true, buttons: btns }); });
};
function pickOne(units, title, text) { return P(function (res) { pickPieces({ title: title, text: text, units: units, min: 1, max: 1, noClose: true, extra: [{ label: 'Ninguno', cb: function () { res(null); } }], done: function (a) { res(a[0]); } }); }); }
function yesNo(title, text) { return P(function (res) { popup({ title: title, body: text, noClose: true, buttons: [{ label: 'Sí', primary: true, cb: function () { res(true); } }, { label: 'No', cb: function () { res(false); } }] }); }); }
function orderTypePick(side, types, text) { return P(function (res) { var b = el('div'); b.appendChild(el('div', 'meta', text)); var row = el('div', 'orow2'); b.appendChild(row); var pop; types.forEach(function (t) { var c = el('div', 'ocell'); c.appendChild(imgEl(OKEY[side][t], 'oimg')); c.appendChild(el('div', 'small', G.ORDER_NAME[t])); var bt = el('button', 'btn small', 'Elegir'); bt.addEventListener('click', function () { pop.close(); res(t); }); c.appendChild(bt); row.appendChild(c); }); pop = popup({ title: 'Tipo de orden', body: b, noClose: true, width: Math.min(420, window.innerWidth - 12) }); }); }
HUM.goodLeadership = async function (r) {
  var S = UI.S, out = {};
  if (await yesNo('Buen liderazgo', '¿Colocar o cambiar una orden en un área ocupada por Francia?')) {
    var areas = []; for (var a = 0; a < NN; a++) if (G.cnt(S, a, 'FR') > 0 && G.cnt(S, a, 'RU') === 0) areas.push(a);
    var types = Object.keys(S.blocks.FR).filter(function (t) { return t !== 'DM'; });
    var t = await orderTypePick('FR', types, 'Elige el tipo de orden');
    var ar = await pickArea(areas, 'Elige el área ocupada por Francia');
    out.place = { area: ar, type: t };
    var existing = S.areas[ar].orders.filter(function (o) { return o.side === 'FR' && !o.done; });
    if (existing.length && await yesNo('Buen liderazgo', '¿Cambiar una orden existente en esta área en lugar de colocar una nueva?')) { out.change = { area: ar, id: existing[0].id }; }
  }
  if (await yesNo('Buen liderazgo', '¿Mover un líder a cualquier área?')) {
    var lds = Object.keys(S.leaders).filter(function (l) { return S.leaders[l].side === 'FR' && S.leaders[l].a >= 0; });
    var l = await pickOne(lds.map(function (x) { return { leader: x }; }), 'Elige el líder', '');
    if (l) { var all = []; for (var q = 0; q < NN; q++) all.push(q); var dest = await pickArea(all, 'Elige el área destino del líder'); out.leader = { id: l, area: dest }; }
  }
  return out;
};
HUM.newPosting = async function (r) {
  var S = UI.S, out = [];
  while (await yesNo('Nuevo destino', '¿Reasignar otro líder ruso (en suministro) a otra área con SP rusos?')) {
    var lds = Object.keys(S.leaders).filter(function (l) { return S.leaders[l].side === 'RU' && S.leaders[l].a >= 0 && out.every(function (x) { return x.leader !== l; }); });
    if (!lds.length) break; var l = await pickOne(lds.map(function (x) { return { leader: x }; }), 'Elige el líder', ''); if (!l) break;
    var areas = []; for (var a = 0; a < NN; a++) if (G.cnt(S, a, 'RU') > 0 && G.inSupply(S, 'RU', a)) areas.push(a);
    var dest = await pickArea(areas, 'Elige el área destino'); out.push({ leader: l, area: dest });
  }
  return out;
};
HUM.garrison = async function (r) {
  var S = UI.S; if (!(await yesNo('Garrison', '¿Mover hasta 5 SP rusos sin líder (en suministro) a un área con un líder ruso?'))) return null;
  var tos = []; for (var a = 0; a < NN; a++) if (G.seniorLeader(S, a, 'RU') && G.inSupply(S, 'RU', a)) tos.push(a);
  if (!tos.length) return null; var to = await pickArea(tos, 'Elige el área destino con líder ruso'); var picked = [];
  while (picked.length < 5) {
    var from = []; for (var q = 0; q < NN; q++) if (G.cnt(S, q, 'RU') > 0 && !G.leadersIn(S, q, 'RU').length && G.inSupply(S, 'RU', q) && q !== to) from.push(q);
    if (!from.length) break; var fa = await new Promise(function (res) { msgBar('Toca un área de origen (o pulsa Terminar)'); setHighlight(from, function (x) { clearHighlight(); msgBar(''); res(x); }); var tp = popup({ title: 'Garrison', body: 'Elegidos: ' + picked.length + ' / 5', noClose: true, buttons: [{ label: 'Terminar', primary: true, cb: function () { clearHighlight(); msgBar(''); res(-1); } }] }); });
    if (fa < 0) break; var us = unitsOf(S, fa, 'RU').filter(function (u) { return picked.indexOf(u.id) < 0; });
    var ids = await new Promise(function (res) { pickPieces({ title: 'Elige SP en ' + D.nodes[fa].name, units: us, min: 0, max: 5 - picked.length, noClose: true, done: res }); }); picked = picked.concat(ids);
  }
  return picked.length ? { units: picked, to: to } : null;
};
HUM.end = function (r) { return HUM.info({ title: 'Fin de la partida', text: r.text || 'La partida ha terminado.' }); };

// ----- Movimiento de fuerzas -----
HUM.moveForce = function (r) {
  return P(function (res) {
    var S = UI.S, side = r.side, a0 = r.area; focusArea(a0);
    var units = unitList(S, r.avail), lds = G.leadersIn(S, a0, side).filter(function (l) { return !S.leaders[l].mv; });
    var items = units.map(function (u) { return u; }).concat(lds.map(function (l) { return { leader: l }; }));
    var sel = {}; var path = []; var pop, info = el('div', 'meta'), stepMode = false;
    var body = el('div'); var head = el('div', 'meta', (r.forced ? 'Marcha forzada' : 'Marcha') + ' desde ' + D.nodes[a0].name + (r.enemyHere ? ' — fijado por ' + r.enemyHere + ' SP enemigos' : '') + '. 1) elige piezas 2) toca las áreas de la ruta.' + (r.must ? ' La orden debe ejecutarse con al menos 1 SP si es posible.' : '')); body.appendChild(head);
    var row = el('div', 'prow'); body.appendChild(row); body.appendChild(info);
    function selUnits() { return Object.keys(sel).filter(function (k) { return !isNaN(+k); }).map(Number); }
    function selLeaders() { return Object.keys(sel).filter(function (k) { return isNaN(+k); }); }
    function refPieces() { row.innerHTML = ''; items.forEach(function (u) { var id = u.leader || u.id; var pe = pieceEl(u, { sel: !!sel[id], btn: function () { if (sel[id]) delete sel[id]; else sel[id] = 1; path = []; clearPath(); refPieces(); refPath(); } }); if (sel[id]) pe.classList.add('sel'); row.appendChild(pe); }); }
    function nextOptions() {
      var cur = path.length ? path[path.length - 1] : a0, out = [];
      if (!selUnits().length) return out;
      var act = { units: selUnits(), leaders: selLeaders(), path: null };
      var sp = G.forceSpeed(S, selUnits().map(function (i) { return S.units[i]; }), r.forced);
      if (path.length >= sp) return out;
      G.ADJ[cur].forEach(function (c) { var t = c.to; if (G.isOffmapFor(t, side)) return; if (path.indexOf(t) >= 0 || t === a0) return; if (path.length && G.cnt(S, cur, G.OTHER[side]) > 0 && false) return; act.path = path.concat([t]); var chk = G.checkMove(S, side, a0, act, r.forced); if (chk.ok || chk.partial !== false) out.push(t); });
      // filtra tramos claramente ilegales: se vuelve a validar en Confirmar; aquí solo evitamos salir por conexión del enemigo y pasar tras entrar en área enemiga
      if (path.length && G.cnt(S, cur, G.OTHER[side]) > 0) return [];
      return out;
    }
    function refPath() {
      var act = { units: selUnits(), leaders: selLeaders(), path: path.slice() }, ok = path.length && G.checkMove(S, side, a0, act, r.forced);
      drawPath([a0].concat(path)); var sp = selUnits().length ? G.forceSpeed(S, selUnits().map(function (i) { return S.units[i]; }), r.forced) : 0;
      info.style.color = (path.length && !ok.ok) ? '#ff8a80' : ''; info.textContent = 'Piezas: ' + (selUnits().length + selLeaders().length) + ' · Velocidad ' + sp + ' · Ruta: ' + ([a0].concat(path).map(function (a) { return D.nodes[a].name; }).join(' → ')) + (path.length && !ok.ok ? ' — ' + (ok.why || 'movimiento no válido') : '');
      if (pop && pop.ok) pop.ok.disabled = !(path.length && ok && ok.ok);
      var opts = nextOptions(); setHighlight(opts, function (t) { path.push(t); refPath(); }, 0x66ff99);
    }
    var allBtn = { label: 'Todos', close: false, cb: function () { items.forEach(function (u) { sel[u.leader || u.id] = 1; }); path = []; clearPath(); refPieces(); refPath(); } };
    var undo = { label: 'Deshacer paso', close: false, cb: function () { path.pop(); refPath(); } };
    var skip = { label: 'No mover', cb: function () { clearHighlight(); clearPath(); res(null); } }; if (r.must) skip = null;
    var ok = { id: 'ok', label: 'Confirmar movimiento', primary: true, cb: function () { clearHighlight(); clearPath(); res({ units: selUnits(), leaders: selLeaders(), path: path.slice() }); } };
    pop = popup({ title: 'Mover fuerza', body: body, noClose: true, width: Math.min(400, window.innerWidth - 12), buttons: [ok, allBtn, undo].concat(skip ? [skip] : []) });
    refPieces(); refPath();
  });
};

// ----- Bucle principal asíncrono -----
var ACK = { info: 1, roll: 1, end: 1, patrolReveal: 1, battleTable: 1 };   // peticiones de simple aviso (no son decisiones)
var UNDO = { undo: true };
function cloneJ(x) { return x === undefined ? null : JSON.parse(JSON.stringify(x)); }
function snapState(S) { return JSON.parse(JSON.stringify(S, function (k, v) { return k === 'log' ? undefined : v; })); }
function nmA(a) { return (a !== undefined && a !== null && D.nodes[a]) ? D.nodes[a].name : ''; }
// Describe una acción visible de la IA: texto + áreas a enfocar
function describeAI(req, ans, S) {
  var who = sideTxt(req.side), k = req.k;
  if (k === 'chooseOrder' && ans && ans.area !== undefined) return { text: who + ' ejecuta ' + (G.ORDER_NAME[req.type] || req.type) + ' en ' + nmA(ans.area), focus: [ans.area] };
  if (k === 'moveForce' && ans && ans.path && ans.path.length) { var dest = ans.path[ans.path.length - 1], n = (ans.units || []).length; return { text: who + ' mueve ' + n + ' SP' + ((ans.leaders || []).length ? ' con líder' : '') + ' de ' + nmA(req.area) + ' a ' + nmA(dest), focus: [req.area, dest], path: [req.area].concat(ans.path) }; }
  if ((k === 'raidTarget' || k === 'patrolTarget') && typeof ans === 'number') return { text: who + (k === 'raidTarget' ? ' hace una incursión cosaca hacia ' : ' envía una patrulla de caballería a ') + nmA(ans), focus: [req.area, ans] };
  if (k === 'playEvents' && ans && ans.length) return { text: who + ' juega una carta de evento', focus: [] };
  if (k === 'monthCard') return null;
  if (k === 'removeDepots' && ans && ans.length) return { text: who + ' retira ' + ans.length + ' depósito(s)', focus: ans.slice(0, 1) };
  if ((k === 'retreat' || k === 'evadeForce' || k === 'rally' || k === 'assignLosses' || k === 'attLoss' || k === 'pursuitLoss' || k === 'retreatExhaust') && typeof req.area === 'number') {
    var tx = { retreat: ' decide la retirada en ', evadeForce: ' evade desde ', rally: ' reagrupa en ', assignLosses: ' asigna pérdidas en ', attLoss: ' asigna pérdidas de atrición en ', pursuitLoss: ' asigna pérdidas de persecución en ', retreatExhaust: ' agota SP en retirada en ' }[k];
    return { text: who + tx + nmA(req.area), focus: [req.area] };
  }
  if (k === 'chooseArea' && typeof ans === 'number') return { text: who + ' elige ' + nmA(ans), focus: [ans] };
  if ((k === 'goodLeadership' || k === 'garrison' || k === 'newPosting') ) return { text: who + ' usa una carta de evento (' + k + ')', focus: [] };
  if (k === 'leaderAbility' && ans) return { text: who + ' usa la habilidad de un líder', focus: [] };
  return null;
}
function aiCaption(t) { var c = document.getElementById('aicap'); if (!c) return; c.firstChild.textContent = t || ''; c.style.display = t ? 'flex' : 'none'; }
function sleepMs(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
// Muestra un paso de la IA: la cámara viaja a la zona y se ve el resultado (a velocidad x1 o x1/2)
async function aiShow(step, S) {
  if (UI.skipAI) return;
  var k = UI.aiSpeed === 0.5 ? 2 : 1;
  aiCaption(step.text);
  var f = step.focus || [];
  try { setHighlight(f.length ? f : null, null, 0xff4040); if (step.path) drawPath(step.path, 0xff4040); else clearPath(); } catch (e) { }
  for (var i = 0; i < f.length; i++) { focusArea(f[i]); await sleepMs((f.length > 1 ? 450 : 800) * k); if (UI.skipAI) break; }
  if (!f.length) await sleepMs(700 * k);
  aiCaption('');
}
function undoCandidates() {
  var out = [], pi = UI.pendingIdx; if (pi === undefined || pi === null || !UI.hist[pi]) return out;
  for (var i = 0; i < pi; i++) { var e = UI.hist[i]; if (e.human && !ACK[e.k] && e.side === UI.human && e.turnKey === UI.hist[pi].turnKey) out.push(i); }
  return out;
}
function updateUndoBtn() { var b = document.getElementById('bUndo'); if (!b) return; var n = (UI.awaitingHuman && !(UI.meta && UI.meta.net)) ? undoCandidates().length : 0; b.disabled = n === 0; b.querySelector('small').textContent = 'Deshacer' + (n ? ' (' + n + ')' : ''); }
function doUndo() {
  if (!UI.awaitingHuman) return; var c = undoCandidates(); if (!c.length) return;
  var t = c[c.length - 1];
  popups.slice().forEach(function (p) { try { p.close(); } catch (e) { } });
  try { clearHighlight(); } catch (e) { } msgBar('');
  UI.undoTarget = t; if (UI.undoResolve) UI.undoResolve(UNDO);
}
// Reconstruye la partida hasta la petición t reproduciendo las respuestas guardadas; después reinicia el azar
function rebuildTo(t) {
  var m = UI.meta, S2 = G.newState(m.scn, { seed: m.seed, rules: m.rules }); G.setCur(S2); var g2 = G.game(S2), a2, rr;
  for (var i = 0; i < t; i++) { rr = g2.next(a2); if (rr.done || rr.value.k !== UI.hist[i].k) return null; a2 = cloneJ(UI.hist[i].ans); }
  rr = g2.next(a2); if (rr.done || rr.value.k !== UI.hist[t].k) return null;
  S2.seed = (Math.floor(Math.random() * 2147483647) ^ Date.now()) | 0;   // el azar posterior a este punto será distinto
  return { S: S2, gen: g2, req: rr.value };
}
async function runHuman(S0, agent, meta) {
  UI.meta = meta; UI.hist = []; UI.rec = { cur: [], last: [], key: null, curPre: null, lastPre: null }; UI.skipAI = false; UI.awaitingHuman = false; UI.pendingIdx = null;
  var S = S0; G.setCur(S); var gen = G.game(S), ans, step = 0, pendStep = null, preReq = null, lastAI = false;
  if (meta.resume) {
    var R = meta.resume, S2 = G.newState(meta.scn, { seed: meta.seed, rules: meta.rules }); G.setCur(S2); var g2 = G.game(S2), a2, rr;
    for (var ii = 0; ii < R.hist.length; ii++) { rr = g2.next(a2); if (rr.done) break; a2 = cloneJ(R.hist[ii].ans); }
    rr = g2.next(a2); if (!rr.done) { S = S2; UI.S = S2; gen = g2; preReq = rr.value; UI.hist = R.hist.map(function (e) { return { k: e.k, side: e.side, human: e.human, logLen: 0, turnKey: e.turnKey, ans: e.ans }; }); }
    UI.sigs = {};
  }
  while (true) {
    var r;
    if (preReq) { r = { value: preReq, done: false }; preReq = null; } else r = gen.next(ans);
    if (r.done) break; var req = r.value; UI.S = S; refreshTokens(S); updateHud(S);
    if (pendStep) { pendStep.snap = snapState(S); pendStep.hi = UI.hist.length; UI.rec.cur.push(pendStep); if (!pendStep.quiet) await aiShow(pendStep, S); pendStep = null; }
    var key = S.month + '-' + S.turn;
    if (key !== UI.rec.key) { if (UI.rec.cur.length) { UI.rec.last = UI.rec.cur; UI.rec.lastPre = UI.rec.curPre; } UI.rec.cur = []; UI.rec.curPre = null; UI.rec.key = key; }
    var side = req.side, human = (side === UI.human) || (side === 'ALL') || !!meta.local2, remote = !!meta.net && side !== 'ALL' && side !== UI.human;
    if (meta.local2 && side !== 'ALL' && side !== UI.human && !ACK[req.k]) { await switchSide(side, S); }
    if (remote) human = false;
    var entry = { k: req.k, side: side, human: human, logLen: agent.log.length, turnKey: key, ans: null };
    UI.hist.push(entry);
    if (req.k === 'info' && lastAI && side === 'ALL') { pendStep = { text: (req.title || 'Aviso') + ': ' + String(req.text || '').split('\n')[0], focus: (req.area !== undefined && req.area !== null) ? [req.area] : [], quiet: true }; }
    if (human) {
      UI.pendingIdx = UI.hist.length - 1; UI.awaitingHuman = true; showHint(req); if (!ACK[req.k]) saveGame(S); if (!ACK[req.k]) { try { clearPath(); } catch (e) { } } UI.skipAI = false; aiCaption(''); updateUndoBtn();
      var h = HUM[req.k], undoP = new Promise(function (res) { UI.undoResolve = res; });
      var res = await Promise.race([h ? h(req) : Promise.resolve(agentFallback(S, req)), undoP]);
      UI.awaitingHuman = false; UI.undoResolve = null; updateUndoBtn();
      if (res === UNDO) {
        var rb = rebuildTo(UI.undoTarget);
        if (rb) {
          var t = UI.undoTarget; agent.log.length = UI.hist[t].logLen; UI.hist.length = t;
          UI.rec.cur = UI.rec.cur.filter(function (x) { return x.hi < t; });
          S = rb.S; gen = rb.gen; preReq = rb.req; ans = undefined; UI.sigs = {}; UI.S = S; refreshTokens(S); updateHud(S);
          msgBar('Acción deshecha: el azar posterior se vuelve a tirar.'); setTimeout(function () { msgBar(''); }, 2500);
          continue;
        }
        msgBar('No se pudo deshacer.'); setTimeout(function () { msgBar(''); }, 2000); preReq = req; ans = undefined; continue;
      }
      if (UI.confirmOn && !ACK[req.k]) {
        var okc = await confirmAction(req, res, S);
        if (!okc) { UI.hist.pop(); preReq = req; ans = undefined; continue; }
      }
      ans = res; if (!ACK[req.k]) lastAI = false;
      if (!meta.local2 && !meta.net && !ACK[req.k] && UI.Hm) { try { if (G.aiObserve(S, req, ans, UI.Hm, 0.35)) UI.hmN = (UI.hmN || 0) + 1; } catch (e) { } }
      if (meta.net && side !== 'ALL') meta.net.send({ k: req.k, ans: cloneJ(ans) });
    } else if (remote) {
      UI.awaitingHuman = false; hideHint(); msgBar('Esperando al rival…');
      var msg = await meta.net.recv(); msgBar('');
      if (!msg || msg.k !== req.k) { msgBar('Desincronización con el rival (' + (msg && msg.k) + ' ≠ ' + req.k + ')'); await new Promise(function () { }); }
      ans = msg.ans; lastAI = true;
      var d2 = describeAI(req, ans, S); if (d2) { pendStep = d2; }
    } else {
      if (!lastAI && !meta.local2 && UI.Hm && (UI.hmN || 0) > 30 && !ACK[req.k]) { await adaptTrain(UI.W, UI.Hm, side, meta.scn, 3, meta.rules, true); }
      ans = agent.decide(S, req); lastAI = true;
      var d = describeAI(req, ans, S); if (d) { pendStep = d; if (!UI.rec.cur.length && !UI.rec.curPre) UI.rec.curPre = snapState(S); }
    }
    entry.ans = cloneJ(ans);
    if (++step % 40 === 0) await new Promise(function (r2) { setTimeout(r2, 0); });
    if (S.over && req.k === 'end') break;
  }
  UI.awaitingHuman = false; updateUndoBtn(); refreshTokens(S); updateHud(S);
}
function agentFallback(S, req) { return G.randomPolicy(S, req); }

function confirmAction(req, res, S) {
  return new Promise(function (resolve) {
    var d = null; try { d = describeAI(req, res, S); } catch (e) { }
    var txt = (d && d.text) ? d.text : (req.k + ': ' + JSON.stringify(res));
    var b = el('div'); b.appendChild(el('div', 'txt', txt)); var done = false;
    function fin(v) { if (done) return; done = true; clearPath(); resolve(v); }
    if (d && d.focus && d.focus.length) { try { setHighlight(d.focus, null, 0x4dd2ff); } catch (e) { } }
    popup({ title: 'Confirmar acción', body: b, noClose: true, width: 320, buttons: [
      { label: 'Cancelar', cb: function () { clearHighlight(); fin(false); } },
      { label: 'Confirmar', primary: true, cb: function () { clearHighlight(); fin(true); } }] });
  });
}

// ----- Partidas guardadas (se reconstruyen repitiendo las respuestas; el motor es determinista) -----
var SAVEKEY = 'n1812_saves_v1';
function listSaves() { try { return JSON.parse(localStorage.getItem(SAVEKEY) || '[]'); } catch (e) { return []; } }
function putSaves(a) { try { localStorage.setItem(SAVEKEY, JSON.stringify(a)); return true; } catch (e) { return false; } }
function saveGame(S) {
  var m = UI.meta; if (!m || !m.id || m.noSave || m.net || m.local2) return;
  var rec = { id: m.id, scn: m.scn, seed: m.seed, rules: m.rules, side: UI.human, level: UI.level, mode: m.mode || 'ai', t: Date.now(),
    label: G.MONTHNAME[S.month] + ' 1812 · T' + S.turn + ' · PV ' + G.SIDENAME[S.vp.side] + ' ' + S.vp.n,
    hist: UI.hist.slice(0, -1).map(function (e) { return { k: e.k, side: e.side, human: e.human, turnKey: e.turnKey, ans: e.ans }; }) };
  var a = listSaves().filter(function (x) { return x.id !== m.id; }); a.unshift(rec); a = a.slice(0, 8);
  while (!putSaves(a) && a.length > 1) a.pop();
}
function deleteSave(id) { putSaves(listSaves().filter(function (x) { return x.id !== id; })); }

// Dos jugadores en el mismo dispositivo: pantalla de relevo para no ver la información del otro
function switchSide(side, S) {
  return new Promise(function (resolve) {
    popups.slice().forEach(function (p) { try { p.close(); } catch (e) { } });
    var b = el('div'); b.appendChild(el('div', 'txt big', 'Turno de ' + G.SIDENAME[side])); b.appendChild(el('div', 'txt', 'Pasa el dispositivo a ' + G.SIDENAME[side] + ' sin mirar su información.'));
    var cover = el('div'); cover.style.cssText = 'position:fixed;inset:0;background:#111;z-index:190;pointer-events:auto'; document.body.appendChild(cover);
    popup({ title: 'Relevo de jugador', body: b, noClose: true, width: 300, buttons: [{ label: 'Listo, soy ' + G.SIDENAME[side], primary: true, cb: function () { UI.human = side; UI.sigs = {}; refreshTokens(S); updateHud(S); if (cover.parentNode) cover.parentNode.removeChild(cover); resolve(); } }] });
  });
}

// ----- Modelo adaptativo del humano: la IA se entrena contra TU estilo -----
var HSTORE = 'n1812_hmodel_v1';
function loadHm() { var Hm = {}; try { var s = localStorage.getItem(HSTORE); if (s) { var o = JSON.parse(s); Hm = G.aiImport(o.w || {}); UI.hmN = o.n || 0; } } catch (e) { } return Hm; }
function saveHm() { try { localStorage.setItem(HSTORE, JSON.stringify({ n: UI.hmN || 0, w: G.aiExport(UI.Hm) })); } catch (e) { } }
function adaptTrain(W, Hm, aiSide, scn, n, rules, quiet) {
  return new Promise(function (resolve) {
    var done = 0, chunk = 3, base = parseFloat(localStorage.getItem('n1812_base_' + aiSide) || '0'), seed0 = (Date.now() & 0xfffff) * 10, lab = null, pp = null;
    if (!quiet) { lab = el('div', 'txt', 'La IA estudia tu estilo… 0/' + n); pp = popup({ title: 'Adaptando la IA', body: lab, noClose: true, width: 280 }); }
    (function step() {
      var k = Math.min(chunk, n - done); if (k <= 0) { try { saveWeights(W); saveHm(); localStorage.setItem('n1812_base_' + aiSide, String(base)); } catch (e) { } if (pp) pp.close(); return resolve(); }
      try { var r = G.aiTrainVsModel(W, Hm, aiSide, scn, k, seed0 + done, 'hard', rules || {}, base); base = r.base; } catch (e) { done = n; }
      done += k; if (lab) lab.textContent = 'La IA estudia tu estilo… ' + Math.min(done, n) + '/' + n; setTimeout(step, 0);
    })();
  });
}
