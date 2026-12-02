// Çevrimdışı çalışma: uygulama dosyaları ilk açılışta, yazı tanıma dosyaları ilk kullanımda önbelleğe alınır.
const SURUM = 'fislik-1.0.0';
const KABUK = [
  './', 'index.html', 'manifest.webmanifest', 'css/uygulama.css',
  'js/uygulama.js', 'js/depo.js', 'js/bulucu.js', 'js/goruntu.js', 'js/ocr.js', 'js/okuyucu.js', 'js/fis.js',
  'js/metin.js', 'js/pdf.js', 'js/ozet.js', 'js/xlsx.js', 'js/zip.js',
  'vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js',
  'ikon/ikon-192.png', 'ikon/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload': yeni sürüm kurulurken tarayıcının HTTP önbelleğindeki eski dosyalar alınmasın
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(KABUK.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== SURUM).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Önce önbellek, yoksa ağ (ve önbelleğe yaz): yazı tanıma çekirdeği ve Türkçe sözlük ilk kullanımda iner
  e.respondWith(caches.open(SURUM).then(async (c) => {
    const var_ = await c.match(e.request, { ignoreSearch: true });
    if (var_) return var_;
    const yanit = await fetch(e.request);
    if (yanit.ok && (u.pathname.includes('/vendor/') || u.pathname.includes('/ikon/'))) c.put(e.request, yanit.clone());
    return yanit;
  }));
});
