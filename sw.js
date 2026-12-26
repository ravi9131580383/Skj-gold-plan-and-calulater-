const V='skj-v42';
const CORE=['./','index.html','app.html','manifest.json','skj-192.png','skj-512.png','skj-apple.png','logo.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).catch(()=>{}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// सिर्फ़ अपनी साइट, Google Fonts और Firebase SDK फ़ाइलें कैश हों — डेटाबेस/रेट की लाइव कॉल कभी कैश न हों
const OK_HOSTS=['fonts.googleapis.com','fonts.gstatic.com','www.gstatic.com'];
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);const same=u.origin===self.location.origin;
  if(!same&&!OK_HOSTS.includes(u.hostname))return;
  if(same&&/close\.json$/i.test(u.pathname))return; // रात का भाव हमेशा ताज़ा
  if(same&&/\.(mp4|m4a|mp3)$/i.test(u.pathname))return; // वीडियो/ऑडियो ब्राउज़र खुद संभाले
  if(same&&/lessons\.json$/i.test(u.pathname))return; // ट्रेनिंग डेटा हमेशा ताज़ा
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(h=>h||caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>{
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>hit);
    return hit||net;
  }));
});
