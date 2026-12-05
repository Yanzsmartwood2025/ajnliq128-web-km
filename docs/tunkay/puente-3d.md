# Propuesta de puente 3D para El Fuego

## Qué hay hoy

El juego dibuja el puente como una ilustración del escenario y una máscara WebP recortada para la soga y los postes delanteros. El motor de combate proyecta luchadores y el escenario en Canvas 2D. La soga delante de un pie es una composición bidimensional, no una prueba de profundidad. Una foto deformada o tres capas de fotos pueden dar parallax, pero no muestran los costados de una tabla ni permiten saber por sí solas qué objeto tapa al luchador cuando cambia el ángulo.

La ruta antigua de prueba redirigía al juego y no constituía una escena 3D.

## Recomendación: escenario de volumen y combate 2.5D

1. **Modelar primero lo que está cerca.** Tablas con grosor y huecos, tablones anclados en ambos extremos, postes, barandas y cuerdas con caída, roca y restos de mampostería. Separar cuerdas, tablas y entorno en materiales para madera, fibra, metal y piedra; usar el arte del puente como referencia de distribución y color. El horizonte puede seguir siendo una ilustración o cielo, no la plataforma jugable.
2. **Conservar los sprites originales.** Poner sus hojas de animación en planos transparentes anclados por la suela. Orientar los planos solo alrededor del eje vertical y conservar los sprites direccionales existentes con su trenza, tatuaje y demás asimetrías. La sensación de profundidad surge de que las tablas son tridimensionales, del oclusor delantero, luces y sombras, no de inventar datos del cuerpo oculto. Un giro pequeño funciona; para enseñar el perfil opuesto, espalda y ángulos intermedios hacen falta hojas nuevas concebidas para esos ángulos o un modelo 3D.
3. **Separar render y reglas.** El combatiente sigue en un carril lateral fijo mientras X mueve a izquierda/derecha y Y controla el salto. Conservar posiciones, escalas de los luchadores y colisión actual; convertir el plano del motor a coordenadas de escena solo para dibujar. Hacer coincidir los pies con la altura visual del tablero, sin confundir una inclinación artística con física nueva. No reemplazar la lógica de golpes ni el cambio de lado.
4. **Dos cámaras con trabajos distintos.** Perspectiva y giro corto en la presentación, victoria o ensayo, donde se aprecian el grosor de las tablas, la parte posterior de los postes y el fondo con niebla. En la pelea usar encuadre lateral casi ortográfico para que puños, pies y distancias se lean igual hacia ambos lados. Probar un giro de alrededor de 15° antes de comprometerse con otro ángulo. Evitar girar durante un combo.
5. **Comprobar en móvil antes de migrar.** Medir 9:16 y horizontal con el número real de objetos y sprites. Instanciar tablas repetidas, limitar resolución y sombras, reutilizar atlas y materiales, y dejar el juego 2D funcional si el navegador no puede abrir WebGL. Cambiar a glTF para entregar arte modelado y valorar KTX2 para comprimir texturas solo tras medir el prototipo. No se promete aquí rendimiento de producción en un teléfono concreto.

## Referencias

- [Three.js: cámaras](https://threejs.org/manual/pages/cameras.html) documenta la diferencia entre proyección ortográfica y perspectiva.
- [Three.js: material de sprites](https://threejs.org/docs/pages/SpriteMaterial.html) y [Godot: SpriteBase3D](https://docs.godotengine.org/en/stable/classes/class_spritebase3d.html) ilustran sprites transparentes en un mundo tridimensional y cómo orientar su plano. No implica migrar el juego a Godot.
- [Arc System Works: dirección de arte de Guilty Gear Xrd](https://www.arcsystemworks.com/guilty-gear-xrds-art-style-the-x-factor-between-2d-and-3d-talk-from-gdc-2015-is-now-available-online/) muestra otra opción: modelos tridimensionales que conservan un aspecto 2D. Es una referencia para una fase más ambiciosa, no lo que se obtiene a partir de los sprites actuales.
- [Khronos: glTF](https://www.khronos.org/gltf/) y [KTX](https://www.khronos.org/ktx/) son formatos que sirven para producir y distribuir geometría y texturas.

## Del modelo gris al puente con su arte original

En la siguiente versión de la maqueta, el puente conserva su geometría, pero usa el arte existente como material. El punto de partida son los dos WebP originales de 1160×653, sin reemplazarlos:

- **Madera y fibra:** muestrear y enderezar fragmentos de veta, desgastes y trenzado del arte original sobre las superficies de tablones, postes y cuerdas. No proyectar la imagen del puente entero sobre un bloque: eso duplicaría la perspectiva, las juntas y la iluminación.
- **Cielo y valle:** usar la parte limpia del paisaje en un plano distante, con borde inferior oculto o difuminado. Los elementos cercanos siguen siendo mallas y tapan el paisaje de manera natural. La foto lejana es una técnica deliberada para un giro corto, no un cielo panorámico de 360°.
- **Cascada:** conservar el paisaje, separar la zona de caída de la foto y dibujar delante una lámina de agua con corriente y niebla en movimiento. Es un efecto visual en tiempo real, no una simulación de fluidos ni un video del fondo entero. Mantener lectura quieta cuando el navegador solicita reducir el movimiento y no animar una pestaña oculta.

Esto combina [materiales de imagen](https://threejs.org/manual/pages/textures.html) con un [fondo distante](https://threejs.org/manual/pages/backgrounds.html), sin perder la geometría que revela el giro. [Epic también distingue fotografía, concept art y matte painting](https://www.unrealengine.com/blog/what-is-an-environment-artist?lang=en) como herramientas del arte de escenarios.

## Tormenta y sonido

- Los relámpagos son trazos lejanos, con fundido suave, tiempo de descanso y sin fogonazos de pantalla completa. El viento mueve la bruma detrás del puente. El modo de movimiento reducido conserva un encuadre sin destellos ni animación.
- El sonido empieza únicamente al pulsar **Activar sonido**. Se puede silenciar y se detiene si la escena no está visible. El viento ambiente y el trueno distante se reutilizaron del catálogo de Lumenfall del mismo proyecto. El trueno entra con un pequeño retraso después del relámpago.
- El crujido de madera es [Wood Creak Single V5 de Rudmer Rotteveel](https://freesound.org/people/Rudmer_Rotteveel/sounds/506660/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Se empaquetó de forma local, en mono y con volumen moderado. No se cargan sonidos desde Freesound al visitar el puente.
