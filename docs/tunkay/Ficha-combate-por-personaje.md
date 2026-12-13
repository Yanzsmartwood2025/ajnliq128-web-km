# La Flama Blanca: ficha para diseñar movimientos por personaje

## Joziel: estado
- **Simple (no se toca):** puño ligero → puño fuerte → Gancho Espiral → Rodilla de Flama. Con flama azul en los cuatro contactos.
- **Variante con proyectil:** ligero → fuerte → Proyectil de Flama → Gancho Espiral → Rodilla de Flama. El proyectil tiene salida, viaje y recepción; no sustituirlo por una explosión puesta sobre el rival.
- **Agarre en suelo / Doble Impacto:** entrada de pie, primer jalón e impacto, segundo golpe al ras del suelo y lanzamiento. Usar la misma escala y los sprites aprobados de ambas.
- **Súper aéreo (prototipo privado):** confirmación con gancho cerrado y flameo en espiral; tres contactos aéreos: impulsa, cruza y sujeta por la espalda, estallido de flama azul con caída. Al aterrizar, risa propia. La apertura no suma un cuarto impacto. Cada contacto conserva su propio sonido; risa al final, no en el agarre.
- **Infinita sin escape (entrenamiento):** la rodilla deja una ventana al tocar el suelo para volver al ligero, en la esquina. Después de conectar se bloquean rompedor y recuperación aérea hasta que el ejecutante pierde la cadena. Sigue siendo posible bloquear la apertura. Sin cronómetro ni KO en esta prueba; nada alterado en el combate normal.
- **Por revisar:** evasión neutral, rodar hacia delante/atrás, recuperación aérea y cruce defensivo; documentarlos además del agarre ofensivo.

## Lo que se traslada a Aria, Nayla y Lore
| Personaje | Firma que se conserva | Siguiente especificación, aún no instalada |
|---|---|---|
| Aria | Trenza original, energía blanca de 0 y 1 | Cadena corta propia, infinita de esquina con pulsos, agarre de frente/espalda y evasión con destello de código. |
| Nayla | Baquetas, lentes blancos, destello de sonido | Cadena con baquetas, repetición de esquina por ritmo, agarre y esquiva con onda de sonido. |
| Lore | El fuego de Lore no es la flama azul de Joziel | Cadena propia, agarre y evasión que no tapen la cara; llama con volumen y brasas. |
| Beat | Cráneo digital, sin tratarlo como humano | Completar los sprites jugables primero; después asignar ficha y rutas. |

## QA para cada nueva fila
- Registrar video, celdas RGBA por dirección, alturas/escala, punto de apoyo y partes asimétricas (tatuaje/trenza).
- Separar entrada, alcance, impacto real, recuperación y salida. Verificar al menos centro, esquina, ambos lados, acierto, bloqueo, fallo y entrada tardía.
- Lista mínima defensiva: esquiva sin desplazamiento, rodar adelante y atrás, recuperación desde vuelo, cubrirse y cruce defensivo. Definir si un combo normal se rompe; una infinita sin salida no debe propagarse al modo normal.
- Guardar llamadas de sonido: carga, ascenso, contacto ligero, alcance atrás, estallido final, suelo y risa/voz. El audio de ensayo no autoriza una voz comercial.
- Conservar versión simple aprobada. No desplegar una ruta nueva por estar en video o en el laboratorio.

## Dos poderes nuevos de Joziel (laboratorio V4)
- **Escalera de Flama:** tres patadas altas (la tercera levanta) → proyectil mano izquierda tatuada → proyectil mano derecha → doble mano. Tres celdas de lanzamiento por lado, misma escala y ancla; tres trayectorias distintas, cada impacto más alto que el anterior. El tercero nace de ambas palmas y empuja más lejos. Seis golpes verificados por lado.
- **Sobrecarga Azul:** 6 golpes de entrada → 4 pulsos al cargar → 6 golpes al perseguir → 6 oleadas que empujan → 2 golpes en la esquina → 1 expulsión. 25 contactos; la carga visual se ve entre fases, no corta el poder. Efectos de ensayo sin voz. Ambos poderes tienen entrada que se puede bloquear; si no conecta, no consume el medidor. No alteran el súper de tres impactos ni los combos simples.


## Revisión de continuidad V5
- Escalera: el giro deja cargada la cadera, sigue una patada descendente distinta, la bota vuelve al piso, y de esa postura sale el Gancho Espiral. Seis contactos con los tres proyectiles, sin clonar la misma pose de patada.
- Referencia de estructura: [Jinrai Kick de Ken, Capcom](https://news.capcomusa.com/lets/browse/sf6-tgs22-la). Tomar la transición encadenada, no copiar el personaje ni sus sprites.
- Fuego de remate: derivar del fuego que nace de la mano. Núcleo blanco-azul, bordes irregulares, lenguas que se curvan y brasas. No sustituir por aros concéntricos ni picos geométricos.

### Escalera V6: esfera y expulsión
El tercer proyectil se confirma normalmente. Solo en ese impacto se forma la flama redonda alrededor de Aria, que permanece visible dentro: expansión desde donde conecta y retención breve. La esfera se desintegra y la expulsión usa el desplazamiento y la gravedad del motor. No se agrega daño ni un séptimo golpe; el puntaje de daño no cambió. Se mantiene intacta Sobrecarga.

### Escalera V7: lanzamientos ascendentes
La distancia la recorre la flama, no el brazo. Tres salidas a alturas distintas (izquierda, derecha, ambas), con codos recogidos, rostro y pelo visibles. Sube la distancia entre lanzamiento y contacto en cada paso: en la prueba ambos lados recorren aproximadamente 95, 140 y 220 unidades de arena antes del contacto. Los sprites de giro, descenso, apoyo y gancho no cambian. El último proyectil retiene y expulsa a Aria dentro de la esfera; sigue siendo el sexto impacto.

### Escalera V8: lectura en movimiento
Se sustituyeron solo las patadas redibujadas por celdas direccionales originales de giro, patada de aire y gancho. Aria recupera sus cuatro celdas originales de reacción en vuelo, elegidas por altura, velocidad y tiempo. La esfera de fuego se sostiene alrededor de 0,19 s de simulación (más la breve marca de impacto), mueve a Aria durante el agarre y se abre sin aro ni neón. Se conservan las variantes de manos aprobadas del paso anterior.

### Escalera V9: una sola flama
La flama de salida es la textura turbulenta original usada en el puño del Gancho Espiral. Palmas, vuelo y esfera reutilizan esa textura, con capas alrededor de Aria y liberación por el lado de salida. No se agregan aros ni se cambia el reloj de combate, el daño o los sprites de V8.

### Sobrecarga Azul, esfera de tres descargas (laboratorio V10)
Se conservan 25 contactos: 6 de entrada, 4 de carga, 6 de presión, 3 de arrinconar, 3 descargas que hacen crecer la esfera, 2 golpes dentro y 1 expulsión. Joziel se ríe después de que Aria sale, con poses direccionales y una risa sintetizada de ensayo en el MP4; no es su voz definitiva. El remate concentra el daño: Sobrecarga supera a Escalera en la prueba de vida estándar. Escalera V9 mantiene su secuencia y los sprites aprobados. Escalera, Sobrecarga, Doble Impacto y el súper aéreo usan la misma textura azul de Joziel para los efectos nuevos de la prueba.

### Sobrecarga Azul V11: ampliar el círculo que ya existe
La esfera de Sobrecarga usa el mismo render que la cápsula azul de carga de Joziel: borde difuso, vapor y relámpagos. Crece en tres etapas al confirmarse las descargas, termina centrada en Aria y llega a 2,46 veces el tamaño inicial antes de abrirse con la expulsión. No cambia impactos, consumo, secuencia, sprites ni risa, ni reemplaza la flama común del puño en impactos. Escalera se conserva intacta.

### Sobrecarga Azul V12: dos bombas pequeñas y un remate amplio
Se usa directamente el efecto original del proyectil único azul para los tres lanzamientos y la detonación. Las dos primeras descargas no crean burbuja; la tercera amplía el círculo de carga de fondo y encierra a Aria, que queda visible antes de la expulsión. Entre descargas hay aproximadamente medio segundo de simulación y la secuencia completa pasa de 6,75 a 8,43 segundos de juego (sin contar hit-stop). No cambia daño, golpes, risa, sprites ni Escalera. Solo en el laboratorio.

### Sobrecarga Azul V13: campo original de Inferno Azul
Usa las flamas pequeñas del código de la cápsula, los alientos de vapor y los rayos del campo original. Solo la tercera descarga abre todo el campo; queda alrededor de Aria durante dos golpes y, al llegar la expulsión, la propia descarga eléctrica original toma el contacto del motor como destino. El campo se queda fijo y se disipa mientras Aria sale volando. Sin proyectil normal ni su explosión en este remate. Se conserva V12 como prueba histórica.

### Referencia confirmada por Juan: bola de recarga de Joziel
Usar el primer ensayo de Sobrecarga, MP4 de referencia libfile_1f59eab0d7ac8191922a1541d09e7278, no el campo de Inferno V13. Es el efecto centrado en Joziel mientras recarga, con el aura del atlas y el núcleo del primer ensayo. Ver `qa-esfera-referencia/REFERENCIA.md` para momentos exactos y código original archivado. La confirmación es visual, no una publicación.

### Sobrecarga Azul V14: tres descargas con la bola confirmada
Recupera el atlas de carga normal y el núcleo de la primera Sobrecarga, comparados con el MP4 aprobado por Juan. Las tres descargas usan ese dibujo desde Joziel: dos pequeñas y una amplia. Al expulsar a Aria, el campo permanece alrededor de Joziel y se apaga. Las 25 confirmaciones y sus tiempos coinciden con V12. Escalera V9 y el juego público quedan intactos. El inventario de movimientos está en qa-overload-v14/Movimientos-y-combos-de-Joziel.md.

### Aria: Desfase binario, prueba visual
Aria se desarma en 0 y 1 blancos y se recompone detrás de Joziel, con sprites originales de ambos lados. Es un desplazamiento sin golpe; no está instalado. Guardados el clip, el render y la ficha en qa-aria-desfase. Después de validar el cruce: salida hacia atrás y diagonal aérea, nunca aleatorias.

## Aria · movimientos binarios V01 (prueba privada del 12 dic.)
- Filo Binario V3 aprobado para conservar, sin modificar: video libfile_00827dd8ae28819183be0679a01b194b, editable libfile_603a7fc13c588191b8ca5c0deec2f21d. 
- Desfase libre: avance, retroceso, cruce, salida aérea. No hace daño por desplazarse.
- Portal rasante blanco translúcido: recorre el piso, engancha al pie y tira al suelo. Guardia baja lo disipa; el salto lo elude.
- Vórtice: 0/1 giratorios y estela corta en vuelo, ráfaga al torso si conecta y disipación diferenciada en guardia.
- Video 19,73 s libfile_c40af7c78d9c819197c074f198984767, editable con seis pruebas libfile_a283952680a08191a79138cbee6a3ca4. Fuente qa-aria-movimientos; 24 atlas originales intactos; comprobaciones de ambos sentidos y video decodificado. Entregado Sentinel_336d565504e88191943af7dd42762018. No integrado ni publicado.
- V02 (12 dic., 21:47 Quito): más 0/1 durante desplazamiento, viaje y contacto; agrega rodillazo opcional en diagonal después del desfase aéreo, con celdas 0/2/3 de aria-airkick direccional, sin estirar. Prueba de contacto al torso y fallo sin destello. 3.010 cuadros de lógica ambos lados, MP4 de 25,08 s decodificado. V01 y Filo V3 conservados y verificados por hash. Fuente qa-aria-movimientos-v2, MP4 libfile_719793a31b9c81918d0159f8b88487e6, editable libfile_9b97e785107c81919c96e0219b1723b2; enviado Sentinel_ee751105ba408191abb2fada1eebf72b. Solo prueba privada.
- Recarga Binaria V01, 12 dic. 21:50 Quito: 7 ondas blancas de 0/1 nacen en piso al abrirse los brazos y se disipan; puntas sueltas del cabello animadas de la pose 3 original, sin retocar rostro/trenza/botas. Grito provisional del banco de la demo, 0,983 s después del inicio. 606 cuadros, dos direcciones, MP4 decodificado y audio sin saturación. Fuente qa-aria-recarga, MP4 libfile_03f8a9421568819182b716ae6c9c6745, ZIP libfile_f2dc92e7a2a48191b76f97d08d19dbbd; enviado Sentinel_39df46739d008191bca5c6d43ed90b3f. No integrado ni publicado.
- Recarga V03: tres espirales de 0 y 1 ascienden desde las botas, Aria se eleva poco y vuelve al piso. Grito provisional y sprite original en ambas direcciones. MP4 libfile_83eacba9a5cc8191bc68deba2c290b6f, editable libfile_a9fc8f9e94b08191beeac7ff2b5d0465. Enviado Sentinel_22a48ee90d6c8191b69b51c162780255. Muestras separadas en español Cartesia (28,47 s Aria libfile_88d2c34fd1308191b6bbf41b29eedf70; 29,01 s Joziel libfile_36b4822545208191b230fb0eb41736ef). No publicadas ni clonadas en ElevenLabs.
- Voz oficial de Aria para el juego: Juan eligió 1.2 el 12 dic. 22:05 Quito; guardada privada en ElevenLabs como Aria · La Flama Blanca, español latino, Voice Design v4. Audición libfile_f762d41544d08191b2dee4f28b3415d9. No cambiar narraciones sin encargo; Joziel conserva su referencia de programas. Sin integración pública.
