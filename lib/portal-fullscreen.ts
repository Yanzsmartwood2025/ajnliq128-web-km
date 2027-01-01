// Fullscreen belongs to this document, not to a route component or a video.
// Never request it automatically: browsers require a current user gesture.
type LegacyDoc=Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>void|Promise<void>}
type LegacyRoot=HTMLElement&{webkitRequestFullscreen?:()=>void|Promise<void>}
export const portalFullscreenElement=(doc:Document)=>(doc.fullscreenElement||(doc as LegacyDoc).webkitFullscreenElement||null)
export async function togglePortalFullscreen(doc:Document):Promise<boolean>{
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
