# Escala y fluidez de sprites en Tunkay

Cada fotograma de un luchador ocupa una celda de **192 × 192 píxeles**. El motor dibuja una caja de altura fija de **178 unidades**, con **218 de ancho para Aria** y **160 para Joziel y Black**. Las cifras son de la caja completa, incluido el espacio transparente. La silueta, extensión de brazos y piernas y pelo ocupan el espacio que necesite la pose.

El pivote queda en el centro horizontal, junto a la parte inferior de la celda. En poses de apoyo, las suelas deben llegar a la línea inferior con una tolerancia de uno o dos píxeles. En salto, caída o carrera con fase aérea, la separación del suelo forma parte del movimiento. No redimensionar cuadros individualmente para igualar su silueta. La cámara y las físicas mueven el personaje como un todo.

Para cada animación, seleccionar cuadros realmente dibujados en orden, por dirección. Al cerrar un ciclo de caminar o correr, comprobar que los pies y el torso enlazan de manera natural con el primero. Ajustar el ritmo del ciclo antes de generar más arte. Como punto de partida, correr usa 12 poses por segundo, caminar 8 y el reposo usa una cadencia más lenta. Ataques y recuperaciones conservan el momento del impacto o del contacto con el suelo.

Antes de publicar, abrir el atlas con fondo transparente y comprobar ambas caras. Toda celda que referencie una animación debe estar dentro del atlas y contener píxeles visibles. Las celdas vacías de relleno se permiten al final de una hoja, fuera de la secuencia. Validar posición de la bota en apoyo, centro de la pelvis y altura aparente en reposo en relación con los otros movimientos del personaje.

Referencia de implementación: [Animación de sprites 2D en Godot](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html).
