/* マイカレンダー: アプリシェルの保存用Service Worker
   v6: HTML(アプリ本体)はネットワーク優先にして、更新がすぐ反映されるようにした。
   画像などはキャッシュを使いつつ、裏で更新する。更新を配布するときは CACHE の番号を上げる。 */
var CACHE = "mycal-shell-v6";
var SHELL = ["./", "./manifest.webmanifest", "./icon-192.png", "./icon-180.png", "./icon-512.png"];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(SHELL.map(function(u){ return c.add(u).catch(function(){}); }));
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
  var isPage = e.request.mode === "navigate" || /(\/|\.html?)$/.test(url.pathname);
  if (isPage){
    /* アプリ本体: まずネットワーク。つながらないときだけ保存済みを使う */
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(function(res){
      if (res && res.ok){ var cp = res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, cp); }); }
      return res;
    }).catch(function(){
      return caches.match(e.request, { ignoreSearch: true }).then(function(hit){ return hit || caches.match("./"); });
    }));
    return;
  }
  /* 画像・manifestなど: 保存済みを返しつつ、裏で最新に更新 */
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function(hit){
    var net = fetch(e.request).then(function(res){
      if (res && res.ok){ var cp = res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, cp); }); }
      return res;
    }).catch(function(){ return hit; });
    return hit || net;
  }));
});
