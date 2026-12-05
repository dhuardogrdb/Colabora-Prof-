/* Colabora, Prof - service worker
   >>> A CADA PUBLICAÇÃO NOVA, TROQUE O NÚMERO DA VERSÃO ABAIXO. <<<
   É essa troca que faz o aparelho perceber que existe versão nova e mostrar a faixa "Atualizar". */
const VERSAO = '2026-12-04-1';
const CACHE = 'colabora-' + VERSAO;
const BASE = '/Colabora-Prof-/';

/* o essencial para abrir o aplicativo mesmo com internet fraca */
const ESSENCIAIS = [
  BASE, BASE + 'index.html', BASE + 'atividades.html', BASE + 'enviar.html',
  BASE + 'avaliacao.html', BASE + 'planejamento.html',
  BASE + 'manifest.webmanifest', BASE + 'firebase-config.js',
  BASE + 'icones/icone-192.png', BASE + 'icones/icone-512.png',
  BASE + 'icones/apple-touch-icon.png', BASE + 'icones/favicon-32.png'
];

self.addEventListener('install', event => {
  /* guarda um por um: se uma página ainda não existir no GitHub, o resto continua funcionando */
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(ESSENCIAIS.map(url =>
        fetch(url, { cache: 'reload' })
          .then(r => { if (r && r.ok) return cache.put(url, r); })
          .catch(() => {})
      ))
    )
  );
  /* NÃO chama skipWaiting aqui: espera o professor tocar em "Atualizar" */
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(nomes.filter(n => n.startsWith('colabora-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.tipo === 'PULAR_ESPERA') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* só cuida do próprio site; Firebase, Google, fontes e CDN seguem direto para a internet */
  if (url.origin !== self.location.origin) return;

  /* páginas: tenta a internet primeiro (sempre a versão mais nova); sem internet, usa a guardada */
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then(resp => {
          const copia = resp.clone();
          caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
          return resp;
        })
        .catch(() => caches.match(req).then(r => r || caches.match(BASE + 'index.html')))
    );
    return;
  }

  /* imagens, scripts, ícones: usa o guardado e atualiza em segundo plano */
  event.respondWith(
    caches.match(req).then(guardado => {
      const rede = fetch(req).then(resp => {
        if (resp && resp.ok) { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {}); }
        return resp;
      }).catch(() => guardado);
      return guardado || rede;
    })
  );
});
