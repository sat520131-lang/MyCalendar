/* マイカレンダー: アプリシェルの保存用Service Worker
   v7: HTML(アプリ本体)はネットワーク優先。ただし3.5秒たっても応答がなければ、保存済みを先に表示する
   （電波が弱い場所でも起動が固まらないように）。画像などはキャッシュを使いつつ、裏で更新する。
   更新を配布するときは CACHE の番号を上げる。 */
var CACHE = "mycal-shell-v7";
var SHELL = ["./", "./manifest.webmanifest", "./icon-192.png", "./icon-180.png", "./icon-512.png"];
var PAGE_TIMEOUT = 3500;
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
function putCache(e, req, res){
  var p = caches.open(CACHE).then(function(c){ return c.put(req, res); }).catch(function(){});
  try { e.waitUntil(p); } catch(err){}
}
self.addEventListener("fetch", function(e){
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return; /* Google APIs / GSI は素通し */
  var isPage = e.request.mode === "navigate" || /(\/|\.html?)$/.test(url.pathname);
  if (isPage){
    /* アプリ本体: まずネットワーク。つながらない・遅いときは保存済みを使う */
    var cached = function(){
      return caches.match(e.request, { ignoreSearch: true }).then(function(hit){ return hit || caches.match("./"); });
    };
    var net = fetch(e.request, { cache: "no-cache" }).then(function(res){
      if (res && res.ok) putCache(e, e.request, res.clone());
      return res;
    }).catch(function(){
      return cached().then(function(hit){ return hit || Response.error(); });
    });
    var slow = new Promise(function(resolve){
      setTimeout(function(){ cached().then(function(hit){ if (hit) resolve(hit); }); }, PAGE_TIMEOUT);
    });
    e.respondWith(Promise.race([net, slow]));
    return;
  }
  /* 画像・manifestなど: 保存済みを返しつつ、裏で最新に更新 */
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function(hit){
    var fresh = fetch(e.request).then(function(res){
      if (res && res.ok) putCache(e, e.request, res.clone());
      return res;
    }).catch(function(){ return hit || Response.error(); });
    return hit || fresh;
  }));
});
