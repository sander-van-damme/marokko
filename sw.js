// App shell and local offline map. Do not cache or pre-download external map tiles.
const CACHE='fes-guide-v5';
const ROOT=new URL('./',self.location.href);
const HOME=new URL('index.html',ROOT).href;
const FILES=['index.html','leaflet.js','leaflet.css','offline-roads.js','offline-rabat.js'].map(x=>new URL(x,ROOT).href);
const getCache=()=>caches.open(CACHE);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await getCache();
 await cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('fes-guide-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
async function guideResponse(){
 const cache=await getCache(),controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),3500);
 try{
  const fresh=await fetch(HOME,{cache:'no-cache',signal:controller.signal});
  if(!fresh.ok||!fresh.headers.get('content-type')?.includes('text/html'))throw Error('guide unavailable');
  const html=await fresh.clone().text();
  if(!html.includes('const data=[')||!html.includes('leaflet.js'))throw Error('invalid guide');
  await cache.put(HOME,fresh.clone());return fresh;
 }catch{
  return await cache.match(HOME)||new Response('Reisgids nog niet offline gedownload.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
 }finally{clearTimeout(timeout)}
}
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 const page=u.pathname===ROOT.pathname||u.pathname===new URL(HOME).pathname;
 if(page){event.respondWith(guideResponse());return}
 const clean=new URL(u.pathname,ROOT.origin).href;
 if(FILES.includes(clean))event.respondWith((async()=>{const cache=await getCache();const hit=await cache.match(clean);if(hit)return hit;const fresh=await fetch(req);if(fresh.ok)await cache.put(clean,fresh.clone());return fresh})());
});
