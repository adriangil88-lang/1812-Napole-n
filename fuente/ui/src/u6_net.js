// ===== Online directo entre navegadores (WebRTC, sin servidor de partida) =====
// Ambos dispositivos ejecutan el mismo motor determinista con la misma semilla; solo se intercambian las respuestas de cada bando.
function encCode(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
function decCode(s) { return JSON.parse(decodeURIComponent(escape(atob(String(s).replace(/\s+/g, ''))))); }
function makeNet(dc, host, pc) {
  var net = { q: [], waiters: [], sent: [], got: 0, dc: null, lost: false, host: host };
  function deliver(m) { if (net.waiters.length) net.waiters.shift()(m); else net.q.push(m); }
  net.attach = function (d, p2) {
    net.dc = d; net.lost = false; if (p2) net.pc = p2;
    d.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.hello !== undefined) { for (var i = m.hello; i < net.sent.length; i++) { try { d.send(JSON.stringify(net.sent[i])); } catch (x2) { } } return; }
      if (m.i !== net.got) return; net.got++; deliver(m);
    };
    function lost() { if (net.lost || net.dc !== d) return; net.lost = true; msgBar('Conexión perdida con el rival'); reconnectFlow(net); }
    d.onclose = lost; var pp = net.pc; if (pp) pp.oniceconnectionstatechange = function () { if (pp.iceConnectionState === 'failed' || pp.iceConnectionState === 'disconnected' || pp.iceConnectionState === 'closed') setTimeout(function () { if (pp.iceConnectionState !== 'connected' && pp.iceConnectionState !== 'completed') lost(); }, 4000); };
    var hello = function () { try { d.send(JSON.stringify({ hello: net.got })); } catch (x) { } };
    if (d.readyState === 'open') hello(); else d.onopen = hello;
  };
  net.send = function (m) { m.i = net.sent.length; net.sent.push(m); try { if (net.dc && net.dc.readyState === 'open') net.dc.send(JSON.stringify(m)); } catch (e) { } };
  net.recv = function () { return new Promise(function (res) { if (net.q.length) res(net.q.shift()); else net.waiters.push(res); }); };
  net.attach(dc, pc); return net;
}
// Reconexión: se vuelve a intercambiar un código y la partida continúa donde estaba (se reenvían los mensajes perdidos)
async function reconnectFlow(net) {
  var b = el('div'), pc = newPC();
  var pop = popup({ title: 'Reconectar', body: b, width: 380, noClose: true });
  function ok(dc) { pop.close(); msgBar(''); net.attach(dc, pc); }
  if (net.host) {
    var dc = pc.createDataChannel('g'); b.appendChild(el('div', 'txt', 'Generando código de reconexión…'));
    await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc); b.innerHTML = '';
    b.appendChild(el('div', 'txt', '1) Envía este código al rival:')); var c1 = codeBox('Código', true); c1.ta.value = encCode({ sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); b.appendChild(c1);
    b.appendChild(el('div', 'txt', '2) Pega su respuesta:')); var c2 = codeBox('Respuesta', false); b.appendChild(c2); var go = el('button', 'btn prim', 'Reconectar'); b.appendChild(go);
    dc.onopen = function () { ok(dc); };
    go.addEventListener('click', async function () { try { await pc.setRemoteDescription(decCode(c2.ta.value).sdp); go.textContent = 'Conectando…'; } catch (e) { go.textContent = 'Código no válido'; } });
  } else {
    b.appendChild(el('div', 'txt', '1) Pega el código de reconexión del anfitrión:')); var d1 = codeBox('Código', false); b.appendChild(d1); var g2 = el('button', 'btn prim', 'Generar respuesta'); b.appendChild(g2);
    pc.ondatachannel = function (ev) { var dc2 = ev.channel; if (dc2.readyState === 'open') ok(dc2); else dc2.onopen = function () { ok(dc2); }; };
    g2.addEventListener('click', async function () { try { var o = decCode(d1.ta.value); await pc.setRemoteDescription(o.sdp); await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc); b.innerHTML = ''; b.appendChild(el('div', 'txt', '2) Envía este código al anfitrión:')); var r = codeBox('Respuesta', true); r.ta.value = encCode({ sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); b.appendChild(r); } catch (e) { g2.textContent = 'Código no válido'; } });
  }
}
function iceDone(pc) {
  return new Promise(function (res) {
    if (pc.iceGatheringState === 'complete') return res();
    var t = setTimeout(res, 5000);
    pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
}
function newPC() { return new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); }
function codeBox(label, ro) {
  var w = el('div'); w.appendChild(el('div', 'meta', label)); var ta = el('textarea'); ta.rows = 4; ta.style.cssText = 'width:100%;box-sizing:border-box;background:#222;color:#fff;font-size:11px;-webkit-user-select:text;user-select:text'; if (ro) ta.readOnly = true; w.appendChild(ta);
  var row = el('div', 'mrow');
  if (ro) { var c = el('button', 'btn small', 'Copiar'); c.addEventListener('click', function () { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (e) { document.execCommand('copy'); } }); row.appendChild(c);
    if (navigator.share) { var sh = el('button', 'btn small', 'Compartir'); sh.addEventListener('click', function () { navigator.share({ text: ta.value }).catch(function () { }); }); row.appendChild(sh); } }
  else { var p = el('button', 'btn small', 'Pegar'); p.addEventListener('click', function () { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { ta.value = t; }).catch(function () { }); }); row.appendChild(p); }
  w.appendChild(row); w.ta = ta; return w;
}
function onlineMenu(cfg) {
  popups.slice().forEach(function (p) { try { p.close(); } catch (e) { } });
  var b = el('div'); b.appendChild(el('div', 'txt', 'Online directo: se intercambia un código una sola vez y luego se juega en tiempo real. Ambos deben tener la app abierta.'));
  var pop = popup({ title: 'Online', body: b, width: 360, buttons: [{ label: 'Crear partida', primary: true, close: false, cb: function () { pop.close(); hostFlow(cfg); } }, { label: 'Unirme', close: false, cb: function () { pop.close(); guestFlow(); } }] });
}
async function hostFlow(cfg) {
  var seed = (Date.now() & 0xffffff) + 1, pc = newPC(), dc = pc.createDataChannel('g'), b = el('div');
  b.appendChild(el('div', 'txt', 'Tu bando: ' + G.SIDENAME[cfg.side] + '. Generando código…'));
  var pop = popup({ title: 'Online · anfitrión', body: b, width: 380, noClose: false });
  try {
    await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc);
    var offer = encCode({ sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : { type: pc.localDescription.type, sdp: pc.localDescription.sdp }, cfg: { scn: cfg.scn, side: cfg.side, rules: cfg.rules || {}, seed: seed } });
    b.innerHTML = ''; b.appendChild(el('div', 'txt', 'Tu bando: ' + G.SIDENAME[cfg.side] + '. 1) Envía este código al rival.'));
    var c1 = codeBox('Código de invitación', true); c1.ta.value = offer; b.appendChild(c1);
    b.appendChild(el('div', 'txt', '2) Pega aquí su código de respuesta:')); var c2 = codeBox('Código de respuesta', false); b.appendChild(c2);
    var go = el('button', 'btn prim', 'Conectar'); b.appendChild(go);
    dc.onopen = function () { pop.close(); beginGame(cfg.scn, cfg.side, 'medium', cfg.rules || {}, null, { seed: seed, net: makeNet(dc, true, pc) }); };
    go.addEventListener('click', async function () { try { await pc.setRemoteDescription(decCode(c2.ta.value).sdp); go.textContent = 'Conectando…'; } catch (e) { go.textContent = 'Código no válido, reintenta'; } });
  } catch (e) { b.textContent = 'No se pudo crear la conexión: ' + (e && e.message); }
}
async function guestFlow() {
  var b = el('div'), pc = newPC(); b.appendChild(el('div', 'txt', '1) Pega el código de invitación del anfitrión:'));
  var c1 = codeBox('Código de invitación', false); b.appendChild(c1); var go = el('button', 'btn prim', 'Generar respuesta'); b.appendChild(go);
  var pop = popup({ title: 'Online · invitado', body: b, width: 380 });
  pc.ondatachannel = function (ev) { var dc = ev.channel; var cfgH = pc._cfg; dc.onopen = function () { pop.close(); beginGame(cfgH.scn, G.OTHER[cfgH.side], 'medium', cfgH.rules || {}, null, { seed: cfgH.seed, net: makeNet(dc, false, pc) }); }; };
  go.addEventListener('click', async function () {
    try {
      var o = decCode(c1.ta.value); pc._cfg = o.cfg; await pc.setRemoteDescription(o.sdp); await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc);
      var ans = encCode({ sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
      b.innerHTML = ''; b.appendChild(el('div', 'txt', 'Tu bando: ' + G.SIDENAME[G.OTHER[o.cfg.side]] + '. 2) Envía este código al anfitrión y espera:'));
      var c2 = codeBox('Código de respuesta', true); c2.ta.value = ans; b.appendChild(c2);
    } catch (e) { go.textContent = 'Código no válido, reintenta'; }
  });
}
