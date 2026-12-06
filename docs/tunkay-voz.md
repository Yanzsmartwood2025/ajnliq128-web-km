# La Flama Blanca: locución del torneo

## Qué se encontró y qué se reutiliza

- **Concierto:** [arIA-LLM, arquitectura de voces](https://github.com/Yanzsmartwood2025/arIA-LLM/blob/main/docs/CONCERT_NATURAL_VOICES.md). Su dúo original en español es **Maia** (Deepgram Aura-2 Celeste) y **Noa** (Aura-2 Estrella). Ambos turnos pasan por [la ruta de voz privada del concierto](https://github.com/Yanzsmartwood2025/arIA-LLM/blob/main/src/app/api/voice/speak/route.ts), con autorización de operadora Firebase, y se reproducen de uno en uno. Se reaprovecha ese servicio; no hay una segunda copia de sus claves ni de su aplicación.
- **Muebles:** [PR de YAN’Z Smart Wood #1](https://github.com/Yanzsmartwood2025/yanzsmartwood/pull/1), aún abierto en la revisión. Su rama prepara Deepgram mediante los nombres de entorno `DEEPGRAM_API_KEY` y `DEEPGRAM_VOICE_MODEL`; el chat usa `GROQ_API_KEY`. Eso no prueba que estén activos en un entorno real. No se usó el sitio de muebles como proveedor ni se leyó/copió el valor de ninguna clave.
- **Google/Deepgram STT:** no hacen falta para narrar estados que ya emite el juego. No se solicita micrófono, no se habilitan otra API ni plan, y no se confirma gratuidad o cuota a partir de una variable de entorno. La comprobación real debe hacerse desde el panel de facturación autorizado, antes de habilitar esta conexión.

## Modo Live y autorización

1. En AJNLIQ128, configurar `TUNKAY_LIVE_OPERATOR_EMAIL` como variable privada de servidor para la cuenta autorizada. `TUNKAY_LIVE_OPERATOR_UID` es opcional y fija además el mismo UID; no se exponen el correo ni el UID en el HTML, los módulos públicos o un parámetro de URL.
2. Confirmar que Tunkay y el concierto verifican tokens del mismo proyecto Firebase y que esa cuenta es la operadora registrada en arIA. No cambiar el operador del concierto para resolver discrepancias. En producción ambas páginas muestran el mismo proyecto Firebase público.
3. En AJNLIQ128, configurar también `TUNKAY_CONCERT_VOICE_ENABLED=true` y volver a desplegar. No copiar la clave de Deepgram: sigue en el proyecto arIA y los consumos siguen asociados a ese servicio. Las voces disponibles en Fuego son las del catálogo en español que acepta arIA, con selección para ambos locutores.
4. Abrir Tunkay con la sesión operadora, entrar a **Modo Live** desde el menú y elegir luchadores, escenario y voces. Probar una frase de cada voz antes de iniciar el ensayo. El resto de usuarios entra al juego normal; ningún parámetro reemplaza la autorización de Firebase.
5. El servidor verifica la sesión, el correo verificado y, si está configurado, el UID antes de pedir audio. Reenvía al origen fijo del concierto únicamente hechos autorizados del juego y la voz elegida de un catálogo cerrado. No envía texto libre ni comentarios del público a Deepgram, y no acepta un proveedor alternativo como éxito.
6. La ruta usa cache temporal, límites locales por instancia y los del servicio de arIA; no es una garantía de presupuesto global. Si Deepgram falla, el modo conserva los subtítulos y no sustituye al locutor por una voz del navegador sin avisar.

La voz sigue el estado real del juego para combate, poca vida, ventaja, victoria/empate, publicidad y regreso. Es un guion reactivo verificado, no acceso a los agentes musicales ni una conversación sin restricciones. Pruebas locales con proveedor/Firebase simulados:

```sh
node --test app/api/tunkay/torneo/locucion/service.test.mjs
```

Ensayo real pendiente con cuenta operadora autorizada y navegador Android: verificar contraste entre Maia y Noa, volumen, respuesta natural, que ambas se oigan en la fuente de captura elegida y que no se superpongan a los anuncios.
