const studio = document.querySelector('.studio');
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
    toggle.focus();
  }
}

async function switchScreen() {
  if (switching) return;
  switching = true;
  try {
    if (isNative()) {
      const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
      if (exit) await exit.call(document);
    } else if (fallback) {
      fallback = false;
    } else {
      restoreFocus = true;
      // Do this from the operator tap; do not request any screen-orientation lock.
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

toggle.addEventListener('click', switchScreen);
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
