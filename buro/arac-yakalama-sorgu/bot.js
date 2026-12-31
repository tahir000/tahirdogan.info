/*
 * Araç Yakalama Sorgu (yer imiyle yüklenir)
 *
 * Yakalama talebi gönderilmiş icra dosyalarında aracın yakalanıp yakalanmadığını UYAP Avukat Portal'dan okur. Portalda
 * elle bakılan yer: Borçlu Bilgileri > EGM-TNB > aracın "Mahrumiyet / Sorgula" düğmesi > pencerenin en altındaki
 * "Otoparka Çekilen Araç Bilgisi". Araç yakalanıp otoparka çekilince kayıt oraya düşer.
 *
 * Yalnız sorgular: giriş yapmaz, talep göndermez, ücret yatırmaz. Dosyanın ücretsiz sorgu hakkı bitmişse ücretli sorgu
 * başlatmaz, dosyayı erteler. İstek biçimleri 31 Aralık 2026'da portalın kendi ön yüz kodundan okundu.
 *
 * Bir dosyanın istekleri: dosyayı bul, borçlular, kalan ücretsiz hak, borçlu başına EGM sorgusu (bir hak düşer),
 * araç başına mahrumiyet sorgusu.
 */
(function () {
  'use strict';
  var kok = typeof window !== 'undefined' ? window : globalThis;
  var belge = typeof document !== 'undefined' ? document : null;
  var SURUM = '0.1.0';

  /* Yer imine yeniden tıklanırsa dosya ikinci kez çalışmaz, panel açılır */
  if (kok.AracYakalamaSorgu) {
    if (typeof kok.AracYakalamaSorgu.panel === 'function') kok.AracYakalamaSorgu.panel();
    return;
  }
  var TEST = !belge || !!kok.__aracYakalamaTest;

  /* Excel okuyucu ve yazıcı sayfanın genel alanına değil bu nesneye konur; öteki bot dosyalarıyla karışmaz */
  var ic = {};
  /* ===== okuyucu.js ===== */
/*
 * Excel Birleştirme: Excel okuyucu
 *
 * .xlsx / .xlsm (zip içinde XML), Excel 2003 XML, HTML tablolu .xls ve CSV
 * dosyalarını tarayıcıda okur. Dış kütüphane kullanmaz; dosya içeriği
 * hiçbir sunucuya gönderilmez.
 *
 * Dönen değer: [{ ad: 'Sayfa adı', satirlar: [[hücre, ...], ...] }]
 * Hücreler: metin, sayı, Date (tarih), true/false ya da null.
 */
(function (kok) {
  'use strict';

  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const SS_NS = 'urn:schemas-microsoft-com:office:spreadsheet';

  async function oku(tampon, dosyaAdi) {
    const b = tampon instanceof Uint8Array ? tampon : new Uint8Array(tampon);
    const ad = dosyaAdi || 'Dosya';
    if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04) return xlsxOku(b);
    if (b.length >= 4 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
      throw new Error('"' + ad + '" eski Excel 97-2003 (.xls) biçiminde. Dosyayı Excel\'de açıp "Farklı Kaydet > Excel Çalışma Kitabı (.xlsx)" ile kaydedin ve yeniden yükleyin.');
    }
    const metin = metneCevir(b);
    if (!metin.trim()) return [];
    if (metin.indexOf(SS_NS) !== -1) return xml2003Oku(metin);
    if (/^\s*</.test(metin) && /<table[\s>]/i.test(metin)) return htmlOku(metin);
    return [{ ad: ad.replace(/\.[^.]+$/, '') || 'Sayfa1', satirlar: csvOku(metin) }];
  }

  /* ---------------- Metin dosyaları ---------------- */

  function metneCevir(b) {
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
    let metin;
    try {
      metin = new TextDecoder('utf-8', { fatal: true }).decode(b);
    } catch (e) {
      metin = new TextDecoder('windows-1254').decode(b);
    }
    if (metin.charCodeAt(0) === 0xFEFF) metin = metin.slice(1);
    return metin;
  }

  function csvOku(metin) {
    const ilk = metin.split(/\r\n|\n|\r/).slice(0, 10).join('\n');
    function say(ayrac) {
      let n = 0, tirnak = false;
      for (let i = 0; i < ilk.length; i++) {
        const c = ilk[i];
        if (c === '"') tirnak = !tirnak;
        else if (!tirnak && c === ayrac) n++;
      }
      return n;
    }
    let ayrac = ',', en = -1;
    [';', ',', '\t', '|'].forEach(function (a) { const n = say(a); if (n > en) { en = n; ayrac = a; } });
    const satirlar = [];
    let r = [], f = '', tirnak = false;
    for (let i = 0; i < metin.length; i++) {
      const c = metin[i];
      if (tirnak) {
        if (c === '"') {
          if (metin[i + 1] === '"') { f += '"'; i++; } else tirnak = false;
        } else f += c;
      } else if (c === '"' && f === '') tirnak = true;
      else if (c === ayrac) { r.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && metin[i + 1] === '\n') i++;
        r.push(f); satirlar.push(r); r = []; f = '';
      } else f += c;
    }
    if (f !== '' || r.length) { r.push(f); satirlar.push(r); }
    return satirlar.map(function (x) {
      return x.map(function (v) { const t = v.trim(); return t === '' ? null : t; });
    });
  }

  function htmlOku(metin) {
    const doc = new DOMParser().parseFromString(metin, 'text/html');
    const tablolar = Array.prototype.slice.call(doc.querySelectorAll('table'))
      .filter(function (t) { return !t.querySelector('table'); });
    return tablolar.map(function (t, i) {
      const satirlar = Array.prototype.map.call(t.rows, function (tr) {
        const r = [];
        Array.prototype.forEach.call(tr.cells, function (td) {
          const v = td.textContent.replace(/\s+/g, ' ').trim();
          r.push(v === '' ? null : v);
          const yayilma = Math.min(td.colSpan || 1, 100);
          for (let k = 1; k < yayilma; k++) r.push(null);
        });
        return r;
      });
      return { ad: tablolar.length > 1 ? 'Tablo ' + (i + 1) : 'Sayfa1', satirlar: satirlar };
    }).filter(function (s) { return s.satirlar.length; });
  }

  function xml2003Oku(metin) {
    const doc = xmlCoz(metin);
    return etiketler(doc, 'Worksheet').map(function (ws, i) {
      const satirlar = [];
      etiketler(ws, 'Row').forEach(function (row) {
        const ri = parseInt(row.getAttributeNS(SS_NS, 'Index'), 10);
        if (ri) while (satirlar.length < ri - 1) satirlar.push([]);
        const r = [];
        cocuklar(row, 'Cell').forEach(function (c) {
          const ci = parseInt(c.getAttributeNS(SS_NS, 'Index'), 10);
          if (ci) while (r.length < ci - 1) r.push(null);
          const d = cocuklar(c, 'Data')[0];
          let v = null;
          if (d) {
            const tur = d.getAttributeNS(SS_NS, 'Type');
            const t = d.textContent;
            if (tur === 'Number') v = Number(t);
            else if (tur === 'DateTime') {
              const x = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(t) ? t : t + 'Z');
              v = isNaN(x.getTime()) ? t : x;
            } else if (tur === 'Boolean') v = t === '1';
            else v = t === '' ? null : t;
          }
          r.push(v);
          const birlesik = parseInt(c.getAttributeNS(SS_NS, 'MergeAcross'), 10) || 0;
          for (let k = 0; k < birlesik; k++) r.push(null);
        });
        satirlar.push(r);
      });
      return { ad: ws.getAttributeNS(SS_NS, 'Name') || 'Sayfa' + (i + 1), satirlar: satirlar };
    });
  }

  /* ---------------- .xlsx ---------------- */

  async function xlsxOku(b) {
    const zip = zipAc(b);
    async function dosya(yol) {
      let e = zip.get(yol);
      if (!e) {
        const k = yol.toLowerCase();
        zip.forEach(function (v, ad) { if (!e && ad.toLowerCase() === k) e = v; });
      }
      return e ? new TextDecoder('utf-8').decode(await ac(b, e)) : null;
    }
    let kitapYolu = 'xl/workbook.xml';
    const kokIliski = await dosya('_rels/.rels');
    if (kokIliski) {
      etiketler(xmlCoz(kokIliski), 'Relationship').forEach(function (r) {
        if (/\/officeDocument$/.test(r.getAttribute('Type') || '')) kitapYolu = yolCoz('', r.getAttribute('Target') || '');
      });
    }
    const kitapMetni = await dosya(kitapYolu);
    if (!kitapMetni) throw new Error('Excel dosyasının içi okunamadı (çalışma kitabı bulunamadı).');
    const kitap = xmlCoz(kitapMetni);
    const iliskiYolu = kitapYolu.replace(/[^\/]+$/, function (ad) { return '_rels/' + ad + '.rels'; });
    const iliskiMetni = await dosya(iliskiYolu);
    const hedefler = {};
    let paylasimliYol = null, stilYolu = null;
    if (iliskiMetni) {
      etiketler(xmlCoz(iliskiMetni), 'Relationship').forEach(function (r) {
        const yol = yolCoz(kitapYolu, r.getAttribute('Target') || '');
        const tur = r.getAttribute('Type') || '';
        hedefler[r.getAttribute('Id')] = yol;
        if (/\/sharedStrings$/.test(tur)) paylasimliYol = yol;
        else if (/\/styles$/.test(tur)) stilYolu = yol;
      });
    }
    const paylasimli = [];
    const psMetni = paylasimliYol ? await dosya(paylasimliYol) : null;
    if (psMetni) cocuklar(xmlCoz(psMetni).documentElement, 'si').forEach(function (si) { paylasimli.push(siMetni(si)); });
    const tarihStilleri = stilleriOku(stilYolu ? await dosya(stilYolu) : null);
    const ozellik = etiketler(kitap, 'workbookPr')[0];
    const tarih1904 = !!ozellik && /^(1|true)$/i.test(ozellik.getAttribute('date1904') || '');
    const sayfalar = [];
    for (const s of etiketler(kitap, 'sheet')) {
      const durum = s.getAttribute('state');
      if (durum === 'hidden' || durum === 'veryHidden') continue;
      const yol = hedefler[kimlikBul(s)];
      if (!yol) continue;
      const sx = await dosya(yol);
      if (!sx) continue;
      sayfalar.push({ ad: s.getAttribute('name') || 'Sayfa', satirlar: sayfaOku(xmlCoz(sx), paylasimli, tarihStilleri, tarih1904) });
    }
    return sayfalar;
  }

  function kimlikBul(el) {
    const v = el.getAttributeNS(R_NS, 'id');
    if (v) return v;
    for (const a of Array.from(el.attributes)) if (a.localName === 'id') return a.value;
    return null;
  }

  function yolCoz(taban, hedef) {
    if (hedef.charAt(0) === '/') return hedef.slice(1);
    const parcalar = taban.split('/');
    parcalar.pop();
    hedef.split('/').forEach(function (p) {
      if (p === '..') parcalar.pop();
      else if (p !== '.' && p !== '') parcalar.push(p);
    });
    return parcalar.filter(Boolean).join('/');
  }

  function stilleriOku(metin) {
    const tarihli = new Set();
    if (!metin) return tarihli;
    const doc = xmlCoz(metin);
    const ozel = {};
    etiketler(doc, 'numFmt').forEach(function (n) { ozel[n.getAttribute('numFmtId')] = n.getAttribute('formatCode') || ''; });
    const xfs = etiketler(doc, 'cellXfs')[0];
    if (!xfs) return tarihli;
    cocuklar(xfs, 'xf').forEach(function (xf, i) {
      const id = parseInt(xf.getAttribute('numFmtId') || '0', 10);
      if (tarihBicimiMi(id, ozel[id])) tarihli.add(i);
    });
    return tarihli;
  }

  function tarihBicimiMi(id, kod) {
    if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
    if (!kod) return false;
    const temiz = kod.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
    return /[dmyhs]/i.test(temiz) && !/general/i.test(temiz);
  }

  function sayfaOku(doc, paylasimli, tarihli, tarih1904) {
    const satirlar = [];
    let siradaki = 0;
    etiketler(doc, 'row').forEach(function (row) {
      const rn = parseInt(row.getAttribute('r'), 10);
      const ri = isNaN(rn) ? siradaki : rn - 1;
      siradaki = ri + 1;
      let r = null, sira = 0;
      cocuklar(row, 'c').forEach(function (c) {
        const ref = c.getAttribute('r');
        const ci = ref ? kolonIndeksi(ref) : sira;
        sira = ci + 1;
        const v = hucreDegeri(c, paylasimli, tarihli, tarih1904);
        if (v === null || v === undefined || v === '') return;
        if (!r) r = satirlar[ri] = [];
        r[ci] = v;
      });
    });
    for (let i = 0; i < satirlar.length; i++) {
      const r = satirlar[i] || (satirlar[i] = []);
      for (let j = 0; j < r.length; j++) if (r[j] === undefined) r[j] = null;
    }
    return satirlar;
  }

  function hucreDegeri(c, paylasimli, tarihli, tarih1904) {
    const tur = c.getAttribute('t') || 'n';
    const vEl = cocuklar(c, 'v')[0];
    const v = vEl ? vEl.textContent : null;
    if (tur === 's') return v === null ? null : (paylasimli[parseInt(v, 10)] !== undefined ? paylasimli[parseInt(v, 10)] : null);
    if (tur === 'inlineStr') { const is = cocuklar(c, 'is')[0]; return is ? siMetni(is) : null; }
    if (tur === 'str' || tur === 'e') return v;
    if (tur === 'b') return v === '1' || v === 'true';
    if (tur === 'd') { const d = new Date(v); return isNaN(d.getTime()) ? v : d; }
    if (v === null || v === '') return null;
    const x = Number(v);
    if (isNaN(x)) return v;
    const stil = parseInt(c.getAttribute('s') || '0', 10);
    if (tarihli.has(stil)) return seriTarih(x, tarih1904);
    return x;
  }

  function seriTarih(x, tarih1904) {
    const gun = tarih1904 ? x + 1462 : x;
    return new Date(Math.round((gun - 25569) * 86400000));
  }

  function siMetni(si) {
    let s = '';
    etiketler(si, 't').forEach(function (t) {
      let p = t.parentNode, fonetik = false;
      while (p && p !== si) { if (p.localName === 'rPh') { fonetik = true; break; } p = p.parentNode; }
      if (!fonetik) s += t.textContent;
    });
    return s;
  }

  function kolonIndeksi(ref) {
    let n = 0;
    for (let i = 0; i < ref.length; i++) {
      const k = ref.charCodeAt(i);
      if (k >= 65 && k <= 90) n = n * 26 + (k - 64);
      else if (k >= 97 && k <= 122) n = n * 26 + (k - 96);
      else break;
    }
    return n - 1;
  }

  /* ---------------- Zip ve XML ---------------- */

  function zipAc(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let son = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { son = i; break; }
    }
    if (son < 0) throw new Error('Excel dosyası bozuk görünüyor (zip dizini bulunamadı).');
    const adet = dv.getUint16(son + 10, true);
    let p = dv.getUint32(son + 16, true);
    const girisler = new Map();
    const cozucu = new TextDecoder('utf-8');
    for (let k = 0; k < adet; k++) {
      if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50) break;
      const yontem = dv.getUint16(p + 10, true);
      const sikisik = dv.getUint32(p + 20, true);
      const adUz = dv.getUint16(p + 28, true), ekUz = dv.getUint16(p + 30, true), yorumUz = dv.getUint16(p + 32, true);
      const yerel = dv.getUint32(p + 42, true);
      const ad = cozucu.decode(b.subarray(p + 46, p + 46 + adUz));
      girisler.set(ad, { yontem: yontem, sikisik: sikisik, yerel: yerel });
      p += 46 + adUz + ekUz + yorumUz;
    }
    return girisler;
  }

  async function ac(b, e) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const adUz = dv.getUint16(e.yerel + 26, true), ekUz = dv.getUint16(e.yerel + 28, true);
    const bas = e.yerel + 30 + adUz + ekUz;
    const veri = b.subarray(bas, bas + e.sikisik);
    if (e.yontem === 0) return veri;
    if (e.yontem !== 8) throw new Error('Excel dosyasında desteklenmeyen sıkıştırma var (' + e.yontem + ').');
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Bu tarayıcı Excel dosyasını açamıyor. Güncel Chrome, Edge, Safari ya da Firefox kullanın.');
    }
    const akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }

  function xmlCoz(metin) {
    const doc = new DOMParser().parseFromString(metin, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Excel dosyasındaki XML okunamadı.');
    return doc;
  }

  function etiketler(kap, ad) { return Array.from(kap.getElementsByTagNameNS('*', ad)); }

  function cocuklar(el, ad) {
    const l = [];
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === ad) l.push(c);
    return l;
  }

  kok.ExcelOkuyucu = { oku: oku, _ic: { zipAc: zipAc, ac: ac, xmlCoz: xmlCoz, csvOku: csvOku, metneCevir: metneCevir } };
})(ic);


  /* ===== yazici.js ===== */
/*
 * Excel Birleştirme: Excel yazıcı
 *
 * Biçimli .xlsx üretir: kalın ve dondurulmuş başlık satırı, filtre, sütun
 * genişlikleri, metin biçimli sütunlar (dosya no ve kimlik no bozulmasın diye).
 * Dış kütüphane kullanmaz.
 *
 * Girdi: [{ ad, satirlar: [[...], ...], baslikSatirlari: [0], genislikler: [..], dondur, filtre }]
 */
(function (kok) {
  'use strict';

  const ANA_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const P_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const ILISKI = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const XML_BASI = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const STIL = { NORMAL: 0, BASLIK: 1, METIN: 2, TARIH: 3 };

  const STILLER = XML_BASI +
    '<styleSheet xmlns="' + ANA_NS + '">' +
    '<fonts count="2">' +
    '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '</fonts>' +
    '<fills count="3">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE3EBF5"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FF8EA3BC"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>' +
    '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  async function olustur(sayfalar, secenek) {
    return new Blob([await bayt(sayfalar, secenek)], { type: MIME });
  }

  async function bayt(sayfalar, secenek) {
    secenek = secenek || {};
    if (!sayfalar || !sayfalar.length) sayfalar = [{ ad: 'Sayfa1', satirlar: [] }];
    const ps = secenek.paylasimliMetin ? { liste: [], harita: new Map(), toplam: 0 } : null;
    const adlar = benzersizAdlar(sayfalar.map(function (s) { return s.ad; }));
    const xmller = sayfalar.map(function (s, i) { return sayfaXml(s, i === 0, ps); });
    const dosyalar = [
      ['[Content_Types].xml', icerikTurleri(sayfalar.length, !!ps)],
      ['_rels/.rels', XML_BASI + '<Relationships xmlns="' + P_NS + '"><Relationship Id="rId1" Type="' + ILISKI + 'officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', calismaKitabi(adlar, xmller)],
      ['xl/_rels/workbook.xml.rels', kitapIliskileri(sayfalar.length, !!ps)],
      ['xl/styles.xml', STILLER]
    ];
    xmller.forEach(function (x, i) { dosyalar.push(['xl/worksheets/sheet' + (i + 1) + '.xml', x.xml]); });
    if (ps) dosyalar.push(['xl/sharedStrings.xml', paylasimliXml(ps)]);
    const kodla = new TextEncoder();
    return zipYaz(dosyalar.map(function (d) { return [d[0], kodla.encode(d[1])]; }), secenek.sikistirma !== false);
  }

  function sayfaXml(s, ilk, ps) {
    const satirlar = s.satirlar || [];
    const baslikSatirlari = new Set(s.baslikSatirlari || []);
    let genislik = 0;
    satirlar.forEach(function (r) { if (r && r.length > genislik) genislik = r.length; });
    const harfler = [];
    for (let j = 0; j < genislik; j++) harfler.push(kolonHarfi(j));
    const p = [];
    p.push(XML_BASI + '<worksheet xmlns="' + ANA_NS + '" xmlns:r="' + R_NS + '">');
    p.push('<dimension ref="A1' + (genislik && satirlar.length ? ':' + harfler[genislik - 1] + satirlar.length : '') + '"/>');
    const dondur = s.dondur && satirlar.length > 1;
    p.push('<sheetViews><sheetView workbookViewId="0"' + (ilk ? ' tabSelected="1"' : '') + '>' +
      (dondur ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' : '') +
      '</sheetView></sheetViews>');
    p.push('<sheetFormatPr defaultRowHeight="15"/>');
    if (s.genislikler && s.genislikler.length) {
      p.push('<cols>');
      s.genislikler.forEach(function (g, j) {
        p.push('<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + (Number(g) || 12) + '" style="' + STIL.METIN + '" customWidth="1"/>');
      });
      p.push('</cols>');
    }
    p.push('<sheetData>');
    satirlar.forEach(function (r, i) {
      if (!r || !r.length) return;
      const baslik = baslikSatirlari.has(i);
      const hucreler = [];
      for (let j = 0; j < r.length; j++) {
        const h = hucre(r[j], harfler[j] + (i + 1), baslik, ps);
        if (h) hucreler.push(h);
      }
      if (!hucreler.length) return;
      p.push('<row r="' + (i + 1) + '"' + (baslik ? ' ht="32" customHeight="1"' : '') + '>' + hucreler.join('') + '</row>');
    });
    p.push('</sheetData>');
    const filtre = s.filtre && genislik > 0 && satirlar.length > 0 ? 'A1:' + harfler[genislik - 1] + satirlar.length : '';
    if (filtre) p.push('<autoFilter ref="' + filtre + '"/>');
    p.push('<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>');
    p.push('</worksheet>');
    return { xml: p.join(''), filtre: filtre };
  }

  function hucre(v, ref, baslik, ps) {
    if (v === null || v === undefined || v === '') return '';
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return '';
      return '<c r="' + ref + '" s="' + (baslik ? STIL.BASLIK : STIL.TARIH) + '"><v>' + (v.getTime() / 86400000 + 25569) + '</v></c>';
    }
    if (typeof v === 'number') {
      return isFinite(v) ? '<c r="' + ref + '"' + (baslik ? ' s="' + STIL.BASLIK + '"' : ' s="' + STIL.NORMAL + '"') + '><v>' + v + '</v></c>' : '';
    }
    if (typeof v === 'boolean') {
      return '<c r="' + ref + '" s="' + (baslik ? STIL.BASLIK : STIL.NORMAL) + '" t="b"><v>' + (v ? 1 : 0) + '</v></c>';
    }
    const metin = temizMetin(String(v));
    if (metin === '') return '';
    const stil = baslik ? STIL.BASLIK : STIL.METIN;
    if (ps) {
      let i = ps.harita.get(metin);
      if (i === undefined) { i = ps.liste.length; ps.liste.push(metin); ps.harita.set(metin, i); }
      ps.toplam++;
      return '<c r="' + ref + '" s="' + stil + '" t="s"><v>' + i + '</v></c>';
    }
    return '<c r="' + ref + '" s="' + stil + '" t="inlineStr"><is><t xml:space="preserve">' + kacis(metin) + '</t></is></c>';
  }

  function paylasimliXml(ps) {
    return XML_BASI + '<sst xmlns="' + ANA_NS + '" count="' + ps.toplam + '" uniqueCount="' + ps.liste.length + '">' +
      ps.liste.map(function (m) { return '<si><t xml:space="preserve">' + kacis(m) + '</t></si>'; }).join('') + '</sst>';
  }

  function icerikTurleri(n, ps) {
    let x = XML_BASI + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    for (let i = 1; i <= n; i++) {
      x += '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }
    if (ps) x += '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>';
    return x + '</Types>';
  }

  function calismaKitabi(adlar, xmller) {
    const tanimlar = [];
    xmller.forEach(function (x, i) {
      if (!x.filtre) return;
      const uc = x.filtre.split(':');
      tanimlar.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' +
        kacis("'" + adlar[i].replace(/'/g, "''") + "'!" + mutlak(uc[0]) + ':' + mutlak(uc[1])) + '</definedName>');
    });
    return XML_BASI + '<workbook xmlns="' + ANA_NS + '" xmlns:r="' + R_NS + '"><workbookPr/>' +
      '<bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
      adlar.map(function (a, i) { return '<sheet name="' + kacis(a) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') +
      '</sheets>' + (tanimlar.length ? '<definedNames>' + tanimlar.join('') + '</definedNames>' : '') + '</workbook>';
  }

  function kitapIliskileri(n, ps) {
    let x = XML_BASI + '<Relationships xmlns="' + P_NS + '">';
    for (let i = 1; i <= n; i++) x += '<Relationship Id="rId' + i + '" Type="' + ILISKI + 'worksheet" Target="worksheets/sheet' + i + '.xml"/>';
    x += '<Relationship Id="rId' + (n + 1) + '" Type="' + ILISKI + 'styles" Target="styles.xml"/>';
    if (ps) x += '<Relationship Id="rId' + (n + 2) + '" Type="' + ILISKI + 'sharedStrings" Target="sharedStrings.xml"/>';
    return x + '</Relationships>';
  }

  function mutlak(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    return m ? '$' + m[1] + '$' + m[2] : ref;
  }

  /* ---------------- Yardımcılar ---------------- */

  function sayfaAdiTemizle(ad) {
    let s = String(ad === null || ad === undefined ? '' : ad).replace(/[\[\]:*?\/\\]/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^'+/, '').replace(/'+$/, '');
    s = s.slice(0, 31).trim();
    return s || 'Sayfa';
  }

  function benzersizAdlar(adlar) {
    const gorulen = new Set();
    return adlar.map(function (a) {
      const taban = sayfaAdiTemizle(a);
      let s = taban, n = 2;
      while (gorulen.has(s.toLocaleUpperCase('tr-TR'))) {
        const ek = ' (' + n++ + ')';
        s = taban.slice(0, 31 - ek.length) + ek;
      }
      gorulen.add(s.toLocaleUpperCase('tr-TR'));
      return s;
    });
  }

  function kolonHarfi(j) {
    let s = '';
    let n = j + 1;
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function kacis(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function gecersizKarakter(k) {
    return (k < 32 && k !== 9 && k !== 10 && k !== 13) || k === 0xFFFE || k === 0xFFFF;
  }

  function temizMetin(s) {
    let temiz = true;
    for (let i = 0; i < s.length; i++) if (gecersizKarakter(s.charCodeAt(i))) { temiz = false; break; }
    if (!temiz) {
      let o = '';
      for (let i = 0; i < s.length; i++) if (!gecersizKarakter(s.charCodeAt(i))) o += s[i];
      s = o;
    }
    return s.length > 32767 ? s.slice(0, 32767) : s;
  }

  /* ---------------- Zip ---------------- */

  const CRC_TABLOSU = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(b) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC_TABLOSU[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  async function sikistir(veri) {
    const akis = new Blob([veri]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }

  async function zipYaz(girisler, sikistirmaIste) {
    const simdi = new Date();
    const dosSaat = (simdi.getHours() << 11) | (simdi.getMinutes() << 5) | (simdi.getSeconds() >> 1);
    const dosTarih = ((Math.max(simdi.getFullYear(), 1980) - 1980) << 9) | ((simdi.getMonth() + 1) << 5) | simdi.getDate();
    const sikistirabilir = sikistirmaIste && typeof CompressionStream !== 'undefined';
    const parcalar = [], merkez = [];
    let ofset = 0;
    for (const giris of girisler) {
      const adB = new TextEncoder().encode(giris[0]);
      const veri = giris[1];
      const crc = crc32(veri);
      let govde = veri, yontem = 0;
      if (sikistirabilir && veri.length > 128) {
        const s = await sikistir(veri);
        if (s.length < veri.length) { govde = s; yontem = 8; }
      }
      const yerel = new Uint8Array(30 + adB.length);
      const yv = new DataView(yerel.buffer);
      yv.setUint32(0, 0x04034b50, true);
      yv.setUint16(4, 20, true);
      yv.setUint16(6, 0x0800, true);
      yv.setUint16(8, yontem, true);
      yv.setUint16(10, dosSaat, true);
      yv.setUint16(12, dosTarih, true);
      yv.setUint32(14, crc, true);
      yv.setUint32(18, govde.length, true);
      yv.setUint32(22, veri.length, true);
      yv.setUint16(26, adB.length, true);
      yv.setUint16(28, 0, true);
      yerel.set(adB, 30);
      parcalar.push(yerel, govde);
      const m = new Uint8Array(46 + adB.length);
      const mv = new DataView(m.buffer);
      mv.setUint32(0, 0x02014b50, true);
      mv.setUint16(4, 20, true);
      mv.setUint16(6, 20, true);
      mv.setUint16(8, 0x0800, true);
      mv.setUint16(10, yontem, true);
      mv.setUint16(12, dosSaat, true);
      mv.setUint16(14, dosTarih, true);
      mv.setUint32(16, crc, true);
      mv.setUint32(20, govde.length, true);
      mv.setUint32(24, veri.length, true);
      mv.setUint16(28, adB.length, true);
      mv.setUint32(42, ofset, true);
      m.set(adB, 46);
      merkez.push(m);
      ofset += yerel.length + govde.length;
    }
    let merkezBoyu = 0;
    merkez.forEach(function (m) { merkezBoyu += m.length; });
    const son = new Uint8Array(22);
    const sv = new DataView(son.buffer);
    sv.setUint32(0, 0x06054b50, true);
    sv.setUint16(8, girisler.length, true);
    sv.setUint16(10, girisler.length, true);
    sv.setUint32(12, merkezBoyu, true);
    sv.setUint32(16, ofset, true);
    const tum = parcalar.concat(merkez, [son]);
    let toplam = 0;
    tum.forEach(function (x) { toplam += x.length; });
    const cikti = new Uint8Array(toplam);
    let p = 0;
    tum.forEach(function (x) { cikti.set(x, p); p += x.length; });
    return cikti;
  }

  kok.ExcelYazici = { olustur: olustur, bayt: bayt, MIME: MIME, sayfaAdiTemizle: sayfaAdiTemizle, kolonHarfi: kolonHarfi, zipYaz: zipYaz };
})(ic);

  /* ===================== Ortak ===================== */

  var CAPTCHA_KODLARI = ['PRTL_GNL_100063', 'PRTL_GNL_100063-1'];
  var OTURUM_KODLARI = ['PRTL_GNL_100026', 'PRTL_GNL_100026-1', 'PRTL_GNL_100032'];
  var MESGUL_KODU = 'PRTL_GNL_10001-61', MESGUL_BEKLEME_MS = 20000, MESGUL_DENEME = 2;
  var ICRA = { yargiTuru: '2', birimTuru2: '1101', birimTuru3: '2', icraDosyasiTurKod: 35 };
  var UCLAR = {
    birimler: 'avukat_mahkemeleri_sorgula.ajx',
    ara: 'search_phrase_detayli.ajx',
    borclular: 'dosya_borclu_list.ajx',
    bakiye: 'ws_sorgu_bakiyesi.ajx',
    arac: 'borclu_bilgileri_goruntule_egm_brd.ajx',
    mahrumiyet: 'borclu_bilgileri_goruntule_arac_mahrumiyet_brd.ajx'
  };
  var YOK_KALIBI = /KAYDI YOK|KAYIT YOK|KAYDI BULUNAMA|KAYIT BULUNAMA|BULUNMAMAKTADIR|BULUNAMAMIŞTIR|BULUNAMADI/;
  var ENGEL_KALIBI = /ERİŞİM(?:İNİZ)?\s+(?:GEÇİCİ\s+OLARAK\s+)?ENGEL|SÖZLEŞME[^.]{0,60}İHLAL|ROBOT\s+YAZILIM/;

  var SONUC = {
    YAKALANDI: 'YAKALANDI', ESKI: 'ESKİ OTOPARK KAYDI: ELLE BAKIN', ALINAMADI: 'OTOPARK BİLGİSİ ALINAMADI', YAKALANMADI: 'YAKALANMADI',
    ARAC_YOK: 'ARAÇ KAYDI YOK', HAK: 'SORGU HAKKI BİTMİŞ', KAPALI: 'DOSYA KAPALI', BULUNAMADI: 'DOSYA BULUNAMADI', ELLE: 'SORGULANAMADI: ELLE BAKIN', HATA: 'HATA', BEKLIYOR: 'SORGULANMADI'
  };
  /* Bu sonuçlar kesin değildir: aynı gün yeniden başlatılınca dosya yine sorgulanır */
  var GECICI = ['ALINAMADI', 'HATA', 'HAK'];

  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  function duzMetin(v) { return metin(String(v === null || v === undefined ? '' : v).replace(/<[^>]*>/g, ' ')); }
  function harfler(v) { return buyuk(v).replace(/[^A-ZÇĞİÖŞÜ0-9]/g, ''); }
  function iki(n) { return ('0' + n).slice(-2); }
  function daireDuzelt(v) { return buyuk(v).replace(/^T\.? ?C\.? /, '').replace(/MÜDÜRLÜĞÜ|DAİRESİ/g, '').replace(/\s+/g, ' ').trim(); }
  function gunSayisi(t) {
    var m = metin(t).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
    return m ? Math.round(Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000) : null;
  }
  /* "5.1.2027 14:03:00" -> "05.01.2027 14:03"; tanınmayan yazı olduğu gibi kalır */
  function tarihYaz(t) {
    var m = metin(t).match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/);
    return m ? iki(m[1]) + '.' + iki(m[2]) + '.' + m[3] + (m[4] ? ' ' + iki(m[4]) + ':' + iki(m[5]) : '') : metin(t);
  }
  function tarihSirasi(t) {
    var g = gunSayisi(t), s = metin(t).match(/\s(\d{1,2}):(\d{1,2})/);
    return g === null ? -1 : g * 1440 + (s ? +s[1] * 60 + +s[2] : 0);
  }
  function gunYaz(ms) { var d = new Date(ms); return iki(d.getDate()) + '.' + iki(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function zamanYaz(ms) { if (!ms) return ''; var d = new Date(ms); return gunYaz(ms) + ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes()); }

  /* ===================== Liste ===================== */

  var NO_ICINDE = /(?:^|[^\d])((?:19|20)\d{2})\s*[\/\\]\s*(\d{1,7})(?!\d|\s*[\/.\-]\s*\d)/;
  function noCoz(v) { if (v instanceof Date) return ''; var m = metin(v).match(NO_ICINDE); return m ? m[1] + '/' + parseInt(m[2], 10) : ''; }
  function dosyaAnahtari(i) { return daireDuzelt(i.daire).replace(/ İCRA$/, '').replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '') + '|' + i.dosyaNo; }
  function plakaDuzelt(v) { return buyuk(v).replace(/[^A-Z0-9*]/g, ''); }

  /*
   * Listeden dosyalar. Dosya No sütunu, altında en çok yıl/sıra biçimli numara bulunan sütundur. "Yakalama", "Yakalama
   * Talebi" ya da "Yakalama Talep Tarihi" sütunu varsa yalnız o sütunu dolu olan ve HAYIR/YOK yazmayan satırlar alınır.
   */
  function isleriCikar(satirlar) {
    var s = { isler: [], numarasiz: 0, dairesiz: 0, talepsiz: 0, talepSutunu: '', hata: '' };
    satirlar = satirlar || [];
    var genislik = satirlar.reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0), cNo = -1, enCok = 0, ilk = -1;
    for (var j = 0; j < genislik; j++) {
      var n = 0, ilkSatir = -1;
      for (var i = 0; i < satirlar.length; i++) if (noCoz((satirlar[i] || [])[j])) { n++; if (ilkSatir === -1) ilkSatir = i; }
      /* Başlığında "büro" geçen dosya numarası icra numarası değildir */
      var ust = ilkSatir > 0 ? buyuk((satirlar[ilkSatir - 1] || [])[j]) : '';
      if (/BÜRO|FÖY|MAHKEME|TALİMAT/.test(ust)) continue;
      if (/DOSYA|ESAS/.test(ust)) n += 0.5;
      if (n > enCok) { enCok = n; cNo = j; ilk = ilkSatir; }
    }
    if (cNo === -1) { s.hata = 'Listede "2025/1234" biçiminde dosya numarası olan sütun bulunamadı.'; return s; }
    var bas = ilk > 0 ? (satirlar[ilk - 1] || []).map(buyuk) : [];
    function sutun(f) { for (var k = 0; k < bas.length; k++) if (k !== cNo && bas[k] && f(bas[k])) return k; return -1; }
    var cDaire = sutun(function (h) { return /İCRA DAİRE|İCRA MÜD|^DAİRE|^BİRİM/.test(h); });
    if (cDaire === -1) {
      for (var d = 0, enD = 0; d < genislik; d++) {
        if (d === cNo) continue;
        var say = satirlar.filter(function (r) { return /İCRA/.test(buyuk((r || [])[d])); }).length;
        if (say > enD) { enD = say; cDaire = d; }
      }
    }
    var cBorclu = sutun(function (h) { return /BORÇLU|KARŞI YAN/.test(h) && !/TC|VKN|KİMLİK|SAYI/.test(h); });
    var cPlaka = sutun(function (h) { return /PLAKA/.test(h); });
    var cTalep = sutun(function (h) { return h === 'YAKALAMA' || (/YAKALAMA/.test(h) && /TALEP|TALEB|GÖNDER/.test(h)); });
    if (cTalep !== -1) s.talepSutunu = metin(satirlar[ilk - 1][cTalep]);
    var harita = {};
    for (var t = ilk; t < satirlar.length; t++) {
      var r = satirlar[t] || [], no = noCoz(r[cNo]);
      if (!no) { if (r.some(function (h) { return metin(h); })) s.numarasiz++; continue; }
      if (cTalep !== -1) { var v = buyuk(r[cTalep]); if (!v || /^(HAYIR|YOK|-+|0|FALSE)$/.test(v) || /GÖNDERİLMEDİ|YAPILMADI|ATILMADI/.test(v)) { s.talepsiz++; continue; } }
      var daire = cDaire === -1 ? '' : metin(r[cDaire]);
      if (!daire && cDaire === -1) { var ham = metin(r[cNo]); daire = metin(ham.slice(0, ham.search(NO_ICINDE) + 1).replace(/[\s\-:,;(]+$/, '')); }
      if (!/[A-ZÇĞİÖŞÜ]/.test(buyuk(daire))) { s.dairesiz++; continue; }
      if (cDaire !== -1 && noCoz(daire)) daire = metin(daire.slice(0, daire.search(NO_ICINDE) + 1).replace(/[\s\-:,;(]+$/, ''));
      var is = { daire: daire, dosyaNo: no, borclular: [], plakalar: [] };
      is.anahtar = dosyaAnahtari(is);
      if (harita[is.anahtar]) is = harita[is.anahtar]; else { harita[is.anahtar] = is; s.isler.push(is); }
      var b = cBorclu === -1 ? '' : metin(r[cBorclu]);
      if (b && is.borclular.indexOf(b) === -1) is.borclular.push(b);
      if (cPlaka !== -1) metin(r[cPlaka]).split(/[,;\/\n]|\s-\s/).map(plakaDuzelt).forEach(function (p) { if (p.length >= 5 && is.plakalar.indexOf(p) === -1) is.plakalar.push(p); });
    }
    return s;
  }

  /* ===================== Yanıtları okuma ===================== */

  /* Portal plakayı yıldızlı verebilir ("34***23"): yıldız her harfe uyar */
  function plakaUyar(a, b) {
    a = plakaDuzelt(a); b = plakaDuzelt(b);
    if (!a || !b) return false;
    if (a.length === b.length) { for (var i = 0; i < a.length; i++) if (a[i] !== b[i] && a[i] !== '*' && b[i] !== '*') return false; return true; }
    if (a.indexOf('*') === -1 && b.indexOf('*') === -1) return false;
    var y = a.indexOf('*') !== -1 ? a : b, d = y === a ? b : a;
    return new RegExp('^' + y.replace(/\*+/g, '[A-Z0-9]+') + '$').test(d);
  }
  function adUyar(a, b) {
    var A = harfler(a), B = harfler(b), k = Math.min(A.length, B.length);
    return k > 0 && (A === B || (k >= 8 && A.slice(0, k) === B.slice(0, k)));
  }

  /* UYAP "kayıt yok" sonucunu hata işaretiyle ve metinle bildirir; başka bir hata metniyse hata fırlatır */
  function kayitYokMu(v) {
    if (!v || Array.isArray(v)) return false;
    var s = v.sorguSonucDVO;
    if (s && typeof s === 'object' && !Array.isArray(s) && s.errorCode && Array.isArray(s.params)) {
      var p = metin(s.params.filter(function (x) { return typeof x === 'string'; }).join(' '));
      if (YOK_KALIBI.test(buyuk(p))) return true;
      throw new Error((p || 'UYAP sorguda hata bildirdi') + ' (' + s.errorCode + ')');
    }
    if (!v.hasError) return false;
    var m = typeof s === 'string' ? metin(s) : metin(v.sorguSonucu);
    if (YOK_KALIBI.test(buyuk(m))) return true;
    throw new Error(m || 'UYAP sorguda hata bildirdi');
  }
  function aracListesi(v) {
    if (kayitYokMu(v)) return { liste: [], toplam: 0 };
    var a = v && v.sorguSonucDVO && v.sorguSonucDVO.aracBilgileri, h = a && Array.isArray(a.data) && a.data[0];
    if (h && h.hatakod && String(h.hatakod) !== '0') throw new Error('EGM: ' + (metin(h.hataMesaj) || 'hata ' + h.hatakod));
    if (!a || typeof a.aracSayisi !== 'number') throw new Error('Araç sorgusunun yanıtı tanınmadı');
    var l = (Array.isArray(a.aracList) ? a.aracList : []).filter(function (x) { return x && typeof x === 'object'; });
    if (a.aracSayisi > 0 && !l.length) throw new Error('Araç sorgusu ' + a.aracSayisi + ' araç bildirdi ama listeyi vermedi');
    return { liste: l, toplam: Math.max(a.aracSayisi, l.length) };
  }

  /* Şerhi ekleyen dosya bu dosya mı: evrak sayısında aynı yıl ve sıra ("2030/1234", "2030-001234 İcra") geçiyor mu */
  function buDosyaMi(m, dosyaNo) {
    var p = dosyaNo.split('/');
    return new RegExp('(?:^|\\D)' + p[0] + '\\s*[\\/\\-]\\s*0*' + p[1] + '(?!\\d)').test(metin(m.evrakSayisi) + ' ' + metin(m.ekleyenBirim));
  }

  /*
   * Mahrumiyet yanıtından tek aracın sonucu. "Otopark kaydı yok" ancak UYAP bunu açıkça bildirdiyse YAKALANMADI
   * sayılır; bilgi alınamadıysa (otoparkSorguHatali, hata ya da tanınmayan yanıt) ALINAMADI yazılır.
   */
  function mahrumiyetCoz(v, dosyaNo) {
    var r = { sonuc: 'ALINAMADI', kayit: null, kayitSayisi: 0, serh: '', not: '' };
    var s = v && typeof v === 'object' ? v.sorguSonucDVO : null;
    var m = s && typeof s === 'object' ? s.mahrumiyetBilgileri : null;
    if (m && Array.isArray(m.output)) {
      var y = m.output.filter(function (x) { return x && /YAKALAMA/.test(buyuk(x.takyidatAdi)); });
      y.sort(function (a, b) { return tarihSirasi(b.eklemeTarihi) - tarihSirasi(a.eklemeTarihi); });
      var bizim = y.filter(function (x) { return buDosyaMi(x, dosyaNo); });
      if (bizim.length) { r.serh = 'Bu dosyadan: ' + tarihYaz(bizim[0].eklemeTarihi); r.serhGun = gunSayisi(bizim[0].eklemeTarihi); }
      else if (y.length) r.serh = 'Başka dosyadan: ' + y.slice(0, 3).map(function (x) { return metin(metin(x.ekleyenBirim) + ' ' + metin(x.evrakSayisi)) + ' ' + tarihYaz(x.eklemeTarihi); }).join('; ');
      else r.serh = 'Görünmüyor';
    }
    if (!s || typeof s !== 'object' || v.hasError) { r.not = metin((m && m.hataMesaj) || (typeof s === 'string' ? s : '')) || 'UYAP mahrumiyet sorgusunda hata bildirdi'; return r; }
    if (s.otoparkSorguHatali) { r.not = 'UYAP otopark bilgisini şu anda veremiyor; sonra yeniden sorgulayın'; return r; }
    var l = s.otoparkBilgileri;
    if (!Array.isArray(l)) {
      if ((l === null || l === undefined) && s.otoparkSorguHatali === false) l = [];
      else { r.not = 'Yanıtta otopark bölümü yok'; return r; }
    }
    l = l.filter(function (x) { return x && typeof x === 'object'; });
    if (!l.length) { r.sonuc = 'YAKALANMADI'; return r; }
    l.sort(function (a, b) { return tarihSirasi(b.parkaCekilmeTarihi) - tarihSirasi(a.parkaCekilmeTarihi); });
    var k = l[0], g = gunSayisi(k.parkaCekilmeTarihi);
    r.kayitSayisi = l.length;
    r.kayit = {
      tarih: tarihYaz(k.parkaCekilmeTarihi), giris: tarihYaz(k.veriGirisTarihi), neden: metin(k.parkaCekilmeNedeni), yer: metin(k.yakalandigiYer), il: metin(k.otoparkIl), ilce: metin(k.otoparkIlce),
      ad: metin(k.otoparkAdi), adres: metin(k.otoparkAdres), telefon: metin(k.otoparkTelefon), teslim: metin(k.teslimDurumu)
    };
    r.sonuc = 'YAKALANDI';
    /* Otopark kaydı bu dosyanın yakalama şerhinden eskiyse araç bu talep üzerine yakalanmamıştır */
    if (g !== null && typeof r.serhGun === 'number' && g < r.serhGun) { r.sonuc = 'ESKI'; r.not = 'Otopark kaydı bu dosyanın yakalama şerhinden önceki tarihli'; }
    if (l.length > 1) r.not = metin(r.not + (r.not ? '. ' : '') + 'Araca ait ' + l.length + ' otopark kaydı var; en yenisi yazıldı');
    return r;
  }

  /* Dosyanın tek sonucu: araçlarından en önemlisi */
  function dosyaSonucu(araclar) {
    var sira = ['YAKALANDI', 'ESKI', 'ALINAMADI', 'YAKALANMADI'];
    for (var i = 0; i < sira.length; i++) if (araclar.some(function (a) { return a.sonuc === sira[i]; })) return sira[i];
    return 'ARAC_YOK';
  }

  /* ===================== UYAP bağlantısı ===================== */

  function uyapMi(ad) { return /(^|\.)uyap\.gov\.tr$/.test(String(ad || '').toLowerCase().replace(/\.$/, '')); }
  function pencereler() {
    var l = [];
    if (!belge) return l;
    belge.querySelectorAll('iframe').forEach(function (f) { try { if (f.contentWindow && f.contentWindow.performance) l.push(f.contentWindow); } catch (e) { /* başka kökenli çerçeve */ } });
    l.push(kok);
    return l;
  }
  /* İmza Pro portalı kendi adresi altında bir önekle çağırır; önek portalın kendi isteklerinden okunur. İstek yoksa null */
  function istekOneki() {
    var l = pencereler();
    for (var p = 0; p < l.length; p++) {
      var g;
      try { g = l[p].performance.getEntriesByType('resource'); } catch (e) { continue; }
      for (var i = g.length - 1; i >= 0; i--) {
        var ad = String(g[i].name), m = ad.match(/^(https?:\/\/[^\/]+)(\/(?:[^\/?#]+\/)*)[A-Za-z0-9_]+\.(?:ajx|uyap)(?:[?#]|$)/);
        if (m && m[1] === kok.location.origin && !/ptt_barkod/.test(ad)) return m[2];
      }
    }
    return null;
  }

  function baglantiKur(o) {
    o = o || {};
    var konum = o.konum || kok.location || { hostname: '', host: '' }, dogrudan = uyapMi(konum.hostname);
    var getir = o.fetch || function (u, s) { return kok.fetch(u, s); };
    var simdi = o.simdi || function () { return Date.now(); };
    var bekle = o.bekle || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var aralik = 5000, sonIstek = 0, istekSay = 0, birimler = null, onek = o.taban || null;
    /* Mahrumiyet sorgusu ücretsiz haktan düşüyor mu: null ölçülmedi. Portal bu sorgudan önce ücret denetimi yapmaz; yine de ölçülür */
    var mahrumiyetDusuyor = null;

    function yolOneki() {
      if (onek) return onek;
      if (dogrudan) return '/';
      onek = istekOneki();
      return onek || '/' + konum.host + '/';
    }
    function basliklar(b) {
      var h = { 'Accept': 'application/json, text/plain, */*', 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' };
      if (dogrudan) return h;
      var k = function (v) { return encodeURIComponent(v === undefined || v === null || v === '' ? 'undefined' : v); };
      b = b || {};
      h['X-Dosya-No'] = k(b.dosyaNo); h['X-Birim-Turu2'] = k(b.birimTuru2); h['X-Birim-Id'] = k(b.birimId);
      h['X-Birim-Adi'] = k(b.birimAdi); h['X-Borclu'] = k(b.borclu); h['X-Dosya-Durum'] = k(b.dosyaDurum);
      return h;
    }
    async function tekIstek(uc, govde, baglam) {
      var gecen = simdi() - sonIstek;
      if (sonIstek && gecen < aralik) await bekle(aralik - gecen);
      sonIstek = simdi(); istekSay++;
      var y, ham, v;
      try { y = await getir(yolOneki() + uc, { method: 'POST', credentials: 'include', headers: basliklar(baglam), body: JSON.stringify(govde || {}) }); ham = await y.text(); }
      catch (e) { throw { kod: 'BAGLANTI' }; }
      var ek = String((y.headers && y.headers.get && y.headers.get('Error-Code')) || '').toUpperCase();
      if (ek.indexOf('IMZA_PRO_CONCURRENCY') !== -1) throw { kod: 'MESGUL' };
      if (ek.indexOf('IMZA_PRO_NO_SESSION') !== -1 || y.status === 401) throw { kod: 'OTURUM' };
      if (y.status === 429 || y.status === 403) throw { kod: 'KISIT' };
      if (y.status === 502 || y.status === 503 || y.status === 504) throw { kod: 'BAGLANTI' };
      try { v = JSON.parse(ham); } catch (e) {
        if (/nosessionobject/i.test(ham)) throw { kod: 'OTURUM' };
        if (ENGEL_KALIBI.test(buyuk(duzMetin(ham.slice(0, 20000))))) throw { kod: 'KISIT' };
        if (/zamanl/i.test(ham.slice(0, 200)) && /sorgulama/i.test(ham.slice(0, 200))) throw { kod: 'MESGUL' };
        if (/<html|<!doctype/i.test(ham.slice(0, 400))) throw { kod: 'OTURUM' };
        throw new Error('UYAP anlaşılır yanıt vermedi (durum ' + y.status + ')');
      }
      var kod = v && !Array.isArray(v) && v.errorCode, m = duzMetin(v && !Array.isArray(v) && (v.error || v.message) || '');
      if (m && ENGEL_KALIBI.test(buyuk(m))) throw { kod: 'KISIT' };
      if (kod) {
        if (CAPTCHA_KODLARI.indexOf(kod) !== -1) throw { kod: 'CAPTCHA' };
        if (kod === MESGUL_KODU) throw { kod: 'MESGUL' };
        if (OTURUM_KODLARI.indexOf(kod) !== -1) throw { kod: 'OTURUM' };
        throw new Error((m || 'UYAP hata döndürdü') + ' (' + kod + ')');
      }
      if (!y.ok) throw new Error('UYAP hata durumu döndürdü (' + y.status + ')');
      return v;
    }
    /* Hesap meşgulse ya da bağlantı koptuysa bekleyip en çok iki kez daha dener; sürerse motor durur */
    async function istek(uc, govde, baglam) {
      for (var n = 0; ; n++) {
        try { return await tekIstek(uc, govde, baglam); }
        catch (e) { if (!e || (e.kod !== 'MESGUL' && e.kod !== 'BAGLANTI') || n >= MESGUL_DENEME) throw e; await bekle(MESGUL_BEKLEME_MS * (n + 1)); }
      }
    }

    async function birimBul(daire) {
      if (!birimler) {
        var l = await istek(UCLAR.birimler, { yargiTuru: ICRA.yargiTuru, yargiBirimi: ICRA.birimTuru2, dosyaKapaliMi: false });
        if (!Array.isArray(l)) throw new Error('İcra dairesi listesi alınamadı');
        birimler = l.filter(function (b) { return b && b.birimId; }).map(function (b) { return { ad: metin(b.birimAdi), duz: daireDuzelt(b.birimAdi), birimId: String(b.birimId) }; });
      }
      var aranan = daireDuzelt(daire), tek = function (f) { var u = birimler.filter(f); return u.length === 1 ? u[0] : null; };
      if (!aranan) return null;
      var sozcukler = aranan.split(' ');
      return tek(function (b) { return b.duz === aranan; }) || tek(function (b) { return b.duz === aranan + ' İCRA'; }) || tek(function (b) { return b.duz.indexOf(aranan + ' ') === 0; }) ||
        /* "Adana 1. İcra" ile "Adana 1. Genel İcra" gibi ad farkları: sözcükleri sırasıyla içeren tek daire */
        tek(function (b) { var i = 0; b.duz.split(' ').forEach(function (s) { if (s === sozcukler[i]) i++; }); return i === sozcukler.length; });
    }

    async function dosyaBul(is) {
      var birim = await birimBul(is.daire);
      if (!birim) return { sonuc: 'ELLE', not: 'İcra dairesi UYAP\'taki daire listesinde bulunamadı ya da adı birden çok daireye uyuyor' };
      var p = is.dosyaNo.split('/');
      var baglam = { dosyaNo: is.dosyaNo, birimTuru2: ICRA.birimTuru2, birimId: birim.birimId, birimAdi: birim.ad, dosyaDurum: 'Açık' };
      var ara = async function (durumKod) {
        var r = await istek(UCLAR.ara, { dosyaDurumKod: durumKod, pageSize: 500, pageNumber: 1, dosyaYil: p[0], dosyaSira: p[1], birimId: birim.birimId, birimTuru2: ICRA.birimTuru2, birimTuru3: ICRA.birimTuru3 }, baglam);
        var l = (Array.isArray(r) && Array.isArray(r[0]) ? r[0] : []).filter(function (d) { return d && metin(d.dosyaNo) === is.dosyaNo; });
        return l.length > 1 ? l.filter(function (d) { return d.dosyaTurKod === ICRA.icraDosyasiTurKod; }) : l;
      };
      var uyan = await ara(0);
      if (!uyan.length) {
        var kapali = await ara(1);
        return kapali.length ? { sonuc: 'KAPALI', not: metin(kapali[0].dosyaDurum) } : { sonuc: 'BULUNAMADI', not: 'Dosya bu avukatın UYAP hesabında görünmüyor' };
      }
      if (uyan.length > 1) return { sonuc: 'ELLE', not: 'Aynı numarayla birden çok dosya çıktı' };
      return { dosya: Object.assign(baglam, { dosyaId: uyan[0].dosyaId, dosyaDurum: metin(uyan[0].dosyaDurum) || 'Açık' }) };
    }
    /* Kalan ücretsiz hak; okunamazsa null. Okunamayan sayaçla sorgu yapılmaz: ücretli sorgu başlayabilir */
    async function kalanHak(dosya) {
      var b = await istek(UCLAR.bakiye, { dosyaId: dosya.dosyaId }, dosya);
      return b && typeof b.sorguKalanIslemSayisi === 'number' ? b.sorguKalanIslemSayisi : null;
    }

    /* Tek dosya: { sonuc, araclar: [...], not } */
    async function sorgula(is, ayar) {
      var b = await dosyaBul(is);
      if (!b.dosya) return { sonuc: b.sonuc, araclar: [], not: b.not };
      var dosya = b.dosya, notlar = [], araclar = [], eksik = '';
      var l = await istek(UCLAR.borclular, { dosyaId: dosya.dosyaId }, dosya);
      if (!Array.isArray(l)) throw new Error('Borçlu listesi alınamadı');
      var borclular = l.filter(Boolean).map(function (t) {
        var k = t.kisiTumDVO || {}, ku = t.kurumDVO;
        return ku ? { id: t.kisiKurumId, ad: metin(ku.kurumAdi), taraf: metin(ku.kurumAdi) + (ku.vergiNo ? ' - ' + ku.vergiNo : '') }
          : { id: t.kisiKurumId, ad: metin(metin(k.adi) + ' ' + metin(k.soyadi)), taraf: metin(metin(k.adi) + ' ' + metin(k.soyadi)) + (k.tcKimlikNo ? ' - ' + k.tcKimlikNo : '') };
      });
      if (!borclular.length) return { sonuc: 'ELLE', araclar: [], not: 'Dosyada borçlu görünmüyor' };
      if (is.borclular.length && borclular.length > 1) {
        var secilen = borclular.filter(function (x) { return is.borclular.some(function (a) { return adUyar(a, x.ad); }); });
        if (secilen.length) borclular = secilen; else notlar.push('Listedeki borçlu adı dosyadakilerle eşleşmedi, bütün borçlulara bakıldı');
      }
      var hak = await kalanHak(dosya);
      if (hak === null) throw new Error('Kalan ücretsiz sorgu hakkı okunamadı; ücret çıkmaması için sorgu yapılmadı');

      for (var i = 0; i < borclular.length; i++) {
        var x = borclular[i], baglam = Object.assign({}, dosya, { borclu: x.taraf });
        if (hak < 1) { eksik = 'HAK'; notlar.push((araclar.length || i ? (borclular.length - i) + ' borçluya bakılamadı: ' : '') + 'dosyanın bugünkü ücretsiz sorgu hakkı bitmiş, ücretli sorgu yapılmadı'); break; }
        hak--;
        var a = aracListesi(await istek(UCLAR.arac, { dosyaId: dosya.dosyaId, kisiKurumId: x.id, pageIndex: 0 }, baglam));
        var liste = a.liste;
        if (is.plakalar.length && liste.length) {
          var uyan = liste.filter(function (c) { return is.plakalar.some(function (p) { return plakaUyar(p, c.plaka); }); });
          if (uyan.length) liste = uyan; else notlar.push('Listedeki plaka ' + x.ad + ' üzerindeki araçlarda görünmüyor, bütün araçlarına bakıldı');
        }
        var bakilan = liste.slice(0, ayar.enCokArac);
        if (bakilan.length < liste.length || a.toplam > a.liste.length) { notlar.push(x.ad + ' üzerinde ' + a.toplam + ' araç var, ' + bakilan.length + ' tanesine bakıldı; kalanı elle bakın'); eksik = eksik || 'ALINAMADI'; }
        for (var j = 0; j < bakilan.length; j++) {
          var c = bakilan[j], r;
          var kayit = { borclu: x.ad, plaka: metin(c.plaka), arac: [c.marka, c.model, c.ticariAd].map(metin).filter(Boolean).join(' ') };
          if (mahrumiyetDusuyor !== false && hak < 1) { r = { sonuc: 'ALINAMADI', kayit: null, serh: '', not: 'Ücretsiz sorgu hakkı yetmedi, ücretli sorgu yapılmadı' }; }
          else if (!metin(c.plakaSifreli)) r = { sonuc: 'ALINAMADI', kayit: null, serh: '', not: 'Araç kaydında sorgu için gereken bilgi yok' };
          else {
            try {
              var once = mahrumiyetDusuyor === null ? await kalanHak(dosya) : null;
              r = mahrumiyetCoz(await istek(UCLAR.mahrumiyet, { plaka: c.plakaSifreli, dosyaId: dosya.dosyaId, kisiKurumId: x.id }, baglam), is.dosyaNo);
              if (once !== null) { var sonra = await kalanHak(dosya); if (sonra !== null) { mahrumiyetDusuyor = sonra < once; hak = sonra; } }
              else if (mahrumiyetDusuyor) hak--;
            } catch (e) {
              if (e && e.kod) throw e;
              r = { sonuc: 'ALINAMADI', kayit: null, serh: '', not: metin(e && e.message) };
            }
          }
          araclar.push(Object.assign(kayit, { sonuc: r.sonuc, kayit: r.kayit, serh: r.serh, not: r.not }));
        }
      }
      var sonuc = dosyaSonucu(araclar);
      /* Bakılmamış borçlu ya da araç varken dosyaya "yakalanmadı" denmez */
      if (eksik && (sonuc === 'YAKALANMADI' || sonuc === 'ARAC_YOK')) sonuc = eksik;
      return { sonuc: sonuc, araclar: araclar, not: notlar.join('. ') };
    }
    return { sorgula: sorgula, aralikAyarla: function (ms) { aralik = ms; }, istekSayisi: function () { return istekSay; }, mahrumiyetDusuyor: function () { return mahrumiyetDusuyor; }, dogrudan: dogrudan };
  }

  /* ===================== Motor ===================== */

  var VARSAYILAN = { aralikSn: 5, enCokDosya: 50, enCokArac: 10, yakalananAtla: true };
  var SINIR = { aralikSn: [3, 60], enCokDosya: [1, 300], enCokArac: [1, 50] };
  var NEDEN = {
    BITTI: 'Liste bitti.', DURAKLATILDI: 'Duraklatıldı.', SINIR: 'Bu seferlik dosya sınırı doldu. Devam için "Başlat"a basın.',
    OTURUM: 'UYAP oturumu kapanmış. Yeniden giriş yapıp yer imine tıklayın, aynı Excel\'i seçip "Başlat"a basın; kaldığı yerden sürer.',
    CAPTCHA: 'UYAP güvenlik doğrulaması istiyor. Doğrulamayı UYAP ekranında kendiniz yapın, sonra "Başlat"a basın.',
    KISIT: 'UYAP isteği reddetti ya da erişimi kısıtladı. Bugün yeniden başlatmayın; UYAP ekranındaki uyarıyı okuyun.',
    MESGUL: 'Aynı hesapla başka bir sorgu çalışıyor. O bitince "Başlat"a basın.',
    BAGLANTI: 'UYAP yanıt vermiyor. Biraz sonra "Başlat"a basın; sorgulanamayan dosyaya sonuç yazılmadı.',
    HATA: 'Art arda 3 dosyada hata oldu. Notlarına bakmadan sürdürmeyin.',
    KAYIT: 'Sonuç tarayıcıya kaydedilemedi, araç durdu. "Excel\'i indir" ile eldeki sonucu alın.'
  };
  function ayarDuzelt(a) {
    var s = {};
    Object.keys(SINIR).forEach(function (k) {
      var n = a && metin(a[k]) !== '' ? Number(String(a[k]).replace(',', '.')) : NaN;
      s[k] = isFinite(n) ? Math.round(Math.min(SINIR[k][1], Math.max(SINIR[k][0], n))) : VARSAYILAN[k];
    });
    s.yakalananAtla = a && a.yakalananAtla !== undefined ? !!a.yakalananAtla : VARSAYILAN.yakalananAtla;
    return s;
  }

  /* o: { baglanti, ayar, kayitlar, kaydet(kayitlar), bildir(), simdi() }. kayitlar: dosya anahtarı -> sonuç */
  function motorKur(o) {
    var B = o.baglanti, simdi = o.simdi || function () { return Date.now(); }, bildir = o.bildir || function () {};
    var kayitlar = o.kayitlar || {}, ayar = ayarDuzelt(o.ayar), isler = [], calisiyor = false, dur = false, simdiki = null, neden = '', nedenKod = '';
    B.aralikAyarla(ayar.aralikSn * 1000);

    function gerekli(is) {
      var k = kayitlar[is.anahtar];
      if (!k || GECICI.indexOf(k.sonuc) !== -1) return true;
      if (ayar.yakalananAtla && k.sonuc === 'YAKALANDI') return false;
      /* Aynı gün alınmış kesin sonuç yinelenmez; ertesi gün liste yeniden sorgulanabilir */
      return gunYaz(k.an) !== gunYaz(simdi());
    }
    function bitir(kod, ek) { nedenKod = kod; neden = NEDEN[kod] + (ek ? ' ' + ek : ''); }

    async function baslat() {
      if (calisiyor || !isler.length) return;
      calisiyor = true; dur = false; neden = ''; nedenKod = '';
      var sira = isler.filter(gerekli), ardArda = 0, biten = 0;
      bitir('BITTI');
      try {
        for (var i = 0; i < sira.length; i++) {
          if (dur) { bitir('DURAKLATILDI'); break; }
          if (biten >= ayar.enCokDosya) { bitir('SINIR'); break; }
          simdiki = sira[i]; bildir();
          var r;
          try { r = await B.sorgula(simdiki, ayar); ardArda = 0; }
          catch (e) {
            if (e && e.kod) { bitir(NEDEN[e.kod] ? e.kod : 'BAGLANTI'); break; }
            r = { sonuc: 'HATA', araclar: [], not: metin(e && e.message) || 'Bilinmeyen hata' }; ardArda++;
          }
          kayitlar[simdiki.anahtar] = { daire: simdiki.daire, dosyaNo: simdiki.dosyaNo, sonuc: r.sonuc, araclar: r.araclar, not: r.not, an: simdi() };
          biten++;
          if (o.kaydet) { try { o.kaydet(kayitlar); } catch (e) { bitir('KAYIT'); break; } }
          if (ardArda >= 3) { bitir('HATA'); break; }
        }
      } finally { calisiyor = false; simdiki = null; bildir(); }
    }

    function durum() {
      var s = { toplam: isler.length, bekleyen: 0, calisiyor: calisiyor, duruyor: calisiyor && dur, simdiki: simdiki, neden: neden, nedenKod: nedenKod, sayim: {} };
      isler.forEach(function (is) { var k = kayitlar[is.anahtar], a = k ? k.sonuc : 'BEKLIYOR'; s.sayim[a] = (s.sayim[a] || 0) + 1; if (gerekli(is)) s.bekleyen++; });
      return s;
    }

    function sayfalar() {
      var bas = ['Sıra', 'İcra Dairesi', 'Dosya No', 'Borçlu', 'Plaka', 'Araç', 'Sonuç', 'Parka Çekilme Tarihi', 'Parka Çekilme Nedeni', 'Yakalandığı Yer', 'Otopark İl', 'Otopark İlçe', 'Otopark Adı', 'Otopark Adresi', 'Otopark Telefonu', 'Teslim Durumu', 'Veri Giriş Tarihi', 'Yakalama Şerhi (EGM)', 'Sorgu Zamanı', 'Not'];
      var gen = [6, 32, 14, 30, 13, 28, 32, 18, 26, 24, 14, 16, 30, 40, 17, 18, 18, 38, 17, 60];
      var tum = [], yakalanan = [];
      isler.forEach(function (is) {
        var k = kayitlar[is.anahtar], l = k && k.araclar && k.araclar.length ? k.araclar : [null];
        l.forEach(function (a) {
          var p = (a && a.kayit) || {}, kod = a ? a.sonuc : k ? k.sonuc : 'BEKLIYOR';
          /* Dosya notu her araç satırına yazılır: satır tek başına süzülünce de eksik bakılan dosya belli olsun */
          var satir = [is.daire, is.dosyaNo, a ? a.borclu : is.borclular.join(', '), a ? a.plaka : is.plakalar.join(', '), a ? a.arac : '', SONUC[kod], p.tarih || '', p.neden || '', p.yer || '', p.il || '', p.ilce || '', p.ad || '', p.adres || '', p.telefon || '', p.teslim || '', p.giris || '',
            a ? a.serh || '' : '', k ? zamanYaz(k.an) : '', [a && a.not, k && k.not].filter(Boolean).join('. ')];
          tum.push([tum.length + 1].concat(satir));
          if (kod === 'YAKALANDI' || kod === 'ESKI') yakalanan.push([yakalanan.length + 1].concat(satir));
        });
      });
      var s = durum().sayim, ozet = [['Sonuç', 'Dosya Sayısı']];
      Object.keys(SONUC).forEach(function (k) { if (s[k]) ozet.push([SONUC[k], s[k]]); });
      ozet.push(['TOPLAM', isler.length]);
      var sayfa = function (ad, r) { return { ad: ad, satirlar: [bas].concat(r), baslikSatirlari: [0], genislikler: gen, dondur: true, filtre: true }; };
      return [sayfa('Yakalananlar', yakalanan), sayfa('Tüm Dosyalar', tum), { ad: 'Özet', satirlar: ozet, baslikSatirlari: [0], genislikler: [38, 14] }];
    }

    return {
      yukle: function (l) { if (calisiyor) return false; isler = l; neden = ''; nedenKod = ''; return true; },
      baslat: baslat, duraklat: function () { dur = true; bildir(); }, durum: durum, sayfalar: sayfalar,
      ayarla: function (a) { ayar = ayarDuzelt(Object.assign({}, ayar, a)); B.aralikAyarla(ayar.aralikSn * 1000); return ayar; }, ayar: function () { return ayar; },
      temizle: function () { if (calisiyor) return false; Object.keys(kayitlar).forEach(function (k) { delete kayitlar[k]; }); neden = ''; if (o.kaydet) o.kaydet(kayitlar); return true; },
      isler: function () { return isler; }, kayit: function (is) { return kayitlar[is.anahtar]; }, kayitSayisi: function () { return Object.keys(kayitlar).length; }
    };
  }

  /* ===================== Panel ===================== */

  var STIL = '.ays-yuzen{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;flex-direction:column;align-items:flex-start;gap:8px;max-width:calc(100vw - 32px)}' +
    '.ays-yuzen.ays-kapali>.ays{display:none}' +
    '.ays{box-sizing:border-box;width:500px;max-width:100%;max-height:calc(100vh - 90px);overflow:auto;background:#fff;color:#1c2433;border:1px solid #dce2ea;border-radius:10px;padding:16px 18px;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;text-align:left;box-shadow:0 8px 30px rgba(20,30,50,.25)}' +
    '.ays *{box-sizing:border-box}.ays h2{font-size:17px;margin:0 0 4px;color:#1c2433}.ays p{margin:8px 0 0}.ays .ays-soluk{color:#5a6578;font-size:13px}' +
    '.ays label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0 0;font-weight:400}.ays label.ays-kutu{justify-content:flex-start}.ays label.ays-dosya{display:block;font-weight:600}.ays label.ays-dosya input{display:block;margin-top:4px;font:inherit;font-weight:400;max-width:100%}' +
    '.ays input[type=number]{font:inherit;width:84px;padding:5px 8px;border:1px solid #c3ccd8;border-radius:6px;background:#fff;color:#1c2433}' +
    '.ays input[type=checkbox]{width:16px;height:16px;margin:0;flex:none}' +
    '.ays button,.ays-ac{font:600 14px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;cursor:pointer}' +
    '.ays button{border-radius:7px;border:1px solid #c3ccd8;background:#fff;color:#1c2433;padding:8px 11px;font-weight:400}.ays button.ays-ana{background:#1f5f7a;border-color:#1f5f7a;color:#fff;font-weight:600}.ays button:disabled{opacity:.45;cursor:default}' +
    '.ays-ac{background:#1f5f7a;color:#fff;border:0;border-radius:22px;padding:12px 18px;box-shadow:0 4px 14px rgba(20,30,50,.3)}' +
    '.ays button:focus-visible,.ays input:focus-visible,.ays-ac:focus-visible{outline:3px solid #9ccbdd;outline-offset:1px}' +
    '.ays-dugmeler{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.ays-cubuk{height:8px;border-radius:4px;background:#e6eef2;margin-top:14px;overflow:hidden}.ays-cubuk div{height:100%;width:0;background:#1d7246}' +
    '.ays-neden{font-weight:600}.ays .ays-hata{color:#b3261e}.ays table{border-collapse:collapse;width:100%;font-size:13px;margin-top:10px}.ays th,.ays td{text-align:left;padding:5px 6px;border:0;border-bottom:1px solid #edf0f4;vertical-align:top;color:#1c2433}.ays .ays-var td{background:#e8f5ec;font-weight:600}';
  var DEPO = 'aracYakalamaSorgu.kayit', DEPO_AYAR = 'aracYakalamaSorgu.ayar';

  function el(ad, oz, cocuk) {
    var e = belge.createElement(ad);
    Object.keys(oz || {}).forEach(function (k) { if (k === 'metin') e.textContent = oz[k]; else if (k === 'sinif') e.className = oz[k]; else if (k in e) e[k] = oz[k]; else e.setAttribute(k, oz[k]); });
    (cocuk || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? belge.createTextNode(c) : c); });
    return e;
  }
  function depoOku(k) { try { return JSON.parse(kok.localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  /* Listeyi oku: en çok dosya veren sayfa alınır */
  async function listeOku(bayt, ad) {
    var sayfalar = await ic.ExcelOkuyucu.oku(bayt, ad), en = null;
    sayfalar.forEach(function (s) { var x = isleriCikar(s.satirlar); x.sayfa = s.ad; if (!en || x.isler.length > en.isler.length) en = x; });
    return en || { isler: [], hata: 'Excel boş.' };
  }

  function panelKur(baglanti) {
    var g = {}, listeAdi = 'Liste';
    var motor = motorKur({
      baglanti: baglanti, kayitlar: depoOku(DEPO) || {}, ayar: depoOku(DEPO_AYAR) || {}, bildir: function () { ciz(); },
      kaydet: function (k) { kok.localStorage.setItem(DEPO, JSON.stringify(k)); }
    });
    belge.head.appendChild(el('style', { metin: STIL }));
    g.dosya = el('input', { type: 'file', accept: '.xlsx,.xlsm,.csv' });
    g.liste = el('p', { role: 'status' });
    g.aralik = el('input', { type: 'number', min: 3, max: 60 }); g.dosyaSay = el('input', { type: 'number', min: 1, max: 300 }); g.arac = el('input', { type: 'number', min: 1, max: 50 });
    g.atla = el('input', { type: 'checkbox' });
    g.baslat = el('button', { type: 'button', sinif: 'ays-ana', metin: 'Başlat' }); g.duraklat = el('button', { type: 'button', metin: 'Duraklat' });
    g.indir = el('button', { type: 'button', metin: 'Excel\'i indir' }); g.temizle = el('button', { type: 'button', metin: 'Kayıtları sil' });
    g.cubuk = el('div'); g.sayilar = el('p', { sinif: 'ays-soluk' }); g.neden = el('p', { sinif: 'ays-neden', role: 'status' }); g.tablo = el('table');
    var govde = el('div', { sinif: 'ays' }, [
      el('h2', { metin: 'Araç Yakalama Sorgu · ' + SURUM }),
      el('div', { sinif: 'ays-soluk', metin: 'Çalışılan yer: ' + (baglanti.dogrudan ? 'UYAP Avukat Portal (doğrudan)' : 'İmza Pro üzerinden') + '. Yalnız sorgular.' }),
      el('label', { sinif: 'ays-dosya' }, ['Yakalama talebi gönderilmiş dosyaların Excel\'i', g.dosya]), g.liste,
      el('label', {}, ['İstekler arası bekleme (saniye)', g.aralik]), el('label', {}, ['Bu seferde en çok dosya', g.dosyaSay]), el('label', {}, ['Borçlu başına en çok araç', g.arac]),
      el('label', { sinif: 'ays-kutu' }, [g.atla, 'Daha önce yakalandığı görülen dosyaları yeniden sorgulama']),
      el('div', { sinif: 'ays-cubuk' }, [g.cubuk]), g.sayilar, g.neden,
      el('div', { sinif: 'ays-dugmeler' }, [g.baslat, g.duraklat, g.indir, g.temizle]), g.tablo
    ]);
    g.ac = el('button', { type: 'button', sinif: 'ays-ac', metin: 'Araç Yakalama' });
    g.kutu = el('div', { sinif: 'ays-yuzen' }, [govde, g.ac]);
    g.ac.addEventListener('click', function () { g.kutu.classList.toggle('ays-kapali'); });
    belge.body.appendChild(g.kutu);

    function ayarYaz() {
      motor.ayarla({ aralikSn: g.aralik.value, enCokDosya: g.dosyaSay.value, enCokArac: g.arac.value, yakalananAtla: g.atla.checked });
      try { kok.localStorage.setItem(DEPO_AYAR, JSON.stringify(motor.ayar())); } catch (e) { /* ayar kaydedilemezse bu oturumda geçerli kalır */ }
      ayarGoster(); ciz();
    }
    function ayarGoster() { var a = motor.ayar(); g.aralik.value = a.aralikSn; g.dosyaSay.value = a.enCokDosya; g.arac.value = a.enCokArac; g.atla.checked = a.yakalananAtla; }
    [g.aralik, g.dosyaSay, g.arac, g.atla].forEach(function (x) { x.addEventListener('change', ayarYaz); });
    g.dosya.addEventListener('change', async function () {
      var f = g.dosya.files[0];
      if (!f) return;
      try {
        var c = await listeOku(await f.arrayBuffer(), f.name);
        if (!c.isler.length) { listeYaz((c.hata || 'Listeden dosya alınamadı.') + (c.talepsiz ? ' "' + c.talepSutunu + '" sütunu ' + c.talepsiz + ' satırda boş ya da HAYIR.' : ''), true); return; }
        listeAdi = f.name.replace(/\.[^.]+$/, '');
        motor.yukle(c.isler);
        listeYaz(c.isler.length + ' dosya alındı ("' + c.sayfa + '" sayfası).' + (c.talepSutunu ? ' "' + c.talepSutunu + '" sütununa göre yakalama talebi olmayan ' + c.talepsiz + ' satır alınmadı.' : ' Listede yakalama talebi sütunu yok: bütün dosyalar sorgulanır.') +
          (c.dairesiz ? ' İcra dairesi yazmayan ' + c.dairesiz + ' satır alınmadı.' : '') + (c.numarasiz ? ' Dosya numarası okunamayan ' + c.numarasiz + ' satır alınmadı.' : ''));
      } catch (e) { listeYaz(metin(e && e.message) || 'Dosya okunamadı.', true); }
      g.dosya.value = ''; ciz();
    });
    function listeYaz(m, hata) { g.liste.textContent = m; g.liste.className = hata ? 'ays-hata' : ''; }
    g.baslat.addEventListener('click', function () { motor.baslat(); ciz(); });
    g.duraklat.addEventListener('click', function () { motor.duraklat(); });
    g.temizle.addEventListener('click', function () { if (kok.confirm('Bu tarayıcıdaki bütün araç yakalama sonuçları silinsin mi? İndirdiğiniz Excel\'ler durur.')) { motor.temizle(); ciz(); } });
    g.indir.addEventListener('click', async function () {
      var b = await ic.ExcelYazici.olustur(motor.sayfalar(), {}), u = URL.createObjectURL(b), a = el('a', { href: u, download: listeAdi + ' - Araç Yakalama ' + gunYaz(Date.now()) + '.xlsx' });
      belge.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
    });
    /* Çalışırken sekme kapatılırsa tarayıcı sorsun */
    kok.addEventListener('beforeunload', function (e) { if (motor.durum().calisiyor) { e.preventDefault(); e.returnValue = ''; } });

    function ciz() {
      var s = motor.durum(), y = s.sayim;
      g.cubuk.style.width = (s.toplam ? Math.round((s.toplam - s.bekleyen) / s.toplam * 100) : 0) + '%';
      g.sayilar.textContent = s.toplam ? Object.keys(SONUC).filter(function (k) { return y[k]; }).map(function (k) { return SONUC[k].toLocaleLowerCase('tr') + ' ' + y[k]; }).join(' · ') + ' · sorgulanacak ' + s.bekleyen : '';
      g.neden.textContent = s.duruyor ? 'Duruyor; başlanan dosya bitiyor.' : s.calisiyor ? (s.simdiki ? s.simdiki.daire + ' ' + s.simdiki.dosyaNo + ' sorgulanıyor.' : '') : s.neden;
      g.neden.className = 'ays-neden' + (!s.calisiyor && s.nedenKod && ['BITTI', 'DURAKLATILDI', 'SINIR'].indexOf(s.nedenKod) === -1 ? ' ays-hata' : '');
      g.baslat.disabled = s.calisiyor || !s.bekleyen; g.duraklat.disabled = !s.calisiyor || s.duruyor;
      g.indir.disabled = !s.toplam; g.temizle.disabled = s.calisiyor || !motor.kayitSayisi(); g.dosya.disabled = s.calisiyor;
      g.ac.textContent = 'Araç Yakalama' + (s.calisiyor ? ' · çalışıyor' : '');
      g.tablo.textContent = '';
      var son = motor.isler().filter(function (is) { return motor.kayit(is); }).sort(function (a, b) { return motor.kayit(b).an - motor.kayit(a).an; });
      /* Yakalananlar her zaman üstte */
      son = son.filter(function (is) { return motor.kayit(is).sonuc === 'YAKALANDI'; }).slice(0, 10).concat(son.filter(function (is) { return motor.kayit(is).sonuc !== 'YAKALANDI'; }).slice(0, 5));
      if (!son.length) return;
      g.tablo.appendChild(el('thead', {}, [el('tr', {}, ['Dosya', 'Sonuç', 'Ayrıntı'].map(function (b) { return el('th', { metin: b, scope: 'col' }); }))]));
      g.tablo.appendChild(el('tbody', {}, son.map(function (is) {
        var k = motor.kayit(is), v = k.araclar.filter(function (a) { return a.kayit; }).map(function (a) { return a.plaka + ', ' + a.kayit.tarih + ', ' + [a.kayit.ad, a.kayit.ilce, a.kayit.il].filter(Boolean).join(' '); });
        return el('tr', { sinif: k.sonuc === 'YAKALANDI' ? 'ays-var' : '' }, [el('td', { metin: is.dosyaNo }), el('td', { metin: SONUC[k.sonuc] }), el('td', { metin: v.join(' / ') || k.not || (k.araclar.length ? k.araclar.length + ' araca bakıldı' : '') })]);
      })));
    }
    ayarGoster(); ciz();
    return function () { g.kutu.classList.remove('ays-kapali'); };
  }

  /* ===================== Başlangıç ===================== */

  var disari = {
    surum: SURUM, panel: function () {},
    _ic: { isleriCikar: isleriCikar, noCoz: noCoz, plakaUyar: plakaUyar, mahrumiyetCoz: mahrumiyetCoz, dosyaSonucu: dosyaSonucu, aracListesi: aracListesi, baglantiKur: baglantiKur, motorKur: motorKur, ayarDuzelt: ayarDuzelt, uyapMi: uyapMi, listeOku: listeOku, excel: ic, panelKur: TEST ? panelKur : null, SONUC: SONUC }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = disari;
  if (TEST) { kok.AracYakalamaSorgu = disari; return; }

  /* Araç listedeki daire, dosya numarası bilgisini açık sayfanın adresine gönderir; tanınmayan sayfada önce sorar */
  if (!uyapMi(kok.location.hostname) && !istekOneki() && !kok.confirm('Araç Yakalama Sorgu\n\nBu sayfada (' + kok.location.host + ') UYAP Avukat Portal isteği görülmedi. Araç burada çalışırsa listedeki dosya bilgileri bu adrese gönderilir.\n\n' +
    'Burası büronun İmza Pro adresiyse ve UYAP ana sayfası açıksa Tamam\'a, değilse İptal\'e basın.')) return;
  if (uyapMi(kok.location.hostname) && /^\/giris(?:[\/?#]|$)/.test(kok.location.pathname)) { kok.alert('Önce UYAP\'a giriş yapın, ana sayfa açılınca yer imine yeniden tıklayın.'); return; }
  kok.AracYakalamaSorgu = disari;
  disari.panel = panelKur(baglantiKur());
})();
