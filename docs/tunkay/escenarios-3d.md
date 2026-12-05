# Escenarios 3D dentro del combate

Los tres escenarios comparten el motor clásico: sprites originales, altura, tiempos, colisiones, entradas, barra de vida y posiciones no cambian. Por debajo de los luchadores, un render de Three.js dibuja el escenario con una cámara lateral casi ortográfica. El plano de los pies se toma de la misma cámara de combate. El puente utiliza un segundo pase transparente para que la cuerda delantera sí tape a los luchadores cuando corresponde.

- **Puente de Joziel:** mantiene la tormenta, la cascada anclada y la madera de Tunkay. Se añaden crestas continuas con textura de roca y nieve de [Piz Rosatsch, fotografía nocturna de Renato Muolo](https://unsplash.com/photos/snow-covered-mountain-under-blue-sky-during-night-time-evJh_sTH0b8), bajo la [licencia de Unsplash](https://unsplash.com/license).
- **Cielo de Aria:** la estructura inferior de la plataforma gira lentamente; quedan fijas la superficie donde se pisa y la línea de combate. Los recortes de cielo, ciudad y nubes son del arte existente.
- **Estudio de Nayla:** recinto circular, suelo y luces alrededor de la batería y del equipo del arte original. No se duplica ni se añaden instrumentos. Los equipos siguen siendo la imagen original, no una reconstrucción que sugiera partes invisibles.

En **Pausar → Escenario**, se puede alternar entre **3D** y **Clásico**. Si WebGL no abre o la tarjeta pierde el contexto, el juego conserva automáticamente el fondo 2D y continúa. Solo se crea una escena por arena seleccionada; su resolución está limitada a 560.000 píxeles y el dibujo del juego, mientras el 3D está activo, apunta a 30 Hz sin cambiar la simulación. No se activa la emisión ni se modifica la ruta separada del laboratorio del puente.
