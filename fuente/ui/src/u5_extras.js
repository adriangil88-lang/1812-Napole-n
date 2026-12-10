// ===== Extras: visor de PDF, botón de vídeo (repetir turno del rival), velocidad de la IA, deshacer =====
// ---------- Visor de PDF con desplegable y buscador ----------
var PDFV = { ui: null, docs: {}, cur: null, pageNo: 1, zoom: 1, results: [], ri: -1, texts: {}, rendering: 0, hl: null };
function b64ToU8(b) { var bin = atob(b), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u; }
function normTxt(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
async function pdfLoad(id) {
  if (PDFV.docs[id]) return PDFV.docs[id];
  var lib = window.pdfjsLib || window['pdfjs-dist/build/pdf']; if (!lib) throw new Error('visor PDF no disponible');
  if (!PDFV.worker) { PDFV.worker = URL.createObjectURL(new Blob([window.PDFWORKER || ''], { type: 'text/javascript' })); try { lib.GlobalWorkerOptions.workerPort = new Worker(PDFV.worker); } catch (e) { lib.GlobalWorkerOptions.workerSrc = PDFV.worker; } }
  var meta = window.PDFS.filter(function (d) { return d.id === id; })[0];
  var pdf = await lib.getDocument({ data: b64ToU8(meta.b64), isEvalSupported: false }).promise;
  PDFV.docs[id] = pdf; return pdf;
}
async function pdfPageText(id, n) {
  var key = id + ':' + n; if (PDFV.texts[key]) return PDFV.texts[key];
  var pdf = await pdfLoad(id), pg = await pdf.getPage(n), tc = await pg.getTextContent(), items = tc.items.filter(function (it) { return it.str !== undefined; });
  var text = '', starts = []; items.forEach(function (it) { starts.push(text.length); text += normTxt(it.str) + ' '; });
  return PDFV.texts[key] = { items: items, text: text, starts: starts };
}
function pdfBuild() {
  if (PDFV.ui) return PDFV.ui;
  var root = el('div'); root.id = 'pdfv';
  var bar = el('div', 'pv-bar'), sel = el('select'); window.PDFS.forEach(function (d) { var o = el('option', '', d.name); o.value = d.id; sel.appendChild(o); });
  var q = el('input'); q.type = 'search'; q.placeholder = 'Buscar palabra…'; q.setAttribute('enterkeyhint', 'search');
  var bGo = el('button', 'btn small', '🔍'), bLst = el('button', 'btn small', '☰'), bPrev = el('button', 'btn small', '▲'), bNext = el('button', 'btn small', '▼'), lbl = el('span', 'pv-lbl', '');
  var all = el('label', 'pv-all'), cb = el('input'); cb.type = 'checkbox'; all.appendChild(cb); all.appendChild(document.createTextNode(' en todos'));
  var bP = el('button', 'btn small', '◀'), pg = el('span', 'pv-lbl', ''), bN = el('button', 'btn small', '▶'), bZm = el('button', 'btn small', '−'), bZp = el('button', 'btn small', '+'), bX = el('button', 'btn small', '✕ Cerrar');
  var r1 = el('div', 'pv-row'); r1.appendChild(sel); r1.appendChild(bX);
  var r2 = el('div', 'pv-row'); [q, bGo, bPrev, bNext, bLst, lbl, all].forEach(function (x) { r2.appendChild(x); });
  var r3 = el('div', 'pv-row'); [bP, pg, bN, bZm, bZp].forEach(function (x) { r3.appendChild(x); });
  bar.appendChild(r1); bar.appendChild(r2); bar.appendChild(r3);
  var list = el('div', 'pv-list'); list.style.display = 'none';
  var view = el('div', 'pv-view'), wrap = el('div', 'pv-wrap'), cv = el('canvas'), hc = el('canvas', 'pv-hl'); wrap.appendChild(cv); wrap.appendChild(hc); view.appendChild(wrap);
  root.appendChild(bar); root.appendChild(list); root.appendChild(view); document.body.appendChild(root);
  var ui = PDFV.ui = { root: root, sel: sel, q: q, lbl: lbl, pg: pg, list: list, view: view, wrap: wrap, cv: cv, hc: hc, all: cb };
  sel.addEventListener('change', function () { PDFV.cur = sel.value; PDFV.pageNo = 1; PDFV.results = []; PDFV.ri = -1; lbl.textContent = ''; list.style.display = 'none'; pdfShow(); });
  bX.addEventListener('click', function () { root.style.display = 'none'; });
  bP.addEventListener('click', function () { pdfGo(PDFV.pageNo - 1); }); bN.addEventListener('click', function () { pdfGo(PDFV.pageNo + 1); });
  bZm.addEventListener('click', function () { PDFV.zoom = Math.max(0.6, PDFV.zoom / 1.25); pdfShow(); }); bZp.addEventListener('click', function () { PDFV.zoom = Math.min(3.2, PDFV.zoom * 1.25); pdfShow(); });
  bGo.addEventListener('click', function () { pdfSearch(q.value); }); q.addEventListener('keydown', function (e) { if (e.key === 'Enter') pdfSearch(q.value); });
  bLst.addEventListener('click', function () { if (PDFV.results.length) list.style.display = list.style.display === 'none' ? 'block' : 'none'; }); bPrev.addEventListener('click', function () { pdfHit(-1); }); bNext.addEventListener('click', function () { pdfHit(1); });
  ['pointerdown', 'pointerup', 'click', 'wheel', 'touchstart', 'touchmove', 'keydown'].forEach(function (ev) { root.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
  return ui;
}
async function pdfGo(n) { var pdf = await pdfLoad(PDFV.cur); n = Math.max(1, Math.min(pdf.numPages, n)); PDFV.pageNo = n; PDFV.hl = null; await pdfShow(); }
async function pdfShow() {
  var ui = PDFV.ui, tk = ++PDFV.rendering;
  var pdf = await pdfLoad(PDFV.cur), page = await pdf.getPage(PDFV.pageNo);
  var w0 = page.getViewport({ scale: 1 }), fit = Math.max(120, ui.view.clientWidth - 12) / w0.width, vp = page.getViewport({ scale: fit * PDFV.zoom }), os = Math.min(window.devicePixelRatio || 1, 2);
  if (tk !== PDFV.rendering) return;
  ui.cv.width = Math.floor(vp.width * os); ui.cv.height = Math.floor(vp.height * os); ui.cv.style.width = Math.floor(vp.width) + 'px'; ui.cv.style.height = Math.floor(vp.height) + 'px';
  ui.hc.width = ui.cv.width; ui.hc.height = ui.cv.height; ui.hc.style.width = ui.cv.style.width; ui.hc.style.height = ui.cv.style.height;
  ui.pg.textContent = 'Pág. ' + PDFV.pageNo + ' / ' + pdf.numPages;
  var ctx = ui.cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ui.cv.width, ui.cv.height);
  if (PDFV.task) { try { PDFV.task.cancel(); } catch (e) { } }
  PDFV.task = page.render({ canvasContext: ctx, viewport: vp, transform: [os, 0, 0, os, 0, 0] });
  try { await PDFV.task.promise; } catch (e) { return; }
  PDFV.vp = vp; PDFV.os = os; pdfHighlight();
}
async function pdfHighlight() {
  var ui = PDFV.ui, ctx = ui.hc.getContext('2d'); ctx.clearRect(0, 0, ui.hc.width, ui.hc.height);
  var res = PDFV.results.filter(function (r) { return r.doc === PDFV.cur && r.page === PDFV.pageNo; }); if (!res.length || !PDFV.vp) return;
  var pt = await pdfPageText(PDFV.cur, PDFV.pageNo), lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'], vp = PDFV.vp, os = PDFV.os, firstY = null;
  res.forEach(function (r) {
    var cur = PDFV.results[PDFV.ri] === r;
    for (var i = 0; i < pt.items.length; i++) {
      var it = pt.items[i], s0 = pt.starts[i], e0 = s0 + normTxt(it.str).length, a = Math.max(s0, r.idx), b = Math.min(e0, r.idx + r.len); if (b <= a) continue;
      var L = Math.max(1, e0 - s0), tx = lib.Util.transform(vp.transform, it.transform), h = Math.hypot(tx[2], tx[3]), w = it.width * vp.scale;
      var x = tx[4] + w * (a - s0) / L, ww = w * (b - a) / L, y = tx[5] - h * 0.85;
      ctx.fillStyle = cur ? 'rgba(255,120,0,.55)' : 'rgba(255,230,0,.45)'; ctx.fillRect(x * os, y * os, ww * os, h * 1.1 * os);
      if (cur && firstY === null) firstY = y;
    }
  });
  if (firstY !== null) { var v = ui.view; v.scrollTop = Math.max(0, firstY - v.clientHeight * 0.3); }
}
async function pdfSearch(term) {
  var ui = PDFV.ui; term = normTxt((term || '').trim()); if (!term) return; ui.lbl.textContent = 'Buscando…';
  var ids = ui.all.checked ? window.PDFS.map(function (d) { return d.id; }) : [PDFV.cur], out = [];
  for (var di = 0; di < ids.length; di++) {
    var pdf = await pdfLoad(ids[di]);
    for (var n = 1; n <= pdf.numPages; n++) {
      var pt = await pdfPageText(ids[di], n), from = 0, k;
      while ((k = pt.text.indexOf(term, from)) >= 0) { var sn = pt.text.slice(Math.max(0, k - 30), k + term.length + 40).trim(); out.push({ doc: ids[di], page: n, idx: k, len: term.length, snip: sn }); from = k + term.length; if (out.length > 400) break; }
    }
  }
  PDFV.results = out; PDFV.ri = -1; var L = ui.list; L.innerHTML = '';
  if (!out.length) { ui.lbl.textContent = 'Sin resultados'; L.style.display = 'none'; pdfHighlight(); return; }
  out.forEach(function (r, i) { var nm = window.PDFS.filter(function (d) { return d.id === r.doc; })[0].name; var row = el('div', 'pv-hit'); row.textContent = (ui.all.checked ? nm + ' · ' : '') + 'p.' + r.page + ': …' + r.snip + '…'; row.addEventListener('click', function () { L.style.display = 'none'; pdfHit(0, i); }); L.appendChild(row); });
  L.style.display = 'block'; await pdfHit(1); L.style.display = 'none';
}
async function pdfHit(d, abs) {
  var n = PDFV.results.length; if (!n) return; var ui = PDFV.ui;
  PDFV.ri = abs !== undefined ? abs : ((PDFV.ri + d + n) % n); var r = PDFV.results[PDFV.ri];
  ui.lbl.textContent = (PDFV.ri + 1) + ' / ' + n + (n > 400 ? '+' : '');
  if (r.doc !== PDFV.cur) { PDFV.cur = r.doc; ui.sel.value = r.doc; }
  PDFV.pageNo = r.page; await pdfShow(); 
}
async function openPdfViewer() {
  if (!window.PDFS || !window.PDFS.length) { popup({ title: 'PDF', body: 'No hay PDF incluidos en esta versión.' }); return; }
  var ui = pdfBuild(); ui.root.style.display = 'flex'; if (!PDFV.cur) { PDFV.cur = window.PDFS[0].id; ui.sel.value = PDFV.cur; }
  try { await pdfShow(); } catch (e) { ui.pg.textContent = 'Error: ' + e.message; }
}
// ---------- Repetir el turno del rival (botón de vídeo) ----------
async function replayRival() {
  if (!UI.rec) return;
  var steps = UI.rec.last.length ? UI.rec.last : UI.rec.cur, pre = UI.rec.last.length ? UI.rec.lastPre : UI.rec.curPre;
  if (!steps.length) { popup({ title: 'Rever turno del rival', body: 'Aún no hay acciones del rival que rever.', width: 300 }); return; }
  var k = await new Promise(function (res) {
    var b = el('div'); b.appendChild(el('div', 'txt', 'Se repite lo que hizo el rival en el turno anterior (' + steps.length + ' pasos).'));
    popup({ title: '🎞 Rever turno del rival', body: b, width: 320, noClose: true, buttons: [{ label: 'Velocidad normal', primary: true, cb: function () { res(1); } }, { label: 'Mitad de velocidad (x½)', cb: function () { res(2); } }, { label: 'Cancelar', cb: function () { res(0); } }] });
  });
  if (!k) return;
  var shield = document.getElementById('shield'), bar = document.getElementById('rpbar'), pl = document.getElementById('popLayer'); UI.replaying = true; UI.stopReplay = false;
  shield.style.display = 'block'; bar.style.display = 'flex'; pl.style.display = 'none'; var oldSigs = UI.sigs; UI.sigs = {};
  var cap = document.getElementById('rptxt');
  async function wait(ms) { var t0 = Date.now(); while (Date.now() - t0 < ms && !UI.stopReplay) await sleepMs(Math.min(80, ms)); }
  if (pre) { refreshTokens(pre); updateHud(pre); cap.textContent = 'Estado al empezar el turno del rival'; await wait(1400 * k); }
  for (var i = 0; i < steps.length && !UI.stopReplay; i++) {
    var st = steps[i]; refreshTokens(st.snap); updateHud(st.snap); cap.textContent = (i + 1) + '/' + steps.length + ' · ' + st.text;
    var f = st.focus || []; for (var j = 0; j < f.length && !UI.stopReplay; j++) { focusArea(f[j]); await wait((f.length > 1 ? 500 : 900) * k); }
    if (!f.length) await wait(900 * k);
  }
  UI.sigs = {}; if (UI.S) { refreshTokens(UI.S); updateHud(UI.S); }
  shield.style.display = 'none'; bar.style.display = 'none'; pl.style.display = ''; UI.replaying = false;
}
window.addEventListener('load', function () {
  try { var sp = parseFloat(localStorage.getItem('n1812_aispeed') || '1'); UI.aiSpeed = sp === 0.5 ? 0.5 : 1; } catch (e) { UI.aiSpeed = 1; }
  var bS = document.getElementById('bSpd'); function lab() { bS.querySelector('small').textContent = 'IA ' + (UI.aiSpeed === 0.5 ? 'x½' : 'x1'); } lab();
  bS.onclick = function () { UI.aiSpeed = UI.aiSpeed === 0.5 ? 1 : 0.5; try { localStorage.setItem('n1812_aispeed', String(UI.aiSpeed)); } catch (e) { } lab(); };
  document.getElementById('bUndo').onclick = doUndo; document.getElementById('bRev').onclick = replayRival; document.getElementById('bPdf').onclick = openPdfViewer;
  document.getElementById('bSkip').onclick = function () { UI.skipAI = true; aiCaption(''); };
  document.getElementById('bStop').onclick = function () { UI.stopReplay = true; };
  updateUndoBtn();
});

window.addEventListener('load', function () {
  var bt = document.getElementById('bTok'), bc = document.getElementById('bCnf');
  if (bt) bt.onclick = function () { tokGroup.visible = !tokGroup.visible; bt.querySelector('b').textContent = tokGroup.visible ? '👁' : '🚫'; bt.querySelector('small').textContent = tokGroup.visible ? 'Fichas' : 'Sin fichas'; needRender = true; };
  try { UI.confirmOn = localStorage.getItem('n1812_confirm') === '1'; } catch (e) { }
  function showC() { if (bc) { bc.querySelector('b').textContent = UI.confirmOn ? '☑' : '☐'; bc.querySelector('small').textContent = UI.confirmOn ? 'Confirm. sí' : 'Confirmar'; } }
  if (bc) bc.onclick = function () { UI.confirmOn = !UI.confirmOn; try { localStorage.setItem('n1812_confirm', UI.confirmOn ? '1' : '0'); } catch (e) { } showC(); msgBar(UI.confirmOn ? 'Confirmar mis acciones: activado' : 'Confirmar mis acciones: desactivado'); setTimeout(function () { msgBar(''); }, 1800); };
  showC();
});

// ----- Dispositivo y orientación -----
function layoutMode() {
  var w = window.innerWidth, h = window.innerHeight, mn = Math.min(w, h), mx = Math.max(w, h), touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  var dev = (mn < 600) ? 'phone' : ((touch && mn < 1100) ? 'tablet' : 'desktop');
  var land = w > h && dev === 'phone';
  document.body.className = dev + (land ? ' land' : ' port') + (w > h ? ' wide' : ' tall');
  UI.dev = dev; UI.land = land;
}
window.addEventListener('resize', layoutMode); window.addEventListener('orientationchange', function () { setTimeout(layoutMode, 150); });
window.addEventListener('load', function () {
  layoutMode();
  var sel = document.getElementById('actSel'); if (!sel) return;
  var items = [['', 'Acciones…'], ['bHand', '🃏 Mano'], ['bLog', '📜 Registro'], ['bUndo', '↶ Deshacer'], ['bRev', '🎞 Rever turno rival'], ['bSpd', '⏱ Velocidad IA'], ['bTok', '👁 Fichas sí/no'], ['bCnf', '☑ Confirmar acciones'], ['bPdf', '📖 Reglas (PDF)'], ['bHelp', '? Ayuda']];
  items.forEach(function (it) { var o = document.createElement('option'); o.value = it[0]; o.textContent = it[1]; sel.appendChild(o); });
  sel.addEventListener('change', function () { var b = sel.value && document.getElementById(sel.value); sel.value = ''; if (b && !b.disabled) b.click(); });
});
