// Service worker do Climatiza: guarda os arquivos do app para abrir rápido e sem internet.
// Os dados (clientes, serviços etc.) ficam no cache do próprio Firestore, não aqui.
// Ao mudar arquivos do app, troque a versão para os celulares baixarem a nova.
const VERSAO = "climatiza-v6";
const ARQUIVOS = ["./", "./index.html", "./app.js", "./firebase-config.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

// Bibliotecas de fora (Firebase, fontes, PDF e planilha): o endereço já tem a versão, então
// guardamos na primeira vez e depois abrimos do aparelho, mesmo sem internet.
// Nunca entra aqui a conexão com o banco (firestore.googleapis.com), que o Firestore cuida sozinho.
const LIBS = "climatiza-libs-v1";
const ehLib = u => (u.host === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/"))
  || u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com"
  || (u.host === "cdnjs.cloudflare.com" && u.pathname.startsWith("/ajax/libs/"));

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== LIBS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Rede primeiro (para sempre pegar a versão mais nova); sem internet, usa o que foi guardado.
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (ehLib(url)) {
    e.respondWith(caches.open(LIBS).then(c => c.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok || res.type === "opaque") c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
    return res;
  }).catch(() => caches.match(req).then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
