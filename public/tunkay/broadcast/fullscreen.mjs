const studio = document.querySelector('.studio');
const play = document.querySelector('#enter');
const toggle = document.querySelector('#toggle-fullscreen');
const notice = document.querySelector('#fullscreen-notice');

let fallback = false;
let switching = false;
let restoreFocus = false;

function isNative() {
  return document.fullscreenElement === studio || document.webkitFullscreenElement === studio;
}

function sync() {
  const expanded = isNative() || fallback;
  studio.dataset.expanded = String(expanded);
  toggle.setAttribute('aria-pressed', String(expanded));
  toggle.textContent = expanded ? 'Salir de pantalla completa' : 'Pantalla completa';
  notice.textContent = fallback ? 'Este navegador no permite pantalla completa. Vista ampliada sin recortar.' : '';
  notice.hidden = !fallback;
  if (!expanded && restoreFocus) {
    restoreFocus = false;
    const tools = toggle.closest('details');
    const target = tools && !tools.open ? tools.querySelector('summary') : toggle;
    target?.focus({preventScroll: true});
  }
}

async function switchScreen({enterOnly = false} = {}) {
  if (switching || (enterOnly && (isNative() || fallback))) return;
  switching = true;
  try {
    if (isNative()) {
      const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
      if (exit) await exit.call(document);
    } else if (fallback) {
      fallback = false;
    } else {
      restoreFocus = true;
      // This must run synchronously from Entrar or the operator's explicit tap.
      const enter = studio.requestFullscreen ?? studio.webkitRequestFullscreen;
      try {
        if (!enter) throw new Error('Fullscreen API unavailable');
        await enter.call(studio);
        fallback = !isNative();
      } catch {
        fallback = true;
      }
    }
  } catch {
    // Native view may already be exiting (e.g. Escape/browser system control).
  } finally {
    switching = false;
    sync();
  }
}

toggle.addEventListener('click', () => switchScreen());
// Do not request again when returning to the game from Portada or a pause.
play.addEventListener('click', () => switchScreen({enterOnly: true}), {once: true});
document.addEventListener('fullscreenchange', () => {
  if (isNative()) fallback = false;
  sync();
});
document.addEventListener('webkitfullscreenchange', () => {
  if (isNative()) fallback = false;
  sync();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !fallback) return;
  fallback = false;
  sync();
});
toggle.hidden = false;
sync();
