import type {OwnerFullClient} from '../music/owner-full-client'
export type MasterState={type:'AJN_ARIA_MASTER_STATE_V1';nonce:string;state:'idle'|'loading'|'ready'|'playing'|'paused'|'buffering'|'ended'|'blocked'|'unavailable';position:number;duration:number}
export type MasterChannel={receive(event:MessageEvent):boolean;playFromGesture():Promise<boolean>;visibilityChanged():void;dispose():void;state():{phase:string;position:number;duration:number}}
export function createAriaMasterChannel(options:{nonce:string;getWindow:()=>Window|null;isCurrent:()=>boolean;client:OwnerFullClient;audio:HTMLAudioElement;visible?:()=>boolean;notify?:(state:MasterState)=>void}):MasterChannel
