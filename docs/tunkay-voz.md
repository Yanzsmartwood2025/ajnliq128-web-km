# La Flama Blanca: locución del torneo

## Qué se encontró y qué se reutiliza

- **Concierto:** [arIA-LLM, arquitectura de voces](https://github.com/Yanzsmartwood2025/arIA-LLM/blob/main/docs/CONCERT_NATURAL_VOICES.md). Su dúo original en español es **Maia** (Deepgram Aura-2 Celeste) y **Noa** (Aura-2 Estrella). Ambos turnos pasan por [la ruta de voz privada del concierto](https://github.com/Yanzsmartwood2025/arIA-LLM/blob/main/src/app/api/voice/speak/route.ts), con autorización de operadora Firebase, y se reproducen de uno en uno. El catálogo en español viene de ese servicio. Fuego usa su propia clave cuando está configurada; el servicio de arIA sigue como alternativa explícita, sin copiar sus claves.
- **Muebles:** [PR de YAN’Z Smart Wood #1](https://github.com/Yanzsmartwood2025/yanzsmartwood/pull/1), aún abierto en la revisión. Su rama prepara Deepgram mediante los nombres de entorno `DEEPGRAM_API_KEY` y `DEEPGRAM_VOICE_MODEL`; el chat usa `GROQ_API_KEY`. Eso no prueba que estén activos en un entorno real. No se usó el sitio de muebles como proveedor ni se leyó/copió el valor de ninguna clave.
- **Google/Deepgram STT:** no hacen falta para narrar estados que ya emite el juego. No se solicita micrófono, no se habilitan otra API ni plan, y no se confirma gratuidad o cuota a partir de una variable de entorno. La comprobación real debe hacerse desde el panel de facturación autorizado, antes de habilitar esta conexión.

## Modo Live y autorización

1. En AJNLIQ128, configurar `TUNKAY_LIVE_OPERATOR_EMAIL` como variable privada de servidor para la cuenta autorizada. `TUNKAY_LIVE_OPERATOR_UID` es opcional y fija además el mismo UID; no se exponen el correo ni el UID en el HTML, los módulos públicos o un parámetro de URL.
2. Confirmar que Tunkay y el concierto verifican tokens del mismo proyecto Firebase y que esa cuenta es la operadora registrada en arIA. No cambiar el operador del concierto para resolver discrepancias. En producción ambas páginas muestran el mismo proyecto Firebase público.
3. Para locución directa, configurar `TUNKAY_DEEPGRAM_API_KEY` como variable sensible del proyecto AJNLIQ128 y volver a desplegar. Solo si no existe una clave dedicada, `TUNKAY_CONCERT_VOICE_ENABLED=true` habilita el puente a arIA. Nunca se pasa de una clave rechazada a una cuenta ajena de forma automática. Aura usa Speak v1 y Flux usa Speak v2.
4. Abrir Tunkay con la sesión operadora, entrar a **Modo Live** desde el menú y elegir luchadores, escenario y voces. Probar una frase de cada voz antes de iniciar el ensayo. El resto de usuarios entra al juego normal; ningún parámetro reemplaza la autorización de Firebase.
5. El servidor verifica la sesión, el correo verificado y, si está configurado, el UID antes de pedir audio. Solo acepta hechos del juego y voces de un catálogo cerrado. La llamada al proveedor se hace desde el servidor; con clave dedicada no se reenvía la sesión de Firebase a Deepgram. No envía texto libre ni comentarios del público a Deepgram, y no acepta un proveedor alternativo como éxito.
6. La ruta usa cache temporal, límites locales por instancia y, en la alternativa de arIA, los de ese servicio; no es una garantía de presupuesto global. Si Deepgram falla, el modo conserva los subtítulos y no sustituye al locutor por una voz del navegador sin avisar.

La voz sigue el estado real del juego para combate, poca vida, ventaja, victoria/empate, publicidad y regreso. Es un guion reactivo verificado, no acceso a los agentes musicales ni una conversación sin restricciones. Pruebas locales con proveedor/Firebase simulados:

```sh
node --test app/api/tunkay/torneo/locucion/service.test.mjs
```

Ensayo real pendiente con cuenta operadora autorizada y navegador Android: verificar contraste entre Maia y Noa, volumen, respuesta natural, que ambas se oigan en la fuente de captura elegida y que no se superpongan a los anuncios.


## Prueba de señal de las claves dedicadas

El despliegue de producción con marca `[fuego-api-signal-20261206]`, antes de las 11:00 de Quito del 6 de diciembre, hace una solicitud fija y breve a Deepgram y otra a Gemini 3.5 Flash-Lite por compilación. El resultado se publica como archivo estático con fecha, estado y código HTTP. No contiene claves, respuestas de voz/texto ni datos del operador. Visitarlo no vuelve a llamar a los proveedores. Otros commits, previews y compilaciones fuera de esa ventana no ejecutan la prueba. `GEMINI_API_KEY` no cambia el guion ni las peleas.

## Guion breve con Gemini

La locución directa puede variar algunas entradas (muestra, bienvenida, inicio, transición y regreso) con Gemini 3.5 Flash-Lite antes de sintetizar en Deepgram. El resto, como marcador, ganador y empate, usa frases precisas del juego. Solo se envía a Gemini una frase preescrita desde el servidor. Si la API falla, tarda demasiado, agota su cuota o devuelve un texto no válido, se habla con el guion preparado. La prueba de voz indica si se reprodujo Gemini + Deepgram o el guion preparado.

Producción lee exclusivamente `GEMINI_API_KEY`. Preview lee exclusivamente `GEMINI_TEST_API_KEY`. No se alternan cuentas ni proyectos para continuar tras una cuota agotada. No se activó facturación. El archivo estático temporal de la prueba combinada solo publica estados de la cadena, no las claves ni el texto/audio.

## Memoria y publicidad del concierto (Modo Live)

Cada ensayo usa una sesión privada distinta: el servidor puede pasar hasta seis intervenciones recientes como contexto para evitar repetirlas, conservando hasta doce por sesión. Solo guarda locución sintetizada y hechos acotados del combate, no chats, audio ni datos de espectadores. El guion y los hechos importantes siguen siendo decisión del juego. Si Supabase no está disponible se utiliza memoria temporal por instancia. La ruta admite variables privadas dedicadas `TUNKAY_MEMORY_SUPABASE_URL` y `TUNKAY_MEMORY_SUPABASE_SERVICE_ROLE_KEY`; si no se configuran, solo acepta las existentes de AJN Central cuando coinciden con el proyecto verificado. Preview no enlaza el Supabase de producción. El esquema vive en `fuego_private` y niega escritura/lectura pública; solo se recuperan notas de las últimas 24 horas. No se restaura una transmisión al recargar ni se mezclan ensayos.

En «Probar voz» se distingue una frase nueva de Gemini del guion de respaldo. Un dato fijo, una cuota, una respuesta lenta o una repetición descartada son motivos distintos. Una voz nueva nunca se infiere solo de que llegó audio de Deepgram.

En la pausa publicitaria (después del combate, nunca entre rondas) se usan por defecto los videos Facebook del concierto de arIA, en el orden que entrega el mismo catálogo rotativo. Se anuncian y luego se reproducen hasta dos videos según disponibilidad y el límite de la pausa. Un archivo local o MP4/WebM directo reemplaza el catálogo; sin video aparece la tarjeta y la siguiente pelea continúa. No se inicia un LIVE ni se publica contenido en Facebook.

En Fuego, los nombres en pantalla son **Luciana** (Gloria, Colombia) y **Emilia** (Antonia, Argentina). Se pueden cambiar sus voces sin importar nuevos perfiles del concierto. La mezcla de Modo Live guarda sus controles en ese navegador: general, comentaristas (con compresión y limitador), juego y publicidad. También se puede ajustar durante la pelea desde **Control → Volúmenes**. El modo normal no hereda el nivel del torneo.
