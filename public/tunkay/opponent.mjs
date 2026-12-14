import {FLOOR, POWER_COST, NAYLA_FLASH_COST, hasFreeProjectile, WALK_EDGE, WORLD_WIDTH, STRIKES, availableBreaker, availableGuardCross, availableFollowups, canPursue, canStartEvade, deckOffset, hasFullFightKit, selectedStrike, canStartLoreImbue, LORE_IMBUE_COST, canFlameKneeFollowup} from './combat.mjs?v=fuego-fx-combate-1'
import {authoredMeleeReach,meleeStepBudget} from './melee-contact.mjs?v=flama-20261212-r2'

const WAIT = {move:0}
const LOW_GUARDS = new Set(['crouch','crawl','guard-low'])
const THREATENING = new Set(['charge','run','slide','backdash'])

// These are physical inputs. The engine maps the buttons and modifiers to
// moves; frame data and legal cancel routes come from combat, not the bot.
const ATTACK_BUTTONS=['jab','heavy-punch','light-kick','heavy-kick']
const inputVariants=[{}, {down:true}, {charge:true}]
const catalogCache=new Map()
function moveCatalog(character,airborne=false){
  const fullKit=hasFullFightKit(character)
  const key=String(fullKit)+':'+airborne+':'+(character==='lore')
  if(catalogCache.has(key))return catalogCache.get(key)
  const options=new Map()
  for(const mode of airborne?[inputVariants[0]]:inputVariants){
    for(const strike of ATTACK_BUTTONS){
      const input={strike,...mode}
      const move=selectedStrike(input,airborne,fullKit)
      const stats=STRIKES[move]
      if(!stats)continue
      const powered=character!=='lore' && mode.charge && (move==='jab'||move==='light-kick')
      const id=powered?'powered-'+move:move
      if(!options.has(id))options.set(id,{id,move,stats,...input,energy:powered?45:0,powered})
    }
  }
  const entries=[...options.values()]
  catalogCache.set(key,entries)
  return entries
}

function openingReach(action,character,defender,direction){
  if(action.powered)return Math.max(104,action.stats.reach)
  const reach=authoredMeleeReach(character,defender,action.move,direction)
  return reach===null?action.stats.reach:Math.min(action.stats.reach,reach+meleeStepBudget(action.move)*.62)
}

export function createOpponent(random = Math.random) {
  let assess = 0
  let attackCooldown = 0
  let specialCooldown = 0
  let jumpCooldown = 0
  let defenseCooldown = 0
  let chargeCooldown = 0
  let breakerCooldown = 0
  let rollCooldown = 0
  let consideredGuard = false
  let consideredComboHits = 0
  let chargeTime = 0
  let lastAttack
  let movement = WAIT
  let airAttack = false
  let backdashTap = 0
  const recentlyUsed = []
  let pursuitConsidered=false
  let preferredPower='charged'
  let queuedPower=null
  let observePower=0
  let seekGrab=0
  let missedGrabs=0
  let impulseNext=false
  let portalPlan=false

  function attack(move) {
    lastAttack = move.id
    recentlyUsed.push(move.id)
    if(recentlyUsed.length>4)recentlyUsed.shift()
    attackCooldown = .15 + random()*.25
    movement = WAIT
    return {move:0,attack:true,strike:move.strike,down:move.down,charge:move.charge}
  }

  return (target, fighter, dt, shots = [], index = 1, character = 'joziel', flatArena = true, remaining = Infinity, targetCharacter = 'joziel', powerReady=false, powerKit=false, livePower=null) => {
    assess -= dt
    attackCooldown -= dt
    specialCooldown -= dt
    jumpCooldown -= dt
    defenseCooldown -= dt
    chargeCooldown -= dt
    breakerCooldown -= dt
    rollCooldown -= dt
    const hasVariants=character==='joziel'||character==='aria'
    const liveReady=livePower&&powerKit&&fighter.energy>=POWER_COST
    if(queuedPower){
      observePower-=dt
      // Only a confirmed power spends MAX. Allow a shorter approach
      // after two missed grabs instead of retrying the same setup forever.
      if(fighter.energy<8&&fighter.powerCooldown>0){
        preferredPower=character==='aria'?(queuedPower==='charged'?'triple-rebote':queuedPower==='triple-rebote'?'simple':'charged'):
          queuedPower==='charged'?'simple':'charged'
        queuedPower=null
        missedGrabs=0
      }else if(observePower<=0){
        if(queuedPower==='charged'&&liveReady)missedGrabs++
        queuedPower=null
      }
    }
    if(!liveReady){seekGrab=0;missedGrabs=0}
    const gap = target.x - fighter.x
    const direction = Math.sign(gap) || fighter.facing
    const distance = Math.abs(gap)
    const away = -direction
    const grounded = fighter.y === FLOOR
    const exhibition=Number.isFinite(remaining)
    const targetOpen=!target.block&&!LOW_GUARDS.has(target.state)&&target.state!=='guard-high'
    const urgent=exhibition&&remaining<17&&fighter.hp<=target.hp
    if(fighter.cancelFrom!=='uppercut')pursuitConsidered=false
    const heightGap = target.y - fighter.y
    const retreatSpace = direction > 0 ? fighter.x - WALK_EDGE : WORLD_WIDTH - WALK_EDGE - fighter.x
    const projectileY = fighter.y + (flatArena ? 0 : deckOffset(fighter.x)) - 73
    const incoming = shots.some(shot => shot.owner !== index && !shot.hit && !shot.returning && !shot.drop &&
      (fighter.x - shot.x)*shot.direction > 0 && Math.abs(fighter.x - shot.x) < 205 &&
      Math.abs(projectileY - shot.y) < 48)
    const enemyStrike = target.strike?.stats
    const jabReaction = exhibition ? .045 : .070
    const threatened = (enemyStrike && target.frame >= jabReaction && distance < enemyStrike.reach + 13 || target.slide > 0 && distance < 110) && Math.abs(heightGap) < 49
    const groundKit=hasFullFightKit(character)
    const breaker = groundKit && breakerCooldown<=0 ? availableBreaker(fighter,target) : null
    const inRecoil=fighter.hurt>0 || (fighter.downed && !grounded)
    if(!inRecoil)consideredComboHits=0
    if(!fighter.block)consideredGuard=false
    if(breaker==='combo-breaker' && (target.combo?.hits??0)>consideredComboHits && fighter.frame>=.035){
      consideredComboHits=target.combo.hits
      // Don't immediately empty the full starting meter at the first light
      // two-hit pressure. Reconsider if an actual combo adds a third hit.
      const dangerous=fighter.downed||fighter.hp<=56||retreatSpace<100||target.combo.hits>=3
      const escapeChance=dangerous?(exhibition?.90:.67):(exhibition?.48:.29)
      if(random()<escapeChance) {
        breakerCooldown=1.3+random()*.5
        movement=WAIT
        return {move:0,breaker:true}
      }
    }

    if (grounded && fighter.state !== 'jump-prep') airAttack = false
    if (fighter.downed || fighter.hurt || fighter.slide > 0 || fighter.portal || fighter.evadeTime > 0 || fighter.breakerRecoil > 0 || fighter.breakerAction > 0) {
      chargeTime = 0
      backdashTap = 0
      movement = WAIT
      return WAIT
    }

    if (fighter.block > 0) {
      if (!consideredGuard && fighter.block <= .157) {
        consideredGuard=true
        if(rollCooldown<=0&&availableGuardCross(fighter,target,character)&&random()<(exhibition?.48:.28)){
          rollCooldown=1.15
          movement=WAIT
          return {move:direction,evade:true}
        }
        const decision=random()
        const pressure=target.swing>.08 || target.cancelTime>0 || target.combo?.hits>=2
        if(breaker==='breaker' && pressure && decision<(exhibition?.64:.39)){
          breakerCooldown=1.3+random()*.7
          movement=WAIT
          return {move:away,breaker:true}
        }
        if(attackCooldown<=0 && groundKit && grounded && distance<82 && Math.abs(heightGap)<42 && decision>.89){
          return attack({id:'counter'})
        }
      }
      return {move:away,down:fighter.state==='guard-low'}
    }

    if(character==='joziel'&&livePower&&canFlameKneeFollowup(fighter,target))
      return {move:0,flameKnee:true}

    if (fighter.swing > 0) {
      if(canPursue(fighter,target)&&!pursuitConsidered){
        pursuitConsidered=true
        if(random() < (exhibition?.74:.4)){
          airAttack=true
          const strike=character==='nayla'||character==='lore'?'heavy-kick':random()<.55?'heavy-kick':'heavy-punch'
          return {move:direction*.48,jump:true,attack:true,strike}
        }
      }
      const routes=availableFollowups(fighter,target)
      const options=moveCatalog(character,!grounded).filter(action=>!action.charge&&routes.includes(action.move))
      if(options.length){
        const fresh=options.filter(action=>!recentlyUsed.includes(action.id))
        const pool=fresh.length?fresh:options
        return attack(pool[Math.floor(random()*pool.length)])
      }
      return WAIT
    }

    if (fighter.state === 'jump-prep') return movement

    if (!grounded) {
      // A real aerial portal uses the existing Charge + Fire input and pays
      // a capsule. Reserve near-MAX for the charged three-portal combo.
      if(character==='aria'&&!fighter.portal&&!airAttack&&fighter.energy>=20&&fighter.energy<86&&
         target.y===FLOOR&&!target.downed&&distance>75&&distance<285&&fighter.vy>24&&
         (portalPlan||specialCooldown<=0&&distance>140)){
        portalPlan=false
        airAttack=true
        specialCooldown=2.65
        return {move:0,charge:true,fire:true}
      }
      if(portalPlan&&!fighter.portal&&distance>66&&distance<330)
        return {move:distance>120?direction*.45:0}
      portalPlan=false
      if (!airAttack && Math.abs(heightGap) < 41) {
        const choices=moveCatalog(character,true).filter(action=>distance<openingReach(action,character,targetCharacter,direction))
        if(choices.length){
          airAttack=true
          return attack(choices[Math.floor(random()*choices.length)])
        }
      }
      if (!fighter.doubleJump && fighter.frame > .24 && fighter.vy > 38 &&
        distance > 95 && distance < 230 && random() < .14) {
        jumpCooldown = 1.4
        airAttack = false
        return {move:direction*.7,jump:true}
      }
      return {move:distance > 63 ? direction*.64 : 0}
    }

    portalPlan=false
    // Watch every grounded frame for a genuinely legal power opener. The
    // slow normal-attack lottery (assess) often missed the short grab window.
    // Do not bypass hit/guard/projectile checks or command cooldown.
    if(liveReady&&attackCooldown<=0&&targetOpen&&!target.swing&&target.y===FLOOR&&!target.downed&&!incoming){
      const wantGrab=hasVariants&&(livePower.featured||preferredPower==='charged')&&missedGrabs<2
      const grab=hasVariants&&livePower.charged
      const waitForGrip=wantGrab&&!grab&&livePower.simple&&distance<95&&!urgent&&seekGrab<.64
      const variant=character==='aria'&&preferredPower==='triple-rebote'&&livePower.triple?'triple-rebote':
        waitForGrip?null:wantGrab&&grab?'charged':livePower.simple?'simple':grab?'charged':null
      if(variant){
        queuedPower=variant
        observePower=1.35
        seekGrab=0
        attackCooldown=.48
        specialCooldown=1.8
        movement=WAIT
        return {move:0,power:true,powerVariant:variant}
      }
    }

    const beyondRival=direction>0 ? WORLD_WIDTH-WALK_EDGE-target.x : target.x-WALK_EDGE
    const crossingOpening=!target.downed && target.y===FLOOR && distance>=47 && distance<=93 && beyondRival>=35 &&
      (threatened && target.frame<(enemyStrike?.windup??.3)+.04 || !target.strike && target.swing>.18)
    if(rollCooldown<=0 && defenseCooldown<=0 && canStartEvade(fighter,character) && crossingOpening &&
      (exhibition || !enemyStrike?.throw)){
      rollCooldown=1.16+random()*.48
      if(random()<(exhibition?.53:.29)){
        defenseCooldown=.57
        chargeTime=0
        backdashTap=0
        movement=WAIT
        return {move:direction,evade:true}
      }
    }

    if (incoming || threatened) {
      chargeTime = 0
      backdashTap = 0
      if (defenseCooldown <= 0 && (incoming || random() < .59)) {
        defenseCooldown = .35 + random()*.45
        assess = .16
        if (incoming && jumpCooldown <= 0 && (retreatSpace < 65 || random() < .48)) {
          jumpCooldown = 1.2
          movement = {move:direction*.62}
          return {...movement,jump:true}
        }
        if (!incoming && !enemyStrike?.throw && distance < 95 && retreatSpace > 90 && rollCooldown<=0 &&
            canStartEvade(fighter,character) && random() < .16) {
          rollCooldown=1.25+random()*.52
          movement = WAIT
          return {move:away,evade:true}
        }
        movement = {move:away,down:enemyStrike?.zone === 'low' || target.slide>0}
      }
      if (incoming) return {move:away}
      if (assess > 0) return movement
    }

    if (backdashTap > 0) {
      backdashTap--
      if (backdashTap) return WAIT
      movement = {move:away*.87}
      return movement
    }
    if (!urgent && chargeTime > 0 && distance > 205 && target.y === FLOOR && !THREATENING.has(target.state)) {
      chargeTime -= dt
      return {move:0,charge:true}
    }
    chargeTime = 0
    if (assess > 0) return movement

    assess = .12 + random()*.15
    const roll = random()
    movement = {move:direction*(distance > 150 ? 1 : .65)}

    if (attackCooldown <= 0 && distance < 81 && heightGap < -12 && heightGap > -78 && target.vy > 0) {
      return attack({id:'uppercut',strike:'heavy-punch',down:true})
    }
    if(liveReady&&attackCooldown<=0&&targetOpen&&!target.swing&&target.y===FLOOR&&!target.downed&&!incoming&&
        hasVariants&&(livePower.featured||preferredPower==='charged')&&missedGrabs<2&&
        !livePower.charged&&livePower.simple&&distance<95&&!urgent&&seekGrab<.64){
      seekGrab+=assess
      return movement={move:direction*.73}
    }
    if(!livePower&&powerReady&&attackCooldown<=0&&targetOpen&&
       roll<(exhibition?1:urgent?.77:.45)){
      specialCooldown=2.9
      attackCooldown=.55
      movement=WAIT
      return {move:0,power:true}
    }
    if(character==='lore'&&specialCooldown<=0&&attackCooldown<=0&&distance<123&&
       targetOpen&&!target.swing&&!target.downed&&Math.abs(heightGap)<24&&!incoming&&
       fighter.energy<POWER_COST-LORE_IMBUE_COST&&canStartLoreImbue(fighter)&&roll<.55){
      specialCooldown=2.1
      attackCooldown=.21
      movement=WAIT
      return {move:0,imbue:true}
    }
    if (attackCooldown <= 0 && distance < 119 && Math.abs(heightGap) < 39 && !target.downed) {
      const lowGuard = LOW_GUARDS.has(target.state)
      const highGuard = target.state === 'guard-high' || target.block > 0 && !lowGuard
      const options = moveCatalog(character).filter(action => distance < openingReach(action,character,targetCharacter,direction) &&
        action.id !== lastAttack && (!action.stats.groundOnly || target.y === FLOOR) && fighter.energy >= action.energy &&
        (!lowGuard || action.stats.zone === 'face' || action.stats.throw) &&
        (!highGuard || action.stats.zone === 'low' || action.stats.throw) &&
        (!action.powered || !liveReady) &&
        (!action.charge || action.move === 'combo' || highGuard || lowGuard || roll < .32))
      if (options.length) {
        const fresh=exhibition?options.filter(move=>!recentlyUsed.includes(move.id)):[]
        const pool=fresh.length?fresh:options
        const kicks = ['lore','nayla'].includes(character) ? pool.filter(move=>move.strike.endsWith('-kick')) : []
        const flame=livePower&&character==='joziel'&&roll<.58
          ? pool.filter(move=>['heavy-punch','heavy-kick','uppercut'].includes(move.move)) : []
        const choices = flame.length ? flame : kicks.length && roll<.64 ? kicks : pool
        return attack(choices[Math.floor(random()*choices.length)])
      }
    }

    if(exhibition&&powerKit&&fighter.energy>=POWER_COST&&!urgent&&distance>76&&target.y===FLOOR&&!target.downed){
      movement={move:direction*(distance>125?1:.68)}
      return movement
    }
    if(character==='aria'&&livePower&&!liveReady&&fighter.energy>=20&&fighter.energy<86&&
      distance>125&&distance<270&&target.y===FLOOR&&!target.downed&&specialCooldown<=0&&jumpCooldown<=0&&
      !incoming&&!threatened&&roll<.22){
      portalPlan=true
      specialCooldown=1.20
      jumpCooldown=1.25
      movement={move:distance>188?direction*.33:0}
      return {...movement,jump:true}
    }
    if (specialCooldown <= 0 && Math.abs(heightGap) < 43) {
      if (character === 'aria' && distance > 107 && distance < 151 && roll < .45) {
        specialCooldown = 1.5
        return {move:0,charge:true,fire:true}
      }
      const flash=character==='nayla'&&target.state==='charge'&&distance<275&&fighter.energy>=NAYLA_FLASH_COST&&(!exhibition||fighter.energy<POWER_COST-10)&&roll<.24
      if (character!=='lore' && hasFreeProjectile(fighter,shots,index) && distance >= 142 && distance < 550 &&
        (target.state === 'charge' || roll < (distance > 210 ? .48 : .22))) {
        specialCooldown = 1.3 + random()*.85
        movement = WAIT
        const impulse=livePower&&character==='joziel'&&distance>=180&&distance<=380&&impulseNext
        if(livePower&&character==='joziel')impulseNext=!impulseNext
        return {move:0,fire:true,charge:flash,...(impulse?{shotVariant:'impulse'}:{})}
      }
    }

    const canCharge = chargeCooldown <= 0 && fighter.energy < (powerKit?POWER_COST:0)
    if (!urgent && canCharge && distance > 225 && target.y === FLOOR && !THREATENING.has(target.state) && roll < .65) {
      chargeTime = .55 + random()*.75
      chargeCooldown = 3.5 + random()*1.7
      movement = WAIT
      return {move:0,charge:true}
    }

    if (jumpCooldown <= 0 && distance > 104 && distance < 245 && (roll > .77 || retreatSpace < 60)) {
      jumpCooldown = 1.3 + random()*.55
      movement = {move:direction*.75}
      return {...movement,jump:true,shortHop:distance < 155}
    }
    if (attackCooldown <= 0 && distance > 117 && distance < 166 && Math.abs(heightGap) < 27 && roll < .22) {
      attackCooldown = .65
      movement = WAIT
      return {move:direction,down:true,attack:true}
    }
    if (!urgent && distance < 215 && retreatSpace > 85 && (roll < .22 || canCharge && roll < .42)) {
      movement = {move:away*.87}
      if (retreatSpace > 145 && !fighter.backHeld && roll < .09) backdashTap = 2
    } else if (distance < 75) {
      movement = WAIT
    }
    return movement
  }
}
