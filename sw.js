/* マイカレンダー: 単一ファイルのアプリシェルをcache-firstで保存する最小構成のService Worker */
var CACHE = "mycal-shell-v6";
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(["./", "./manifest.webmanifest", "./icon-192.png", "./icon-180.png", "./icon-512.png"].map(function(u){
      return c.add(u).catch(function(){}); /* 1つ失敗してもSW導入は止めない */
    }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return; /* Google APIs / GSI は素通し */
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function(hit){
      if (hit) return hit;
      return fetch(e.request).then(function(res){
        if (res && res.ok){
          var cp = res.clone();
          caches.open(CACHE).then(function(c){ c.put(e.request, cp); });
        }
        return res;
      });
    })
  );
});
