// Private draft; schema describes stable checkpoints only, never account identity.
const own=(v)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v,keys)=>own(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bool=v=>typeof v==='boolean', num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b, int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const enumList=(v,allowed)=>Array.isArray(v)&&v.length<=allowed.length&&new Set(v).size===v.length&&v.every(x=>allowed.includes(x));
const BIRTH_X=[166,204,192,190,208,218], INTRO=['aria-lab-light-es','aria-lab-lab-es','aria-lab-beyond-es','aria-lab-self-es','aria-lab-hands-es'];
const CUES=[...INTRO,'dialogue-curiosity','dialogue-door','dialogue-success','dialogue-fall','dialogue-think','dialogue-changing','dialogue-effort','dialogue-tired','dialogue-confused','dialogue-upward','dialogue-recognize','dialogue-robot','dialogue-robot-success','dialogue-guard'];
const CITY_SEEN=['nayla.opening.01','nayla.bus.05','nayla.missed_bus.01'];
const STEPS=[['openeyes'],['check'],['rise','rest'],['goKitchen'],['sip','skipCoffee'],['eat','packfood','skipFood'],['goBathroom'],['brush'],['goWardrobe'],['ready','choose'],['continueDressed'],['basic','checkbag'],['goEntry'],['openDoor'],['direct','long']];
const steps=v=>Array.isArray(v)&&v.length<=STEPS.length&&v.every((id,i)=>STEPS[i].includes(id));
const facing=v=>['left','right'].includes(v);
function birth(b){if(b===null)return true;if(exact(b,['version','done']))return b.version===3&&b.done===true;return exact(b,['version','room','x','y'])&&b.version===3&&int(b.room,0,5)&&num(b.x,.65,BIRTH_X[b.room]+.01)&&num(b.y,-.01,18)}
function combat(c){if(c===null)return true;if(!own(c)||c.version!==4||!bool(c.bonusCompleted)||!int(c.tutorialMask,0,63))return false;
 if(['training','portal'].includes(c.phase)){if(!exact(c,['version','phase','bots','x','bonusCompleted','tutorialMask'])||!num(c.x,30,86)||!Array.isArray(c.bots)||c.bots.length!==3||!c.bots.every((b,i)=>exact(b,['id','active'])&&b.id===i+1&&bool(b.active)))return false;return (c.phase==='portal')===c.bots.every(b=>!b.active)}
 if(!exact(c,['version','phase','index','cleared','bonusCompleted','tutorialMask'])||!int(c.index,0,3)||!bool(c.cleared))return false;
 return c.phase==='story'?c.index===3&&c.cleared:c.phase===(c.index===3?'boss':'elite')}
function city(c){return exact(c,['version','x','z','facing','seen','decision'])&&c.version===9&&num(c.x,3.56,5.24)&&num(c.z,.75,959.25)&&facing(c.facing)&&enumList(c.seen,CITY_SEEN)&&[null,'call','listen'].includes(c.decision)}
export function validGameProgress(game,p){
 if(game==='aria')return exact(p,['version','birth','combat','portalDone','musicStage','sceneCues','portalVoices'])&&p.version===25&&birth(p.birth)&&combat(p.combat)&&bool(p.portalDone)&&int(p.musicStage,0,4)&&enumList(p.sceneCues,CUES)&&enumList(p.portalVoices,INTRO)&&(!p.combat||p.birth?.done===true)&&(!(p.birth?.done||p.birth?.room>=5)||p.portalDone)&&(!p.portalDone||p.musicStage===4)&&(!(p.birth?.room<4)||!p.portalDone)&&(!(p.birth?.room>=1)||p.musicStage>=Math.min(4,p.birth.room));
 if(game==='nayla'){if(p?.scene==='home')return exact(p,['version','scene','actions','x','z','facing'])&&p.version===18&&steps(p.actions)&&num(p.x,-3.355,3.355)&&num(p.z,.245,5.355)&&facing(p.facing);if(p?.scene==='city')return exact(p,['version','scene','city','homeActions'])&&p.version===18&&city(p.city)&&steps(p.homeActions)&&(p.homeActions.length===0||p.homeActions.length===STEPS.length);return false}
 return false
}
export function validEnvelope(game,e){return exact(e,['schema','revision','progress'])&&e.schema===1&&int(e.revision,0,Number.MAX_SAFE_INTEGER)&&((e.revision===0&&e.progress===null)||(e.revision>0&&validGameProgress(game,e.progress)))}
