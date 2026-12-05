import { createFuegoFightCommentary, fuegoMatchResult } from './fuego-commentary.mjs?v=1'
import { fuegoPresenterTurns, fuegoBreakMoment } from './fuego-presenters.mjs?v=2'
import { createFuegoLiveQueue, fallbackAudioPlan } from './fuego-live-events.mjs?v=2'

const program = document.querySelector('#program')
const game = document.querySelector('#game')
const studio = program.closest('.studio')
const tools = document.querySelector('#studio-tools')
const toolsToggle = tools.querySelector('summary')
const controls = {
  enter: document.querySelector('#enter'),
  interval: document.querySelector('#toggle-break'),
  back: document.querySelector('#back-to-lobby'),
  gameControls: document.querySelector('#toggle-controls'),
  auto: document.querySelector('#auto-break'),
  autoControl: document.querySelector('#auto-break-control'),
  gift: document.querySelector('#simulate-gift'),
}
const scenes = Object.fromEntries(['lobby','combat','interval'].map(name=>[name,document.getElementById(name)]))
const arenaSrc = '/tunkay/index.html'
let loaded = false
let pausedByStudio = null
let showGameControls = true
let resultObserver = null
let breakDelay = 0
let breakReturn = 0
let resultHandled = false
let completedMatches = 0
let fightCommentary = createFuegoFightCommentary()
let commentaryTimer = 0
const gifts = createFuegoLiveQueue({lineGapMs: 0, giftLimit: 1, giftTtlMs: 10 * 60_000})
const giftCaption = document.querySelector('#gift-caption')
let nextGift = 0

function renderTurns(panelId, turns) {
  const panel = document.getElementById(panelId)
  if (!panel) return
  const lines = turns.map(({presenter,text}) => {
    const line = document.createElement('p')
    const name = document.createElement('strong')
    name.textContent = presenter + ': '
    line.append(name, text)
    return line
  })
  panel.replaceChildren(...lines)
}

function renderPresenters(panelId, moment) {
  renderTurns(panelId, fuegoPresenterTurns(moment))
}

function watchFightCommentary(doc) {
  clearInterval(commentaryTimer)
  fightCommentary = createFuegoFightCommentary()
  const arena = doc.getElementById('arena')
  const result = doc.getElementById('result')
  const bars = ['hp0','hp1'].map(id=>doc.getElementById(id))
  if (!arena || !result || bars.some(bar=>!bar)) return
  commentaryTimer = setInterval(() => {
    if (document.hidden || program.dataset.scene !== 'combat') return
    if (!doc.getElementById('intro')?.hidden || !doc.getElementById('versus-menu')?.hidden
      || doc.getElementById('options')?.open) return
    const turns = fightCommentary.observe({
      serial: Number(arena.dataset.roundSerial),
      fighters: [arena.dataset.fighterLeft,arena.dataset.fighterRight],
      hp: bars.map(bar=>bar.value),
      active: !arena.parentElement?.dataset.finished,
      finished: !result.hidden,
      winner: result.dataset.winner,
      score: doc.getElementById('verdict')?.textContent,
    })
    if (turns.length) renderTurns('presenter-entry', turns)
  }, 420)
}

function rehearsedGift() {
  const dispatch = gifts.next({phase: 'match-break'})
  if (!dispatch) return
  giftCaption.textContent = 'Regalo simulado · ' + fallbackAudioPlan(dispatch, {audioEnabled: false}).caption
  giftCaption.hidden = false
  controls.gift.textContent = 'Simular regalo'
}


function clearBreakTimers() {
  clearTimeout(breakDelay)
  clearTimeout(breakReturn)
  breakDelay = breakReturn = 0
}

// Listen only to the local completed-match screen. It is hidden between rounds.
// Auto-rehearsal is limited to the one-match PC-vs-PC mode, never the existing
// continuous auto-rematch mode. Do not read from or send anything to providers.
function watchResult(doc) {
  resultObserver?.disconnect()
  resultHandled = false
  const result = doc.getElementById('result')
  if (!result) return
  const eligible = () => controls.auto.checked && program.dataset.scene === 'combat'
    && !result.hidden && result.dataset.exhibition === 'true'
    && doc.getElementById('versus-menu')?.hidden && !doc.getElementById('options')?.open
  resultObserver = new MutationObserver(() => {
    if (result.hidden) {
      resultHandled = false
      clearTimeout(breakDelay)
      breakDelay = 0
      return
    }
    if (resultHandled || breakDelay || !eligible()) return
    // The game has already played its celebration before showing the result.
    // Keep the result readable before taking the short sponsor rehearsal.
    breakDelay = setTimeout(() => {
      breakDelay = 0
      if (!eligible()) return
      resultHandled = true
      completedMatches += 1
      show('interval', {afterMatch: true})
      breakReturn = setTimeout(() => show('combat'), 7_000)
    }, 1_800)
  })
  resultObserver.observe(result, {attributes: true, attributeFilter: ['hidden']})
}


function arenaDocument() {
  try { return game.contentDocument } catch { return null }
}

// Use the existing local game pause; the prototype does not recreate the clock,
// steal an already-open options dialog, or connect an advertising/streaming service.
function holdArena() {
  if (!loaded || pausedByStudio) return
  const doc = arenaDocument()
  const options = doc?.getElementById('options')
  if (!options || options.open) return
  doc.getElementById('settings')?.click()
  if (options.open) pausedByStudio = options
}

function resumeArena() {
  if (pausedByStudio?.open && pausedByStudio.ownerDocument === arenaDocument()) pausedByStudio.close()
  pausedByStudio = null
}

function syncGameControls() {
  const doc = arenaDocument()
  if (!loaded || !doc) return
  if (!doc.getElementById('fuego-clean-capture')) {
    const style = doc.createElement('style')
    style.id = 'fuego-clean-capture'
    style.textContent = `
      html.fuego-clean .fight-controls, html.fuego-clean .defense-buttons { visibility: hidden !important; }
      @media (orientation: portrait) {
        .intro, .versus-menu { inset: 0; width: 100%; height: 100%; transform: none; }
        .intro .menu-board { width: min(94%, 660px); }
        .intro .rotate-tip { display: none; }
        .versus-menu { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end;
          grid-template-rows: minmax(0, 1fr) minmax(0, 1.6fr); }
        .versus-portrait { height: 100%; max-height: 34dvh; min-height: 0; }
        .versus-portrait.contender { grid-area: 1 / 1; }
        .versus-portrait.adversary { grid-area: 1 / 2; }
        .versus-menu[data-step="fighter"] .versus-portrait.contender { grid-column: 1 / -1; }
        .versus-center { grid-area: 2 / 1 / auto / -1; align-self: start; width: 100%;
          max-height: 100%; padding-block-end: 42px; }
        .fighter-grid { width: min(100%, 375px); }
      }
    `
    doc.head.append(style)
  }
  doc.documentElement.classList.toggle('fuego-clean',!showGameControls)
}

function show(name, {afterMatch = false} = {}) {
  clearBreakTimers()
  if (name === 'interval') holdArena()
  if (name === 'lobby') holdArena()
  for (const [scene, el] of Object.entries(scenes)) el.hidden = scene !== name
  program.dataset.scene = studio.dataset.scene = name
  tools.open = name !== 'combat'
  if (name === 'combat') requestAnimationFrame(() => {
    if (program.dataset.scene === 'combat') resumeArena()
  })
  controls.gameControls.hidden = name !== 'combat'
  controls.interval.hidden = controls.back.hidden = controls.autoControl.hidden = controls.gift.hidden = name === 'lobby'
  if (name === 'lobby' && gifts.counts().thanks === 0) controls.gift.textContent = 'Simular regalo'
  if (name === 'interval') {
    const doc=arenaDocument()
    const final=doc?.getElementById('result')
    const outcome=afterMatch ? fuegoMatchResult(final?.dataset.winner,doc?.getElementById('verdict')?.textContent) : []
    if (outcome.length && fuegoBreakMoment(completedMatches) !== 'taller') renderTurns('presenter-break', outcome)
    else renderPresenters('presenter-break', afterMatch ? fuegoBreakMoment(completedMatches) : 'control')
    rehearsedGift()
  }
  else giftCaption.hidden = true
  controls.interval.setAttribute('aria-pressed', String(name === 'interval'))
  controls.interval.textContent = name === 'interval' ? 'Volver al combate' : 'Pausa'
  if (name === 'lobby') controls.enter.focus()
  else if (name === 'interval') document.getElementById('break-title').focus()
  else game.focus({preventScroll:true})
}

controls.gameControls.setAttribute('aria-pressed', String(showGameControls))
tools.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || program.dataset.scene !== 'combat' || !tools.open) return
  tools.open = false
  toolsToggle.focus()
})

controls.enter.addEventListener('click',()=>{
  if (!game.hasAttribute('src')) {
    renderPresenters('presenter-entry', 'entrada')
    game.setAttribute('src',arenaSrc)
  }
  show('combat')
})
controls.interval.addEventListener('click',()=>show(program.dataset.scene==='interval'?'combat':'interval'))
controls.gameControls.addEventListener('click',()=>{
  showGameControls = !showGameControls
  controls.gameControls.setAttribute('aria-pressed',String(showGameControls))
  syncGameControls()
})

controls.back.addEventListener('click',()=>show('lobby'))
controls.gift.addEventListener('click', () => {
  gifts.acceptSimulatedGift({source: 'simulation', platform: 'tiktok', type: 'gift',
    streamId: 'ensayo-local', id: 'ensayo-' + (++nextGift), displayName: 'Invitado'})
  if (program.dataset.scene === 'interval') rehearsedGift()
  else controls.gift.textContent = 'Regalo de prueba en cola'
})

controls.auto.addEventListener('change',()=>{ if (!controls.auto.checked && breakDelay) clearBreakTimers() })

game.addEventListener('load',()=>{
  if (!game.hasAttribute('src')) return
  const hasArena = Boolean(arenaDocument()?.getElementById('arena'))
  const loading = document.querySelector('#arena-loading')
  if (!hasArena) {
    loading.textContent = 'No se pudo cargar la arena. Usa la vista horizontal o recarga.'
    return
  }
  loaded = true
  syncGameControls()
  watchResult(arenaDocument())
  watchFightCommentary(arenaDocument())
  loading.hidden = true
  if (program.dataset.scene !== 'combat') holdArena()
})
