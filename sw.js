/* Service Worker — garde le site et la Traversée disponibles hors connexion.
   Stratégie : cache d'abord (réponse immédiate même en connexion dégradée),
   puis mise à jour en arrière-plan quand le réseau répond. */
const CACHE='traversee-v11';
const CORE=['./','./index.html','./traversee.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(r,{ignoreSearch:r.mode==='navigate'});
    const net=fetch(r).then(res=>{if(res&&res.ok)c.put(r,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}
    const res=await net;if(res)return res;
    if(r.mode==='navigate'){const page=await c.match('./index.html');if(page)return page}
    return new Response('',{status:503,statusText:'Hors connexion'});
  }));
});
