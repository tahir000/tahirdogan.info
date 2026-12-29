/*
 * UYAP Sorgu Aracı: TIFF okuyucu (yalnız tarama okuyucu çerçevesi kullanır)
 *
 * Tarayıcılar TIFF açamaz; icra dairesinde taranan evrak ise çoğu zaman TIFF'tir. Bu dosya TIFF'in sayfalarını
 * tarama okuyucunun görüntüye çevirebileceği üç biçimden birine getirir:
 *   gri   : { w, h, veri }            sıkıştırmasız, PackBits ya da LZW sayfa; piksel başına bir bayt (0 siyah, 255 beyaz)
 *   jpeg  : { w, h, seritler }        JPEG sıkıştırmalı sayfa; her şerit tek başına açılabilir bir JPEG
 *   faks  : { w, h, pdf }             faks sıkıştırmalı (CCITT G3 / G4) sayfa; şeritler tek sayfalık bir PDF'e sarılır,
 *                                     çözmeyi pdf.js yapar (faks çözücüsü orada hazır ve sınanmış)
 * Ağa istek atmaz, hiçbir şey saklamaz.
 */
(function (kok) {
  'use strict';

  const TUR_BOYU = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  const EN_COK_PIKSEL = 60e6;

  function packBits(k, hedef) {
    const c = new Uint8Array(hedef);
    let i = 0, j = 0;
    while (i < k.length && j < hedef) {
      let n = k[i++];
      if (n > 127) n -= 256;
      if (n >= 0) {
        const a = Math.min(n + 1, hedef - j, k.length - i);
        c.set(k.subarray(i, i + a), j);
        i += n + 1; j += a;
      } else if (n !== -128) {
        const a = Math.min(1 - n, hedef - j);
        c.fill(k[i], j, j + a);
        i++; j += a;
      }
    }
    return c;
  }

  /* TIFF LZW: kodlar yüksek bitten başlar, 9 bitle açılır, tablo dolmadan bir kod önce genişler */
  function lzw(k, hedef) {
    const cikti = new Uint8Array(hedef);
    const onek = new Int16Array(4096), sonek = new Uint8Array(4096), ilkBayt = new Uint8Array(4096), uzun = new Uint16Array(4096);
    for (let i = 0; i < 256; i++) { onek[i] = -1; sonek[i] = i; ilkBayt[i] = i; uzun[i] = 1; }
    let sonraki = 258, genislik = 9, tampon = 0, bitSay = 0, i = 0, j = 0, onceki = -1;
    const yaz = function (kod) {
      const n = uzun[kod];
      let p = j + n - 1, x = kod;
      for (let s = 0; s < n && x >= 0; s++) { if (p < hedef) cikti[p] = sonek[x]; p--; x = onek[x]; }
      j += n;
    };
    while (j < hedef) {
      while (bitSay < genislik) {
        if (i >= k.length) return cikti;
        tampon = ((tampon << 8) | k[i++]) >>> 0; bitSay += 8;
      }
      const kod = (tampon >>> (bitSay - genislik)) & ((1 << genislik) - 1);
      bitSay -= genislik; tampon &= (1 << bitSay) - 1;
      if (kod === 257) break;
      if (kod === 256) { sonraki = 258; genislik = 9; onceki = -1; continue; }
      if (onceki === -1) { if (kod > 255) break; yaz(kod); onceki = kod; continue; }
      if (sonraki >= 4096) break;
      if (kod < sonraki) { onek[sonraki] = onceki; sonek[sonraki] = ilkBayt[kod]; ilkBayt[sonraki] = ilkBayt[onceki]; uzun[sonraki] = uzun[onceki] + 1; yaz(kod); }
      else if (kod === sonraki) { onek[sonraki] = onceki; sonek[sonraki] = ilkBayt[onceki]; ilkBayt[sonraki] = ilkBayt[onceki]; uzun[sonraki] = uzun[onceki] + 1; yaz(kod); }
      else break;
      sonraki++; onceki = kod;
      if (sonraki === (1 << genislik) - 1 && genislik < 12) genislik++;
    }
    return cikti;
  }

  const TERS_BIT = new Uint8Array(256);
  for (let i = 0; i < 256; i++) { let v = 0; for (let b = 0; b < 8; b++) if (i & (1 << b)) v |= 0x80 >> b; TERS_BIT[i] = v; }
  function bitleriCevir(k) { const c = new Uint8Array(k.length); for (let i = 0; i < k.length; i++) c[i] = TERS_BIT[k[i]]; return c; }

  /* JPEG sıkıştırmalı TIFF'te tablolar (JPEGTables) şeritlerden ayrı durur: şeridin başına eklenince tam bir JPEG olur */
  function jpegBirlestir(tablo, serit) {
    if (!tablo || tablo.length < 4 || serit.length < 2 || serit[0] !== 0xFF || serit[1] !== 0xD8) return serit;
    let ic = tablo;
    if (ic[0] === 0xFF && ic[1] === 0xD8) ic = ic.subarray(2);
    if (ic.length >= 2 && ic[ic.length - 2] === 0xFF && ic[ic.length - 1] === 0xD9) ic = ic.subarray(0, ic.length - 2);
    const c = new Uint8Array(serit.length + ic.length);
    c[0] = 0xFF; c[1] = 0xD8; c.set(ic, 2); c.set(serit.subarray(2), 2 + ic.length);
    return c;
  }

  function ascii(s) { const c = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) c[i] = s.charCodeAt(i) & 0xFF; return c; }

  /*
   * Faks sıkıştırmalı şeritleri tek sayfalık PDF'e sarar: her şerit, sayfada kendi yerine konan bir görüntüdür.
   * o: { k: -1 (G4) | 0 (G3 tek boyutlu) | 1 (G3 iki boyutlu), eol, hizali, ters }
   */
  function faksPdf(w, h, parcalar, o) {
    const d = o.dikeyOran || 1, sayi = function (v) { return String(Math.round(v * 100) / 100); };
    const bolumler = [], yerler = [];
    let boy = 0;
    const ekle = function (b) { bolumler.push(b); boy += b.length; };
    const nesne = function (no, govde, akis) {
      yerler[no] = boy;
      ekle(ascii(no + ' 0 obj\n' + govde + (akis ? '\nstream\n' : '\nendobj\n')));
      if (akis) { ekle(akis); ekle(ascii('\nendstream\nendobj\n')); }
    };
    ekle(ascii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    let icerik = '';
    parcalar.forEach(function (p, i) { icerik += 'q ' + w + ' 0 0 ' + sayi(p.satir * d) + ' 0 ' + sayi((h - p.y - p.satir) * d) + ' cm /I' + i + ' Do Q\n'; });
    nesne(1, '<< /Type /Catalog /Pages 2 0 R >>');
    nesne(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    nesne(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + sayi(h * d) + '] /Contents 4 0 R /Resources << /XObject << ' + parcalar.map(function (p, i) { return '/I' + i + ' ' + (5 + i) + ' 0 R'; }).join(' ') + ' >> >> >>');
    const icerikBayt = ascii(icerik);
    nesne(4, '<< /Length ' + icerikBayt.length + ' >>', icerikBayt);
    parcalar.forEach(function (p, i) {
      nesne(5 + i, '<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + p.satir + ' /ColorSpace /DeviceGray /BitsPerComponent 1' + (o.ters ? ' /Decode [1 0]' : '') +
        ' /Filter /CCITTFaxDecode /DecodeParms << /K ' + o.k + ' /Columns ' + w + ' /Rows ' + p.satir + (o.eol ? ' /EndOfLine true' : '') + (o.hizali ? ' /EncodedByteAlign true' : '') + ' >> /Length ' + p.veri.length + ' >>', p.veri);
    });
    const xref = boy, adet = 5 + parcalar.length;
    let tablo = 'xref\n0 ' + adet + '\n0000000000 65535 f \n';
    for (let i = 1; i < adet; i++) tablo += String(yerler[i]).padStart(10, '0') + ' 00000 n \n';
    ekle(ascii(tablo + 'trailer\n<< /Size ' + adet + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'));
    const c = new Uint8Array(boy);
    let y = 0;
    bolumler.forEach(function (b) { c.set(b, y); y += b.length; });
    return c;
  }

  /* Ham örnekleri piksel başına bir baytlık griye çevirir (0 siyah, 255 beyaz) */
  function griye(ham, w, h, satirBayt, bit, ornek, foto, dolgu, harita) {
    const c = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const s = y * satirBayt, d = y * w;
      if (bit === 1) {
        for (let x = 0; x < w; x++) {
          const b = ham[s + (x >> 3)], v = dolgu === 2 ? (b >> (x & 7)) & 1 : (b >> (7 - (x & 7))) & 1;
          c[d + x] = harita ? harita[v] : (foto === 0 ? (v ? 0 : 255) : (v ? 255 : 0));
        }
      } else if (bit === 4) {
        for (let x = 0; x < w; x++) {
          const b = ham[s + (x >> 1)], v = (x & 1) ? b & 15 : b >> 4;
          c[d + x] = harita ? harita[v] : (foto === 0 ? 255 - v * 17 : v * 17);
        }
      } else if (ornek >= 3 && !harita) {
        for (let x = 0; x < w; x++) { const p = s + x * ornek; c[d + x] = (ham[p] * 77 + ham[p + 1] * 150 + ham[p + 2] * 29) >> 8; }
      } else {
        for (let x = 0; x < w; x++) { const v = ham[s + x * ornek]; c[d + x] = harita ? harita[v] : (foto === 0 ? 255 - v : v); }
      }
    }
    return c;
  }

  /*
   * TIFF'in sayfaları. enCok: açılacak en çok sayfa (verilmezse 3). Dönen nesnede "kare" dosyadaki toplam sayfa sayısıdır.
   * Okunamayan dosyada, nedeni söyleyen bir hata fırlatır.
   */
  function coz(bayt, enCok) {
    if (!(bayt instanceof Uint8Array)) bayt = new Uint8Array(bayt);
    if (bayt.length < 16) throw new Error('TIFF çok kısa');
    const kucuk = bayt[0] === 0x49 && bayt[1] === 0x49, buyuk = bayt[0] === 0x4D && bayt[1] === 0x4D;
    if (!kucuk && !buyuk) throw new Error('TIFF değil');
    const g = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength);
    const u16 = function (o) { return g.getUint16(o, kucuk); }, u32 = function (o) { return g.getUint32(o, kucuk); };
    if (u16(2) !== 42) throw new Error(u16(2) === 43 ? 'BigTIFF desteklenmiyor' : 'TIFF değil');

    const sayilar = function (a) {
      if (!a) return [];
      const c = [];
      for (let i = 0; i < a.adet; i++) {
        const p = a.yer + i * TUR_BOYU[a.tur];
        c.push(a.tur === 3 || a.tur === 8 ? u16(p) : a.tur === 4 || a.tur === 9 ? u32(p) : a.tur === 5 ? u32(p) : bayt[p]);
      }
      return c;
    };
    const sayi = function (a, varsayilan) { return a && a.adet ? sayilar({ tur: a.tur, adet: 1, yer: a.yer })[0] : varsayilan; };
    const kesir = function (a) { if (!a || a.tur !== 5 || !a.adet) return 0; const payda = u32(a.yer + 4); return payda ? u32(a.yer) / payda : 0; };

    const sayfa = function (e) {
      const w = sayi(e[256], 0), h = sayi(e[257], 0);
      if (!(w > 0 && h > 0) || w * h > EN_COK_PIKSEL) throw new Error('TIFF boyutu okunamadı ya da çok büyük (' + w + 'x' + h + ')');
      const sik = sayi(e[259], 1), dolgu = sayi(e[266], 1), ornek = sayi(e[277], 1), bit = sayi(e[258], 1);
      /* Faksta yatay ve dikey çözünürlük farklı olabilir (204 x 98 dpi): sayfa dikeyde bu oranla uzatılır */
      const yatay = kesir(e[282]), dikey = kesir(e[283]), ham = yatay > 0 && dikey > 0 ? yatay / dikey : 1, dikeyOran = ham >= 1.3 && ham <= 2.6 ? ham : 1;
      const foto = sayi(e[262], sik === 2 || sik === 3 || sik === 4 ? 0 : 1);
      if (e[322] || e[324]) throw new Error('Karolu TIFF desteklenmiyor');
      if (ornek > 1 && sayi(e[284], 1) === 2) throw new Error('Renkleri ayrı düzlemde tutulan TIFF desteklenmiyor');
      const yerler = sayilar(e[273]);
      let boylar = sayilar(e[279]);
      if (!yerler.length) throw new Error('TIFF\'te görüntü verisi yok');
      if (boylar.length !== yerler.length) boylar = yerler.map(function (y, i) { return (i + 1 < yerler.length ? yerler[i + 1] : bayt.length) - y; });
      const seritSatir = Math.max(1, Math.min(h, sayi(e[278], h) || h));
      const seritler = [];
      for (let i = 0; i < yerler.length && i * seritSatir < h; i++) {
        if (yerler[i] + boylar[i] > bayt.length) throw new Error('TIFF bozuk (şerit dosyanın dışında)');
        seritler.push({ y: i * seritSatir, satir: Math.min(seritSatir, h - i * seritSatir), veri: bayt.subarray(yerler[i], yerler[i] + boylar[i]) });
      }

      if (sik === 2 || sik === 3 || sik === 4) {
        if (bit !== 1 || ornek !== 1) throw new Error('Faks sıkıştırmalı TIFF tek bitlik değil');
        const t4 = sayi(e[292], 0);
        const parcalar = seritler.map(function (s) { return { y: s.y, satir: s.satir, veri: dolgu === 2 ? bitleriCevir(s.veri) : s.veri }; });
        return { w: w, h: h, tur: 'faks', sikistirma: sik, dikeyOran: dikeyOran, pdf: faksPdf(w, h, parcalar, { dikeyOran: dikeyOran, k: sik === 4 ? -1 : (sik === 3 && (t4 & 1)) ? 1 : 0, eol: sik === 3, hizali: sik === 2, ters: foto === 1 }) };
      }
      if (sik === 7) {
        const tablo = e[347] ? bayt.subarray(e[347].yer, e[347].yer + e[347].adet) : null;
        return { w: w, h: h, tur: 'jpeg', sikistirma: sik, dikeyOran: dikeyOran, ters: foto === 0, seritler: seritler.map(function (s) { return { y: s.y, satir: s.satir, veri: jpegBirlestir(tablo, s.veri) }; }) };
      }
      if (sik !== 1 && sik !== 5 && sik !== 32773) throw new Error('Desteklenmeyen TIFF sıkıştırması (' + sik + ')');
      if (bit !== 1 && bit !== 4 && bit !== 8) throw new Error('Desteklenmeyen TIFF bit derinliği (' + bit + ')');
      if (foto !== 0 && foto !== 1 && foto !== 2 && foto !== 3) throw new Error('Desteklenmeyen TIFF renk düzeni (' + foto + ')');
      const satirBayt = Math.ceil(w * bit * ornek / 8), pikseller = new Uint8Array(satirBayt * h), tahmin = sayi(e[317], 1);
      seritler.forEach(function (s) {
        const hedef = s.satir * satirBayt;
        const acik = sik === 1 ? s.veri : sik === 5 ? lzw(s.veri, hedef) : packBits(s.veri, hedef);
        if (tahmin === 2 && bit === 8) {
          for (let y = 0; y < s.satir; y++) for (let x = ornek; x < satirBayt; x++) { const p = y * satirBayt + x; if (p < acik.length) acik[p] = (acik[p] + acik[p - ornek]) & 255; }
        }
        pikseller.set(acik.subarray(0, Math.min(hedef, acik.length)), s.y * satirBayt);
      });
      let harita = null;
      if (foto === 3 && e[320]) {
        const r = sayilar(e[320]), n = 1 << bit;
        if (r.length >= 3 * n) { harita = new Uint8Array(n); for (let i = 0; i < n; i++) harita[i] = ((r[i] >> 8) * 77 + (r[n + i] >> 8) * 150 + (r[2 * n + i] >> 8) * 29) >> 8; }
      }
      return { w: w, h: h, tur: 'gri', sikistirma: sik, dikeyOran: dikeyOran, veri: griye(pikseller, w, h, satirBayt, bit, ornek, foto, dolgu, harita) };
    };

    const sayfalar = [];
    let kare = 0, o = u32(4), ilkHata = null;
    const gorulen = new Set();
    while (o && kare < 500 && !gorulen.has(o)) {
      gorulen.add(o);
      if (o + 2 > bayt.length) break;
      const n = u16(o);
      if (o + 2 + n * 12 + 4 > bayt.length) break;
      if (sayfalar.length < (enCok || 3)) {
        const e = {};
        for (let i = 0; i < n; i++) {
          const p = o + 2 + i * 12, tur = u16(p + 2), adet = u32(p + 4), tb = TUR_BOYU[tur];
          if (!tb) continue;
          const yer = adet * tb <= 4 ? p + 8 : u32(p + 8);
          if (yer + adet * tb <= bayt.length) e[u16(p)] = { tur: tur, adet: adet, yer: yer };
        }
        /* Küçük önizleme ve maske sayfaları (NewSubfileType 1 ve 4) okunacak sayfa sayılmaz */
        const alt = sayi(e[254], 0);
        if (!(alt & 1) && !(alt & 4)) {
          try { sayfalar.push(sayfa(e)); } catch (hata) { if (!ilkHata) ilkHata = hata; }
        }
      }
      kare++;
      o = u32(o + 2 + n * 12);
    }
    if (!sayfalar.length) throw ilkHata || new Error('TIFF\'te sayfa yok');
    return { sayfalar: sayfalar, kare: kare };
  }

  const TiffOkuyucu = { coz: coz, _ic: { packBits: packBits, lzw: lzw, faksPdf: faksPdf, jpegBirlestir: jpegBirlestir, bitleriCevir: bitleriCevir } };
  kok.TiffOkuyucu = TiffOkuyucu;
  if (typeof module !== 'undefined' && module.exports) module.exports = { TiffOkuyucu: TiffOkuyucu };
})(typeof window !== 'undefined' ? window : globalThis);
