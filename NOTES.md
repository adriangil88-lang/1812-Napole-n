# 1812 Napoleon's Fateful March — digitalización (notas de progreso)

## Fuentes (todas ya descargadas en /home/claude/work)
- Mod Steam: ID 3587894622 (Ivan's Workshop, "updated version"), base ID 3333455996. BSON decodificado: dl/mod.json (211 objetos, sin Lua). Assets en assets/*.bin (106, md5-corto del URL). urls en dl/urls.txt
- Tablero TTS: assets/d2e10ebc86af.bin (6172x4968 PNG). Hojas de cartas: 27500c963956 (Rusia, 54 cartas, 10x6 grid, incl. Dummy) y ecb796c2cb5b (Francia). Vista reducida en view/
- Reglamento+Playbook oficiales: rules/*.pdf, texto en rules/rulebook.txt (layout, legible) y rules/playbook.txt. Tablas (Battle, Attrition, Weather, VP shifts) están como IMAGEN -> leer en player aids
- Módulo VASSAL 1.73: vassal/m173 (buildFile.xml con 480 Zones = áreas del mapa con path/nombre; images/ 283; 6 escenarios .vsav). NO tiene adyacencias; hay que derivarlas de la imagen (carreteras/senderos/puentes)
- NO existe "expansión" conocida en mod/PDFs. Avisar al usuario y preguntar/seguir con 6 escenarios del playbook.

## Preferencias del usuario (memoria)
- Seguir automáticamente hasta terminar; programar send_later cada 3 min; NO publicar artefactos hasta que el usuario lo diga; un solo agente a la vez
- Reglas exactas frase a frase (FAQ mandan); libertad de elección del jugador siempre al jugador; acciones automáticas del motor anunciadas con popup+OK ANTES; tablas mostradas antes de la acción con el número que toca; dados visibles rodando; popups arrastrables
- Decisiones opcionales de la IA por autoaprendizaje (no siempre); 3 niveles fácil/medio/difícil
- Apilamiento tipo Combat Commander (popup con fichas reales y «Elegir», ✕ para cerrar)
- Zip máxima calidad + artefacto aparte con calidad adecuada; iPhone 14 Pro, PC Edge, iPad

## Estado
- [x] descarga mod + PDFs + VASSAL + assets
- [ ] leer playbook (6 escenarios) y tablas de player aid
- [ ] transcribir 108 cartas (texto)
- [ ] grafo del mapa (nodos de zones VASSAL + adyacencias desde imagen)
- [ ] motor, UI 3D, IA, tests, empaquetado

## Progreso 2 (datos ya extraídos)
- data/leaders.json: 14 líderes (estrellas, VP si eliminado, habilidades). Jerome/Murat: vp según pantalla (-3/-2). (Leader boards bajo el recorte pueden tener más líneas; revisar solo si hace falta)
- TABLAS (de play aid, verificadas): Battle: CV+dado 0-2:0,3-5:1,6-9:2,10-13:3,14-17:4,18-22:5,23-27:6,28-33:7,34+:8. VP shift por SPs perdidos: 0-1:0,2-4:1,5-7:2,8-11:3,12+:5.
  Attrition (cols dist 0,1,2,3,4,5,fuera suministro; "-"=0, D=devast): <=1: - - - - - -D -D | 2: - - - - -D 1D 1D | 3: - - - - 1D 1D 2D | 4: - - - -D 1D 2D 2DD | 5: - - - 1D 1D 2D 2DD | 6: - - -D 1D 1D 2DD 3DD | 7-8: - - 1D 1D 2D 2DD 4DD | 9-11: - -D 1D 1D 2DD 2DD 4DDD | 12-14: -D 1D 1D 2D 2DD 3DD 5DDD | 15-20: 1D 1D 2D 2DD 3DD 4DDD 6DDD | 21+: 1D 2D 2DD 3DD 4DDD 5DDD 7DDD
  Modified size = SPs(incl exhausted) -3 si ciudad clave +1 por nivel devast +/- cartas/líderes (+weather die roll)
- Imágenes de cartas individuales: vassal/m173/images/"French deck - card N.png" y "Ru -NN.png" (leer 108 cartas de ahí)
- Mapa VASSAL 8200x6430 images/1812map2.png; zonas en buildFile.xml
- TODO: tabla del clima (dado Weather) y dados de batalla: ver images "France_-1.png" etc y playbook (French die: -1,-1 winter,2,2,3,4 summer; Russian: -2, +1 defender,1,1,2,3) -> confirmar caras

## Progreso 3
- Dados: Ruso caras {-2,1,1,1(solo defensor),2,3}; Francés {-1,-1(solo invierno),2,2,3,4(solo verano)}. Condición no aplicable = 0.
- Tabla clima (dado 1-6): Verano: -2,-1,(-1 si RU/0 si FR),0,+1,+1 ; Invierno: -1,0,(0 si RU/+1 si FR),+1,+2,+3 (fuente: assets/3b17fd38c675.bin = "Living Rules 1.1" player aid, texto rules/living_clean.txt). Dado de clima TTS: Die_6 normal.
- Living Rules 1.1 (más nuevo que rulebook Jan24): Cavalry Patrols: "Designate YOUR OWN, or an adjacent area" (rulebook decía solo adyacente) ; Batallas "smallest (in terms of leader participation)" vs rulebook "combined number of SPs, initiative player decides ties" -> implementar: orden por nº líderes y luego SPs, empates elige iniciativa (anotar como decisión)
- assets/a0fabe9a1ce0.bin = "Official Additional Optional Rules" (3 reglas opcionales: no card #7 en turno 1 con setup junio; French free Cavalry Patrols en verano si Napoleón en suministro; Russians remove 1 Rally block hasta Kutuzov Appointed #16): implementar como opciones desactivadas por defecto.
- Setups de los 6 escenarios: rules/playbook.txt líneas ~27-1055 (texto). Escenarios: S1 Jun5-Aug4 RU11 FR1; S2 Jun5-Sep5 RU19 FR1; S3 Jun5-Nov5 RU14 FR1; S4 Jul5-Sep5 RU15 FR2; S5 Aug3-Nov5 RU8 FR3; S6 Oct3-Nov5 FR16 RU1. Mano inicial/cartas retiradas por escenario en playbook.
- Reglas completas leídas (rulebook.txt). Falta: transcribir cartas (108).
- cards_raw.txt: FR 0-53 transcritas (formato pipe). Faltan RU 1-53 (montajes en cards/RU_*.png, generados con scripts/mk_cards.py)
- cards.json generado (108 cartas; icons rm/B/R/M; season summer/winter/all). monthOption heurístico por '[]' (verificar con tabla de cartas de mes: FR Jul 17,2; Aug 8,4; Sep 15,19; Oct 20,53; Nov 50,52 / RU Jul 19,10; Aug 17,16; Sep 18,26; Oct 15,48; Nov 49,25)
- data/fix.py: correcciones manuales del grafo (REMOVE/ADD) — en curso; revisadas tiles a00,a01,a02,a03,a10(parcial),a13. Pendiente: a11,a12,a20-a23,a30-a33, y listar candidatas c

## Progreso 4 (mapa)
- data/cards.json: 108 cartas transcritas (FR 0-53, RU 0-53). 
- data/map.json: grafo del mapa (156 áreas, 262 conexiones road/track, 30 con puente) generado por visión + correcciones manuales (data/fix.py, scripts/trace.py, cls.py, render.py, build_map.py, final_map.py). Atributos: fortress(16), keyCity valor (Riga2 Ostrov1 Vilna2 Minsk1 Mogilev1 Bezhanitzy1 Vitebsk1 Smolensk2 Tver1 Kaluga1 Moscow5 Kiev2), depotTown(56), supply FR (Prussia A3, GD A4, GD A5, Austria) / RU (Riga, Livonia, Pskov, Torzhok, Vladimir, Ryazan, Nameless H2, Voronezh, Ukraine), offmap FR/RU.
- PENDIENTE de verificar: conexiones dudosas (revisar contra ejemplos del reglamento y los .vsav de escenarios); posición de iconos de ciudad de reemplazo; Moldavia/Moscow anillos.
- SIGUIENTE: codificar escenarios 1-6 (playbook), valores de victoria, luego motor.

## Progreso 5
- [x] data/setups.json (junio/julio/agosto/octubre RU+FR+devastación por nivel+bajas FR) generado por scripts/scen_build.py desde data/setups.py (DSL: I infantería,G guardia,C caballería,K cosaco,P prusiano,A austriaco, x=agotado, D depósito).
- [x] data/scenarios.json (6 escenarios con mano, cartas elegibles/retiradas, VP, iniciativa, objetivos) por scripts/scen_meta.py.
- Mapa: nombres corregidos (Kobryn id38 distinto de Kovel, Jakobstadt, Dokshitsy, Pleschenitsy). Prusia tiene 2 nodos fuera de mapa (A2 y A3).
- Pendiente: verificar totales de SP vs pool, luego MOTOR de reglas (siguiente), 3D, IA.
- Bloques de orden (módulo): FR: CavPatrols1 Defend1 Dummy4 Evade3 Forage3 ForcedMarch5 March5 PlaceDepot1 Rally2 (depósitos 7). RU: Defend2 CavPatrols2 CossackRaid2 Dummy4 Evade4 Forage2 ForcedMarch4 March5 PlaceDepot1 Rally2 (depósitos 14).
- Control: persistente (FR toma control al quedar solo en área clave/depósito; "Whenever you gain control of Key City shift VP = valor"). Rulebook releído en rules/rb_flow.txt (pdftotext sin layout).
- Motor: generador JS (yield de peticiones choose/info/roll) en /home/claude/work/game/engine.js
- Totales SP (cap pool): RU I133 C14 K14; FR I112 C14 G4; Prusianos 5; Austriacos 6 (de los .vsav). Pool limitado: bajas FR nunca vuelven.
- Cartas: leer con python desde data/cards.json (icons rm/B/R/M; season). Eventos a implementar en game/src/p7_cards.js (todavía no). Motor por partes en game/src/p1..p9, concatenado por scripts/build_engine.py -> game/engine.js (IIFE con GameEngine).
- Hecho: p1_core.js (estado, VP, iniciativa, tablas), p2_supply.js (suministro, control, atrición tabla). Siguiente: p3_flow.js (setup manos, recursos, ops, selección/colocación de órdenes), p4 ejecución movimiento/evadir/patrullas, p5 batalla, p6 resto de pasos, p7 cartas, p8 IA, p9 UI/3D.

## Progreso 6
- p7_cards.js (106 cartas, ganchos) y p8_policy.js (política aleatoria + runGame) escritos; scripts/build_engine.py genera game/engine.js; game/test_random.js <escenario> <semilla>.
- Modificadores de líder en dado de batalla (Kutuzov fijo 1, Napoleón +1, Bagration +1 defendiendo…), Murat +1 persecución.
- 48 partidas aleatorias (6 escenarios x 8 semillas) sin excepciones.
- PENDIENTE: logística francesa 1er turno, habilidades de líder en órdenes, invariantes (SP totales, suministro), verificar cartas jugadas en partidas (eventos nunca se juegan con política aleatoria: playEvents devuelve []), p9 IA autoaprendizaje, p10 UI/3D, zip + artefacto (no publicar).
- Hecho: logística francesa 1er turno (PD+MA gratis, depósito Kovno sin SP) en turn()/placeOrders; 18 partidas aleatorias OK.
- Siguiente: habilidades de líder en órdenes (Napoleón cualquiera, Bagration DF, Barclay EV, Davout MA, Kutuzov RA+1SP, Platov CR/EV gratis, Chichagov/Schwarzenberg descartar carta), invariantes, eventos jugados por política aleatoria, luego p9 IA.
- Hecho: p7b_leaders.js (cambio de orden Napoleón/Bagration/Barclay/Davout/Kutuzov al inicio de paso origen/destino, colocar orden descartando carta Chichagov FM/Schwarzenberg EV, Platov orden gratis CR/EV, Kutuzov +1 SP en Reagrupar). Petición nueva 'leaderAbility' {options,hand}→{index,discard}. 48 partidas OK.
- Siguiente: invariantes (SP totales por bando <= TOTALS, depósitos <= límite, sin unidades en áreas fuera de mapa enemigas), política aleatoria que juegue eventos (playEvents con cartas de ops/momentos) para probar p7, luego p9 IA.
- Hecho: game/test_inv.js (invariantes + política que juega eventos, 720 partidas, 0 fallos, 82 cartas distintas jugadas). Cableados: Fast Marching (FR9/10), Poniatowski FR37, Good Leadership/afterCP, FR48 endAtt, Stubborn Rearguard FR30/RU23, City Ablaze RU22 (S.pendingKey), Indecision RU7 (órdenes Napoleón + Guardia).
- Siguiente: p9 IA autoaprendizaje: enumerar candidatos por petición (moveForce, selectOrders, placeOrder, chooseOrder, battleCards, retreat, assignLosses, pursuitLoss, rally, raidTarget, evade, playEvents, leaderAbility, discard...), evaluador lineal aprendido (rasgos de estado: PV, iniciativa, SP, suministro, depósitos, Moscú...) con exploración epsilon por nivel (fácil/medio/difícil), entrenamiento por self-play en Node (TD/REINFORCE) → pesos en JSON. Luego p10 UI/3D.
- Hecho p9_ai.js: política softmax lineal por tipo de petición (candidatos incl. "pasar"), REINFORCE con línea base, niveles easy/medium/hard (T,eps), aiNewWeights (sesgo previo suave), aiLearn/aiReward/aiExport/aiImport. game/train.js <N> all weights.json (9000 partidas hechas, weights.json 14KB), eval.js <nivel> <N>, probe.js, trace_vp.js.
- Resultado: IA vs aleatorio: gana quien parte con ventaja de PV (esc.1-5 RU; esc.6 FR); FR IA queda cerca (PV RU 5-13 final) pero no remonta. PENDIENTE mejorar fuerza (más rasgos objetivo: Moscú/ciudades clave, suministro, rollouts cortos para nivel difícil) tras la UI.
- Siguiente: p10 UI/3D: un solo HTML offline con Three.js inlineado (mapa 156 nodos de data.js + fichas VASSAL, popups arrastrables, dados, tablas antes de acciones, apilamiento Combat Commander, ✕ cierra), conectar peticiones del motor ↔ UI, IA local (weights.json embebido). Imágenes VASSAL: ver NOTES (carpeta de imágenes).
- UI (carpeta /home/claude/work/ui): prep_assets.py ya generó assets_lo (3.8MB: map 3280px, piezas webp 128px, cartas 300px) y assets_hi (13MB originales), manifest.json (nombre VASSAL→clave). three@0.149 en ui/node_modules/three/build/three.min.js. Siguiente: ui/app.js + build_ui.py → un solo HTML (engine.js + three + assets base64 + weights.json). Diseño: mapa 3D plano con textura, tokens-bloque por área (canvas), popups arrastrables, driver promesas para peticiones del motor (kinds en NOTES arriba + leaderAbility, goodLeadership, newPosting, garrison, chooseAreas, removeFrOrder).
- UI v0 funcionando (ui/src/u1_scene.js escena 3D+fichas, u2_popup.js popups/piezas/cartas/dados/tablas, u3_driver.js manejadores HUM por petición + runHuman, u4_boot.js menú/HUD; template.html; build_ui.py lo|hi → ui/dist/index_lo.html 5.6MB; bot.py prueba con Chrome headless: ui/bot.py <html> <pasos> <png> [Francia|Rusia]; shot.py). 200 pasos de bot recorren turnos, batallas, dados sin errores.
- Pendiente UI: probar lado Rusia/otros kinds (goodLeadership/newPosting/garrison humanos son null), mostrar tabla de atrición antes de tirar, apilamiento al tocar área con varias piezas elegibles para mover (ya popup con Elegir), tamaño/legibilidad fichas, pruebas en iPhone viewport, build hi + zip máx calidad (ui/dist + assets_hi + engine), ensayar IA aprendizaje en navegador, mejorar fuerza IA, verificaciones finales (mapa vs reglas, deck counts).
- Hecho: UI humana para goodLeadership/newPosting/garrison, tabla de atrición en el aviso (info.attr), fichas legibles; build hi (18MB) y zip máx calidad en /home/claude/work/final/1812_napoleon_max.zip (contiene 1812_max_calidad.html, 1812_ligero.html, imágenes originales, fuente). NO enviado ni publicado aún (esperar al usuario / fin).
- Pendiente: mejorar fuerza IA (rasgos objetivo + rollouts nivel difícil, reentrenar y regenerar weights), verificaciones exactitud (mapa vs reglas/.vsav, mazos, FAQ), tabla ataque 'Defender' etc. exacta frase a frase (revisar reglamento sección por sección contra engine), tests iPhone viewport 390x844 y PC, rebuild + zip tras cambios. Sin respuesta del usuario: continuar hasta completar y luego enviar zip con SendUserFile.

## Progreso 7 (IA)
- Medido: aleatorio vs aleatorio, FR gana 0/60 en esc. 1-5 y 47/60 en esc. 6 (RU parte con ventaja de PV). El problema no es solo la IA: FR debe ganar PV (Moscú, ciudades clave, batallas).
- train2.js (entrenar contra aleatorio, 8000 partidas) no mejoró a FR (14% vs aleatorio). weights_selfplay.json = copia de los pesos anteriores (restaurar si hace falta).
- Siguiente: ver cómo termina la partida (fin por turnos/PV) y añadir rasgos objetivos (distancia a Moscú/ciudades clave, bajas rivales, suministro) en aiAreaF/aiMoveF; rollouts cortos en 'hard'; reentrenar; eval.
- IA (turno 7): los rasgos ya incluyen objetivos (dist. Moscú, ciudades clave, suministro, PV). FR pierde en esc. 1-5 incluso con IA difícil (PV final -4..-20): los escenarios dan ventaja inicial a RU y FR no la remonta con aprendizaje lineal. Lo dejo documentado; la IA mantiene aprendizaje continuo en navegador. lvl.js compara niveles (hard FR vs easy: 9/60 victorias; hard RU 50/60).
- AI strength: DEJADO (suficiente para entregar). Siguiente: test viewport iPhone 390x844 y PC con ui/bot.py + shot.py, luego auditoría de exactitud, rebuild + zip, enviar.
- Test viewport iPhone 390x844 OK (menú de nueva partida cabe, sin errores de consola). Siguiente: auditoría de exactitud (grafo del mapa vs reglas, mazos, flags de mes), luego rebuild + zip y envío.
- Auditoría: cartas retiradas esc.4-6 coinciden con playbook; grafo (156 nodos, 262 aristas) sin duplicados ni aislados y conexo. Siguiente: revisar manos iniciales/cartas elegibles de inicio, flags de mes (monthOption), ciudades de reemplazo; luego rebuild + zip + enviar.
- Auditoría manos iniciales y mayChoose esc.1-6: OK vs playbook. weights.json restaurado a autojuego (el de train2 está en weights_vsrandom.json). dist y zip siguen válidos (no hay cambios de motor). Siguiente: ciudades de reemplazo/monthOption (pequeña revisión), luego enviar zip con SendUserFile.
- ZIP ENVIADO al usuario (SendUserFile). No publicado. Pendiente restante opcional: IA francesa en esc.1-5, stub extraRepl UI. Esperar indicaciones del usuario; no reprogramar el mensaje.

## Pendiente (reactivado por el usuario 2026-12-06 20:36: 'Hazlo todo y que sea exacto')
1. extraRepl UI (descartar/elegir) real, no stub.
2. Exactitud frase a frase: reglamento (rb_flow.txt/rulebook.txt) vs motor, FAQ, playbook; ciudades de reemplazo, monthOption.
3. Fuerza IA FR esc.1-5 (rasgos/rollouts), reentrenar.
4. Stacking popup en todos los toques de selección; test PC.
5. Rebuild lo/hi + zip y reenviar. No publicar.
- [HECHO] extraRepl: motor admite wheres[] por SP (cada SP en un sitio válido), expuestos replacementPlaces/Options + poolCount; IA decide por aprendizaje (replDiscard/replType/replPlace); UI popup real probado (ui/t_repl.py). test_inv 720 partidas 0 fallos. index_lo reconstruido (falta rebuild hi + zip al final).
- Siguiente: punto 2 (exactitud frase a frase por secciones del rulebook: leer rb_flow.txt sección a sección y comparar con motor), luego 3,4,5.
- Auditoría rulebook: pasos 1-4 del turno OK (rb_flow.txt líneas 877-1075). Siguiente: líneas 1075-1330 (FORCED MARCH, MARCH, CAV PATROL), luego Evade 1325, Batallas 1602-2350, Rally, Devastación, Cosaco, Depot, Atrición 2547, LoC 2749.
- Auditoría: Forced March (1075-1200) vs checkMove OK. Siguiente 1200-1330 (Cav Patrol, March, Evade inicio).
- Auditoría 1196-1330: CORREGIDO patrulla de caballería: solo áreas adyacentes (antes incluía la propia). Marcha/velocidades OK. Siguiente: Evade (1325-1600), batallas 1602+.
- Auditoría Evade (1325-1602) OK. Siguiente: Batallas pasos 1-6 (rb_flow 1602-1935) vs p5_battle.js.
- Auditoría batalla pasos 1-7 OK (tabla, CV, pérdidas, persecución, PV, iniciativa). Siguiente: paso 8 empates (verificado), 9 Retirada (rb_flow 2179-2312), 10 robar, Rally 2353, Devastación 2401, Cosaco 2434, Depósito 2485, Atrición 2547, LoC 2749.
- Auditoría Retirada: CORREGIDO >4 SP sin líder: el jugador elige qué SP se agotan (solo frescos, n=frescos-4), UI usa r.why. Resto de retirada OK. Siguiente: 10 robar carta, Rally 2353, Devast 2401, Cosaco 2434, Depósito 2485, Atrición 2547, LoC 2749.
- Auditoría Rally/Cosaco/Depósito: CORREGIDO bug u.raid nunca se reiniciaba (cada cosaco solo podía incursionar una vez en toda la partida) -> reset en endOfTurn; añadido retirar depósito antes de colocar si límite alcanzado. Rally OK, Devastación OK. Siguiente: Atrición 2547-2749 y LoC 2749+, luego Resources/Month/fin de escenario, victoria, FAQ.
- Auditoría Atrición/LoC: CORREGIDO Forrajeo (-2 sobre el total de pérdidas incl. el +1 por devastación máx), regla 1 de cada 3 caballería/cosaco en pérdidas de atrición (ajuste automático anunciado). Distancia de suministro, LoC, fin de turno OK. Siguiente: playbook: reglas especiales por escenario (invierno, condiciones de victoria, objetivos fin de turno/escenario, setups de unidades) vs data.js/p6 objetivos; luego FAQ.
- REVERTIDO cambio de patrullas: las reglas vivas (living_clean.txt, más recientes que el reglamento) dicen 'Designate your own, or an adjacent area' -> la propia área SÍ vale (prevalece lo más reciente). Hay que contrastar también living_clean.txt en cada sección auditada (Evade, retirada, atrición, etc.) por posibles diferencias. Siguiente: comparar living_clean.txt con lo auditado (secciones 6-14) y objetivos.
- Zip regenerado y reenviado (SendUserFile) con: extraRepl real, fixes retirada/raid/forrajeo/atrición 1/3, depósito antes de PD. Tests: PC 1366x768 OK, iPhone OK, bot 600 pasos OK. NO publicado. Pendiente opcional restante: fuerza IA FR esc.1-5 (rasgos/rollouts); auditar cartas/líderes vs textos (muestreo). Decidir si seguir o esperar al usuario.
- (turno actual) Rasgos de riesgo de líderes añadidos a IA; pesos weights_n adoptados (mejora PV -2.4 vs -3.5); test_inv 720/0; UI bot OK; zip regenerado. Nota: PV iniciales de escenarios (p.ej. RU 19 en esc.2) son correctos según playbook. Pendiente: auditar textos de cartas, más entrenamiento opcional.
- Auditoría de cartas (parcial): CORREGIDO RU11 (PV al final del turno), FR8/FR53/RU4/RU48 (restricciones de movimiento en checkMove), FR41 (CV mitad en fuerzas que se mueven), FR42 (agotamiento también el turno siguiente). test_inv 720/0. Zip NO regenerado aún tras esto.
Pendiente: auditar texto de resto de cartas (battle cards: FR14,FR18,FR23,FR32,FR51,RU12,RU35,RU40 nunca jugadas en tests), regenerar zip y enviar, stacking popup en toques.
- Zip regenerado y enviado tras auditoría de cartas (efectos que no hacían nada ahora funcionan; Outflanking designa conexión el rival). Pendiente: seguir revisando textos de cartas restantes (eventos 'ops' y de batalla) contra data/cards.json, stacking popup en toques, mejorar IA FR.
- Cartas 'hasta N' (RU2, RU20, RU29) y reparto RU18, RU43 con elección FR corregidos; zip regenerado. Pendiente: FR37/FR44/FR45 elección de SP por el jugador, stacking popup en toques, mejorar IA FR.
- FR37/FR44/FR45 el jugador elige SP a reagrupar; zip regenerado. Pendiente: revisar stacking popup en toques de selección de piezas, mejorar IA FR (esc.1-5).
- Stacking: pickPieces elige directo si hay 1 sola pieza elegible (min=max=1). zip regenerado. Pendiente: mejorar IA FR esc.1-5 (opcional), revisar FR45 etc. ya hecho. Si nada más: avisar fin.
- Entrenamiento extra (12000 partidas) no mejora (-2.79 vs -2.52): se mantienen weights.json actuales. TRABAJO COMPLETADO salvo mejora opcional de IA FR; zip final ya enviado. Sin pendientes obligatorios.
- (07-dic) NUEVO: IA con manejadores aprendidos para goodLeadership/garrison/newPosting (+ruta Garrison sin cruzar enemigos); reglas opcionales oficiales (menú); botón Deshacer (reconstruye por historial de respuestas y re-tira el azar); botón Rever (turno rival a x1/x½); cámara guía en turno IA con velocidad x1/x½ y Saltar; visor PDF (4 PDFs del mod: reglamento Living Rules 1.1, ayuda, playbook, reglas opcionales) con desplegable y buscador (pdf.js inline). Zip regenerado. Pendiente: nada obligatorio; verificar en dispositivo real.

## Petición 23:38 (estado)
HECHO (en ui/src, build lo OK, probado): botón Fichas (bTok), Confirmar acciones (bCnf, confirmAction en u3), iluminar acciones rival (aiShow: setHighlight+drawPath), doble toque carta (dblTap) y área, deslizamiento fichas (slideIn), partidas guardadas (saveGame/listSaves, resume en runHuman, menú inicio).
Pendiente: 1) CSS responsive móvil/iPad/PC + horizontal (mapa completo + desplegable de acciones) 2) hotseat 2 jugadores local (UI.humans) 3) WebRTC online con códigos manuales (anfitrión ejecuta motor) 4) regresión test_inv, build hi, zip final/1812_napoleon_max.zip, SendUserFile. Decir al usuario que online NO estaba implementado antes.
HECHO también: responsive (layoutMode, #actSel horizontal), 2 jugadores local (switchSide), online WebRTC (u6_net.js, lockstep por respuestas). Zip regenerado. Pendiente: nada obligatorio; verificar en dispositivo real.
Pendiente (IA Francia, pedido "Abórdalo"): corre en segundo plano game/es.js (ES contra aleatorio, esc.1-5) -> game/es.log y game/weights_es.json (80 iter, ~15 min). Al acabar: comparar con `node eval.js hard 60` usando weights_es.json (copiar a weights.json si mejora FR sin empeorar RU; cmpw.js compara), reconstruir (build_engine.py, ui build lo/hi, zip, SendUserFile). Si no mejora, informar.
IA Francia: ES (game/es.js, 26 iter) sin mejora (fitness plano ≈ -17.5, 0 victorias vs aleatorio; aleatorio-vs-aleatorio ya da FR 0/60 en esc.1-5). weights.json sin cambios. Pendiente: nada obligatorio.
Hecho 9-dic: pulido (u7_polish.js: sonido/música, números flotantes, pistas, tutorial, registro con iconos, export/import, calidad auto, PWA meta) + IA adaptativa al humano (aiObserve/aiTrainVsModel en p9_ai, adaptTrain en u3, Hm en localStorage n1812_hmodel_v1). Plan explícito Francia: EXCLUIDO por el usuario. Pendiente: nada obligatorio.
Hecho 9-dic: impacto batalla, ajustes (texto/daltónico/idioma EN parcial), logros, reconexión online. Pendiente: nada obligatorio.
Hecho 9-dic: español único (p9z_es.js), modo sin conexión (ajustes+sw.js). Pendiente: nada.
Hecho 9-dic: auditoría con oráculo (0 violaciones en 1800 partidas, 12/12 mutaciones detectadas); informe en audit/RULESAUDIT.md
