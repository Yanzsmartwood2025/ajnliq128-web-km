# Beat

## Diseño

Beat es una entidad digital con un cráneo legible construido a partir de ceros y unos blancos. Lleva un terno oscuro, con solapas definidas y un contorno que se desintegra en dígitos. La calavera de combate conserva las cuencas y la nariz, pero la boca va cerrada y sin dientes expuestos. Su retrato de interfaz es distinto: muestra el perfil binario en sombra. Su silueta y sus poses deben ser propias. Pelea con las manos vacías.

- Retrato cuadrado del selector y HUD en `public/tunkay/brand/beat-portrait.webp`. El arte mira a la izquierda; se refleja solo en el lado izquierdo de pantalla para mirar al rival. No incluye marco, gema ni iconos.
- Referencia de arte de combate con boca cerrada en `public/tunkay/characters/beat/combat-reference.webp`. Es una pose estática, no una hoja de sprites. La ficha del selector sigue en preparación hasta tener sus animaciones de combate.
- Puerta digital con cráneo binario en `public/tunkay/characters/beat/door.webp`.
- Voz del selector en `public/tunkay/audio/announcer/beat.mp3`.

## Combate

El movimiento conserva el porte de un luchador con terno y los cambios bruscos de una criatura digital. Las primeras hojas deben establecer la guardia, el paso de avance y el retroceso. La pérdida de dígitos se puede animar como efecto aparte para mantener la silueta y el alcance de los movimientos legibles.

## Sprites

Dibujar ambas direcciones con cuerpo completo, tamaño común, apoyo de suelo uniforme y fondo transparente. Mantener la forma del cráneo, el corte del terno y el contraste blanco y negro en todas las hojas.

## Entrada

La vista previa del selector enlaza la entrada animada de 5,5 s en `public/tunkay/beat-intro.html`. Beat entra con máscara binaria y sin cabello, se cubre la cabeza con ambas manos, se forman los dígitos y sale la calavera con cabello. Es una entrada visual independiente; no desbloquea el combate ni reemplaza las animaciones de otros luchadores.
