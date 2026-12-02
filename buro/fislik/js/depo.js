// Telefonda kalıcı saklama (IndexedDB). Hiçbir şey sunucuya gitmez.

const AD = 'fislik';
const SURUM = 1;
let db = null;

function ac() {
  if (db) return Promise.resolve(db);
  return new Promise((coz, red) => {
    const r = indexedDB.open(AD, SURUM);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('fisler')) d.createObjectStore('fisler', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('dosyalar')) d.createObjectStore('dosyalar');
      if (!d.objectStoreNames.contains('ayarlar')) d.createObjectStore('ayarlar');
    };
    r.onsuccess = () => { db = r.result; coz(db); };
    r.onerror = () => red(r.error);
  });
}

function islem(depo, kip, fn) {
  return ac().then((d) => new Promise((coz, red) => {
    const t = d.transaction(depo, kip);
    const s = t.objectStore(depo);
    let sonuc;
    const r = fn(s);
    if (r) r.onsuccess = () => { sonuc = r.result; };
    t.oncomplete = () => coz(sonuc);
    t.onerror = () => red(t.error);
    t.onabort = () => red(t.error || new Error('İşlem yarıda kaldı (depolama dolu olabilir)'));
  }));
}

export const fisleriYukle = () => islem('fisler', 'readonly', (s) => s.getAll()).then((l) => (l || []).sort((a, b) => a.eklenme - b.eklenme));
export const fisKaydet = (f) => islem('fisler', 'readwrite', (s) => s.put(f));
export const fisSil = (id) => islem('fisler', 'readwrite', (s) => s.delete(id));
export const dosyaKaydet = (anahtar, blob) => islem('dosyalar', 'readwrite', (s) => s.put(blob, anahtar));
export const dosyaAl = (anahtar) => islem('dosyalar', 'readonly', (s) => s.get(anahtar));
export const dosyaSil = (anahtar) => islem('dosyalar', 'readwrite', (s) => s.delete(anahtar));
export const ayarAl = (anahtar, varsayilan) => islem('ayarlar', 'readonly', (s) => s.get(anahtar)).then((v) => (v === undefined ? varsayilan : v));
export const ayarKaydet = (anahtar, deger) => islem('ayarlar', 'readwrite', (s) => s.put(deger, anahtar));

/** Kalıcı depolama izni ister (Safari'nin 7 günlük temizliğine karşı; ana ekrana eklenince zaten kalıcı). */
export async function kaliciIste() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* desteklenmiyor */ }
  return false;
}

export async function alanBilgisi() {
  try { if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate(); } catch (e) { /* yok */ }
  return null;
}
