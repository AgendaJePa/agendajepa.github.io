/* AgendaJePa 0.3.0 — estratégia de rede para o app e fallback offline.
   NÃO persiste sessões, respostas de APIs, fotos, versículos ou dados de usuários.
   A sincronização offline será implementada em uma etapa separada. */
const CACHE_PREFIX='agendajepa-offline-';
const CACHE=CACHE_PREFIX+'0.3.0';
const HOME=new URL('./',self.registration.scope);
const INDEX=new URL('index.html',HOME);
const OFFLINE=new URL('offline.html',HOME);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.add(new Request(OFFLINE.href,{cache:'reload'}));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE).map(name=>caches.delete(name)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 // Intercepta SOMENTE navegações GET para a página inicial de nossa origem.
 // APIs, posts, imagens, iframes, OAuth externo, scripts e CSS seguem normalmente.
 if(req.method!=='GET'||req.mode!=='navigate')return;
 const url=new URL(req.url);
 if(url.origin!==HOME.origin||(url.pathname!==HOME.pathname&&url.pathname!==INDEX.pathname))return;
 event.respondWith((async()=>{
  try{return await fetch(req,{cache:'no-store'})}
  catch{
   const cache=await caches.open(CACHE);
   const fallback=await cache.match(OFFLINE.href);
   return fallback||new Response('Sem conexão. Conecte-se à internet e tente novamente.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
 })());
});
