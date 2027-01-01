// Fullscreen belongs to this document, not to a route component or a video.
// Never request it automatically: browsers require a current user gesture.
type LegacyDoc=Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>void|Promise<void>}
type LegacyRoot=HTMLElement&{webkitRequestFullscreen?:()=>void|Promise<void>}
export const portalFullscreenElement=(doc:Document)=>(doc.fullscreenElement||(doc as LegacyDoc).webkitFullscreenElement||null)
// Per-document memory only: a native exit or denied attempt must never cause
// an automatic re-entry during intro, Play, Continue, or a route transition.
const attemptedDemoEntry=new WeakSet<Document>()
export async function beginDemoFullscreen(doc:Document):Promise<boolean>{
 attemptedDemoEntry.add(doc)
 return portalFullscreenElement(doc)?true:togglePortalFullscreen(doc)
}
export async function ensureDemoFullscreenOnce(doc:Document):Promise<boolean>{
 if(portalFullscreenElement(doc)){attemptedDemoEntry.add(doc);return true}
 if(attemptedDemoEntry.has(doc))return false
 // A direct demo URL has no card gesture. Permit its first actual Play gesture
 // only; never create activation by dispatching or retrying an event.
 if(doc.defaultView?.navigator.userActivation?.isActive!==true)return false
 return beginDemoFullscreen(doc)
}
export async function togglePortalFullscreen(doc:Document):Promise<boolean>{
 attemptedDemoEntry.add(doc)
 const legacy=doc as LegacyDoc,root=doc.documentElement as LegacyRoot
 try{
   if(portalFullscreenElement(doc)){
     if(doc.exitFullscreen)await doc.exitFullscreen()
     else if(legacy.webkitExitFullscreen)await legacy.webkitExitFullscreen()
     else return false
   }else{
     // Invoked synchronously in the native click, before any route transition.
     if(doc.fullscreenEnabled!==false&&root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
     else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen()
     else return false
   }
   return true
 }catch{return false}
}
