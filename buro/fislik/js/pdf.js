// Küçük PDF yazıcısı: JPEG'leri yeniden sıkıştırmadan gömer (DCTDecode), Helvetica'yı Türkçe harflerle kullanır
// (Windows-1254 farkları). Android sürümündeki Pdf.kt'den taşındı. Koordinatlar nokta (1/72 inç), y üstten.

export const A4 = { g: 595.28, h: 841.89 };
export const A4_YATAY = { g: 841.89, h: 595.28 };
export const MM = 72 / 25.4;

// ---- Windows-1254 kodlaması ----
const OZEL = {
  'Ç': 0xc7, 'ç': 0xe7, 'Ğ': 0xd0, 'ğ': 0xf0, 'İ': 0xdd, 'ı': 0xfd, 'Ö': 0xd6, 'ö': 0xf6, 'Ş': 0xde, 'ş': 0xfe,
  'Ü': 0xdc, 'ü': 0xfc, '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94,
  '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99, '·': 0xb7, '₺': 0x3f,
};
const YASAK_LATIN1 = new Set([0xd0, 0xdd, 0xde, 0xf0, 0xfd, 0xfe]);

/** Metni Windows-1254 baytlarına çevirir; olmayan harf '?' olur. */
export function kodla(s) {
  const out = [];
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (OZEL[ch] !== undefined) out.push(OZEL[ch]);
    else if (c >= 32 && c < 127) out.push(c);
    else if (c >= 0xa0 && c <= 0xff && !YASAK_LATIN1.has(c)) out.push(c);
    else if (c === 10 || c === 13) out.push(c);
    else if (c < 32) out.push(32);
    else out.push(0x3f);
  }
  return out;
}

const TR_KODLAMA = '<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences ' +
  '[208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla] >>';

// ---- Helvetica genişlikleri (1/1000 em), 32..126 ----
const GEN = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const GEN_K = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
const TR = { 'Ç': 722, 'Ö': 778, 'Ü': 722, 'Ğ': 778, 'İ': 278, 'Ş': 667, 'ç': 500, 'ö': 556, 'ü': 556, 'ğ': 556, 'ı': 278, 'ş': 500, '·': 278, '…': 1000 };
const TR_K = { 'Ç': 722, 'Ö': 778, 'Ü': 722, 'Ğ': 778, 'İ': 278, 'Ş': 667, 'ç': 556, 'ö': 611, 'ü': 611, 'ğ': 611, 'ı': 278, 'ş': 556, '·': 278, '…': 1000 };

/** Metnin genişliği (nokta). */
export function genislik(s, boy, kalin = false) {
  let t = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c >= 32 && c <= 126) t += (kalin ? GEN_K : GEN)[c - 32];
    else t += (kalin ? TR_K : TR)[ch] ?? 556;
  }
  return (t * boy) / 1000;
}

/** Metni verilen genişliğe sığacak kadar kısaltır ("…" ile). */
export function kirp(s, boy, en, kalin = false) {
  if (genislik(s, boy, kalin) <= en) return s;
  let t = s;
  while (t.length && genislik(t + '…', boy, kalin) > en) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

/** Metni verilen genişlikte satırlara böler. */
export function sar(s, boy, en, kalin = false) {
  const satirlar = [];
  let simdi = '';
  for (const k of s.split(/\s+/).filter(Boolean)) {
    const aday = simdi ? simdi + ' ' + k : k;
    if (genislik(aday, boy, kalin) <= en || !simdi) simdi = aday;
    else { satirlar.push(simdi); simdi = k; }
  }
  if (simdi) satirlar.push(simdi);
  return satirlar.map((x) => kirp(x, boy, en, kalin));
}

/** JPEG başlığından boyut ve renk kanalı sayısı. */
export function jpegBilgi(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) return null;
    const isaret = b[i + 1];
    if (isaret === 0xff) { i++; continue; }
    if (isaret === 0xd8 || isaret === 0x01 || (isaret >= 0xd0 && isaret <= 0xd7)) { i += 2; continue; }
    const uzunluk = (b[i + 2] << 8) | b[i + 3];
    if (isaret >= 0xc0 && isaret <= 0xcf && isaret !== 0xc4 && isaret !== 0xc8 && isaret !== 0xcc) {
      if (i + 9 >= b.length) return null;
      return { yukseklik: (b[i + 5] << 8) | b[i + 6], genislik: (b[i + 7] << 8) | b[i + 8], kanal: b[i + 9] };
    }
    if (isaret === 0xda) return null;
    i += 2 + uzunluk;
  }
  return null;
}

const f2 = (d) => (Math.round(d * 100) / 100).toFixed(2);
const RENK = { murekkep: '0.11 0.11 0.12', gri: '0.43 0.43 0.45', acikGri: '0.82 0.82 0.84', cizgi: '0.91 0.91 0.93', turuncu: '0.78 0.36 0' };

class Sayfa {
  constructor(g, h) { this.g = g; this.h = h; this.icerik = []; this.resimler = []; }
  _y(ust) { return this.h - ust; }
  /** Yazı: x sol (ya da sag/orta hizada referans), ust taban çizgisinin üstten uzaklığı. */
  yazi(x, ust, s, boy, { kalin = false, renk = 'murekkep', hiza = 'sol' } = {}) {
    let xx = x;
    if (hiza === 'sag') xx = x - genislik(s, boy, kalin);
    else if (hiza === 'orta') xx = x - genislik(s, boy, kalin) / 2;
    this.icerik.push({ t: 'yazi', x: xx, y: this._y(ust), s, boy, kalin, renk: RENK[renk] || renk });
  }
  cizgi(x1, ust1, x2, ust2, { renk = 'cizgi', kalinlik = 0.5 } = {}) {
    this.icerik.push({ t: 'ham', s: `q ${RENK[renk] || renk} RG ${f2(kalinlik)} w ${f2(x1)} ${f2(this._y(ust1))} m ${f2(x2)} ${f2(this._y(ust2))} l S Q\n` });
  }
  kutu(x, ust, g, h, { dolgu = null, cizgi = null, kalinlik = 0.5 } = {}) {
    const y = this._y(ust + h);
    if (dolgu) this.icerik.push({ t: 'ham', s: `q ${RENK[dolgu] || dolgu} rg ${f2(x)} ${f2(y)} ${f2(g)} ${f2(h)} re f Q\n` });
    if (cizgi) this.icerik.push({ t: 'ham', s: `q ${RENK[cizgi] || cizgi} RG ${f2(kalinlik)} w ${f2(x)} ${f2(y)} ${f2(g)} ${f2(h)} re S Q\n` });
  }
  resim(no, x, ust, g, h) {
    const ad = `R${this.resimler.length}`;
    this.resimler.push({ ad, no });
    this.icerik.push({ t: 'ham', s: `q ${f2(g)} 0 0 ${f2(h)} ${f2(x)} ${f2(this._y(ust + h))} cm /${ad} Do Q\n` });
  }
}

/** PDF belgesi: sayfa ve resim ekle, sonra olustur() ile baytları al. */
export class PdfBelge {
  constructor(baslik = '') { this.sayfalar = []; this.resimVerisi = []; this.baslik = baslik; }
  sayfa(boyut = A4) { const s = new Sayfa(boyut.g, boyut.h); this.sayfalar.push(s); return s; }
  /** JPEG baytlarını ekler; resim numarası döner. */
  resimEkle(jpeg) {
    const bilgi = jpegBilgi(jpeg);
    if (!bilgi) throw new Error('JPEG okunamadı');
    this.resimVerisi.push({ jpeg, bilgi });
    return this.resimVerisi.length - 1;
  }
  olustur() {
    const parcalar = [];
    let konum = 0;
    const yaz = (x) => {
      const b = typeof x === 'string' ? new Uint8Array(kodla(x)) : x;
      parcalar.push(b);
      konum += b.length;
    };
    const ofset = [];
    const basla = (no) => { ofset[no] = konum; yaz(`${no} 0 obj\n`); };

    // Nesneler: 1 katalog, 2 sayfa ağacı, 3-4 yazı tipi, 5 kodlama, 6 bilgi; sonra resimler, sonra sayfa ve içerikler
    let n = 7;
    const resimNo = this.resimVerisi.map(() => n++);
    const sayfaNo = [];
    const icerikNo = [];
    for (let i = 0; i < this.sayfalar.length; i++) { sayfaNo.push(n++); icerikNo.push(n++); }
    const enSon = n - 1;

    yaz('%PDF-1.4\n');
    yaz(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    basla(1); yaz('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    basla(3); yaz('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding 5 0 R >>\nendobj\n');
    basla(4); yaz('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding 5 0 R >>\nendobj\n');
    basla(5); yaz(TR_KODLAMA + '\nendobj\n');
    basla(6);
    yaz('<< /Producer (Fislik) /Title (');
    yaz(new Uint8Array(kodla(this.baslik).flatMap((c) => (c === 0x28 || c === 0x29 || c === 0x5c ? [0x5c, c] : [c]))));
    yaz(') >>\nendobj\n');

    this.resimVerisi.forEach((r, i) => {
      const renk = r.bilgi.kanal === 1 ? '/DeviceGray' : r.bilgi.kanal === 4 ? '/DeviceCMYK' : '/DeviceRGB';
      const ters = r.bilgi.kanal === 4 ? ' /Decode [1 0 1 0 1 0 1 0]' : '';
      basla(resimNo[i]);
      yaz(`<< /Type /XObject /Subtype /Image /Width ${r.bilgi.genislik} /Height ${r.bilgi.yukseklik} /ColorSpace ${renk} /BitsPerComponent 8${ters} /Filter /DCTDecode /Length ${r.jpeg.length} >>\nstream\n`);
      yaz(r.jpeg);
      yaz('\nendstream\nendobj\n');
    });

    this.sayfalar.forEach((s, p) => {
      const ic = [];
      for (const o of s.icerik) {
        if (o.t === 'ham') { ic.push(...kodla(o.s)); continue; }
        const bayt = kodla(o.s).flatMap((c) => (c === 0x28 || c === 0x29 || c === 0x5c ? [0x5c, c] : [c]));
        ic.push(...kodla(`BT /${o.kalin ? 'F2' : 'F1'} ${f2(o.boy)} Tf ${o.renk} rg ${f2(o.x)} ${f2(o.y)} Td (`), ...bayt, ...kodla(') Tj ET\n'));
      }
      const icBayt = new Uint8Array(ic);
      basla(icerikNo[p]);
      yaz(`<< /Length ${icBayt.length} >>\nstream\n`);
      yaz(icBayt);
      yaz('\nendstream\nendobj\n');
      const xobj = s.resimler.map((r) => `/${r.ad} ${resimNo[r.no]} 0 R`).join(' ');
      basla(sayfaNo[p]);
      yaz(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f2(s.g)} ${f2(s.h)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobj ? ` /XObject << ${xobj} >>` : ''} >> /Contents ${icerikNo[p]} 0 R >>\nendobj\n`);
    });

    basla(2);
    yaz(`<< /Type /Pages /Kids [${sayfaNo.map((x) => `${x} 0 R`).join(' ')}] /Count ${sayfaNo.length} >>\nendobj\n`);

    const xref = konum;
    let x = `xref\n0 ${enSon + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= enSon; i++) x += String(ofset[i]).padStart(10, '0') + ' 00000 n \n';
    yaz(x);
    yaz(`trailer\n<< /Size ${enSon + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    const sonuc = new Uint8Array(konum);
    let k = 0;
    for (const b of parcalar) { sonuc.set(b, k); k += b.length; }
    return sonuc;
  }
}
