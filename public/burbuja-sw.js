'use strict';
// No interception or caching: never retain Firebase credentials, text, or recordings.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',(e)=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
