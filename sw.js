"use strict";
// Keeps a copy of the app on the device so it opens without signal.
// Change VERSION whenever any file changes, or phones will keep the old copy.
const VERSION="2026-12-22-1",PREFIX="training-log-",CACHE=PREFIX+VERSION;
const FILES=["./","style.css","storage.js","app.js","nutrition.js","lifecycle.js","manifest.webmanifest","icons/apple-touch-icon.png","icons/favicon.png","icons/icon-192.png","icons/icon-512.png"];

self.addEventListener("install",ev=>ev.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(FILES.map(async file=>{
    const res=await fetch(file,{cache:"reload",credentials:"same-origin"});
    // Never store an error or a login page in place of the app.
    if(!res.ok||res.redirected)throw Error("Could not store "+file);
    await cache.put(file,res);
  }));
})()));

self.addEventListener("activate",ev=>ev.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener("message",ev=>{if(ev.data==="update")self.skipWaiting()});

self.addEventListener("fetch",ev=>{
  const req=ev.request;
  if(req.method!=="GET"||new URL(req.url).origin!==location.origin)return;
  ev.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return await cache.match(req.mode==="navigate"?"./":req,{ignoreSearch:true})||fetch(req);
  })());
});
