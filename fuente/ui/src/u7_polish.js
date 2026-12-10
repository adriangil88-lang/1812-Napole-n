// ===== Pulido: sonido, música, números flotantes, pistas, tutorial, registro con iconos, exportar/importar, calidad automática =====
var SFX = (function () {
  var ctx = null, master = null, mode = 2, music = null; // 2 = efectos+música, 1 = efectos, 0 = silencio
  try { mode = +(localStorage.getItem('n1812_snd') || 2); } catch (e) { }
  function init() { if (ctx) return ctx; try { var AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch (e) { ctx = null; } return ctx; }
  function noise(dur, f0, f1, vol, type) {
    if (!ctx) return; var n = ctx.sampleRate * dur, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = ctx.createBufferSource(); s.buffer = buf; var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(f0, ctx.currentTime); f.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + dur);
    var g = ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function tone(freq, dur, vol, type, when, slide) {
    if (!ctx) return; var t = ctx.currentTime + (when || 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  var S = {
    dice: function () { for (var i = 0; i < 6; i++) setTimeout(function () { noise(0.05, 2500 + Math.random() * 1500, 900, 0.5, 'bandpass'); tone(300 + Math.random() * 200, 0.04, 0.12, 'square'); }, i * 70); },
    pop: function () { tone(660, 0.07, 0.08, 'triangle'); },
    card: function () { noise(0.09, 4000, 1200, 0.35, 'highpass'); },
    move: function () { tone(110, 0.14, 0.35, 'sine', 0, 55); noise(0.06, 500, 200, 0.2, 'lowpass'); },
    battle: function () { for (var i = 0; i < 4; i++) { tone(90, 0.2, 0.5, 'sine', i * 0.16, 45); noise(0.12, 1200, 200, 0.35, 'lowpass'); } },
    vp: function () { tone(523, 0.14, 0.2, 'triangle'); tone(784, 0.22, 0.2, 'triangle', 0.12); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.3, 0.25, 'triangle', i * 0.14); }); },
    lose: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.4, 0.22, 'sawtooth', i * 0.2); }); }
  };
  function startMusic() {
    if (!ctx || music || mode < 2) return; var g = ctx.createGain(); g.gain.value = 0.045; g.connect(master); var oscs = [];
    [[110, 0], [164.8, 4], [220, -3], [277.2, 6]].forEach(function (p) { var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = p[0]; o.detune.value = p[1]; var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 0.07 + Math.random() * 0.08; lg.gain.value = 0.5; var og = ctx.createGain(); og.gain.value = 0.5; l.connect(lg); lg.connect(og.gain); o.connect(og); og.connect(g); o.start(); l.start(); oscs.push(o, l); });
    music = { g: g, oscs: oscs };
  }
  function stopMusic() { if (!music) return; music.oscs.forEach(function (o) { try { o.stop(); } catch (e) { } }); try { music.g.disconnect(); } catch (e) { } music = null; }
  return {
    play: function (n) { if (mode < 1) return; if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); try { S[n] && S[n](); } catch (e) { } if ((n === 'dice' || n === 'battle') && navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { } } },
    unlock: function () { if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); startMusic(); },
    cycle: function () { mode = (mode + 2) % 3; try { localStorage.setItem('n1812_snd', mode); } catch (e) { } if (mode < 2) stopMusic(); else { init(); startMusic(); } return mode; },
    get mode() { return mode; }
  };
})();
['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { SFX.unlock(); }, { once: false, passive: true }); });

// Enganches sobre funciones existentes
(function () {
  var _rd = rollDie; rollDie = function () { SFX.play('dice'); return _rd.apply(this, arguments); };
  var _pp = popup; popup = function (o) { SFX.play('pop'); return _pp.apply(this, arguments); };
  var _sl = slideIn; slideIn = function (m, a, sd, S) { var n = sliding.length; _sl.apply(this, arguments); if (sliding.length > n) SFX.play('move'); };
  var _hud = updateHud, lastVP = null;
  updateHud = function (S) { _hud.apply(this, arguments); try { var v = (S.vp.side === 'FR' ? 1 : -1) * S.vp.n; if (lastVP !== null && v !== lastVP) { var d = v - lastVP; floatText((d > 0 ? '+' : '') + d + ' PV ' + (d > 0 ? 'Francia' : 'Rusia')); SFX.play('vp'); } lastVP = v; } catch (e) { } };
  if (HUM.battleTable) { var _bt = HUM.battleTable; HUM.battleTable = function (r) { SFX.play('battle'); return _bt.apply(this, arguments); }; }
})();
function floatText(t) { var d = el('div', 'floatn', t); document.body.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1700); }

// Pistas contextuales
var HINTS = {
  startHand: 'Elige qué cartas te quedas en la mano inicial.', opsCard: 'Elige la carta cuyos puntos de OPS usarás este turno.', playEvents: 'Puedes jugar el evento de una carta ahora, o pasar.',
  selectOrders: 'Elige las órdenes (marcha, ataque, forrajeo…) que vas a emitir; cuestan puntos de mando.', placeOrder: 'Toca el área del mapa donde colocar la orden.',
  chooseOrder: 'Elige qué orden resolver ahora; el orden importa.', moveForce: 'Elige la fuerza y el destino. Marchar forzado ayuda pero gasta tropas.', battleCards: 'Puedes jugar cartas de batalla para mejorar la tirada.',
  retreat: 'Elige a dónde retirarte: cuenta el suministro y la cercanía al enemigo.', assignLosses: 'Reparte tus pérdidas entre las unidades.', evadeForce: 'Decide si evades el combate y hacia dónde.',
  chooseArea: 'Toca una de las áreas resaltadas.', chooseBattle: 'Elige qué batalla resolver primero.', patrolTarget: 'Elige el área a patrullar.', raidTarget: 'Elige el objetivo de la incursión.',
  rally: 'Elige dónde reagrupar unidades.', discardCard: 'Descarta la carta indicada.', replPlace: 'Elige dónde colocar los reemplazos.'
};
function showHint(req) { var h = document.getElementById('hint'); if (!h) return; var t = req && !ACK[req.k] && HINTS[req.k]; h.textContent = t || ''; h.style.display = t ? 'block' : 'none'; }
function hideHint() { var h = document.getElementById('hint'); if (h) h.style.display = 'none'; }

// Tutorial
function showTutorial() {
  var pages = [
    ['Objetivo', 'Los puntos de victoria (PV) deciden la partida. Francia gana PV tomando ciudades clave y Moscú; Rusia, resistiendo y desgastando al invasor.'],
    ['El turno', 'Cada turno se juegan cartas (OPS), se emiten órdenes, se mueve y se combate. La barra inferior te explica cada decisión.'],
    ['El mapa', 'Un toque selecciona; dos toques seguidos despliegan todas las unidades de un área. En el móvil horizontal el mapa ocupa toda la pantalla y las acciones están en el desplegable.'],
    ['Herramientas', 'Mano, registro, deshacer, rever el turno rival, velocidad de la IA, fichas sí/no, confirmar acciones, sonido y reglas en PDF.'],
    ['La IA aprende de ti', 'La IA estudia tus decisiones y se entrena contra tu estilo después de cada partida y entre turnos. Cuanto más juegas, más difícil se vuelve.']
  ], i = 0, pop = null;
  function render() { if (pop) pop.close(); var b = el('div'); b.appendChild(el('div', 'txt big', pages[i][0])); b.appendChild(el('div', 'txt', pages[i][1])); b.appendChild(el('div', 'meta', (i + 1) + ' / ' + pages.length));
    var btns = []; if (i > 0) btns.push({ label: '‹ Atrás', cb: function () { i--; setTimeout(render, 0); }, close: false }); btns.push(i < pages.length - 1 ? { label: 'Siguiente ›', primary: true, cb: function () { i++; setTimeout(render, 0); }, close: false } : { label: 'Entendido', primary: true, cb: function () { try { localStorage.setItem('n1812_tut', '1'); } catch (e) { } } });
    pop = popup({ title: 'Tutorial', body: b, buttons: btns, width: 330 }); }
  render();
}

// Registro con iconos
function logIcon(l) { var s = String(l); return /Batalla|batalla|Combate/.test(s) ? '⚔' : /Líder eliminado/.test(s) ? '☠' : /PV/.test(s) ? '★' : /carta|Carta/.test(s) ? '🃏' : /Atrición|atrición/.test(s) ? '❄' : /Moscú|ciudad|Holy/.test(s) ? '🏰' : /dado|Dado/.test(s) ? '🎲' : /marcha|Marcha|mueve/.test(s) ? '🥾' : '•'; }
showLog = function () {
  var S = UI.S; if (!S) return; var b = el('div', 'logbox');
  (S.log || []).slice(-80).forEach(function (l) { var t = typeof l === 'string' ? l : JSON.stringify(l), d = el('div', 'txt'); d.appendChild(el('span', 'lgi', logIcon(t))); d.appendChild(document.createTextNode(t)); b.appendChild(d); });
  popup({ title: 'Registro', body: b, width: 360 });
};

// Exportar / importar todo (partidas, pesos de la IA, modelo de tu estilo, ajustes)
var EXKEYS = ['n1812_saves_v1', 'napoleon1812_weights_v1', 'n1812_hmodel_v1', 'n1812_base_FR', 'n1812_base_RU', 'n1812_snd', 'n1812_confirm', 'n1812_aispeed', 'n1812_tut'];
function exportAll() {
  var o = {}; EXKEYS.forEach(function (k) { try { var v = localStorage.getItem(k); if (v !== null) o[k] = v; } catch (e) { } });
  var blob = new Blob([JSON.stringify(o)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'napoleon1812_datos.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function importAll() {
  var f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = function () { var r = new FileReader(); r.onload = function () { try { var o = JSON.parse(r.result); Object.keys(o).forEach(function (k) { if (EXKEYS.indexOf(k) >= 0) localStorage.setItem(k, o[k]); }); floatText('Datos importados'); popups.slice().forEach(function (p) { p.close(); }); startMenu(); } catch (e) { floatText('Archivo no válido'); } }; r.readAsText(f.files[0]); }; f.click();
}

// Calidad automática: si los fotogramas van lentos, baja la resolución de render
(function () {
  var last = performance.now(), slow = 0, ratio = null;
  setInterval(function () {
    if (typeof renderer === 'undefined' || !renderer) return; var t0 = performance.now(); needRender = true;
    requestAnimationFrame(function () { var dt = performance.now() - t0; if (dt > 55) slow++; else slow = Math.max(0, slow - 1); if (slow >= 4) { slow = 0; ratio = ratio || renderer.getPixelRatio(); if (ratio > 1) { ratio = Math.max(1, ratio - 0.5); renderer.setPixelRatio(ratio); resize(); } } });
  }, 2500);
})();

window.addEventListener('load', function () {
  var bs = document.getElementById('bSnd');
  function lab() { if (!bs) return; var m = SFX.mode; bs.querySelector('b').textContent = m === 2 ? '🔊' : m === 1 ? '🔉' : '🔇'; bs.querySelector('small').textContent = m === 2 ? 'Música' : m === 1 ? 'Efectos' : 'Mudo'; }
  if (bs) bs.onclick = function () { SFX.cycle(); lab(); }; lab();
  var sel = document.getElementById('actSel'); if (sel) { var o = document.createElement('option'); o.value = 'bSnd'; o.textContent = '🔊 Sonido'; sel.appendChild(o); }
  try { if (!localStorage.getItem('n1812_tut')) setTimeout(showTutorial, 1200); } catch (e) { }
});
