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


// Showcase only: the same original sequence, followed by three separate
// overhand casts and midair relaunches as the victim starts to descend.
export const ARIA_CHARGED_POWER_COMBO={
  ...ARIA_POWER_COMBO,windup:.135,total:3.52,
  poses:[
    ...ARIA_POWER_COMBO.poses,
    {at:1.96,state:'charge',chargePose:4},
    {at:2.02,state:'shoot',frame:.11},
    {at:2.35,state:'charge',chargePose:4},
    {at:2.44,state:'shoot',frame:.11},
    {at:2.82,state:'charge',chargePose:6},
    {at:2.92,state:'shoot',frame:.11},
    {at:3.11,state:'shoot',frame:.25,rate:0},
    {at:3.29,state:'shoot',frame:.25,rate:2.6},
    {at:3.48,state:'ready'},
  ],
  beats:[
    ...ARIA_POWER_COMBO.beats.slice(0,-1),
    {...ARIA_POWER_COMBO.beats.at(-1),launch:350,push:25},
    {at:2.09,cue:'aria-portal-cast',index:0,damage:0,duration:.28},
    {at:2.20,cue:'aria-portal-burst',index:0,damage:5,launch:290,push:22,duration:.44},
    {at:2.51,cue:'aria-portal-cast',index:1,damage:0,duration:.28},
    {at:2.62,cue:'aria-portal-burst',index:1,damage:7,launch:325,push:34,duration:.47},
    {at:2.99,cue:'aria-portal-cast',index:2,damage:0,duration:.28},
    {at:3.10,cue:'aria-portal-burst',index:2,damage:10,launch:520,push:162,drag:5.5,tumble:true,duration:.85},
  ],
}
