# Escala y fluidez de sprites en Tunkay

La estatura nominal se mide desde la coronilla hasta las suelas en una pose erguida, sin contar pelo elevado, sombras ni efectos.

| Luchador | Estatura |
| --- | ---: |
| Joziel | 150 cm |
| Black, que usa el mismo atlas y escala que Joziel | 150 cm |
| Aria | 170 cm |
| Nayla | 175 cm |
| Lore | 170 cm |
| Beat | Por calibrar al integrar sus sprites |

El motor convierte cada centímetro nominal a 0,94 unidades de escenario. Cada celda mide **192 × 192 px**. Para calibrar un luchador, mide su silueta erguida en el atlas, anota esa altura y la fila de apoyo en `public/tunkay/fighter-scale.mjs`. La escala de una secuencia se aplica a toda la hoja. Revisa transiciones hacia y desde reposo para evitar que un cambio de atlas parezca un cambio de tamaño.

El pivote se mantiene centrado entre ambos lados de la celda y se ancla al suelo en la fila de las suelas. Deja una tolerancia de uno o dos píxeles en las posturas de apoyo. En salto, caída o carrera con fase aérea, la separación del suelo forma parte del movimiento. La pose, el pelo y el aura pueden extender la silueta durante la carga mientras el cuerpo sigue usando la proporción del personaje. Prueba ambas orientaciones y el contacto con el suelo en el Puente de Joziel, la Nube de Aria y el Estudio de Nayla.

Para cada animación, seleccionar cuadros realmente dibujados en orden, por dirección. Al cerrar un ciclo de caminar o correr, comprobar que los pies y el torso enlazan de manera natural con el primero. Ajustar el ritmo del ciclo antes de generar más arte. Como punto de partida, correr usa 12 poses por segundo, caminar 8 y el reposo usa una cadencia más lenta. Ataques y recuperaciones conservan el momento del impacto o del contacto con el suelo.

En los saltos, comprobar el apoyo de ambas botas durante la flexión, la extensión al despegar, la silueta recogida en el punto alto y la absorción al aterrizar. La velocidad vertical selecciona las poses en el aire. Probar el aterrizaje manteniendo la dirección y soltándola, y el salto corto manteniendo abajo.

Antes de publicar, abrir el atlas con fondo transparente y comprobar ambas caras. Toda celda que referencie una animación debe estar dentro del atlas y contener píxeles visibles. Las celdas vacías de relleno se permiten al final de una hoja, fuera de la secuencia. Validar posición de la bota en apoyo, centro de la pelvis y altura aparente en reposo en relación con los otros movimientos del personaje.

Referencia de implementación: [Animación de sprites 2D en Godot](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html).
