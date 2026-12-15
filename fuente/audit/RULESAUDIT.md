# Auditoría con oráculo independiente — 1812 Napoleon's Fateful March

Ejecutar: `node audit/oracle.js <partidas> <semilla>` · mutaciones: `node audit/mutate.js`.
El oráculo no reutiliza código del motor: recalcula desde las tablas/reglas del Living Rules 1.1 y las tarjetas de líder.

## Cubierto (partidas IA vs IA y política aleatoria, 6 escenarios)
Tablas (batalla, PV, atrición, dados), PV y marcador, movimiento (velocidades, Platov, Alexander), clima y invierno,
atrición (distancia simultánea, tamaño modificado, Tormasov/Murat, forrajeo, desbordamiento), batalla sin cartas
(CV, dado, pérdidas, fortaleza, Riga, Defender, ganador, empates), persecución, PV por eliminados, iniciativa.
Mutaciones: 12/12 detectadas.

## Violaciones reales corregidas en el motor
Atrición simultánea; Tormasov (−2) y Murat (+1) en atrición; mando de Platov (solo caballería/cosacos, límite 4 SP);
Alexander debe moverse con otro líder; elección de comandante en empates de estrellas.

## Falsos positivos del oráculo (corregidos)
Modelo de pérdidas reales (1 por SP fresco), distancia con nodos fuera de mapa, Riga −1 rusas, Retaguardia obstinada (FR30/RU23).

## Ampliación (9-dic, 2ª pasada)
- Preparación de los 6 escenarios: `audit/parse_setup.py` extrae las tablas del PDF del playbook y `audit/cmp_setup.py` las compara con el motor (unidades, agotados, depósitos, líderes): 0 diferencias.
- Escenario (oráculo): inicio, último turno, PV/iniciativa inicial, mano, cartas retiradas, mazos por estación (verano/invierno), objetivos de fin de turno y de escenario, ganador, muerte súbita.
- Fase de recursos: reemplazos gratuitos, reemplazos adicionales (forma, lugar, suministro), carta del mes.
- Cartas: efectos de PV/iniciativa de 9 cartas (FR1, FR2, FR3, FR15, RU2, RU15, RU20, RU22, RU48) y pila final (retirada/descarte) de toda carta jugada.
- Real corregido: tras muerte súbita el marcador de PV quedaba descender de 20 a 19 (ahora se congela).
- Mutaciones: 18/19 detectadas; la de «Moscú en invierno» no se activa en 400 partidas (situación rarísima).

## Sin verificar de forma independiente
Resto de efectos de cartas (≈95; solo PV/iniciativa y pilas están auditados), tamaño de mano durante la partida, evasión/retirada/rally/incursión/depósitos,
habilidades de líder no listadas. Ambigüedades documentadas: orden forrajeo/+1 desbordamiento, persistencia del control.

## Rendimiento
≈3,5 s por 60 partidas; 600 partidas ≈ 35 s.

## 3.ª pasada (9-dic, "Verifícalo con el oráculo")
Cubierto ahora (0 violaciones en semillas 5000–31000, 600 partidas c/u):
- ~30 cartas de batalla: rango de valor de combate (BAT-CV-CARD) y modificadores de pérdidas (BAT-LOSS-CARD), incl. RU28 (−3 por conexión de pista), RU32+FR16 (+1 extra), FR36 (×2 hasta 3 infantes, también con SP recuperado por FR50), fortaleza +1 con recuperación FR33/FR50.
- Fallos reales del motor corregidos: «Defender» exigía infantería fresca; FR28/RU33 sin comprobar infantería/duplicar; FR33 recuperaba antes del CV en vez de antes de asignar pérdidas; FR35 (recuperación tras la batalla) no estaba implementada; FR33/FR35/FR50 elegían ellos el SP (ahora elige el jugador, la IA por aprendizaje); muerte súbita seguía moviendo PV.
- Falsos positivos del oráculo corregidos: campo `track` ausente, RU28 usaba las conexiones del rival, RU32+FR16.
Mutaciones: 20 detectadas salvo «objetivo Moscú invierno» (necesita ≥400 partidas) y combinaciones raras (RU32+FR16, FR36 con ≥3 infantes) no detectables en barridos cortos.
Sin verificar aún: ~60 cartas no de batalla (órdenes, colocación, movimiento de líderes, depósitos/atrición), tamaño de mano durante la partida, evasión/retirada/incursión/depósitos, habilidades de líder no listadas, y las dos ambigüedades (SP prusiano/austriaco como infantería en reemplazos; orden de forrajeo vs +1 de desbordamiento), que siguen documentadas con la interpretación de diseño.

## 4.ª pasada (13-dic)
- Nuevos módulos del oráculo: cartas no de batalla (CARD-FX/LEGAL/VP/INIT), órdenes (ORD-*), evasión (EV-*), retirada (RET-OPT, RET-NOPATH, RET-EXH).
- Fallos reales del motor corregidos: FR3 contaba líderes retirados por preparación/cartas; `ent` (conexiones usadas) no se reiniciaba entre turnos; RU47 no contaba eliminaciones para PV; reemplazos extra en depósito de zona controlada por el enemigo.
- Falsos positivos del oráculo corregidos: FR23 (cuenta las conexiones del atacante ruso), retirada del defensor (conexiones usadas por unidades ya eliminadas), RU28, RU32+FR16, RU17 fuera de mapa.
- Mutaciones: detectadas todas salvo "objetivo Moscú invierno" y "retirada sin camino: mitad abajo" (evento muy raro en partidas normales).
- Sin verificar aún: rally, incursión cosaca, depósitos/forrajeo, ~25 cartas no de batalla (FR4, FR8–10, FR22, FR25, FR37, FR39–46, FR49, FR53, RU1–2, RU4, RU6, RU10–11, RU13–14, RU20–21, RU24–27, RU29–30, RU42–46, RU48–49), habilidades de líder restantes, y las dos ambigüedades documentadas.

## 5.ª pasada (14-dic) — «Verifica todo»
Módulos nuevos del oráculo: retirada (RET-*), habilidades de líder (LDR-ABIL: opciones exactas, solo el comandante, paso, marcadores), Reagrupar (RAL-*), Incursión cosaca (RAID-*), Colocar depósito (PD-LEGAL, PD-EXEC en el momento de ejecución) y efectos de ~25 cartas más (FR37, FR39, FR40, FR44, FR45, RU2, RU10, RU13, RU20, RU21, RU24, RU29, RU30, RU43, RU44, RU48, RU49, flags de depósito de FR41/RU45).
Fallos reales del motor corregidos:
- Las habilidades de líder que cambian/colocan órdenes las podía usar un líder que no era el comandante del área (Antigüedad); igual con el bonus de Kutuzov en Reagrupar.
- Incursión cosaca exigía un cosaco fresco; el reglamento solo pide un SP cosaco presente (sí limita 1 incursión por cosaco y turno).
- RU43 eliminaba 1 SP agotado por pérdida; una pérdida de atrición elimina 2 agotados.
- RU25/26 contaba todos los SP en marcha forzada del destino, no solo la fuerza que se movió.
- FR39 permitía elegir áreas donde la pérdida no podía aplicarse.
Falsos positivos del oráculo corregidos: FR23 (cuenta las conexiones del atacante), retirada del defensor (conexiones de unidades eliminadas), FR38 (mitad de los 8 SP de mayor valor), PD-EXEC (orden de ejecución dentro del paso).
Mutaciones: 27 de 30 detectadas; sin detectar (eventos muy raros): objetivo de Moscú en invierno, retirada sin camino con número impar de frescos, Kutuzov con un líder de más rango en la misma área.
Interpretaciones documentadas: (1) Colocar depósito acepta como destino de la línea un depósito amigo o una fuente de suministro; (2) Guardia Imperial no cuenta como infantería para Reagrupar x2; SP prusianos/austriacos sí; (3) Forrajeo y +1 por desbordamiento de devastación: el oráculo acepta ambos órdenes; (4) cada líder usa su habilidad de órdenes una vez por turno.
Sin verificar frase a frase todavía (solo comprobaciones de marcadores/orden): FR4, FR8, FR9/10, FR22, FR25, FR41 (movimiento), FR42, FR43 (coste en cartas), FR46, FR49, FR53, RU1, RU4, RU6, RU11 (efecto de PV de ciudad clave), RU14, RU25/26 (pérdidas), RU27, RU42, RU46; habilidades de movimiento de Platov (solo caballería/cosacos).

- 6.ª revisión (14-dic): lectura frase a frase de FR8, FR22, FR25, FR41–43, FR53, RU1, RU4, RU11, RU27, RU42 contra el motor sin discrepancias; corregido FR4 (las fuerzas rusas que salen del área por Evadir también dan 1 PV).

## 7.ª revisión (14-dic)
Fallos reales corregidos: FR46 (quien decide quién ejecuta primero era ignorado; momentos RA/CR/PD nunca se ofrecían), RU4 (todas las Marchas forzadas rusas primero), FR9/FR10 y FR37 (el jugador elige el SP), FR4 también al Evadir, RU1 hacía que Francia perdiera un SP al evadir Rusia (flag compartido con FR49), RU6 «La retirada de Bagration» no estaba implementada (ahora: Bagration debe acabar en Ciudad Clave/Depósito ruso y las fuerzas adyacentes pueden unirse).
Nuevas comprobaciones: EV-FR49 en el oráculo; audit/test_ru6.js (300 casos dirigidos: todas las fuerzas acaban en el mismo destino válido).
Sin verificación automática aún: ORD-ALT genérico (alternancia de órdenes), FR9/FR10 (agotamiento exacto), RU14, RU25/26 (fórmula de pérdidas), RU46, FR41–43, límite de mando de Platov.

Añadido después (14-dic): ORD-ALT (quién decide primero + alternancia + RU4 todas primero; 7250 comprobaciones, mutación detectada), FR9-EXH (agotamiento exacto de Marcha rápida), RU25-LOSS (pérdidas = ceil(SP/5) + conexiones de camino), límite de mando de Platov en MOVE.
Sin verificación automática aún: RU14, RU46, FR41–43 (solo cubiertos por las comprobaciones generales de atrición/movimiento), reglas fijadas por interpretación.

Última pasada (14-dic): EW-EXH (RU14/FR42: exactamente 1 SP fresco agotado por fuerza, Caballería primero en RU14; ahora lo elige el jugador), FR41 (máx. movimiento 1 en MOVE), RU46 y FR43 ya cubiertos por ATT-SIZE y PD-EXEC, falso positivo INIT corregido (el texto de «Fase de recursos» ya incluye el desplazamiento de invierno).
Pendiente de verificación independiente: solo las reglas fijadas por interpretación (documentadas arriba).

Segundo oráculo (audit/oracle2.js, 14-dic): escrito aparte de oracle.js, trabaja por transiciones de estado. Comprueba conservación de fichas, coherencia de listas, límites de depósitos/PV/iniciativa/devastación, que al empezar cada turno no queden SP de ambos bandos juntos, que la fuerza movida acabe en origen/destino sin arrastrar otras SP, y con fuzz que el motor rechace rutas más largas que la velocidad (mutación de velocidad detectada).

Tercer oráculo (audit/oracle3.js, 14-dic): invariantes globales y pruebas metamórficas: determinismo (misma semilla y política → mismo estado final), conservación de cartas (sin duplicadas; total constante salvo la entrada de cartas de invierno y el cambio verano/invierno de octubre), líderes (no quedan solos con SP enemigas frescas), coherencia del final de partida, tiempo monótono y estado serializable en JSON. Mutación de no determinismo detectada. No recalcula combate ni atrición (eso lo hace oracle.js).

Cuarto oráculo (audit/oracle4.js, 14-dic): completitud y solidez del movimiento por enumeración. En cada orden de movimiento prueba miles de fuerzas y rutas con un modelo propio (velocidad, fijación por SP enemigos, detenerse al entrar en área enemiga, áreas fuera de mapa, conexión de entrada enemiga, máx. 4 SP sin líder) y compara con checkMove en ambos sentidos (motor demasiado laxo / demasiado estricto). 6 de 6 mutaciones detectadas. Quedan fuera los efectos de cartas que cambian el movimiento y los líderes Alejandro/Platov (cubiertos por oracle.js).

## Quinto oráculo independiente (oracle5.js) — ejecución de órdenes
Modelo propio sobre S.areas[a].orders: (O5-SEQ) orden de pasos FM→CP→MA→EV→RA→CR→PD; (O5-OPT/O5-AREA) las opciones ofrecidas en cada chooseOrder son exactamente las órdenes pendientes de ese tipo y bando (completitud y solidez) y están en el área correcta; (O5-ALT) alternancia estricta salvo "todas primero" (RU4); (O5-ONCE) una orden no se elige dos veces; (O5-CLEAN) no quedan órdenes del turno anterior. Mutaciones detectadas: sin alternancia (192), opción omitida (514), orden no marcada hecha (cuelgue). 1200+ partidas sin violaciones.
Interpretación documentada (no violación): una orden sin SP amigos en su área sigue ocupando un turno de alternancia (conserva el engaño; la regla dice que se retira al final del turno y que se coloca aunque sea imposible). Aparece como contador informativo O5-EMPTY.
