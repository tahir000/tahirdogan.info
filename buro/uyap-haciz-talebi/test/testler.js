/*
 * UYAP Haciz Talebi (site sürümü) testleri
 *
 * Bu dosya elle düzenlenmez. Eklentinin node testleri, siteden yüklenen bot.js'e karşı tarayıcıda çalıştırılır; ardından
 * site kabuğu (kayıt deposu, değiştirilmemiş fetch, sayfa tanıma) sınanır. UYAP'a bağlanmaz: gönderim kodu sahte
 * portala karşı çalışır. Bütün adlar, numaralar ve plakalar uydurmadır.
 */
(function () {
  'use strict';
  const ozet = document.getElementById('ozet'), liste = document.getElementById('sonuc');

  
  /* ===== test/sahte-portal.js (eklenti 0.1.4, değiştirilmeden) ===== */
/*
 * UYAP Haciz Talebi: sahte portal
 *
 * Gerçek bağlantının (baglanti.js) attığı isteklere, portalın ön yüz kodundan ve gerçek evraktan bilinen biçimlerle
 * yanıt verir. Node testleri ve tarayıcıdaki deneme sayfası kullanır; UYAP'a bağlanmaz. Bütün adlar, numaralar, plakalar
 * uydurmadır.
 */
(function (kok) {
  'use strict';
  const ONEK = '/sahte:3000/';
  const DAIRE = 'Örnekköy Abonelik Sözleşmeleri İcra Dairesi';

  function iki(n) { return ('0' + n).slice(-2); }
  function xmlKacis(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function json(v, durum) { return new Response(JSON.stringify(v), { status: durum || 200, headers: { 'Content-Type': 'application/json' } }); }

  /*
   * o: { simdi(), dosyalar: { 'yıl/sıra': {...} }, once(uc, govde, dosya) -> Response | undefined, imzaOmru, sifreDosyaya }
   *   imzaOmru (ms): 29.12.2026'da gerçek kullanımda görülen imza reddi. İlk gönderim ve bir öncekinden bu süreden daha
   *     sonra giden gönderim geri çevrilir.
   *   sifreDosyaya: şifreli plaka yalnız alındığı aramanın dosya kimliğiyle geçer (gerçekte öyle mi bilinmiyor).
   */
  function olustur(o) {
    const s = { istekler: [], gonderimler: [], dosyalar: o.dosyalar };
    let sonImza = 0, arama = 0, acik = null;   /* acik: son aramanın dosyası. Portal her aramada yeni kimlik verir, eskisi geçmez */
    const yaz = kok.ExcelYazici.zipYaz;
    const bugun = function () { const d = new Date(o.simdi()); return iki(d.getDate()) + '/' + iki(d.getMonth() + 1) + '/' + d.getFullYear(); };
    const bul = function (id) { return acik && acik.id === id ? Object.assign(s.dosyalar[acik.no], { no: acik.no }) : null; };

    const borcluBul = function (d, id) { return d.borclular.filter(function (b) { return String(b.id) === String(id); })[0] || d.borclular[0]; };
    /*
     * Gerçek talep evrakının kalıbı: şablon + değerler <data> bölümünde. Portal yeni hazırladığı talebi düz XML verir
     * (evrakZip dışında), dosyadaki imzalı evrakı zip verir.
     */
    async function talepUdf(d, talepler, borcluId, zip) {
      const b = borcluBul(d, borcluId);
      const satir = talepler.map(function (t, i) {
        return (i + 1) + '-' + (t.plaka ? String(t.plaka).replace('SIFRELI:', '').split('@')[0] + ' plakalı araca HACİZ konulmasını'
          : t.il + ' ilindeki, ' + t.ilce + ' ilçesindeki, ' + t.mahalle + ' mahalle/köyündeki, ' + (t.ada ? t.ada + ' numarali adadaki, ' : '') + t.parsel + ' numaralı parsele,  haciz konulmasını');
      }).join(',\n') + ' talep ederim. ';
      const x = '<?xml version="1.0" encoding="UTF-8" ?> \n\n<template format_id="1.8" >\n<content><![CDATA[T.C. il_Ilce ilgiliIcraMudurlugu\'NE dosyaNo borcluBilgisi talepAciklama]]></content><elements ></elements><data><tarih>' + bugun() + '</tarih><il_Ilce>ÖRNEKİL</il_Ilce>' +
        '<ilgiliIcraMudurlugu>' + xmlKacis(DAIRE) + '</ilgiliIcraMudurlugu><dosyaNo>' + (d.evrakNo || d.no) + ' ESAS</dosyaNo><borcluBilgisi>' + xmlKacis(b.ad) + ', ' + (b.no || '10000000146') + ', ÖRNEK oğlu/kızı, 01/01/1980 doğum tarihli;</borcluBilgisi><talepAciklama>' + xmlKacis(satir) + '</talepAciklama><tarih></tarih></data></template>';
      const bayt = new TextEncoder().encode(d.evrakYarim ? x.slice(0, -40) : x);
      return new Response(zip ? await yaz([['content.xml', bayt]], true) : bayt);
    }

    async function cevapla(uc, g, url) {
      const d = g.dosyaId ? bul(g.dosyaId) : null;
      const ozel = o.once && await o.once(uc, g, d, s);
      if (ozel) return ozel;
      if (g.dosyaId && !d) return json({ errorCode: 'SAHTE-1', error: 'Dosya kimliği geçersiz' });
      if (uc === 'avukat_mahkemeleri_sorgula.ajx') return json([{ birimAdi: DAIRE, birimId: 77 }, { birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: 5 }]);
      if (uc === 'search_phrase_detayli.ajx') {
        const no = g.dosyaYil + '/' + g.dosyaSira, x = s.dosyalar[no];
        acik = x ? { no: no, id: 'id-' + no + '-' + (++arama) } : null;
        return json([x && !!x.kapali === (g.dosyaDurumKod === 1) ? [{ dosyaNo: no, dosyaId: acik.id, dosyaTurKod: x.turKod || 35, dosyaDurum: x.kapali ? 'Kapalı (İnfaz)' : 'Açık' }] : [], 1]);
      }
      if (uc === 'dosya_borclu_list.ajx') return json(d.borclular.map(function (b) { return b.kurum ? { kisiKurumId: b.id, turu: 1, kurumDVO: { kurumAdi: b.ad, vergiNo: '1234567890' } } : { kisiKurumId: b.id, turu: 0, kisiTumDVO: { adi: b.ad.split(' ').slice(0, -1).join(' '), soyadi: b.ad.split(' ').slice(-1)[0], tcKimlikNo: b.no || '10000000146' } }; }));
      if (uc === 'getTakibiKesinlesenBorcluListesi_brd.ajx') return json((d.kesin || []).map(function (id) { return { kisiKurumId: id }; }));
      if (uc === 'dosya_icra_kesinlesme_bilgileri_brd.ajx') return json({ basarilimi: !!d.tekKesin });
      if (uc === 'list_dosya_evraklar.ajx') return json({ pageTotal: 1, tumEvraklar: { grup: d.evraklar.map(function (e, i) { return { tur: e.tur, onaylandigiTarih: e.tarih, evrakId: 'ev' + i }; }) } });
      if (uc === 'view_document_brd.uyap') {
        const q = new URLSearchParams(url.split('?')[1]), x = bul(q.get('dosyaId')), e = x.evraklar[+q.get('evrakId').slice(2)];
        return e.talepler ? talepUdf(x, e.talepler, e.borcluId, true) : new Response('bozuk');
      }
      if (uc === 'ws_sorgu_bakiyesi.ajx') return json({ sorguKalanIslemSayisi: d.hak === undefined ? 5 : d.hak });
      if (uc === 'borclu_bilgileri_goruntule_egm_brd.ajx') {
        d.hak = (d.hak === undefined ? 5 : d.hak) - 1;
        const araclar = borcluBul(d, g.kisiKurumId).araclar || d.araclar || [];
        return json({ hasError: false, sorguSonucDVO: { aracBilgileri: { aracSayisi: araclar.length, aracList: araclar.map(function (p) { return { plaka: p.slice(0, 2) + '****' + p.slice(-2), plakaSifreli: 'SIFRELI:' + p + (o.sifreDosyaya ? '@' + g.dosyaId : ''), marka: 'ÖRNEKMARKA', model: '2020', ticariAd: 'TİP ' + p.slice(-2), renk: 'BEYAZ', cins: 'OTOMOBİL' }; }) } } });
      }
      if (uc === 'borclu_bilgileri_goruntule_takbis.ajx') {
        d.hak = (d.hak === undefined ? 5 : d.hak) - 1;
        const tasinmazlar = borcluBul(d, g.kisiKurumId).tasinmazlar || d.tasinmazlar || [];
        if (!tasinmazlar.length) return json({ hasError: true, sorguSonucDVO: 'Kişiye ait taşınmaz kaydı yok.' });
        return json({ hasError: false, sorguSonucDVO: tasinmazlar.map(function (t) { return { tasinmazDVO: Object.assign({ il: 'ÖRNEKİL', ilce: 'ÖRNEKİLÇE', mahalle: 'DENEME M', nitelik: 'TARLA', bagimsizBolum: null }, t) }; }) });
      }
      if (uc === 'getPortalAvukatTalepList.ajx') return json([
        { talepKodu: 0, talepAdi: 'Araç Haczi Talebi', talepMasrafi: d.masraf || 0, grupKodu: 0 }, { talepKodu: 1, talepAdi: 'Maaş Haczi Talebi', talepMasrafi: 0, grupKodu: 0 }, { talepKodu: 2, talepAdi: 'Gayrimenkul Haczi Talebi', talepMasrafi: d.masraf || 0, grupKodu: 0 }]);
      if (uc === 'getAracHacziParams_brd.ajx') return json([{ name: 'Haciz', value: 0 }, { name: 'Rehnin Paraya Çevrilmesi', value: 9 }]);
      if (uc === 'getIcraTalepEvrakHazirla.uyap') { const t = JSON.parse(g.talepBilgileri); if (o.sifreDosyaya && t.some(function (x) { return x.plaka && x.plaka.split('@')[1] !== g.dosyaId; })) return json({ errorCode: 'SAHTE-2', error: 'Plaka bilgisi çözülemedi' }); return talepUdf(d, d.evrakEksik ? t.slice(1) : d.evrakFazla ? t.concat(t[0]) : t, g.kisiKurumId, d.evrakZip); }
      if (uc === 'avukatIcraTalepEvrakiGonder.ajx') {
        const talepler = JSON.parse(g.talepBilgileri);
        /* 'imza': her gönderim imza nedeniyle geri çevrilir. 'imza-gitti': öyle bildirilir ama talep dosyaya girer */
        const imzaRet = /^imza/.test(d.gonderim || '') || (!!o.imzaOmru && (!sonImza || o.simdi() - sonImza > o.imzaOmru));
        sonImza = o.simdi();
        const kabul = imzaRet ? d.gonderim === 'imza-gitti' : d.gonderim !== 'red' && d.gonderim !== 'kayip';
        s.gonderimler.push({ an: o.simdi(), no: d.no, form: g, talepler: talepler, kabul: kabul });
        if (kabul) d.evraklar.unshift({ tur: 'Avukat Portal Haciz Talebi', tarih: bugun(), talepler: talepler, borcluId: g.kisiKurumId });
        if (imzaRet) return json({ type: 'error', message: 'Talep evrağı içeriğinde değişiklik yapmadan imzalayıp göndermeniz gerekmektedir.' });
        if (d.gonderim === 'red') return json({ type: 'error', message: 'Dosya durumu talebe uygun değil.' });
        if (d.gonderim === 'kayip' || d.gonderim === 'yanitsiz') return new Response('[Fiddler] ReadResponse() failed', { status: 504 });
        return json({ type: 'success', message: 'Evrak gönderildi. <b>İş emri no: 90000' + s.gonderimler.length + '</b>' });
      }
      throw new Error('Bilinmeyen uç: ' + uc);
    }

    s.fetch = async function (url, i) {
      if (url.indexOf(ONEK) !== 0) throw new Error('Beklenmeyen adres: ' + url);
      const uc = url.slice(ONEK.length).split('?')[0];
      let g = {};
      if (i.body instanceof FormData) { for (const p of i.body.entries()) g[p[0]] = p[1]; g.__bayt = g.file_1 ? new Uint8Array(await g.file_1.arrayBuffer()) : null; }
      else if (typeof i.body === 'string') g = JSON.parse(i.body);
      s.istekler.push({ an: o.simdi(), uc: uc, yontem: i.method, basliklar: i.headers, govde: g });
      return cevapla(uc, g, url);
    };
    return s;
  }

  kok.SahtePortal = { olustur: olustur, ONEK: ONEK, DAIRE: DAIRE };
})(typeof window !== 'undefined' ? window : globalThis);


  /* ===== test/test.js (eklenti 0.1.4, değiştirilmeden) ===== */
  function eklentiTesti(require, process, console) {
/*
 * UYAP Haciz Talebi: testler
 *
 * Çalıştırma:  node test/test.js
 * UYAP'a bağlanmaz: gerçek bağlantı kodu sahte portala karşı, sanal saatle baştan sona çalıştırılır. Bütün adlar,
 * numaralar ve plakalar uydurmadır.
 */
'use strict';
globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../baglanti.js'); require('../motor.js'); require('./sahte-portal.js');
const H = globalThis.HacizBaglanti, M = globalThis.HacizMotoru, P = globalThis.SahtePortal;

let gecen = 0, kalan = 0;
function esit(ad, gercek, beklenen) {
  const a = JSON.stringify(gercek), b = JSON.stringify(beklenen);
  if (a === b) { gecen++; return; }
  kalan++; console.log('KALDI  ' + ad + '\n   beklenen: ' + b + '\n   gelen:    ' + a);
}
function dogru(ad, k) { esit(ad, !!k, true); }

const GONDER = 'avukatIcraTalepEvrakiGonder.ajx', EGM = 'borclu_bilgileri_goruntule_egm_brd.ajx', TAKBIS = 'borclu_bilgileri_goruntule_takbis.ajx';
const DAIRE = 'Örnekköy Abonelik Sözleşmeleri';
function dosya(o) { return Object.assign({ borclular: [{ id: 501, ad: 'AYŞE ÖRNEKSOY' }], kesin: [501], evraklar: [{ tur: 'Takip Talebi', tarih: '01/02/2029' }] }, o); }
function is(no, turler, borclu) { return { daire: DAIRE, dosyaNo: no, borclu: borclu || 'Ayşe Örneksoy', turler: turler || ['arac'] }; }
/* Pazartesi 7 Ocak 2030, 10.00 (yerel saat) */
const PAZARTESI = new Date(2030, 0, 7, 10, 0, 0).getTime();
function kurulum(dosyalar, o) {
  o = o || {};
  const saat = { an: o.an || PAZARTESI }, kayit = { durum: null, gecmis: null, adimlar: [] };
  const portal = o.portal || P.olustur({ simdi: function () { return saat.an; }, dosyalar: dosyalar, once: o.once, imzaOmru: o.imzaOmru, sifreDosyaya: o.sifreDosyaya });
  const bekle = async function (ms) { saat.an += ms; if (o.beklerken) o.beklerken(saat); };
  const baglanti = H.gercek({ fetch: portal.fetch, taban: P.ONEK, konum: { host: 'sahte:3000' }, simdi: function () { return saat.an; }, bekle: bekle, sureSiniri: function () { return new Promise(function () {}); } });
  const motor = M.olustur({
    baglanti: baglanti, ayar: o.ayar, durum: o.durum, gecmis: o.gecmis, simdi: function () { return saat.an; }, bekle: bekle,
    kaydet: async function (d) { if (o.yazma && !o.yazma(d)) throw new Error('depo dolu'); kayit.durum = JSON.parse(JSON.stringify(d)); kayit.adimlar.push(d.isler.map(function (i) { return i.durum; }).join()); },
    gecmisKaydet: async function (g) { if (o.gecmisYazma && !o.gecmisYazma(g)) throw new Error('depo dolu'); kayit.gecmis = JSON.parse(JSON.stringify(g)); }
  });
  return { saat: saat, portal: portal, motor: motor, kayit: kayit, uclar: function () { return portal.istekler.map(function (x) { return x.uc; }); } };
}
/* Her iki türü önceden onaylı motor: ilk gönderim kontrolü araya girmesin */
const ONAYLI = { onayli: { arac: true, tasinmaz: true } };
function ilk(k) { return k.motor.veri().isler[0]; }

const testler = {
  async 'liste okuma'() {
    const bas = ['Sıra', 'İcra Dairesi', 'Dosya No', 'Borçlu', 'Haciz Türü', 'Gönderilsin mi'];
    const c = M.isleriCikar([bas, [1, DAIRE, '2030/1', 'Ayşe Örneksoy', 'Araç', 'EVET'], [2, DAIRE, '2030/2', 'Örnek A.Ş.', 'Araç + Taşınmaz', 'Evet'], [3, DAIRE, '2030/3', 'X', 'Taşınmaz', 'HAYIR'], [4, DAIRE, '2030/4', 'Y', 'Araç', ''], [5, DAIRE, '30/5', 'Z', 'Araç', 'EVET'], [6, DAIRE, '2030/1', 'AYŞE ÖRNEKSOY', 'Araç', 'EVET'], [null, null]]);
    esit('EVET satırları alınır', c.isler.map(function (i) { return [i.dosyaNo, i.turler]; }), [['2030/1', ['arac']], ['2030/2', ['arac', 'tasinmaz']]]);
    esit('HAYIR, boş, hatalı ve yinelenen sayılır', [c.hayir, c.bos, c.hatali], [1, 1, [6, 7]]);
    esit('ana Excel alınmaz: Gönderilsin mi yok', M.isleriCikar([['Birim', 'EsasNo', 'Borçlu', 'Araç Haciz Tarihi'], [DAIRE, '2030/1', 'X', '']]).isler.length, 0);
    esit('eksik sütun adı söylenir', M.isleriCikar([['Dosya No', 'Gönderilsin mi'], ['2030/1', 'EVET']]).eksik, ['İcra Dairesi', 'Borçlu', 'Haciz Türü']);
  },
  async 'saf işlevler'() {
    dogru('ad: büyük küçük harf', H.adEslesir('AYŞE ÖRNEKSOY', 'Ayşe Örneksoy'));
    dogru('ad: başka kişi eşleşmez', !H.adEslesir('AYŞE ÖRNEKSOY', 'AYŞE ÖRNEKOĞLU'));
    dogru('ad: kesilmiş uzun unvan', H.adEslesir('ÖRNEK ENERJİ İNŞAAT SANAYİ VE TİCARET LİMİTED ŞİRKETİ', 'Örnek Enerji İnşaat Sanayi ve Tic'));
    esit('iki borçludan doğru olan', H.borcluSec([{ ad: 'AYŞE ÖRNEKSOY', kisiKurumId: 1 }, { ad: 'VELİ DENEMEOĞLU', kisiKurumId: 2 }], 'Veli Denemeoğlu').kisiKurumId, 2);
    esit('kesinleşme: boş liste', H.kesinlesmeBak({ kisiKurumId: 1, ad: 'A' }, 1, []), 'degil');
    esit('kesinleşme: iki borçluda başka biri', H.kesinlesmeBak({ kisiKurumId: 1, ad: 'AYŞE ÖRNEKSOY' }, 2, [{ kisiKurumId: 2 }]), 'belirsiz');
    const d = H.evrakDenetle([{ tur: 'Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', onaylandigiTarih: '05/01/2030' }, { tur: 'Taşınmaz Şerh Ekleme Cevap Evrakı', onaylandigiTarih: '06/01/2030' }, { tur: 'Avukat Portal Haciz Talebi', onaylandigiTarih: '01/11/2029' }, { tur: 'Avukat Portal Haciz Talebi', onaylandigiTarih: '' }], H.gunSayisi('07/01/2030'));
    dogru('şerh evrakları görülür', d.serh.arac === H.gunSayisi('05/01/2030') && d.serh.tasinmaz === H.gunSayisi('06/01/2030'));
    esit('eski talep sayılmaz, tarihsiz talep yeni sayılır', [d.yakin.length, d.bugunku], [1, 1]);
    const v = { dosyaNo: ['2030/12 ESAS'], borcluBilgisi: ['AYŞE ÖRNEKSOY, 10000000146;'], talepAciklama: ['1-34ABC123 plakalı araca HACİZ konulmasını, 2-ÖRNEKİL ilindeki, X ilçesindeki, Y M mahalle/köyündeki, 100 numarali adadaki, 5 numaralı parsele, haciz konulmasını talep ederim.'] };
    const b = { dosyaNo: '2030/12', borcluAdi: 'AYŞE ÖRNEKSOY', aracSayisi: 1, tasinmazlar: [{ ada: '100', parsel: '5' }] };
    esit('evrak: uyan', H.evrakUyusmazliklari(v, b), []);
    dogru('evrak: 2030/1 ile 2030/12 karışmaz', H.evrakUyusmazliklari(v, Object.assign({}, b, { dosyaNo: '2030/1' })).length === 1);
    dogru('evrak: başka borçlu', H.evrakUyusmazliklari(v, Object.assign({}, b, { borcluAdi: 'VELİ DENEMEOĞLU' })).length === 1);
    dogru('evrak: başka parsel (15 içinde 5)', H.evrakUyusmazliklari({ dosyaNo: v.dosyaNo, borcluBilgisi: v.borcluBilgisi, talepAciklama: [v.talepAciklama[0].replace('5 numaralı parsele', '15 numaralı parsele')] }, b).length === 1);
    dogru('evrak: fazladan banka talebi', H.evrakUyusmazliklari({ dosyaNo: v.dosyaNo, borcluBilgisi: v.borcluBilgisi, talepAciklama: [v.talepAciklama[0] + ' 3-ÖRNEK BANKASI nın hesabına haciz konulmasını'] }, b).length === 1);
    esit('ayar sınırları', [M.ayarDuzelt({ aralikSn: 0.1 }).aralikSn, M.ayarDuzelt({ istekSn: 1 }).istekSn, M.ayarDuzelt({ aralikSn: 99999 }).aralikSn, M.ayarDuzelt({ gunluk: 500 }).gunluk, M.ayarDuzelt({ enCokMasraf: '' }).enCokMasraf, M.ayarDuzelt({ enCokMasraf: '12,5' }).enCokMasraf], [3, 3, 1800, 40, 0, 12.5]);
    const v0 = M.ayarDuzelt({ aralikDk: 3 });
    esit('varsayılan iki bekleme de 8 saniye; 0.1.0\'ın dakika ayarı dikkate alınmaz', [v0.aralikSn, v0.istekSn, v0.gunluk], [8, 8, 20]);
    esit('dosya süresi tahmini', [M.dosyaSuresi({ aralikSn: 8, istekSn: 8 }), M.dosyaSuresi({ aralikSn: 8, istekSn: 3 }), M.dosyaSuresi({ aralikSn: 180, istekSn: 8 })], [81, 41, 253]);
    esit('mesai', [new Date(2030, 0, 7, 8, 59), new Date(2030, 0, 7, 9, 0), new Date(2030, 0, 7, 17, 29), new Date(2030, 0, 7, 17, 30), new Date(2030, 0, 6, 12, 0)].map(function (x) { return M.mesaideMi(x.getTime()); }), [false, true, true, false, false]);
  },
  async 'araç haczi baştan sona ve ilk gönderim kontrolü'() {
    const k = kurulum({ '2030/1': dosya({ araclar: ['34ABC123', '06DNM45'] }), '2030/2': dosya({ araclar: ['35XYZ99'] }) });
    k.motor.yukle([is('2030/1'), is('2030/2')]); await k.motor.baslat();
    esit('ilk gönderimden sonra durur', [k.portal.gonderimler.length, k.motor.durum().durma.kod, k.motor.durum().kontrol.turler], [1, 'KONTROL', ['arac']]);
    esit('kontrol onaylanmadan başlamaz', await k.motor.baslat(), false);
    const f = k.portal.gonderimler[0].form, t = k.portal.gonderimler[0].talepler;
    esit('talep satırları portalın alanlarıyla', t.map(function (x) { return [x.id, x.talepKodu, x.talepAdi, x.sorguId, x.plaka, x.plakaYildizli, x.hacizSerhi, x.hacizSerhiText, x.masraf, x.fields.length]; }),
      [[0, 0, 'Araç Haczi Talebi', 0, 'SIFRELI:34ABC123', '34****23', 0, 'Haciz', 0, 2], [1, 0, 'Araç Haczi Talebi', 0, 'SIFRELI:06DNM45', '06****45', 0, 'Haciz', 0, 2]]);
    esit('form alanları', [f.dosyaId, f.kisiKurumId, f.tutar, f.talepGrupId, 'odemeTipi' in f, JSON.parse(f.items)[0].tur, JSON.parse(f.items)[0].fileId, f.file_1.name], ['id-2030/1-1', '501', '0', '0', false, 'ICR_AVUKAT_PORTAL_HACIZ_TALEP', 1, 'Talep.udf']);
    esit('gönderilen dosya portalın verdiği evrak (düz XML)', new TextDecoder().decode(f.__bayt.slice(0, 5)), '<?xml');
    const b = k.portal.istekler.filter(function (x) { return x.uc === GONDER; })[0].basliklar;
    esit('denetim başlıkları', [b['X-Dosya-No'], b['X-Birim-Id'], decodeURIComponent(b['X-Borclu']), 'Content-Type' in b], ['2030%2F1', '77', 'AYŞE ÖRNEKSOY - 10000000146', false]);
    dogru('gönderim isteğinden önce kayda "gonderiliyor" yazılır', k.kayit.adimlar.indexOf('gonderiliyor,bekliyor') !== -1);
    esit('kayıt', [ilk(k).durum, ilk(k).mesaj, k.kayit.gecmis[0].kimlikler.length], ['gonderildi', 'Evrak gönderildi. İş emri no: 900001', 2]);
    k.motor.kontrolOnayla(); await k.motor.baslat();
    esit('onaydan sonra kalan dosya gider', [k.portal.gonderimler.length, k.motor.durum().durma.kod], [2, 'BITTI']);
  },
  async 'taşınmaz: beş sınırı, bağımsız bölüm, kalanlar ayrı talep'() {
    const l = [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { ada: n === 3 ? '' : 100 + n, parsel: String(n), tasinmazId: 9000 + n }; });
    l[0].bagimsizBolum = { bagimsizBolumid: 71, kat: 2, no: 5, arsaPay: 10, arsaPayda: 100, bagimsizBolumTip: 'Kat Mülkiyeti' };
    const k = kurulum({ '2030/5': dosya({ tasinmazlar: l }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/5', ['tasinmaz'])]); await k.motor.baslat();
    const t = k.portal.gonderimler[0].talepler;
    esit('ilk beş taşınmaz', t.map(function (x) { return x.parsel; }), ['1', '2', '3', '4', '5']);
    esit('bağımsız bölüm alanları', [t[0].bagimsizBolumid, t[0].bagimsizBolum, t[0].fields.length, t[1].bagimsizBolumid, t[1].fields.length], [71, 'Kat: 2,No: 5,Arsa Pay: 10,Arsa Payda: 100,Kat Mülkiyeti: Kat Mülkiyeti', 6, '', 5]);
    esit('kalan bildirilir', [ilk(k).durum, ilk(k).kalanTasinmaz, ilk(k).not], ['gonderildi', 2, '2 taşınmaz bu talebe sığmadı.']);
    esit('liste yeniden yüklenince yalnız kalanlar için sıraya girer', k.motor.yukle([is('2030/5', ['tasinmaz'])]).eklenen, 1);
    await k.motor.baslat();
    esit('ikinci talepte yalnız kalan iki taşınmaz', k.portal.gonderimler[1].talepler.map(function (x) { return x.parsel; }), ['6', '7']);
    esit('üçüncü kez sıraya girmez', k.motor.yukle([is('2030/5', ['tasinmaz'])]).gonderilmis, 1);
  },
  async 'araç ve taşınmaz tek talepte'() {
    const k = kurulum({ '2030/6': dosya({ araclar: ['34ABC123'], tasinmazlar: [{ ada: 10, parsel: 2, tasinmazId: 1 }] }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/6', ['arac', 'tasinmaz'])]); await k.motor.baslat();
    esit('tek gönderim, iki mal', [k.portal.gonderimler.length, k.portal.gonderimler[0].talepler.map(function (x) { return x.talepKodu; })], [1, [0, 2]]);
  },
  async 'gönderilmeyecek dosyalar'() {
    const eskiTalep = [{ plaka: 'SIFRELI:34ABC123' }], bankaTalebi = [{ plaka: '' , il: '', ilce: '', mahalle: '', ada: '', parsel: '' }];
    const D = {
      '2030/10': dosya({ kapali: true }), '2030/12': dosya({ kesin: [] }), '2030/13': dosya({ borclular: [{ id: 9, ad: 'BAŞKA BİRİSİ' }], kesin: [9] }),
      '2030/14': dosya({ evraklar: [{ tur: 'Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', tarih: '02/01/2030' }], araclar: ['34ABC123'] }),
      '2030/15': dosya({ evraklar: [{ tur: 'Avukat Portal Haciz Talebi', tarih: '04/01/2030', talepler: eskiTalep }], araclar: ['34ABC123'] }),
      '2030/16': dosya({ evraklar: [{ tur: 'Avukat Portal Haciz Talebi', tarih: '04/01/2030' }], araclar: ['34ABC123'] }), '2030/17': dosya({ araclar: [] }),
      '2030/18': dosya({ evraklar: [{ tur: 'Avukat Portal Haciz Talebi', tarih: '04/10/2029', talepler: eskiTalep }], araclar: ['34ABC123'] })
    };
    const k = kurulum(D, { durum: ONAYLI });
    k.motor.yukle(['2030/10', '2030/11', '2030/12', '2030/13', '2030/14', '2030/15', '2030/16', '2030/17', '2030/18'].map(function (n) { return is(n); })); await k.motor.baslat();
    esit('nedenler', k.motor.veri().isler.map(function (i) { return i.kod || i.durum; }), ['KAPALI', 'BULUNAMADI', 'KESINLESMEMIS', 'BORCLU', 'ZATEN_VAR', 'ZATEN_VAR', 'YAKIN_TALEP', 'MAL_YOK', 'gonderildi']);
    esit('yalnız eski talepli dosyaya gönderilir', k.portal.gonderimler.map(function (g) { return g.no; }), ['2030/18']);
    esit('atlanan dosyada haktan düşen sorgu yapılmaz (yalnız 17 ve 18)', k.uclar().filter(function (u) { return u === EGM; }).length, 2);
    dogru('tarih yazılır', /02\.01\.2030 tarihli araç haciz şerhi/.test(k.motor.veri().isler[4].not));
  },
  async 'dosya türü ve masraf biçimi'() {
    const k = kurulum({ '2030/27': dosya({ araclar: ['34ABC123'], turKod: 71 }), '2030/28': dosya({ araclar: ['34ABC123'], turKod: 294 }), '2030/29': dosya({ araclar: ['34ABC123'], masraf: '0' }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/27'), is('2030/28'), is('2030/29')]); await k.motor.baslat();
    esit('başka tür kodlu tek dosyaya gönderilir, talimat dosyasına gönderilmez', k.motor.veri().isler.map(function (i) { return i.kod || i.durum; }), ['gonderildi', 'TALIMAT', 'gonderildi']);
    esit('metin olarak gelen masraf sayıya çevrilir', k.portal.gonderimler[1].form.tutar, '0');
  },
  async 'masraf çıkınca göndermeden durur'() {
    const k = kurulum({ '2030/20': dosya({ araclar: ['34ABC123', '06DNM45'], masraf: 7.5 }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/20')]); await k.motor.baslat();
    esit('durur, satır bekler', [k.portal.gonderimler.length, k.motor.durum().durma.kod, ilk(k).durum, k.motor.durum().islenen], [0, 'MASRAF', 'bekliyor', 0]);
    dogru('tutar yazılır', /15,00 TL/.test(k.motor.durum().durma.metin));
    k.motor.ayarla({ enCokMasraf: 15 }); await k.motor.baslat();
    const f = k.portal.gonderimler[0].form;
    esit('kullanıcı sınırı yazınca gider', [f.tutar, f.odemeTipi, f.vakifbankHesapBilgileri, ilk(k).masraf], ['15', '7', 'null', 15]);
  },
  async 'ücretsiz hak yetmiyorsa sorgu yapılmaz, ertesi gün yapılır'() {
    const k = kurulum({ '2030/21': dosya({ araclar: ['34ABC123'], tasinmazlar: [{ ada: 1, parsel: 1, tasinmazId: 4 }], hak: 1 }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/21', ['arac', 'tasinmaz'])]); await k.motor.baslat();
    esit('ertelenir', [k.motor.durum().durma.kod, ilk(k).durum, k.uclar().indexOf(EGM), k.uclar().indexOf(TAKBIS)], ['ERTELENEN', 'bekliyor', -1, -1]);
    k.portal.dosyalar['2030/21'].hak = 5; k.saat.an += 24 * 3600000; await k.motor.baslat();
    esit('ertesi gün gider', k.portal.gonderimler.length, 1);
    const n = kurulum({ '2030/22': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, once: async function (uc) { if (uc === 'ws_sorgu_bakiyesi.ajx') return new Response('{}'); } });
    n.motor.yukle([is('2030/22')]); await n.motor.baslat();
    esit('hak okunamıyorsa sorgu yok', [ilk(n).durum, n.uclar().indexOf(EGM)], ['hata', -1]);
  },
  async 'evrak istenenle uyuşmuyorsa gönderilmez'() {
    const k = kurulum({ '2030/23': dosya({ araclar: ['34ABC123', '06DNM45'], evrakEksik: true }), '2030/24': dosya({ araclar: ['34ABC123'], evrakFazla: true }), '2030/25': dosya({ araclar: ['34ABC123'], evrakNo: '2030/999' }), '2030/26': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/23'), is('2030/24'), is('2030/25'), is('2030/26')]); await k.motor.baslat();
    esit('üçü de gönderilmez, üst üste üç hatada durur', [k.portal.gonderimler.length, k.motor.veri().isler.map(function (i) { return i.durum; }), k.motor.durum().durma.kod], [0, ['hata', 'hata', 'hata', 'bekliyor'], 'HATA']);
    dogru('neden yazılır', /araç sayısı tutmuyor/.test(ilk(k).not) && /dosya numarası tutmuyor/.test(k.motor.veri().isler[2].not));
  },
  async 'evrak biçimleri: düz XML, zip, yarım, tanınmayan yanıt'() {
    const bas = function (g) { return new TextDecoder('latin1').decode(g.form.__bayt.slice(0, 2)); };
    const k = kurulum({ '2030/3': dosya({ araclar: ['34ABC123'] }), '2030/4': dosya({ araclar: ['34ABC123'], evrakZip: true }), '2030/7': dosya({ araclar: ['34ABC123'], evrakYarim: true }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/3'), is('2030/4'), is('2030/7')]); await k.motor.baslat();
    esit('düz XML ve zip geldiği gibi gönderilir, yarım evrak gönderilmez', [k.portal.gonderimler.map(bas), k.motor.veri().isler[2].durum, k.motor.veri().isler[2].not], [['<?', 'PK'], 'hata', 'Talep evrakı yarım geldi']);
    const dene = async function (govde, basliklar) {
      const y = kurulum({ '2030/8': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, once: async function (uc) { if (uc === 'getIcraTalepEvrakHazirla.uyap') return new Response(govde, { headers: basliklar }); } });
      y.motor.yukle([is('2030/8')]); await y.motor.baslat();
      return [y.portal.gonderimler.length, ilk(y).durum, ilk(y).not || (y.motor.durum().durma || {}).kod];
    };
    esit('tanınmayan yanıtın ne olduğu yazılır', await dene('Talep oluşturulamadı', { 'Content-Type': 'text/plain' }), [0, 'hata', 'UYAP evrak yerine başka bir yanıt verdi (durum 200 · text/plain · 22 bayt · Talep oluşturulamadı)']);
    esit('başlıktaki hata yazılır', await dene('', { 'Error-Code': 'FRM_GNL_10001', 'Error-Msg': encodeURIComponent('Plaka bilgisi hatalı') }), [0, 'hata', 'Plaka bilgisi hatalı (FRM_GNL_10001)']);
    esit('başlıktaki güvenlik doğrulaması durdurur', await dene('', { 'Error-Code': 'PRTL_GNL_100063' }), [0, 'bekliyor', 'CAPTCHA']);
    esit('oturum hatası XML\'i evrak sanılmaz', await dene('<?xml version="1.0"?><root><error>nosessionobject</error></root>'), [0, 'bekliyor', 'OTURUM']);
  },
  async 'aynı dosyada birden çok borçlu'() {
    const ortak = [{ ada: 5, parsel: 7, tasinmazId: 77 }], B = [{ id: 1, ad: 'AYŞE ÖRNEKSOY', no: '10000000146', tasinmazlar: ortak }, { id: 2, ad: 'VELİ ÖRNEKSOY', no: '10000000214', araclar: ['34ABC123'], tasinmazlar: ortak }, { id: 3, ad: 'CAN ÖRNEKSOY', no: '10000000382', araclar: ['06DNM45'], tasinmazlar: ortak }];
    const D = function (o) { return { '2030/50': Object.assign({ borclular: B, kesin: [1, 2, 3], evraklar: [] }, o) }; };
    const L = [is('2030/50', ['tasinmaz'], 'Ayşe Örneksoy'), is('2030/50', ['arac', 'tasinmaz'], 'Veli Örneksoy'), is('2030/50', ['arac', 'tasinmaz'], 'Can Örneksoy')];
    const ozet = function (k) { return k.portal.gonderimler.map(function (g) { return g.form.kisiKurumId + ':' + g.talepler.map(function (t) { return t.talepKodu; }).join(); }); };
    const k = kurulum(D(), { durum: ONAYLI }); k.motor.yukle(L); await k.motor.baslat();
    esit('her borçluya kendi talebi, ortak taşınmaz her birinde', ozet(k), ['1:2', '2:0,2', '3:0,2']);
    k.motor.temizle(); k.portal.dosyalar['2030/50'].hak = 5; k.motor.yukle(L); await k.motor.baslat();
    esit('ikinci kez hiçbirine gitmez', [ozet(k).length, k.motor.veri().isler.map(function (i) { return i.kod; })], [3, ['ZATEN_VAR', 'ZATEN_VAR', 'ZATEN_VAR']]);
    /* Hak bitince üçüncü borçlu ertesi güne kalır; o arada öteki borçluların şerhi gelmiştir */
    const e = kurulum(D({ hak: 3 }), { durum: ONAYLI }); e.motor.yukle(L); await e.motor.baslat();
    esit('hak yetmeyen borçlu ertelenir', [ozet(e), e.motor.durum().durma.kod], [['1:2', '2:0,2'], 'ERTELENEN']);
    e.saat.an += 24 * 3600000; e.portal.dosyalar['2030/50'].hak = 5;
    e.portal.dosyalar['2030/50'].evraklar.unshift({ tur: 'Taşınmaz Şerh Ekleme Cevap Evrakı', tarih: '08/01/2030' }, { tur: 'Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', tarih: '08/01/2030' });
    await e.motor.baslat();
    esit('başka borçlunun şerhi üçüncüyü engellemez', ozet(e), ['1:2', '2:0,2', '3:0,2']);
    const s = kurulum(D({ evraklar: [{ tur: 'Taşınmaz Şerh Ekleme Cevap Evrakı', tarih: '02/01/2030' }] }), { durum: ONAYLI }); s.motor.yukle(L.slice(0, 1)); await s.motor.baslat();
    esit('kimin olduğu bilinmeyen eski şerh engeller ve söylenir', [ozet(s), ilk(s).kod, /3 borçlu var/.test(ilk(s).not)], [[], 'ZATEN_VAR', true]);
    const m = kurulum(D({ evraklar: [{ tur: 'Avukat Portal Haciz Talebi', tarih: '04/01/2030', borcluId: 2, talepler: [{ plaka: 'SIFRELI:34ABC123' }] }] }), { durum: ONAYLI }); m.motor.yukle(L); await m.motor.baslat();
    esit('elle gönderilmiş talep yalnız kendi borçlusunu engeller', ozet(m), ['1:2', '2:2', '3:0,2']);
    esit('borçlu ayrımı: numara ya da ad; okunamayan aynı sayılır', [H.ayniBorcluMu({ borclu: 'X Y', borcluNo: '10000000146' }, B[0]), H.ayniBorcluMu({ borclu: 'AYŞE ÖRNEKSOY', borcluNo: '' }, B[0]), H.ayniBorcluMu({ borclu: '', borcluNo: '' }, B[0]), H.ayniBorcluMu({ borclu: 'VELİ ÖRNEKSOY', borcluNo: '10000000214' }, B[0])], [true, true, true, false]);
    const alti = [1, 2, 3, 4, 5, 6].map(function (n) { return { id: n, ad: 'ÖRNEK' + 'ABCDEF'[n - 1] + ' DENEMEOĞLU', no: '1000000000' + n, araclar: ['34ABC10' + n] }; });
    const a = kurulum({ '2030/51': { borclular: alti, kesin: [1, 2, 3, 4, 5, 6], evraklar: [], hak: 6 } }, { durum: ONAYLI }); a.motor.yukle(alti.map(function (b) { return is('2030/51', ['arac'], b.ad); })); await a.motor.baslat();
    esit('altı borçlu: altısına da gider', ozet(a), ['1:0', '2:0', '3:0', '4:0', '5:0', '6:0']);
  },
  async '"Yalnız dene": hiçbir gönderim isteği gitmez'() {
    const say = function (k, u) { return k.uclar().filter(function (x) { return x === u; }).length; };
    const D = function () { return { '2030/52': dosya({ araclar: ['34ABC123'], masraf: 7.5 }), '2030/53': dosya({ araclar: ['34ABC123'], kesin: [] }), '2030/54': dosya({ araclar: ['06DNM45', '35XYZ99'] }) }; }, L = [is('2030/52'), is('2030/53'), is('2030/54')];
    const k = kurulum(D()); k.motor.yukle(L); await k.motor.baslat(true);
    esit('gönderim isteği yok, sonuçlar belli', [say(k, GONDER), k.motor.veri().isler.map(function (i) { return i.kod || i.durum; }), k.motor.gecmis().length], [0, ['denendi', 'KESINLESMEMIS', 'denendi'], 0]);
    esit('durma nedeni; gönderim sayacı artmaz', [k.motor.durum().durma.kod, k.motor.durum().islenen, k.motor.veri().denenen], ['DENEME', 0, 3]);
    esit('sonuç Excel\'inde açıkça yazar', k.motor.sonucSayfalari()[0].satirlar[1][5], 'HAZIR (DENEME, GÖNDERİLMEDİ)');
    dogru('masraf durdurmaz, nota yazılır', /Masraf 7,50 TL/.test(ilk(k).not));
    k.motor.ayarla({ enCokMasraf: 10 }); await k.motor.baslat();
    esit('denemeden sonra gönderim: ilk talepten sonra yine kontrol için durur', [k.motor.durum().durma.kod, k.portal.gonderimler.length], ['KONTROL', 1]);
    k.motor.kontrolOnayla(); await k.motor.baslat();
    esit('kalan gider; kesinleşmemiş dosya gitmez; EGM sorgusu yinelenmez', [k.portal.gonderimler.map(function (g) { return g.no; }), say(k, EGM), say(k, 'ws_sorgu_bakiyesi.ajx')], [['2030/52', '2030/54'], 2, 2]);
    const y = kurulum(D(), { durum: ONAYLI }); y.motor.yukle([is('2030/54')]); await y.motor.baslat(true); y.saat.an += 3 * 3600000; await y.motor.baslat();
    esit('üç saat sonra sorgu yenilenir', [y.portal.gonderimler.length, say(y, EGM)], [1, 2]);
    const n = kurulum(D(), { durum: ONAYLI, once: async function (u) { if (u === EGM) n.motor.duraklat(); } }); n.motor.yukle([is('2030/54')]); await n.motor.baslat(true);
    esit('denemede duraklatma', [say(n, GONDER), n.motor.durum().durma.kod], [0, 'DURAKLATILDI']);
    /* Denemenin mal bilgisi gönderimde geçmezse dosya yeni sorguyla baştan hazırlanır; hak kalmadıysa ertelenir, ücretli sorgu yapılmaz */
    const eski = async function (hak) {
      const e = kurulum({ '2030/55': dosya({ araclar: ['34ABC123'], hak: hak }) }, { durum: ONAYLI, sifreDosyaya: true });
      e.motor.yukle([is('2030/55')]); await e.motor.baslat(true); await e.motor.baslat();
      return [ilk(e).durum, e.portal.gonderimler.length, say(e, EGM), e.motor.durum().durma.kod];
    };
    esit('denemeden kalan plaka geçmezse sorgu bir kez yenilenir', await eski(5), ['gonderildi', 1, 2, 'BITTI']);
    esit('hak kalmadıysa ertesi güne kalır', await eski(1), ['bekliyor', 0, 1, 'ERTELENEN']);
    /* Altı borçlu, günde beş hak: denemede yapılan sorgular gönderimde yinelenmez, kalanlar ertesi gün gider */
    const T = [[1, 't'], [2, 'at'], [3, 'at'], [4, 't'], [5, 'at'], [6, 't']], alti = T.map(function (t) { return { id: t[0], ad: 'ÖRNEK' + 'ABCDEF'[t[0] - 1] + ' DENEMEOĞLU', no: '1000000001' + t[0], araclar: ['34ABC20' + t[0]], tasinmazlar: [{ ada: 5, parsel: 7, tasinmazId: 77 }] }; });
    const c = kurulum({ '2030/63': { borclular: alti, kesin: [1, 2, 3, 4, 5, 6], evraklar: [], hak: 5 } }, { durum: ONAYLI, imzaOmru: 60000, ayar: { aralikSn: 3, istekSn: 3 } });
    c.motor.yukle(T.map(function (t) { return is('2030/63', t[1] === 'at' ? ['arac', 'tasinmaz'] : ['tasinmaz'], alti[t[0] - 1].ad); }));
    const giden = function () { return c.portal.gonderimler.filter(function (g) { return g.kabul; }).map(function (g) { return g.form.kisiKurumId; }).join(''); };
    await c.motor.baslat(true); await c.motor.baslat();
    esit('çok borçlu: ilk gün denemede hazırlanan üç borçlu ek sorgusuz gider', [giden(), say(c, EGM) + say(c, TAKBIS), c.motor.durum().durma.kod], ['123', 5, 'ERTELENEN']);
    c.saat.an += 24 * 3600000; c.portal.dosyalar['2030/63'].hak = 5; await c.motor.baslat();
    esit('çok borçlu: kalan üçü ertesi gün gider', [giden(), say(c, EGM) + say(c, TAKBIS), c.motor.durum().durma.kod], ['123456', 9, 'BITTI']);
  },
  async 'imza reddi: geri çevrilen talep bir kez daha gönderilir'() {
    const say = function (k, u) { return k.uclar().filter(function (x) { return x === u; }).length; }, HAZIRLA = 'getIcraTalepEvrakHazirla.uyap', EVRAKLAR = 'list_dosya_evraklar.ajx';
    const hazir = function (n, o, dosyaEk) {
      const D = {}, L = []; for (let i = 1; i <= n; i++) { D['2030/' + (300 + i)] = dosya(Object.assign({ araclar: ['34ABC' + (300 + i)] }, dosyaEk)); L.push(is('2030/' + (300 + i))); }
      const k = kurulum(D, Object.assign({ durum: ONAYLI, imzaOmru: 60000 }, o)); k.motor.yukle(L); return k;
    };
    const kos = async function (n, o, dosyaEk) { const k = hazir(n, o, dosyaEk); await k.motor.baslat(); return k; };
    const sira = function (k) { return k.portal.gonderimler.map(function (g) { return g.no.slice(-1) + (g.kabul ? '+' : '-'); }).join(' '); };
    /* Geri çevrilen gönderim ile ikincisi arasındaki süreler */
    const aralar = function (k) { return k.portal.gonderimler.map(function (g, i, l) { return i && !l[i - 1].kabul && l[i - 1].no === g.no ? (g.an - l[i - 1].an) / 1000 : null; }).filter(function (x) { return x !== null; }); };
    const uygun = function (k) { return aralar(k).every(function (x) { return x >= 30 && x <= 46; }); };

    const a = await kos(4, { ayar: { aralikSn: 3, istekSn: 3 } });
    esit('hızlı ayar: yalnız ilk gönderim geri çevrilir, yeniden gidince kabul edilir', [sira(a), a.motor.durum().durma.kod, a.motor.durum().gonderildi], ['1- 1+ 2+ 3+ 4+', 'BITTI', 4]);
    esit('ikinci gönderim: önce evrak listesine bakılır, evrak yeniden hazırlanır, mal sorgusu yapılmaz', [say(a, EGM), say(a, HAZIRLA), say(a, EVRAKLAR), a.uclar().slice(a.uclar().indexOf(GONDER)).slice(0, 4)], [4, 5, 5, [GONDER, EVRAKLAR, HAZIRLA, GONDER]]);
    esit('her gönderimden önce kayda yazılır; arada satır hazırlanıyor görünür', a.kayit.adimlar.map(function (x) { return x.split(',')[0]; }).filter(function (x, i, l) { return x !== l[i - 1]; }), ['hazirlaniyor', 'gonderiliyor', 'hazirlaniyor', 'gonderiliyor', 'gonderildi']);
    esit('dosya başına tek kayıt, not yazılır', [a.motor.gecmis().length, /geri çevirdi, talep yeniden gönderildi/.test(ilk(a).not), a.motor.veri().isler[1].not], [4, true, '']);
    const b = await kos(3), c = await kos(2, { ayar: { aralikSn: 1800, istekSn: 60 } });
    esit('yavaş ayarlarda her dosya önce geri çevrilir, sonra kabul edilir', [sira(b), sira(c)], ['1- 1+ 2- 2+ 3- 3+', '1- 1+ 2- 2+']);
    dogru('ikinci gönderim her ayarda ilkinden 30-46 saniye sonra gider (' + [a, b, c].map(aralar).join(' | ') + ')', uygun(a) && uygun(b) && uygun(c) && aralar(c).length === 2);
    esit('ayarlanan istek aralığı sonraki dosyada geri gelir', (function () { const l = c.portal.istekler, i = l.map(function (x) { return x.uc; }).lastIndexOf('dosya_borclu_list.ajx'); return (l[i].an - l[i - 1].an) / 1000; })(), 60);

    const d = await kos(3, {}, { gonderim: 'imza' });
    esit('ikincisi de geri çevrilirse durur, öteki dosyalara geçmez', [sira(d), d.motor.veri().isler.map(function (i) { return i.durum; }), d.motor.durum().durma.kod, /İki kez gönderildi \(3\d saniye arayla\)/.test(ilk(d).not), /arka planda/.test(d.motor.durum().durma.metin)], ['1- 1-', ['hata', 'bekliyor', 'bekliyor'], 'IMZA', true, false]);
    const yavas = await kos(2, { beklerken: function (saat) { saat.an += 60000; } });
    esit('zamanlayıcı yavaşlayıp ikinci gönderim gecikirse nedeni söylenir', [sira(yavas), yavas.motor.durum().durma.kod, /arka planda/.test(yavas.motor.durum().durma.metin)], ['1- 1-', 'IMZA', true]);
    const e = await kos(2, {}, { gonderim: 'red' });
    esit('başka nedenle ret yinelenmez', [e.portal.gonderimler.length, sira(e), e.motor.veri().isler.map(function (i) { return i.durum; })], [4, '1- 1- 2- 2-', ['hata', 'hata']]);
    const f = await kos(2, {}, { gonderim: 'imza-gitti' });
    esit('ret denip evrak listesinde talep görünüyorsa yeniden gönderilmez, durur', [f.portal.gonderimler.length, ilk(f).durum, f.motor.durum().durma.kod, f.motor.yukle([is('2030/301')]).gonderilmis], [1, 'belirsiz', 'BELIRSIZ', 1]);
    const g = await kos(1, { ayar: { enCokMasraf: 10 } }, { masraf: 5 });
    esit('masraflı talep yeniden gönderilmez', [g.portal.gonderimler.length, ilk(g).durum, /Masraflı talep/.test(ilk(g).not)], [1, 'hata', true]);

    /* Aradaki adımlardan biri bozulursa ikinci gönderim yapılmaz */
    const bozuk = async function (uc, cevap) { let k; k = hazir(1, { once: async function (u) { if (u === uc && k.portal.gonderimler.length === 1) return cevap(); } }); await k.motor.baslat(); return [k.portal.gonderimler.length, ilk(k).durum, k.motor.durum().durma.kod, k.motor.durum().islenen]; };
    esit('evrak listesi okunamadı', await bozuk(EVRAKLAR, function () { return new Response('{}'); }), [1, 'hata', 'BITTI', 1]);
    esit('evrak yeniden hazırlanamadı', await bozuk(HAZIRLA, function () { return new Response('Talep oluşturulamadı'); }), [1, 'hata', 'BITTI', 1]);
    esit('oturum kapandı: satır sıraya döner', await bozuk(HAZIRLA, function () { return new Response('nosessionobject'); }), [1, 'bekliyor', 'OTURUM', 0]);
    const h = hazir(1, { once: async function (u) { if (u === HAZIRLA && h.portal.gonderimler.length === 1) h.portal.dosyalar['2030/301'].evrakNo = '2030/999'; } }); await h.motor.baslat();
    esit('yeniden hazırlanan evrak istenenle uyuşmuyorsa gönderilmez', [h.portal.gonderimler.length, ilk(h).durum, /dosya numarası tutmuyor/.test(ilk(h).not)], [1, 'hata', true]);

    /* Beklerken duraklatma ve sayfanın kapanması */
    let bir = true, ara = null;
    const j = hazir(1, { beklerken: function () { if (j.portal.gonderimler.length === 1 && bir) { bir = false; ara = JSON.parse(JSON.stringify(j.kayit.durum)); j.motor.duraklat(); } } }); await j.motor.baslat();
    esit('beklerken duraklatılırsa gönderilmez, satır sıraya döner', [j.portal.gonderimler.length, ilk(j).durum, j.motor.durum().durma.kod, j.motor.durum().islenen], [1, 'bekliyor', 'DURAKLATILDI', 0]);
    await j.motor.baslat(); esit('sürdürünce gider', [ilk(j).durum, j.portal.gonderimler.filter(function (x) { return x.kabul; }).length], ['gonderildi', 1]);
    esit('beklerken sayfa kapanırsa satır belirsiz olmaz, sıraya döner', [ara.isler[0].durum, kurulum({}, { durum: ara }).motor.veri().isler[0].durum], ['hazirlaniyor', 'bekliyor']);

    /* İkinci gönderimin yanıtı kaybolursa üçüncüsü yapılmaz */
    const l = await kos(1, {}, { gonderim: 'yanitsiz' }), m = await kos(1, {}, { gonderim: 'kayip' });
    esit('ikinci gönderim yanıtsız ama gitmiş; ikinci gönderim kayıp', [[l.portal.gonderimler.length, ilk(l).durum, ilk(l).dogrulama], [m.portal.gonderimler.length, ilk(m).durum, m.motor.durum().durma.kod]], [[2, 'gonderildi', 'Evrak listesi'], [2, 'belirsiz', 'BELIRSIZ']]);
  },
  async 'son yüklenen liste geçerlidir'() {
    const D = {}; ['56', '57', '58', '59'].forEach(function (n) { D['2030/' + n] = dosya({ araclar: ['34ABC1' + n] }); });
    const k = kurulum(D, { durum: ONAYLI });
    k.motor.yukle([is('2030/56'), is('2030/57'), is('2030/59')]);
    esit('yenisinde olmayan bekleyenler çıkar', k.motor.yukle([is('2030/58'), is('2030/57')]), { eklenen: 1, yinelenen: 0, listede: 1, gonderilmis: 0, cikan: 2 });
    esit('daire adı farklı yazılsa da aynı dosyadır', k.motor.yukle([Object.assign(is('2030/58'), { daire: DAIRE + ' İcra Dairesi' }), Object.assign(is('2030/57'), { daire: DAIRE + ' İcra Müdürlüğü' })]), { eklenen: 0, yinelenen: 0, listede: 2, gonderilmis: 0, cikan: 0 });
    await k.motor.baslat();
    esit('yalnız yeni listeye, yeni sırayla gider', k.portal.gonderimler.map(function (g) { return g.no; }), ['2030/58', '2030/57']);
    esit('gönderilmiş satırlar yeni liste yüklenince durur', [k.motor.yukle([is('2030/56')]), k.motor.veri().isler.map(function (i) { return i.durum; })], [{ eklenen: 1, yinelenen: 0, listede: 0, gonderilmis: 0, cikan: 0 }, ['gonderildi', 'gonderildi', 'bekliyor']]);
  },
  async 'gönderim sonuçları: ret, yanıtsız ama gitmiş, kayıp'() {
    const k = kurulum({ '2030/30': dosya({ araclar: ['34ABC123'], gonderim: 'red' }), '2030/31': dosya({ araclar: ['34ABC123'], gonderim: 'yanitsiz' }), '2030/32': dosya({ araclar: ['34ABC123'], gonderim: 'kayip' }), '2030/33': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/30'), is('2030/31'), is('2030/32'), is('2030/33')]); await k.motor.baslat();
    esit('durumlar', k.motor.veri().isler.map(function (i) { return i.durum; }), ['hata', 'gonderildi', 'belirsiz', 'bekliyor']);
    esit('yanıtsız gönderim evrak listesinden doğrulanır', k.motor.veri().isler[1].dogrulama, 'Evrak listesi');
    esit('belirsizde durur', k.motor.durum().durma.kod, 'BELIRSIZ');
    dogru('ret mesajı yazılır', /Dosya durumu talebe uygun değil/.test(ilk(k).not));
    k.motor.yukle([is('2030/32')]); await k.motor.baslat();
    esit('belirsiz dosyaya hiçbir koşulda ikinci istek gitmez', k.portal.gonderimler.filter(function (g) { return g.no === '2030/32'; }).length, 1);
  },
  async 'liste yeniden yüklenince hatalı ve atlanan dosya yeniden denenir, gönderilen denenmez'() {
    const k = kurulum({ '2030/37': dosya({ araclar: ['34ABC123'], gonderim: 'red' }), '2030/38': dosya({ araclar: ['34ABC123'], kesin: [] }), '2030/39': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI });
    const l = [is('2030/37'), is('2030/38'), is('2030/39')];
    k.motor.yukle(l); await k.motor.baslat();
    esit('ilk tur', k.motor.veri().isler.map(function (i) { return i.durum; }), ['hata', 'atlandi', 'gonderildi']);
    k.portal.dosyalar['2030/37'].gonderim = ''; k.portal.dosyalar['2030/38'].kesin = [501];
    esit('ikisi sıraya döner, biri dönmez', k.motor.yukle(l), { eklenen: 0, yinelenen: 2, listede: 0, gonderilmis: 1, cikan: 0 });
    await k.motor.baslat();
    esit('ikinci tur', [k.motor.veri().isler.map(function (i) { return i.durum; }), k.portal.gonderimler.map(function (g) { return g.no; })], [['gonderildi', 'gonderildi', 'gonderildi'], ['2030/37', '2030/39', '2030/37', '2030/38']]);
  },
  async 'sekme gönderim sırasında kapanırsa'() {
    const eski = { isler: [Object.assign(is('2030/34'), { id: 1, durum: 'gonderiliyor' }), Object.assign(is('2030/35'), { id: 2, durum: 'hazirlaniyor' })], sonNo: 2, onayli: ONAYLI.onayli };
    const k = kurulum({ '2030/34': dosya({ araclar: ['34ABC123'] }), '2030/35': dosya({ araclar: ['34ABC123'] }) }, { durum: eski });
    esit('gönderilmekte olan belirsiz, hazırlanan bekliyor', k.motor.veri().isler.map(function (i) { return i.durum; }), ['belirsiz', 'bekliyor']);
    await k.motor.baslat();
    esit('yalnız hazırlanan gönderilir', k.portal.gonderimler.map(function (g) { return g.no; }), ['2030/35']);
  },
  async 'liste temizlense de aynı mala ikinci talep gitmez'() {
    const k = kurulum({ '2030/36': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/36')]); await k.motor.baslat(); k.motor.temizle();
    k.portal.dosyalar['2030/36'].evraklar = [];   /* evrak listesinde görünmese bile gönderim kaydı engeller */
    k.motor.yukle([is('2030/36')]); await k.motor.baslat();
    esit('tek gönderim', [k.portal.gonderimler.length, ilk(k).kod, ilk(k).not], [1, 'MAL_YOK', 'Araçların hepsi için daha önce talep gönderilmiş.']);
  },
  async 'durma halleri: oturum, doğrulama, erişim engeli, meşgul'() {
    const dene = async function (cevap, uc) {
      const k = kurulum({ '2030/40': dosya({ araclar: ['34ABC123'] }), '2030/41': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, once: async function (u) { if (u === uc) return cevap(); } });
      k.motor.yukle([is('2030/40'), is('2030/41')]); await k.motor.baslat();
      return [k.motor.durum().durma.kod, ilk(k).durum, k.uclar().filter(function (u) { return u === uc; }).length, k.motor.durum().islenen];
    };
    const J = function (v, d) { return function () { return new Response(JSON.stringify(v), { status: d || 200 }); }; };
    const [a, b, c, e, f, g, h] = await Promise.all([
      dene(function () { return new Response('<root><error>nosessionobject</error></root>'); }, 'dosya_borclu_list.ajx'), dene(J({ errorCode: 'PRTL_GNL_100063' }), EGM), dene(function () { return new Response('', { status: 403 }); }, 'list_dosya_evraklar.ajx'),
      dene(function () { return new Response('<html><body>Kullanıcı sözleşmesi ihlali nedeniyle portala erişiminiz engellenmiştir.</body></html>'); }, 'search_phrase_detayli.ajx'), dene(J({ errorCode: 'PRTL_GNL_10001-61', error: 'Eş zamanlı olarak birden fazla sorgulama yapamazsınız!' }), EGM),
      dene(function () { return new Response('', { status: 401 }); }, GONDER), dene(J({ type: 'error', message: 'Portala erişiminiz geçici olarak engellenmiştir.' }), GONDER)]);
    esit('oturum', a, ['OTURUM', 'bekliyor', 1, 0]); esit('doğrulama', b, ['CAPTCHA', 'bekliyor', 1, 0]); esit('403', c, ['KISIT', 'bekliyor', 1, 0]); esit('engel sayfası oturum sanılmaz', e, ['KISIT', 'bekliyor', 1, 0]);
    esit('meşgul: iki kez bekleyip dener, sonra durur', f, ['MESGUL', 'bekliyor', 3, 0]); esit('gönderimde oturum: tek istek, durur', g, ['OTURUM', 'bekliyor', 1, 0]); esit('gönderimde engel: tek istek, durur', h, ['KISIT', 'bekliyor', 1, 0]);
  },
  async 'İmza Pro sunucusunun kendi işaretleri: meşgul ve oturumsuz'() {
    const imza = function (kod) { return new Response('', { headers: { 'Error-Code': kod } }); };
    const dene = async function (kod, uc, kac) {
      let n = 0;
      const k = kurulum({ '2030/45': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, once: async function (u) { if (u === uc && ++n <= kac) return imza(kod); } });
      k.motor.yukle([is('2030/45')]); await k.motor.baslat();
      return { k: k, ozet: [k.motor.durum().durma.kod, ilk(k).durum, n, k.portal.gonderimler.length] };
    };
    esit('sorguda kısa süren meşgul: bekler, sürdürür, tek talep gider', (await dene('Imza_Pro_Concurrency', EGM, 2)).ozet, ['BITTI', 'gonderildi', 3, 1]);
    esit('sorguda süren meşgul: üç istekten sonra durur', (await dene('IMZA_PRO_CONCURRENCY', EGM, 99)).ozet, ['MESGUL', 'bekliyor', 3, 0]);
    esit('sorguda kısa süren oturumsuz: sürdürür', (await dene('IMZA_PRO_NO_SESSION', 'dosya_borclu_list.ajx', 1)).ozet, ['BITTI', 'gonderildi', 2, 1]);
    esit('sorguda süren oturumsuz: üç istekten sonra durur', (await dene('IMZA_PRO_NO_SESSION', 'dosya_borclu_list.ajx', 99)).ozet, ['OTURUM', 'bekliyor', 3, 0]);
    esit('gönderimde oturumsuz: yinelemez, durur', (await dene('IMZA_PRO_NO_SESSION', GONDER, 99)).ozet, ['OTURUM', 'bekliyor', 1, 0]);
    const g = await dene('IMZA_PRO_CONCURRENCY', GONDER, 1);
    esit('gönderimde meşgul: yinelemez, durur', g.ozet, ['MESGUL', 'bekliyor', 1, 0]);
    await g.k.motor.baslat();
    esit('kullanıcı sürdürünce bir kez gider', [ilk(g.k).durum, g.k.portal.gonderimler.length], ['gonderildi', 1]);
  },
  async 'kayıt yazılamayınca gönderilmez'() {
    const D = function () { return { '2030/46': dosya({ araclar: ['34ABC123'] }), '2030/47': dosya({ araclar: ['34ABC123'] }) }; };
    /* Gönderimden hemen önceki "gonderiliyor" kaydı yazılamıyor */
    const once = kurulum(D(), { durum: ONAYLI, yazma: function (d) { return !d.isler.some(function (i) { return i.durum === 'gonderiliyor'; }); } });
    once.motor.yukle([is('2030/46'), is('2030/47')]); await once.motor.baslat();
    esit('talep gitmez, satır bekler, motor durur', [once.portal.gonderimler.length, ilk(once).durum, once.motor.durum().durma.kod, once.motor.durum().calisiyor, once.motor.durum().islenen], [0, 'bekliyor', 'KAYIT', false, 0]);
    dogru('neden yazılır', /neyin gittiği kaydedilmeden göndermez.*depo dolu/.test(once.motor.durum().durma.metin));
    /* Gönderim kaydı talep gittikten sonra yazılamıyor: sıradakine geçilmez, yenilenince satır belirsiz olur */
    const sonra = kurulum(D(), { durum: ONAYLI, gecmisYazma: function () { return false; }, yazma: function (d) { return !d.isler.some(function (i) { return i.durum === 'gonderildi'; }); } });
    sonra.motor.yukle([is('2030/46'), is('2030/47')]); await sonra.motor.baslat();
    esit('ikinci dosyaya geçilmez', [sonra.portal.gonderimler.length, sonra.motor.durum().durma.kod], [1, 'KAYIT']);
    const y = kurulum(D(), { durum: sonra.kayit.durum, gecmis: sonra.kayit.gecmis });
    esit('sayfa yenilenince belirsiz sayılır, yeniden gönderilmez', y.motor.veri().isler.map(function (i) { return i.durum; }), ['belirsiz', 'bekliyor']);
  },
  async 'hız: aralık, istek arası, günlük sınır, mesai'() {
    const D = {}, L = [];
    for (let n = 1; n <= 55; n++) { D['2030/' + (100 + n)] = dosya({ araclar: ['34ABC' + (100 + n)] }); L.push(is('2030/' + (100 + n))); }
    const k = kurulum(D, { durum: ONAYLI });
    k.motor.yukle(L); esit('55 dosya, günde 20: üç iş günü', k.motor.durum().kalanIsGunu, 3);
    const gunler = [];
    for (let g = 0; g < 3; g++) { await k.motor.baslat(); gunler.push([k.portal.gonderimler.length, k.motor.durum().durma.kod]); k.saat.an = new Date(2030, 0, 8 + g, 10, 0, 0).getTime(); }
    esit('gün gün', gunler, [[20, 'GUNLUK'], [40, 'GUNLUK'], [55, 'BITTI']]);
    const y = kurulum(D, { durum: Object.assign({ gun: '07.01.2030', islenen: 20 }, ONAYLI) }); y.motor.yukle(L.slice(20));
    esit('bugünün sınırı dolunca bugün sayılmaz: 35 dosya iki iş günü', y.motor.durum().kalanIsGunu, 2);
    dogru('dosya başına istek 9 dolayında (' + (k.portal.istekler.length / 55).toFixed(2) + ')', k.portal.istekler.length / 55 >= 9 && k.portal.istekler.length / 55 < 9.1);
    /* Beklemeler: varsayılan ve kullanıcının değiştirdiği değerler. Dosya arası bekleme, gönderimden sonraki ilk isteğe kadar geçen süredir */
    const dort = async function (o) {
      const x = kurulum(D, Object.assign({ durum: ONAYLI }, o)); if (o.tut) o.tut(x);
      Object.keys(D).forEach(function (n) { D[n].hak = 5; D[n].evraklar = []; });
      x.motor.yukle(L.slice(0, 4).map(function (i) { return is(i.dosyaNo); })); await x.motor.baslat();
      const l = x.portal.istekler, ic = [], dis = [];
      for (let n = 1; n < l.length; n++) (l[n - 1].uc === GONDER ? dis : ic).push((l[n].an - l[n - 1].an) / 1000);
      return { gonderim: x.portal.gonderimler.length, ic: ic, dis: dis };
    };
    const olc = async function (ayar) { const r = await dort({ ayar: ayar }); return [r.gonderim, Math.min.apply(null, r.ic), Math.min.apply(null, r.dis)]; };
    const [v, u, w] = [await olc({}), await olc({ aralikSn: 45, istekSn: 3 }), await olc({ aralikSn: 3, istekSn: 3 })];
    esit('varsayılan: istekler arası 8, dosyalar arası 8 saniye', v, [4, 8, 8]);
    esit('ayarlanan: istekler arası 3, dosyalar arası 45 saniye', u, [4, 3, 45]);
    esit('en hızlı ayar', w, [4, 3, 3]);
    let x, sayac = 0;
    const r = await dort({ tut: function (y) { x = y; }, once: async function (uc) { if (uc === GONDER && ++sayac === 2) x.motor.ayarla({ aralikSn: 120 }); } });
    esit('çalışırken değişen süre hemen sonraki dosyada geçerli', r.dis, [8, 120, 120]);
    const gec = kurulum({ '2030/60': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, an: new Date(2030, 0, 7, 18, 0).getTime() });
    gec.motor.yukle([is('2030/60')]); await gec.motor.baslat();
    esit('mesai dışında istek yok', [gec.motor.durum().durma.kod, gec.portal.istekler.length], ['MESAI', 0]);
    const bit = kurulum({ '2030/61': dosya({ araclar: ['34ABC123'] }), '2030/62': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, an: new Date(2030, 0, 7, 17, 29).getTime() });
    bit.motor.yukle([is('2030/61'), is('2030/62')]); await bit.motor.baslat();
    esit('mesai bitince başlanan dosya tamamlanır, sıradakine geçilmez', [bit.motor.durum().durma.kod, bit.portal.gonderimler.length], ['MESAI', 1]);
  },
  async 'aralık sayfa yenilenince sıfırlanmaz'() {
    const D = { '2030/70': dosya({ araclar: ['34ABC123'] }), '2030/71': dosya({ araclar: ['34ABC123'] }) }, ayar = { aralikSn: 120 };
    const k = kurulum(D, { ayar: ayar }); k.motor.yukle([is('2030/70'), is('2030/71')]); await k.motor.baslat();
    const bitis = k.kayit.durum.sonBitis, y = kurulum(D, { ayar: ayar, durum: k.kayit.durum, gecmis: k.kayit.gecmis, an: bitis + 100000 });
    y.motor.kontrolOnayla(); await y.motor.baslat();
    esit('yeni oturum kalan 20 saniyeyi bekler, sonra gönderir', [(y.portal.istekler[0].an - bitis) / 1000, y.portal.gonderimler.length], [120, 1]);
  },
  async 'hazırlık sırasında duraklatma'() {
    let k, bir = true; k = kurulum({ '2030/80': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI, once: async function (uc) { if (uc === EGM && bir) { bir = false; k.motor.duraklat(); } } });
    k.motor.yukle([is('2030/80')]); await k.motor.baslat();
    esit('gönderilmez, satır bekler', [k.portal.gonderimler.length, ilk(k).durum, k.motor.durum().durma.kod], [0, 'bekliyor', 'DURAKLATILDI']);
    await k.motor.baslat(); esit('sürdürünce gider', k.portal.gonderimler.length, 1);
  },
  async 'sonuç Excel\'i'() {
    const k = kurulum({ '2030/90': dosya({ araclar: ['34ABC123'] }) }, { durum: ONAYLI });
    k.motor.yukle([is('2030/90'), is('2030/91')]); await k.motor.baslat();
    const s = k.motor.sonucSayfalari();
    esit('sonuç sütunu', s[0].satirlar.slice(1).map(function (r) { return r[5]; }), ['GÖNDERİLDİ', 'GÖNDERİLMEDİ: Dosya bulunamadı']);
    esit('kayıt sayfası', [s[1].satirlar.length, s[1].satirlar[1][2]], [2, '2030/90']);
    dogru('xlsx üretilir', (await globalThis.ExcelYazici.bayt(s, { paylasimliMetin: true })).length > 2000);
  }
};

(async function () {
  /* Testler birbirinden bağımsızdır (her biri kendi saatini ve portalını kurar): birlikte çalışırlar */
  await Promise.all(Object.keys(testler).map(async function (ad) {
    try { await testler[ad](); } catch (e) { kalan++; console.log('ÇÖKTÜ  ' + ad + '\n   ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n   ') : JSON.stringify(e))); }
  }));
  console.log((kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' denetim geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})();

  }


  function eklentiKos() {
    return new Promise(function (coz) {
      const satirlar = [];
      eklentiTesti(function (yol) { return /okuyucu\.js$/.test(yol) ? { ExcelOkuyucu: window.ExcelOkuyucu } : /yazici\.js$/.test(yol) ? { ExcelYazici: window.ExcelYazici } : {}; },
        { exit: function (kod) { coz({ ad: 'eklentinin testleri (sahte portal)', kod: kod, satirlar: satirlar }); } }, { log: function (m) { satirlar.push(String(m)); } });
      setTimeout(function () { satirlar.push('Testler 60 saniyede bitmedi'); coz({ ad: 'eklentinin testleri (sahte portal)', kod: 9, satirlar: satirlar }); }, 60000);
    });
  }

  async function kabukKos() {
    let gecen = 0;
    const kalanlar = [];
    const dogru = function (ad, k) { if (k) gecen++; else kalanlar.push('KALDI  ' + ad); };
    const A = window.UyapHacizTalebi, I = A && A._ic;
    dogru('bot.js yüklendi, test kipinde panel açılmadı', !!I && /^\d+\.\d+\.\d+$/.test(A.surum) && !document.querySelector('.uht-yuzen') && !document.getElementById('uht-site-stil'));
    dogru('modüller yüklü', !!window.ExcelOkuyucu && !!window.ExcelYazici && !!window.HacizBaglanti && !!window.HacizMotoru);
    dogru('UYAP\'ın kendi adresi tanınır', I.yer('avukat.uyap.gov.tr', true) === 'uyap' && I.yer('uyap.gov.tr', false) === 'uyap');
    dogru('İmza Pro ve tanınmayan sayfa ayrılır', I.yer('sunucu.ornek', true) === 'imzapro' && I.yer('sunucu.ornek', false) === 'bilinmiyor' && I.yer('uyap.gov.tr.ornek.com', false) === 'bilinmiyor');
    dogru('bu sayfada UYAP isteği görülmüyor', I.uyapIstegiVar() === false);

    /* Kayıt deposu */
    const k = 'hacizTalebi.test', deger = { isler: [{ dosyaNo: '2030/1', borclu: 'AYŞE ÖRNEKSOY', not: 'ĞÜŞİÖÇ' }], bos: null };
    await I.depo.set({ [k]: deger });
    dogru('depo: yazılan aynen okunur', JSON.stringify((await I.depo.get(k))[k]) === JSON.stringify(deger));
    await I.depo.set({ [k]: null });
    dogru('depo: boş değer ve olmayan kayıt', (await I.depo.get(k))[k] === null && JSON.stringify(await I.depo.get('hacizTalebi.yok')) === '{}');
    const ac = indexedDB.open;
    let okuma = '', yazma = '';
    IDBFactory.prototype.open = function () { throw new Error('kapalı'); };
    try { await I.depo.get(k); } catch (e) { okuma = e.message; }
    try { await I.depo.set({ [k]: 1 }); } catch (e) { yazma = e.message; }
    IDBFactory.prototype.open = ac;
    dogru('depo: okunamayan ve yazılamayan kayıt hata verir, boş sayılmaz', okuma === 'kapalı' && yazma === 'kapalı');

    /* İmza Pro'nunkine benzer, isteği yineleyen bir fetch araya girse de araç onu kullanmaz */
    const asil = window.fetch;
    let araya = 0;
    const cagir = async function (f) { return f ? (await f(new URL('ayar.js', location.href).pathname, { method: 'GET', credentials: 'include' })).status : 0; };
    dogru('fetch değiştirilmemişse doğrudan kullanılır', await cagir(I.temizFetch()) === 200 && !document.getElementById('uht-site-cerceve'));
    window.fetch = async function () { araya++; return asil.apply(window, arguments); };
    dogru('fetch değiştirilmişse tarayıcınınki kullanılır', await cagir(I.temizFetch()) === 200 && araya === 0 && !!document.getElementById('uht-site-cerceve'));
    window.fetch = window.fetch.bind(window);
    dogru('bağlanmış (bind) değişiklik de fark edilir', await cagir(I.temizFetch()) === 200 && araya === 0);
    window.fetch = asil;
    document.querySelectorAll('#uht-site-cerceve').forEach(function (c) { c.remove(); });
    return { ad: 'site kabuğu', kod: kalanlar.length ? 1 : 0, satirlar: kalanlar.concat([(kalanlar.length ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' denetim geçti, ' + kalanlar.length + ' kaldı']) };
  }

  (async function () {
    let gecen = 0, kalan = 0, bozuk = 0;
    for (const s of [await eklentiKos(), await kabukKos()]) {
      const son = s.satirlar[s.satirlar.length - 1] || '', m = son.match(/(\d+) denetim geçti, (\d+) kaldı/), tamam = s.kod === 0 && !!m && m[2] === '0';
      if (m) { gecen += Number(m[1]); kalan += Number(m[2]); }
      if (!tamam) bozuk++;
      const li = document.createElement('li');
      li.className = tamam ? 'ok' : 'hata';
      li.textContent = s.ad + ': ' + (son || 'sonuç yazılmadı');
      if (!tamam) { const pre = document.createElement('pre'); pre.textContent = s.satirlar.slice(0, -1).join('\n'); li.appendChild(pre); }
      liste.appendChild(li);
    }
    ozet.textContent = (bozuk ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı (bot.js sürüm ' + (window.UyapHacizTalebi ? window.UyapHacizTalebi.surum : '?') + ')';
    ozet.className = bozuk ? 'hata' : 'ok';
  })().catch(function (e) {
    ozet.textContent = 'TESTLER ÇALIŞTIRILAMADI: ' + (e && e.message ? e.message : String(e));
    ozet.className = 'hata';
  });
})();
