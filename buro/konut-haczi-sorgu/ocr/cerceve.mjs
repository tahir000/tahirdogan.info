/*
 * Konut Haczi Sorgu: tarama okuyucu çerçevesi (UYAP Sorgu Aracı'nın okuyucusundan)
 *
 * Botun sayfaya koyduğu görünmeyen çerçevede çalışır. Kendisine verilen evrakın (taranmış PDF, TIFF, JPEG, PNG)
 * sayfalarını PNG görüntüye çevirir ve Tesseract'ın Türkçe modeliyle metnini okur. PDF'i pdf.js çizer.
 * Kitaplıklar, motor ve dil verisi bu klasörden yüklenir; ağa başka istek atılmaz, evrak hiçbir yere gönderilmez,
 * hiçbir şey saklanmaz.
 *
 * Gelen ileti : { tip: 'kh-ocr', id, is: 'oku', veri: ArrayBuffer, enCokSayfa }   (is: 'hazirla' | 'oku' | 'kapat')
 * Giden ileti : { tip: 'kh-ocr-yanit', id, bicim, sayfaSayisi, sayfalar: [{ metin, guven, aci, ms, w, h, deneme }] }  ya da { …, hata }
 */
import * as pdfjsLib from './pdf.min.mjs';

const SURUM = 3;
const KOK = new URL('./', import.meta.url).href;
/*
 * Okunacak görüntünün uzun kenarı. Uydurma taramalarla ölçüldü (Aralık 2026): 200 dpi A4 sayfa 2000, 2600 ve 3200
 * pikselde aynı doğrulukla okunuyor, süre boyla artıyor; 100 dpi faks ise büyütüldükçe kötüleşiyor (en iyisi 1200-1500).
 * O yüzden tarama kendi çözünürlüğünde bırakılır: yalnız çok büyükse küçültülür, çok küçükse hafifçe büyütülür.
 */
const UZUN_KENAR = 2600;
const KISA_UZUN = 1500;
const IYI_GUVEN = 70;           /* yön yoklamasında bu güveni bulan yön doğru sayılır */
const YON_GUVENI = 50;          /* ilk okumada güven bunun altındaysa sayfa başka yönlere çevrilip denenir */
const EN_COK_SAYFA = 6;
const YOKLAMA_SURESI_MS = 20000; /* bir sayfada bu süre dolduysa başka yön denenmez */

pdfjsLib.GlobalWorkerOptions.workerSrc = KOK + 'pdf.worker.min.mjs';

let motor = null, motorHazirlaniyor = null;
function motoruAc() {
  if (motor) return Promise.resolve(motor);
  if (motorHazirlaniyor) return motorHazirlaniyor;
  if (!globalThis.Tesseract) return Promise.reject(new Error('OCR kitaplığı yüklenemedi'));
  motorHazirlaniyor = globalThis.Tesseract.createWorker('tur', 1, { workerPath: KOK + 'worker.min.js', corePath: KOK, langPath: KOK, gzip: true, workerBlobURL: false, cacheMethod: 'none' })
    .then(function (w) { motor = w; return w; }, function (h) { motorHazirlaniyor = null; throw new Error('OCR motoru açılamadı: ' + ((h && h.message) || h)); });
  return motorHazirlaniyor;
}
async function motoruKapat() { const w = motor; motor = null; motorHazirlaniyor = null; if (w) await w.terminate(); }

function bicimBul(b) {
  if (b.length >= 4 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'png';
  if (b.length >= 8 && ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2A && b[3] === 0) || (b[0] === 0x4D && b[1] === 0x4D && b[2] === 0 && b[3] === 0x2A))) return 'tiff';
  if (b.length >= 26 && b[0] === 0x42 && b[1] === 0x4D) return 'bmp';
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  for (let i = 0, n = Math.min(b.length - 4, 1024); i < n; i++) if (b[i] === 0x25 && b[i + 1] === 0x50 && b[i + 2] === 0x44 && b[i + 3] === 0x46) return 'pdf';
  return '';
}

function tuval(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function hedefOlcek(w, h) { const uzun = Math.max(w, h); return uzun > UZUN_KENAR ? UZUN_KENAR / uzun : uzun < KISA_UZUN ? Math.min(1.6, KISA_UZUN / uzun) : 1; }
/* Kaynağı (w x h boyutunda sayılarak) okunacak boya getirir; boy değişiyorsa yumuşatarak ölçekler */
function ciz(kaynak, w, h) {
  const s = hedefOlcek(w, h), t = tuval(w * s, h * s), x = t.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(kaynak, 0, 0, t.width, t.height);
  return t;
}

/*
 * Sayfadaki taranmış görüntünün kendi çözünürlüğü (PDF noktası başına piksel); sayfada geniş bir görüntü yoksa 0.
 * Tarama bu ölçekle çizilirse pikselleri yeniden örneklenmez (pdf.js büyütürken yumuşatmaz, yazı tırtıklanır).
 */
async function taramaOlcegi(sayfa, v1) {
  try {
    const liste = await sayfa.getOperatorList({ intent: 'print' }), O = pdfjsLib.OPS, yigin = [];
    const carp = function (a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; };
    const kisa = Math.min(v1.width, v1.height);
    let m = [1, 0, 0, 1, 0, 0], en = 0;
    for (let i = 0; i < liste.fnArray.length; i++) {
      const f = liste.fnArray[i], a = liste.argsArray[i];
      if (f === O.save) yigin.push(m);
      else if (f === O.restore) m = yigin.pop() || m;
      else if (f === O.transform && a && a.length >= 6) m = carp(m, a);
      else if (f === O.paintFormXObjectBegin) { yigin.push(m); if (a && a[0] && a[0].length >= 6) m = carp(m, a[0]); }
      else if (f === O.paintFormXObjectEnd) m = yigin.pop() || m;
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintImageMaskXObject) {
        const g = a && typeof a[1] === 'number' ? { w: a[1], h: a[2] } : a && a[0] && a[0].width ? { w: a[0].width, h: a[0].height } : null;
        const genislik = Math.hypot(m[0], m[1]);          /* görüntünün sayfada kapladığı genişlik (nokta) */
        if (g && g.w > 0 && genislik >= 0.6 * kisa) en = Math.max(en, g.w / genislik);
      }
    }
    return en > 0 && en <= 12 ? en : 0;
  } catch (e) { return 0; }
}

async function pdfTuvalleri(bayt, enCok) {
  const gorev = pdfjsLib.getDocument({ data: bayt, wasmUrl: KOK + 'wasm/', disableFontFace: true, isEvalSupported: false, useSystemFonts: false, verbosity: 0 });
  try {
    const belge = await gorev.promise, tuvaller = [];
    for (let i = 1; i <= Math.min(belge.numPages, enCok); i++) {
      const sayfa = await belge.getPage(i);
      const v1 = sayfa.getViewport({ scale: 1 }), uzun1 = Math.max(v1.width, v1.height);
      const tarama = await taramaOlcegi(sayfa, v1), yerli = tarama * uzun1;
      /* Tarama kendi çözünürlüğünde çizilir (çok büyükse küçültülür); tarama değilse ya da çok kabaysa hedef boyda */
      const olcek = yerli >= 700 ? Math.min(tarama, UZUN_KENAR / uzun1) : UZUN_KENAR / uzun1;
      const v = sayfa.getViewport({ scale: olcek });
      const t = tuval(v.width, v.height);
      /* "print" amacıyla çizim, sekme arka plandayken ya da çerçeve görünmezken de ilerler (ekran yenilemesini beklemez) */
      await sayfa.render({ canvas: t, viewport: v, intent: 'print', background: '#ffffff' }).promise;
      sayfa.cleanup();
      tuvaller.push(Math.max(t.width, t.height) < KISA_UZUN ? ciz(t, t.width, t.height) : t);
    }
    return { tuvaller: tuvaller, sayfaSayisi: belge.numPages };
  } finally { try { await gorev.destroy(); } catch (e) { /* kapatılamadıysa da sonuç geçerli */ } }
}

async function resimTuvali(bayt, tur) {
  const kaynak = await createImageBitmap(new Blob([bayt], tur ? { type: tur } : {}), { imageOrientation: 'from-image' });
  try { return ciz(kaynak, kaynak.width, kaynak.height); } finally { if (kaynak.close) kaynak.close(); }
}

async function tiffTuvalleri(bayt, enCok) {
  if (!globalThis.TiffOkuyucu) throw new Error('TIFF okuyucu yüklenemedi');
  const t = globalThis.TiffOkuyucu.coz(bayt, enCok), tuvaller = [];
  for (const s of t.sayfalar) {
    if (s.tur === 'faks') {
      tuvaller.push((await pdfTuvalleri(s.pdf, 1)).tuvaller[0]);
      continue;
    }
    const ham = tuval(s.w, s.h), x = ham.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, s.w, s.h);
    if (s.tur === 'jpeg') {
      for (const p of s.seritler) {
        const b = await createImageBitmap(new Blob([p.veri], { type: 'image/jpeg' }));
        x.drawImage(b, 0, p.y);
        if (b.close) b.close();
      }
    } else {
      const g = new ImageData(s.w, s.h), d = g.data, v = s.veri;
      for (let i = 0, j = 0; i < v.length; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = v[i]; d[j + 3] = 255; }
      x.putImageData(g, 0, 0);
    }
    /* Faks çözünürlüğünde piksel kare olmayabilir (yatay 204, dikey 98 dpi): sayfa gerçek oranına getirilir */
    tuvaller.push(ciz(ham, s.w, s.h * (s.dikeyOran || 1)));
  }
  return { tuvaller: tuvaller, sayfaSayisi: t.kare };
}

/*
 * Sayfa motora gri tonlu PNG olarak verilir. PNG burada yazılır (png()): tuvali PNG'ye çevirtmek (toBlob) tarayıcının
 * boş zamanını bekler; sekme arka plandayken dakikalarca sürebilir. Gri dizi çevirme ve küçültme için de kullanılır.
 */
function griAl(t) {
  const d = t.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, t.width, t.height).data, v = new Uint8Array(t.width * t.height);
  for (let i = 0, j = 0; j < v.length; i += 4, j++) v[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return { w: t.width, h: t.height, veri: v };
}
/* Sayfanın (örneklenmiş) ortanca parlaklığı: kâğıdın rengi */
function ortanca(g) {
  const adim = Math.max(1, Math.floor(Math.sqrt(g.veri.length / 60000))), say = new Uint32Array(256);
  let n = 0;
  for (let y = 0; y < g.h; y += adim) for (let x = 0, p = y * g.w; x < g.w; x += adim) { say[g.veri[p + x]]++; n++; }
  for (let v = 0, t = 0; v < 256; v++) { t += say[v]; if (t * 2 >= n) return v; }
  return 255;
}
/* Kâğıttan belirgin biçimde koyu piksellerin oranı (soluk baskıda yazı 128'den açık olabilir: eşik kâğıda göredir) */
function koyuOran(g, zemin) {
  const adim = Math.max(1, Math.floor(Math.sqrt(g.veri.length / 60000))), esik = zemin - 50;
  let koyu = 0, n = 0;
  for (let y = 0; y < g.h; y += adim) for (let x = 0, p = y * g.w; x < g.w; x += adim) { n++; if (g.veri[p + x] < esik) koyu++; }
  return koyu / Math.max(1, n);
}
/*
 * Aydınlatma düzeltmesi (fotoğrafla çekilmiş ya da gölgeli taranmış sayfa): kâğıdın parlaklığı karelerin en açık
 * değerinden kestirilir, her piksel oradaki kâğıt parlaklığına bölünür. Kâğıdı her yerde açık olan sayfaya dokunulmaz.
 */
function aydinlatmaDuzelt(g) {
  const B = Math.max(16, Math.round(Math.max(g.w, g.h) / 72)), bw = Math.ceil(g.w / B), bh = Math.ceil(g.h / B), enAcik = new Uint8Array(bw * bh), v = g.veri;
  for (let y = 0; y < g.h; y += 2) { const sy = ((y / B) | 0) * bw; for (let x = 0, p = y * g.w; x < g.w; x += 2) { const i = sy + ((x / B) | 0); if (v[p + x] > enAcik[i]) enAcik[i] = v[p + x]; } }
  const z = new Float32Array(bw * bh);
  let enKoyu = 255;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    let t = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < bh && xx >= 0 && xx < bw) { t += enAcik[yy * bw + xx]; n++; } }
    z[y * bw + x] = t / n;
    if (z[y * bw + x] < enKoyu) enKoyu = z[y * bw + x];
  }
  if (enKoyu >= 200) return false;
  for (let y = 0; y < g.h; y++) {
    const fy = Math.min(bh - 1, Math.max(0, (y + 0.5) / B - 0.5)), y0 = fy | 0, y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0, p = y * g.w; x < g.w; x++) {
      const fx = Math.min(bw - 1, Math.max(0, (x + 0.5) / B - 0.5)), x0 = fx | 0, x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
      const ust = z[y0 * bw + x0] * (1 - tx) + z[y0 * bw + x1] * tx, alt = z[y1 * bw + x0] * (1 - tx) + z[y1 * bw + x1] * tx;
      const d = v[p + x] * 255 / Math.max(40, ust * (1 - ty) + alt * ty);
      v[p + x] = d > 255 ? 255 : d;
    }
  }
  return true;
}
function griDondur(g, aci) {
  const w = g.w, h = g.h, v = g.veri;
  if (!aci) return g;
  const c = new Uint8Array(v.length);
  if (aci === 180) { for (let i = 0, n = v.length; i < n; i++) c[n - 1 - i] = v[i]; return { w: w, h: h, veri: c }; }
  for (let y = 0; y < h; y++) for (let x = 0, p = y * w; x < w; x++) c[aci === 90 ? x * h + (h - 1 - y) : (w - 1 - x) * h + y] = v[p + x];
  return { w: h, h: w, veri: c };
}
function griYari(g) {
  const w = g.w >> 1, h = g.h >> 1, c = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, p = 2 * y * g.w; x < w; x++, p += 2) c[y * w + x] = (g.veri[p] + g.veri[p + 1] + g.veri[p + g.w] + g.veri[p + g.w + 1]) >> 2;
  return { w: w, h: h, veri: c };
}
const CRC = (function () { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
/* Gri görüntüyü kayıpsız PNG'ye (8 bit gri) çevirir */
async function png(g) {
  const ham = new Uint8Array((g.w + 1) * g.h);                      /* her satırın başında süzgeç baytı (0: süzgeçsiz) */
  for (let y = 0; y < g.h; y++) ham.set(g.veri.subarray(y * g.w, (y + 1) * g.w), y * (g.w + 1) + 1);
  const sikili = new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const parca = function (ad, veri) {
    const c = new Uint8Array(12 + veri.length), d = new DataView(c.buffer);
    d.setUint32(0, veri.length);
    for (let i = 0; i < 4; i++) c[4 + i] = ad.charCodeAt(i);
    c.set(veri, 8);
    let k = 0xFFFFFFFF;
    for (let i = 4; i < 8 + veri.length; i++) k = CRC[(k ^ c[i]) & 255] ^ (k >>> 8);
    d.setUint32(8 + veri.length, (k ^ 0xFFFFFFFF) >>> 0);
    return c;
  };
  const bas = new Uint8Array(13), b = new DataView(bas.buffer);
  b.setUint32(0, g.w); b.setUint32(4, g.h); bas[8] = 8;               /* 8 bit, gri */
  const hepsi = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), parca('IHDR', bas), parca('IDAT', sikili), parca('IEND', new Uint8Array(0))];
  const c = new Uint8Array(hepsi.reduce(function (t, x) { return t + x.length; }, 0));
  let yer = 0;
  hepsi.forEach(function (x) { c.set(x, yer); yer += x.length; });
  return c;
}
function harfSayisi(m) { return (m.match(/[A-Za-zÇĞİÖŞÜçğıöşü]/g) || []).length; }
/* Okuma sonucundaki, içinde rakam geçen sözcükler ve güvenleri: [[sözcük, güven], …] (en çok 400) */
function rakamliSozcukler(bloklar) {
  const c = [];
  (bloklar || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { (l.words || []).forEach(function (s) {
    if (c.length < 400 && s && /\d/.test(s.text || '')) c.push([String(s.text).slice(0, 40), Math.round(s.confidence || 0)]);
  }); }); }); });
  return c;
}

/*
 * Bir sayfayı okur. Güven düşükse sayfa baş aşağı ya da yan taranmış olabilir: öbür yönler küçültülmüş görüntüde
 * yoklanır, belirgin biçimde iyi çıkan yön tam boyda okunur.
 * yon: önceki sayfada tutan yön (çok sayfalı evrakta aynı yönle başlanır).
 */
async function sayfaOku(w, t, yon) {
  const bas = performance.now(), g = griAl(t), denemeler = [];
  const sonuc = function (o) { return Object.assign({ metin: '', guven: 0, aci: 0 }, o, { deneme: denemeler.length, denemeler: denemeler, ms: Math.round(performance.now() - bas), w: g.w, h: g.h }); };
  let zemin = ortanca(g);
  if (zemin < 110) { for (let i = 0; i < g.veri.length; i++) g.veri[i] = 255 - g.veri[i]; zemin = 255 - zemin; }      /* siyah zemin: beyaz üstüne siyaha çevrilir */
  if (aydinlatmaDuzelt(g)) zemin = ortanca(g);
  const oran = koyuOran(g, zemin);
  if (oran < 0.0004) return sonuc({ bos: true });
  const tani = async function (gri, aci) {
    /* Tam boy okumada sözcüklerin güveni de istenir: içinde rakam olan sözcükler (tutar, tarih, dosya no) ayrıca döner */
    const tam = gri === g;
    const r = await w.recognize(await png(griDondur(gri, aci)), {}, tam ? { text: true, blocks: true } : { text: true });
    const metin = String((r && r.data && r.data.text) || '').replace(/[ \t]+\n/g, '\n').trim(), guven = Math.round((r && r.data && r.data.confidence) || 0), harf = harfSayisi(metin);
    denemeler.push([aci, guven, harf, tam ? 1 : 0]);
    return { metin: metin, guven: guven, aci: aci, harf: harf, puan: guven * Math.min(1, harf / 150), sayilar: tam ? rakamliSozcukler(r && r.data && r.data.blocks) : [] };
  };
  const iyi = function (s) { return s.guven >= IYI_GUVEN && s.harf >= 40; };
  let en = await tani(g, yon || 0);
  /*
   * Öbür yönler yalnız yön şüpheliyse denenir. Ölçümlerde (uydurma ve gerçek taramalar, Aralık 2026) baş aşağı sayfada
   * güven 30'un altında, yan taranmış (yatık) bir sayfada 44, doğru yönde kötü taramada bile çoğunlukla 45'in üstünde
   * çıktı; yoğun bir sayfada her deneme 10 saniyeyi bulduğu için güveni orta olan dik sayfa yeniden çevrilmez. Yatık
   * sayfa büyük olasılıkla yan tarandığı için güveni iyi değilse hep denenir. Neredeyse hiç harf çıkmayan sayfa boştur
   * ya da resimdir.
   */
  const yonSupheli = en.guven < YON_GUVENI || (g.w > g.h && en.guven < IYI_GUVEN) || (en.harf < 40 && en.guven < IYI_GUVEN);
  if (yonSupheli && !(en.harf < 12 && en.guven < 30 && oran < 0.004)) {
    const kucuk = Math.max(g.w, g.h) >= 2000 ? griYari(g) : g;
    let aday = null;
    /* Yatık sayfa büyük olasılıkla yan taranmıştır: önce yan yönler denenir. Yoklama toplam süreyi çok uzatmaz. */
    for (const aci of (g.w > g.h ? [90, 270, 180, 0] : [180, 90, 270, 0])) {
      if (aci === en.aci) continue;
      if (performance.now() - bas > YOKLAMA_SURESI_MS) break;
      const s = await tani(kucuk, aci);
      if (!aday || s.puan > aday.puan) aday = s;
      if (iyi(s)) break;
    }
    if (aday && aday.puan > en.puan * 1.15 + 3) {
      const tam = kucuk === g ? aday : await tani(g, aday.aci);
      if (tam.puan > en.puan) en = tam;
    }
  }
  return sonuc({ metin: en.metin, guven: en.guven, aci: en.aci, sayilar: en.sayilar });
}

async function belgeOku(bayt, enCok) {
  const bicim = bicimBul(bayt);
  if (!bicim) throw new Error('Evrak görüntü ya da PDF değil');
  enCok = Math.max(1, Math.min(EN_COK_SAYFA, enCok || 3));
  const g = bicim === 'pdf' ? await pdfTuvalleri(bayt, enCok)
    : bicim === 'tiff' ? await tiffTuvalleri(bayt, enCok)
      : { tuvaller: [await resimTuvali(bayt, bicim === 'jpeg' ? 'image/jpeg' : bicim === 'png' ? 'image/png' : '')], sayfaSayisi: 1 };
  const w = await motoruAc(), sayfalar = [];
  let yon = 0;
  for (const t of g.tuvaller) {
    const s = await sayfaOku(w, t, yon);
    if (s.guven >= IYI_GUVEN) yon = s.aci;
    sayfalar.push(s);
    t.width = t.height = 1;                        /* tuvalin belleği hemen bırakılır */
  }
  return { bicim: bicim, sayfaSayisi: g.sayfaSayisi, sayfalar: sayfalar };
}

async function isle(v) {
  if (v.is === 'hazirla') { await motoruAc(); return { hazir: true, surum: SURUM }; }
  if (v.is === 'kapat') { await motoruKapat(); return { kapandi: true }; }
  if (v.is === 'oku') {
    if (!(v.veri instanceof ArrayBuffer) || !v.veri.byteLength) throw new Error('Okunacak evrak verilmedi');
    return belgeOku(new Uint8Array(v.veri), v.enCokSayfa);
  }
  throw new Error('Bilinmeyen istek');
}

let sira = Promise.resolve();
addEventListener('message', function (e) {
  const v = e.data;
  if (!v || typeof v !== 'object' || v.tip !== 'kh-ocr' || typeof v.id !== 'string' || !e.source) return;
  const hedef = e.origin && e.origin !== 'null' ? e.origin : '*';
  const yanitla = function (y) { try { e.source.postMessage(Object.assign({ tip: 'kh-ocr-yanit', id: v.id }, y), hedef); } catch (h) { /* isteyen sayfa kapanmış */ } };
  sira = sira.then(function () { return isle(v); }).then(yanitla, function (h) { yanitla({ hata: String((h && h.message) || h) }); });
});
if (parent !== window) parent.postMessage({ tip: 'kh-ocr-hazir', surum: SURUM }, '*');
