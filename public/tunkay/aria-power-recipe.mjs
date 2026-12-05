// Authored Aria atlas poses; timings are seconds within one confirmed combo.
export const ARIA_POWER_COMBO = {
  starter:'jab', reach:78, total:2.06,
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
