# AJNLIQ128 — Lumenfall como módulo

- La identidad pertenece a AJNLIQ128 (Firebase). Ningún módulo debe crear cuentas independientes.
- Joziel / Lumenfall conserva su motor Three.js y repositorio propio; Aria y Nayla permanecen como módulos separados.
- El launcher `/joziel/lumenfall` prepara la cuenta central, abre el iframe y entrega el ID token por postMessage únicamente al origen y ventana exactos. El cliente valida igualmente el padre.
- `/api/lumenfall/session` valida Firebase Admin y utiliza UID central para el perfil Supabase `lumenfall_perfiles` y namespace de R2. No hay claves administrativas en el juego.
- El acceso de ensayo `/joziel/lumenfall?preview=door-i` selecciona exclusivamente `https://lumenfall-puerta-i-pruebas.pages.dev`; no acepta URL arbitraria. CORS admite ese origen exacto además del oficial. El cliente de prueba no guarda progreso y el gateway rechaza PATCH del origen de prueba para evitar cambios accidentales. No sustituye la autenticación de servidor.
- La versión oficial sigue siendo la opción predeterminada. No cambiar el dominio principal ni desplegar esta rama central sin validar autenticación, renovación, logout y navegación de retorno.
- Pruebas requeridas: iniciar sesión central; abrir juego oficial; abrir preview; verificar misma UID, renovación, rechazo de token inválido y PATCH desde preview; verificar Aria y Nayla; revisar CORS y errores en móvil. No se ha completado una prueba autenticada de extremo a extremo.
