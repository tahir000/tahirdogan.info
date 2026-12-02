// Yazı tanıma: Tesseract (Türkçe), telefonda çalışır; dosyalar sitenin içinden yüklenir, görüntü hiçbir yere gitmez.
// Kelimeleri konumlarına göre satırlara dizer (eğimi düzeltir), fişin gerçek genişliğini yazı boyundan tahmin eder.

import { coz, sec, guven, puan } from './okuyucu.js';

let calisan = null;
let hazirlaniyor = null;

/** Tesseract'ı bir kez hazırlar. ilerleme: (oran 0..1, yazı) */
export function hazirla(ilerleme) {
  if (calisan) return Promise.resolve(calisan);
  if (hazirlaniyor) return hazirlaniyor;
  // Yollar bu dosyanın konumuna göre: site hangi alt klasöre kurulursa kurulsun doğru çalışır
  const kok = new URL('../', import.meta.url).href;
  hazirlaniyor = (async () => {
    if (!window.Tesseract) throw new Error('Yazı tanıma kitaplığı yüklenemedi');
    let w;
    try {
      w = await window.Tesseract.createWorker('tur', 1, {
      workerPath: kok + 'vendor/tesseract/worker.min.js',
      corePath: kok + 'vendor/tesseract/core',
      langPath: kok + 'vendor/tesseract/lang',
      workerBlobURL: false,
      gzip: true,
      logger: (m) => {
        if (!ilerleme) return;
        if (m.status === 'loading tesseract core') ilerleme(0.1 + 0.4 * (m.progress || 0), 'Yazı tanıma hazırlanıyor');
        else if (m.status === 'loading language traineddata') ilerleme(0.5 + 0.4 * (m.progress || 0), 'Türkçe sözlük yükleniyor');
        else if (m.status === 'initializing api') ilerleme(0.95, 'Neredeyse hazır');
      },
      });
    } catch (e) {
      throw new Error('Yazı tanıma yüklenemedi' + (e ? ': ' + (e.message || e) : ''));
    }
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' });
    calisan = w;
    return w;
  })();
  hazirlaniyor.catch(() => { hazirlaniyor = null; });
  return hazirlaniyor;
}

const ortanca = (l) => { if (!l.length) return 0; const s = l.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

/** Tesseract kelimelerini satırlara dizer (sol ve sağ sütun aynı satırda birleşir, eğim düzeltilir). */
export function satirlariKur(kelimeler, egimler = []) {
  if (!kelimeler.length) return [];
  const e = ortanca(egimler.filter((x) => Math.abs(x) < 0.3));
  const boy = Math.max(4, ortanca(kelimeler.map((k) => k.y1 - k.y0)));
  const l = kelimeler.map((k) => ({ ...k, cy: (k.y0 + k.y1) / 2 - e * (k.x0 + k.x1) / 2 })).sort((a, b) => a.cy - b.cy);
  const gruplar = [];
  for (const k of l) {
    const son = gruplar[gruplar.length - 1];
    if (son && Math.abs(k.cy - son.cy) < boy * 0.55) {
      son.k.push(k);
      son.cy = son.k.reduce((a, x) => a + x.cy, 0) / son.k.length;
    } else gruplar.push({ cy: k.cy, k: [k] });
  }
  return gruplar.map((g) => {
    const s = g.k.sort((a, b) => a.x0 - b.x0);
    let metin = '';
    s.forEach((k, i) => {
      if (i) metin += k.x0 - s[i - 1].x1 > boy * 1.2 ? '   ' : ' ';
      metin += k.text;
    });
    return metin;
  });
}

/** Görüntüden kelimeler; dönüş { satirlar, guvenOrt, kelimeSayisi, karakterGenisligi } */
export async function tani(kanvas) {
  const w = await hazirla();
  const { data } = await w.recognize(kanvas, {}, { blocks: true, text: true });
  const kelimeler = [];
  const egimler = [];
  const karakter = [];
  for (const b of data.blocks || []) {
    for (const p of b.paragraphs || []) {
      for (const ln of p.lines || []) {
        const bl = ln.baseline;
        if (bl && bl.x1 - bl.x0 > 3 * (ln.bbox.y1 - ln.bbox.y0)) egimler.push((bl.y1 - bl.y0) / (bl.x1 - bl.x0));
        for (const k of ln.words || []) {
          const t = (k.text || '').trim();
          if (!t) continue;
          kelimeler.push({ text: t, x0: k.bbox.x0, y0: k.bbox.y0, x1: k.bbox.x1, y1: k.bbox.y1, guven: k.confidence });
          if (t.length >= 3 && /^[\p{L}\p{N}.,:/*%-]+$/u.test(t) && k.confidence > 60) karakter.push((k.bbox.x1 - k.bbox.x0) / t.length);
        }
      }
    }
  }
  const guvenOrt = kelimeler.length ? kelimeler.reduce((a, k) => a + k.guven, 0) / kelimeler.length : 0;
  return { satirlar: satirlariKur(kelimeler, egimler), guvenOrt, kelimeSayisi: kelimeler.length, karakterGenisligi: ortanca(karakter), karakterSayisi: karakter.length };
}

/**
 * Fişin gerçek genişliği (mm), yazı boyundan: termal yazıcılar satıra 80 mm kağıtta yaklaşık 48, 58 mm kağıtta
 * yaklaşık 32 karakter basar (karakter başına yaklaşık 1,5 mm). Yeterli kelime yoksa null.
 */
export function genislikTahmini(goruntuGenisligi, karakterGenisligi, karakterSayisi) {
  if (!karakterGenisligi || karakterSayisi < 15) return null;
  const mm = (goruntuGenisligi / karakterGenisligi) * 1.55;
  if (mm >= 66 && mm <= 96) return 80;
  if (mm >= 48 && mm < 66) return 58;
  if (mm > 150) return 210;
  return Math.round(Math.max(50, Math.min(220, mm)));
}

/**
 * Fişi okur: önce temizlenmiş görüntü, sayılar birbirini doğrulamıyorsa ikinci bir görüntüyle (siyah beyaz, büyütülmüş)
 * yeniden okur ve tutarlı olanı seçer. Yazı ters ya da yan duruyorsa (zayıf okuma) 180, 90 ve 270 derece de denenir.
 * ikinciGorsel: () => Promise<canvas> (gerektiğinde üretilir)
 * Dönüş: { okuma, not, ham: [satırlar...], don: 0|90|180|270, genislikMm }
 */
export async function fisiOku(kanvas, ikinciGorsel) {
  // Yön seçimi: okuma güveni ve okunan metnin fiş olarak anlamlı çözülmesi birlikte (yan yatmış yazı da
  // yüksek güvenle anlamsız kelimeler olarak okunabiliyor)
  const skor = (t, o) => puan(o) + (t.guvenOrt * Math.sqrt(t.kelimeSayisi + 1)) / 50;
  const zayif = (t, o) => t.guvenOrt < 60 || t.kelimeSayisi < 10 || ['yok', 'dusuk'].includes(guven(o));
  let a = await tani(kanvas);
  let okumaA = coz(a.satirlar);
  let don = 0;
  if (zayif(a, okumaA)) {
    for (const d of [180, 90, 270]) {
      const b = await tani(donKanvas(kanvas, d));
      const ob = coz(b.satirlar);
      if (skor(b, ob) > skor(a, okumaA) * 1.1 + 1) { a = b; okumaA = ob; don = d; }
      if (!zayif(a, okumaA)) break;
    }
  }
  const okunan = don ? donKanvas(kanvas, don) : kanvas;
  let secim = { okuma: okumaA, not: '' };
  const ham = [a.satirlar];
  if (guven(okumaA) !== 'yuksek' && ikinciGorsel) {
    let ikinci = await ikinciGorsel();
    if (don) ikinci = donKanvas(ikinci, don);
    const b = await tani(ikinci);
    ham.push(b.satirlar);
    secim = sec(okumaA, coz(b.satirlar));
  }
  return { ...secim, ham, don, genislikMm: genislikTahmini(okunan.width, a.karakterGenisligi, a.karakterSayisi) };
}

/** Kanvası saat yönünde 90'ın katı kadar döndürür. */
export function donKanvas(k, derece) {
  const d = ((derece % 360) + 360) % 360;
  const c = document.createElement('canvas');
  c.width = d === 180 || d === 0 ? k.width : k.height;
  c.height = d === 180 || d === 0 ? k.height : k.width;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  x.rotate((d * Math.PI) / 180);
  x.drawImage(k, -k.width / 2, -k.height / 2);
  return c;
}

export async function kapat() {
  if (calisan) { await calisan.terminate(); calisan = null; hazirlaniyor = null; }
}
