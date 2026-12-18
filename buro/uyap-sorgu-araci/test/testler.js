/*
 * UYAP Sorgu Aracı (site sürümü) testleri
 *
 * Bu dosya elle düzenlenmez; eklentinin node testlerinden üretilir. Testler
 * eklentide `node test/test-....js` ile çalışır; burada aynı dosyalar, node'un
 * birkaç aracının (require, Buffer, zlib, process) tarayıcıdaki küçük
 * karşılıklarıyla, siteden yüklenen bot.js'e karşı çalıştırılır.
 * UYAP'a bağlanmaz. Bütün adlar, numaralar, tutarlar ve metinler uydurmadır.
 */
(function () {
  'use strict';
  const ozet = document.getElementById('ozet'), liste = document.getElementById('sonuc');

  /* ---------- node araçlarının tarayıcıdaki karşılıkları ---------- */
  function tampon(u8) {
    const bak = function () { return new DataView(u8.buffer, u8.byteOffset, u8.byteLength); };
    u8.writeUInt32LE = function (v, o) { bak().setUint32(o, v >>> 0, true); return o + 4; };
    u8.writeUInt16LE = function (v, o) { bak().setUint16(o, v & 0xffff, true); return o + 2; };
    return u8;
  }
  const Tampon = {
    from: function (v) { return tampon(typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v)); },
    alloc: function (n) { return tampon(new Uint8Array(n)); },
    concat: function (parcalar) {
      let n = 0;
      parcalar.forEach(function (p) { n += p.length; });
      const c = new Uint8Array(n);
      let k = 0;
      parcalar.forEach(function (p) { c.set(p, k); k += p.length; });
      return tampon(c);
    }
  };
  const CRC = (function () {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
    return t;
  })();
  const sikistirma = {
    /* Sıkıştırmadan, "depolanmış" bloklarla geçerli bir deflate akışı üretir */
    deflateRawSync: function (veri) {
      const parcalar = [];
      let k = 0;
      do {
        const n = Math.min(65535, veri.length - k), son = k + n >= veri.length;
        parcalar.push(new Uint8Array([son ? 1 : 0, n & 255, n >>> 8, ~n & 255, (~n >>> 8) & 255]));
        parcalar.push(veri.subarray(k, k + n));
        k += n;
      } while (k < veri.length);
      return Tampon.concat(parcalar);
    },
    crc32: function (veri) {
      let c = 0xffffffff;
      for (let i = 0; i < veri.length; i++) c = CRC[(c ^ veri[i]) & 255] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    }
  };
  function gerek(yol) {
    if (yol === 'zlib') return sikistirma;
    if (yol === 'fs') return {};
    if (/okuyucu\.js$/.test(yol)) return { ExcelOkuyucu: window.ExcelOkuyucu };
    if (/yazici\.js$/.test(yol)) return { ExcelYazici: window.ExcelYazici };
    if (/(kuyruk|adaptor)\.js$/.test(yol)) return {};
    throw new Error('Test bilinmeyen bir modül istedi: ' + yol);
  }

  /* ---------- koşucu ---------- */
  const testler = [];
  function satirEkle(tamam, metin, ayrinti) {
    const li = document.createElement('li');
    li.className = tamam ? 'ok' : 'hata';
    li.textContent = metin;
    if (ayrinti) { const pre = document.createElement('pre'); pre.textContent = ayrinti; li.appendChild(pre); }
    liste.appendChild(li);
  }
  function kos(t) {
    return new Promise(function (coz) {
      const satirlar = [];
      let bitti = false;
      const bitir = function (kod) { if (bitti) return; bitti = true; coz({ ad: t.ad, kod: kod, satirlar: satirlar }); };
      const konsol = { log: function () { satirlar.push(Array.prototype.join.call(arguments, ' ')); } };
      const surec = { argv: [], exit: bitir };
      setTimeout(function () { satirlar.push('Test 120 saniyede bitmedi'); bitir(9); }, 120000);
      try { t.govde(gerek, surec, Tampon, konsol); } catch (e) { satirlar.push('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : String(e))); bitir(8); }
    });
  }

  /* Kabuğun kendisi: modüller yüklü mü, test kipinde ekran açılmamış mı, kayıt deposu çalışıyor mu */
  async function kabukTesti() {
    let gecen = 0;
    const kalanlar = [];
    function dogru(ad, kosul) { if (kosul) gecen++; else kalanlar.push('KALDI  ' + ad); }
    const A = window.UyapSorguAraci;
    dogru('bot.js yüklendi', !!A && typeof A.surum === 'string' && /^\d+\.\d+\.\d+$/.test(A.surum));
    dogru('modüller yüklü', !!window.ExcelOkuyucu && !!window.ExcelYazici && !!window.SorguKuyrugu && !!window.UyapBaglanti);
    dogru('yeni sorgu kalemleri var', !!window.SorguKuyrugu && ['maas', 'maascevap', 'avans'].every(function (k) { return !!window.SorguKuyrugu.KALEM_ADI[k]; }));
    dogru('test kipinde ekran açılmadı', !document.querySelector('.usp-yuzen') && !document.getElementById('uyap-sorgu-kok') && !window.UyapSorguPaneli);
    dogru('test kipinde stil eklenmedi', !document.getElementById('usp-site-stil'));
    dogru('bu sayfada UYAP isteği görülmüyor', !!A && A._uyapIstegiVar() === false);
    const depo = A && A._depo;
    if (!depo) dogru('kayıt deposu var', false);
    else {
      const k = 'uyapSorgu.test', deger = { isler: [{ dosyaNo: '2030/1234', daire: 'Örnekköy 1. İcra Dairesi', sonuc: { maas: { ozet: 'ÖRNEK A.Ş.' } } }], sayi: 3, bos: null };
      await depo.remove(k);
      dogru('depo: kayıt yokken boş döner', JSON.stringify(await depo.get(k)) === '{}');
      await depo.set({ [k]: deger });
      dogru('depo: yazılan aynen okunur', JSON.stringify((await depo.get(k))[k]) === JSON.stringify(deger));
      await depo.set({ [k]: { sayi: 4 } });
      dogru('depo: üzerine yazılır', JSON.stringify((await depo.get(k))[k]) === '{"sayi":4}');
      const buyuk = { metin: new Array(200001).join('ĞÜŞİÖÇ abcdefghijklmnopqrstuvwxyz 0123456789 ') };
      await depo.set({ [k]: buyuk });
      dogru('depo: 9 milyon karakterlik kayıt saklanır (tarayıcı deposuna sığmayan boy)', ((await depo.get(k))[k] || {}).metin === buyuk.metin);
      await depo.remove(k);
      dogru('depo: silinen kayıt boş döner', JSON.stringify(await depo.get(k)) === '{}');
    }
    return { ad: 'kabuk (bot.js)', kod: kalanlar.length ? 1 : 0, satirlar: kalanlar.concat([(kalanlar.length ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalanlar.length + ' kaldı']) };
  }

  
  /* ===== test-avans.js (eklenti 0.9.1, değiştirilmeden) ===== */
  testler.push({ ad: "test-avans.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: avans iadesi sorgusunun testleri
 *
 * Çalıştırma:  node test/test-avans.js [çıktı.xlsx]
 * UYAP'a bağlanmaz. Bütün adlar, numaralar, IBAN'lar ve metinler uydurmadır; sahte bir "UYAP" (fetch) ile
 * sorgu baştan sona çalıştırılır. İkinci parametre verilirse üretilen sonuç Excel'i o yola yazılır.
 */
'use strict';
const zlib = require('zlib');
const fs = require('fs');

globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../kuyruk.js');
require('../adaptor.js');
const U = globalThis.UyapBaglanti, K = globalThis.SorguKuyrugu, Y = globalThis.ExcelYazici;

let gecen = 0, kalan = 0;
function esit(ad, gercek, beklenen) {
  const a = JSON.stringify(gercek), b = JSON.stringify(beklenen);
  if (a === b) { gecen++; return; }
  kalan++;
  console.log('KALDI  ' + ad + '\n   beklenen: ' + b + '\n   gelen:    ' + a);
}
function dogru(ad, kosul) { esit(ad, !!kosul, true); }

/* ---------- uydurma belgeler ---------- */
function udf(metin) {
  const veri = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[' + metin + ']]></content><properties><pageFormat/></properties></template>', 'utf8');
  const sikisik = zlib.deflateRawSync(veri), ad = Buffer.from('content.xml'), crc = zlib.crc32(veri);
  const yerel = Buffer.alloc(30); yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(8, 8); yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(sikisik.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46); merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(20, 4); merkez.writeUInt16LE(20, 6); merkez.writeUInt16LE(8, 10); merkez.writeUInt32LE(crc, 16); merkez.writeUInt32LE(sikisik.length, 20); merkez.writeUInt32LE(veri.length, 24); merkez.writeUInt16LE(ad.length, 28); merkez.writeUInt32LE(0, 42);
  const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + sikisik.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, sikisik, merkez, ad, son]));
}
function duzSayfa(satirlar) { return [satirlar.map(function (s, i) { return { m: s, x: 40, y: 780 - i * 14 }; })]; }
const IBAN = function (n) { return 'TR' + ('000000000000000000000000' + n).slice(-24); };
const bosluklu = function (i) { return i.replace(/(.{4})/g, '$1 ').trim(); };
const ALACAKLI = 'ÖRNEK ALACAKLI A.Ş.', VEKIL = 'DENEME VEKİL', BORCLU = 'DENEME BORÇLU';

/* Reddiyat makbuzu, tahsilat makbuzu ve banka dekontu: gerçek evrakın satır düzeninde, uydurma değerlerle */
function reddiyatSatirlari(o) {
  return ['Örnek No : 39**', 'T.C.', 'ÖRNEKKÖY 1. İCRA DAİRESİ Seri No : RDY2030', 'Sıra No : ' + o.sira, 'Reddiyat No : 2030/' + o.sira,
    'Dosya No : 2030/' + o.dosya + ' (' + (o.dosyaTuru || 'İcra Dosyası') + ')', 'Borçlunun İsmi : ' + o.yatiran, 'Alacaklının İsmi : ' + o.alici, 'Iban No : ' + o.iban, 'Açıklama : ' + (o.aciklama || ''),
    'REDDİYAT MAKBUZU', 'BEYANI', 'TAH. YEV. NO TAH. SİS. NO TAH. TARİHİ LİRA REDDEDİLEN MİKTAR']
    .concat(o.kaynaklar.map(function (k) { return k[0] + ' ' + k[1] + '- ' + k[2] + ' ' + k[3] + ' TL ' + k[4] + ' TL'; }))
    .concat(['TUTARI ' + o.tutar + ' TL', 'TAHSİL HARCI 0,00 TL', 'VERİLMESİ LAZIM GELEN ' + o.tutar + ' TL', o.tarih + ' Mezkur parayı icra veznesinden aldım.', 'Parayı Veren Parayı Alan']);
}
function tahsilatSatirlari(o) {
  return ['T.C.', 'ÖRNEKKÖY 1. İCRA DAİRESİ Seri No : THS2030', 'Sıra No : ' + o.sira, 'Dosya No: 2030/' + o.dosya, 'TAHSİLAT MAKBUZU',
    o.tutar + ' TL ' + o.tur + ' - ' + o.tutar.replace(/\./g, '').replace(',', '.') + ' TL ' + o.tur, 'TUTARI ' + o.tutar + ' TL',
    'Alacaklıya verilmek üzere ' + o.yatiran + ' tarafından yatırılan para tahsil edilmiştir.', o.tarih];
}
function dekontSatirlari(o) {
  return ['UYAP-VAKIFBANK İŞLEM DEKONTU', 'Birim Adı ÖRNEKKÖY 1. İCRA DAİRESİ', 'IbanNo ' + IBAN(999), 'Dosya No 2030/' + o.dosya, 'İşlem Tipi Eft', 'Alıcı ' + o.alici, 'Alıcı TC/Vergi No 1*********0',
    'Alıcı Iban No ' + o.iban, 'Alıcı Banka ÖRNEK BANKASI', 'İşlem Tarihi ' + o.tarih + ' ' + o.saat + ':19', 'T u t a r ' + o.tutar + ' TL', 'İŞLEM AÇIKLAMASI',
    'Uyap Banka Entegrasyonu Kapsamında 2030/' + o.dosya + ' Nolu Dosyadan ' + o.iban + ' Iban Nolu ' + o.alici + ' Adına Yapılan Eft.'];
}
function talepMetni(dosya, cumle) {
  return ['T.C. ÖRNEKKÖY 1. İCRA DAİRESİ\'NE', '2030/' + dosya + ' ESAS', 'TALEP EVRAKI', 'İşlem Yapılacak Taraf Adı: ' + ALACAKLI, '1-' + cumle, 'Talep :', 'Av. ' + VEKIL].join('\n');
}
const AVANS_TALEBI = function (dosya, iban) { return talepMetni(dosya, 'Dosyada bulunan masraf avansının ' + (iban ? bosluklu(iban) + ' numaralı hesaba ' : 'tarafıma ') + 'iadesini talep ederim.'); };
const TENSIP_KABUL = 'T.C. ÖRNEKKÖY 1. İCRA DAİRESİ\n2030/2002 ESAS\nTENSİP ZAPTI\nAlacaklı vekilinin talebi incelendi. Dosyada bulunan 735,00 TL avansın alacaklı vekilinin bildirdiği hesaba iadesine karar verildi. İcra Müdürü';

/* ---------- sahte UYAP ---------- */
let evrakNo = 7000;
const BELGE = {}, TAHRED = {};
function ev(tur, tarih, belge, ek, aciklama) {
  const e = { evrakId: String(++evrakNo), tur: tur, onaylandigiTarih: tarih + ' 10:15', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi' };
  if (ek) e.ekEvrakListesi = [{ ekTuru: ek }];
  if (aciklama) e.aciklama = aciklama;
  if (belge) BELGE[e.evrakId] = belge;
  return e;
}
const pdf = function (satirlar) { return { pdf: duzSayfa(satirlar) }; };
/* Avans tahsilatı (14.09), ondan PTT'ye tebligat ücreti (20.09): her dosyada bulunan olağan evrak */
function olagan(dosya, sis, yatiran) {
  return [ev('Tahsilat makbuzu', '14/09/2030', pdf(tahsilatSatirlari({ dosya: dosya, sira: sis, tutar: '1.000,00', tur: 'Masraf Avansı Tahsilatı', yatiran: yatiran || ALACAKLI + ' adına ' + VEKIL, tarih: '14/09/2030' }))),
    ev('Masraf Makbuzu', '14/09/2030'),
    ev('Reddiyat makbuzu', '20/09/2030', pdf(reddiyatSatirlari({ dosya: dosya, sira: '11', yatiran: ALACAKLI, alici: 'PTT', iban: IBAN(900), aciklama: 'Tebligat Ücretleri Ödemesi', kaynaklar: [['101', 'THS2030/' + sis, '14.9.2030', '1.000,00', '265,00']], tutar: '265,00', tarih: '20/09/2030' }))),
    ev('Reddiyat Beyanı', '20/09/2030')];
}
function iadeMakbuzu(dosya, sis, tarih, tutar, alici, iban, ekstra) {
  return ev('Reddiyat makbuzu', tarih, pdf(reddiyatSatirlari(Object.assign({ dosya: dosya, sira: '12', yatiran: ALACAKLI, alici: alici, iban: iban, kaynaklar: [['101', 'THS2030/' + sis, '14.9.2030', '1.000,00', tutar]], tutar: tutar, tarih: tarih }, ekstra || {}))));
}
function dekont(dosya, tarih, saat, tutar, alici, iban) {
  return ev('Reddiyat Banka Ödeme Dekontu', tarih, pdf(dekontSatirlari({ dosya: dosya, tarih: tarih.replace(/\//g, '.'), saat: saat, tutar: tutar, alici: alici, iban: iban })));
}

const DOSYA = {};
/* 2001: talep içeriğinden bulunur; talepten sonra PTT ödemesi ve vekile iade var, ikisinin de dekontu var */
DOSYA['2001'] = olagan('2001', '300000001').concat([
  ev('Avukat Portal Genel Talebi', '15/10/2030', { udf: talepMetni('2001', 'Borçlunun yeni adresine tebligat çıkarılmasını talep ederim.') }),
  ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2001', IBAN(1)) }),
  ev('Tensip zaptı', '02/11/2030', null, 'Kararla İlişkili Tensip - Genel Haciz Talebi-Dosya Hesabının Yapılması ve Dosyaya Kaydedilmesi, '),
  ev('Reddiyat makbuzu', '05/11/2030', pdf(reddiyatSatirlari({ dosya: '2001', sira: '13', yatiran: ALACAKLI, alici: 'PTT', iban: IBAN(900), aciklama: 'Tebligat Ücretleri Ödemesi', kaynaklar: [['101', 'THS2030/300000001', '14.9.2030', '1.000,00', '85,00']], tutar: '85,00', tarih: '05/11/2030' }))),
  ev('Reddiyat Beyanı', '05/11/2030'),
  iadeMakbuzu('2001', '300000001', '05/11/2030', '650,00', VEKIL, IBAN(1)),
  dekont('2001', '05/11/2030', '13:19', '85,00', 'PTT', IBAN(900)),
  dekont('2001', '05/11/2030', '13:27', '650,00', VEKIL, IBAN(1))
]);
/* 2002: talep evrak açıklamasından bulunur; iade yok; avans iadesi tensibi var */
DOSYA['2002'] = olagan('2002', '300000002').concat([
  ev('Avukat Portal Genel Talebi', '10/11/2030', { udf: AVANS_TALEBI('2002', IBAN(1)) }, null, 'Avans İadesi Talebi'),
  ev('Tensip zaptı', '11/11/2030', { udf: TENSIP_KABUL }, 'Kararla İlişkili Tensip - Genel Haciz Talebi-Avans İadesi Talebi, ')
]);
/* 2003: talepten sonra PTT ödemesi ve borç tahsilatından alacaklıya ödeme var; avans iadesi yok */
DOSYA['2003'] = olagan('2003', '300000003').concat([
  ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2003', IBAN(1)) }),
  ev('Reddiyat makbuzu', '03/11/2030', pdf(reddiyatSatirlari({ dosya: '2003', sira: '13', yatiran: ALACAKLI, alici: 'PTT', iban: IBAN(900), aciklama: 'Fiziki Cevap Pulu Ücretleri Ödemesi', kaynaklar: [['101', 'THS2030/300000003', '14.9.2030', '1.000,00', '40,00']], tutar: '40,00', tarih: '03/11/2030' }))),
  ev('Tahsilat makbuzu', '05/11/2030', pdf(tahsilatSatirlari({ dosya: '2003', sira: '300000033', tutar: '2.000,00', tur: 'Borç Tahsilatı', yatiran: BORCLU, tarih: '05/11/2030' }))),
  ev('Reddiyat makbuzu', '06/11/2030', pdf(reddiyatSatirlari({ dosya: '2003', sira: '14', yatiran: BORCLU, alici: ALACAKLI, iban: IBAN(2), kaynaklar: [['102', 'THS2030/300000033', '5.11.2030', '2.000,00', '1.900,00']], tutar: '1.900,00', tarih: '06/11/2030' }))),
  dekont('2003', '06/11/2030', '09:26', '1.900,00', ALACAKLI, IBAN(2))
]);
/* 2004: iade reddiyatı var, banka dekontu yok */
DOSYA['2004'] = olagan('2004', '300000004').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2004', IBAN(1)) }), iadeMakbuzu('2004', '300000004', '07/11/2030', '735,00', VEKIL, IBAN(1))]);
/* 2005: talep evrakı da iade de yok */
DOSYA['2005'] = olagan('2005', '300000005');
/* 2006: avanstan üçüncü kişiye reddiyat: alıcı yatıran değil, talepteki IBAN değil, talebi imzalayan değil */
DOSYA['2006'] = olagan('2006', '300000006').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2006', IBAN(1)) }), iadeMakbuzu('2006', '300000006', '08/11/2030', '214,35', 'ÜÇÜNCÜ ÖRNEK KİŞİ', IBAN(7)), dekont('2006', '08/11/2030', '11:34', '214,35', 'ÜÇÜNCÜ ÖRNEK KİŞİ', IBAN(7))]);
/* 2007: kapalı dosya; iade alacaklının kendisine */
DOSYA['2007'] = olagan('2007', '300000007', ALACAKLI).concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2007', IBAN(2)) }), iadeMakbuzu('2007', '300000007', '04/11/2030', '735,00', ALACAKLI, IBAN(2)), dekont('2007', '04/11/2030', '15:41', '735,00', ALACAKLI, IBAN(2))]);
/* 2008: talep evrakı dosyada yok, tarihi Excel'den gelir; o tarihten önceki iade sayılmaz */
DOSYA['2008'] = olagan('2008', '300000008').concat([iadeMakbuzu('2008', '300000008', '25/09/2030', '100,00', VEKIL, IBAN(1))]);
/* 2009: alıcı avansı yatıran değil ama reddiyat talepte yazan IBAN'a yapılmış */
DOSYA['2009'] = olagan('2009', '300000009').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2009', IBAN(5)) }), iadeMakbuzu('2009', '300000009', '06/11/2030', '735,00', 'BAŞKA ÖRNEK AVUKAT', IBAN(5)), dekont('2009', '06/11/2030', '14:52', '735,00', 'BAŞKA ÖRNEK AVUKAT', IBAN(5))]);
/* 2010: kaynağı olan tahsilat makbuzu listede yok; alıcı parayı yatıran ve borçlu değil */
DOSYA['2010'] = [ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2010', '') }), iadeMakbuzu('2010', '300000010', '06/11/2030', '500,00', ALACAKLI, IBAN(2)), dekont('2010', '06/11/2030', '10:00', '500,00', ALACAKLI, IBAN(2))];
/* 2011: evrakta makbuz yok ama Tahsilat/Reddiyat sekmesinde talepten sonra reddiyat görünüyor */
DOSYA['2011'] = olagan('2011', '300000011').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2011', IBAN(1)) })]);
TAHRED['2011'] = { tahsilatList: [{ tahsilatTarihi: '14/09/2030', miktar: 1000, tahsilatTuru: 'Masraf Avansı Tahsilatı' }], reddiyatList: [{ reddiyatTarihi: '20/09/2030', miktar: 265, aciklama: 'PTT' }, { reddiyatTarihi: '12/11/2030', miktar: 735, aciklama: '' }] };
/* 2012: talep evrakı var ama avans iadesi değil ("tebligat iade döndü", "avans yatırılmıştır") */
DOSYA['2012'] = olagan('2012', '300000012').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: talepMetni('2012', 'Masraf avansı yatırılmıştır. Tebligatın iade dönmesi nedeniyle borçlunun MERNİS adresine tebligat çıkarılmasını talep ederim.') })]);
/* 2013: kapalı dosya, listede araç sorgusu da istenmiş */
DOSYA['2013'] = olagan('2013', '300000013').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2013', IBAN(1)) })]);
/* 2014: talepten sonraki reddiyat makbuzu okunamıyor */
DOSYA['2014'] = olagan('2014', '300000014').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2014', IBAN(1)) }), ev('Reddiyat makbuzu', '09/11/2030', { bozuk: true })]);
/* 2015: iki ayrı iade reddiyatı, ikisinin de dekontu var; biri makbuz açıklamasından tanınır */
DOSYA['2015'] = olagan('2015', '300000015').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2015', IBAN(1)) }),
  iadeMakbuzu('2015', '300000015', '05/11/2030', '400,00', VEKIL, IBAN(1)), dekont('2015', '05/11/2030', '10:38', '400,00', VEKIL, IBAN(1)),
  iadeMakbuzu('2015', '300000015', '12/11/2030', '250,00', VEKIL, IBAN(1), { aciklama: 'Avans İadesi', sira: '15' }), dekont('2015', '12/11/2030', '16:02', '250,00', VEKIL, IBAN(1))]);
/* 2016: talep bulunamıyor ama dosyada avans iadesi tensibi var */
DOSYA['2016'] = olagan('2016', '300000016').concat([ev('Tensip zaptı', '11/11/2030', { udf: TENSIP_KABUL }, 'Kararla İlişkili Tensip - Genel Haciz Talebi-Avans İadesi Talebi, ')]);
const KAPALI = ['2007', '2013', '2099'];
DOSYA['2099'] = olagan('2099', '300000099');

const giden = [], beklemeler = [];
function yanit(durum, govde) {
  const bayt = govde instanceof Uint8Array ? govde : new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
async function sahteUyap(url, secenek) {
  const g = secenek && secenek.body ? JSON.parse(secenek.body) : {};
  giden.push(url.replace(/\?.*$/, '').replace(/^.*\//, ''));
  if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }]);
  if (/search_phrase_detayli/.test(url)) {
    const kapali = KAPALI.indexOf(g.dosyaSira) !== -1;
    if (g.dosyaDurumKod === 0) return yanit(200, [!kapali && DOSYA[g.dosyaSira] ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' }] : []]);
    return yanit(200, [kapali ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Kapalı (İnfaz)' }] : []]);
  }
  if (/ws_sorgu_bakiyesi/.test(url)) return yanit(200, { sorguKalanIslemSayisi: 5 });
  if (/list_dosya_evraklar/.test(url)) return yanit(200, { tumEvraklar: { 'Dosya Evrakları': g.pageNumber === 1 ? DOSYA[String(g.dosyaId).slice(1)] : [] }, pageTotal: 1 });
  if (/view_document_brd/.test(url)) {
    const id = url.match(/evrakId=([^&]+)/)[1], b = BELGE[id];
    if (!b || b.bozuk) return yanit(200, '<html><body>Belge görüntülenemiyor</body></html>');
    return yanit(200, b.udf ? udf(b.udf) : new TextEncoder().encode('%PDF-sahte ' + id));
  }
  if (/dosya_borclu_list/.test(url)) return yanit(200, [{ kisiKurumId: 1, turu: 0, kisiTumDVO: { adi: 'DENEME', soyadi: 'BORÇLU', tcKimlikNo: '10000000000' } }]);
  if (/dosya_tahsilat_reddiyat_bilgileri/.test(url)) {
    if (g.dosyaTurKod !== 35) throw new Error('dosyaTurKod gönderilmedi');
    return yanit(200, TAHRED[String(g.dosyaId).slice(1)] || { sonuc: [] });
  }
  throw new Error('Beklenmeyen istek: ' + url);
}
const SIMDI = Date.UTC(2030, 11, 1, 9, 0, 0);   /* 01.12.2030 */
function baglantiKur() {
  return U.gercek({
    fetch: sahteUyap, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/', simdi: function () { return SIMDI; },
    bekle: function (ms) { beklemeler.push(ms); return Promise.resolve(); },
    pdfMetni: function (bayt) { const id = new TextDecoder().decode(bayt).replace('%PDF-sahte ', ''); return Promise.resolve(BELGE[id].pdf); }
  });
}

(async function () {
  /* ---------- 1. Evrak adından sınıf ---------- */
  const sinif = function (tur, ek, aciklama) { return U.avansEvrakSinifi({ tur: tur, ekTurleri: ek || '', aciklama: aciklama || '' }); };
  esit('sınıf: Reddiyat makbuzu', sinif('Reddiyat makbuzu'), 'reddiyat');
  esit('sınıf: Reddiyat Makbuzu (büyük harfli)', sinif('Reddiyat Makbuzu'), 'reddiyat');
  esit('sınıf: Reddiyat Banka Ödeme Dekontu', sinif('Reddiyat Banka Ödeme Dekontu'), 'dekont');
  esit('sınıf: Reddiyat Fişi (Posta Reddiyat)', sinif('Reddiyat Fişi (Posta Reddiyat)'), 'fis');
  esit('sınıf: Reddiyat Beyanı ilgisiz', sinif('Reddiyat Beyanı'), null);
  esit('sınıf: Tahsilat makbuzu', sinif('Tahsilat makbuzu'), 'tahsilat');
  esit('sınıf: Masraf Makbuzu ilgisiz', sinif('Masraf Makbuzu'), null);
  esit('sınıf: Avukat Portal Genel Talebi içeriğine bakılır', sinif('Avukat Portal Genel Talebi'), 'genelTalep');
  esit('sınıf: açıklamasında avans iadesi yazan talep', sinif('Avukat Portal Genel Talebi', '', 'Avans İadesi Talebi'), 'talep');
  esit('sınıf: adı avans iade talebi olan evrak', sinif('Avans İade Talebi'), 'talep');
  esit('sınıf: Avukat Portal Haciz Talebi aday değil', sinif('Avukat Portal Haciz Talebi'), null);
  esit('sınıf: Avukat Portal Tebligat Talebi aday değil', sinif('Avukat Portal Tebligat Talebi'), null);
  esit('sınıf: Takip Talebi aday değil', sinif('Takip Talebi'), null);
  esit('sınıf: dilekçe içeriğine bakılır', sinif('Avukat Dilekçesi'), 'genelTalep');
  esit('sınıf: avans iadesi tensibi', sinif('Tensip zaptı', 'Kararla İlişkili Tensip - Genel Haciz Talebi-Avans İadesi Talebi, '), 'tensipAvans');
  esit('sınıf: başka tensip', sinif('Tensip zaptı', 'Kararla İlişkili Tensip - Genel Haciz Talebi-Takibin Kesinleşmesi, '), 'tensip');
  esit('sınıf: Kapalı Tebligat ilgisiz', sinif('Kapalı Tebligat'), null);
  const ekli = U.avansEvraklari([{ evrakId: 7, tur: 'Reddiyat makbuzu', onaylandigiTarih: '05/11/2030', ekEvrakListesi: [{ evrakId: 8, tur: 'Reddiyat Banka Ödeme Dekontu' }] }, { evrakId: 9, tur: 'Kapalı Tebligat', onaylandigiTarih: '05/11/2030' }]);
  esit('ek olarak gelen dekont ayrı satır ve makbuza bağlı; ilgisiz evrak alınmaz', ekli.map(function (e) { return [e.evrakId, e.asinif, e.ust || null, e.tarih]; }), [[7, 'reddiyat', null, '05.11.2030'], [8, 'dekont', 7, '05.11.2030']]);

  /* ---------- 2. Talep metni ---------- */
  let t = U.avansTalebiCoz(AVANS_TALEBI('2001', IBAN(1)));
  esit('talep: IBAN\'lı avans iadesi', [t.avansMi, t.ibanlar, t.imzalayan], [true, [IBAN(1)], VEKIL]);
  esit('talep: "tarafıma iadesini"', U.avansTalebiCoz(AVANS_TALEBI('2001', '')).avansMi, true);
  const talepMi = function (c) { return U.avansTalebiCoz(talepMetni('2001', c)).avansMi; };
  dogru('talep: "avans iadesi talebimizdir"', talepMi('Avans iadesi talebimizdir.'));
  dogru('talep: "artan avansın iade edilmesini"', talepMi('Dosyada artan avansın vekil sıfatıyla tarafıma iade edilmesini talep ederim.'));
  dogru('talep: "iadesi gereken avansın"', talepMi('İadesi gereken avansın hesabıma yatırılmasını talep ederim.'));
  dogru('talep: "avansın hesabıma gönderilmesini"', talepMi('Dosyada kalan avansın aşağıdaki hesabıma gönderilmesini talep ederim.'));
  esit('talep: tebligat iade + avans yatırıldı avans iadesi değil', talepMi('Masraf avansı yatırılmıştır. Tebligatın iade dönmesi nedeniyle yeni adrese tebligat çıkarılmasını talep ederim.'), false);
  esit('talep: avans yatırıldı + ödeme emrinin iadesi avans iadesi değil', talepMi('Masraf avansı yatırılmış olup ödeme emrinin iadesi halinde TK 21 uyarınca tebliğini talep ederim.'), false);
  esit('talep: avans faizi avans iadesi değil', talepMi('Alacağa avans faizi uygulanmasını ve fazla yatan harcın iadesini talep ederim.'), false);
  esit('talep: ilgisiz talep', talepMi('Borçlunun araçlarına haciz konulmasını talep ederim.'), false);
  esit('talep: boş metin', U.avansTalebiCoz('').avansMi, false);

  /* ---------- 3. Makbuz, tahsilat makbuzu, dekont ---------- */
  esit('para: binlikli', U.paraOku('7.346,90 TL'), 7346.9);
  esit('para: kuruşsuz', U.paraOku('1300'), 1300);
  esit('para: noktalı ondalık', U.paraOku('265.0'), 265);
  esit('para: sayı', U.paraOku(735), 735);
  esit('para: okunamayan', U.paraOku('yok'), null);
  const satirdan = function (l) { return U.pdfSatirlari(duzSayfa(l)); };
  let c = U.reddiyatMakbuzuCoz(satirdan(reddiyatSatirlari({ dosya: '2001', sira: '12', dosyaTuru: 'Talimat Dosyası', yatiran: ALACAKLI, alici: VEKIL, iban: IBAN(1), kaynaklar: [['417', 'THS2030/300000077', '19.9.2030', '9.000,00', '7.346,90']], tutar: '7.346,90', tarih: '05/11/2030' })));
  esit('reddiyat makbuzu: alanlar', [c.makbuzMu, c.yatiran, c.alici, c.iban, c.aciklama, c.tutar, c.verilecek, c.tarih, c.dosyaTuru], [true, ALACAKLI, VEKIL, IBAN(1), '', 7346.9, 7346.9, '05.11.2030', 'TALİMAT DOSYASI']);
  esit('reddiyat makbuzu: kaynak tahsilat', c.kaynaklar, [{ no: 'THS2030/300000077', tarih: '19.09.2030', tutar: 9000, reddedilen: 7346.9 }]);
  esit('reddiyat makbuzu: boş açıklamalı kişiye ödeme masraf değil', U.reddiyatMasrafMi(c), false);
  c = U.reddiyatMakbuzuCoz(satirdan(reddiyatSatirlari({ dosya: '2001', sira: '13', yatiran: ALACAKLI, alici: 'PTT', iban: IBAN(900), aciklama: 'Tebligat Ücretleri Ödemesi', kaynaklar: [['101', 'THS2030/300000001', '14.9.2030', '265,00', '265,00']], tutar: '265,00', tarih: '20/09/2030' })));
  esit('reddiyat makbuzu: PTT ödemesi', [c.alici, c.aciklama, U.reddiyatMasrafMi(c)], ['PTT', 'TEBLİGAT ÜCRETLERİ ÖDEMESİ', true]);
  c = U.reddiyatMakbuzuCoz(satirdan(reddiyatSatirlari({ dosya: '2001', sira: '14', yatiran: ALACAKLI, alici: VEKIL, iban: IBAN(1), kaynaklar: [['101', 'THS2030/300000001', '14.9.2030', '600,00', '600,00'], ['102', 'THS2030/300000002', '1.10.2030', '400,00', '135,00']], tutar: '735,00', tarih: '05/11/2030' })));
  esit('reddiyat makbuzu: iki tahsilattan', c.kaynaklar.map(function (k) { return [k.no, k.tarih, k.reddedilen]; }), [['THS2030/300000001', '14.09.2030', 600], ['THS2030/300000002', '01.10.2030', 135]]);
  c = U.reddiyatMakbuzuCoz(['REDDİYAT MAKBUZU', 'SERİ NO : RDY2030', 'Birimi : ÖRNEKKÖY 1. ASLİYE HUKUK MAHKEMESİ', 'Dosya No : 2030/15', 'Alacaklının İsmi : ' + VEKIL, 'Iban No : ' + IBAN(1), 'Açıklama : Gider Avansı İadesi', 'VERİLMESİ LAZIM GELEN : 150,00', '09/11/2030'].join('\n'));
  esit('reddiyat makbuzu: mahkeme veznesi biçimi', [c.alici, c.verilecek, c.kaynaklar.length, c.tarih, U.reddiyatMasrafMi(c), U.reddiyatTuru(c, null).tur], [VEKIL, 150, 0, '09.11.2030', false, 'iade']);
  esit('reddiyat makbuzu: boş metin', [U.reddiyatMakbuzuCoz('').makbuzMu, U.reddiyatMakbuzuCoz('').verilecek], [false, null]);
  let tm = U.tahsilatMakbuzuCoz(satirdan(tahsilatSatirlari({ dosya: '2001', sira: '300000001', tutar: '1.000,00', tur: 'Masraf Avansı Tahsilatı', yatiran: ALACAKLI + ' adına ' + VEKIL, tarih: '14/09/2030' })));
  esit('tahsilat makbuzu: masraf avansı', [tm.makbuzMu, tm.no, tm.tutar, tm.tur, tm.avansMi, tm.yatiran, tm.adina], [true, 'THS2030/300000001', 1000, 'MASRAF AVANSI TAHSİLATI', true, ALACAKLI, VEKIL]);
  const borcT = U.tahsilatMakbuzuCoz(satirdan(tahsilatSatirlari({ dosya: '2003', sira: '300000033', tutar: '2.000,00', tur: 'Borç Tahsilatı', yatiran: BORCLU, tarih: '05/11/2030' })));
  esit('tahsilat makbuzu: borç tahsilatı', [borcT.no, borcT.tutar, borcT.avansMi, borcT.yatiran], ['THS2030/300000033', 2000, false, BORCLU]);
  const dk = U.dekontCoz(satirdan(dekontSatirlari({ dosya: '2001', tarih: '05.11.2030', saat: '13:27', tutar: '7.346,90', alici: VEKIL, iban: IBAN(1) })));
  esit('dekont: alıcı IBAN\'ı (gönderen dairenin IBAN\'ı değil), harf aralıklı tutar', [dk.dekontMu, dk.alici, dk.iban, dk.tarih, dk.saat, dk.tutar], [true, VEKIL, IBAN(1), '05.11.2030', '13:27', 7346.9]);

  /* ---------- 4. Reddiyatın türü ---------- */
  const mk = function (alici, yatiran, aciklama) { return { alici: alici, yatiran: yatiran, aciklama: aciklama || '', iban: IBAN(1), kaynaklar: [] }; };
  esit('tür: avanstan vekile', U.reddiyatTuru(mk(VEKIL, ALACAKLI), tm).tur, 'iade');
  esit('tür: avanstan alacaklıya', U.reddiyatTuru(mk(ALACAKLI, ALACAKLI), tm).tur, 'iade');
  esit('tür: avanstan üçüncü kişiye', U.reddiyatTuru(mk('ÜÇÜNCÜ ÖRNEK KİŞİ', ALACAKLI), tm).tur, 'ucuncu');
  esit('tür: talimat dosyasından asıl dosyaya', U.reddiyatTuru(mk('ÖRNEKKÖY 2. İCRA DAİRESİ 2030/55 İCRA DOSYASI', ALACAKLI), tm).tur, 'iade');
  esit('tür: borç tahsilatından alacaklıya', U.reddiyatTuru(mk(ALACAKLI, BORCLU), borcT).tur, 'diger');
  esit('tür: fazla tahsilatın borçluya iadesi avans iadesi değil', U.reddiyatTuru(mk(BORCLU, BORCLU), borcT).tur, 'diger');
  esit('tür: kaynak bulunamadı', [U.reddiyatTuru(mk(ALACAKLI, ALACAKLI), null).tur, U.reddiyatTuru(mk(ALACAKLI, ALACAKLI), null).ayniKisi], ['bilinmiyor', true]);
  esit('tür: PTT masraf', U.reddiyatTuru(mk('PTT', ALACAKLI, 'TEBLİGAT ÜCRETLERİ ÖDEMESİ'), tm).tur, 'masraf');
  esit('tür: tahsil harcı masraf', U.reddiyatTuru(mk('TAHSİL HARCI HESABI', ALACAKLI), tm).tur, 'masraf');
  esit('tür: açıklamasında avans iadesi yazan', U.reddiyatTuru(mk('BAŞKA ÖRNEK AVUKAT', ALACAKLI, 'MASRAF AVANSI İADESİ'), null).tur, 'iade');
  const kr = U.avansKarariCoz(TENSIP_KABUL);
  esit('karar: avans cümlesi ve kabul', [kr.karar, kr.kabul, kr.ret], ['Dosyada bulunan 735,00 TL avansın alacaklı vekilinin bildirdiği hesaba iadesine karar verildi.', true, false]);
  esit('karar: ret', U.avansKarariCoz('Talep incelendi. Dosyada iadesi gereken avans bulunmadığından talebin reddine karar verildi.').ret, true);
  esit('karar: avans geçmeyen tensip', U.avansKarariCoz('Takibin kesinleşmesine karar verildi.').karar, '');
  const tr = U.tahRedTara(TAHRED['2011']);
  esit('tahsilat/reddiyat sekmesi: satırlar ayrılır', [tr.satir, tr.tahsilatlar.length, tr.reddiyatlar.map(function (x) { return [x.tarih, x.tutar]; })], [3, 1, [['20.09.2030', 265], ['12.11.2030', 735]]]);
  esit('tahsilat/reddiyat sekmesi: tanınmayan biçim', U.tahRedTara({ sonuc: [] }).satir, 0);

  /* ---------- 5. Sorgu, baştan sona ---------- */
  const bag = baglantiKur();
  const calistir = async function (sira, ekIs, baglanti) {
    const b = baglanti || bag;
    const is = Object.assign({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/' + sira, kalemler: ['avans'] }, ekIs || {});
    const dosya = await b.dosyaBul(is);
    const once = giden.length;
    const r = await b.sorgula(dosya, 'avans', is);
    return { r: r, x: r.ek.satir, istekler: giden.slice(once), dosya: dosya };
  };
  const D = U.AVANS_DURUM;
  let s = await calistir('2001');
  esit('2001: iade yapıldı', [s.x.durum, s.x.iadeTarihi, s.x.iadeTutari, s.x.alici, s.x.iban, s.x.dekont], [D.yapildi, '05.11.2030', 650, VEKIL, IBAN(1), '05.11.2030 13:27']);
  esit('2001: talep içeriğinden bulundu', [s.x.talepTarihi, s.x.talepEvraki, s.x.bekleme], ['01.11.2030', 'Avukat Portal Genel Talebi', null]);
  esit('2001: kaynak tahsilat', s.x.kaynak, '14.09.2030 tarihli 1.000,00 TL masraf avansı tahsilatı (THS2030/300000001)');
  esit('2001: özet', s.r.ozet, 'Avans iadesi yapıldı 05.11.2030: 650,00 TL, alıcı ' + VEKIL + ' (banka dekontu var). Talep 01.11.2030.');
  esit('2001: istekler (evrak listesi, talep, 2 makbuz, tahsilat makbuzu, 2 dekont)', s.istekler, ['list_dosya_evraklar.ajx', 'view_document_brd.uyap', 'view_document_brd.uyap', 'view_document_brd.uyap', 'view_document_brd.uyap', 'view_document_brd.uyap', 'view_document_brd.uyap']);
  esit('2001: not boş', s.x.not, '');

  s = await calistir('2002');
  esit('2002: iade yapılmamış', [s.x.durum, s.x.talepTarihi, s.x.bekleme, s.x.iadeTarihi, s.x.iadeTutari], [D.yapilmadi, '10.11.2030', 21, '', null]);
  esit('2002: müdürlük kararı', s.x.karar, '11.11.2030: Dosyada bulunan 735,00 TL avansın alacaklı vekilinin bildirdiği hesaba iadesine karar verildi.');
  esit('2002: not', s.x.not, 'Talepten sonra reddiyat makbuzu yok.');
  esit('2002: istekler (evrak listesi, tensip, tahsilat/reddiyat sekmesi); adından tanınan talep boşuna açılmaz', s.istekler, ['list_dosya_evraklar.ajx', 'view_document_brd.uyap', 'dosya_tahsilat_reddiyat_bilgileri_brd.ajx']);
  dogru('2002: özet bekleme süresini ve kararı söyler', /Avans iadesi yapılmamış: talepten beri 21 gün geçmiş\. Talep 10\.11\.2030\. Müdürlük kararı 11\.11\.2030/.test(s.r.ozet));

  s = await calistir('2003');
  esit('2003: alacak ödemesi avans iadesi sayılmaz', [s.x.durum, s.x.bekleme, s.x.alici], [D.yapilmadi, 30, '']);
  esit('2003: not', s.x.not, 'Talepten sonraki 2 reddiyat makbuzuna bakıldı: 1 masraf ödemesi (PTT, harç), 1 alacak ödemesi. Talepten sonra tensip (müdürlük kararı) yok.');

  s = await calistir('2004');
  esit('2004: iade reddiyatı var, dekont yok', [s.x.durum, s.x.iadeTarihi, s.x.iadeTutari, s.x.dekont], [D.dekontYok, '07.11.2030', 735, '']);
  dogru('2004: not dekontu açıklar', /banka dekontu dosyada görünmüyor/.test(s.x.not));

  s = await calistir('2005');
  esit('2005: talep bulunamadı', [s.x.durum, s.x.talepTarihi, s.x.bekleme], [D.talepYok, '', null]);
  esit('2005: not', s.x.not, 'Dosyada içeriğine bakılacak talep evrakı yok. En yeni 1 reddiyat makbuzuna bakıldı: 1 masraf ödemesi (PTT, harç).');
  const turKaydi = bag.taniKaydi().filter(function (k) { return k.kalem === 'avansEvrakTurleri'; }).pop();
  esit('2005: evrak türleri tanı kaydında (yalnız tür adları)', turKaydi.turler, ['Tahsilat makbuzu', 'Masraf Makbuzu', 'Reddiyat makbuzu', 'Reddiyat Beyanı']);

  s = await calistir('2006');
  esit('2006: üçüncü kişiye reddiyat belirsiz', [s.x.durum, s.x.iadeTarihi, s.x.iadeTutari, s.x.reddiyatTarihi, s.x.reddiyatTutari, s.x.alici], [D.belirsiz, '', null, '08.11.2030', 214.35, 'ÜÇÜNCÜ ÖRNEK KİŞİ']);
  dogru('2006: not nedeni söyler', /08\.11\.2030 tarihli 214,35 TL reddiyat: kaynağı masraf avansı ama alıcı avansı yatıran kişi değil/.test(s.x.not));
  dogru('2006: belirsiz reddiyat için dekont açılmaz', s.istekler.filter(function (u) { return /view_document/.test(u); }).length === 3);

  const onceIstek = giden.length;
  s = await calistir('2007');
  esit('2007: kapalı dosyada iade bulundu', [s.x.durum, s.x.iadeTarihi, s.x.iadeTutari, s.x.alici, s.x.dekont], [D.yapildi, '04.11.2030', 735, ALACAKLI, '04.11.2030 15:41']);
  esit('2007: dosya kapalı işaretli', [s.dosya.kapali, s.dosya.dosyaDurum], [true, 'Kapalı (İnfaz)']);
  dogru('2007: kapalı dosyada hak sayacı sorulmaz', giden.slice(onceIstek).indexOf('ws_sorgu_bakiyesi.ajx') === -1);

  s = await calistir('2008', { talepTarihi: '01.11.2030' });
  esit('2008: talep tarihi Excel\'den, önceki iade sayılmaz', [s.x.durum, s.x.talepTarihi, s.x.talepEvraki, s.x.bekleme], [D.yapilmadi, '01.11.2030', 'Excel listesindeki talep tarihi (talep evrakı bulunamadı)', 30]);
  s = await calistir('2008');
  esit('2008: tarih verilmezse eski iade bulunur, talep yok diye not düşülür', [s.x.durum, s.x.iadeTarihi, s.x.iadeTutari, /^Avans iade talebi evrakı bulunamadı; iade reddiyattan tespit edildi\./.test(s.x.not)], [D.dekontYok, '25.09.2030', 100, true]);

  s = await calistir('2009');
  esit('2009: talepteki IBAN\'a yapılan reddiyat iade', [s.x.durum, s.x.alici, s.x.iban, s.x.dekont], [D.yapildi, 'BAŞKA ÖRNEK AVUKAT', IBAN(5), '06.11.2030 14:52']);
  esit('2009: not nedeni söyler', s.x.not, 'Reddiyat, talepte yazan IBAN\'a yapılmış.');

  s = await calistir('2010');
  esit('2010: kaynak makbuzu yok, alıcı yatıran ve borçlu değil', [s.x.durum, s.x.iadeTutari, s.x.kaynak], [D.yapildi, 500, '14.09.2030 tarihli 1.000,00 TL tahsilat (THS2030/300000010), türü doğrulanamadı']);
  dogru('2010: borçlu listesine bakıldı', s.istekler.indexOf('dosya_borclu_list.ajx') !== -1);

  /* Sekme yanıtı o ana dek üç kez tanınmadı (2002, 2003, 2008): bu bağlantıda bir daha sorulmaz */
  s = await calistir('2011');
  esit('2011: sekme üç kez tanınmadıysa bir daha sorulmaz, sonuç evraka dayanır', [s.x.durum, s.istekler.indexOf('dosya_tahsilat_reddiyat_bilgileri_brd.ajx')], [D.yapilmadi, -1]);
  const bag2 = baglantiKur();
  s = await calistir('2011', null, bag2);
  esit('2011: sekmede makbuzu olmayan reddiyat', [s.x.durum, s.x.bekleme], [D.belirsiz, null]);
  dogru('2011: not', /Tahsilat\/Reddiyat sekmesinde evrak listesinde makbuzu görünmeyen 1 reddiyat var \(12\.11\.2030 735,00 TL\); elle bakın\./.test(s.x.not));

  s = await calistir('2012');
  esit('2012: ilgisiz talep avans talebi sayılmaz', [s.x.durum, s.x.talepTarihi], [D.talepYok, '']);
  dogru('2012: not', /^Son 1 talep evrakının içeriğine bakıldı, avans iadesi talebi çıkmadı\./.test(s.x.not));

  s = await calistir('2014');
  esit('2014: okunamayan makbuz belirsiz', [s.x.durum, /1 reddiyat makbuzu okunamadı/.test(s.x.not)], [D.belirsiz, true]);

  s = await calistir('2015');
  esit('2015: iki iade toplanır, en yenisi yazılır', [s.x.durum, s.x.iadeTarihi, s.x.iadeTutari, s.x.dekont, s.x.aciklama], [D.yapildi, '12.11.2030', 650, '12.11.2030 16:02', 'AVANS İADESİ']);
  dogru('2015: not iki iadeyi sayar', /2 iade reddiyatı: 12\.11\.2030 250,00 TL; 05\.11\.2030 400,00 TL\./.test(s.x.not));

  s = await calistir('2016');
  esit('2016: tarih avans iadesi tensibinden', [s.x.durum, s.x.talepTarihi, s.x.talepEvraki, s.x.bekleme, /^11\.11\.2030: Dosyada bulunan/.test(s.x.karar)], [D.yapilmadi, '11.11.2030', 'Avans iadesi tensibi (talep evrakı bulunamadı)', 20, true]);

  /* Sekme yanıtı bir kez tanındıysa sonraki dosyalarda sorulmaya devam eder (tanınmayan yanıtlar araya girse de) */
  for (const n of ['2002', '2003', '2005', '2016']) s = await calistir(n, null, bag2);
  dogru('sekme bir kez tanındıysa sorulmaya devam eder', s.istekler.indexOf('dosya_tahsilat_reddiyat_bilgileri_brd.ajx') !== -1);
  esit('talep bulunamayan dosyada sekme sorulmaz', (await calistir('2005', null, bag2)).istekler.indexOf('dosya_tahsilat_reddiyat_bilgileri_brd.ajx'), -1);
  /* Adından tanınan talep, alıcısı avansı yatıran olmayan bir reddiyat çıkınca okunur (talepteki IBAN'a bakmak için) */
  DOSYA['2017'] = olagan('2017', '300000017').concat([ev('Avukat Portal Genel Talebi', '01/11/2030', { udf: AVANS_TALEBI('2017', IBAN(5)) }, null, 'Avans İadesi Talebi'), iadeMakbuzu('2017', '300000017', '06/11/2030', '735,00', 'BAŞKA ÖRNEK AVUKAT', IBAN(5)), dekont('2017', '06/11/2030', '14:52', '735,00', 'BAŞKA ÖRNEK AVUKAT', IBAN(5))]);
  s = await calistir('2017');
  esit('2017: adından tanınan talep gerektiğinde okunur', [s.x.durum, s.x.iban, s.x.not, s.istekler.filter(function (u) { return /view_document/.test(u); }).length], [D.yapildi, IBAN(5), 'Reddiyat, talepte yazan IBAN\'a yapılmış.', 4]);

  /* Hak sayacı: haktan düşen sorgu istenmediyse okunmaz; istenirse sonradan okunabilir */
  let onceHak = giden.length;
  const hakIs = { daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/2001', kalemler: ['avans'] };
  const hakDosya = await bag.dosyaBul(hakIs, { hakOku: false });
  esit('hak sayacı: istenmezse okunmaz', [giden.slice(onceHak).indexOf('ws_sorgu_bakiyesi.ajx'), hakDosya.kalanHak, !!hakDosya.hakOkundu], [-1, undefined, false]);
  onceHak = giden.length;
  esit('hak sayacı: sonradan okunur', [await bag.hakOku(hakDosya), hakDosya.kalanHak, hakDosya.hakOkundu, giden.slice(onceHak)], [5, 5, true, ['ws_sorgu_bakiyesi.ajx']]);
  onceHak = giden.length;
  const hakDosya2 = await bag.dosyaBul(hakIs);
  esit('hak sayacı: seçenek verilmezse eskisi gibi okunur', [giden.slice(onceHak).indexOf('ws_sorgu_bakiyesi.ajx') !== -1, hakDosya2.kalanHak], [true, 5]);

  /* Kapalı dosya avans iadesi istenmediyse eskisi gibi açılmaz */
  let kapaliHata = null;
  try { await bag.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/2099', kalemler: ['maas'] }); } catch (e) { kapaliHata = e; }
  esit('kapalı dosya: avans istenmediyse KAPALI', [kapaliHata && kapaliHata.kod, kapaliHata && kapaliHata.message], ['KAPALI', 'Kapalı (İnfaz)']);
  dogru('istekler arasında bekleme uygulanıyor', beklemeler.length > 20);

  /* ---------- 6. Sorgu türü metni ve Excel listesi ---------- */
  esit('tür: avans iadesi', K.kalemleriBul('Avans iadesi', []), ['avans']);
  esit('tür: kullanıcının cümlesi', K.kalemleriBul('avans iade talebi gönderilmiş dosyalarda iade yapılıp yapılmadığı', []), ['avans']);
  esit('tür: "ödeme durumu" avansa ait, kapanma sayılmaz', K.kalemleriBul('masraf avansı iadesi ödeme durumu', []), ['avans']);
  esit('tür: avans iadesi ve tebligat', K.kalemleriBul('Avans iadesi, tebligat', []), ['tebligat', 'avans']);
  esit('tür: kapanma tek başına değişmedi', K.kalemleriBul('Kapanma kontrolü', []), ['kapanma']);
  esit('tür: maaş haczi tebligatı değişmedi', K.kalemleriBul('Maaş haczi tebligatı', []), ['maas']);
  esit('tür: malvarlığı değişmedi', K.kalemleriBul('Malvarlığı', []), ['arac', 'tapu', 'sgk', 'banka']);
  const liste = [['İcra Dairesi', 'Dosya No', 'Borçlu', 'Avans İade Talep Tarihi']].concat(
    ['2001', '2002', '2003', '2004', '2005', '2006', '2007', '2009', '2010', '2011', '2012', '2014', '2015', '2016'].map(function (n) { return ['Örnekköy 1. İcra Dairesi', '2030/' + n, BORCLU, '']; }),
    [['Örnekköy 1. İcra Dairesi', '2030/2008', BORCLU, new Date(Date.UTC(2030, 10, 1))], ['Örnekköy 1. İcra Dairesi', '2030/2050', BORCLU, '03.11.2030'], ['Örnekköy 9. İcra Dairesi', '2030/2051', BORCLU, 'bilinmiyor']]);
  const cikan = K.isleriCikar(liste, ['avans']);
  esit('liste: dosya sayısı ve kalem', [cikan.isler.length, cikan.isler[0].kalemler], [17, ['avans']]);
  esit('liste: talep tarihi sütunu (tarih hücresi, yazı, tarih olmayan)', cikan.isler.slice(-3).map(function (i) { return i.talepTarihi || ''; }), ['01.11.2030', '03.11.2030', '']);
  esit('liste: talep sütununun adı bildirilir', cikan.sutun.talep, '"Avans İade Talep Tarihi"');
  esit('liste: talep tarihi olmayan listede sütun bildirilmez', K.isleriCikar([['İcra Dairesi', 'Dosya No'], ['Örnekköy 1. İcra Dairesi', '2030/2001']], ['avans']).sutun.talep, undefined);

  /* ---------- 7. Motor ve sonuç Excel'i ---------- */
  const kuyruk = K.olustur({ adaptor: baglantiKur(), bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 0 }, enAzAralik: 0 });
  kuyruk.yukle(cikan.isler);
  kuyruk.yukle([{ anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', '2030/2013'), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/2013', borclu: BORCLU, kalemler: ['arac', 'avans'] }]);
  const gidenOnce = giden.length;
  await kuyruk.baslat();
  const isler = kuyruk.veri().isler, bul = function (n) { return isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  const dr = kuyruk.durum();
  esit('motor: sayılar', [dr.toplam, dr.tamam, dr.kismi, dr.bulunamadi, dr.atlandi, dr.kapali, dr.hata], [18, 15, 1, 1, 1, 0, 0]);
  esit('motor: kapalı dosya avans için sorgulandı', [bul('2007').durum, bul('2007').dosyaDurumu, bul('2007').sonuc.avans.ek.durum], ['tamam', 'Kapalı (İnfaz)', D.yapildi]);
  esit('motor: kapalı dosyada öteki sorgu yapılmaz', [bul('2013').durum, Object.keys(bul('2013').sonuc), bul('2013').not], ['kismi', ['avans'], 'Malvarlığında yalnız araç sorgusu istendi; Dosya UYAP\'ta kapalı: yalnız avans iadesine bakıldı, öteki 1 sorgu yapılmadı']);
  dogru('motor: kapalı dosyada borçlu sorgusu gitmedi', giden.slice(gidenOnce).every(function (u) { return !/borclu_bilgileri/.test(u); }));
  dogru('motor: yalnız avans iadesi istenen listede hak sayacı hiç sorulmaz', giden.slice(gidenOnce).indexOf('ws_sorgu_bakiyesi.ajx') === -1);

  /* Motor, bağlantı kendisi bekliyorsa çağrılar arasında ikinci kez beklemez; beklemiyorsa (deneme bağlantısı) bekler */
  const bekleSay = { kendi: 0, yok: 0 };
  const sahteBag = function (kendiBekler, kayit) {
    return { kendiBekler: kendiBekler, hazir: true,
      dosyaBul: async function (is, s) { kayit.push('bul:' + (s && s.hakOku)); return { dosyaId: 'X', dosyaDurum: 'Açık' }; },
      hakOku: async function (dosya) { kayit.push('hak'); dosya.hakOkundu = true; dosya.kalanHak = 0; return 0; },
      sorgula: async function (dosya, k) { kayit.push('sorgu:' + k); return { deger: 'bilinmiyor', ozet: 'x' }; } };
  };
  const isKur = function (no, kalemler) { return { anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', no), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: no, borclu: BORCLU, kalemler: kalemler }; };
  let kayit = [];
  let km = K.olustur({ adaptor: sahteBag(true, kayit), bekle: function () { bekleSay.kendi++; return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 8 } });
  km.yukle([isKur('2030/3301', ['avans']), isKur('2030/3302', ['kapanma', 'avans'])]);
  await km.baslat();
  esit('motor: bağlantı kendisi bekliyorsa ayrıca beklemez, hak sayacını istemez', [bekleSay.kendi, kayit], [0, ['bul:false', 'sorgu:avans', 'bul:false', 'sorgu:kapanma', 'sorgu:avans']]);
  kayit = [];
  km = K.olustur({ adaptor: sahteBag(false, kayit), bekle: function () { bekleSay.yok++; return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 8 } });
  km.yukle([isKur('2030/3303', ['avans'])]);
  await km.baslat();
  esit('motor: beklemeyen bağlantıda eskisi gibi her çağrıdan sonra bekler', [bekleSay.yok, kayit], [2, ['bul:false', 'sorgu:avans']]);
  /* Haktan düşen sorgu istenirse sayaç dosya bulunurken istenir; dosya sayaç okunmadan bulunmuşsa sorgudan önce okunur ve hak yoksa sorgu yapılmaz */
  kayit = [];
  km = K.olustur({ adaptor: sahteBag(true, kayit), bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 8 } });
  km.yukle([isKur('2030/3304', ['arac', 'avans'])]);
  await km.baslat();
  const hakIsi = km.veri().isler[0];
  esit('motor: hak bitmişse haktan düşen sorgu yapılmaz (ücretli sorgu başlamaz)', [kayit, hakIsi.durum, Object.keys(hakIsi.sonuc), /günlük ücretsiz sorgu hakkı dolduğu için atlandı/.test(hakIsi.not)], [['bul:true', 'hak', 'sorgu:avans'], 'kismi', ['avans'], true]);
  esit('motor: Excel\'deki talep tarihi sorguya ulaştı', bul('2008').sonuc.avans.ek.satir.talepTarihi, '01.11.2030');
  const sayfalar = kuyruk.sonucSayfalari(false);
  esit('Excel: başka sorgu da istenmiş listede planlayıcının sayfası önde', sayfalar.map(function (p) { return p.ad; }), ['Sorgu Sonuçları', 'Avans İadesi']);
  const ana = sayfalar[0], av = sayfalar[1];
  esit('Excel: avans sayfası başlıkları', av.satirlar[0], ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'İade Tarihi', 'İade Tutarı (TL)', 'Alıcı', 'IBAN', 'Banka Dekontu (EFT)', 'Talep Tarihi', 'Talepten Beri (gün)', 'Talep Evrakı', 'Müdürlük Kararı', 'Reddiyat Açıklaması', 'Kaynak Tahsilat', 'Dosya Durumu', 'Kontrol Tarihi', 'Not']);
  esit('Excel: her dosyaya bir satır', av.satirlar.length - 1, 18);
  dogru('Excel: her satır başlık kadar hücre', av.satirlar.every(function (r) { return r.length === 18; }) && av.genislikler.length === 18);
  const satir = function (n) { return av.satirlar.filter(function (r) { return r[1] === '2030/' + n; })[0]; };
  const iso = function (v) { return v instanceof Date ? v.toISOString().slice(0, 10) : v; };
  esit('Excel: 2001 satırı', satir('2001').slice(3, 12).map(iso), [D.yapildi, '2030-11-05', 650, VEKIL, IBAN(1), '05.11.2030 13:27', '2030-11-01', '', 'Avukat Portal Genel Talebi']);
  esit('Excel: 2002 satırı', satir('2002').slice(3, 12).map(iso), [D.yapilmadi, null, '', '', '', '', '2030-11-10', 21, 'Avukat Portal Genel Talebi']);
  esit('Excel: kapalı dosyanın durumu', [satir('2007')[15], satir('2001')[15]], ['Kapalı (İnfaz)', 'Açık']);
  esit('Excel: bulunamayan dosya', [satir('2050')[3], iso(satir('2050')[9])], ['DOSYA BULUNAMADI', '2030-11-03']);
  esit('Excel: dairesi tanınmayan dosya', satir('2051')[3], 'ATLANDI');
  esit('Excel: ana sayfanın ilk 21 sütunu yerinde, avans özeti en sonda', [ana.satirlar[0].slice(0, 3), ana.satirlar[0][18], ana.satirlar[0][20], ana.satirlar[0][21], ana.satirlar[0].length, ana.genislikler.length], [['İcra Dairesi', 'Dosya No', 'Borçlu'], 'Dosya Durumu', 'Not', 'Avans İadesi', 22, 22]);
  const anaSatir = ana.satirlar.filter(function (r) { return r[1] === '2030/2001'; })[0];
  esit('Excel: ana sayfada avans özeti', anaSatir[21], 'Avans iadesi yapıldı 05.11.2030: 650,00 TL, alıcı ' + VEKIL + ' (banka dekontu var). Talep 01.11.2030.');

  /* Maaş haczi de istenmiş karışık listede sütun sırası: maaş 22., avans 23. sütun; sayfalar: ana, maaş, avans */
  const k2 = K.olustur({ adaptor: U.SAHTE, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 0 }, enAzAralik: 0 });
  k2.yukle([1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return { anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', '2030/30' + n), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/30' + n, borclu: BORCLU, kalemler: ['arac', 'maas', 'avans'] }; }));
  await k2.baslat();
  const p2 = k2.sonucSayfalari(true);
  esit('karışık liste: sayfa sırası', p2.map(function (p) { return p.ad; }), ['Sorgu Sonuçları', 'Maaş Haczi Tebligatı', 'Avans İadesi']);
  esit('karışık liste: sondaki sütunlar', p2[0].satirlar[0].slice(21), ['Maaş Haczi Tebligatı', 'Avans İadesi']);
  dogru('sahte bağlantı: avans sonucu sahte diye işaretli', p2[2].satirlar.slice(1).every(function (r) { return /^SAHTE SONUÇ/.test(r[17]); }) && /\(sahte\)$/.test(p2[0].satirlar[1][22]));
  /* Yalnız avans iadesi istenmiş listede avans sayfası önde: indirilen dosyanın adı da ondan gelir */
  const k4 = K.olustur({ adaptor: U.SAHTE, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 0 }, enAzAralik: 0 });
  k4.yukle([1, 2, 3].map(function (n) { return { anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', '2030/32' + n), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/32' + n, borclu: BORCLU, kalemler: ['avans'] }; }));
  await k4.baslat();
  esit('yalnız avans listesi: avans sayfası önde', k4.sonucSayfalari(true).map(function (p) { return p.ad; }), ['Avans İadesi', 'Sorgu Sonuçları']);
  /* Avans istenmemiş listede sayfa ve sütun eklenmez */
  const k3 = K.olustur({ adaptor: U.SAHTE, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 0 }, enAzAralik: 0 });
  k3.yukle([{ anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', '2030/3101'), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/3101', borclu: BORCLU, kalemler: ['arac', 'tapu', 'banka', 'sgk'] }]);
  await k3.baslat();
  esit('avanssız liste: tek sayfa, 21 sütun', [k3.sonucSayfalari(true).length, k3.sonucSayfalari(true)[0].satirlar[0].length, k3.avansSayfasi(true)], [1, 21, null]);

  if (process.argv[2]) {
    fs.writeFileSync(process.argv[2], Buffer.from(await Y.bayt(sayfalar, { paylasimliMetin: true })));
    console.log('Excel yazıldı: ' + process.argv[2]);
  }
  console.log((kalan ? 'KALDI' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.log('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : JSON.stringify(e))); process.exit(1); });

  } });

  /* ===== test-maas.js (eklenti 0.9.1, değiştirilmeden) ===== */
  testler.push({ ad: "test-maas.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: maaş haczi tebligatı sorgusunun testleri
 *
 * Çalıştırma:  node test/test-maas.js [çıktı.xlsx]
 * UYAP'a bağlanmaz. Bütün adlar, numaralar, barkodlar ve metinler uydurmadır; sahte bir "UYAP" (fetch) ile
 * sorgu baştan sona çalıştırılır. İkinci parametre verilirse üretilen sonuç Excel'i o yola yazılır.
 */
'use strict';
const zlib = require('zlib');
const fs = require('fs');

globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../kuyruk.js');
require('../adaptor.js');
const U = globalThis.UyapBaglanti, K = globalThis.SorguKuyrugu, Y = globalThis.ExcelYazici;

let gecen = 0, kalan = 0;
function esit(ad, gercek, beklenen) {
  const a = JSON.stringify(gercek), b = JSON.stringify(beklenen);
  if (a === b) { gecen++; return; }
  kalan++;
  console.log('KALDI  ' + ad + '\n   beklenen: ' + b + '\n   gelen:    ' + a);
}
function dogru(ad, kosul) { esit(ad, !!kosul, true); }

/* ---------- uydurma belgeler ---------- */
function udf(metin) {
  const veri = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[' + metin + ']]></content><properties><pageFormat/></properties></template>', 'utf8');
  const sikisik = zlib.deflateRawSync(veri), ad = Buffer.from('content.xml'), crc = zlib.crc32(veri);
  const yerel = Buffer.alloc(30); yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(8, 8); yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(sikisik.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46); merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(20, 4); merkez.writeUInt16LE(20, 6); merkez.writeUInt16LE(8, 10); merkez.writeUInt32LE(crc, 16); merkez.writeUInt32LE(sikisik.length, 20); merkez.writeUInt32LE(veri.length, 24); merkez.writeUInt16LE(ad.length, 28); merkez.writeUInt32LE(0, 42);
  const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + sikisik.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, sikisik, merkez, ad, son]));
}
function muzekkereMetni(isverenSatirlari, baslikli, borclu) {
  return ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/1001 ESAS', '03/11/2030'].concat(isverenSatirlari).concat(baslikli ? ['MAAŞ HACİZ MÜZEKKERESİ'] : []).concat([
    'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'VEKİLİ : Av. DENEME VEKİL', 'BORÇLU : ' + (borclu || 'DENEME BORÇLU'), 'BORÇ MİKTARI : 12.345,67 TL',
    'Yukarıda adı yazılı borçlunun kurumunuzdan/iş yerinizden almakta olduğu maaş veya ücretinin 1/4\'ünün haczine karar verilmiştir.',
    'Kesintilerin yapılarak dosyamıza gönderilmesi, İ.İ.K\'nun 355. maddesi gereğince bir hafta içinde bildirilmesi rica olunur.', 'İcra Müdür Yardımcısı'
  ]).join('\n');
}
const IHBARNAME = ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/1001 ESAS', 'ÖRNEK BANKASI A.Ş. GENEL MÜDÜRLÜĞÜ', 'BİRİNCİ HACİZ İHBARNAMESİ (İİK 89/1)', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : DENEME BORÇLU',
  'Borçlunun bankanız nezdindeki hak ve alacakları (Maaş Hesabı Hariç) haczedilmiştir.'].join('\n');
const ARAC_YAZISI = ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/1008 ESAS', 'ÖRNEKKÖY TRAFİK TESCİL ŞUBE MÜDÜRLÜĞÜNE', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : DENEME BORÇLU',
  'Borçlu adına kayıtlı 34 ABC 001 plakalı aracın kaydına haciz konulmasına karar verilmiştir.'].join('\n');
const GENEL_ILGISIZ = ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/1006 ESAS', 'ÖRNEKKÖY VERGİ DAİRESİ MÜDÜRLÜĞÜNE', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : DENEME BORÇLU', 'Borçlunun vergi kaydının bildirilmesi rica olunur.'].join('\n');

/* Tebligat evrakının PDF metin öğeleri (gerçek evrakın düzenine göre: etiket solda, blok sağında, barkod yıldızlar arasında) */
function tebligatSayfasi(o) {
  const l = [{ m: 'T.C.', x: 260, y: 800 }, { m: 'ÖRNEKKÖY 1. İCRA DAİRESİ', x: 200, y: 786 }, { m: '*' + o.barkod + '*', x: 400, y: 760 }, { m: 'Adı ve Soyadı:', x: 40, y: 700 }];
  o.blok.forEach(function (s, i) { l.push({ m: s, x: 150, y: 700 - i * 12 }); });
  l.push({ m: 'Tebligatı Çıkaran Merci', x: 40, y: 620 }, { m: 'Örnekköy 1. İcra Dairesi 2030/1001', x: 150, y: 620 });
  l.push({ m: 'BU ZARFTA', x: 40, y: 560 }, { m: o.icerik, x: 110, y: 560 }, { m: 'VARDIR.', x: 300, y: 560 });
  return [l];
}
function duzSayfa(satirlar) { return [satirlar.map(function (s, i) { return { m: s, x: 40, y: 780 - i * 14 }; })]; }
function mazbataSayfasi(barkod, muhatap, ulasma, teblig) {
  return duzSayfa(['ELEKTRONİK TEBLİGAT MAZBATASI', 'Barkod No: ' + barkod, 'Muhatap: ' + muhatap, 'Muhatabın elektronik tebligat adresine ulaştığı tarih: ' + ulasma].concat(teblig ? ['Tebliğ Tarihi: ' + teblig] : []));
}
function ptt(adimlar) { return { sonucAciklama: 'Başarılı', dongu: adimlar.map(function (a, i) { return { siraNo: i + 1, ITARIH: a[0], ISLEM: a[1], IMERK: 'ÖRNEKKÖY PDM' }; }) }; }

/* ---------- sahte UYAP ---------- */
let evrakNo = 5000;
function ev(tur, tarih, belge, ek) {
  const e = { evrakId: String(++evrakNo), tur: tur, onaylandigiTarih: tarih + ' 10:15', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi' };
  if (ek) e.ekEvrakListesi = [{ ekTuru: ek }];
  if (belge) BELGE[e.evrakId] = belge;
  return e;
}
const BELGE = {}, PTT = {};
const TENSIP_EKI = 'Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, ';
const odemeEmri = function (tarih) {
  return [ev('Kapalı Tebligat', tarih, { pdf: tebligatSayfasi({ barkod: '2799999999999', blok: ['DENEME BORÇLU', 'TC: 1*********0', 'Örnek Mah. Deneme Sk. No:1 Örnekköy'], icerik: 'Örnek 7 Ödeme Emri' }) }), ev('Tebliğ Mazbatası', tarih.replace(/^\d\d/, '20'))];
};
const bankaYazilari = function (tarih, n) {
  const l = [];
  for (let i = 0; i < n; i++) {
    l.push(ev('İcra Daireleri Haciz Tebliğ Yazısı', tarih, { udf: IHBARNAME }));
    l.push(ev('Kapalı Tebligat', tarih, { pdf: tebligatSayfasi({ barkod: '509999999900' + i, blok: ['ÖRNEK BANKASI A.Ş.', '[25999-00000-0000' + i + ']'], icerik: 'İcra Daireleri Haciz Tebliğ Yazısı' }) }));
    l.push(ev('Kapalı E-Tebliğ Mazbatası', tarih.replace(/^\d\d/, '10'), { pdf: mazbataSayfasi('509999999900' + i, 'ÖRNEK BANKASI A.Ş.', '06/11/2030 09:00', '11/11/2030') }));
  }
  return l;
};

const DOSYA = {};
/* 1001: PTT tebligatı, tebliğ edilmiş; ödeme emri tebligatı ve bankalara 89/1 de var */
DOSYA['1001'] = odemeEmri('02/09/2030').concat([
  ev('Avukat Portal Haciz Talebi', '01/11/2030'), ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI),
  ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni(['ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ'], true) }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000011', blok: ['ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ', 'Sanayi Mah. Fabrika Cad. No:12 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) })
]).concat(bankaYazilari('05/11/2030', 4)).concat([ev('Maaş Bilgisi Evrakı', '13/11/2030'), ev('Tebliğ Mazbatası', '12/11/2030')]);
PTT['2700000000011'] = ptt([['04/11/2030', 'KABUL EDİLDİ'], ['09/11/2030', 'TESLİM EDİLDİ İşyerinde Daimi Çalışanına / A*** B***'], ['12/11/2030', 'TESLİM EDİLDİ Mazbata Göndericisine']]);
/* 1002: e-tebligat, iki mazbatası var; aynı günlerde bankaların e-tebliğ mazbataları da var */
DOSYA['1002'] = [ev('Tensip zaptı', '02/11/2030', null, 'Kararla İlişkili Tensip - Genel Haciz Talebi-Araç Haczi Talebi, Banka Haczi Talebi, Maaş Haczi Talebi, '),
  ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni(['ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ'], false) })]
  .concat(bankaYazilari('03/11/2030', 3)).concat([
    ev('Kapalı Tebligat', '05/11/2030', { pdf: tebligatSayfasi({ barkod: '5000000000022', blok: ['ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED', 'ŞİRKETİ [25999-12345-67890]'], icerik: 'Haciz Karar Yazısı' }) }),
    ev('Kapalı E-Tebliğ Mazbatası', '06/11/2030', { pdf: mazbataSayfasi('5000000000022', 'ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ', '06/11/2030 09:12', '') }),
    ev('Kapalı E-Tebliğ Mazbatası', '11/11/2030', { pdf: mazbataSayfasi('5000000000022', 'ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ', '06/11/2030 09:12', '11/11/2030') })
  ]);
/* 1003: e-tebligat çıkmış, mazbatası yok */
DOSYA['1003'] = [ev('Tensip zaptı', '20/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '20/11/2030', { udf: muzekkereMetni(['ÖRNEKKÖY BELEDİYE BAŞKANLIĞI'], true) }),
  ev('Kapalı Tebligat', '21/11/2030', { pdf: tebligatSayfasi({ barkod: '5000000000033', blok: ['ÖRNEKKÖY BELEDİYE BAŞKANLIĞI [35999-11111-22222]'], icerik: 'Haciz Karar Yazısı' }) })];
/* 1004: maaş haczi tensibi var, müzekkere yok */
DOSYA['1004'] = odemeEmri('02/09/2030').concat([ev('Avukat Portal Haciz Talebi', '01/11/2030'), ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI)]);
/* 1005: maaş haczi yok; ödeme emri tebligatı ve 89/1 var */
DOSYA['1005'] = odemeEmri('02/09/2030').concat(bankaYazilari('05/11/2030', 2));
/* 1006: müzekkere "İcra Dairesi Genel Yazı" olarak yazılmış; ilgisiz bir genel yazı da var; PTT iade */
DOSYA['1006'] = [ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI), ev('İcra Dairesi Genel Yazı', '04/11/2030', { udf: GENEL_ILGISIZ }),
  ev('İcra Dairesi Genel Yazı', '03/11/2030', { udf: muzekkereMetni(['ÖRNEK YAPI MARKET', 'TİCARET LİMİTED ŞİRKETİ\'NE'], true) }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2799999999998', blok: ['ÖRNEKKÖY VERGİ DAİRESİ MÜDÜRLÜĞÜ', 'Merkez Mah. No:1 Örnekköy'], icerik: 'İcra Dairesi Genel Yazı' }) }),
  ev('Kapalı Tebligat', '06/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000066', blok: ['ÖRNEK YAPI MARKET TİCARET LİMİTED ŞİRKETİ', 'Çarşı Mah. Pazar Sk. No:3 Örnekköy'], icerik: 'İcra Dairesi Genel Yazı' }) })];
PTT['2700000000066'] = ptt([['06/11/2030', 'KABUL EDİLDİ'], ['10/11/2030', 'İADE Tanınmıyor'], ['14/11/2030', 'İADE Göndericisine Teslim Edildi']]);
/* 1007: iki işverene iki müzekkere: yenisi e-tebligat (mazbata bekliyor), eskisi PTT (yolda) */
DOSYA['1007'] = [ev('Tensip zaptı', '01/10/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '02/10/2030', { udf: muzekkereMetni(['ÖRNEK MOBİLYA A.Ş.'], true) }),
  ev('Kapalı Tebligat', '03/10/2030', { pdf: tebligatSayfasi({ barkod: '2700000000077', blok: ['ÖRNEK MOBİLYA A.Ş.', 'Organize San. 2. Cad. No:8 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) }),
  ev('Tensip zaptı', '14/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '15/11/2030', { udf: muzekkereMetni(['DENEME GIDA SANAYİ A.Ş.'], true) }),
  ev('Kapalı Tebligat', '15/11/2030', { pdf: tebligatSayfasi({ barkod: '5000000000078', blok: ['DENEME GIDA SANAYİ A.Ş. [25999-33333-44444]'], icerik: 'Haciz Karar Yazısı' }) })];
PTT['2700000000077'] = ptt([['03/10/2030', 'KABUL EDİLDİ'], ['05/10/2030', 'DAĞITIMA ÇIKARILDI']]);
/* 1008: "Haciz Karar Yazısı" var ama araç haczi yazısı; maaş haczi yok */
DOSYA['1008'] = [ev('Haciz Karar Yazısı', '03/11/2030', { udf: ARAC_YAZISI }), ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000088', blok: ['ÖRNEKKÖY TRAFİK TESCİL ŞUBE MÜDÜRLÜĞÜ'], icerik: 'Haciz Karar Yazısı' }) })];
/* 1009: tebligatın alıcısı müzekkeredeki adla tutmuyor (şube adı), zarfın içeriği tutuyor */
DOSYA['1009'] = [ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni(['İLGİLİ İŞVEREN: DENEME İNŞAAT TAAHHÜT A.Ş.'], true) }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000099', blok: ['DNM İNŞ. ŞANTİYE ŞEFLİĞİ', 'Şantiye Yolu No:5 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) })];
PTT['2700000000099'] = { errorCode: '-1', sonucAciklama: 'SİSTEM HATASI' };
/* 1011: müzekkere okunamıyor (bozuk belge); tebligat zarf içeriğinden bulunur */
DOSYA['1011'] = [ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '03/11/2030', { bozuk: true }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000111', blok: ['ÖRNEK OTOMOTİV A.Ş.', 'Sanayi Sitesi No:9 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) })];
PTT['2700000000111'] = ptt([['04/11/2030', 'KABUL EDİLDİ'], ['08/11/2030', 'TESLİM EDİLDİ Kendisine']]);
/* 1012: evrak isteğinde bir kez "Eş zamanlı..." yanıtı gelir, yeniden denenir */
DOSYA['1012'] = [ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni(['ÖRNEK TURİZM A.Ş.'], true), mesgul: 1 }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000122', blok: ['ÖRNEK TURİZM A.Ş.', 'Sahil Cad. No:2 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) })];
PTT['2700000000122'] = ptt([['04/11/2030', 'KABUL EDİLDİ'], ['07/11/2030', 'TESLİM EDİLDİ Kendisine']]);
/* 1013: evrak listesi iki sayfa; müzekkere ikinci sayfada */
DOSYA['1013'] = { sayfalar: [bankaYazilari('05/11/2030', 2), [ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni(['ÖRNEK ENERJİ A.Ş.'], true) })]] };
/* 1014: "Haciz Karar Yazısı" müzekkere; sonrasında ilgisiz genel yazılar var, onlar açılmaz */
DOSYA['1014'] = [ev('Tensip zaptı', '02/11/2030', null, TENSIP_EKI), ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni(['ÖRNEK KARGO A.Ş.'], true) }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000144', blok: ['ÖRNEK KARGO A.Ş.', 'Depo Yolu No:4 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) }),
  ev('İcra Dairesi Genel Yazı', '10/11/2030', { udf: GENEL_ILGISIZ }), ev('İcra Dairesi Genel Yazı', '11/11/2030', { udf: GENEL_ILGISIZ }), ev('İcra Dairesi Genel Yazı', '12/11/2030', { udf: GENEL_ILGISIZ })];
PTT['2700000000144'] = ptt([['04/11/2030', 'KABUL EDİLDİ'], ['06/11/2030', 'TESLİM EDİLDİ Kendisine']]);
const KAPALI = ['1010'];

const giden = [], beklemeler = [];
function yanit(durum, govde) {
  const bayt = govde instanceof Uint8Array ? govde : new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
async function sahteUyap(url, secenek) {
  const g = secenek && secenek.body ? JSON.parse(secenek.body) : {};
  giden.push(url.replace(/\?.*$/, '') + (g.pageNumber ? '#' + g.pageNumber : ''));
  if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }, { birimAdi: 'Örnekköy 2. İcra Dairesi', birimId: '200' }]);
  if (/search_phrase_detayli/.test(url)) {
    const kapali = KAPALI.indexOf(g.dosyaSira) !== -1;
    if (g.dosyaDurumKod === 0) return yanit(200, [!kapali && DOSYA[g.dosyaSira] ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' }] : []]);
    return yanit(200, [kapali ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Kapalı (İnfaz)' }] : []]);
  }
  if (/ws_sorgu_bakiyesi/.test(url)) return yanit(200, { sorguKalanIslemSayisi: 5 });
  if (/list_dosya_evraklar/.test(url)) {
    const d = DOSYA[String(g.dosyaId).slice(1)];
    const sayfalar = Array.isArray(d) ? [d] : d.sayfalar;
    return yanit(200, { tumEvraklar: { 'Dosya Evrakları': sayfalar[g.pageNumber - 1] || [] }, pageTotal: sayfalar.length });
  }
  if (/view_document_brd/.test(url)) {
    const id = url.match(/evrakId=([^&]+)/)[1], b = BELGE[id];
    if (!b || b.bozuk) return yanit(200, '<html><body>Belge görüntülenemiyor</body></html>');
    if (b.mesgul) { b.mesgul--; return yanit(200, 'Eş zamanlı olarak birden fazla sorgulama yapamazsınız!'); }
    return yanit(200, b.udf ? udf(b.udf) : new TextEncoder().encode('%PDF-sahte ' + id));
  }
  if (/ptt_barkod_sorgula/.test(url)) return yanit(200, PTT[g.barcode] || { sonucAciklama: 'Kayıt yok', dongu: [] });
  throw new Error('Beklenmeyen istek: ' + url);
}
function baglantiKur() {
  return U.gercek({
    fetch: sahteUyap, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/',
    bekle: function (ms) { beklemeler.push(ms); return Promise.resolve(); },
    pdfMetni: function (bayt) { const id = new TextDecoder().decode(bayt).replace('%PDF-sahte ', ''); return Promise.resolve(BELGE[id].pdf); }
  });
}

(async function () {
  /* ---------- 1. Evrak adından sınıf ---------- */
  const sinif = function (tur, ek) { return U.maasEvrakSinifi({ tur: tur, ekTurleri: ek || '' }); };
  esit('sınıf: Kapalı Tebligat', sinif('Kapalı Tebligat'), 'tebligat');
  esit('sınıf: PTT MTS Tebligat Belgesi', sinif('PTT MTS Tebligat Belgesi'), 'tebligat');
  esit('sınıf: Kapalı E-Tebliğ Mazbatası', sinif('Kapalı E-Tebliğ Mazbatası'), 'eMazbata');
  esit('sınıf: Tebliğ Mazbatası', sinif('Tebliğ Mazbatası'), 'mazbata');
  esit('sınıf: PTT MTS Tebliğ Mazbatası', sinif('PTT MTS Tebliğ Mazbatası'), 'mazbata');
  esit('sınıf: PTT Tebligat Sorgulaması tebligat değil', sinif('PTT Tebligat Sorgulaması'), null);
  esit('sınıf: Tebligat Masrafı Makbuzu tebligat değil', sinif('Tebligat Masrafı Makbuzu'), null);
  esit('sınıf: Haciz Karar Yazısı', sinif('Haciz Karar Yazısı'), 'muzekkere');
  esit('sınıf: Maaş Haczi Müzekkeresi', sinif('Maaş Haczi Müzekkeresi'), 'muzekkere');
  esit('sınıf: İcra Dairesi Genel Yazı', sinif('İcra Dairesi Genel Yazı'), 'genelYazi');
  esit('sınıf: 89/1 yazısı müzekkere adayı değil', sinif('İcra Daireleri Haciz Tebliğ Yazısı'), null);
  esit('sınıf: banka haciz yazısı aday değil', sinif('İcra Daireleri Banka Haciz Yazısı'), null);
  esit('sınıf: Maaş Bilgisi Evrakı', sinif('Maaş Bilgisi Evrakı'), 'cevap');
  esit('sınıf: maaş tensibi', sinif('Tensip zaptı', TENSIP_EKI), 'tensip');
  esit('sınıf: başka tensip', sinif('Tensip zaptı', 'Kararla İlişkili Tensip - Genel Haciz Talebi-Araç Haczi Talebi, '), null);
  esit('sınıf: 89/1 cevabı ilgisiz', sinif('89/1 Haciz İhbarnamesi Cevabı'), null);
  esit('sınıf: Elektronik Tebligat Mazbatası', sinif('Elektronik Tebligat Mazbatası'), 'eMazbata');
  esit('ek adı tur alanında gelse de okunur', U.evrakSade({ evrakId: 1, tur: 'Tensip zaptı', onaylandigiTarih: '02/11/2030 09:00', ekEvrakListesi: [{ tur: TENSIP_EKI }] }).sinif, 'tensip');
  esit('ek başka adlı bir dizide gelse de okunur', U.evrakSade({ evrakId: 1, tur: 'Tensip zaptı', onaylandigiTarih: '02/11/2030', ekler: [{ adi: TENSIP_EKI }] }).sinif, 'tensip');
  esit('ek adı satırın kendi alanında gelse de okunur', U.evrakSade({ evrakId: 1, tur: 'Tensip zaptı', onaylandigiTarih: '02/11/2030', ekEvrakAciklama: TENSIP_EKI }).sinif, 'tensip');
  esit('maaşla ilgisiz tensip, öbür alanlar dolu olsa da ilgisiz', U.evrakSade({ evrakId: 1, tur: 'Tensip zaptı', onaylandigiTarih: '02/11/2030', tip: 'GDN', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi', ekler: [{ adi: 'Kararla İlişkili Tensip - Genel Haciz Talebi-Banka Haczi Talebi, ' }] }).sinif, null);
  const ekli = U.maasEvraklari([{ evrakId: 7, tur: 'Kapalı Tebligat', onaylandigiTarih: '04/11/2030', ekEvrakListesi: [{ evrakId: 8, tur: 'Kapalı E-Tebliğ Mazbatası' }] }]);
  esit('ek olarak gelen mazbata ayrı satır ve üst evrağa bağlı', ekli.map(function (e) { return [e.evrakId, e.sinif, e.ust || null, e.tarih]; }), [[7, 'tebligat', null, '04.11.2030'], [8, 'eMazbata', 7, '04.11.2030']]);

  /* ---------- 2. Müzekkere metni ---------- */
  let m = U.maasMuzekkereCoz(muzekkereMetni(['ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ'], true));
  esit('müzekkere: başlıklı biçim', [m.maasMi, m.isverenler], [true, ['ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ']]);
  m = U.maasMuzekkereCoz(muzekkereMetni(['ÖRNEK YAPI MARKET', 'TİCARET LİMİTED ŞİRKETİ\'NE'], false));
  esit('müzekkere: başlıksız, ad iki satır, yönelme eki atılır', [m.maasMi, m.isverenler, U.isverenAdi(m.isverenler)], [true, ['ÖRNEK YAPI MARKET', 'TİCARET LİMİTED ŞİRKETİ'], 'ÖRNEK YAPI MARKET TİCARET LİMİTED ŞİRKETİ']);
  esit('müzekkere: 89/1 ihbarnamesi maaş haczi değil ("Maaş Hesabı Hariç")', U.maasMuzekkereCoz(IHBARNAME).maasMi, false);
  esit('müzekkere: araç haczi yazısı maaş haczi değil', U.maasMuzekkereCoz(ARAC_YAZISI).maasMi, false);
  esit('müzekkere: boş metin', U.maasMuzekkereCoz('').maasMi, false);
  esit('müzekkere: "maaş hesabı hariç" ve tutarda 355 geçen banka yazısı maaş haczi değil', U.maasMuzekkereCoz('2030/13552 ESAS\nÖRNEK BANKASI A.Ş.\nALACAKLI : X\nİİK 89 uyarınca borçlunun hesaplarına (maaş hesabı hariç) 3.355,00 TL için haciz konulmuştur.').maasMi, false);
  esit('müzekkere: 355. madde anılmadan da maaş haczi', U.maasMuzekkereCoz('2030/1 ESAS\nÖRNEK A.Ş.\nALACAKLI : X\nBorçlunun maaşının 1/4\'ünün haczine karar verilmiştir.').maasMi, true);
  esit('işveren adı: ikinci satır adres ise alınmaz', U.isverenAdi(['ÖRNEK A.Ş.', 'Örnek Mah. Deneme Sk. No:1']), 'ÖRNEK A.Ş.');
  esit('UDF içeriği', U.udfIcerik('<template><content><![CDATA[bir\niki]]></content></template>'), 'bir\niki');
  esit('PDF satırları: aynı hizadakiler tek satır, yukarıdan aşağı', U.pdfSatirlari([[{ m: 'B', x: 90, y: 700 }, { m: 'C', x: 40, y: 680 }, { m: 'A', x: 40, y: 701 }]]), 'A B\nC');

  /* ---------- 3. Ad eşleştirme ve tebligatın müzekkereye ait olup olmadığı ---------- */
  dogru('ad: aynı', U.adEslesir('ÖRNEK TEKSTİL A.Ş.', 'Örnek Tekstil A.Ş.'));
  dogru('ad: satır sonunda kesilmiş', U.adEslesir('ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED', 'ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ'));
  dogru('ad: farklı şirket', !U.adEslesir('ÖRNEK BANKASI A.Ş.', 'ÖRNEK TEKSTİL A.Ş.'));
  dogru('ad: çok kısa ad eşleşmez', !U.adEslesir('ÖRNEK', 'ÖRNEK TEKSTİL A.Ş.'));
  const isv = ['ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ'];
  esit('tebligat: alıcı işveren', U.maasTebligatiMi({ alici: 'ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM', icerik: 'HACİZ KARAR YAZISI' }, isv, 'Haciz Karar Yazısı'), 'alici');
  esit('tebligat: alıcı tutsa da zarfta ödeme emri varsa değil', U.maasTebligatiMi({ alici: isv[0], icerik: 'ÖRNEK 7 ÖDEME EMRİ' }, isv, 'Haciz Karar Yazısı'), '');
  esit('tebligat: bankaya 89/1 değil', U.maasTebligatiMi({ alici: 'ÖRNEK BANKASI A.Ş.', icerik: 'İCRA DAİRELERİ HACİZ TEBLİĞ YAZISI' }, isv, 'Haciz Karar Yazısı'), '');
  esit('tebligat: alıcı tutmuyor, zarf içeriği tutuyor', U.maasTebligatiMi({ alici: 'BAŞKA AD', icerik: 'HACİZ KARAR YAZISI' }, isv, 'Haciz Karar Yazısı'), 'icerik');
  esit('tebligat: genel yazıda zarf içeriği tek başına yetmez', U.maasTebligatiMi({ alici: 'ÖRNEKKÖY VERGİ DAİRESİ', icerik: 'İCRA DAİRESİ GENEL YAZI' }, isv, 'İcra Dairesi Genel Yazı'), '');

  /* ---------- 4. E-tebliğ mazbatası metni (biçim uydurma) ---------- */
  const z = U.eMazbataCoz(U.pdfSatirlari(mazbataSayfasi('5000000000022', 'ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ', '06/11/2030 09:12', '11/11/2030')), '5000000000022', ['ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED']);
  esit('mazbata: barkod, tarihler, eşleşme', [z.barkod, z.ulasmaTarihi, z.tebligTarihi, z.barkodUyuyor, z.adUyuyor], ['5000000000022', '06.11.2030', '11.11.2030', true, true]);
  const z2 = U.eMazbataCoz('Barkod No: 5099999999001 Muhatap: ÖRNEK BANKASI A.Ş. Tebliğ Tarihi: 11/11/2030', '5000000000022', ['ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED']);
  esit('mazbata: başka tebligatın mazbatası eşleşmez', [z2.barkodUyuyor, z2.adUyuyor], [false, false]);

  /* ---------- 5. Sorgu türü metni ---------- */
  esit('tür: maaş haczi tebligatı', K.kalemleriBul('Maaş haczi tebligatı', []), ['maas']);
  esit('tür: maaş haciz tebliğ mazbatası', K.kalemleriBul('Maaş haciz tebliğ mazbatası durumu', []), ['maas']);
  esit('tür: uzun yazılış', K.kalemleriBul('Maaş haciz çıkan dosyalarda tebliğ mazbatalarının durumu', []), ['maas']);
  esit('tür: SGK / maaş eskisi gibi', K.kalemleriBul('SGK / Maaş', []), ['sgk']);
  esit('tür: tebligat eskisi gibi', K.kalemleriBul('Tebligat durumu', []), ['tebligat']);
  esit('tür: maaş haczi, tebligat iki ayrı sorgu', K.kalemleriBul('Maaş haczi, tebligat', []), ['sgk', 'tebligat']);
  esit('tür: malvarlığı ve maaş haczi tebligatı', K.kalemleriBul('Malvarlığı + maaş haczi tebligatı', []), ['arac', 'tapu', 'sgk', 'banka', 'maas']);
  esit('tür boşsa kutulardaki seçim', K.kalemleriBul('', ['maas']), ['maas']);

  /* ---------- 6. Baştan sona: sahte UYAP ile kuyruk ---------- */
  const liste = [['İcra Dairesi', 'Dosya No', 'Borçlu']].concat(['1001', '1002', '1003', '1004', '1005', '1006', '1007', '1008', '1009', '1010', '1011', '1012', '1013', '1014', '1999'].map(function (s) { return ['Örnekköy 1. İcra Dairesi', '2030/' + s, 'Deneme Borçlu ' + s]; }));
  const cikan = K.isleriCikar(liste, ['maas']);
  esit('liste: 15 dosya, hepsi maaş haczi tebligatı', [cikan.isler.length, cikan.isler.every(function (i) { return i.kalemler.join() === 'maas'; })], [15, true]);
  const baglanti = baglantiKur();
  const kuyruk = K.olustur({ adaptor: baglanti, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-02'; } });
  kuyruk.yukle(cikan.isler);
  await kuyruk.baslat();
  const d = kuyruk.veri(), s = kuyruk.durum();
  esit('kuyruk bitti, durmadı', [s.bekliyor, s.durmaNedeni], [0, '']);
  const is = function (sira) { return d.isler.filter(function (i) { return i.dosyaNo === '2030/' + sira; })[0]; };
  const satir = function (sira, n) { const r = is(sira).sonuc.maas.ek.satirlar[n || 0]; return r; };
  const ozetle = function (r) { return [r.durum, r.sonucTarihi, r.tebligatTuru, r.tebligatTarihi, r.barkod, r.isveren]; };

  esit('1001 PTT tebliğ', ozetle(satir('1001')), ['TEBLİĞ EDİLDİ', '09.11.2030', 'PTT', '04.11.2030', '2700000000011', 'ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ']);
  esit('1001 tek satır, açıklama, adres, işveren cevabı', [is('1001').sonuc.maas.ek.satirlar.length, satir('1001').aciklama, satir('1001').adres, satir('1001').isverenCevabi, satir('1001').not],
    [1, 'İŞYERİNDE DAİMİ ÇALIŞANINA', 'Sanayi Mah. Fabrika Cad. No:12 Örnekköy', '13.11.2030 Maaş Bilgisi Evrakı', '']);
  esit('1002 e-tebligat, kendi mazbatası', ozetle(satir('1002')), ['TEBLİĞ EDİLDİ', '11.11.2030', 'E-tebligat', '05.11.2030', '5000000000022', 'ÖRNEK LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ']);
  /* Aynı günlerde üç bankanın e-tebliğ mazbatası da var: onlar okunur ama eşleşmez; beklenen güne en yakın olanlar önce okunur */
  esit('1002 açıklama ve UETS adresi', [satir('1002').aciklama, satir('1002').adres], ['E-tebliğ mazbatası 11.11.2030; ulaşma 06.11.2030', 'UETS 25999-12345-67890']);
  esit('1003 e-tebligat, mazbata yok', ozetle(satir('1003')), ['E-TEBLİGAT: MAZBATA YOK', '', 'E-tebligat', '21.11.2030', '5000000000033', 'ÖRNEKKÖY BELEDİYE BAŞKANLIĞI']);
  esit('1004 müzekkere bulunamadı', [satir('1004').durum, satir('1004').not], ['MÜZEKKERE BULUNAMADI', 'Maaş haczi tensibi 02.11.2030.']);
  esit('1005 maaş haczi evrakı yok', [satir('1005').durum, is('1005').sonuc.maas.ozet], ['MAAŞ HACZİ EVRAKI YOK', 'Dosyada maaş haczi evrakı yok.']);
  esit('1006 genel yazı müzekkere, PTT iade', ozetle(satir('1006')), ['İADE', '10.11.2030', 'PTT', '06.11.2030', '2700000000066', 'ÖRNEK YAPI MARKET TİCARET LİMİTED ŞİRKETİ']);
  esit('1006 tek satır, iade nedeni, adres addan ayrılmış', [is('1006').sonuc.maas.ek.satirlar.length, satir('1006').aciklama, satir('1006').adres], [1, 'TANINMIYOR', 'Çarşı Mah. Pazar Sk. No:3 Örnekköy']);
  esit('1007 iki müzekkere: yenisi önce', [ozetle(satir('1007', 0)), ozetle(satir('1007', 1))],
    [['E-TEBLİGAT: MAZBATA YOK', '', 'E-tebligat', '15.11.2030', '5000000000078', 'DENEME GIDA SANAYİ A.Ş.'], ['YOLDA', '05.10.2030', 'PTT', '03.10.2030', '2700000000077', 'ÖRNEK MOBİLYA A.Ş.']]);
  esit('1008 araç haczi yazısı maaş sayılmaz', [satir('1008').durum, satir('1008').not], ['MAAŞ HACZİ EVRAKI YOK', '1 yazıya bakıldı, maaş haczi müzekkeresi çıkmadı.']);
  esit('1009 zarf içeriğinden seçim ve barkod sorgulanamadı', [satir('1009').durum, satir('1009').barkod, /elle doğrulayın/.test(satir('1009').not), /PTT'de kaydı yok/.test(satir('1009').not)], ['BARKOD SORGULANAMADI', '2700000000099', true, true]);
  esit('1010 kapalı dosya sorgulanmaz', [is('1010').durum, is('1010').dosyaDurumu, !!is('1010').sonuc.maas], ['kapali', 'Kapalı (İnfaz)', false]);
  esit('1011 müzekkere okunamadı, tebligat zarftan', [satir('1011').durum, satir('1011').sonucTarihi, satir('1011').isveren, /Müzekkere metni okunamadı/.test(satir('1011').not)], ['TEBLİĞ EDİLDİ', '08.11.2030', 'ÖRNEK OTOMOTİV A.Ş.', true]);
  esit('1012 "Eş zamanlı" yanıtından sonra yeniden denendi', [satir('1012').durum, beklemeler.indexOf(20000) !== -1], ['TEBLİĞ EDİLDİ', true]);
  esit('1013 ikinci sayfadaki müzekkere bulundu, tebligatı yok', [satir('1013').durum, satir('1013').isveren, satir('1013').not], ['TEBLİGAT EVRAKI BULUNAMADI', 'ÖRNEK ENERJİ A.Ş.', 'Müzekkereden sonraki 30 günde 2 tebligat evrakı var; 2 tanesine bakıldı, hiçbiri bu müzekkereye ait değil.']);
  esit('1014 müzekkere bulununca genel yazılar açılmaz', [satir('1014').durum, satir('1014').sonucTarihi, is('1014').sonuc.maas.ek.satirlar.length], ['TEBLİĞ EDİLDİ', '06.11.2030', 1]);
  esit('1999 bulunamadı', is('1999').durum, 'bulunamadi');

  /* İstek sayıları: yalnız gerekli evrak açılır, ücretli hiçbir uç çağrılmaz */
  dogru('ücretli ya da borçlu sorgusu yok', !giden.some(function (u) { return /borclu_bilgileri|safahat|dosya_borclu_list|dosyaAyrinti/.test(u); }));
  const say = function (re) { return giden.filter(function (u) { return re.test(u); }).length; };
  esit('evrak listesi isteği: 13 açık dosya, biri iki sayfa', say(/list_dosya_evraklar/), 14);
  /* 1001: müzekkere + işverenin tebligatı (4 banka tebligatı açılmaz). 1005: hiç evrak açılmaz. */
  const tek = baglantiKur();
  let once = giden.length;
  const d1 = await tek.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/1001' });
  await tek.sorgula(d1, 'maas', {});
  esit('1001 istekleri', giden.slice(once), ['/sunucu/avukat_mahkemeleri_sorgula.ajx', '/sunucu/search_phrase_detayli.ajx#1', '/sunucu/ws_sorgu_bakiyesi.ajx', '/sunucu/list_dosya_evraklar.ajx#1', '/sunucu/view_document_brd.uyap', '/sunucu/view_document_brd.uyap', '/ptt_barkod_sorgula.ajx']);
  once = giden.length;
  const d5 = await tek.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/1005' });
  await tek.sorgula(d5, 'maas', {});
  esit('1005 istekleri: evrak açılmaz', giden.slice(once).filter(function (u) { return /view_document|ptt/.test(u); }), []);
  once = giden.length;
  const d14 = await tek.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/1014' });
  await tek.sorgula(d14, 'maas', {});
  esit('1014 istekleri: müzekkere ve tebligat, üç genel yazı açılmaz', giden.slice(once).filter(function (u) { return /view_document/.test(u); }).length, 2);
  /* Aynı dosya yeniden sorgulanırsa evrak listesi yeniden istenmez */
  once = giden.length;
  const d13 = await tek.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/1013' });
  await tek.sorgula(d13, 'maas', {});
  await tek.sorgula(d13, 'maas', {});
  esit('1013 evrak listesi önbellekten: iki sayfa bir kez', giden.slice(once).filter(function (u) { return /list_dosya_evraklar/.test(u); }), ['/sunucu/list_dosya_evraklar.ajx#1', '/sunucu/list_dosya_evraklar.ajx#2']);
  /* Oturum düşerse durur */
  BELGE[DOSYA['1003'][1].evrakId] = { bozuk: true };
  const eskiGetir = sahteUyap;
  const dusuk = U.gercek({ fetch: function (url, sec) { return /view_document_brd/.test(url) ? Promise.resolve(yanit(200, '<root><error>nosessionobject</error></root>')) : eskiGetir(url, sec); }, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/', bekle: function () { return Promise.resolve(); }, pdfMetni: function () { return Promise.resolve([[]]); } });
  const d3 = await dusuk.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/1003' });
  let kod = '';
  try { await dusuk.sorgula(d3, 'maas', {}); } catch (e) { kod = e && e.kod; }
  esit('oturum kapanınca OTURUM hatası', kod, 'OTURUM');

  /* ---------- 7. Excel sayfaları ---------- */
  const sayfalar = kuyruk.sonucSayfalari(false);
  esit('yalnız maaş sorgusu: maaş sayfası önde', sayfalar.map(function (x) { return x.ad; }), ['Maaş Haczi Tebligatı', 'Sorgu Sonuçları']);
  const ms = sayfalar[0].satirlar;
  esit('maaş sayfası başlıkları', ms[0], ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'Tebliğ Tarihi', 'İade / Son İşlem Tarihi', 'Açıklama', 'İşveren (Müzekkere Muhatabı)', 'Müzekkere Tarihi', 'Tebligat Türü', 'Tebligat Evrak Tarihi', 'Barkod', 'Tebligat Adresi', 'İşveren Cevabı', 'Kontrol Tarihi', 'Not']);
  esit('maaş sayfası satır sayısı: 15 dosya, 1007 iki satır', ms.length - 1, 16);
  dogru('her satır başlık kadar sütun', ms.every(function (r) { return r.length === ms[0].length; }) && sayfalar[0].genislikler.length === ms[0].length);
  const r1 = ms.filter(function (r) { return r[1] === '2030/1001'; })[0];
  esit('1001 satırı: tebliğ tarihi tarih hücresi, iade sütunu boş', [r1[3], r1[4] instanceof Date && r1[4].toISOString().slice(0, 10), r1[5], r1[8].toISOString().slice(0, 10), r1[14].toISOString().slice(0, 10)], ['TEBLİĞ EDİLDİ', '2030-11-09', null, '2030-11-03', '2030-12-02']);
  const r6 = ms.filter(function (r) { return r[1] === '2030/1006'; })[0];
  esit('1006 satırı: iade tarihi ikinci tarih sütununda', [r6[3], r6[4], r6[5].toISOString().slice(0, 10)], ['İADE', null, '2030-11-10']);
  esit('kapalı ve bulunamayan dosya da listede', ['2030/1010', '2030/1999'].map(function (no) { return ms.filter(function (r) { return r[1] === no; })[0][3]; }), ['DOSYA KAPALI', 'DOSYA BULUNAMADI']);
  const ana = sayfalar[1].satirlar;
  esit('ana sayfa: ilk 21 başlık değişmedi, maaş özeti en sonda', [ana[0].slice(0, 3), ana[0][20], ana[0][21], ana[0].length], [['İcra Dairesi', 'Dosya No', 'Borçlu'], 'Not', 'Maaş Haczi Tebligatı', 22]);
  dogru('ana sayfa: 1001 özeti', /^Tebliğ edildi 09\.11\.2030 \(işyerinde daimi çalışanına\)\. İşveren: ÖRNEK TEKSTİL/.test(ana.filter(function (r) { return r[1] === '2030/1001'; })[0][21]));
  /* Maaş sorgusu yoksa eski çıktı aynen */
  const eski = K.olustur({ adaptor: U.SAHTE, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  eski.yukle(K.isleriCikar([['İcra Dairesi', 'Dosya No'], ['Örnekköy 1. İcra Dairesi', '2030/1']], ['arac', 'tebligat']).isler);
  await eski.baslat();
  esit('maaş sorgusu yoksa tek sayfa, 21 sütun', [eski.sonucSayfalari(true).map(function (x) { return x.ad; }), eski.sonucSayfasi(true).satirlar[0].length, eski.maasSayfasi(true)], [['Sorgu Sonuçları'], 21, null]);
  /* Karışık liste: ana sayfa önde */
  const karisik = K.olustur({ adaptor: U.SAHTE, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  karisik.yukle(K.isleriCikar([['İcra Dairesi', 'Dosya No', 'Sorgu Türü'], ['Örnekköy 1. İcra Dairesi', '2030/1', 'Maaş haczi tebligatı'], ['Örnekköy 1. İcra Dairesi', '2030/2', 'Tebligat']], []).isler);
  await karisik.baslat();
  esit('karışık liste: ana sayfa önde, maaş sayfasında yalnız o dosya', [karisik.sonucSayfalari(true).map(function (x) { return x.ad; }), karisik.maasSayfasi(true).satirlar.length - 1], [['Sorgu Sonuçları', 'Maaş Haczi Tebligatı'], 1]);

  const bayt = await Y.bayt(sayfalar, { paylasimliMetin: true });
  dogru('Excel üretildi', bayt.length > 2000 && bayt[0] === 0x50 && bayt[1] === 0x4B);
  if (process.argv[2]) { fs.writeFileSync(process.argv[2], bayt); console.log('Excel yazıldı: ' + process.argv[2]); }

  console.log((kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.log('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : JSON.stringify(e))); process.exit(2); });

  } });

  /* ===== test-maascevap.js (eklenti 0.9.1, değiştirilmeden) ===== */
  testler.push({ ad: "test-maascevap.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: maaş haczi cevabı sorgusunun testleri
 *
 * Çalıştırma:  node test/test-maascevap.js [çıktı.xlsx]
 * UYAP'a bağlanmaz. Bütün adlar, numaralar, tutarlar ve metinler uydurmadır; sahte bir "UYAP" (fetch) ile
 * sorgu baştan sona çalıştırılır. İkinci parametre verilirse üretilen sonuç Excel'i o yola yazılır.
 */
'use strict';
const zlib = require('zlib');
const fs = require('fs');

globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../kuyruk.js');
require('../adaptor.js');
const U = globalThis.UyapBaglanti, K = globalThis.SorguKuyrugu, Y = globalThis.ExcelYazici;
const D = U.MAASCEVAP_DURUM;

let gecen = 0, kalan = 0;
function esit(ad, gercek, beklenen) {
  const a = JSON.stringify(gercek), b = JSON.stringify(beklenen);
  if (a === b) { gecen++; return; }
  kalan++;
  console.log('KALDI  ' + ad + '\n   beklenen: ' + b + '\n   gelen:    ' + a);
}
function dogru(ad, kosul) { esit(ad, !!kosul, true); }

/* ---------- uydurma belgeler ---------- */
function udf(metin) {
  const veri = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[' + metin + ']]></content><properties><pageFormat/></properties></template>', 'utf8');
  const sikisik = zlib.deflateRawSync(veri), ad = Buffer.from('content.xml'), crc = zlib.crc32(veri);
  const yerel = Buffer.alloc(30); yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(8, 8); yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(sikisik.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46); merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(20, 4); merkez.writeUInt16LE(20, 6); merkez.writeUInt16LE(8, 10); merkez.writeUInt32LE(crc, 16); merkez.writeUInt32LE(sikisik.length, 20); merkez.writeUInt32LE(veri.length, 24); merkez.writeUInt16LE(ad.length, 28); merkez.writeUInt32LE(0, 42);
  const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + sikisik.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, sikisik, merkez, ad, son]));
}
function duzSayfa(satirlar) { return [satirlar.map(function (s, i) { return { m: s, x: 40, y: 780 - i * 14 }; })]; }
const BORCLU = 'DENEME BORÇLU';

/* İşverenin kendi antetli yazısı: gerçek evrakın düzeninde, uydurma değerlerle */
function antetliYazi(firma, dosya, govde) {
  return [firma, 'Örnek Mah. Deneme Cad. No:1 Örnekköy', 'Sayı : 2030/118', 'Tarih : 12.11.2030', 'T.C. ÖRNEKKÖY 1. İCRA DAİRESİ MÜDÜRLÜĞÜ\'NE', 'Dosya No : 2030/' + dosya + ' E.',
    'Borçlu : ' + BORCLU + ' (T.C. 1*********0)', 'İlgi : 03.11.2030 tarihli maaş haciz müzekkereniz.'].concat(govde).concat(['Bilgilerinize arz ederiz.']);
}
const KESINTI_YAZISI = function (dosya) {
  return antetliYazi('ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', dosya, ['İlgi yazınız ile bildirilen maaş haciz müzekkeresi tarafımıza tebliğ edilmiştir. Adı geçen şirketimiz çalışanı olup',
    'haciz kayıtlarımıza işlenmiştir. Hakedişi doğduğunda kesinti yapılarak dosyanıza gönderilecektir.']);
};
/* "MAAŞ HACİZ MÜZEKKERESİNE CEVAP VEREN :" başlıklı kalıp yazı */
const KALIP_YAZI = function (dosya) {
  return ['MAAŞ HACİZ MÜZEKKERESİNE CEVAP VEREN : ÖRNEK LOJİSTİK HİZMETLERİ A.Ş. (1234567890)', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : ' + BORCLU, 'İCRA DAİRESİ / DOSYA NO : ÖRNEKKÖY 1. İCRA DAİRESİ 2030/' + dosya + ' ESAS',
    'Borçlu şirketimizde çalışmakta olup aylık net 31.480,25 TL ücret (maaş) almaktadır.', 'Borçlunun maaşı üzerine haciz şerhiniz 2. sıradan işlenmiştir. Sırası geldiğinde kesinti yapılarak dosyanıza gönderilecektir.',
    'Borçlunun Maaşı Üzerindeki Haciz Sıralaması:', '1.T.C. ÖRNEKKÖY 3. İCRA DAİRESİ. 2029/555 ESAS', '2.T.C. ÖRNEKKÖY 1. İCRA DAİRESİ. 2030/' + dosya + ' ESAS'];
};
const AYRILMIS_YAZISI = function (dosya) {
  return antetliYazi('ÖRNEK GIDA SANAYİ LTD. ŞTİ.', dosya, ['İlgi yazınızda adı geçen ' + BORCLU + ' 30.09.2030 tarihinde şirketimizden işten ayrılmıştır.', 'Bu nedenle maaşından kesinti yapılamamaktadır.']);
};
const MUZEKKERE_FOTOKOPISI = ['T.C.', 'ÖRNEKKÖY 1. İCRA DAİRESİ', '2030/4113 ESAS', 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : ' + BORCLU,
  'Borçlunun almakta olduğu maaş veya ücretinin 1/4 ünün haczine karar verilmiştir. Kesintinin yapılarak dairemiz hesabına gönderilmesi,', 'İ.İ.K\'nun 355. maddesi gereğince yedi gün içinde bildirilmesi rica olunur.'];
const KEP_KAPAGI = '<html><head><meta charset="utf-8"><title>KEP</title></head><body><p>Sayın Yetkili,</p><p>PTT KEPHS\'den bir Elektronik Postanız var.</p><p>Gönderen: ornek.firma@hs01.kep.tr</p><p>Konu: 2030/4103 E. sayılı dosyanız hk.</p></body></html>';
const SICIL_YAZISI = ['T.C.', 'ÖRNEKKÖY TİCARET SİCİLİ MÜDÜRLÜĞÜ', 'Sayı : E-2030/77', 'İlgi yazınız ile borçlunun ortağı olduğu şirketteki hisselerine haciz konulması istenilmiştir.', 'Haciz şerhi sicil kayıtlarına işlenmiştir. Bilgilerinize rica olunur.'];
const BANKA_YAZISI = ['ÖRNEK BANKASI A.Ş. ÖRNEKKÖY ŞUBESİ', 'İlgi 89/1 haciz ihbarnamenize istinaden bankamız nezdinde borçluya ait mevduat hesabı bulunmamaktadır.', 'Maaş hesabı hariç olmak üzere hesap bakiyesi 0,00 TL olarak tespit edilmiştir.'];

/* ---------- sahte UYAP ---------- */
let evrakNo = 8000;
const BELGE = {};
const TENSIP_EKI = 'Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, ';
function ev(tur, tarih, belge, o) {
  const e = Object.assign({ evrakId: String(++evrakNo), tur: tur, onaylandigiTarih: tarih + ' 10:15', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi' }, o || {});
  if (belge) BELGE[e.evrakId] = belge;
  return e;
}
const pdf = function () { return { pdf: Array.prototype.slice.call(arguments).reduce(function (t, s) { return t.concat(duzSayfa(s)); }, []) }; };
/* Her dosyada bulunan olağan evrak: maaş haczi tensibi (02.11), işverene müzekkere (03.11), ödeme emri tebligatı */
function olagan() {
  return [ev('Kapalı Tebligat', '01/10/2030'), ev('Tensip zaptı', '02/11/2030', null, { ekEvrakListesi: [{ ekTuru: TENSIP_EKI }] }), ev('Haciz Karar Yazısı', '03/11/2030')];
}
const cevap = function (tarih, belge, o) { return ev('Maaş Bilgisi Evrakı', tarih, belge, Object.assign({ gonderenYerKisi: 'ornek.firma@hs01.kep.tr' }, o || {})); };
function ek(ad, belge) { const id = String(++evrakNo); if (belge) BELGE[id] = belge; return { evrakId: id, ekTuru: ad }; }

const DOSYA = {};
/* 4101: işverenin antetli yazısı: haciz işlendi, kesinti yapılacak */
DOSYA['4101'] = olagan().concat([cevap('13/11/2030', pdf(KESINTI_YAZISI('4101')))]);
/* 4102: kalıp yazı: net maaş, 2. sıra, önünde başka dairenin haczi */
DOSYA['4102'] = olagan().concat([cevap('13/11/2030', pdf(KALIP_YAZI('4102')))]);
/* 4103: asıl evrak KEP kapağı (HTML); yazı ekteki PDF'te. Zarf, e-posta kapağı ve vekaletname açılmaz */
DOSYA['4103'] = olagan().concat([cevap('14/11/2030', { html: KEP_KAPAGI }, { ekEvrakListesi: [ek('gelen_kep_gönderisi.eml'), ek('Vekaletname.pdf', pdf(['VEKALETNAME'])), ek('E-Posta Yazısı.html'), ek('Cevap Yazısı.pdf', pdf(AYRILMIS_YAZISI('4103')))] })]);
/* 4104: aynı adla kaydedilmiş ticaret sicili yazısı: maaş haczi cevabı değil */
DOSYA['4104'] = olagan().concat([cevap('20/11/2030', pdf(SICIL_YAZISI), { gonderenYerKisi: 'Örnekköy Ticaret Sicili Müdürlüğü' })]);
/* 4105: cevap evrakı yok; tensip ve müzekkere var */
DOSYA['4105'] = olagan().concat([ev('Bankadan Gelen Cevap Yazısı', '10/11/2030', pdf(BANKA_YAZISI))]);
/* 4106: maaş haczine ilişkin hiçbir evrak yok */
DOSYA['4106'] = [ev('Kapalı Tebligat', '01/10/2030'), ev('Tebliğ Mazbatası', '09/10/2030')];
/* 4107: cevap başka adla kaydedilmiş; banka cevabı açılmaz */
DOSYA['4107'] = olagan().concat([ev('Bankadan Gelen Cevap Yazısı', '10/11/2030', pdf(BANKA_YAZISI)),
  ev('Müzekkere Cevabı', '15/11/2030', pdf(antetliYazi('ÖRNEK YAPI İNŞAAT A.Ş.', '4107', ['Adı geçen şahıs şirketimizde çalışmamaktadır. Şirketimizde personel kaydı bulunmamaktadır.'])), { gonderenYerKisi: 'Örnek Yapı İnşaat A.Ş.' })]);
/* 4108: cevap evrakı taranmış görüntü (PDF'te metin yok) */
DOSYA['4108'] = olagan().concat([cevap('16/11/2030', { pdf: [[]] })]);
/* 4109: iki cevap (eski: kesinti, yeni: işten ayrılmış) ve son cevaptan sonra yeni müzekkere */
DOSYA['4109'] = [ev('Tensip zaptı', '01/10/2030', null, { ekEvrakListesi: [{ ekTuru: TENSIP_EKI }] }), ev('Haciz Karar Yazısı', '02/10/2030'), cevap('10/10/2030', pdf(KESINTI_YAZISI('4109'))),
  cevap('20/11/2030', pdf(AYRILMIS_YAZISI('4109'))), ev('Haciz Karar Yazısı', '25/11/2030')];
/* 4110: cevap UDF; borçlu ücretsiz izinde, kesinti yapılamıyor */
DOSYA['4110'] = olagan().concat([cevap('13/11/2030', { udf: antetliYazi('ÖRNEK BELEDİYE BAŞKANLIĞI', '4110', ['Borçlu ücretsiz izinde olduğundan maaşından kesinti yapılamamaktadır.']).join('\n') }, { gonderenYerKisi: 'Örnek Belediye Başkanlığı' })]);
/* 4111: sonucu tanınmayan cevap: çalıştığı yazıyor, kesinti konusunda bir şey yok */
DOSYA['4111'] = olagan().concat([cevap('13/11/2030', pdf(antetliYazi('ÖRNEK MOBİLYA A.Ş.', '4111', ['Adı geçen şirketimizde çalışmaktadır. Yazınız muhasebe birimimize iletilmiştir.'])))]);
/* 4112: evrak isteğinde bir kez "Eş zamanlı..." yanıtı gelir, yeniden denenir */
DOSYA['4112'] = olagan().concat([cevap('13/11/2030', Object.assign(pdf(KESINTI_YAZISI('4112')), { mesgul: 1 }))]);
/* 4113: iki sayfalı PDF: birinci sayfa cevap, ikinci sayfa müzekkerenin fotokopisi */
DOSYA['4113'] = olagan().concat([cevap('13/11/2030', pdf(KESINTI_YAZISI('4113'), MUZEKKERE_FOTOKOPISI))]);
/* 4114: evrak biçimi tanınmıyor (resim) */
DOSYA['4114'] = olagan().concat([cevap('13/11/2030', { ham: new Uint8Array([0x49, 0x49, 0x2A, 0x00, 8, 0, 0, 0, 1, 2, 3, 4]) })]);
/* 4115: dört cevap evrakı: en yeni üçü okunur */
DOSYA['4115'] = olagan().concat([cevap('05/11/2030', pdf(KESINTI_YAZISI('4115'))), cevap('12/11/2030', pdf(KESINTI_YAZISI('4115'))), cevap('19/11/2030', pdf(KALIP_YAZI('4115'))), cevap('26/11/2030', pdf(AYRILMIS_YAZISI('4115')))]);
/* 4116: yalnız "Haciz Karar Yazısı" var (maaş haczi talebi ya da tensibi yok) */
DOSYA['4116'] = [ev('Haciz Karar Yazısı', '21/11/2030')];
/* 4117: kapalı dosya   4118: araç sorgusu da istenmiş karışık dosya */
DOSYA['4117'] = olagan().concat([cevap('13/11/2030', pdf(KESINTI_YAZISI('4117')))]);
DOSYA['4118'] = olagan().concat([cevap('13/11/2030', pdf(KALIP_YAZI('4118')))]);
const KAPALI = ['4117'];

const giden = [], beklemeler = [];
function yanit(durum, govde) {
  const bayt = govde instanceof Uint8Array ? govde : new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
async function sahteUyap(url, secenek) {
  const g = secenek && secenek.body ? JSON.parse(secenek.body) : {};
  const evrak = (url.match(/evrakId=([^&]+)/) || [])[1];
  giden.push(url.replace(/\?.*$/, '').replace(/^.*\//, '') + (evrak ? '#' + evrak : ''));
  if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }]);
  if (/search_phrase_detayli/.test(url)) {
    const kapali = KAPALI.indexOf(g.dosyaSira) !== -1;
    if (g.dosyaDurumKod === 0) return yanit(200, [!kapali && DOSYA[g.dosyaSira] ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' }] : []]);
    return yanit(200, [kapali ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Kapalı (İnfaz)' }] : []]);
  }
  if (/ws_sorgu_bakiyesi/.test(url)) return yanit(200, { sorguKalanIslemSayisi: 5 });
  if (/list_dosya_evraklar/.test(url)) return yanit(200, { tumEvraklar: { 'Dosya Evrakları': g.pageNumber === 1 ? DOSYA[String(g.dosyaId).slice(1)] : [] }, pageTotal: 1 });
  if (/view_document_brd/.test(url)) {
    const b = BELGE[evrak];
    if (!b) return yanit(200, '<html><body>Belge görüntülenemiyor</body></html>');
    if (b.mesgul) { b.mesgul--; return yanit(200, 'Eş zamanlı olarak birden fazla sorgulama yapamazsınız!'); }
    if (b.html) return yanit(200, b.html);
    if (b.ham) return yanit(200, b.ham);
    return yanit(200, b.udf ? udf(b.udf) : new TextEncoder().encode('%PDF-sahte ' + evrak));
  }
  if (/dosya_borclu_list/.test(url)) return yanit(200, [{ kisiKurumId: 1, turu: 0, kisiTumDVO: { adi: 'DENEME', soyadi: 'BORÇLU', tcKimlikNo: '10000000000' } }]);
  if (/borclu_bilgileri|arac|egm/i.test(url)) return yanit(200, { sorguSonucDVO: [] });
  throw new Error('Beklenmeyen istek: ' + url);
}
const SIMDI = Date.UTC(2030, 11, 1, 9, 0, 0);   /* 01.12.2030 */
function baglantiKur(getir) {
  return U.gercek({
    fetch: getir || sahteUyap, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/', simdi: function () { return SIMDI; },
    bekle: function (ms) { beklemeler.push(ms); return Promise.resolve(); },
    pdfMetni: function (bayt) { const id = new TextDecoder().decode(bayt).replace('%PDF-sahte ', ''); return Promise.resolve(BELGE[id].pdf); }
  });
}

(async function () {
  /* ---------- 1. Cevap yazısının çözülmesi ---------- */
  const coz = function (satirlar, dosyaNo) { return U.maasCevabiCoz((Array.isArray(satirlar) ? satirlar : [satirlar]).join('\n'), { dosyaNo: dosyaNo || '2030/4101' }); };
  const govde = function (cumle) { return coz(antetliYazi('ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', '4101', [cumle])); };
  let c = coz(KESINTI_YAZISI('4101'));
  esit('antetli yazı: kesinti yapılacak', [c.metinVar, c.maasMi, c.muzekkere, c.durum, c.cevapVeren, c.netMaas, c.sira, c.oncekiHacizler, c.ayrilisTarihi], [true, true, false, D.kesinti, 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', null, null, [], '']);
  dogru('antetli yazı: özet sonucu söyleyen cümleler', /kayıtlarımıza işlenmiştir/.test(c.ozet) && /kesinti yapılarak dosyanıza gönderilecektir/.test(c.ozet) && c.ozet.length <= 500);
  c = coz(KALIP_YAZI('4102'), '2030/4102');
  esit('kalıp yazı: sırada, net maaş, sıra, önceki haciz, cevap veren', [c.durum, c.netMaas, c.sira, c.oncekiHacizler, c.cevapVeren], [D.sirada, 31480.25, 2, ['ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555'], 'ÖRNEK LOJİSTİK HİZMETLERİ A.Ş.']);
  c = coz(KALIP_YAZI('4102').map(function (s) { return s.replace('2. sıradan', '1. sıradan'); }).slice(0, 6).concat(['Borçlunun Maaşı Üzerindeki Haciz Sıralaması:', '1.T.C. ÖRNEKKÖY 1. İCRA DAİRESİ. 2030/4102 ESAS']), '2030/4102');
  esit('kalıp yazı: 1. sıra ve önünde haciz yok: kesinti yapılacak', [c.durum, c.sira, c.oncekiHacizler], [D.kesinti, 1, []]);
  c = coz(AYRILMIS_YAZISI('4103'));
  esit('işten ayrılmış: tarih ayrılma cümlesinden', [c.durum, c.ayrilisTarihi, c.cevapVeren, c.sira], [D.ayrilmis, '30.09.2030', 'ÖRNEK GIDA SANAYİ LTD. ŞTİ.', null]);
  esit('iş akdi feshedilmiş', [govde('Adı geçenin iş akdi 15/08/2030 tarihinde feshedilmiştir.').durum, govde('Adı geçenin iş akdi 15/08/2030 tarihinde feshedilmiştir.').ayrilisTarihi], [D.ayrilmis, '15.08.2030']);
  c = govde('Adı geçenin iş sözleşmesi 15.08.2030 tarihinde sona ermiştir.');
  esit('iş sözleşmesi sona ermiş: noktalı tarih', [c.durum, c.ayrilisTarihi], [D.ayrilmis, '15.08.2030']);
  esit('çıkışı yapılmış',govde('Borçlunun 01.09.2030 tarihi itibarıyla işten çıkışı yapılmıştır.').durum, D.ayrilmis);
  esit('"ayrılması halinde" koşuldur, ayrılmış sayılmaz', govde('Borçlu şirketimizde çalışmakta olup işten ayrılması halinde tarafınıza bildirilecektir. Maaşından kesinti yapılmaya başlanmıştır.').durum, D.kesinti);
  esit('"ayrıldığı takdirde" koşuldur', govde('Borçlunun maaşından kesinti yapılacaktır. İşten ayrıldığı takdirde bilgi verilecektir.').durum, D.kesinti);
  esit('çalışmıyor: çalışmamaktadır', govde('Adı geçen şahıs şirketimizde çalışmamaktadır.').durum, D.calismiyor);
  esit('çalışmıyor: personeli değildir', govde('Adı geçen şirketimizin personeli değildir.').durum, D.calismiyor);
  esit('çalışmıyor: kaydına rastlanmamıştır', govde('Yapılan incelemede adı geçenin şirketimizde çalışan kaydına rastlanmamıştır.').durum, D.calismiyor);
  esit('kesinti yapılamıyor: ücretsiz izin', govde('Borçlu ücretsiz izinde olduğundan maaşından kesinti yapılamamaktadır.').durum, D.yapilamiyor);
  esit('kesinti yapılamıyor: muvafakat yok', govde('Borçlunun muvafakati bulunmadığından emekli maaşına haciz uygulanamamıştır.').durum, D.yapilamiyor);
  esit('sırada: sıra sözle', [govde('Borçlunun maaşında haciziniz ikinci sıraya alınmıştır.').durum, govde('Borçlunun maaşında haciziniz ikinci sıraya alınmıştır.').sira], [D.sirada, 2]);
  esit('sırada: devam eden kesinti', govde('Borçlunun maaşında devam eden nafaka kesintisi bulunmakta olup haciziniz sıraya alınmıştır.').durum, D.sirada);
  c = govde('Borçlunun maaşı üzerinde Örnekköy 2. İcra Müdürlüğü 2028/77 E. sayılı dosyadan haciz bulunmaktadır. Haciziniz kayıtlarımıza alınmıştır.');
  esit('sırada: önceki haciz daire ve dosya numarasıyla', [c.durum, c.oncekiHacizler], [D.sirada, ['ÖRNEKKÖY 2. İCRA MÜDÜRLÜĞÜ 2028/77']]);
  c = govde('Adı geçen şirketimizde çalışmaktadır. Yazınız muhasebe birimimize iletilmiştir.');
  esit('sonuç tanınmadı: elle okuyun, çalıştığı biliniyor', [c.durum, c.calisiyor, c.maasMi], [D.belirsiz, true, true]);
  esit('net maaş: borç tutarı değil maaş', govde('Dosya borcu 45.000,00 TL olup borçlunun net maaşı 30.000,00 TL\'dir. Kesinti yapılacaktır.').netMaas, 30000);
  esit('net maaş: aylık kesinti tutarı maaş değil', govde('Borçlunun maaşından aylık 5.000,00 TL kesinti yapılacaktır.').netMaas, null);
  esit('net maaş: tutardan sonra "net ücret"', govde('Borçlu 31.250,75 TL net ücret almaktadır. Kesinti yapılacaktır.').netMaas, 31250.75);
  esit('net maaş: 1/4 kesinti tutarı maaş değil', govde('Borçlunun maaşının 1/4\'ü olan 7.000,00 TL kesilerek dosyanıza gönderilecektir.').netMaas, null);
  c = coz(BANKA_YAZISI);
  esit('banka yazısı maaş haczi cevabı değil', [c.maasMi, c.durum], [false, D.baska]);
  c = coz(SICIL_YAZISI);
  esit('ticaret sicili yazısı maaş haczi cevabı değil', [c.maasMi, c.durum], [false, D.baska]);
  c = coz(MUZEKKERE_FOTOKOPISI);
  esit('müzekkerenin kendisi cevap değil', [c.muzekkere, c.durum], [true, D.baska]);
  esit('kısa metin: metin yok', [coz('Belge görüntülenemiyor').metinVar, coz('').metinVar], [false, false]);

  /* ---------- 2. PDF sayfaları ve HTML kapak ---------- */
  const ikiSayfa = pdf(KESINTI_YAZISI('4113'), MUZEKKERE_FOTOKOPISI).pdf;
  const temiz = U.maasCevapMetni({ tip: 'pdf', sayfalar: ikiSayfa, duz: U.pdfSatirlari(ikiSayfa) });
  esit('müzekkere fotokopisi olan sayfa atılır', [/HACZİNE KARAR/i.test(temiz), U.maasCevabiCoz(temiz, {}).durum, U.maasCevabiCoz(U.pdfSatirlari(ikiSayfa), {}).durum], [false, D.kesinti, D.baska]);
  const yalnizMuz = pdf(MUZEKKERE_FOTOKOPISI, MUZEKKERE_FOTOKOPISI).pdf;
  dogru('bütün sayfalar müzekkereyse metin boşaltılmaz', U.maasCevapMetni({ tip: 'pdf', sayfalar: yalnizMuz, duz: '' }).length > 100);
  esit('tek sayfa ve UDF olduğu gibi', [U.maasCevapMetni({ tip: 'udf', sayfalar: null, duz: 'abc' }), U.maasCevapMetni(null)], ['abc', '']);
  esit('HTML kapak evrak sayılır', [U.htmlEvrakMi(KEP_KAPAGI), U.htmlEvrakMi('<html><head><script>x</script></head><body><form></form></body></html>'), U.htmlEvrakMi('<root><error>nosessionobject</error></root>'), U.htmlEvrakMi('Eş zamanlı olarak')], [true, false, false, false]);
  const kapak = U.htmlDuzMetin(KEP_KAPAGI);
  dogru('HTML düz metne çevrilir', /Elektronik Postanız var/.test(kapak) && !/[<>]/.test(kapak) && kapak.split('\n').length >= 3);
  esit('KEP kapağı maaş haczi cevabı değil', U.maasCevabiCoz(kapak, {}).maasMi, false);

  /* ---------- 3. Evrak listesinden plan ---------- */
  let p = U.maasCevapPlani(DOSYA['4103']);
  esit('plan: cevap, dayanak, müzekkere', [p.cevaplar.length, p.dayanaklar.map(function (e) { return e.sinif; }), p.muzekkereler.map(function (e) { return e.tarih; }), p.olasi.length], [1, ['tensip'], ['03.11.2030'], 0]);
  esit('plan: açılacak ek yalnız yazı (zarf, e-posta kapağı, vekaletname değil)', p.cevaplar[0].ekler.map(function (y) { return y.ad; }), ['Cevap Yazısı.pdf']);
  p = U.maasCevapPlani(DOSYA['4107']);
  esit('plan: başka adlı gelen cevap olası; banka cevabı değil', [p.cevaplar.length, p.olasi.map(function (a) { return a.evrak.tur; })], [0, ['Müzekkere Cevabı']]);
  p = U.maasCevapPlani(DOSYA['4109']);
  esit('plan: cevaplar yeniden eskiye', p.cevaplar.map(function (a) { return a.evrak.tarih; }), ['20.11.2030', '10.10.2030']);
  p = U.maasCevapPlani([ev('Müzekkere Cevabı', '15/11/2030'), ev('Kapalı Tebligat', '01/10/2030')]);
  esit('plan: maaş haczi evrakı olmayan dosyada olası cevap aranmaz', [p.olasi.length, p.dayanaklar.length, p.muzekkereler.length], [0, 0, 0]);
  p = U.maasCevapPlani(olagan().concat([ev('Tapu Müdürlüğü Cevap Yazısı', '10/11/2030'), ev('Adres Araştırması Cevap Yazısı', '10/11/2030'), ev('89/1 Haciz İhbarnamesi Cevabı', '10/11/2030'), ev('Gelen Evrak', '10/11/2030'), ev('Müzekkere Cevabı', '01/10/2030')]));
  esit('plan: tapu, adres, 89/1 cevabı ve dayanaktan eski cevap olası değil', p.olasi.map(function (a) { return a.evrak.tur; }), ['Gelen Evrak']);

  /* ---------- 4. Sorgu türü metni, liste, süre tahmini ---------- */
  esit('tür: maaş haczi cevabı', K.kalemleriBul('Maaş haczi cevabı', []), ['maascevap']);
  esit('tür: kullanıcının cümlesi', K.kalemleriBul('maaş hacizlerine gelen cevap yazıları', []), ['maascevap']);
  esit('tür: maaş haczine cevap gelmiş mi', K.kalemleriBul('Maaş haczine cevap gelmiş mi', []), ['maascevap']);
  esit('tür: maaş müzekkeresi cevabı', K.kalemleriBul('Maaş müzekkeresi cevabı', []), ['maascevap']);
  esit('tür: işveren cevabı', K.kalemleriBul('İşveren cevabı', []), ['maascevap']);
  esit('tür: tebligatı ve cevabı: ikisi birden', K.kalemleriBul('Maaş haczi tebligatı ve cevabı', []), ['maas', 'maascevap']);
  esit('tür: virgülle ikisi', K.kalemleriBul('Maaş haczi tebligatı, maaş haczi cevabı', []), ['maas', 'maascevap']);
  esit('tür: araç ve maaş haczi cevabı', K.kalemleriBul('Araç, maaş haczi cevabı', []), ['arac', 'maascevap']);
  esit('tür: cevap ve avans iadesi', K.kalemleriBul('Maaş haczi cevap durumu; avans iadesi', []), ['maascevap', 'avans']);
  esit('tür: maaş haczi tebligatı değişmedi', K.kalemleriBul('Maaş haczi tebligatı', []), ['maas']);
  esit('tür: SGK / maaş değişmedi', K.kalemleriBul('SGK / Maaş', []), ['sgk']);
  esit('tür: tebligat değişmedi', K.kalemleriBul('Tebligat', []), ['tebligat']);
  esit('tür: banka değişmedi', K.kalemleriBul('Banka', []), ['banka']);
  esit('tür: malvarlığı değişmedi', K.kalemleriBul('Malvarlığı', []), ['arac', 'tapu', 'sgk', 'banka']);
  esit('tür: avans iadesi değişmedi', K.kalemleriBul('Avans iadesi', []), ['avans']);
  esit('kalem adı', K.KALEM_ADI.maascevap, 'Maaş Haczi Cevabı');
  dogru('maaş haczi cevabı haktan düşen sorgu değil', (K.UCRETLI_KALEMLER || []).indexOf('maascevap') === -1);
  const numaralar = ['4101', '4102', '4103', '4104', '4105', '4106', '4107', '4108', '4109', '4110', '4111', '4112', '4113', '4114', '4115', '4116', '4117', '4199'];
  const liste = [['İcra Dairesi', 'Dosya No', 'Borçlu']].concat(numaralar.map(function (n) { return ['Örnekköy 1. İcra Dairesi', '2030/' + n, BORCLU]; }));
  const cikan = K.isleriCikar(liste, ['maascevap']);
  esit('liste: dosya sayısı ve kalem', [cikan.isler.length, cikan.isler[0].kalemler], [18, ['maascevap']]);
  const tahmin = K.olustur({ adaptor: U.SAHTE, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 8 } });
  tahmin.yukle(cikan.isler.slice(0, 10));
  esit('süre tahmini: dosya başına arama 2 + cevap 3 istek', [tahmin.durum().kalanIstek, tahmin.durum().tahminiSn], [50, 400]);

  /* ---------- 5. Motor: sahte UYAP ile baştan sona ---------- */
  const bag = baglantiKur();
  const kuyruk = K.olustur({ adaptor: bag, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 0 }, enAzAralik: 0 });
  kuyruk.yukle(cikan.isler);
  kuyruk.yukle([{ anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', '2030/4118'), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/4118', borclu: BORCLU, kalemler: ['arac', 'maascevap'] }]);
  await kuyruk.baslat();
  const isler = kuyruk.veri().isler, bul = function (n) { return isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  const ek1 = function (n) { return bul(n).sonuc.maascevap.ek; }, ilk = function (n) { return ek1(n).satirlar[0]; };
  const dr = kuyruk.durum();
  esit('motor: sayılar', [dr.toplam, dr.tamam, dr.bulunamadi, dr.kapali, dr.hata], [19, 17, 1, 1, 0]);
  let r = ilk('4101');
  esit('4101: kesinti yapılacak', [r.durum, r.cevapTarihi, r.cevapVeren, r.muzekkereTarihi, r.talepTarihi, r.evrakTuru, r.bekleme, r.not], [D.kesinti, '13.11.2030', 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', '03.11.2030', '02.11.2030', 'Maaş Bilgisi Evrakı', null, '']);
  esit('4101: özet satırı', bul('4101').sonuc.maascevap.ozet, 'Kesinti yapılacak (cevap 13.11.2030, ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.).');
  r = ilk('4102');
  esit('4102: sırada', [r.durum, r.netMaas, r.sira, r.oncekiHacizler, r.cevapVeren], [D.sirada, 31480.25, 2, 'ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555', 'ÖRNEK LOJİSTİK HİZMETLERİ A.Ş.']);
  esit('4102: özet satırı', bul('4102').sonuc.maascevap.ozet, 'Haciz sırada, 2. sıra, önünde ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555 (cevap 13.11.2030, ÖRNEK LOJİSTİK HİZMETLERİ A.Ş.; net maaş 31.480,25 TL).');
  r = ilk('4103');
  esit('4103: KEP kapağı, cevap ekten okundu', [r.durum, r.ayrilisTarihi, r.cevapVeren, r.not], [D.ayrilmis, '30.09.2030', 'ÖRNEK GIDA SANAYİ LTD. ŞTİ.', 'Asıl evrak kapak yazısı; cevap ek evraktan okundu.']);
  r = ilk('4104');
  esit('4104: aynı adla kayıtlı başka yazı', [r.durum, r.cevapVeren, r.bekleme, /^Evrakta maaş, ücret ya da çalışma ilişkisinden söz edilmiyor/.test(r.not), /03\.11\.2030 tarihli "Haciz Karar Yazısı" üzerinden 28 gün geçmiş\.$/.test(r.not)], [D.baska, 'Örnekköy Ticaret Sicili Müdürlüğü', 28, true, true]);
  r = ilk('4105');
  esit('4105: cevap yok, müzekkereden beri gün', [r.durum, r.muzekkereTarihi, r.talepTarihi, r.bekleme, r.cevapTarihi, r.not], [D.cevapYok, '03.11.2030', '02.11.2030', 28, '', 'Dosyada "Maaş Bilgisi Evrakı" yok.']);
  esit('4105: özet satırı', bul('4105').sonuc.maascevap.ozet, 'Cevap yok: müzekkere 03.11.2030, 28 gündür cevap gelmemiş.');
  esit('4106: maaş haczi evrakı yok', [ilk('4106').durum, ilk('4106').bekleme, bul('4106').sonuc.maascevap.ozet], [D.yok, null, 'Dosyada maaş haczi evrakı yok.']);
  r = ilk('4107');
  esit('4107: başka adla kayıtlı cevap içeriğinden bulundu', [r.durum, r.evrakTuru, r.cevapTarihi, r.cevapVeren, r.not], [D.calismiyor, 'Müzekkere Cevabı', '15.11.2030', 'ÖRNEK YAPI İNŞAAT A.Ş.', 'Evrak "Müzekkere Cevabı" adıyla kayıtlı; maaş haczi cevabı olduğu içeriğinden anlaşıldı, elle doğrulayın.']);
  esit('4108: taranmış görüntü okunamadı', [ilk('4108').durum, ilk('4108').not, ilk('4108').cevapVeren], [D.okunamadi, 'Evrakta okunabilir metin yok (taranmış görüntü olabilir); elle bakın.', 'ornek.firma@hs01.kep.tr']);
  esit('4109: iki cevap, yenisi önde', ek1('4109').satirlar.map(function (x) { return [x.durum, x.cevapTarihi, x.muzekkereTarihi]; }), [[D.ayrilmis, '20.11.2030', '02.10.2030'], [D.kesinti, '10.10.2030', '02.10.2030']]);
  esit('4109: son cevaptan sonraki müzekkere not edilir', [ilk('4109').not, ek1('4109').durum], ['Son cevaptan sonra 25.11.2030 tarihli "Haciz Karar Yazısı" var; ona cevap görünmüyor (6 gün).', D.ayrilmis]);
  dogru('4109: özet satırında kayıt sayısı', /^Borçlu işten ayrılmış, 30\.09\.2030 \(cevap 20\.11\.2030, ÖRNEK GIDA SANAYİ LTD\. ŞTİ\.; dosyada 2 cevap kaydı var\)\.$/.test(bul('4109').sonuc.maascevap.ozet));
  esit('4110: UDF cevap, kesinti yapılamıyor', [ilk('4110').durum, ilk('4110').cevapVeren], [D.yapilamiyor, 'ÖRNEK BELEDİYE BAŞKANLIĞI']);
  esit('4111: sonuç tanınmadı', [ilk('4111').durum, ilk('4111').not], [D.belirsiz, 'Yazıya göre borçlu çalışıyor; kesinti yapılıp yapılmayacağı anlaşılamadı.']);
  esit('4112: "Eş zamanlı" yanıtından sonra yeniden denendi', [ilk('4112').durum, beklemeler.indexOf(20000) !== -1], [D.kesinti, true]);
  esit('4113: müzekkere fotokopili PDF', ilk('4113').durum, D.kesinti);
  esit('4114: biçimi tanınmayan evrak', [ilk('4114').durum, ilk('4114').not], [D.okunamadi, 'Evrak açılamadı ya da biçimi tanınmadı (resim olabilir); elle bakın.']);
  esit('4115: dört cevaptan en yeni üçü', [ek1('4115').satirlar.map(function (x) { return x.cevapTarihi; }), /^Dosyada 4 cevap evrakı var; en yeni 3 tanesi okundu\.$/.test(ilk('4115').not)], [['26.11.2030', '19.11.2030', '12.11.2030'], true]);
  r = ilk('4116');
  esit('4116: yalnız Haciz Karar Yazısı', [r.durum, r.bekleme, /Maaş haczi talebi ya da tensibi listede görünmüyor; "Haciz Karar Yazısı" var, içeriğine bakılmadı/.test(r.not)], [D.cevapYok, 10, true]);
  esit('4117: kapalı dosyada sorgu yapılmaz', [bul('4117').durum, Object.keys(bul('4117').sonuc)], ['kapali', []]);
  esit('4118: araç sorgusuyla birlikte', [bul('4118').durum, Object.keys(bul('4118').sonuc).sort(), ilk('4118').durum], ['tamam', ['arac', 'maascevap'], D.sirada]);
  esit('4199: bulunamadı', bul('4199').durum, 'bulunamadi');
  const tanilar = bag.taniKaydi().filter(function (t) { return t.kalem === 'maasCevap'; });
  esit('tanı kaydı: tanınmayan cevabın yalnız sözcük listesi (metin yok)', [tanilar.length, Object.keys(tanilar[0]).sort(), tanilar[0].sozcukler.indexOf('ÇALIŞ') !== -1], [1, ['kalem', 'sozcukler', 'uzunluk'], true]);

  /* ---------- 6. İstek sayıları ---------- */
  dogru('ücretli sorgu yalnız araç istenen dosyada', giden.filter(function (u) { return /borclu_bilgileri|safahat/.test(u); }).length <= 1);
  const tek = baglantiKur();
  const istekler = async function (n, kalemler) {
    const once = giden.length;
    const d = await tek.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/' + n });
    for (const k of (kalemler || ['maascevap'])) { try { await tek.sorgula(d, k, {}); } catch (e) { /* bu testte yalnız istekler sayılır */ } }
    return giden.slice(once).filter(function (u) { return /list_dosya_evraklar|view_document/.test(u); }).map(function (u) { return u.replace(/#.*$/, ''); });
  };
  esit('4101 istekleri: liste ve cevap evrakı', await istekler('4101'), ['list_dosya_evraklar.ajx', 'view_document_brd.uyap']);
  esit('4103 istekleri: liste, kapak ve tek ek', await istekler('4103'), ['list_dosya_evraklar.ajx', 'view_document_brd.uyap', 'view_document_brd.uyap']);
  esit('4105 istekleri: cevap yoksa evrak açılmaz (banka cevabı da)', await istekler('4105'), ['list_dosya_evraklar.ajx']);
  esit('4107 istekleri: yalnız olası cevap açılır', await istekler('4107'), ['list_dosya_evraklar.ajx', 'view_document_brd.uyap']);
  esit('4115 istekleri: en çok üç cevap evrakı', (await istekler('4115')).length, 4);
  esit('tebligat ve cevap birlikte: evrak listesi bir kez okunur', (await istekler('4116', ['maas', 'maascevap'])).filter(function (u) { return /list_dosya/.test(u); }).length, 1);
  /* Oturum düşerse durur */
  const dusuk = baglantiKur(function (url, sec) { return /view_document_brd/.test(url) ? Promise.resolve(yanit(200, '<root><error>nosessionobject</error></root>')) : sahteUyap(url, sec); });
  const d1 = await dusuk.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/4101' });
  let kod = '';
  try { await dusuk.sorgula(d1, 'maascevap', {}); } catch (e) { kod = e && e.kod; }
  esit('oturum kapanınca OTURUM hatası', kod, 'OTURUM');

  /* ---------- 7. Excel sayfaları ---------- */
  const sayfalar = kuyruk.sonucSayfalari(false);
  esit('başka sorgu da istenmiş listede planlayıcının sayfası önde', sayfalar.map(function (x) { return x.ad; }), ['Sorgu Sonuçları', 'Maaş Haczi Cevabı']);
  const ana = sayfalar[0], cs = sayfalar[1].satirlar;
  esit('cevap sayfası başlıkları', cs[0], ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'Cevap Tarihi', 'Cevap Veren', 'Net Maaş (TL)', 'Haciz Sırası', 'Önceki Hacizler', 'İşten Ayrılış Tarihi', 'Cevabın Özeti', 'Evrak Türü', 'Müzekkere Tarihi', 'Maaş Haczi Talep Tarihi', 'Cevapsız Geçen Gün', 'Kontrol Tarihi', 'Not']);
  esit('cevap sayfası satır sayısı: 19 dosya, 4109 iki, 4115 üç satır', cs.length - 1, 22);
  dogru('her satır başlık kadar sütun', cs.every(function (x) { return x.length === cs[0].length; }) && sayfalar[1].genislikler.length === cs[0].length);
  const satir = function (n) { return cs.filter(function (x) { return x[1] === '2030/' + n; })[0]; };
  const iso = function (v) { return v instanceof Date ? v.toISOString().slice(0, 10) : v; };
  esit('4102 satırı: tarih ve sayı hücreleri', satir('4102').slice(3, 10).concat(satir('4102').slice(11, 16)).map(iso), [D.sirada, '2030-11-13', 'ÖRNEK LOJİSTİK HİZMETLERİ A.Ş.', 31480.25, 2, 'ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555', null, 'Maaş Bilgisi Evrakı', '2030-11-03', '2030-11-02', '', '2030-12-01']);
  esit('4103 satırı: ayrılış tarihi tarih hücresi', [satir('4103')[3], iso(satir('4103')[9])], [D.ayrilmis, '2030-09-30']);
  esit('4105 satırı: cevap tarihi boş, bekleme sayı', [satir('4105')[3], satir('4105')[4], satir('4105')[14]], [D.cevapYok, null, 28]);
  esit('kapalı ve bulunamayan dosya da listede', [satir('4117')[3], satir('4199')[3]], ['DOSYA KAPALI', 'DOSYA BULUNAMADI']);
  esit('ana sayfa: ilk 21 başlık yerinde, cevap özeti en sonda', [ana.satirlar[0].slice(0, 3), ana.satirlar[0][20], ana.satirlar[0][21], ana.satirlar[0].length, ana.genislikler.length], [['İcra Dairesi', 'Dosya No', 'Borçlu'], 'Not', 'Maaş Haczi Cevabı', 22, 22]);
  esit('ana sayfa: 4105 özeti', ana.satirlar.filter(function (x) { return x[1] === '2030/4105'; })[0][21], 'Cevap yok: müzekkere 03.11.2030, 28 gündür cevap gelmemiş.');

  /* Yalnız maaş haczi cevabı istenmiş listede cevap sayfası önde: indirilen dosyanın adı da ondan gelir */
  const sahteKur = function () { return K.olustur({ adaptor: U.SAHTE, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-01'; }, ayar: { aralikSn: 0 }, enAzAralik: 0 }); };
  const isKur = function (no, kalemler) { return { anahtar: K.anahtar('Örnekköy 1. İcra Dairesi', no), daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: no, borclu: BORCLU, kalemler: kalemler }; };
  const k1 = sahteKur();
  k1.yukle([1, 2, 3, 4, 5, 6].map(function (n) { return isKur('2030/51' + n, ['maascevap']); }));
  await k1.baslat();
  const p1 = k1.sonucSayfalari(true);
  esit('yalnız cevap listesi: cevap sayfası önde', p1.map(function (x) { return x.ad; }), ['Maaş Haczi Cevabı', 'Sorgu Sonuçları']);
  dogru('sahte bağlantı: sonuç sahte diye işaretli', p1[0].satirlar.slice(1).every(function (x) { return /^SAHTE SONUÇ/.test(x[16]); }) && /\(sahte\)$/.test(p1[1].satirlar[1][21]));
  /* Üçü birden: sütunlar maaş tebligatı, avans, cevap; sayfalar ana, tebligat, cevap, avans */
  const k2 = sahteKur();
  k2.yukle([1, 2, 3].map(function (n) { return isKur('2030/52' + n, ['arac', 'maas', 'maascevap', 'avans']); }));
  await k2.baslat();
  const p2 = k2.sonucSayfalari(true);
  esit('karışık liste: sayfa sırası', p2.map(function (x) { return x.ad; }), ['Sorgu Sonuçları', 'Maaş Haczi Tebligatı', 'Maaş Haczi Cevabı', 'Avans İadesi']);
  esit('karışık liste: sondaki sütunlar (eski sütunların yeri değişmez)', p2[0].satirlar[0].slice(21), ['Maaş Haczi Tebligatı', 'Avans İadesi', 'Maaş Haczi Cevabı']);
  /* Cevap sorgusu istenmemiş listede sayfa ve sütun eklenmez */
  const k3 = sahteKur();
  k3.yukle([isKur('2030/5301', ['arac', 'tapu', 'banka', 'sgk']), isKur('2030/5302', ['maas'])]);
  await k3.baslat();
  esit('cevapsız liste: eski çıktı', [k3.sonucSayfalari(true).map(function (x) { return x.ad; }), k3.sonucSayfasi(true).satirlar[0].length, k3.maasCevapSayfasi(true)], [['Sorgu Sonuçları', 'Maaş Haczi Tebligatı'], 22, null]);

  const bayt = await Y.bayt(sayfalar, { paylasimliMetin: true });
  dogru('Excel üretildi', bayt.length > 2000 && bayt[0] === 0x50 && bayt[1] === 0x4B);
  if (process.argv[2]) { fs.writeFileSync(process.argv[2], Buffer.from(bayt)); console.log('Excel yazıldı: ' + process.argv[2]); }

  console.log((kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.log('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : JSON.stringify(e))); process.exit(2); });

  } });


  (async function () {
    let gecen = 0, kalan = 0, bozuk = 0;
    const sonuclar = [await kabukTesti()];
    for (const t of testler) sonuclar.push(await kos(t));
    sonuclar.forEach(function (s) {
      const son = s.satirlar.length ? s.satirlar[s.satirlar.length - 1] : '';
      const m = son.match(/(\d+) geçti, (\d+) kaldı/);
      if (m) { gecen += Number(m[1]); kalan += Number(m[2]); }
      const tamam = s.kod === 0 && !!m && m[2] === '0';
      if (!tamam) bozuk++;
      satirEkle(tamam, s.ad + ': ' + (son || 'sonuç yazılmadı'), tamam ? '' : s.satirlar.slice(0, -1).join('\n'));
    });
    ozet.textContent = (bozuk ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı (' + sonuclar.length + ' test dosyası, bot.js sürüm ' + (window.UyapSorguAraci ? window.UyapSorguAraci.surum : '?') + ')';
    ozet.className = bozuk ? 'hata' : 'ok';
  })().catch(function (e) {
    ozet.textContent = 'TESTLER ÇALIŞTIRILAMADI: ' + (e && e.message ? e.message : String(e));
    ozet.className = 'hata';
  });
})();
