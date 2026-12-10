// ===== Popups arrastrables, piezas, cartas y dados =====
var zTop = 100, popups = [];
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
function imgEl(key, cls) { var i = el('img', cls); var im = IMG[key]; if (im) i.src = im.src; return i; }
function cardSrc(id) { return window.CARDIMG && window.CARDIMG[id] || ''; }
function popup(o) {
  var box = el('div', 'pop'); box.style.zIndex = ++zTop; if (o.width) box.style.width = o.width + 'px';
  var hd = el('div', 'pop-h'); hd.appendChild(el('span', 'pop-t', o.title || ''));
  var x = el('button', 'pop-x', '✕'); hd.appendChild(x); box.appendChild(hd);
  var bd = el('div', 'pop-b'); if (typeof o.body === 'string') bd.innerHTML = o.body; else if (o.body) bd.appendChild(o.body); box.appendChild(bd);
  var ft = el('div', 'pop-f'); box.appendChild(ft);
  var api = { el: box, body: bd, foot: ft, closed: false };
  api.close = function () { if (api.closed) return; api.closed = true; if (box.parentNode) box.parentNode.removeChild(box); var i = popups.indexOf(api); if (i >= 0) popups.splice(i, 1); if (o.onClose) o.onClose(); };
  x.addEventListener('click', function (e) { e.stopPropagation(); if (o.noClose) return; api.close(); });
  if (o.noClose) x.style.display = 'none';
  (o.buttons || []).forEach(function (b) { var bt = el('button', 'btn' + (b.primary ? ' prim' : ''), b.label); bt.addEventListener('click', function (e) { e.stopPropagation(); if (b.cb) b.cb(api); if (b.close !== false) api.close(); }); ft.appendChild(bt); if (b.id) api[b.id] = bt; });
  var drag = null;
  hd.addEventListener('pointerdown', function (e) { if (e.target === x) return; drag = { x: e.clientX - box.offsetLeft, y: e.clientY - box.offsetTop }; hd.setPointerCapture(e.pointerId); box.style.zIndex = ++zTop; e.stopPropagation(); });
  hd.addEventListener('pointermove', function (e) { if (!drag) return; box.style.left = Math.max(0, Math.min(window.innerWidth - 60, e.clientX - drag.x)) + 'px'; box.style.top = Math.max(0, Math.min(window.innerHeight - 40, e.clientY - drag.y)) + 'px'; });
  hd.addEventListener('pointerup', function () { drag = null; });
  ['pointerdown', 'pointerup', 'click', 'wheel', 'touchstart'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
  document.getElementById('popLayer').appendChild(box);
  var off = (popups.length % 6) * 18; box.style.left = Math.max(6, (window.innerWidth - box.offsetWidth) / 2 + off - 30) + 'px'; box.style.top = Math.max(6, Math.min(window.innerHeight * 0.12 + off, window.innerHeight - box.offsetHeight - 6)) + 'px';
  popups.push(api); return api;
}
function pieceEl(u, opt) {
  opt = opt || {};
  var d = el('div', 'piece'), k = u.leader ? LKEY[u.leader] : unitImgKey(u);
  d.appendChild(imgEl(k, 'pimg'));
  d.appendChild(el('div', 'plab', u.leader ? (D.leaders[u.leader] && D.leaders[u.leader].name || u.leader) : (G.TYPENAME[u.t] + (u.f ? '' : ' (agot.)'))));
  if (opt.btn) { var b = el('button', 'btn small', opt.sel ? 'Quitar' : 'Elegir'); b.addEventListener('click', function (e) { e.stopPropagation(); opt.btn(d, b); }); d.appendChild(b); }
  return d;
}
function showAreaInfo(a) {
  var S = UI.S; if (!S) return; var n = D.nodes[a], A = S.areas[a];
  var b = el('div'); b.appendChild(el('div', 'meta', n.code + (n.fortress ? ' · Fortaleza' : '') + (n.keyCity ? ' · Ciudad clave ' + n.keyCity + ' PV' : '') + (n.depotTown ? ' · Ciudad de depósito' : '') + (A.depot ? ' · Depósito ' + G.SIDENAME[A.depot] : '') + (A.dev ? ' · Devastación ' + A.dev : '') + (A.ctrl ? ' · Control ' + G.SIDENAME[A.ctrl] : '')));
  var any = false;
  ['FR', 'RU'].forEach(function (sd) {
    var us = unitsOf(S, a, sd), ls = A.ld.filter(function (l) { return S.leaders[l].side === sd; });
    if (!us.length && !ls.length) return; any = true;
    b.appendChild(el('div', 'sidehd ' + sd, G.SIDENAME[sd] + ' — ' + us.length + ' SP'));
    var row = el('div', 'prow'); ls.forEach(function (l) { row.appendChild(pieceEl({ leader: l })); }); us.forEach(function (u) { row.appendChild(pieceEl(u)); }); b.appendChild(row);
  });
  if (!any) b.appendChild(el('div', 'meta', 'Sin unidades.'));
  popup({ title: n.name, body: b, width: 360 });
}
// Selector de piezas con botón «Elegir» en cada una (como Combat Commander)
function pickPieces(o) {
  // o: {title, units:[{id|leader,...}], min, max, preselect, text, buttons:[...] , done(selIds)}
  // una sola pieza elegible (y hay que elegir exactamente 1): se elige directamente, sin popup
  if (o.units && o.units.length === 1 && o.min === 1 && o.max === 1 && !(o.extra && o.extra.length) && typeof o.done === 'function') { var u0 = o.units[0], id0 = u0.leader || u0.id; setTimeout(function () { o.done([isNaN(+id0) ? id0 : +id0]); }, 0); return { ok: null, close: function () { }, el: null }; }
  var sel = {}; (o.preselect || []).forEach(function (id) { sel[id] = 1; });
  var body = el('div'); if (o.text) body.appendChild(el('div', 'meta', o.text));
  var cnt = el('div', 'meta'), row = el('div', 'prow'); body.appendChild(row); body.appendChild(cnt);
  var pop;
  function refresh() {
    row.innerHTML = '';
    o.units.forEach(function (u) { var id = u.leader || u.id; var pe = pieceEl(u, { sel: !!sel[id], btn: function () { if (sel[id]) delete sel[id]; else { if (o.max && Object.keys(sel).length >= o.max) { if (o.max === 1) sel = {}; else return; } sel[id] = 1; } refresh(); } }); if (sel[id]) pe.classList.add('sel'); row.appendChild(pe); });
    var n = Object.keys(sel).length; cnt.textContent = 'Elegidas: ' + n + (o.max ? ' / ' + o.max : '') + (o.min ? ' (mín. ' + o.min + ')' : '');
    if (pop && pop.ok) pop.ok.disabled = n < (o.min || 0);
  }
  var btns = [{ id: 'ok', label: o.okLabel || 'Confirmar', primary: true, cb: function () { o.done(Object.keys(sel).map(function (k) { return isNaN(+k) ? k : +k; })); } }];
  (o.extra || []).forEach(function (b) { btns.push(b); });
  pop = popup({ title: o.title, body: body, buttons: btns, noClose: o.noClose, width: 380 }); refresh(); return pop;
}
function cardEl(id, opt) {
  opt = opt || {}; var d = el('div', 'cardx'), i = el('img'); i.src = cardSrc(id); d.appendChild(i);
  var ci = G.cardInfo(id); d.appendChild(el('div', 'clab', ci.name)); if (opt.btn) { var b = el('button', 'btn small', opt.label || 'Elegir'); b.addEventListener('click', function (e) { e.stopPropagation(); opt.btn(d, b); }); d.appendChild(b); }
  dblTap(i, function () { popup({ title: ci.name, body: (function () { var x = el('div'); var im = el('img', 'cardbig'); im.src = cardSrc(id); x.appendChild(im); x.appendChild(el('div', 'meta', ci.text)); return x; })(), width: 330 }); });
  return d;
}
// Dado animado: faces = lista de claves de imagen, final = índice
function rollDie(faces, final, done) {
  var box = el('div', 'dicebox'), im = el('img', 'die'); box.appendChild(im); var n = 0, t0 = Date.now();
  var iv = setInterval(function () { var k = faces[Math.floor(Math.random() * faces.length)]; if (IMG[k]) im.src = IMG[k].src; n++; if (Date.now() - t0 > 1100) { clearInterval(iv); if (IMG[faces[final]]) im.src = IMG[faces[final]].src; im.classList.add('landed'); if (done) done(); } }, 70);
  return box;
}
function diceTable(kind, S) {
  var t = el('table', 'tbl'); var tr = el('tr'); t.appendChild(tr);
  if (kind === 'W') { for (var i = 1; i <= 6; i++) { var td = el('td'); td.appendChild(imgEl('wdie' + i, 'tdie')); var wv = (S.winter ? G.WEATHER.winter : G.WEATHER.summer)[i - 1]; td.appendChild(el('div', 'small', String(wv))); tr.appendChild(td); } return t; }
  var keys = kind === 'FR' ? DIEFACES.FR : DIEFACES.RU;
  G.DIE[kind].forEach(function (f, i) { var td = el('td'); td.appendChild(imgEl(keys[i], 'tdie')); var v = f.v; if (f.w && !S.winter) v = 0; if (f.s && S.winter) v = 0; if (f.d) td.appendChild(el('div', 'small', 'solo defensor')); td.appendChild(el('div', 'small', (v > 0 ? '+' : '') + v)); tr.appendChild(td); });
  return t;
}
var DIEFACES = { FR: ['France_-1', 'France_-1_Winter_Only', 'France_2', 'France_2', 'France_3', 'France_4_Summer_Only'], RU: ['Russia_-2', 'Russia_1', 'Russia_1', 'Russia_1_Defender_Only', 'Russia_2', 'Russia_3'], W: ['wdie1', 'wdie2', 'wdie3', 'wdie4', 'wdie5', 'wdie6'] };
function battleTableEl(highlightVals) {
  var t = el('table', 'tbl bt'); var h = el('tr'); h.appendChild(el('th', '', 'Valor de combate')); h.appendChild(el('th', '', 'Pérdidas')); t.appendChild(h);
  G.BATTLE_TABLE.forEach(function (r) { var tr = el('tr'); var on = (highlightVals || []).some(function (v) { return v >= r[0] && v <= r[1]; }); if (on) tr.className = 'hl'; tr.appendChild(el('td', '', r[1] >= 9999 ? r[0] + '+' : (r[0] === r[1] ? r[0] : r[0] + '–' + r[1]))); tr.appendChild(el('td', '', String(r[2]))); t.appendChild(tr); });
  return t;
}
function attritionTableEl(sizeHL, distHL) {
  var t = el('table', 'tbl at'); var h = el('tr'); h.appendChild(el('th', '', 'Tamaño')); ['0', '1', '2', '3', '4', '5', 'sin sum.'].forEach(function (x) { h.appendChild(el('th', '', x)); }); t.appendChild(h);
  var prev = 0; G.ATT_ROWS.forEach(function (r, i) { var tr = el('tr'); var lo = prev + 1, hi = r[0]; prev = hi; var on = sizeHL !== undefined && sizeHL >= lo && sizeHL <= hi; if (on) tr.className = 'hl'; tr.appendChild(el('td', '', hi >= 9999 ? lo + '+' : (lo === hi ? lo : (i === 0 ? '≤' + hi : lo + '–' + hi)))); r[1].split(' ').forEach(function (c, j) { var td = el('td', on && distHL === j ? 'hl2' : '', c); tr.appendChild(td); }); t.appendChild(tr); });
  return t;
}

// Doble toque (también en iOS, donde dblclick no es fiable)
function dblTap(node, fn) {
  var last = 0;
  node.addEventListener('click', function (e) { e.stopPropagation(); var t = Date.now(); if (t - last < 380) { last = 0; fn(e); } else last = t; });
}
