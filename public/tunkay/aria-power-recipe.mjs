// Authored Aria atlas poses; timings are seconds within one confirmed combo.
export const ARIA_POWER_COMBO = {
  starter:'jab', reach:78, windup:.23, total:2.06,
  poses:[
    {at:0,state:'melee-jab',frame:.04},
    {at:.20,state:'melee-light-kick',frame:.04},
    {at:.46,state:'melee-heavy-punch',frame:.07},
    {at:.74,state:'melee-braid'},
    {at:1.14,state:'charge',chargePose:6},
    {at:1.46,state:'shoot'},
  ],
  beats:[
    {at:.09,cue:'aria-jab',damage:3,index:0},
    {at:.33,cue:'aria-kick',damage:4,index:0},
    {at:.61,cue:'aria-punch',damage:5,index:0},
    {at:.90,cue:'aria-braid-snap',damage:6,index:1},
    {at:1.26,cue:'aria-binary-gather',damage:0,index:2,duration:.32},
    {at:1.70,cue:'aria-binary-bomb',damage:15,launch:225,index:2,duration:.58},
  ],
}


// The charged rehearsal keeps the original finisher's three airborne relaunches.
const relayDelay=.64, gripHold=.17
export const ARIA_AERIAL_LASH_START=2.18+relayDelay+gripHold
export const ARIA_AERIAL_LASH_INTERVAL=.17
export const ARIA_AERIAL_LASH_ZONES=['face','low','face','body','low','face']
export const ARIA_AERIAL_LASH_BANDS={face:.87,body:.56,low:.28}
const firstRiftExtension=.95
const followup=relayDelay+firstRiftExtension
export const ARIA_CHARGED_POWER_COMBO={
  ...ARIA_POWER_COMBO,starter:'throw',entry:'close-grab',reach:58,
  windup:.48,chargeScreen:true,total:3.52+followup+gripHold,
  poses:[
    {at:0,state:'melee-throw',frame:.145,rate:0},
    ...[
      {at:0,state:'melee-jab',frame:.04},
      {at:.19,state:'melee-light-kick',frame:.02},
      {at:.43,state:'melee-heavy-kick',frame:.08},
      {at:.72,state:'melee-heavy-punch',frame:.07},
      {at:1.01,state:'melee-braid',lash:'high'},
      {at:1.37,state:'melee-braid',lash:'low'},
      {at:1.78,state:'charge',chargePose:6},
      {at:2.10,state:'shoot'},
      {at:1.96+relayDelay,state:'charge',chargePose:4},
      {at:2.02+relayDelay,state:'shoot',frame:.11},
      {at:ARIA_AERIAL_LASH_START-gripHold-.085,state:'melee-braid',frame:.02,rate:.32,lash:'aerial'},
      {at:2.20+followup-.052,state:'shoot',frame:.17,rate:0},
      {at:2.35+followup,state:'charge',chargePose:4},
      {at:2.44+followup,state:'shoot',frame:.11},
      {at:2.82+followup,state:'charge',chargePose:6},
      {at:2.92+followup,state:'shoot',frame:.11},
      {at:3.11+followup,state:'shoot',frame:.25,rate:0},
      {at:3.29+followup,state:'shoot',frame:.25,rate:2.6},
      {at:3.48+followup,state:'ready'},
    ].map(pose=>({...pose,at:pose.at+gripHold}))
  ],
  beats:[
    ...[
      {at:.09,cue:'aria-jab',damage:3,index:0},
      {at:.34,cue:'aria-kick',damage:3,index:0},
      {at:.61,cue:'aria-heavy-kick',damage:3,index:0,duration:.29},
      {at:.88,cue:'aria-punch',damage:4,index:0},
      {at:1.17,cue:'aria-braid-snap',damage:3,index:1,duration:.30},
      {at:1.53,cue:'aria-braid-recoil',damage:2,index:1,duration:.34},
      {at:1.90,cue:'aria-binary-gather',damage:0,index:2,duration:.32},
      {...ARIA_POWER_COMBO.beats.at(-1),at:1.70+relayDelay,damage:11,launch:350,push:56},
      {at:2.09+relayDelay,cue:'aria-portal-cast',index:0,damage:0,duration:1.12},
      ...ARIA_AERIAL_LASH_ZONES.map((_,index)=>({
        at:ARIA_AERIAL_LASH_START-gripHold+index*ARIA_AERIAL_LASH_INTERVAL,
        cue:'aria-braid-aerial',index,damage:1,duration:.17,
        ...(index===0?{suspend:.891}:{})
      })),
      {at:2.20+followup,cue:'aria-portal-burst',index:0,damage:3,launch:290,push:22,duration:.44},
      {at:2.51+followup,cue:'aria-portal-cast',index:1,damage:0,duration:.28},
      {at:2.62+followup,cue:'aria-portal-burst',index:1,damage:7,launch:325,push:34,duration:.47},
      {at:2.99+followup,cue:'aria-portal-cast',index:2,damage:0,duration:.28},
      {at:3.10+followup,cue:'aria-portal-burst',index:2,damage:10,launch:520,push:162,drag:5.5,tumble:true,duration:.85},
    ].map(beat=>({...beat,at:beat.at+gripHold}))
  ],
}
