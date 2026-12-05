# EL FUEGO
## La Flama Blanca

**Un juego, dos presentaciones.** El combate, los escenarios, animaciones, controles y daño se conservan en el mismo motor.

| Opción | Formato | Para qué sirve |
| --- | --- | --- |
| Entrar al modo transmisión | Vertical 9:16, objetivo de captura 1080×1920 | Espectador en el teléfono sin girarlo. Zona superior para título y marcador; arena legible sin cortar a los luchadores en los extremos; zona inferior para locución, próximos combates y regalos. Lo importante queda lejos de las zonas de la interfaz de las plataformas. |
| Jugar | Horizontal, encuadre actual | Abrir el juego completo con mandos, teclado o controles táctiles. Buena base para una descarga futura, no una descarga ya construida. Las dos vistas tienen pantalla completa; en navegadores que no brindan pantalla completa nativa, la composición vertical ofrece vista ampliada. |

## Ritmo del evento

- **Quincenal:** una edición de El Fuego con un luchador nuevo si ya pasa el control de sprites y combate; si no, un enfrentamiento especial o una técnica que sí esté lista.
- **Entre ediciones:** un adelanto corto de preparación, un movimiento original y una demostración de cómo enlaza. El público entiende qué cambió antes de ver el combate.
- **Combos primero, remates después:** mostrar apertura, confirmación y salida de la cadena. No anunciar Fatalities ni fechas no aprobadas.
- **Maia y Noa:** presentan el ensayo como un evento, hablan de la preparación y hacen la transición entre peleas. El diálogo de este ensayo lee nombres, rondas, vida y resultado del motor local. Señala daño, apuros o remontada sin inventar un favorito ni diagnosticar lesiones; en la celebración distingue victoria y empate. Este guion de prueba funciona como subtítulo y está listo para reutilizar las dos voces Deepgram del concierto mediante el servicio de operador; la vista pública no pide ni consume TTS por sí sola.

## Escaleta de la transmisión

1. Portada **EL FUEGO / La Flama Blanca** → **Entrar** → emparejamiento y, después, intro con las fotos originales.
2. Pelea → celebración → resultado. El selector **Rondas** está debajo de **PC vs. PC**, permite de una a seis y comparte la opción con el modo normal. No interrumpir entre rondas ni tapar la victoria.
3. Entre **peleas completas**, pasar un clip 9:16 y volver al siguiente combate. En piloto probar 6–8 segundos y dejar un botón para omitirlo; si el medio no se puede cargar, seguir con el evento. Los clips propios de YAN’Z o entregados por un patrocinador pueden hacer parte de la señal con sus permisos. Los anuncios insertados por Meta no son archivos reutilizables ni una API de anuncios multicanal. El concierto ya usa un catálogo de videos propios de arIA y un mecanismo de reserva y confirmación de reproducción; reutilizar ese servicio solo con sesión de operador y comprobar cuál es el clip vertical autorizado. No reservar ni marcar reproducciones desde la vista previa.
4. Locución: entradas, ganador y rachas con frases de guion; agradecimiento breve desde datos confirmados. Usar primero audios pregrabados o cacheados. En el modo de operador, reutilizar el servicio ya autenticado de arIA y su par Maia/Noa con sus permisos y límites, sin llevar las claves al juego. Si falla la voz, mostrar un texto breve y no detener el evento. Música, anuncio y voz no deben hablar unos encima de otros; los agradecimientos pueden esperar a una pausa.

## Integraciones y orden de activación

- **Deepgram**: probar ambas credenciales por separado en su servidor original. Primero, consultar los proyectos autorizados y los modelos; mirar saldo y plan en la cuenta correspondiente. Una clave de uso limitado podría tener permiso para audio pero no para consultar proyectos; un 403 debe investigarse, no tratarse como prueba de que no sirve para locución. No consumimos síntesis para verificar los metadatos. Mantener transcripción y síntesis como funciones distintas.
- **Google Gemini**: la documentación muestra un nivel gratis para algunos modelos, no para todos. Confirmar el proyecto de YAN’Z y su cuota real en AI Studio. La consulta de modelos verifica acceso a metadatos, no que se pueda generar ni que la cuenta esté en el nivel gratis. Una clave de Firebase/Maps no equivale a una de Gemini. Hacer una generación corta solo cuando esté verificado que está cubierta, sin cambiar facturación.
- **Voces**: reutilizar las autorizaciones del servicio de arIA mediante su backend y respetar la voz asignada a cada papel. Como punto de partida, ensayar con Maia y Noa, las locutoras del concierto, y conservar las llamadas de ronda y victoria que Tunkay ya tiene grabadas; probar juntas las voces antes de seleccionar la locución final. El inventario de configuración no garantiza audio, saldo ni permiso para reutilizar una voz en otro proyecto. No exportar credenciales al juego, a GitHub ni al navegador.
- **TikTok**: [TikFinity](https://tikfinity.zerody.one/es/tiktok/dapi) y TikXander figuran como candidatos en la documentación de arIA. TikFinity ofrece eventos en la PC de control, pero no se confirmó que sea el proveedor activo. Confirmar el proveedor y la cuenta activa en la PC de emisión antes de habilitarlo. Confirmar solo el regalo final de una racha, no agradecer cada actualización ni duplicar por reintentos.
- **YouTube**: recibir Super Chat y Super Stickers mediante los mensajes del chat en vivo con permisos del canal. Comprobar en un evento de ensayo; no hace falta comprar uno para probar el flujo interno simulado.
- **Facebook**: validar elegibilidad de la página para Stars y qué integración permite recuperar el evento real con los permisos de esa página. Los comentarios normales no demuestran que alguien mandó Estrellas. No activar una integración monetizada solo porque la vista previa muestra el cartel.

## Ensayo y seguridad

Revisar el borrador del sistema del concierto en [arIA, PR #662](https://github.com/Yanzsmartwood2025/arIA-LLM/pull/662) antes de activar o duplicar sus conexiones. Usar la vista previa separada para revisar encuadres, marcador, transiciones y patrocinio con datos de ensayo. El modo existente no depende de ninguna IA o plataforma. Más adelante, mantener adaptadores autenticados del lado servidor, un registro durable para eliminar duplicados tras reiniciar, límites de uso, controles de operador y un interruptor por proveedor. No mandar conversaciones privadas o nombres de espectadores a Gemini para redactar agradecimientos: una plantilla local es suficiente.

El script `node scripts/check-fuego-providers.mjs` consulta **solo metadatos** si se configura en un entorno de ensayo confiable con las claves ya cargadas por su gestor de secretos: `FUEGO_GEMINI_KEY`, `FUEGO_DEEPGRAM_KEY_1` y `FUEGO_DEEPGRAM_KEY_2`. Opcionalmente configurar `FUEGO_DEEPGRAM_PROJECT_1` / `_2` cuando la credencial dé acceso a varios proyectos y `FUEGO_DEEPGRAM_VOICE_1` / `_2` para cotejar una voz. No escribir claves en la línea de comandos, en archivos del repo o en el chat. El script no consulta el saldo ni ejecuta transcripción, síntesis, generación, anuncios o transmisiones.

### Documentación de referencia

- [Gemini: precios y nivel gratuito](https://ai.google.dev/gemini-api/docs/pricing), [cuota por proyecto](https://aistudio.google.com/docs/rate-limits) y [modelos](https://aistudio.google.com/api-reference/models).
- Deepgram: [proyectos](https://developers.deepgram.com/reference/manage/projects/list), [modelos autorizados](https://developers.deepgram.com/reference/manage/projects/models/list), [saldo](https://developers.deepgram.com/reference/manage/billing/list).
- [YouTube: lectura de chat en vivo](https://developers.google.com/youtube/data/v3/live/docs/liveChatMessages/streamList) y [tipos de eventos](https://developers.google.com/youtube/data/live/reference/rest/v3/liveChatMessages).
- [Meta: Stars en Facebook Live](https://eventsmanager.facebook.com/business/learn/lessons/use-facebook-stars-with-facebook-live).
