# Tunkay sprites

Before creating, packing, or integrating an Aria sprite, open the two official character images and follow the checklist and production order in [the Aria sprite guide](../../docs/aria-sprites-production.md). Update the checklist when a distinct animation is integrated. For all fighters, use the combat floor and the stage offset as the rendering baseline and check foot contact in both directions.

## Consistencia de tamaño y silueta

Usa una escala estable por hoja y ambas direcciones, calibrada con fotogramas de pie respecto del suelo de la arena. Estaturas de diseño: Joziel y Black 150 cm; Lore 170 cm; Aria 175 cm; Nayla 178 cm; Beat 190 cm (referencia, todavía no es jugable). No estires la anchura por fotograma: conserva la complexión del personaje, el grosor del torso y el registro del cuerpo de una hoja a otra. No normalices la altura aparente cuando hay flexión, salto, giro o caída: en esas poses la diferencia es parte de la animación. Señala en el informe cualquier hoja fuente que no permita corregir un salto visual sin retocar el arte.

### Control previo obligatorio de hojas nuevas o modificadas

1. Compara la silueta con la referencia de su luchador en ambos sentidos, con la misma cámara. Mide coronilla, punto de apoyo y una sección real del torso, sin contar pelo suelto, brazos extendidos, armas ni efectos. En posturas bajas o aéreas compara la complexión con una pose equivalente, no el rectángulo exterior. No espejes ni recolocas tatuaje o trenza para igualar un ancho.
2. Comprueba el pie de apoyo con el plano de colisión y el desplazamiento del escenario. Si cambia una pose de impacto, vuelve a medir el contacto de puño, bota u otra zona activa en cada sentido. Revisa que coincidan fotograma activo, alcance visual y tabla de contacto antes de aprobar esa hoja. No simules correcciones estirando el sprite o ajustando el alcance a ciegas.
3. Registra solo el archivo comparado en [el registro de geometría](../../docs/tunkay-sprite-geometry.json): dimensiones nativas, SHA-256 y, cuando se requiera, calibración uniforme por hoja. Si se cambia la referencia de reposo, registra también los puntos de coronilla, torso y suela correspondientes. Ejecuta `node scripts/check-tunkay-geometry.mjs`. El verificador descubre hojas nuevas, cambios de bytes, celdas incompletas y cambios en la escala registrada. La suma de comprobación no sustituye la revisión visual y de combate.

El registro inicial fija las hojas existentes, incluidas tres excepciones históricas de rejilla direccional de Joziel (reposo de respaldo, salto y disparo); no son un patrón para nuevas hojas. Conserva `Black` como variante de tonalidad de Joziel y `Beat` como vista previa hasta que haya un conjunto jugable aprobado.

## Impactos de técnicas nuevas

Aplica la [regla de impacto y avisos](../../docs/tunkay-regla-de-impacto.md)
a todos los luchadores, golpes y poderes. El contacto confirmado por el motor
manda; nunca inventes un destello de impacto si la técnica falla.

## Regla de integración: PC vs PC usa todas las actualizaciones aprobadas

Cada movimiento, combo, agarre, evasión o poder aprobado para combate debe quedar conectado al motor y disponible para la IA en PC vs PC. No se considera integrado si solo funciona en una galería, en entrenamiento o con control manual. Los prototipos y las infinitas de laboratorio no entran en producción por defecto.

- Registra cada actualización por luchador con su animación, requisitos, efecto y sonido cuando corresponda. Al agregar una técnica apta, inclúyela en la selección de la CPU y en la rotación que corresponda. La CPU debe respetar distancia, energía, oportunidades de contraataque y confirmación de impactos; no fuerces todas las técnicas en una sola ronda.
- Antes de publicar, compara la lista aprobada con la lista que usa la CPU. Corre peleas reproducibles desde el modo PC vs PC y comprueba que la CPU ejecuta cada técnica nueva y que se activan correctamente sus sprites, efectos y audios. Si alguna no se puede verificar, identifícala por nombre como pendiente y no la anuncies como disponible.

## Boca y voces de combate

En el saludo de Aria y Joziel la boca se dibuja encima del sprite original
de la arena, con celdas independientes para ambos lados. No usar recuadros
ni retratos superpuestos. La apertura sigue el reloj real del audio de
entrada. Conserva la cámara normal: no acercar ni recortar para mostrar los labios.
Mantén el cráneo, cabello, trenza, tatuajes, ropa, escala y apoyo del arte
original. Esto no añade un sprite de voz a todo golpe, caída o victoria.

Si se reemplazan audios de V2/V3, regenera las pistas con
`python scripts/prepare-tunkay-mouth-cues.py`. Para otra pose de entrada,
mide cada anclaje en el original (no espejar), actualiza
`gesture-mouth.mjs` y `scripts/prepare-tunkay-gesture-mouth.py`, genera
las capas y prueba el diálogo sin zoom en PC vs PC.

## Doble Impacto
La demostración PC vs PC usa el agarre real en el duelo Joziel contra Aria
con atuendos originales. Los dos impactos usan celdas de pareja sin
espejo y contacto confirmado; bloqueo, fallo y Breaker antes de captura
no gastan MAX. No incluyas esta hoja de pareja en otros enfrentamientos ni
actives su receta en la rotación general sin recalibrar esos casos.

## Comprobación de poderes de producción
El menú Movimientos separa los duelos PC vs PC de las galerías. Las
entradas directas de Escalera, Espiral, Sobrecarga, Inferno, Doble Impacto
y Triple Rebote deben usar entradas legales del motor y conservar los
contactos en impactAudioEvents. En modo normal, la CPU elige poderes
según energía, distancia, guardia y rotación; no se fuerzan resultados.
Doble Impacto usa una apertura de demostración en su pareja aprobada.
Triple Rebote está en la rotación de Aria y no sustituye su agarre con
portales. Filo Binario y las infinitas de ensayo siguen en la galería
hasta portar y comprobar sus contactos reales.
