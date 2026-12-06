import {ARIA_POWER_COMBO,ARIA_CHARGED_POWER_COMBO} from './aria-power-recipe.mjs'

// Authored pose timing and effect cues only. Combat owns confirmation,
// grounding, meters, damage, gravity, and release back to the round.
export const ENERGY_CAPSULES=5
export const ENERGY_PER_CAPSULE=20
export const POWER_COST=ENERGY_CAPSULES*ENERGY_PER_CAPSULE
const combos={
  aria:ARIA_POWER_COMBO,
  nayla:{
    starter:'jab',reach:80,total:2.04,
    poses:[
      {at:0,state:'power-drum-roll'},
      {at:.18,state:'power-drum-roll'},
      {at:.34,state:'power-drum-roll'},
      {at:.50,state:'melee-heavy-kick',frame:.04},
      {at:.86,state:'shoot',frame:.055},
      {at:1.09,state:'shoot',frame:.065},
      {at:1.32,state:'shoot',frame:.075},
      {at:1.69,state:'ready'},
    ],
    beats:[
      {at:.12,cue:'drum-roll',damage:3},
      {at:.27,cue:'drum-roll',damage:3},
      {at:.43,cue:'drum-roll',damage:4},
      {at:.73,cue:'drum-kick',damage:7,launch:455,push:8},
      {at:1.00,cue:'baqueta-burst',index:0,damage:4,launch:240,push:13},
      {at:1.24,cue:'baqueta-burst',index:1,damage:4,launch:215,push:23},
      {at:1.48,cue:'baqueta-burst',index:2,damage:9,launch:260,push:34,duration:.42},
    ],
  },
  joziel:{
    starter:'jab',reach:80,total:1.64,
    poses:[
      {at:0,state:'melee-uppercut',frame:.015},
      {at:.31,state:'charge',chargePose:1},
      {at:.43,state:'charge',chargePose:3},
      {at:.59,state:'charge',chargePose:6},
      {at:1.19,state:'charge-release',chargePose:4},
      {at:1.35,state:'ready'},
    ],
    beats:[
      {at:.16,cue:'uppercut',damage:9,launch:440},
      {at:.60,cue:'blue-pillar',damage:10,launch:318,push:9,duration:.53},
      {at:1.03,cue:'final-cry',damage:13,launch:240,push:21,duration:.48},
    ],
  },
  lore:{
    starter:'light-kick',reach:84,total:1.73,
    poses:[
      {at:0,state:'melee-spin',frame:.06},
      {at:.37,state:'melee-sweep',frame:.05},
      {at:.71,state:'melee-heavy-kick',frame:.07},
      {at:1.05,state:'melee-air-kick',frame:.055},
      {at:1.40,state:'ready'},
    ],
    beats:[
      {at:.22,cue:'roundhouse',damage:7},
      {at:.54,cue:'low-kick',damage:6},
      {at:.88,cue:'sky-kick',damage:9,launch:420,actorLaunch:225,push:8},
      {at:1.17,cue:'sky-kick',damage:11,launch:255,push:16,duration:.39},
    ],
  },
}

export const JOZIEL_BLUE_INFERNO={
  starter:'throw',entry:'close-grab',reach:58,opening:5,
  presentation:'blue-inferno',total:2.83,
  poses:[
    {at:0,state:'melee-throw',frame:.145,rate:0},
    {at:.22,state:'charge',chargePose:2},
    {at:.43,state:'charge',chargePose:4},
    {at:.62,state:'charge',chargePose:6},
    {at:2.16,state:'charge-release',chargePose:6},
    {at:2.48,state:'ready'},
  ],
  beats:[
    {at:.87,cue:'blue-inferno-rain',index:0,damage:6,duration:.38},
    {at:1.36,cue:'blue-inferno-rain',index:1,damage:6,duration:.38},
    {at:1.83,cue:'blue-inferno-rain',index:2,damage:4,duration:.38},
    {at:2.07,cue:'blue-inferno-launch',damage:20,launch:465,push:115,duration:.83},
  ],
}

export function registerPowerCombo(character,recipe){
  if(typeof character!=='string'||!recipe||!Number.isFinite(recipe.total)||recipe.total<=0||
    !Array.isArray(recipe.beats)||!recipe.beats.length||!Array.isArray(recipe.poses)||!recipe.poses.length)return false
  combos[character]=recipe
  return true
}

export const powerComboFor=(character,practiceAriaVariant,practiceJozielVariant)=>
  character==='joziel'&&practiceJozielVariant==='charged'?JOZIEL_BLUE_INFERNO:
  character==='aria'&&practiceAriaVariant==='charged'?ARIA_CHARGED_POWER_COMBO:
  character==='black'?combos.joziel:
  Object.hasOwn(combos,character)?combos[character]:null
