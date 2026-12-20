// Route installed v1.5.3 home icons to the new game scope without clearing saves.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url)
  if(u.origin!==location.origin||e.request.method!=='GET')return
  if(e.request.mode==='navigate'&&['/','/index.html'].includes(u.pathname)){
    e.respondWith((async()=>{
      if(location.hostname==='pinset.netlify.app' && await caches.match('/game/pinset-offline'))return Response.redirect(location.origin+'/game/'+u.search,302)
      try{return await fetch(e.request)}catch{return await caches.match('/game/pinset-offline')?Response.redirect(location.origin+'/game/',302):await caches.match('/pinset-offline')||Response.error()}
    })())
  }else if(u.pathname.startsWith('/game/')||/\.(ttf|png|webmanifest)$/.test(u.pathname)){
    e.respondWith(caches.match(e.request,{cacheName:'pinset-assets-v1'}).then(r=>r||fetch(e.request)))
  }
})
