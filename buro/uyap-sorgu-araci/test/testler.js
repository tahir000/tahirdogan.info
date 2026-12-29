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
    if (/(kuyruk|adaptor|anaexcel)\.js$/.test(yol)) return {};
    if (/ocr\/tiff\.js$/.test(yol)) return { TiffOkuyucu: window.TiffOkuyucu };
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
    dogru('modüller yüklü', !!window.ExcelOkuyucu && !!window.ExcelYazici && !!window.SorguKuyrugu && !!window.UyapBaglanti && !!window.AnaExcel);
    dogru('yeni sorgu kalemleri var', !!window.SorguKuyrugu && ['maas', 'maascevap', 'avans', 'hacizler', 'kesinlesme', 'kamu', 'firma', 'alacakli'].every(function (k) { return !!window.SorguKuyrugu.KALEM_ADI[k]; }));
    dogru('aracın açıldığı yer tanınıyor (UYAP\'ın kendi adresi ve İmza Pro)', !!window.UyapBaglanti && typeof window.UyapBaglanti.ortam === 'function' &&
      window.UyapBaglanti.ortam({ hostname: 'avukat.uyap.gov.tr', pathname: '/giris' }).girisSayfasi === true && window.UyapBaglanti.ortam({ hostname: 'avukat.uyap.gov.tr', pathname: '/' }).ptt === false &&
      window.UyapBaglanti.ortam(location).uyap === false && window.UyapBaglanti.ortam(location).ptt === true);
    dogru('test kipinde ekran açılmadı',!document.querySelector('.usp-yuzen') && !document.getElementById('uyap-sorgu-kok') && !window.UyapSorguPaneli);
    dogru('test kipinde stil eklenmedi', !document.getElementById('usp-site-stil'));
    dogru('tarama okuyucu istemcisi yüklü, çerçeve adresi bu sitenin ocr klasörü', !!window.UspOcr && window.UspOcr.varMi() && window.__uspOcrYol === location.href.replace(/test\/[^\/]*$/, 'ocr/'));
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

  /*
   * Tarama okuyucunun kendisi (çerçeve, Tesseract, Türkçe dil verisi): uydurma bir yazı resme çizilir, okutulur.
   * Dil verisi ilk seferde indiği için bir dakikayı bulabilir.
   */
  async function taramaTesti() {
    let gecen = 0;
    const kalanlar = [];
    function dogru(ad, kosul, ek) { if (kosul) gecen++; else kalanlar.push('KALDI  ' + ad + (ek ? ' (' + ek + ')' : '')); }
    try {
      const tuval = document.createElement('canvas');
      tuval.width = 1654; tuval.height = 700;
      const c = tuval.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, tuval.width, tuval.height);
      c.fillStyle = '#000'; c.font = '34px Arial, Helvetica, sans-serif';
      ['ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', 'Borçlu şirketimizde çalışmakta olup aylık net 31.480,25 TL ücret almaktadır.', 'Haciz kayıtlarımıza işlenmiştir. Maaşından kesinti yapılarak', 'dosyanıza gönderilecektir. Bilgilerinize arz ederiz.']
        .forEach(function (s, i) { c.fillText(s, 90, 130 + i * 90); });
      const bayt = new Uint8Array(await (await new Promise(function (coz) { tuval.toBlob(coz, 'image/png'); })).arrayBuffer());
      const bas = performance.now();
      const y = await window.UspOcr.oku(bayt, { enCokSayfa: 1 });
      const s = y.sayfalar[0] || {}, metin = String(s.metin || '');
      dogru('resim okundu: biçim ve sayfa', y.bicim === 'png' && y.sayfalar.length === 1, y.bicim);
      dogru('okuma güveni yüksek', s.guven >= 80, 'güven ' + s.guven);
      dogru('Türkçe harfler doğru', /ÖRNEK TEKSTİL SANAYİ VE TİCARET A\.Ş\./.test(metin) && /çalışmakta/.test(metin) && /işlenmiştir/.test(metin));
      dogru('tutar doğru okundu ve sözcük güveniyle döndü', /31\.480,25/.test(metin) && (s.sayilar || []).some(function (x) { return x[0] === '31.480,25' && x[1] >= 85; }));
      const cz = window.UyapBaglanti.maasCevabiCoz(metin, {});
      dogru('okunan yazıdan sonuç çıkar', cz.maasMi && cz.durum === window.UyapBaglanti.MAASCEVAP_DURUM.kesinti && cz.netMaas === 31480.25, cz.durum);
      kalanlar.unshift('okuma süresi ' + Math.round(performance.now() - bas) + ' ms');
    } catch (e) { kalanlar.push('KALDI  tarama okuyucu çalışmadı: ' + (e && e.message ? e.message : String(e))); }
    const kalan = kalanlar.filter(function (x) { return /^KALDI/.test(x); }).length;
    return { ad: 'tarama okuyucu (ocr çerçevesi, canlı)', kod: kalan ? 1 : 0, satirlar: kalanlar.concat([(kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı']) };
  }

  
  /* ===== test-anaexcel.js (eklenti 0.13.0, değiştirilmeden) ===== */
  testler.push({ ad: "test-anaexcel.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: maaş sonucunun ana Excel'e yazılması (0.12.0). Çalıştırma: node test/test-anaexcel.js
 * UYAP'a bağlanmaz; bütün adlar, numaralar ve yanıtlar uydurmadır.
 */
'use strict';
globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../kuyruk.js'); require('../anaexcel.js'); require('../adaptor.js');
const U = globalThis.UyapBaglanti, K = globalThis.SorguKuyrugu, A = globalThis.AnaExcel, Y = globalThis.ExcelYazici;
let gecen = 0, kalan = 0;
function esit(ad, g, b) { if (JSON.stringify(g) === JSON.stringify(b)) gecen++; else { kalan++; console.log('KALDI  ' + ad + '\n   beklenen: ' + JSON.stringify(b) + '\n   gelen:    ' + JSON.stringify(g)); } }

esit('dönem biçimleri', ['2030/9', '203009', '09/2030', '01.09.2030', '2030-09-01', { date: { year: 2030, month: 9, day: 1 } }, '', null, '12345', '2030/13'].map(U.donemCoz),
  [0, 1, 2, 3, 4, 5].map(function () { return { yil: 2030, ay: 9 }; }).concat([null, null, null, null]));

const kayit = function (o) { return U.sgkMaasKayitlari({ sorguSonucDVO: Object.assign({ sicilNo: '1', ilkIseGirisTarihi: '01/01/2010' }, o) }); };
const TAM = { isyeriUnvan: 'ÖRNEK TEKSTİL A.Ş.', isyeriAdresi: 'Sanayi Mah. No:12', isyeriSicilNo: '000', vergiNo: '1234567890', donem: '2030/10', sonIseGirisTarihi: '01/03/2029', istenCikisTarihi: null };
esit('iç içe kayıt okunur', kayit({ isyeriBilgileri: TAM })[0], { isveren: 'ÖRNEK TEKSTİL A.Ş.', adres: 'Sanayi Mah. No:12', vkn: '1234567890', sicil: '000', donem: { yil: 2030, ay: 10 }, giris: '01.03.2029', cikis: '', asil: '', asilVkn: '', ucret: '' });
esit('dönem üst nesnede, işyerleri dizide', kayit({ donem: '2030/9', isyeriBilgileri: [{ isyeriUnvan: 'A' }, { isyeriUnvan: 'B' }] }).map(function (k) { return [k.isveren, k.donem.ay]; }), [['A', 9], ['B', 9]]);
esit('kayıt yok', [kayit({ isyeriBilgileri: null, hataMesaji: 'Kayıt bulunamadı' }), U.sgkMaasKayitlari(null), kayit({ isyeriBilgileri: { donem: '', isyeriUnvan: ' ' } })], [[], [], []]);

const GUN = '2030-12-23';
const durum = function (o, g) { return A.kayitDurumu(Object.assign({ donem: null, giris: '', cikis: '' }, o), g || GUN); };
const D = function (y, a) { return { donem: { yil: y, ay: a } }; };
esit('2 ay kuralı', [durum(D(2030, 11)), durum(D(2030, 10)), durum(D(2030, 9)), durum(D(2030, 10), '2030-12-31'), durum(D(2030, 10), '2031-01-01'), durum(D(2030, 12), '2031-02-28')], ['aktif', 'aktif', 'eski', 'aktif', 'eski', 'aktif']);
esit('çıkış, yeniden giriş, dönemsiz', [durum(Object.assign({ cikis: '10.12.2030', giris: '01.01.2030' }, D(2030, 11))), durum(Object.assign({ cikis: '10.01.2029', giris: '01.03.2029' }, D(2030, 11))), durum({ giris: '01.12.2030' }), durum({ giris: '01.01.2020' }), durum({ aktif: true }), durum({ aktif: false })],
  ['cikmis', 'aktif', 'aktif', 'belirsiz', 'aktif', 'eski']);

const is = function (no, sonuc, o) { return Object.assign({ anahtar: K.anahtar('Örnekköy İcra Dairesi', no), kalemler: ['sgk', 'kamu'], durum: 'tamam', gun: GUN, not: '', sonuc: sonuc }, o); };
const sgk = function (o) { return { deger: 'var', ozet: 'Var', ek: { maas: kayit({ isyeriBilgileri: Object.assign({}, TAM, o) }) } }; };
const KY = { deger: 'yok', ozet: 'Kamu çalışanı kaydı yok' };
const isler = [
  is('2030/1', { sgk: sgk({}), kamu: KY }),
  is('2030/2', { sgk: sgk({ donem: '2030/5' }), kamu: KY }),
  is('2030/3', { sgk: { deger: 'yok', ozet: '' }, kamu: { deger: 'var', ozet: 'Kamu: ÖRNEK BAKANLIĞI, MEMUR, durum: Aktif' } }),
  is('2030/4', { sgk: { deger: 'yok', ozet: '' } }),
  is('2030/5', { sgk: { deger: 'bilinmiyor', ozet: 'Tüzel kişi: SGK çalışan sorgusu yapılmadı' } }),
  is('2030/6', {}, { durum: 'kapali', dosyaDurumu: 'Kapalı (İnfaz)' }),
  is('2030/7', {}, { durum: 'bekliyor' }),
  is('2030/8', { sgk: { deger: 'bilinmiyor', ozet: 'Yanıt biçimi henüz doğrulanmadı' } }),
  is('2030/99', { sgk: { deger: 'yok', ozet: '' } })
];
const h = isler.map(function (i) { return A.hucreMetni(i, GUN); });
esit('renkler', h.map(function (x) { return x && x.renk; }), ['yesil', 'kirmizi', 'yesil', 'kirmizi', '', '', null, '', 'kirmizi']);
esit('yeşil metin', h[0].metin, 'AKTİF MAAŞ VAR\nİşveren: ÖRNEK TEKSTİL A.Ş.\nAdres: Sanayi Mah. No:12\nVergi No: 1234567890\nİşyeri Sicil No: 000\nSon maaş dönemi: 10/2030\nİşe giriş: 01.03.2029\nSorgu tarihi: 23.12.2030');
esit('kırmızı metin son işvereni verir', /^AKTİF MAAŞ YOK: son maaş 2 aydan eski\nSon işveren: ÖRNEK TEKSTİL/.test(h[1].metin), true);
esit('kamu sorgulanmadıysa söylenir', /Kamu çalışanı sorgulanmadı/.test(h[3].metin), true);
esit('kapalı dosya', h[5].metin, 'SORGULANAMADI: dosya UYAP\'ta kapalı (Kapalı (İnfaz))');

(async function () {
  /* Uçtan uca bağlantı: hata işareti olmadan gelen "kayıt yok" ve yalnız dönemli yanıt */
  const yanitlar = { 1: { sorguSonucDVO: { isyeriBilgileri: TAM } }, 2: { sorguSonucDVO: { hataMesaji: 'Kayıt bulunamadı', isyeriBilgileri: null } }, 3: { sorguSonucDVO: { baska: 1 } }, 4: { sorguSonucDVO: { isyeriBilgileri: { donem: '2030/4' } } } };
  const cevap = function (v) { const b = new TextEncoder().encode(JSON.stringify(v)); return { status: 200, ok: true, text: async function () { return new TextDecoder().decode(b); }, arrayBuffer: async function () { return b.buffer; } }; };
  const B = U.gercek({ fetch: async function (url, s) { const g = JSON.parse(s.body); return cevap(/borclu_list/.test(url) ? [{ kisiKurumId: 5, turu: 0, kisiTumDVO: { adi: 'DENEME', soyadi: 'BORÇLU' } }] : yanitlar[g.dosyaId]); }, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/s/', bekle: function () { return Promise.resolve(); }, simdi: function () { return 1.9e12; } });
  const s = []; for (const n of [1, 2, 3, 4]) s.push(await B.sorgula({ dosyaId: n }, 'sgk', {}));
  esit('bağlantı sonuçları', s.map(function (r) { return [r.deger, r.ek && r.ek.maas ? r.ek.maas[0].donem.ay : null]; }), [['var', 10], ['yok', null], ['bilinmiyor', null], ['var', 4]]);

  /* 0.12.1: iç içe UYAP bildirimi, 60 dakika sınırı ve art arda kural hatası */
  const bildirim = function (m) { return { hasError: false, sorguSonucDVO: { level: 1, errorCode: 'PRTL_GNL_1-1', params: [m] } }; };
  yanitlar[5] = bildirim('Borçlunun 4/A (SSK) kapsamında aktif bir çalışma kaydı bulunmamaktadır.'); yanitlar[6] = bildirim('Servis yanıt vermiyor');
  esit('iç içe kayıt yok', await B.sorgula({ dosyaId: 5 }, 'sgk', {}), { deger: 'yok', ozet: '' });
  esit('iç içe başka hata', await B.sorgula({ dosyaId: 6 }, 'sgk', {}).catch(function (e) { return e.message; }), 'Servis yanıt vermiyor (PRTL_GNL_1-1)');
  let sinir = true;
  const liste = [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { anahtar: 'A|' + n, daire: 'A', dosyaNo: '2030/' + n, kalemler: ['sgk'] }; });
  const Q = K.olustur({ bekle: function () { return Promise.resolve(); }, bugun: function () { return GUN; }, adaptor: { dosyaBul: async function (i) { return { id: i.dosyaNo }; }, sorgula: async function (d) {
    if (d.id === '2030/7') return { deger: 'yok', ozet: '' };
    if (d.id === '2030/6') throw new Error('Takip kesinleştirilmediği için sorgulama yapamazsınız. (PRTL_AVKT_10104)');
    if (sinir) throw new Error('Bu işlem 60 dakikada 1 defa yapılabilmektedir. (PRTL_GNL_1-1)');
    return { deger: 'yok', ozet: '' }; } } });
  Q.yukle(liste); await Q.baslat();
  esit('kural hatası çalışmayı durdurmaz', [Q.durum().hata, Q.durum().tamam, Q.durum().bekliyor], [6, 1, 0]);
  sinir = false;
  esit('yalnız süre sınırına takılanlar yeniden sıraya girer', [Q.yukle(liste).eklenen, Q.durum().bekliyor], [5, 5]);
  await Q.baslat();
  esit('ikinci turda tamamlanır', [Q.durum().hata, Q.durum().tamam], [1, 6]);

  /* Excel'e yazma; okuyucu tarayıcı DOM'u istediği için sayfa satırları doğrudan verilir */
  const satirlar = [['Birim', 'EsasNo', 'Borçlu', 'MAAŞ SORGU UYAP', 'MAAŞ HACİZ']];
  for (let i = 1; i <= 8; i++) satirlar.push(['Örnekköy İcra Dairesi ', '2030/' + i, 'X', i === 8 ? 'eski sonuç' : null, 'TALEP & YOK']);
  const st = A.sutunlariBul([{ ad: 'Diğer', satirlar: [['a']] }, { ad: 'Ana Excel', satirlar: satirlar }]);
  esit('sütunlar', [st.sayfa, st.daire, st.no, st.hedef], ['Ana Excel', 0, 1, 3]);
  const p = A.plan(st, isler, K.anahtar, GUN);
  esit('plan', [p.sayi, Array.from(p.yazilar.keys())], [{ yesil: 2, kirmizi: 2, renksiz: 2, korunan: 1, eslesmeyen: 1 }, [2, 3, 4, 5, 6, 7]]);
  const kitap = await Y.bayt([{ ad: 'Ana Excel', satirlar: satirlar, baslikSatirlari: [0], genislikler: [20, 12, 12, 17, 20], filtre: true }], { paylasimliMetin: true });
  const yeni = await A.kitabaYaz(kitap, 'Ana Excel', 3, p.yazilar);
  const ic = globalThis.ExcelOkuyucu._ic, z = ic.zipAc(yeni), x = new TextDecoder().decode(await ic.ac(yeni, z.get('xl/worksheets/sheet1.xml')));
  esit('hücre sırası ve sayısı', [(x.match(/<c r="D\d+"/g) || []).length, /<c r="C2"[^>]*>[^\n]*?<\/c><c r="D2" [^>]*><is>[\s\S]*?<\/is><\/c><c r="E2"/.test(x), /<col min="4" max="4" width="45"/.test(x)], [8, true, true]);
  console.log(gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})();

  } });

  /* ===== test-avans.js (eklenti 0.13.0, değiştirilmeden) ===== */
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

  /* ===== test-borclu-kutulari.js (eklenti 0.13.0, değiştirilmeden) ===== */
  testler.push({ ad: "test-borclu-kutulari.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: kamu çalışanı, firma ve alacaklı olduğu dosya sorgularının, hak korumasının ve
 * "Ana Excel Sütunları" sayfasının testleri (0.11.0)
 *
 * Çalıştırma:  node test/test-borclu-kutulari.js [çıktı.xlsx]
 * UYAP'a bağlanmaz. Bütün adlar, numaralar ve yanıtlar uydurmadır. Yanıt biçimleri portalın kendi ekran kodundaki alan
 * adlarından yazılmıştır; canlı sistemde henüz doğrulanmamıştır. Sahte "UYAP" hak sayacını da taklit eder: kayıt çıkan
 * firma ve alacaklı dosya sorgusu haktan bir düşer, kamu çalışanı ve "kayıt yok" sonucu düşmez (varsayım).
 */
'use strict';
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

/* ---------- uydurma yanıtlar ---------- */
const YOK = function (m) { return { hasError: true, sorguSonucDVO: m }; };
const ARAC_VAR = { sorguSonucDVO: { aracBilgileri: { aracSayisi: 2, aracList: [{ plaka: '34ABC123', cins: 'OTOMOBİL', model: 2020, marka: 'ÖRNEKMARKA', ticariAd: 'DENEME 1.6' }, { plaka: '06DNM45', cins: 'KAMYONET', model: 2015, marka: 'DENEMEMARKA' }] } } };
const ARAC_AYRINTI = '34ABC123 OTOMOBİL, 2020 ÖRNEKMARKA DENEME 1.6 / 06DNM45 KAMYONET, 2015 DENEMEMARKA';
const TAPU_VAR = { sorguSonucDVO: [{ tasinmazDVO: { il: 'ÖRNEKİL', ilce: 'ÖRNEKİLÇE', mahalle: 'DENEME MAH.', ada: 100, parsel: 5, nitelik: 'ARSA' } }, { tasinmazDVO: { il: 'ÖRNEKİL', ilce: 'ÖRNEKİLÇE', mahalle: 'ÇAYIR KÖYÜ', ada: '', parsel: '42', nitelik: 'TARLA' } }] };
const TAPU_AYRINTI = 'ÖRNEKİL/ÖRNEKİLÇE, DENEME MAH., ada 100 parsel 5, ARSA / ÖRNEKİL/ÖRNEKİLÇE, ÇAYIR KÖYÜ, parsel 42, TARLA';
const BANKA_VAR = { sorguSonucDVO: [{ bankaAdi: 'ÖRNEK BANKASI A.Ş.' }, { bankaAdi: 'DENEME KATILIM BANKASI A.Ş.' }] };
const SGK_VAR = { sorguSonucDVO: { sskBilgiDetay: { aktif: true, ilAdi: 'ÖRNEKİL', ilceAdi: 'ÖRNEKİLÇE', isyeriUnvan: 'ÖRNEK TEKSTİL A.Ş.', isyeriAdresi: 'Sanayi Mah. No:12', vergiNo: '1234567890', araciTuru: '', sonIseGirisTarihi: '01/03/2029', istenCikisTarihi: '' } } };
const SGK_AYRINTI = 'SGK: ÖRNEK TEKSTİL A.Ş. Sanayi Mah. No:12 (VKN 1234567890, işe giriş 01.03.2029)';
const SGK_BASKA_BICIM = { sorguSonucDVO: { calismaBilgisi: [{ isyeriUnvan: 'DENEME GIDA A.Ş.', isyeriAdresi: '', isyeriSicilNo: '0000000', istenCikisTarihi: '15/06/2030' }] } };
const KAMU_VAR = { sorguSonucDVO: { kamuBilgiDetay: { kurum: 'ÖRNEK BAKANLIĞI', kurumIl: 'ÖRNEKİL', kurumIlce: 'ÖRNEKİLÇE', unvan: 'MEMUR', iseBaslamaTarihi: '01/02/2015', durumKapsami: 'Aktif', durumAciklamasi: '' } } };
const KAMU_OZET = 'Kamu: ÖRNEK BAKANLIĞI (ÖRNEKİL/ÖRNEKİLÇE), MEMUR, işe başlama 01.02.2015, durum: Aktif';
const KAMU_BOS = { sorguSonucDVO: { kamuBilgiDetay: { kurum: '', kurumIl: '', kurumIlce: '', unvan: '', iseBaslamaTarihi: null, durumKapsami: '' } } };
const firma = function (unvan, aktifPasif, ortaklik, tur, mersis, merkezSube) { return { firmaUnvani: unvan, aktifPasif: aktifPasif, ortaklikTuru: ortaklik, tur: tur, merkezSube: merkezSube || 'Merkez', mersisNo: mersis }; };
const FIRMA_VAR = { sorguSonucDVO: { data: { liste: [firma('ÖRNEK İNŞAAT LTD. ŞTİ.', 'Aktif', 'Ortak', 'Müdür', '0000000000000001'), firma('ÖRNEK İNŞAAT LTD. ŞTİ.', 'Aktif', 'Ortak', 'Yetkili', '0000000000000001'), firma('DENEME GIDA A.Ş.', 'Pasif', 'Ortak', '', '0000000000000002')] } } };
const FIRMA_OZET = 'ÖRNEK İNŞAAT LTD. ŞTİ. (Ortak, Müdür, Yetkili) / ayrıca 1 pasif firma kaydı';
const FIRMA_YOK = { sorguSonucDVO: { data: { liste: [] } } };
const FIRMA_PASIF = { sorguSonucDVO: { data: { liste: [firma('DENEME GIDA A.Ş.', 'Pasif', 'Ortak', '', '0000000000000002')] } } };
const dosya = function (birim, no, durum, acilis, kapanis) { return { birimAdi: birim, dosyaNo: no, dosyaTurKoduAciklama: 'İcra Dosyası', dosyaDurumuAciklama: durum, dosyaAcilisTarihiStr: acilis, dosyaKapanisTarihiStr: kapanis || '' }; };
const ALACAKLI_VAR = { sorguSonucDVO: [dosya('Örnekköy 2. İcra Dairesi', '2029/55', 'Açık', '10/01/2029'), dosya('Denemeşehir 1. İcra Dairesi', '2027/3', 'Kapalı', '05/05/2027', '01/02/2028'), dosya('Örnekköy 3. İcra Dairesi', '2030/9', 'Açık', '03/03/2030')] };
const ALACAKLI_OZET = '3 dosya (2 açık): Örnekköy 3. İcra Dairesi 2030/9 (Açık, açılış 03.03.2030) / Örnekköy 2. İcra Dairesi 2029/55 (Açık, açılış 10.01.2029) / Denemeşehir 1. İcra Dairesi 2027/3 (Kapalı, açılış 05.05.2027)';
const ALACAKLI_YOK = { sorguSonucDVO: [] };
const SERVIS_HATASI = { hasError: true, sorguSonucDVO: 'Sorgu servisi geçici olarak hizmet veremiyor' };

/* ---------- sahte UYAP ---------- */
const kisi = function (id) { return [{ kisiKurumId: id, turu: 0, kisiTumDVO: { adi: 'DENEME', soyadi: 'BORÇLU', tcKimlikNo: '10000000000' } }]; };
const KURUM = [{ kisiKurumId: 8804, turu: 1, kurumDVO: { kurumAdi: 'ÖRNEK TİCARET A.Ş.', vergiNo: '1234567890' } }];
/* Her dosya: başlangıçtaki kalan hak (null: sayaç okunamıyor), borçlu ve uçların yanıtı */
const D = {
  '3001': { hak: 5, borclu: kisi(8801), arac: ARAC_VAR, tapu: TAPU_VAR, banka: BANKA_VAR, sgk: SGK_VAR, kamu: KAMU_VAR, firma: FIRMA_VAR, alacakli: ALACAKLI_VAR },
  '3002': { hak: 5, borclu: kisi(8802), kamu: YOK('Kişiye ait kamu çalışanı kaydı bulunamadı'), firma: FIRMA_YOK, alacakli: ALACAKLI_YOK },
  '3003': { hak: 0, borclu: kisi(8803), kamu: KAMU_VAR, firma: FIRMA_VAR, alacakli: ALACAKLI_VAR },
  '3004': { hak: 5, borclu: KURUM, kamu: KAMU_VAR, firma: FIRMA_VAR, alacakli: ALACAKLI_VAR },
  '3005': { hak: null, borclu: kisi(8805), firma: FIRMA_VAR },
  '3006': { hak: 5, borclu: kisi(8806), kamu: KAMU_BOS, firma: FIRMA_PASIF, alacakli: SERVIS_HATASI },
  '3007': { hak: 5, borclu: kisi(8807), firma: FIRMA_VAR, saatAtla: 6 * 60000 },
  '3008': { hak: 3, borclu: kisi(8808), firma: FIRMA_VAR },
  '3009': { hak: 1, borclu: kisi(8809), arac: ARAC_VAR, firma: FIRMA_VAR },
  '3010': { hak: 0, borclu: kisi(8810), arac: ARAC_VAR, kamu: KAMU_VAR, firma: FIRMA_VAR, alacakli: ALACAKLI_VAR },
  '3011': { hak: 5, borclu: kisi(8811), arac: YOK('Kişiye ait araç kaydı bulunamadı'), tapu: { sorguSonucDVO: [] }, banka: { sorguSonucDVO: [] }, sgk: SGK_BASKA_BICIM, kamu: YOK('Kayıt bulunamadı') }
};
const UC = { borclu_bilgileri_goruntule_egm_brd: 'arac', borclu_bilgileri_goruntule_takbis: 'tapu', borclu_bilgileri_goruntule_banka: 'banka', borclu_bilgileri_goruntule_sgk_sskCalisaniBilgileri: 'sgk',
  borclu_bilgileri_goruntule_sgk_kamuCalisaniBilgileri: 'kamu', borclu_bilgileri_goruntule_firma: 'firma', borclu_bilgileri_goruntule_icra_dosyasi: 'alacakli' };
/* Haktan düşen sonuçlar (sahte kural): araç, tapu, banka, firma ve alacaklı dosyada kayıt çıkarsa */
const DUSER = function (kalem, y) {
  if (kalem === 'arac') return y === ARAC_VAR;
  if (kalem === 'tapu') return y === TAPU_VAR;
  if (kalem === 'banka') return y === BANKA_VAR;
  return (kalem === 'firma' && y === FIRMA_VAR) || (kalem === 'alacakli' && y === ALACAKLI_VAR);
};
let saat = 1700000000000;
const giden = [], govdeler = {};
function yanit(durum, govde) {
  const bayt = new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
async function sahteUyap(url, secenek) {
  const g = secenek && secenek.body ? JSON.parse(secenek.body) : {};
  const uc = url.replace(/\?.*$/, '').replace(/^.*\//, '').replace(/\.ajx$/, '');
  const no = g.dosyaSira || String(g.dosyaId || '').slice(1);
  if (/avukat_mahkemeleri_sorgula/.test(uc)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }]);
  if (/search_phrase_detayli/.test(uc)) return yanit(200, [g.dosyaDurumKod === 0 && D[no] ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' }] : []]);
  const d = D[no];
  if (/ws_sorgu_bakiyesi/.test(uc)) { giden.push('sayac:' + no); return yanit(200, d.hak === null ? {} : { sorguKalanIslemSayisi: d.hak }); }
  if (/dosya_borclu_list/.test(uc)) { giden.push('borclular:' + no); if (d.saatAtla) saat += d.saatAtla; return yanit(200, d.borclu); }
  const kalem = UC[uc];
  if (!kalem) throw new Error('Beklenmeyen istek: ' + uc);
  giden.push(kalem + ':' + no);
  govdeler[kalem + ':' + no] = g;
  const y = d[kalem];
  if (DUSER(kalem, y) && d.hak) d.hak -= 1;
  return yanit(200, y);
}
function baglantiKur() {
  return U.gercek({ fetch: sahteUyap, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/', bekle: function () { return Promise.resolve(); }, simdi: function () { return saat; } });
}
const sayi = function (onek, no) { return giden.filter(function (x) { return x === onek + ':' + no; }).length; };

(async function () {
  /* ---------- 1. Yanıt çözümleyicileri ---------- */
  esit('kayıt bulma: iç içe dizide alanı taşıyanlar', U.kayitlariBul({ a: { b: [{ x: 1 }, { y: 2 }, { x: 3 }] } }, ['x']), [{ x: 1 }, { x: 3 }]);
  esit('kayıt bulma: tek nesne', U.kayitlariBul({ sonuc: { firmaUnvani: 'A' } }, ['firmaUnvani']), [{ firmaUnvani: 'A' }]);
  esit('kayıt bulma: alan yoksa, boşsa ve çok derindeyse null', [U.kayitlariBul({ a: [1, 2] }, ['x']), U.kayitlariBul(null, ['x']), U.kayitlariBul({ a: { b: { c: { d: { e: { f: { g: { x: 1 } } } } } } } }, ['x'])], [null, null, null]);
  esit('yok bildirimi: kısa metinde', [U.yokBildirimi({ mesaj: 'Kişiye ait kayıt bulunamadı' }), U.yokBildirimi({ sorguSonucDVO: 'Kayıt yok' }), U.yokBildirimi(YOK('Firma kaydı bulunmamaktadır'))], [true, true, true]);
  esit('yok bildirimi: ilgisiz yanıtta ve uzun metinde yok', [U.yokBildirimi({ a: 1, b: 'Tamam' }), U.yokBildirimi({ aciklama: 'kayıt yok ' + 'x'.repeat(220) }), U.yokBildirimi(null)], [false, false, false]);

  let f = U.firmaCoz(FIRMA_VAR);
  esit('firma: aynı firmanın satırları birleşir, pasif ayrıca sayılır', [f.deger, f.ozet, f.ek], ['var', FIRMA_OZET, { aktif: 1, pasif: 1 }]);
  esit('firma: boş liste kayıt yok', U.firmaCoz(FIRMA_YOK), { deger: 'yok', ozet: 'Kişiye ait firma kaydı yok.' });
  f = U.firmaCoz(FIRMA_PASIF);
  esit('firma: yalnız pasif kayıt "var" sayılmaz ama yazılır', [f.deger, f.ozet, f.ek], ['yok', 'PASİF FİRMA KAYDI: DENEME GIDA A.Ş. (Ortak)', { aktif: 0, pasif: 1 }]);
  esit('firma: şube ve MERSİS numarasız kayıt', U.firmaCoz({ sorguSonucDVO: { data: { liste: [firma('ÖRNEK MARKET LTD. ŞTİ.', 'A', 'Ortak', '', '', 'Şube')] } } }).ozet, 'ÖRNEK MARKET LTD. ŞTİ. (Ortak, şube)');
  esit('firma: liste başka yerdeyse alan adından bulunur', U.firmaCoz({ sonuc: { kayitlar: [{ firmaUnvani: 'DENEME YAPI A.Ş.', aktifPasif: 'Aktif' }] } }).ozet, 'DENEME YAPI A.Ş.');
  const cokFirma = []; for (let i = 1; i <= 9; i++) cokFirma.push(firma('ÖRNEK ' + i + ' A.Ş.', 'Aktif', 'Ortak', '', 'M' + i));
  esit('firma: sekizden çoğu sayıyla', /ÖRNEK 8 A\.Ş\. \(Ortak\) \/ \+1 firma daha$/.test(U.firmaCoz({ sorguSonucDVO: { data: { liste: cokFirma } } }).ozet), true);
  esit('firma: yok bildirimi ve tanınmayan yanıt', [U.firmaCoz(YOK('Kişiye ait firma kaydı bulunamadı')), U.firmaCoz({ baska: 1 }), U.firmaCoz(null)], [{ deger: 'yok', ozet: 'Kişiye ait firma kaydı yok.' }, null, null]);

  let al = U.alacakliCoz(ALACAKLI_VAR);
  esit('alacaklı dosya: açıklar önde, yeniden eskiye', [al.deger, al.ozet, al.ek], ['var', ALACAKLI_OZET, { toplam: 3, acik: 2 }]);
  esit('alacaklı dosya: boş dizi kayıt yok', U.alacakliCoz(ALACAKLI_YOK), { deger: 'yok', ozet: 'Alacaklı olduğu icra dosyası yok' });
  esit('alacaklı dosya: tek nesne; durum yazmıyorsa kapanış tarihinden', U.alacakliCoz({ sorguSonucDVO: dosya('Örnekköy 2. İcra Dairesi', '2030/8', '', '02/02/2030', '03/03/2031') }).ozet, '1 dosya (0 açık): Örnekköy 2. İcra Dairesi 2030/8 (Kapalı, açılış 02.02.2030)');
  const cokDosya = []; for (let i = 1; i <= 13; i++) cokDosya.push(dosya('Örnekköy 2. İcra Dairesi', '2029/' + i, 'Açık', '01/01/2029'));
  esit('alacaklı dosya: on ikiden çoğu sayıyla', /^13 dosya \(13 açık\): .* \/ \+1 dosya daha$/.test(U.alacakliCoz({ sorguSonucDVO: cokDosya }).ozet), true);
  const yuzDosya = []; for (let i = 1; i <= 100; i++) yuzDosya.push(dosya('Örnekköy 2. İcra Dairesi', '2029/' + i, 'Açık', '01/01/2029'));
  esit('alacaklı dosya: yüz dosyada devamı olabilir uyarısı', /\+88 dosya daha \(ilk 100 dosya; devamı olabilir\)$/.test(U.alacakliCoz({ sorguSonucDVO: yuzDosya }).ozet), true);
  esit('alacaklı dosya: yok bildirimi ve tanınmayan yanıt', [U.alacakliCoz(YOK('Kayıt bulunamadı')), U.alacakliCoz({ sorguSonucDVO: { baska: 1 } }), U.alacakliCoz(SERVIS_HATASI)], [{ deger: 'yok', ozet: 'Alacaklı olduğu icra dosyası yok' }, null, null]);

  esit('kamu: kurum, yer, unvan, işe başlama, durum', U.kamuCoz(KAMU_VAR), { deger: 'var', ozet: KAMU_OZET });
  esit('kamu: tarih nesnesi ve eksik alanlar', U.kamuCoz({ sorguSonucDVO: { kurum: 'ÖRNEK BELEDİYESİ', kurumIl: 'ÖRNEKİL', iseBaslamaTarihi: { date: { year: 2020, month: 5, day: 4 } } } }).ozet, 'Kamu: ÖRNEK BELEDİYESİ (ÖRNEKİL), işe başlama 04.05.2020');
  esit('kamu: alanları boş yanıt "yok" sayılmaz, tanınmadı denir', [U.kamuCoz(KAMU_BOS), U.kamuCoz({ baska: 1 })], [null, null]);
  esit('kamu: yok bildirimi', U.kamuCoz(YOK('Kişiye ait kamu çalışanı kaydı bulunamadı')), { deger: 'yok', ozet: 'Kamu çalışanı kaydı yok' });

  esit('araç ayrıntısı', U.aracAyrintisi(ARAC_VAR.sorguSonucDVO.aracBilgileri), ARAC_AYRINTI);
  esit('araç ayrıntısı: liste yoksa boş', [U.aracAyrintisi({ aracSayisi: 2 }), U.aracAyrintisi(null)], ['', '']);
  esit('taşınmaz ayrıntısı: boş ada yazılmaz', U.tapuAyrintisi(TAPU_VAR.sorguSonucDVO), TAPU_AYRINTI);
  esit('SGK işyeri ayrıntısı', [U.sgkAyrintisi(SGK_VAR), U.sgkAyrintisi(SGK_BASKA_BICIM), U.sgkAyrintisi({ sorguSonucDVO: { sskBilgiDetay: { aktif: true } } })], [SGK_AYRINTI, 'SGK: DENEME GIDA A.Ş. (işten çıkış 15.06.2030)', '']);

  /* ---------- 2. Sorgu türü metni ---------- */
  const tur = function (t) { return K.kalemleriBul(t, []); };
  esit('tür: kamu çalışanı', [tur('Kamu çalışanı'), tur('SGK kamu çalışanı sorgusu'), tur('kamu')], [['kamu'], ['kamu'], ['kamu']]);
  esit('tür: SGK ve kamu ayrı ayrı', tur('SGK, kamu çalışanı'), ['sgk', 'kamu']);
  esit('tür: firma', [tur('Firma sorgusu'), tur('FİRMA SORGU HACİZ'), tur('şirket ortaklığı')], [['firma'], ['firma'], ['firma']]);
  esit('tür: alacaklı olduğu dosya', [tur('Alacaklı olduğu dosya sorgusu'), tur('icra dosyası sorgusu'), tur('alacaklı olduğu icra dosyaları')], [['alacakli'], ['alacakli'], ['alacakli']]);
  esit('tür: alacaklı olduğu dosya sorgusu ve haczi birlikte', tur('Alacaklı Olduğu Dosya Sorgusu; Alacaklı Olduğu Dosya Haczi'), ['alacakli', 'hacizler']);
  esit('tür: hepsi birlikte', tur('araç, tapu, banka, sgk, kamu, firma, alacaklı olduğu dosya, haciz tarihleri, kesinleşme durumu'), ['arac', 'tapu', 'sgk', 'banka', 'kamu', 'firma', 'alacakli', 'hacizler', 'kesinlesme']);
  esit('tür: virgülle ayrılmış komşu sorgular birbirine karışmaz', [tur('alacaklı olduğu dosya, haciz tarihleri'), tur('firma; kamu; kesinleşme'), tur('Banka, firma')], [['alacakli', 'hacizler'], ['kamu', 'firma', 'kesinlesme'], ['banka', 'firma']]);
  esit('tür: eski yazılışlar değişmedi', [tur('Banka'), tur('SGK / Maaş'), tur('Malvarlığı'), tur('maaş hacizlerine gelen cevap yazıları'), tur('Maaş haczi tebligatı'), tur('')], [['banka'], ['sgk'], ['arac', 'tapu', 'sgk', 'banka'], ['maascevap'], ['maas'], ['arac', 'tapu', 'sgk', 'banka']]);
  esit('hak korumalı sorgular', [K.HAK_KORUMALI, U.HAK_KORUMALI], [['kamu', 'firma', 'alacakli'], ['kamu', 'firma', 'alacakli']]);
  dosyaSirasi();
  function dosyaSirasi() {
    const s = K.KALEM_SIRASI;
    dogru('sıra: banka ve SGK\'dan sonra kamu, firma, alacaklı; adres ve tebligattan önce', s.indexOf('sgk') < s.indexOf('kamu') && s.indexOf('kamu') < s.indexOf('firma') && s.indexOf('firma') < s.indexOf('alacakli') && s.indexOf('alacakli') < s.indexOf('adres'));
  }

  /* Ana Excel'in kendisi liste olarak yüklenir: sütunlarındaki eski sonuçlar sorgu türü sanılmaz, panelde seçilen sorgular geçerli olur */
  const anaBaslik = ['Birim', 'EsasNo', 'Birim/Esas No', 'Borçlu', 'Takip Açılış Tarihi', 'ÖDEME PLANI OLANLAR', 'Durum', 'Araç Sorgu Sonucu', 'Araç Haciz Tarihi', 'Taşınmaz Sorgu Sonucu', 'Taşınmaz Haciz Tarihi',
    'Alacaklı Olduğu Dosya Sorgusu', 'Alacaklı Olduğu Dosya Haczi', 'Banka Sorgu', 'Banka Haciz', 'Maaş Sorgu', 'Maaş Haciz', 'FİRMA SORGU HACİZ'];
  const anaListe = [anaBaslik,
    ['Örnekköy 1. İcra Dairesi ', '2030/3001', 'Örnekköy 1. İcra Dairesi 2030/3001', 'DENEME BORÇLU', new Date(Date.UTC(2030, 0, 15)), '', 'Kesinleşmiş', 'Araç kaydı yok', '', 'Kişiye ait taşınmaz kaydı yok.', '', '', '', '', '21.04.2030 / 29.07.2030', 'SGK: ÖRNEK TEKSTİL A.Ş.', '02.05.2030', ''],
    ['Örnekköy 1. İcra Dairesi ', '2030/3002', 'Örnekköy 1. İcra Dairesi 2030/3002', 'ÖRNEK KİŞİ', new Date(Date.UTC(2030, 1, 20)), 'VAR', 'İTİRAZLI', '2 araç: 34ABC123 OTOMOBİL', '05.03.2030', '', '', '', '', '', '', 'Kamu: ÖRNEK BAKANLIĞI', '', '']];
  const anaCikan = K.isleriCikar(anaListe, ['kamu', 'firma', 'alacakli', 'hacizler', 'kesinlesme']);
  esit('ana Excel liste olarak okunur', [anaCikan.hata, anaCikan.turVar, anaCikan.isler.map(function (i) { return [i.daire, i.dosyaNo, i.borclu]; })], ['', false, [['Örnekköy 1. İcra Dairesi', '2030/3001', 'DENEME BORÇLU'], ['Örnekköy 1. İcra Dairesi', '2030/3002', 'ÖRNEK KİŞİ']]]);
  esit('ana Excel: seçilen sorgular sırasıyla', anaCikan.isler[0].kalemler, ['kamu', 'firma', 'alacakli', 'hacizler', 'kesinlesme']);

  /* ---------- 3. Baştan sona: sahte UYAP ve hak sayacı ---------- */
  const baglanti = baglantiKur();
  const kuyruk = K.olustur({ adaptor: baglanti, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  const satir = function (no, turu) { return ['Örnekköy 1. İcra Dairesi', '2030/' + no, 'BORÇLU ' + no, turu]; };
  const ucu = 'kamu çalışanı, firma, alacaklı olduğu dosya';
  const cikan = K.isleriCikar([['İcra Dairesi', 'Dosya No', 'Borçlu', 'Sorgu Türü'],
    satir('3001', 'araç, tapu, banka, sgk, ' + ucu), satir('3002', ucu), satir('3003', ucu), satir('3004', ucu), satir('3005', 'firma'), satir('3006', ucu), satir('3007', 'firma'), satir('3008', 'firma'), satir('3009', 'araç, firma'),
    satir('3011', 'araç, tapu, banka, sgk, kamu')], []);
  esit('liste: sorgular sırasına dizilir', cikan.isler[0].kalemler, ['arac', 'tapu', 'banka', 'sgk', 'kamu', 'firma', 'alacakli']);
  kuyruk.yukle(cikan.isler);
  esit('tahmini istek: dosya bulma 3 (arama, hak sayacı dahil) ve sorgu başına 1', kuyruk.durum().kalanIstek, 10 * 3 + 7 + 3 + 3 + 3 + 1 + 3 + 1 + 1 + 2 + 5);
  await kuyruk.baslat();
  const veri = kuyruk.veri();
  const is = function (n) { return veri.isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  const sonuc = function (n, k) { const r = is(n).sonuc[k]; return r ? [r.deger, r.ozet] : null; };
  esit('kuyruk durmadı', kuyruk.durum().durmaNedeni, '');
  esit('durumlar', ['3001', '3002', '3003', '3004', '3005', '3006', '3007', '3008', '3009', '3011'].map(function (n) { return is(n).durum; }), ['tamam', 'tamam', 'kismi', 'tamam', 'kismi', 'kismi', 'tamam', 'tamam', 'kismi', 'tamam']);

  /* 3001: bütün sorgular; hak 5'ten 0'a */
  esit('3001 var olan sorguların özeti değişmedi', [sonuc('3001', 'arac'), sonuc('3001', 'tapu'), sonuc('3001', 'banka'), sonuc('3001', 'sgk')],
    [['var', 'Var: 2 araç'], ['var', 'Var: 2 taşınmaz (ÖRNEKİL ÖRNEKİLÇE)'], ['var', 'Var: 2 banka (ÖRNEK BANKASI A.Ş., DENEME KATILIM BANKASI A.Ş.)'], ['var', 'Var: aktif SSK çalışanı (işyeri ÖRNEKİL ÖRNEKİLÇE)']]);
  esit('3001 ayrıntı aynı yanıttan, ek istek olmadan', [is('3001').sonuc.arac.ek.ayrinti, is('3001').sonuc.tapu.ek.ayrinti, is('3001').sonuc.sgk.ek.ayrinti, is('3001').sonuc.banka.ek], [ARAC_AYRINTI, TAPU_AYRINTI, SGK_AYRINTI, undefined]);
  esit('3001 yeni sorgular', [sonuc('3001', 'kamu'), sonuc('3001', 'firma'), sonuc('3001', 'alacakli')], [['var', KAMU_OZET], ['var', FIRMA_OZET], ['var', ALACAKLI_OZET]]);
  esit('3001 her uca tek istek', ['arac', 'tapu', 'banka', 'sgk', 'kamu', 'firma', 'alacakli', 'borclular'].map(function (k) { return sayi(k, '3001'); }), [1, 1, 1, 1, 1, 1, 1, 1]);
  esit('3001 istek gövdeleri: dosya ve kişi kimliği; alacaklı dosyada sayfa bilgisi', [govdeler['firma:3001'], govdeler['kamu:3001'], govdeler['alacakli:3001']],
    [{ dosyaId: 'D3001', kisiKurumId: 8801 }, { dosyaId: 'D3001', kisiKurumId: 8801 }, { dosyaId: 'D3001', kisiKurumId: 8801, pageSize: 100, pageNumber: 1 }]);
  esit('3001 hak sayacı: dosya bulunurken 1, haktan düşen eski sorgulardan sonra 1, her yeni sorgunun ardından ölçüm için 1', sayi('sayac', '3001'), 5);
  esit('3001 hak bitti; yerel sayaç UYAP sayacına eşit', [D['3001'].hak, veri.haklar[is('3001').anahtar], is('3001').not], [0, 5, '']);

  /* 3002: kayıt yok sonuçları */
  esit('3002 kayıt yok', [sonuc('3002', 'kamu'), sonuc('3002', 'firma'), sonuc('3002', 'alacakli')], [['yok', 'Kamu çalışanı kaydı yok'], ['yok', 'Kişiye ait firma kaydı yok.'], ['yok', 'Alacaklı olduğu icra dosyası yok']]);
  esit('3002 hak düşmedi', [D['3002'].hak, veri.haklar[is('3002').anahtar]], [5, 0]);

  /* 3003: hak yok → sorgu hiç gönderilmez */
  esit('3003 ücretsiz hak yokken hiçbir kutu sorgusu gönderilmedi', [sayi('kamu', '3003'), sayi('firma', '3003'), sayi('alacakli', '3003'), Object.keys(is('3003').sonuc)], [0, 0, 0, []]);
  esit('3003 notu', is('3003').not, 'Ücretsiz hak olmadığı için yapılmadı (bu sorgular ücretli başlatılmaz): SGK Kamu Çalışanı (Dosyanın günlük ücretsiz hakkı bitmiş), Firma Sorgusu (Dosyanın günlük ücretsiz hakkı bitmiş), Alacaklı Olduğu Dosya (Dosyanın günlük ücretsiz hakkı bitmiş)');
  esit('3003 sayaç yalnız dosya bulunurken okundu', sayi('sayac', '3003'), 1);

  /* 3004: tüzel kişi borçlu */
  esit('3004 tüzel kişide sorgu gönderilmez, nedeni yazılır', [sonuc('3004', 'kamu'), sonuc('3004', 'firma'), sonuc('3004', 'alacakli'), sayi('kamu', '3004') + sayi('firma', '3004') + sayi('alacakli', '3004')],
    [['bilinmiyor', 'Tüzel kişi: kamu çalışanı sorgusu yapılmadı'], ['bilinmiyor', 'Tüzel kişi: firma sorgusu yalnız gerçek kişide yapılır'], ['bilinmiyor', 'Tüzel kişi borçlu: portal il ya da dosya numarası istiyor; elle sorgulanmalı'], 0]);

  /* 3005: sayaç okunamıyor */
  esit('3005 sayaç okunamıyorsa sorgu gönderilmez', [sayi('firma', '3005'), is('3005').not], [0, 'Ücretsiz hak olmadığı için yapılmadı (bu sorgular ücretli başlatılmaz): Firma Sorgusu (Kalan ücretsiz hak okunamadı)']);

  /* 3006: tanınmayan yanıt, yalnız pasif firma, servis hatası */
  esit('3006 tanınmayan kamu yanıtı "yok" yazılmaz', sonuc('3006', 'kamu'), ['bilinmiyor', 'Yanıt biçimi henüz doğrulanmadı']);
  esit('3006 yalnız pasif firma', sonuc('3006', 'firma'), ['yok', 'PASİF FİRMA KAYDI: DENEME GIDA A.Ş. (Ortak)']);
  esit('3006 servis hatası sonuç sayılmaz, notu yazılır', [sonuc('3006', 'alacakli'), is('3006').not], [null, 'Alacaklı Olduğu Dosya sorgulanamadı: Sorgu servisi geçici olarak hizmet veremiyor']);

  /* 3007: sayaç bilgisi eskidiyse (5 dakikadan eski) yeniden okunur */
  esit('3007 eskiyen sayaç bilgisi sorgudan önce yeniden okundu', [sayi('sayac', '3007'), sayi('firma', '3007'), sonuc('3007', 'firma')], [3, 1, ['var', FIRMA_OZET]]);

  /* 3008: ölçüm tamamlandıktan sonra sayaç her sorguda okunmaz, ölçülen düşüş uygulanır */
  esit('3008 ölçüm bittikten sonra sayaç yalnız dosya bulunurken okundu', [sayi('sayac', '3008'), sayi('firma', '3008')], [1, 1]);
  esit('3008 ölçülen düşüş (1 hak) yerel sayaca işlendi', [D['3008'].hak, veri.haklar[is('3008').anahtar]], [2, 3]);

  /* 3009: son hakkı araç sorgusu kullandı; firma sorgusu gönderilmedi */
  esit('3009 araç yapıldı, firma hak kalmadığı için gönderilmedi', [sonuc('3009', 'arac'), sayi('firma', '3009'), is('3009').not],
    [['var', 'Var: 2 araç'], 0, 'Malvarlığında yalnız araç sorgusu istendi; Ücretsiz hak olmadığı için yapılmadı (bu sorgular ücretli başlatılmaz): Firma Sorgusu (Dosyanın günlük ücretsiz hakkı bitmiş)']);
  esit('3009 araçtan sonra sayaç yeniden okundu (tahmine güvenilmedi)', sayi('sayac', '3009'), 2);

  /* 3011: kayıt yok sonuçları ve SGK yanıtının öteki biçimi */
  esit('3011 kayıt yok', [sonuc('3011', 'arac'), sonuc('3011', 'tapu'), sonuc('3011', 'banka'), sonuc('3011', 'kamu')], [['yok', ''], ['yok', ''], ['yok', ''], ['yok', 'Kamu çalışanı kaydı yok']]);
  esit('3011 SGK yanıtında bilinen alan yoksa işyeri alanlarından okunur', [sonuc('3011', 'sgk'), is('3011').sonuc.sgk.ek.ayrinti], [['var', 'Var: SSK işyeri kaydı (işten çıkış tarihi var)'], 'SGK: DENEME GIDA A.Ş. (işten çıkış 15.06.2030)']);

  /* Tanı kaydı: hak ölçümleri (yalnız sayılar) ve yanıt biçimleri (yalnız alan adları) */
  const tani = baglanti.taniKaydi();
  const olcum = tani.filter(function (t) { return t.kalem === 'hakOlcum'; }).map(function (t) { return t.sorgu + ' ' + t.sonuc + ' ' + t.once + '>' + t.sonra; });
  esit('hak ölçümleri: her sorgu ve sonuç türü için en çok iki kez', olcum, ['kamu var 2>2', 'firma var 2>1', 'alacakli var 1>0', 'kamu yok 5>5', 'firma yok 5>5', 'alacakli yok 5>5', 'kamu diger 5>5', 'firma yok 5>5', 'firma var 5>4', 'kamu yok 5>5']);
  esit('tanı: tanınan ilk yanıtın ve tanınmayanın biçimi', ['kamuBicim', 'firmaBicim', 'alacakliBicim', 'kamu', 'alacakli', 'sgkIsyeri', 'bakiye'].map(function (k) { return tani.some(function (t) { return t.kalem === k; }); }), [true, true, true, true, true, true, true]);
  dogru('tanı kaydında değer yok (ad, unvan, numara, kimlik)', !/ÖRNEK|DENEME|BAKANLI|İNŞAAT|2029\/55|8801|1234567890/.test(JSON.stringify(tani)));
  dogru('sonuçlarda kişi kimliği yok', !/kisiKurumId|880\d/.test(JSON.stringify(veri.isler.map(function (i) { return [i.sonuc, i.not]; }))));

  /* ---------- 4. "Ücretli sorguya izin" açıkken de bu sorgular ücretli başlatılmaz ---------- */
  const baglanti2 = baglantiKur();
  const izinli = K.olustur({ adaptor: baglanti2, ayar: { aralikSn: 0, ucretliIzin: true }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  izinli.yukle(K.isleriCikar([['İcra Dairesi', 'Dosya No', 'Borçlu', 'Sorgu Türü'], satir('3010', 'araç, ' + ucu)], []).isler);
  await izinli.baslat();
  const i10 = izinli.veri().isler[0];
  esit('ücretli izin: eski araç sorgusu kullanıcının izniyle yapılır, yeni kutu sorguları yine gönderilmez', [sayi('arac', '3010'), sayi('kamu', '3010'), sayi('firma', '3010'), sayi('alacakli', '3010'), Object.keys(i10.sonuc), i10.durum], [1, 0, 0, 0, ['arac'], 'kismi']);
  dogru('ücretli izin: notta ücretli başlatılmadığı yazıyor', /bu sorgular ücretli başlatılmaz\): SGK Kamu Çalışanı .*Firma Sorgusu .*Alacaklı Olduğu Dosya/.test(i10.not));

  /* ---------- 5. Excel sayfaları ---------- */
  const sayfalar = kuyruk.sonucSayfalari(false);
  esit('sayfalar: eski sorgular da olduğundan "Sorgu Sonuçları" önde', sayfalar.map(function (s) { return s.ad; }), ['Sorgu Sonuçları', 'Ana Excel Sütunları']);
  const ana = sayfalar[0].satirlar;
  esit('Sorgu Sonuçları: eski 21 sütun yerinde, yeniler en sonda', [ana[0].length, sayfalar[0].genislikler.length, ana[0].slice(0, 8), ana[0].slice(19)],
    [27, 27, ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Araç', 'Tapu', 'SGK / Maaş', 'Banka', 'Adres'], ['Sonuç', 'Not', 'Araç Ayrıntısı', 'Taşınmaz Ayrıntısı', 'SGK İşyeri', 'SGK Kamu Çalışanı', 'Firma Sorgusu', 'Alacaklı Olduğu Dosya']]);
  const anaSatir = function (n) { return ana.filter(function (r) { return r[1] === '2030/' + n; })[0]; };
  esit('Sorgu Sonuçları 3001: eski sütunlar', anaSatir('3001').slice(3, 7), ['Var: 2 araç', 'Var: 2 taşınmaz (ÖRNEKİL ÖRNEKİLÇE)', 'Var: aktif SSK çalışanı (işyeri ÖRNEKİL ÖRNEKİLÇE)', 'Var: 2 banka (ÖRNEK BANKASI A.Ş., DENEME KATILIM BANKASI A.Ş.)']);
  esit('Sorgu Sonuçları 3001: yeni sütunlar', anaSatir('3001').slice(21), [ARAC_AYRINTI, TAPU_AYRINTI, SGK_AYRINTI, KAMU_OZET, FIRMA_OZET, ALACAKLI_OZET]);
  esit('Sorgu Sonuçları 3002 ve 3003: kayıt yok özetiyle, sorgulanmayan boş', [anaSatir('3002').slice(21), anaSatir('3003').slice(21), anaSatir('3003')[19]], [['', '', '', 'Kamu çalışanı kaydı yok', 'Kişiye ait firma kaydı yok.', 'Alacaklı olduğu icra dosyası yok'], ['', '', '', '', '', ''], 'Kısmi']);
  dogru('Sorgu Sonuçları 3001: tam malvarlığı sorgusunun tarihi yazıldı, 3009 (yalnız araç) yazılmadı', anaSatir('3001')[13] instanceof Date && anaSatir('3009')[13] === null);

  const ae = sayfalar[1].satirlar;
  esit('Ana Excel Sütunları: başlık ana Excel ile aynı, sonda iki ek sütun', [ae[0].slice(0, 18), ae[0].slice(18), sayfalar[1].genislikler.length], [anaBaslik, ['Kontrol Tarihi', 'Not'], 20]);
  const aeSatir = function (n) { return ae.filter(function (r) { return r[1] === '2030/' + n; })[0]; };
  const a1 = aeSatir('3001');
  esit('Ana Excel 3001: kimlik, açılış tarihi, ödeme planı, durum', a1.slice(0, 7), ['Örnekköy 1. İcra Dairesi', '2030/3001', 'Örnekköy 1. İcra Dairesi 2030/3001', 'BORÇLU 3001', null, '', '']);
  esit('Ana Excel 3001: araç ve taşınmaz sorgu sonucu ana Excel yazılışıyla; haciz tarihi sütunları boş', a1.slice(7, 11), ['2 araç: ' + ARAC_AYRINTI, '', '2 taşınmaz: ' + TAPU_AYRINTI, '']);
  esit('Ana Excel 3001: alacaklı dosya, banka, maaş (SGK ve kamu), firma', [a1[11], a1[12], a1[13], a1[14], a1[15], a1[16], a1[17]],
    [ALACAKLI_OZET, '', '2 banka (ÖRNEK BANKASI A.Ş., DENEME KATILIM BANKASI A.Ş.)', '', SGK_AYRINTI + ' / ' + KAMU_OZET, '', FIRMA_OZET]);
  dogru('Ana Excel 3001: kontrol tarihi', a1[18] instanceof Date && a1[19] === '');
  esit('Ana Excel 3011: kayıt yok yazılışları', [aeSatir('3011')[7], aeSatir('3011')[9], aeSatir('3011')[13], aeSatir('3011')[15]], ['Araç kaydı yok', 'Kişiye ait taşınmaz kaydı yok.', 'Banka kaydı yok', 'SGK: DENEME GIDA A.Ş. (işten çıkış 15.06.2030) / Kamu: kayıt yok']);
  esit('Ana Excel 3002: sorgulanmayan sütun boş kalır ("yok" yazmaz)', [aeSatir('3002')[7], aeSatir('3002')[9], aeSatir('3002')[11], aeSatir('3002')[13], aeSatir('3002')[15], aeSatir('3002')[17]], ['', '', 'Alacaklı olduğu icra dosyası yok', '', 'Kamu: kayıt yok', 'Kişiye ait firma kaydı yok.']);
  esit('Ana Excel 3003: hak olmadığı için yapılmayan sorgu boş, nedeni notta', [aeSatir('3003')[11], aeSatir('3003')[15], aeSatir('3003')[17], /ücretli başlatılmaz/.test(aeSatir('3003')[19])], ['', '', '', true]);
  esit('Ana Excel 3004 ve 3006: yapılamayan sorgunun nedeni hücrede', [aeSatir('3004')[15], aeSatir('3004')[17], aeSatir('3006')[15], aeSatir('3006')[17], aeSatir('3006')[11]],
    ['Kamu: Tüzel kişi: kamu çalışanı sorgusu yapılmadı', 'Tüzel kişi: firma sorgusu yalnız gerçek kişide yapılır', 'Kamu: Yanıt biçimi henüz doğrulanmadı', 'PASİF FİRMA KAYDI: DENEME GIDA A.Ş. (Ortak)', '']);
  esit('Ana Excel: her dosya bir satır', ae.length - 1, 10);
  esit('yalnız eski sorgu sayfaları yok: haciz ve kesinleşme istenmedi', [kuyruk.hacizSayfasi(false), kuyruk.kesinlesmeSayfasi(false)], [null, null]);

  /* Yalnız yeni kutu sorguları (sahte bağlantı): Ana Excel Sütunları ilk sayfa */
  const yalniz = K.olustur({ adaptor: U.SAHTE, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  const sahteListe = [['İcra Dairesi', 'Dosya No', 'Borçlu']];
  for (let i = 1; i <= 40; i++) sahteListe.push(['Örnekköy 1. İcra Dairesi', '2031/' + i, 'ÖRNEK KİŞİ ' + i]);
  yalniz.yukle(K.isleriCikar(sahteListe, ['kamu', 'firma', 'alacakli']).isler);
  await yalniz.baslat();
  esit('yalnız yeni sorgular: Ana Excel Sütunları önde', yalniz.sonucSayfalari(true).map(function (s) { return s.ad; }), ['Ana Excel Sütunları', 'Sorgu Sonuçları']);
  const sahteSonuc = yalniz.veri().isler.filter(function (i) { return i.sonuc.firma; });
  dogru('sahte bağlantı üç sorguya da "(sahte)" işaretli sonuç üretir', sahteSonuc.length > 30 && sahteSonuc.every(function (i) { return ['kamu', 'firma', 'alacakli'].every(function (k) { return i.sonuc[k] && /\(sahte\)|yok/i.test(i.sonuc[k].ozet); }); }));
  dogru('sahte sonuçlarda hem var hem yok çıkar', ['kamu', 'firma', 'alacakli'].every(function (k) { return sahteSonuc.some(function (i) { return i.sonuc[k].deger === 'var'; }) && sahteSonuc.some(function (i) { return i.sonuc[k].deger === 'yok'; }); }));
  dogru('sahte sayfa işaretli', yalniz.anaExcelSayfasi(true).satirlar.slice(1).every(function (r) { return /^SAHTE SONUÇ/.test(r[19]); }));

  const bayt = await Y.bayt(sayfalar, { paylasimliMetin: true });
  dogru('Excel üretildi', bayt.length > 2000 && bayt[0] === 0x50 && bayt[1] === 0x4B);
  if (process.argv[2]) { fs.writeFileSync(process.argv[2], bayt); console.log('Excel yazıldı: ' + process.argv[2]); }

  console.log((kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.log('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : JSON.stringify(e))); process.exit(2); });

  } });

  /* ===== test-dogrudan.js (eklenti 0.13.0, değiştirilmeden) ===== */
  testler.push({ ad: "test-dogrudan.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: UYAP'ın kendi adresinde (avukat.uyap.gov.tr) çalışmanın testleri (0.13.0)
 *
 * Çalıştırma:  node test/test-dogrudan.js
 * UYAP'a bağlanmaz. Bütün adlar, numaralar, barkodlar ve metinler uydurmadır; sahte bir "UYAP" (fetch) ile aynı liste
 * bir kez UYAP'ın kendi adresindeymiş gibi, bir kez İmza Pro üzerindenmiş gibi baştan sona çalıştırılır.
 *
 * Bakılanlar: isteklerin gittiği yol (kök yol / İmza Pro öneki), İmza Pro denetim başlıkları, PTT barkod sorgusunun
 * UYAP'ın kendi adresinde hiç atılmaması, oturum / güvenlik kodu / kısıt hallerinde durma ve kaldığı yerden sürme.
 */
'use strict';
const zlib = require('zlib');

globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../kuyruk.js');
require('../adaptor.js');
const U = globalThis.UyapBaglanti, K = globalThis.SorguKuyrugu;

let gecen = 0, kalan = 0;
function esit(ad, gercek, beklenen) {
  const a = JSON.stringify(gercek), b = JSON.stringify(beklenen);
  if (a === b) { gecen++; return; }
  kalan++;
  console.log('KALDI  ' + ad + '\n   beklenen: ' + b + '\n   gelen:    ' + a);
}
function dogru(ad, kosul) { esit(ad, !!kosul, true); }

/* ---------- uydurma belgeler (test-maas.js ile aynı kalıplar) ---------- */
function udf(metin) {
  const veri = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[' + metin + ']]></content><properties><pageFormat/></properties></template>', 'utf8');
  const sikisik = zlib.deflateRawSync(veri), ad = Buffer.from('content.xml'), crc = zlib.crc32(veri);
  const yerel = Buffer.alloc(30); yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(8, 8); yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(sikisik.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46); merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(20, 4); merkez.writeUInt16LE(20, 6); merkez.writeUInt16LE(8, 10); merkez.writeUInt32LE(crc, 16); merkez.writeUInt32LE(sikisik.length, 20); merkez.writeUInt32LE(veri.length, 24); merkez.writeUInt16LE(ad.length, 28); merkez.writeUInt32LE(0, 42);
  const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + sikisik.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, sikisik, merkez, ad, son]));
}
function muzekkereMetni(isveren) {
  return ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/2002 ESAS', '03/11/2030', isveren, 'MAAŞ HACİZ MÜZEKKERESİ',
    'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'VEKİLİ : Av. DENEME VEKİL', 'BORÇLU : DENEME BORÇLU', 'BORÇ MİKTARI : 12.345,67 TL',
    'Yukarıda adı yazılı borçlunun kurumunuzdan/iş yerinizden almakta olduğu maaş veya ücretinin 1/4\'ünün haczine karar verilmiştir.',
    'Kesintilerin yapılarak dosyamıza gönderilmesi, İ.İ.K\'nun 355. maddesi gereğince bir hafta içinde bildirilmesi rica olunur.', 'İcra Müdür Yardımcısı'].join('\n');
}
function tebligatSayfasi(o) {
  const l = [{ m: 'T.C.', x: 260, y: 800 }, { m: 'ÖRNEKKÖY 1. İCRA DAİRESİ', x: 200, y: 786 }, { m: '*' + o.barkod + '*', x: 400, y: 760 }, { m: 'Adı ve Soyadı:', x: 40, y: 700 }];
  o.blok.forEach(function (s, i) { l.push({ m: s, x: 150, y: 700 - i * 12 }); });
  l.push({ m: 'Tebligatı Çıkaran Merci', x: 40, y: 620 }, { m: 'Örnekköy 1. İcra Dairesi 2030/2001', x: 150, y: 620 });
  l.push({ m: 'BU ZARFTA', x: 40, y: 560 }, { m: o.icerik, x: 110, y: 560 }, { m: 'VARDIR.', x: 300, y: 560 });
  return [l];
}
function ptt(adimlar) { return { sonucAciklama: 'Başarılı', dongu: adimlar.map(function (a, i) { return { siraNo: i + 1, ITARIH: a[0], ISLEM: a[1], IMERK: 'ÖRNEKKÖY PDM' }; }) }; }

let evrakNo = 7000;
const BELGE = {}, PTT = {}, DOSYA = {};
function ev(tur, tarih, belge, ek) {
  const e = { evrakId: String(++evrakNo), tur: tur, onaylandigiTarih: tarih + ' 10:15', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi' };
  if (ek) e.ekEvrakListesi = [{ ekTuru: ek }];
  if (belge) BELGE[e.evrakId] = belge;
  return e;
}
/*
 * 2001: borçluya PTT ile ödeme emri tebligatı, sonrasında dosyaya bir tebliğ mazbatası girmiş. Sayılmaması gerekenler de
 * var: tebligattan önceki mazbata, e-tebliğ mazbatası (iki yazımıyla) ve 60 günden sonra giren mazbata.
 */
DOSYA['2001'] = [
  ev('Tebliğ Mazbatası', '01/11/2030'),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000211', blok: ['DENEME BORÇLU', 'Örnek Mah. Deneme Sk. No:1 Örnekköy'], icerik: 'Örnek 7 Ödeme Emri' }) }),
  ev('Tebliğ Mazbatası', '12/11/2030'),
  ev('Kapalı E-Tebliğ Mazbatası', '13/11/2030'),
  ev('E-Tebligat Mazbatası', '14/11/2030'),
  ev('Tebliğ Mazbatası', '10/01/2031')
];
PTT['2700000000211'] = ptt([['04/11/2030', 'KABUL EDİLDİ'], ['09/11/2030', 'TESLİM EDİLDİ Kendisine']]);
/* 2002: işverene PTT ile maaş haczi müzekkeresi tebligatı, sonrasında bir tebliğ mazbatası */
DOSYA['2002'] = [
  ev('Tensip zaptı', '02/11/2030', null, 'Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, '),
  ev('Haciz Karar Yazısı', '03/11/2030', { udf: muzekkereMetni('ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ') }),
  ev('Kapalı Tebligat', '04/11/2030', { pdf: tebligatSayfasi({ barkod: '2700000000222', blok: ['ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ', 'Sanayi Mah. Fabrika Cad. No:12 Örnekköy'], icerik: 'Haciz Karar Yazısı' }) }),
  ev('Tebliğ Mazbatası', '13/11/2030'),
  ev('Tebliğ Mazbatası', '20/02/2031')
];
PTT['2700000000222'] = ptt([['04/11/2030', 'KABUL EDİLDİ'], ['08/11/2030', 'TESLİM EDİLDİ İşyerinde Daimi Çalışanına / A*** B***']]);
for (let n = 2003; n <= 2008; n++) DOSYA[String(n)] = [];

function yanit(durum, govde) {
  const bayt = govde instanceof Uint8Array ? govde : new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
const OTURUM_YOK = '<root><error>nosessionobject</error></root>';

/*
 * Sahte sunucu. "ariza" verilirse her isteğe o yanıtı verir (oturum yok, güvenlik kodu, kısıt, bağlantı kopması);
 * verilmezse UYAP gibi yanıtlar. Giden her isteğin adresi, yöntemi, başlık adları ve çerez seçeneği kaydedilir.
 */
function sunucu() {
  const s = { giden: [], ariza: null };
  s.getir = async function (url, secenek) {
    secenek = secenek || {};
    const g = secenek.body ? JSON.parse(secenek.body) : {};
    s.giden.push({ url: url.replace(/\?.*$/, ''), tam: url, yontem: secenek.method, cerez: secenek.credentials, xBasliklari: Object.keys(secenek.headers || {}).filter(function (h) { return /^x-/i.test(h); }).sort() });
    if (s.ariza === 'kopuk') throw new Error('ağ yok');
    if (s.ariza === 'oturum401') return yanit(401, OTURUM_YOK);
    if (s.ariza === 'oturum200') return yanit(200, OTURUM_YOK);
    if (s.ariza === 'guvenlikKodu') return yanit(200, { errorCode: 'PRTL_GNL_100063', error: 'Güvenlik kodu gerekli' });
    if (s.ariza === 'kisit') return yanit(403, 'Forbidden');
    if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }]);
    if (/search_phrase_detayli/.test(url)) return yanit(200, [g.dosyaDurumKod === 0 && DOSYA[g.dosyaSira] ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' }] : []]);
    if (/ws_sorgu_bakiyesi/.test(url)) return yanit(200, { sorguKalanIslemSayisi: 5 });
    if (/dosya_borclu_list/.test(url)) return yanit(200, [{ kisiKurumId: 5, turu: 0, kisiTumDVO: { adi: 'DENEME', soyadi: 'BORÇLU' } }]);
    if (/list_dosya_evraklar/.test(url)) return yanit(200, { tumEvraklar: { 'Dosya Evrakları': DOSYA[String(g.dosyaId).slice(1)] || [] }, pageTotal: 1 });
    if (/view_document_brd/.test(url)) {
      const id = url.match(/evrakId=([^&]+)/)[1], b = BELGE[id];
      return yanit(200, b && b.udf ? udf(b.udf) : new TextEncoder().encode('%PDF-sahte ' + id));
    }
    if (/ptt_barkod_sorgula/.test(url)) return yanit(200, PTT[g.barcode] || { sonucAciklama: 'Kayıt yok', dongu: [] });
    throw new Error('Beklenmeyen istek: ' + url);
  };
  return s;
}
const UYAP = { hostname: 'avukat.uyap.gov.tr', host: 'avukat.uyap.gov.tr', origin: 'https://avukat.uyap.gov.tr', pathname: '/main/avukat/index.jsp' };
const IMZA = { hostname: '127.0.0.1', host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', pathname: '/' };
function baglanti(s, konum, taban) {
  return U.gercek({
    fetch: s.getir, konum: konum, taban: taban === undefined ? null : taban, bekle: function () { return Promise.resolve(); }, ocr: null,
    pdfMetni: function (bayt) { const id = new TextDecoder().decode(bayt).replace('%PDF-sahte ', ''); return Promise.resolve(BELGE[id].pdf); }
  });
}
function kuyrukKur(adaptor) {
  return K.olustur({ adaptor: adaptor, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-02'; } });
}
function liste(siralar, kalemler) {
  return K.isleriCikar([['İcra Dairesi', 'Dosya No', 'Borçlu']].concat(siralar.map(function (n) { return ['Örnekköy 1. İcra Dairesi', '2030/' + n, 'Deneme Borçlu ' + n]; })), kalemler).isler;
}

(async function () {
  /* ---------- 1. Aracın açıldığı yerin tanınması ---------- */
  const yer = function (ad, yol) { const y = U.ortam({ hostname: ad, pathname: yol }); return [y.uyap, y.ptt, y.girisSayfasi]; };
  esit('ortam: avukat.uyap.gov.tr giriş sayfası', yer('avukat.uyap.gov.tr', '/giris'), [true, false, true]);
  esit('ortam: avukat.uyap.gov.tr giriş sayfası, alt yol', yer('avukat.uyap.gov.tr', '/giris/edevlet'), [true, false, true]);
  esit('ortam: avukat.uyap.gov.tr ana sayfa', yer('avukat.uyap.gov.tr', '/main/avukat/index.jsp'), [true, false, false]);
  esit('ortam: "/girisim" giriş sayfası sayılmaz', yer('avukat.uyap.gov.tr', '/girisim'), [true, false, false]);
  esit('ortam: avukatbeta.uyap.gov.tr', yer('avukatbeta.uyap.gov.tr', '/'), [true, false, false]);
  esit('ortam: büyük harfli ad', yer('AVUKAT.UYAP.GOV.TR', '/giris'), [true, false, true]);
  esit('ortam: sonu noktalı alan adı', yer('avukat.uyap.gov.tr.', '/giris'), [true, false, true]);
  esit('ortam: İmza Pro (başka adres)', yer('127.0.0.1', '/'), [false, true, false]);
  esit('ortam: başka adresin "/giris" yolu UYAP girişi sayılmaz', yer('ornek-sunucu.test', '/giris'), [false, true, false]);
  esit('ortam: uyap.gov.tr ile biten başka alan adı UYAP sayılmaz', yer('avukat.uyap.gov.tr.ornek.test', '/'), [false, true, false]);
  esit('ortam: sonu uyap.gov.tr gibi yazılmış ad UYAP sayılmaz', yer('sahteuyap.gov.tr', '/'), [false, true, false]);
  esit('ortam: adres yoksa', [U.ortam().uyap, U.ortam(null).ptt, U.ortam({}).girisSayfasi], [false, true, false]);
  esit('ortam: adlar', [U.ortam(UYAP).ad, U.ortam(IMZA).ad], ['UYAP Avukat Portal (doğrudan)', 'UYAP Avukat Portal (İmza Pro üzerinden)']);
  /* Portal tek sayfa uygulaması: giriş yapılınca adres değişir, bağlantı her soruluşta o anki adrese bakar */
  const canli = Object.assign({}, UYAP, { pathname: '/giris' });
  const bCanli = baglanti(sunucu(), canli);
  const girisOnce = bCanli.ortam().girisSayfasi;
  canli.pathname = '/main/avukat/index.jsp';
  esit('bağlantı: giriş sayfası uyarısı girişten sonra kalkar', [girisOnce, bCanli.ortam().girisSayfasi, bCanli.ad, bCanli.hazir], [true, false, 'UYAP Avukat Portal (doğrudan)', true]);
  dogru('uç adları yalnız dosya adıdır (başka adrese gidemez)', Object.keys(U.UCLAR).every(function (k) { return /^[A-Za-z0-9_]+\.(?:ajx|uyap)$/.test(U.UCLAR[k]); }));

  /* ---------- 2. UYAP'ın kendi adresinde baştan sona ---------- */
  const sU = sunucu(), kU = kuyrukKur(baglanti(sU, UYAP));
  kU.yukle(liste(['2001', '2002', '2999'], ['tebligat', 'maas']));
  await kU.baslat();
  const isU = function (n) { return kU.veri().isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  esit('UYAP: liste bitti, durmadı', [kU.durum().bekliyor, kU.durum().durmaNedeni], [0, '']);
  esit('UYAP: dosya durumları', [isU('2001').durum, isU('2002').durum, isU('2999').durum], ['tamam', 'tamam', 'bulunamadi']);
  const adresler = sU.giden.map(function (x) { return x.url; });
  dogru('UYAP: bütün istekler kök yola gider (önek yok, başka adres yok)', adresler.length > 8 && adresler.every(function (u) { return /^\/[A-Za-z0-9_]+\.(?:ajx|uyap)$/.test(u); }));
  dogru('UYAP: tam adreslerde de alan adı yok', sU.giden.every(function (x) { return x.tam.charAt(0) === '/' && x.tam.charAt(1) !== '/' && x.tam.indexOf('://') === -1; }));
  esit('UYAP: PTT barkod isteği hiç atılmaz', adresler.filter(function (u) { return /ptt/i.test(u); }), []);
  esit('UYAP: İmza Pro denetim başlıkları gönderilmez', sU.giden.filter(function (x) { return x.xBasliklari.length; }).length, 0);
  dogru('UYAP: her istek oturum çereziyle gider', sU.giden.every(function (x) { return x.cerez === 'include'; }));
  dogru('UYAP: sorgu uçları POST, evrak GET; başka yöntem yok', sU.giden.every(function (x) { return /view_document_brd/.test(x.url) ? x.yontem === 'GET' : x.yontem === 'POST'; }));
  /* 2001: daire listesi, dosya arama, borçlu listesi, evrak listesi, tebligat evrakı; sonra 2002'nin araması gelir (hak sayacı okunmaz: haktan düşen sorgu yok) */
  esit('UYAP: 2001 dosyasının istek sırası', sU.giden.slice(0, 6).map(function (x) { return x.url; }),
    ['/avukat_mahkemeleri_sorgula.ajx', '/search_phrase_detayli.ajx', '/dosya_borclu_list.ajx', '/list_dosya_evraklar.ajx', '/view_document_brd.uyap', '/search_phrase_detayli.ajx']);
  esit('UYAP: hak sayacı gereksiz yere okunmaz', adresler.filter(function (u) { return /ws_sorgu_bakiyesi/.test(u); }), []);
  esit('UYAP: evrak adresi kök yolda, kimlikleriyle', sU.giden.filter(function (x) { return /view_document_brd/.test(x.url); })[0].tam, '/view_document_brd.uyap?evrakId=' + DOSYA['2001'].filter(function (e) { return e.tur === 'Kapalı Tebligat'; })[0].evrakId +'&dosyaId=D2001');
  /* Mazbata sayımı: yalnız tebligattan sonraki 60 gün içindeki kâğıt mazbata (önceki, e-tebliğ ve 67 gün sonraki sayılmaz) */
  esit('UYAP: tebligat sonucu (barkod yazılır, PTT sonucu yok, mazbata tarihi var)', isU('2001').sonuc.tebligat.ozet,
    '04.11.2030 tarihli tebligat, barkod 2700000000211; barkod sorgusu yalnız İmza Pro üzerinden yapılabiliyor. Dosyada tebligattan sonra tarihli 1 tebliğ mazbatası var (12.11.2030); taranmış resim olduğu için hangisinin bu tebligata ait olduğu okunamaz, elle bakın');
  esit('UYAP: PTT\'siz kalan sonuçlar işaretlenir', [isU('2001').sonuc.tebligat.ek.pttYok, isU('2002').sonuc.maas.ek.satirlar[0].pttYok], [true, true]);
  esit('UYAP: tebligat ekinde barkod, adres ve önerilen iş duruyor', [isU('2001').sonuc.tebligat.ek.barkod, isU('2001').sonuc.tebligat.ek.tebligatAdresi, !!isU('2001').sonuc.tebligat.ek.onerilenIs], ['2700000000211', 'Örnek Mah. Deneme Sk. No:1 Örnekköy', true]);
  const rU = isU('2002').sonuc.maas.ek.satirlar[0];
  esit('UYAP: maaş haczi tebligatı (işveren, barkod, tebligat tarihi okunur; sonuç sorgulanamaz)', [rU.durum, rU.sonucTarihi, rU.tebligatTuru, rU.tebligatTarihi, rU.barkod, rU.isveren],
    ['BARKOD SORGULANAMADI', '', 'PTT', '04.11.2030', '2700000000222', 'ÖRNEK TEKSTİL SANAYİ VE TİCARET ANONİM ŞİRKETİ']);
  dogru('UYAP: maaş haczi notunda neden ve dosyadaki mazbata yazıyor (60 günden sonraki sayılmaz)', /yalnız İmza Pro üzerinden/.test(rU.not) && /tebligattan sonra tarihli 1 tebliğ mazbatası var \(13\.11\.2030\); taranmış resim olduğu için hangisinin bu tebligata ait olduğu okunamaz\./.test(rU.not));
  /* Borçluya giden tebligat da 2002 dosyasında yok: tebligat sorgusu orada "bulunamadı" der, PTT'ye yine gidilmez */
  dogru('UYAP: 2002 tebligat sorgusu da sonuçlandı', typeof isU('2002').sonuc.tebligat.ozet === 'string' && isU('2002').sonuc.tebligat.ozet.length > 0);

  /* ---------- 3. Aynı liste İmza Pro üzerinden: yol öneki, denetim başlıkları, PTT sorgusu ---------- */
  const sI = sunucu(), kI = kuyrukKur(baglanti(sI, IMZA, '/sunucu/'));
  kI.yukle(liste(['2001', '2002', '2999'], ['tebligat', 'maas']));
  await kI.baslat();
  const isI = function (n) { return kI.veri().isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  esit('İmza Pro: liste bitti, durmadı', [kI.durum().bekliyor, kI.durum().durmaNedeni], [0, '']);
  const uyapUclari = sI.giden.filter(function (x) { return !/ptt_barkod/.test(x.url); }), pttIstekleri = sI.giden.filter(function (x) { return /ptt_barkod/.test(x.url); });
  dogru('İmza Pro: UYAP uçları önekle çağrılır', uyapUclari.length > 8 && uyapUclari.every(function (x) { return /^\/sunucu\/[A-Za-z0-9_]+\.(?:ajx|uyap)$/.test(x.url); }));
  esit('İmza Pro: denetim başlıkları her UYAP isteğinde', uyapUclari.filter(function (x) { return x.xBasliklari.join() !== 'X-Birim-Adi,X-Birim-Id,X-Birim-Turu2,X-Borclu,X-Dosya-Durum,X-Dosya-No'; }).length, 0);
  esit('İmza Pro: PTT barkod sorgusu İmza Pro\'nun kendi ucuna, iki tebligat için', pttIstekleri.map(function (x) { return x.url; }), ['/ptt_barkod_sorgula.ajx', '/ptt_barkod_sorgula.ajx']);
  dogru('İmza Pro: tebligat sonucu PTT\'den', /^Tebliğ edildi 09\.11\.2030/.test(isI('2001').sonuc.tebligat.ozet));
  const rI = isI('2002').sonuc.maas.ek.satirlar[0];
  esit('İmza Pro: maaş haczi tebligatı tebliğ edilmiş', [rI.durum, rI.sonucTarihi, rI.barkod], ['TEBLİĞ EDİLDİ', '08.11.2030', '2700000000222']);
  esit('İmza Pro: sonuçlar PTT\'siz diye işaretlenmez', [isI('2001').sonuc.tebligat.ek.pttYok, rI.pttYok], [undefined, undefined]);
  /* İki yerde aynı dosyalar, PTT dışında aynı uçlar aynı sırayla */
  esit('iki yerde aynı uçlar aynı sırayla (PTT dışında)', adresler.map(function (u) { return u.slice(1); }), uyapUclari.map(function (x) { return x.url.replace('/sunucu/', ''); }));
  /* Önek verilmemiş ve sayfadan da okunamıyorsa (node) sunucu adı önek olur; UYAP'ta bu yola hiç girilmez */
  const sO = sunucu(), bO = baglanti(sO, IMZA);
  await bO.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/2001' }, { hakOku: false });
  esit('İmza Pro: önek bilinmiyorsa sunucu adından', sO.giden[0].url, '/127.0.0.1:3000/avukat_mahkemeleri_sorgula.ajx');
  const sT = sunucu(), bT = baglanti(sT, UYAP, '/yanlis-onek/');
  await bT.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/2001' }, { hakOku: false });
  esit('UYAP: önek verilmiş olsa da kök yol kullanılır', sT.giden.map(function (x) { return x.url; }), ['/avukat_mahkemeleri_sorgula.ajx', '/search_phrase_detayli.ajx']);

  /* ---------- 4. Durma halleri (UYAP'ın kendi adresinde) ---------- */
  async function durdur(ariza, kalemler) {
    const s = sunucu(), k = kuyrukKur(baglanti(s, UYAP));
    s.ariza = ariza;
    k.yukle(liste(['2001', '2002', '2003', '2004', '2005', '2006', '2007'], kalemler || ['tebligat']));
    await k.baslat();
    return { s: s, k: k };
  }
  let d = await durdur('oturum401');
  esit('oturum yok (401): OTURUM ile durur, tek istek atılır, dosya sırada kalır', [d.k.durum().durmaNedeni, d.s.giden.length, d.k.durum().bekliyor, d.k.durum().hata], [K.DURDURAN.OTURUM, 1, 7, 0]);
  /* Giriş yapılınca kaldığı yerden sürer: hiçbir dosya atlanmaz, yeniden sorgulanmaz */
  d.s.ariza = null;
  await d.k.baslat();
  esit('girişten sonra sürdürülür: liste biter', [d.k.durum().bekliyor, d.k.durum().durmaNedeni, d.k.durum().tamam], [0, '', 7]);
  esit('girişten sonra her dosya bir kez aranır', d.s.giden.filter(function (x) { return /search_phrase_detayli/.test(x.url); }).length, 7);
  d = await durdur('oturum200');
  esit('oturum düşmüş (200 + nosessionobject): OTURUM ile durur', [d.k.durum().durmaNedeni, d.s.giden.length, d.k.durum().bekliyor], [K.DURDURAN.OTURUM, 1, 7]);
  d = await durdur('guvenlikKodu');
  esit('güvenlik kodu istendi: CAPTCHA ile durur, tek istek', [d.k.durum().durmaNedeni, d.s.giden.length, d.k.durum().bekliyor], [K.DURDURAN.CAPTCHA, 1, 7]);
  dogru('güvenlik kodu mesajı ne yapılacağını söyler, kodu aracın girmediğini de', /elle bir dosya sorgulayın/.test(K.DURDURAN.CAPTCHA) && /kendiniz girin/.test(K.DURDURAN.CAPTCHA) && /araç kodu girmez/.test(K.DURDURAN.CAPTCHA));
  d = await durdur('kisit');
  esit('erişim reddi (403): KISIT ile durur, yeniden denemez', [d.k.durum().durmaNedeni, d.s.giden.length, d.k.durum().bekliyor], [K.DURDURAN.KISIT, 1, 7]);
  d = await durdur('kopuk');
  esit('bağlantı yok: art arda 5 dosyada hata alınca durur, kalan dosyalar sırada kalır', [d.k.durum().durmaNedeni, d.k.durum().hata, d.k.durum().bekliyor], ['Art arda 5 dosyada hata alındı; durduruldu.', 5, 2]);
  dogru('bağlantı yokken dosya "bulunamadı" sayılmaz', d.k.durum().bulunamadi === 0 && /Bağlantı kurulamadı/.test(d.k.veri().isler[0].not));
  /* Oturum sorgunun ortasında düşerse (evrak isteğinde) yine durur; dosya yarım sonuçla "tamam" yazılmaz */
  const asil = sunucu().getir;
  const bY =U.gercek({ fetch: function (url, sec) { return /view_document_brd/.test(url) ? Promise.resolve(yanit(401, OTURUM_YOK)) : asil(url, sec); }, konum: UYAP, bekle: function () { return Promise.resolve(); }, ocr: null, pdfMetni: function () { return Promise.resolve([[]]); } });
  const kY2 = kuyrukKur(bY);
  kY2.yukle(liste(['2001', '2002'], ['tebligat']));
  await kY2.baslat();
  esit('oturum evrak isteğinde düşerse durur, dosya sırada kalır', [kY2.durum().durmaNedeni, kY2.durum().bekliyor, kY2.durum().tamam], [K.DURDURAN.OTURUM, 2, 0]);

  /* ---------- 5. UYAP'ta PTT'siz kalan sonuç, aynı gün İmza Pro'da yeniden yüklenince yinelenir ---------- */
  const kopya = function (k) { return JSON.parse(JSON.stringify(k.veri())); };
  const ayniListe = function () { return liste(['2001', '2002', '2999'], ['tebligat', 'maas']); };
  const kurDurumla = function (adaptor, durum) { return K.olustur({ adaptor: adaptor, durum: durum, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); }, bugun: function () { return '2030-12-02'; } }); };
  /* Eklentide iki adresin kaydı ortaktır: UYAP'ta biten listenin kaydıyla İmza Pro'da yeni bir motor kurulur */
  const sG = sunucu(), kG = kurDurumla(baglanti(sG, IMZA, '/sunucu/'), kopya(kU));
  const yuk = kG.yukle(ayniListe());
  esit('İmza Pro\'da yeniden yükleme: PTT\'siz kalan iki dosya sıraya girer, bulunamayan girmez', [yuk.eklenen, yuk.pttYeniden, yuk.ekSorgu, yuk.bugunYapilmis], [2, 2, 0, 1]);
  const isG = function (n) { return kG.veri().isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  esit('yeniden yükleme: yalnız PTT\'siz sonuç silinir, öteki sonuç durur', [!!isG('2001').sonuc.tebligat, !!isG('2001').sonuc.maas, !!isG('2002').sonuc.tebligat, !!isG('2002').sonuc.maas, !!isG('2001').dosya], [false, true, true, false, false]);
  await kG.baslat();
  esit('yeniden yükleme: liste biter', [kG.durum().bekliyor, kG.durum().durmaNedeni], [0, '']);
  dogru('yeniden yükleme: tebligat sonucu PTT\'den gelir', /^Tebliğ edildi 09\.11\.2030/.test(isG('2001').sonuc.tebligat.ozet) && isG('2001').sonuc.tebligat.ek.pttYok === undefined);
  esit('yeniden yükleme: maaş haczi tebligatı PTT\'den gelir', [isG('2002').sonuc.maas.ek.satirlar[0].durum, isG('2002').sonuc.maas.ek.satirlar[0].sonucTarihi], ['TEBLİĞ EDİLDİ', '08.11.2030']);
  esit('yeniden yükleme: iki PTT sorgusu atılır, başka sorgu yinelenmez', [sG.giden.filter(function (x) { return /ptt_barkod/.test(x.url); }).length, sG.giden.filter(function (x) { return /search_phrase_detayli/.test(x.url); }).length], [2, 2]);
  dogru('yeniden yükleme: istekler İmza Pro önekiyle gider', sG.giden.filter(function (x) { return !/ptt_barkod/.test(x.url); }).every(function (x) { return x.url.indexOf('/sunucu/') === 0; }));
  esit('yeniden yükleme: günlük dosya sayısı ikinci kez artmaz', kG.veri().dosyaSayisi, kU.veri().dosyaSayisi);
  /* Üçüncü kez yüklenirse artık yinelenecek bir şey yoktur */
  esit('PTT sonucu alındıktan sonra yeniden yükleme bir şey eklemez', (function () { const r = kG.yukle(ayniListe()); return [r.eklenen, r.pttYeniden, r.bugunYapilmis]; })(), [0, 0, 3]);
  /* PTT'siz kalan sonuç, PTT olmayan yerde (yine UYAP'ta) yeniden yüklenince yinelenmez; boşuna istek atılmaz */
  esit('UYAP\'ta yeniden yükleme bir şey eklemez', (function () { const r = kurDurumla(baglanti(sunucu(), UYAP), kopya(kU)).yukle(ayniListe()); return [r.eklenen, r.pttYeniden, r.bugunYapilmis]; })(), [0, 0, 3]);
  /* İmza Pro'da alınmış sonuç UYAP'ta yeniden yüklenince de yinelenmez */
  esit('İmza Pro sonucu UYAP\'ta yeniden yüklenince yinelenmez', (function () { const r = kurDurumla(baglanti(sunucu(), UYAP), kopya(kI)).yukle(ayniListe()); return [r.eklenen, r.pttYeniden, r.bugunYapilmis]; })(), [0, 0, 3]);
  /* Yeni listede tebligat istenmiyorsa (yalnız maaş) tebligat sonucu silinmez */
  const kY = kurDurumla(baglanti(sunucu(), IMZA, '/sunucu/'), kopya(kU)), yY = kY.yukle(liste(['2001', '2002'], ['maas']));
  esit('yalnız istenen sorgu yinelenir', [yY.eklenen, yY.pttYeniden, !!kY.veri().isler[0].sonuc.tebligat, !!kY.veri().isler[1].sonuc.maas], [1, 1, true, false]);
  /* Motor düzeyinde: tebligat yinelenirken ona dayanan kapanma kontrolü de yeniden hesaplanır; öteki sonuçlar durur */
  const cagrilar = [];
  const sahteBaglanti = function (ptt) {
    return { ad: 'sahte', hazir: true, kendiBekler: true, ortam: function () { return { uyap: !ptt, ptt: ptt, girisSayfasi: false }; },
      dosyaBul: function () { cagrilar.push('bul'); return Promise.resolve({ dosyaId: 'D1', dosyaNo: '2030/2001' }); },
      sorgula: function (dosya, k) { cagrilar.push(k); return Promise.resolve(k === 'tebligat' ? { deger: 'bilinmiyor', ozet: ptt ? 'PTT sonucu' : 'PTT yok', ek: ptt ? {} : { pttYok: true } } : { deger: 'yok', ozet: k }); } };
  };
  const kM = kuyrukKur(sahteBaglanti(false));
  kM.yukle(liste(['2001'], ['tebligat', 'hacizler', 'kapanma']));
  await kM.baslat();
  esit('motor: UYAP\'ta üç sorgu yapılır', cagrilar.splice(0), ['bul', 'tebligat', 'hacizler', 'kapanma']);
  const kM2 = kurDurumla(sahteBaglanti(true), kopya(kM));
  esit('motor: yeniden yüklemede tebligat ve kapanma silinir, haciz tarihleri durur', (function () { const r = kM2.yukle(liste(['2001'], ['tebligat', 'hacizler', 'kapanma'])); const s = kM2.veri().isler[0].sonuc; return [r.eklenen, r.pttYeniden, Object.keys(s)]; })(), [1, 1, ['hacizler']]);
  await kM2.baslat();
  esit('motor: yalnız tebligat ve kapanma yinelenir', cagrilar.splice(0), ['bul', 'tebligat', 'kapanma']);
  esit('motor: yinelenen sonuç PTT\'li', [kM2.veri().isler[0].sonuc.tebligat.ozet, kM2.veri().isler[0].durum], ['PTT sonucu', 'tamam']);
  /* Bağlantı nerede çalıştığını bildirmiyorsa (deneme bağlantısı) hiçbir şey yinelenmez */
  const adsiz = sahteBaglanti(true); delete adsiz.ortam;
  esit('motor: ortam bildirmeyen bağlantıda yineleme yok', (function () { const r = kurDurumla(adsiz, kopya(kM)).yukle(liste(['2001'], ['tebligat', 'hacizler', 'kapanma'])); return [r.eklenen, r.pttYeniden, r.bugunYapilmis]; })(), [0, 0, 1]);

  console.log((kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.log('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : JSON.stringify(e))); process.exit(2); });

  } });

  /* ===== test-hacizler.js (eklenti 0.13.0, değiştirilmeden) ===== */
  testler.push({ ad: "test-hacizler.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: haciz tarihleri ve kesinleşme durumu sorgularının testleri (0.11.0)
 *
 * Çalıştırma:  node test/test-hacizler.js [çıktı.xlsx]
 * UYAP'a bağlanmaz. Bütün adlar, numaralar, plakalar ve metinler uydurmadır; sahte bir "UYAP" (fetch) ile sorgular
 * baştan sona çalıştırılır. İkinci parametre verilirse üretilen sonuç Excel'i o yola yazılır.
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
/* UDF: zip içinde content.xml. "veri" verilirse şablonlu evraktır: metin yer tutucu, değerler <data> bölümünde */
function udfXml(metin, veri) {
  return '<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[' + metin + ']]></content><properties><pageFormat/></properties>' + (veri ? '<elements resolver="hvl-default"><paragraph/></elements><data>' + veri + '</data>' : '') + '</template>';
}
function udf(metin, veri) {
  const ham = Buffer.from(udfXml(metin, veri), 'utf8');
  const sikisik = zlib.deflateRawSync(ham), ad = Buffer.from('content.xml'), crc = zlib.crc32(ham);
  const yerel = Buffer.alloc(30); yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(8, 8); yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(sikisik.length, 18); yerel.writeUInt32LE(ham.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46); merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(20, 4); merkez.writeUInt16LE(20, 6); merkez.writeUInt16LE(8, 10); merkez.writeUInt32LE(crc, 16); merkez.writeUInt32LE(sikisik.length, 20); merkez.writeUInt32LE(ham.length, 24); merkez.writeUInt16LE(ad.length, 28); merkez.writeUInt32LE(0, 42);
  const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + sikisik.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, sikisik, merkez, ad, son]));
}
function duzSayfa(satirlar) { return [satirlar.map(function (s, i) { return { m: s, x: 40, y: 780 - i * 14 }; })]; }

/* Taşıt mahrumiyet evrakı (PDF); gerçek evrakın cümlesi, uydurma plaka ve numaralarla */
function mahrumiyet(islem, plakalar, serh) {
  return duzSayfa(['T.C.', 'ÖRNEKKÖY 1. İCRA DAİRESİ', 'Dosya No : 2030/2001', 'Plaka(lar)', 'Şerh Türü : ' + (serh || 'Haciz')].concat(plakalar).concat([
    'Yukarıda belirtilen plaka(lar) üzerine yukarıda numarası yazılı dosya üzerinden mahrumiyet ' + (islem === 'kaldirma' ? 'kaldırılmıştır.' : 'eklenmiştir.'), 'Tarih : 05/10/2030 11:20']));
}
/* 89/1 haciz ihbarnamesi (şablonlu UDF): muhataplar veri bölümünde; bankaAdi ve ibanNo icra dairesinin kendi hesabıdır */
const IHBARNAME_METNI = 'T.C.\nil_Ilce\nilgiliIcraMudurlugu\ndosyaNo dosyaTur\nucuncuSahisAdiSoyadi\nHACİZ İHBARNAMESİ\nBorçlunun nezdinizdeki hak ve alacakları haczedilmiştir.';
function ihbarnameVerisi(muhataplar) {
  return '<il_Ilce>ÖRNEKKÖY</il_Ilce><ilgiliIcraMudurlugu>1. İCRA DAİRESİ</ilgiliIcraMudurlugu><dosyaNo>2030/2001</dosyaNo><tarih>12/10/2030</tarih><bankaAdi>T. ÖRNEK BANKASI T.A.O.</bankaAdi><ibanNo>TR000000000000000000000000</ibanNo>' +
    '<adisoyadiveadresiXfPGrp><borcluAdiSoyadiGrp><borcluAdiSoyadi>DENEME BORÇLU</borcluAdiSoyadi><tc_Kimlik>10000000000</tc_Kimlik></borcluAdiSoyadiGrp></adisoyadiveadresiXfPGrp>' +
    '<veadresiPGrp><ucuncuSahisAdiSoyadiGrp><ucuncuSahisAdiSoyadi>' + muhataplar + '</ucuncuSahisAdiSoyadi></ucuncuSahisAdiSoyadiGrp></veadresiPGrp><hacizHesap>Vadeli, vadesiz hesaplar</hacizHesap><hacizTarihi>12/10/2030</hacizTarihi>';
}
/* Taşınmaz şerh ekleme yazısı (şablonlu UDF): her taşınmaz bir satır; ikinci satırın adası boş */
const SERH_METNI = 'T.C.\nil_Ilce\nilgiliIcraMudurlugu\nTAPU MÜDÜRLÜĞÜNE\nmalikAdSoyad adına kayıtlı aşağıdaki taşınmazlara serh şerhi işlenmesi rica olunur.';
const SERH_VERISI = '<il_Ilce>ÖRNEKKÖY</il_Ilce><dosyaNo>2030/2001</dosyaNo><tarih>07/10/2030</tarih><aciklama/><malikAdSoyad>DENEME BORÇLU</malikAdSoyad><hacizNedeni>Takip borcu</hacizNedeni><serh>İcrai Haciz</serh>' +
  '<TabloXb><rowXb/><rowXc><siraNo>1</siraNo><ili_ilcesi>Örnekil / Örnekilçe</ili_ilcesi><mah_Koy>Deneme Mah.</mah_Koy><adaNo>100</adaNo><parsel>5</parsel><bagimsizBolum/></rowXc>' +
  '<rowXc><siraNo>2</siraNo><ili_ilcesi>Örnekil / Örnekilçe</ili_ilcesi><mah_Koy>Çayır Köyü</mah_Koy><adaNo/><parsel>42</parsel><bagimsizBolum/></rowXc></TabloXb>';
/* Maaş haczi yazısı: şablonlu (işveren veri bölümünde) ve şablonsuz */
const MAAS_SABLON_METNI = 'T.C.\nil_Ilce\nilgiliIcraMudurlugu\ndosyaNo\nkurum_FirmaAdi\nadres\nALACAKLI : alacakliAdiSoyadi\nBORÇLU : borcluAdiSoyadi\nYukarıda adı yazılı borçlunun almakta olduğu maaş veya ücretinin 1/4\'ünün haczine karar verilmiştir.';
const MAAS_VERISI = '<il_Ilce>ÖRNEKKÖY</il_Ilce><dosyaNo>2030/2001</dosyaNo><tarih>03/11/2030</tarih><kurum_FirmaAdi>ÖRNEK TEKSTİL A.Ş.</kurum_FirmaAdi><adres>Sanayi Mah. No:12 Örnekköy</adres><hacizBilgileri>Maaşın 1/4\'ü</hacizBilgileri>';
const MAAS_DUZ = ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/2003 ESAS', '04/11/2030', 'DENEME GIDA SANAYİ A.Ş.', 'MAAŞ HACİZ YAZISI', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : DENEME BORÇLU',
  'Yukarıda adı yazılı borçlunun iş yerinizden almakta olduğu maaş veya ücretinin 1/4\'ünün haczine karar verilmiştir.'].join('\n');
const ARAC_YAZISI = ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/2001 ESAS', 'ÖRNEKKÖY TRAFİK TESCİL ŞUBE MÜDÜRLÜĞÜNE', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : DENEME BORÇLU',
  'Borçlu adına kayıtlı 34 ABC 123 plakalı aracın kaydına haciz konulmasına karar verilmiştir.'].join('\n');
/* Dosya alacağına haciz ekleme evrakı (PDF) */
const DOSYA_ALACAGI = duzSayfa(['T.C.', 'ÖRNEKKÖY 1. İcra Dairesi', 'Dosya No : 2030/2001', 'DENEME BORÇLU \'nin aşağıda belirtilen dosyalardaki alacakları üzerine yukarıda numarası yazılı dosyadan haciz konulmuştur.',
  'Haciz Konulan Dosyalar', 'Örnekköy 2. İcra Dairesi - 2030/501, 2030/502', 'Denemeşehir 4. İcra Dairesi - 2029/77', 'Tarih : 20/11/2030 09:10']);

/* ---------- sahte UYAP ---------- */
let evrakNo = 7000;
const BELGE = {};
function ev(tur, tarih, belge) {
  const e = { evrakId: String(++evrakNo), tur: tur, onaylandigiTarih: tarih + ' 10:15', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi' };
  if (belge) BELGE[e.evrakId] = belge;
  return e;
}
const BANKALAR = 'ÖRNEK BANKASI A.Ş., DENEME KATILIM BANKASI A.Ş., ÖRNEKBANK T.A.Ş.';
const DOSYA = {}, BORCLU = {}, KESINLESEN = {}, TEKIL = {}, ACILIS = {};
const kisi = function (id, ad, soyad) { return { kisiKurumId: id, turu: 0, kisiTumDVO: { adi: ad, soyadi: soyad, tcKimlikNo: '1000000' + String(id).slice(-4) } }; };
const kesinlesen = function (id, ad) { return { kisiKurumBilgileriDVO: { kisiKurumId: id, turu: 0, kisiTumDVO: {} }, dosyaKisiDVO: {}, guncelKisiKurumId: id, ilkKisiKurumId: id, tarafRolu: 'BORÇLU', tarafAdi: ad, kisiMiKurumMu: 'K' }; };

/* 2001: her haciz türünden evrak var; takip kesinleşmiş */
DOSYA['2001'] = [
  ev('Kapalı Tebligat', '02/09/2030'), ev('Avukat Portal Haciz Talebi', '01/10/2030'), ev('Tensip zaptı', '02/10/2030'),
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '05/10/2030', { pdf: mahrumiyet('ekleme', ['34ABC123']) }),
  ev('Taşınmaz Şerh Ekleme Yazısı', '07/10/2030', { udf: SERH_METNI, veri: SERH_VERISI }),
  ev('Taşınmaz Şerh Ekleme Cevap Evrakı', '09/10/2030'),
  ev('İcra Daireleri Haciz Tebliğ Yazısı', '12/10/2030', { udf: IHBARNAME_METNI, veri: ihbarnameVerisi(BANKALAR) }),
  ev('İcra Daireleri Haciz Tebliğ Yazısı', '12/10/2030', { udf: IHBARNAME_METNI, veri: ihbarnameVerisi('DENEME YATIRIM BANKASI A.Ş.') }),
  ev('İcra Daireleri Haciz Tebliğ Yazısı', '12/10/2030', { udf: IHBARNAME_METNI, veri: ihbarnameVerisi('ÖRNEK FAKTORİNG A.Ş.') }),
  ev('İcra Daireleri Banka Haciz Yazısı', '14/10/2030'),
  ev('89/1 Haciz İhbarnamesi Cevabı', '15/10/2030'), ev('89/1 Haciz İhbarnamesi Cevabı', '18/10/2030'),
  ev('Haciz Karar Yazısı', '03/11/2030', { udf: MAAS_SABLON_METNI, veri: MAAS_VERISI }),
  ev('Haciz Karar Yazısı', '10/11/2030', { udf: ARAC_YAZISI }),
  ev('İcra Daireleri Haciz Tebliğ Yazısı', '16/11/2030', { udf: IHBARNAME_METNI, veri: ihbarnameVerisi('ÖRNEK LOJİSTİK A.Ş.') }),
  ev('Dosya Alacağına Haciz Ekleme Evrakı', '20/11/2030', { pdf: DOSYA_ALACAGI }),
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '21/11/2030', { pdf: mahrumiyet('kaldirma', ['34ABC123']) }),
  ev('Haciz Öncesi Hazırlanan Boş Haciz Zaptı Hazırlanması', '22/11/2030')
];
BORCLU['2001'] = [kisi(9101, 'DENEME', 'BORÇLU')]; KESINLESEN['2001'] = [kesinlesen(9101, 'DENEME BORÇLU')]; ACILIS['2001'] = { date: { year: 2030, month: 9, day: 2 }, time: { hour: 0, minute: 0, second: 0, nano: 0 } };
/* 2002: haciz evrakı yok; takip kesinleşmemiş, itiraz evrakı var */
DOSYA['2002'] = [ev('Kapalı Tebligat', '02/09/2030'), ev('Tebliğ Mazbatası', '09/09/2030'), ev('İtiraz Dilekçesi', '10/09/2030'), ev('Avukat Portal Haciz Talebi', '01/10/2030')];
BORCLU['2002'] = [kisi(9201, 'ÖRNEK', 'KİŞİ')]; KESINLESEN['2002'] = [];
/* 2003: evrak listesi iki sayfa; beş mahrumiyet evrakı (biri okunamıyor, en eskisi sınır dışında), şablonsuz maaş yazısı,
         okunamayan ihbarname; kesinleşen listesindeki kayıt borçluyla adından eşleşiyor */
DOSYA['2003'] = { sayfalar: [[
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '25/11/2030', { pdf: mahrumiyet('ekleme', ['06 DNM 45', '35AB1234']) }),
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '18/11/2030', { bozuk: true }),
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '11/11/2030', { pdf: mahrumiyet('ekleme', ['34XYZ99'], 'Yakalama') }),
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '06/11/2030', { pdf: mahrumiyet('ekleme', ['34ABC123']) }),
  ev('Haciz Karar Yazısı', '04/11/2030', { udf: MAAS_DUZ }),
  ev('İcra Daireleri Haciz Tebliğ Yazısı', '03/11/2030', { bozuk: true })
], [
  ev('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı', '01/10/2030', { pdf: mahrumiyet('ekleme', ['34ABC123']) }),
  ev('Taşınmaz Şerh Ekleme Yazısı', '20/09/2030', { udf: 'T.C.\nÖRNEKKÖY TAPU MÜDÜRLÜĞÜNE\nBorçlu adına kayıtlı taşınmazlara haciz şerhi işlenmesi rica olunur.' }),
  ev('Taşınmaz Şerh Ekleme Yazısı', '12/09/2030', { udf: SERH_METNI, veri: SERH_VERISI.replace('İcrai Haciz', 'İhtiyati Tedbir') })
]] };
BORCLU['2003'] = [kisi(9301, 'DENEME', 'ÜÇÜNCÜ')]; KESINLESEN['2003'] = [kesinlesen(5555, 'Deneme ÜÇÜNCÜ')];
/* 2004: iki borçlu, biri kesinleşmiş; araç sorgusu çok borçlu dosyada atlanır, haciz tarihleri ve kesinleşme yine yapılır */
DOSYA['2004'] = [ev('İcra Daireleri Banka Haciz Yazısı', '14/10/2030'), ev('Yetkisizlik Kararı', '01/09/2030')];
BORCLU['2004'] = [kisi(9401, 'BİRİNCİ', 'BORÇLU'), kisi(9402, 'İKİNCİ', 'BORÇLU')]; KESINLESEN['2004'] = [kesinlesen(9402, 'İKİNCİ BORÇLU')];
/* 2005: kesinleşen borçlu listesi alınamıyor; borçlu bazında kesinleşme bilgisi sorulur */
DOSYA['2005'] = [ev('Kapalı Tebligat', '02/09/2030')];
BORCLU['2005'] = [kisi(9501, 'DENEME', 'BEŞİNCİ')]; KESINLESEN['2005'] = { hata: 'liste yok' }; TEKIL['9501'] = { islemSonucu: 'A', basarilimi: true };
/* 2006: listedeki kayıt borçluyla ne kimlikten ne addan eşleşiyor; kayıt sayısından çıkarılır */
DOSYA['2006'] = [ev('Kapalı Tebligat', '02/09/2030')];
BORCLU['2006'] = [kisi(9601, 'DENEME', 'ALTINCI')]; KESINLESEN['2006'] = [{ tarafRolu: 'BORÇLU', kisiMiKurumMu: 'K' }];
/* 2008: iki borçlu, liste biçimi tanınmıyor, borçlu bazında biri kesinleşmiş öteki öğrenilemiyor */
DOSYA['2008'] = [ev('Kapalı Tebligat', '02/09/2030')];
BORCLU['2008'] = [kisi(9801, 'DENEME', 'SEKİZ'), kisi(9802, 'ÖRNEK', 'SEKİZ')]; KESINLESEN['2008'] = 'beklenmeyen'; TEKIL['9801'] = { basarilimi: false }; TEKIL['9802'] = { baskaBicim: 1 };
/* 2010: sekiz ayrı günde haciz ihbarnamesi; en yeni altısı açılır, kalan iki günün ihbarnamesi açılmaz */
DOSYA['2010'] = [1, 2, 3, 4, 5, 6, 7, 8].map(function (g) { return ev('İcra Daireleri Haciz Tebliğ Yazısı', '0' + g + '/12/2030', { udf: IHBARNAME_METNI, veri: ihbarnameVerisi('ÖRNEK BANKASI A.Ş.') }); });
const KAPALI = ['2007'];

const giden = [];
function yanit(durum, govde) {
  const bayt = govde instanceof Uint8Array ? govde : new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
async function sahteUyap(url, secenek) {
  const g = secenek && secenek.body ? JSON.parse(secenek.body) : {};
  const uc = url.replace(/\?.*$/, '').replace(/^.*\//, '');
  giden.push(uc + (g.pageNumber ? '#' + g.pageNumber : ''));
  const no = String(g.dosyaId || '').slice(1);
  if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }]);
  if (/search_phrase_detayli/.test(url)) {
    const kapali = KAPALI.indexOf(g.dosyaSira) !== -1;
    const d = { dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' };
    if (ACILIS[g.dosyaSira]) d.dosyaAcilisTarihi = ACILIS[g.dosyaSira];
    if (g.dosyaDurumKod === 0) return yanit(200, [!kapali && DOSYA[g.dosyaSira] ? [d] : []]);
    return yanit(200, [kapali ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Kapalı (İnfaz)' }] : []]);
  }
  if (/ws_sorgu_bakiyesi/.test(url)) return yanit(200, { sorguKalanIslemSayisi: 5 });
  if (/dosya_borclu_list/.test(url)) return yanit(200, BORCLU[no] || []);
  if (/getTakibiKesinlesenBorcluListesi/.test(url)) return yanit(200, KESINLESEN[no]);
  if (/dosya_icra_kesinlesme_bilgileri/.test(url)) return yanit(200, TEKIL[String(g.kisiKurumId)] || { basarilimi: false });
  if (/list_dosya_evraklar/.test(url)) {
    const d = DOSYA[no];
    const sayfalar = Array.isArray(d) ? [d] : d.sayfalar;
    return yanit(200, { tumEvraklar: { 'Dosya Evrakları': sayfalar[g.pageNumber - 1] || [] }, pageTotal: sayfalar.length });
  }
  if (/view_document_brd/.test(url)) {
    const id = url.match(/evrakId=([^&]+)/)[1], b = BELGE[id];
    if (!b || b.bozuk) return yanit(200, '<html><body>Belge görüntülenemiyor</body></html>');
    return yanit(200, b.udf ? udf(b.udf, b.veri) : new TextEncoder().encode('%PDF-sahte ' + id));
  }
  throw new Error('Beklenmeyen istek: ' + url);
}
function baglantiKur() {
  return U.gercek({
    fetch: sahteUyap, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/',
    bekle: function () { return Promise.resolve(); },
    pdfMetni: function (bayt) { const id = new TextDecoder().decode(bayt).replace('%PDF-sahte ', ''); return Promise.resolve(BELGE[id].pdf); }
  });
}

(async function () {
  /* ---------- 1. Evrak adından haciz sınıfı (adlar gerçek dosyalarda görülenler) ---------- */
  const sinif = U.hacizEvrakSinifi;
  esit('sınıf: taşıt mahrumiyet', sinif('Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı'), 'aracSerh');
  esit('sınıf: taşınmaz şerh ekleme yazısı', sinif('Taşınmaz Şerh Ekleme Yazısı'), 'tasinmazYazi');
  esit('sınıf: taşınmaz şerh ekleme cevabı', sinif('Taşınmaz Şerh Ekleme Cevap Evrakı'), 'tasinmazCevap');
  esit('sınıf: taşınmaz şerh kaldırma', sinif('Taşınmaz Şerh Kaldırma Yazısı'), 'tasinmazKaldirma');
  esit('sınıf: 89/1 ihbarnamesi', sinif('İcra Daireleri Haciz Tebliğ Yazısı'), 'ihbarname');
  esit('sınıf: 89/1 cevabı ihbarname değil', sinif('89/1 Haciz İhbarnamesi Cevabı'), 'ihbarnameCevap');
  esit('sınıf: banka haciz yazısı', sinif('İcra Daireleri Banka Haciz Yazısı'), 'bankaYazi');
  esit('sınıf: haciz karar yazısı', sinif('Haciz Karar Yazısı'), 'maasYazi');
  esit('sınıf: maaş haczi müzekkeresi', sinif('Maaş Haczi Müzekkeresi'), 'maasYazi');
  esit('sınıf: dosya alacağına haciz', sinif('Dosya Alacağına Haciz Ekleme Evrakı'), 'dosyaAlacagi');
  esit('sınıf: dosya alacağı haczi kaldırma', sinif('Dosya Alacağına Haciz Kaldırma Evrakı'), 'dosyaAlacagiKaldirma');
  esit('sınıf: haciz talebi haciz evrakı değil', sinif('Avukat Portal Haciz Talebi'), null);
  esit('sınıf: tebligat ilgisiz', sinif('Kapalı Tebligat'), null);
  esit('sınıf: maaş bilgisi evrakı ilgisiz', sinif('Maaş Bilgisi Evrakı'), null);
  esit('sınıf: boş ad', sinif(''), null);

  /* ---------- 2. Belge çözümleyicileri ---------- */
  const pdfMetni = function (s) { return U.pdfSatirlari(s); };
  let a = U.aracSerhCoz(pdfMetni(mahrumiyet('ekleme', ['34ABC123'])));
  esit('araç şerhi: ekleme, haciz, plaka', a, { islem: 'ekleme', serhTuru: 'Haciz', plakalar: ['34ABC123'] });
  a = U.aracSerhCoz(pdfMetni(mahrumiyet('kaldirma', ['06 DNM 45', '35AB1234'])));
  esit('araç şerhi: kaldırma, boşluklu plaka birleştirilir', [a.islem, a.plakalar], ['kaldirma', ['06DNM45', '35AB1234']]);
  esit('araç şerhi: şerh türü yakalama', U.aracSerhCoz(pdfMetni(mahrumiyet('ekleme', ['34XYZ99'], 'Yakalama'))).serhTuru, 'Yakalama');
  esit('araç şerhi: ihtiyati haciz ayrı yazılır', U.aracSerhCoz('Şerh Türü : İhtiyati Haciz\nmahrumiyet eklenmiştir.').serhTuru, 'İhtiyati Haciz');
  esit('araç şerhi: evrak adındaki "Ekleme/Kaldırma" işlem sayılmaz', U.aracSerhCoz('TAŞIT MAHRUMİYET EKLEME/KALDIRMA EVRAKI\nPlaka 34ABC123').islem, '');
  esit('araç şerhi: iki fiil birden geçiyorsa belirsiz', U.aracSerhCoz('mahrumiyet eklenmiştir. Önceki şerh kaldırılmıştır.').islem, '');
  esit('araç şerhi: "eklenen mahrumiyet kaldırılmıştır" kaldırmadır', U.aracSerhCoz('05/10/2030 tarihinde eklenen mahrumiyet kaldırılmıştır.').islem, 'kaldirma');
  esit('araç şerhi: tarih ve saat plaka sanılmaz', U.aracSerhCoz('mahrumiyet eklenmiştir. Tarih : 05/10/2030 11:20 Dosya 2030/2001').plakalar, []);
  esit('araç şerhi: boş metin', U.aracSerhCoz(''), { islem: '', serhTuru: '', plakalar: [] });

  let v = U.udfVerisi(udfXml(IHBARNAME_METNI, ihbarnameVerisi(BANKALAR)));
  esit('UDF verisi: iç içe gruplardaki yaprak alanlar', [v.ucuncuSahisAdiSoyadi, v.dosyaNo, v.borcluAdiSoyadi], [[BANKALAR], ['2030/2001'], ['DENEME BORÇLU']]);
  esit('UDF verisi: veri bölümü yoksa boş', U.udfVerisi(udfXml('düz metin')), {});
  esit('UDF verisi: CDATA ve kaçışlı karakter', U.udfVerisi('<template><data><a><![CDATA[X & Y]]></a><b>P &amp; R &lt;1&gt;</b><c x="1">  iki   boşluk </c></data></template>'), { a: ['X & Y'], b: ['P & R <1>'], c: ['iki boşluk'] });
  esit('UDF verisi: adında nokta ve Türkçe harf olan etiket', U.udfVerisi('<data><av.vekilAdi>Av. DENEME VEKİL</av.vekilAdi><VEKİLİ>var</VEKİLİ></data>'), { 'av.vekilAdi': ['Av. DENEME VEKİL'], 'VEKİLİ': ['var'] });
  let ih = U.ihbarnameCoz(v, IHBARNAME_METNI);
  esit('ihbarname: muhatap banka', [ih.okundu, ih.banka, ih.muhatap], [true, true, BANKALAR]);
  ih = U.ihbarnameCoz(U.udfVerisi(udfXml(IHBARNAME_METNI, ihbarnameVerisi('ÖRNEK LOJİSTİK A.Ş.'))), IHBARNAME_METNI);
  esit('ihbarname: icra dairesinin kendi banka hesabı (bankaAdi) muhatap sayılmaz', [ih.okundu, ih.banka, ih.muhatap], [true, false, 'ÖRNEK LOJİSTİK A.Ş.']);
  ih = U.ihbarnameCoz(U.udfVerisi(udfXml(IHBARNAME_METNI, ihbarnameVerisi(''))), IHBARNAME_METNI);
  esit('ihbarname: şablonda muhatap boşsa yer tutucu metinden ad uydurulmaz', [ih.okundu, ih.muhatap], [false, '']);
  ih = U.ihbarnameCoz({}, ['T.C.', 'ÖRNEKKÖY', '1. İCRA DAİRESİ', '2030/2001 ESAS', 'ÖRNEK BANKASI A.Ş. GENEL MÜDÜRLÜĞÜ', 'BİRİNCİ HACİZ İHBARNAMESİ (İİK 89/1)', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : DENEME BORÇLU'].join('\n'));
  esit('ihbarname: şablonsuz yazıda muhatap metinden', [ih.okundu, ih.banka], [true, true]);
  esit('ihbarname: hiçbir şey yoksa okunmadı', U.ihbarnameCoz(null, '').okundu, false);

  const ts = U.tasinmazSerhCoz(U.udfVerisi(udfXml(SERH_METNI, SERH_VERISI)));
  esit('taşınmaz şerhi: şerh türü ve satırlar; boş ada (<adaNo/>) satırları kaydırmaz', ts, { serh: 'İcrai Haciz', tasinmazlar: ['Örnekil/Örnekilçe, Deneme Mah., ada 100 parsel 5', 'Örnekil/Örnekilçe, Çayır Köyü, parsel 42'], toplam: 2 });
  esit('taşınmaz şerhi: veri yoksa boş', U.tasinmazSerhCoz({}), { serh: '', tasinmazlar: [], toplam: 0 });

  const da = U.dosyaAlacagiCoz(pdfMetni(DOSYA_ALACAGI));
  esit('dosya alacağı: haciz konulan dosyalar; virgüllü numaralar ayrı ayrı', da, { konuldu: true, dosyalar: ['ÖRNEKKÖY 2. İCRA DAİRESİ 2030/501', 'ÖRNEKKÖY 2. İCRA DAİRESİ 2030/502', 'DENEMEŞEHİR 4. İCRA DAİRESİ 2029/77'] });
  esit('dosya alacağı: yazıyı çıkaran daire (tiresiz) dosya sayılmaz', U.dosyaAlacagiCoz('ÖRNEKKÖY 1. İcra Dairesi\nDosya No : 2030/2001').dosyalar, []);
  esit('dosya alacağı: "müdürlüğü" yazılışı ve baştaki etiket sözcüğü', U.dosyaAlacagiCoz('Haciz konulmuştur. Dosya Örnekköy 3. İcra Müdürlüğü - 2028/9').dosyalar, ['ÖRNEKKÖY 3. İCRA MÜDÜRLÜĞÜ 2028/9']);

  esit('tarih: UYAP tarih nesnesi', U.tarihYaz({ date: { year: 2030, month: 9, day: 2 }, time: {} }), '02.09.2030');
  esit('tarih: eğik çizgili yazı ve saat', U.tarihYaz('5/1/2030 10:15'), '05.01.2030');
  esit('tarih: ISO yazı', U.tarihYaz('2030-11-03T00:00:00'), '03.11.2030');
  esit('tarih: milisaniye (Türkiye saatiyle gün)', U.tarihYaz(Date.UTC(2030, 10, 2, 22, 30)), '03.11.2030');
  esit('tarih: boş ve anlamsız değerler', [U.tarihYaz(''), U.tarihYaz(null), U.tarihYaz(5), U.tarihYaz({ date: { year: 0 } }), U.tarihYaz('tarih yok')], ['', '', '', '', '']);
  esit('günler: yinelenen atılır, eskiden yeniye', U.gunleriYaz([U.gunSayisi('16.11.2030'), U.gunSayisi('12.10.2030'), U.gunSayisi('16.11.2030'), null]), '12.10.2030 / 16.11.2030');
  esit('haciz özeti: boş sonuç', U.hacizOzeti({}), 'Dosyada haciz evrakı görünmüyor');

  /* ---------- 3. Kesinleşme eşleştirmesi ---------- */
  const B = function (id, taraf) { return { kisiKurumId: id, kurum: false, taraf: taraf }; };
  let ks = U.kesinlesmeCoz([B(1, 'DENEME BORÇLU - 10000000001')], [kesinlesen(1, 'BAŞKA AD')]);
  esit('kesinleşme: kimlikten eşleşir, adda kimlik numarası kalmaz', ks, [{ ad: 'DENEME BORÇLU', kesin: true, tarih: '' }]);
  esit('kesinleşme: boş liste kesinleşmemiş', U.kesinlesmeCoz([B(1, 'DENEME BORÇLU - 1')], []).map(function (s) { return s.kesin; }), [false]);
  esit('kesinleşme: liste alınamadıysa belirsiz', U.kesinlesmeCoz([B(1, 'DENEME BORÇLU - 1')], null).map(function (s) { return s.kesin; }), [null]);
  ks = U.kesinlesmeCoz([B(1, 'BİRİNCİ BORÇLU - 1'), B(2, 'İKİNCİ BORÇLU - 2')], [kesinlesen(77, 'ikinci borçlu')]);
  esit('kesinleşme: adından eşleşir; eşleşmeyen borçlu kesinleşmemiş', ks.map(function (s) { return s.kesin; }), [false, true]);
  ks = U.kesinlesmeCoz([B(1, 'BİRİNCİ BORÇLU - 1'), B(2, 'İKİNCİ BORÇLU - 2')], [{ x: 1 }]);
  esit('kesinleşme: eşleşmeyen tek kayıt iki borçludan hangisi bilinmez', ks.map(function (s) { return s.kesin; }), [null, null]);
  ks = U.kesinlesmeCoz([B(1, 'BİRİNCİ BORÇLU - 1'), B(2, 'İKİNCİ BORÇLU - 2')], [{ x: 1 }, { x: 2 }]);
  esit('kesinleşme: eşleşmeyen kayıt sayısı borçlu sayısı kadarsa hepsi kesinleşmiş (sayıdan)', ks.map(function (s) { return [s.kesin, !!s.sayidan]; }), [[true, true], [true, true]]);
  esit('kesinleşme: kayıttaki kesinleşme tarihi okunur', U.kesinlesmeCoz([B(1, 'DENEME BORÇLU')], [Object.assign(kesinlesen(1, 'DENEME BORÇLU'), { kesinlesmeTarihi: '20/09/2030' })])[0].tarih, '20.09.2030');
  const durum = function (l) { const x = U.kesinlesmeDurumu(l); return [x.kod, x.metin]; };
  esit('durum: hepsi kesinleşmiş', durum([{ kesin: true }]), ['kesin', 'Kesinleşmiş']);
  esit('durum: hiçbiri', durum([{ kesin: false }, { kesin: false }]), ['degil', 'Kesinleşmemiş']);
  esit('durum: bir kısmı', durum([{ kesin: true }, { kesin: false }, { kesin: false }]), ['kismen', 'Kısmen kesinleşmiş (3 borçludan 1)']);
  esit('durum: biri öğrenilemedi', durum([{ kesin: true }, { kesin: null }]), ['belirsiz', 'Belirsiz (2 borçludan 1 tanesi öğrenilemedi)']);
  esit('durum: borçlu yok', durum([])[0], 'belirsiz');
  esit('kesinleşme evrakları: itiraz ve yetkisizlik adından, yeniden eskiye', U.kesinlesmeEvraklari([ev('İtiraz Dilekçesi', '10/09/2030'), ev('Kapalı Tebligat', '02/09/2030'), ev('Yetkisizlik Kararı', '15/09/2030'), ev('Borca İtiraz', '12/09/2030')]),
    'İtiraz evrakı: 12.09.2030 Borca İtiraz; 10.09.2030 İtiraz Dilekçesi. Yetkisizlik evrakı: 15.09.2030 Yetkisizlik Kararı');
  esit('kesinleşme evrakları: ilgili evrak yoksa boş', U.kesinlesmeEvraklari([ev('Kapalı Tebligat', '02/09/2030')]), '');

  /* ---------- 4. Sorgu türü metni ---------- */
  const tur = function (t) { return K.kalemleriBul(t, []); };
  esit('tür: haciz tarihleri', tur('Haciz tarihleri'), ['hacizler']);
  esit('tür: araç haciz tarihi araç sorgusu sayılmaz', tur('Araç Haciz Tarihi'), ['hacizler']);
  esit('tür: banka ve maaş haciz tarihi', tur('banka ve maaş haciz tarihi'), ['hacizler']);
  esit('tür: alacaklı olduğu dosya haczi haciz tarihidir', tur('Alacaklı Olduğu Dosya Haczi'), ['hacizler']);
  esit('tür: hacizler', tur('hacizler'), ['hacizler']);
  esit('tür: kesinleşme durumu', tur('Kesinleşme durumu'), ['kesinlesme']);
  esit('tür: takip kesinleşmiş mi', tur('takip kesinleşmiş mi'), ['kesinlesme']);
  esit('tür: takip açılış tarihi', tur('Takip Açılış Tarihi'), ['kesinlesme']);
  esit('tür: ikisi birlikte', tur('haciz tarihleri, kesinleşme'), ['hacizler', 'kesinlesme']);
  esit('tür: tapu sorgusu ve taşınmaz haciz tarihi ayrı ayrı', tur('Tapu; taşınmaz haciz tarihi'), ['tapu', 'hacizler']);
  esit('tür: eski yazılışlar değişmedi', [tur('Tebligat'), tur('SGK / Maaş'), tur('Malvarlığı, adres'), tur('Maaş haczi tebligatı'), tur('Kapanma, tahsilat durumu'), tur('Araç ve tapu'), tur('Safahat'), tur('maaş hacizlerine gelen cevap yazıları'), tur('Banka haciz'), tur('maaş haczi'), tur('avans iadesi')],
    [['tebligat'], ['sgk'], ['arac', 'tapu', 'sgk', 'banka', 'adres'], ['maas'], ['kapanma'], ['arac', 'tapu'], ['safahat'], ['maascevap'], ['banka'], ['sgk'], ['avans']]);
  esit('sıra: haciz tarihleri ve kesinleşme maaş haczi cevabından sonra, avanstan önce', ['maascevap', 'hacizler', 'kesinlesme', 'avans'].map(function (k) { return K.KALEM_SIRASI.indexOf(k); }).every(function (n, i, l) { return n >= 0 && (i === 0 || n > l[i - 1]); }), true);
  dogru('haciz tarihleri ve kesinleşme haktan düşen sorgu sayılmaz', K.UCRETLI_KALEMLER.indexOf('hacizler') === -1 && K.UCRETLI_KALEMLER.indexOf('kesinlesme') === -1 && K.HAK_KORUMALI.indexOf('hacizler') === -1 && K.HAK_KORUMALI.indexOf('kesinlesme') === -1);

  /* ---------- 5. Baştan sona: sahte UYAP ile ---------- */
  const baglanti = baglantiKur();
  const kuyruk = K.olustur({ adaptor: baglanti, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  const liste = [['Birim', 'EsasNo', 'Birim/Esas No', 'Borçlu', 'Takip Açılış Tarihi', 'Durum', 'Sorgu Türü']];
  ['2001', '2002', '2003', '2005', '2006', '2007', '2008', '2099'].forEach(function (n) { liste.push(['Örnekköy 1. İcra Dairesi ', '2030/' + n, 'Örnekköy 1. İcra Dairesi 2030/' + n, 'BORÇLU ' + n, '', '', 'haciz tarihleri, kesinleşme durumu']); });
  liste.push(['Örnekköy 1. İcra Dairesi ', '2030/2004', 'Örnekköy 1. İcra Dairesi 2030/2004', 'BORÇLU 2004', '', '', 'araç, haciz tarihleri, kesinleşme durumu']);
  const cikan = K.isleriCikar(liste, []);
  esit('ana Excel düzenindeki liste doğrudan okunur (EsasNo, Birim, Borçlu)', [cikan.hata, cikan.isler.length, cikan.isler[0].dosyaNo, cikan.isler[0].daire, cikan.isler[0].borclu, cikan.isler[0].kalemler], ['', 9, '2030/2001', 'Örnekköy 1. İcra Dairesi', 'BORÇLU 2001', ['hacizler', 'kesinlesme']]);
  kuyruk.yukle(cikan.isler);
  esit('tahmini istek: dosya başına arama 2, haciz tarihleri 6, kesinleşme 2 (çok borçluda araç 1 ve hak sayacı 1 daha)', kuyruk.durum().kalanIstek, 8 * 10 + 12);
  await kuyruk.baslat();
  const isler = kuyruk.veri().isler;
  const is = function (n) { return isler.filter(function (i) { return i.dosyaNo === '2030/' + n; })[0]; };
  esit('durumlar', ['2001', '2002', '2003', '2004', '2005', '2006', '2007', '2008', '2099'].map(function (n) { return is(n).durum; }), ['tamam', 'tamam', 'tamam', 'kismi', 'tamam', 'tamam', 'kapali', 'tamam', 'bulunamadi']);
  dogru('haktan düşen ya da ücretli hiçbir borçlu sorgusu yapılmadı', !giden.some(function (u) { return /borclu_bilgileri_goruntule|safahat/.test(u); }));
  esit('hak sayacı yalnız araç sorgusu istenen dosyada okundu', giden.filter(function (u) { return /ws_sorgu_bakiyesi/.test(u); }).length, 1);

  /* 2001: bütün haciz türleri */
  const h1 = is('2001').sonuc.hacizler.ek.satir;
  esit('2001 araç: yalnız eklenen mahrumiyetin tarihi', [h1.arac, h1.aracAyrinti], ['05.10.2030', '05.10.2030 Haciz şerhi eklendi (34ABC123) / 21.11.2030 mahrumiyet kaldırıldı (34ABC123)']);
  esit('2001 taşınmaz', [h1.tasinmaz, h1.tasinmazAyrinti], ['07.10.2030', '07.10.2030 İcrai Haciz: Örnekil/Örnekilçe, Deneme Mah., ada 100 parsel 5; Örnekil/Örnekilçe, Çayır Köyü, parsel 42']);
  esit('2001 banka: 89/1 günü ve banka haciz yazısı ayrı ayrı ve birleşik', [h1.bankaIhbarname, h1.bankaYazi, h1.banka], ['12.10.2030', '14.10.2030', '12.10.2030 / 14.10.2030']);
  esit('2001 banka muhatapları ilk okunan ihbarnameden', h1.bankaAyrinti, '12.10.2030: ' + BANKALAR);
  esit('2001 banka dışı 89/1 banka sayılmaz', h1.diger891, '16.11.2030 ÖRNEK LOJİSTİK A.Ş.');
  esit('2001 maaş: şablonlu yazıda işveren veri bölümünden; araç yazısı maaş sayılmaz', [h1.maas, h1.maasAyrinti], ['03.11.2030', '03.11.2030 ÖRNEK TEKSTİL A.Ş.']);
  esit('2001 dosya alacağı', [h1.dosyaAlacagi, h1.dosyaAlacagiAyrinti], ['20.11.2030', '20.11.2030: ÖRNEKKÖY 2. İCRA DAİRESİ 2030/501, ÖRNEKKÖY 2. İCRA DAİRESİ 2030/502, DENEMEŞEHİR 4. İCRA DAİRESİ 2029/77']);
  esit('2001 sınıflanmayan haciz evrakı adı ve tarihiyle', h1.digerEvrak, 'Haciz Öncesi Hazırlanan Boş Haciz Zaptı Hazırlanması (22.11.2030)');
  esit('2001 notlar', h1.not, 'Tapu müdürlüğü cevabı: 1 evrak (09.10.2030). 89/1 haciz ihbarnamesine 2 cevap evrakı var (ilki 15.10.2030, sonuncusu 18.10.2030). Aynı günün haciz ihbarnamelerinin hepsi okunmadı: 12.10.2030 (3 ihbarnameden 2). 1 "Haciz Karar Yazısı" maaş haczi yazısı değil.');
  esit('2001 özet', is('2001').sonuc.hacizler.ozet, 'Araç: 05.10.2030; Taşınmaz: 07.10.2030; Banka 89/1: 12.10.2030; Banka haciz yazısı: 14.10.2030; Maaş: 03.11.2030; Dosya alacağı: 20.11.2030; Banka dışı 89/1: 16.11.2030 ÖRNEK LOJİSTİK A.Ş.');
  const k1 = is('2001').sonuc.kesinlesme;
  esit('2001 kesinleşmiş; açılış tarihi dosya aramasından', [k1.deger, k1.ozet, k1.ek.acilisTarihi, k1.ek.borcluSayisi, k1.ek.kesinlesen, k1.ek.not], ['var', 'Kesinleşmiş', '02.09.2030', 1, 1, '']);
  dogru('sonuçlara ve kayda kişi kimliği (kisiKurumId) yazılmaz', JSON.stringify(isler.map(function (i) { return i.sonuc; })).indexOf('kisiKurumId') === -1 && !/9101|9402/.test(JSON.stringify(isler.map(function (i) { return i.sonuc; }))));

  /* 2002: haciz yok, kesinleşmemiş */
  esit('2002 haciz evrakı yok', [is('2002').sonuc.hacizler.ozet, is('2002').sonuc.hacizler.ek.satir.arac, is('2002').sonuc.hacizler.ek.satir.not], ['Dosyada haciz evrakı görünmüyor', '', '']);
  esit('2002 kesinleşmemiş, itiraz evrakı özetle', [is('2002').sonuc.kesinlesme.deger, is('2002').sonuc.kesinlesme.ozet], ['yok', 'Kesinleşmemiş. İtiraz evrakı: 10.09.2030 İtiraz Dilekçesi']);

  /* 2003: sınırlar, okunamayan evrak, iki sayfa */
  const h3 = is('2003').sonuc.hacizler.ek.satir;
  esit('2003 araç: okunan eklemeler; yakalama şerhi ve okunamayan sayılmaz', [h3.arac, h3.aracAyrinti], ['06.11.2030 / 25.11.2030', '06.11.2030 Haciz şerhi eklendi (34ABC123) / 11.11.2030 Yakalama şerhi eklendi (34XYZ99) (haciz değil) / 25.11.2030 Haciz şerhi eklendi (06DNM45, 35AB1234)']);
  esit('2003 taşınmaz: iki sayfadaki yazıların tarihi; içeriği okunabilenin ayrıntısı', [h3.tasinmaz, h3.tasinmazAyrinti], ['12.09.2030 / 20.09.2030', '12.09.2030 İhtiyati Tedbir: Örnekil/Örnekilçe, Deneme Mah., ada 100 parsel 5; Örnekil/Örnekilçe, Çayır Köyü, parsel 42']);
  esit('2003 maaş: şablonsuz yazıda işveren metinden', [h3.maas, h3.maasAyrinti], ['04.11.2030', '04.11.2030 DENEME GIDA SANAYİ A.Ş.']);
  esit('2003 okunamayan ihbarname banka günü sayılmaz', [h3.bankaIhbarname, h3.banka, h3.diger891], ['', '', '']);
  esit('2003 notlar', h3.not, '1 taşıt mahrumiyet evrakı okunamadı (18.11.2030); ekleme mi kaldırma mı elle bakın. Taşıt mahrumiyet evraklarının en yeni 4 tanesi okundu; daha eski 1 evrak (01.10.2030) okunmadı. ' +
    '12.09.2030 tarihli taşınmaz şerh yazısının şerh türü "İhtiyati Tedbir"; haciz olmayabilir. Taşınmaz şerh yazısına tapu müdürlüğü cevabı dosyada görünmüyor. 2 taşınmaz şerh yazısından 1 tanesinin içeriği okundu. Muhatabı okunamayan haciz ihbarnamesi: 03.11.2030; banka mı değil mi elle bakın.');
  esit('2003 kesinleşmiş (adından eşleşti)', [is('2003').sonuc.kesinlesme.ozet, is('2003').sonuc.kesinlesme.ek.not], ['Kesinleşmiş', '']);
  esit('evrak listesi dosya başına bir kez okundu (2003 iki sayfa); kapalı ve bulunamayan dosyada okunmadı', giden.filter(function (u) { return /list_dosya_evraklar/.test(u); }).sort(),
    ['list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#1', 'list_dosya_evraklar.ajx#2']);

  /* 2004: çok borçlu dosya */
  esit('2004 çok borçlu: araç atlanır, haciz tarihleri ve kesinleşme yapılır', [Object.keys(is('2004').sonuc), is('2004').not], [['hacizler', 'kesinlesme'], 'Çok borçlu dosya (2 borçlu); elle sorgulanmalı']);
  esit('2004 banka haciz yazısı tarihi', is('2004').sonuc.hacizler.ek.satir.banka, '14.10.2030');
  const k4 = is('2004').sonuc.kesinlesme;
  esit('2004 kısmen kesinleşmiş; borçlu bazında adlar kimlik numarasız; yetkisizlik evrakı', [k4.deger, k4.ek.durum, k4.ek.borclular, k4.ek.evrak], ['bilinmiyor', 'Kısmen kesinleşmiş (2 borçludan 1)', 'BİRİNCİ BORÇLU: Kesinleşmemiş / İKİNCİ BORÇLU: Kesinleşmiş', 'Yetkisizlik evrakı: 01.09.2030 Yetkisizlik Kararı']);

  /* 2005, 2006, 2008: liste sorunları */
  esit('2005 liste alınamadı: borçlu bazında soruldu', [is('2005').sonuc.kesinlesme.ozet, is('2005').sonuc.kesinlesme.ek.not], ['Kesinleşmiş', 'Kesinleşen borçlu listesinin biçimi tanınmadı. Sonuç borçlu bazındaki kesinleşme bilgisinden alındı.']);
  esit('2006 eşleşmeyen kayıt: sayıdan, notuyla', [is('2006').sonuc.kesinlesme.ozet, is('2006').sonuc.kesinlesme.ek.not], ['Kesinleşmiş', 'Borçlu, kesinleşen borçlu listesiyle kimlik ya da adla eşleşmedi; sonuç kayıt sayısından çıkarıldı.']);
  esit('2008 biri öğrenilemedi: belirsiz', [is('2008').sonuc.kesinlesme.deger, is('2008').sonuc.kesinlesme.ek.durum, is('2008').sonuc.kesinlesme.ek.borclular], ['bilinmiyor', 'Belirsiz (2 borçludan 1 tanesi öğrenilemedi)', 'DENEME SEKİZ: Kesinleşmemiş / ÖRNEK SEKİZ: Belirsiz']);
  dogru('tanınmayan yanıtların yalnız biçimi tanı kaydına yazıldı', baglanti.taniKaydi().some(function (t) { return t.kalem === 'kesinlesenler'; }) && baglanti.taniKaydi().some(function (t) { return t.kalem === 'kesinlesme'; }) && JSON.stringify(baglanti.taniKaydi()).indexOf('SEKİZ') === -1);
  esit('tanı kaydında sınıflanmayan haciz evrakı türü', baglanti.taniKaydi().filter(function (t) { return t.kalem === 'hacizEvrakTurleri'; }).map(function (t) { return t.turler; }), [['Haciz Öncesi Hazırlanan Boş Haciz Zaptı Hazırlanması']]);

  /* Okuma sınırı: ayrı bir çalıştırma (yukarıdaki sayımları etkilemesin) */
  const sinirli = K.olustur({ adaptor: baglantiKur(), ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  sinirli.yukle(K.isleriCikar([['İcra Dairesi', 'Dosya No'], ['Örnekköy 1. İcra Dairesi', '2030/2010']], ['hacizler']).isler);
  const belgeOnce = giden.filter(function (u) { return /view_document_brd/.test(u); }).length;
  await sinirli.baslat();
  const h10 = sinirli.veri().isler[0].sonuc.hacizler.ek.satir;
  esit('2010 ihbarname sınırı: en yeni 6 günün ihbarnamesi açıldı', [giden.filter(function (u) { return /view_document_brd/.test(u); }).length - belgeOnce, h10.bankaIhbarname], [6, '03.12.2030 / 04.12.2030 / 05.12.2030 / 06.12.2030 / 07.12.2030 / 08.12.2030']);
  esit('2010 açılmayan günler notta, banka tarihine girmez', h10.not, 'Haciz ihbarnamelerinin en yeni 6 tanesi açıldı; şu günlerin ihbarnamesi açılmadı: 01.12.2030 / 02.12.2030; banka mı değil mi elle bakın.');

  /* ---------- 6. Excel sayfaları ---------- */
  const sayfalar = kuyruk.sonucSayfalari(false);
  esit('sayfalar: araç da istendiği için ana sayfa önde, yeni sayfalar ardından', sayfalar.map(function (s) { return s.ad; }), ['Sorgu Sonuçları', 'Ana Excel Sütunları', 'Haciz Tarihleri', 'Kesinleşme Durumu']);
  const ana = sayfalar[0].satirlar;
  esit('Sorgu Sonuçları: ilk 21 sütun yerinde, yeni özetler en sonda', [ana[0].length, ana[0].slice(0, 3), ana[0].slice(19)], [23, ['İcra Dairesi', 'Dosya No', 'Borçlu'], ['Sonuç', 'Not', 'Haciz Tarihleri', 'Kesinleşme Durumu']]);
  esit('Sorgu Sonuçları: genişlik sayısı sütun sayısı kadar', sayfalar[0].genislikler.length, 23);
  const anaSatir = function (n) { return ana.filter(function (r) { return r[1] === '2030/' + n; })[0]; };
  esit('Sorgu Sonuçları: 2002 özetleri', anaSatir('2002').slice(21), ['Dosyada haciz evrakı görünmüyor', 'Kesinleşmemiş. İtiraz evrakı: 10.09.2030 İtiraz Dilekçesi']);

  const ae = kuyruk.anaExcelSayfasi(false).satirlar;
  esit('Ana Excel Sütunları: başlıklar ana Excel ile aynı sırada', ae[0], ['Birim', 'EsasNo', 'Birim/Esas No', 'Borçlu', 'Takip Açılış Tarihi', 'ÖDEME PLANI OLANLAR', 'Durum', 'Araç Sorgu Sonucu', 'Araç Haciz Tarihi', 'Taşınmaz Sorgu Sonucu', 'Taşınmaz Haciz Tarihi',
    'Alacaklı Olduğu Dosya Sorgusu', 'Alacaklı Olduğu Dosya Haczi', 'Banka Sorgu', 'Banka Haciz', 'Maaş Sorgu', 'Maaş Haciz', 'FİRMA SORGU HACİZ', 'Kontrol Tarihi', 'Not']);
  const aeSatir = function (n) { return ae.filter(function (r) { return r[1] === '2030/' + n; })[0]; };
  const a1 = aeSatir('2001');
  esit('Ana Excel 2001: kimlik sütunları', a1.slice(0, 4), ['Örnekköy 1. İcra Dairesi', '2030/2001', 'Örnekköy 1. İcra Dairesi 2030/2001', 'BORÇLU 2001']);
  esit('Ana Excel 2001: açılış tarihi tarih hücresi, ödeme planı boş, durum', [a1[4] instanceof Date && a1[4].toISOString().slice(0, 10), a1[5], a1[6]], ['2030-09-02', '', 'Kesinleşmiş']);
  esit('Ana Excel 2001: haciz tarihleri kendi sütunlarında; sorgulanmayan sorgu sütunları boş', a1.slice(7, 18), ['', '05.10.2030', '', '07.10.2030', '', '20.11.2030', '', '12.10.2030 / 14.10.2030', '', '03.11.2030', '']);
  esit('Ana Excel 2002: kesinleşmemiş dosyada itiraz parantez içinde; açılış tarihi yoksa boş', [aeSatir('2002')[4], aeSatir('2002')[6]], [null, 'Kesinleşmemiş (itiraz evrakı var)']);
  esit('Ana Excel 2004: kısmen kesinleşmiş ve yetkisizlik', aeSatir('2004')[6], 'Kısmen kesinleşmiş (2 borçludan 1) (yetkisizlik evrakı var)');
  esit('Ana Excel 2007: kapalı dosya, durumu UYAP\'taki yazılışıyla', [aeSatir('2007')[6], aeSatir('2007')[8], aeSatir('2007')[14]], ['Kapalı (İnfaz)', 'DOSYA KAPALI', 'DOSYA KAPALI']);
  esit('Ana Excel 2099: bulunamayan dosya', [aeSatir('2099')[6], aeSatir('2099')[8]], ['DOSYA BULUNAMADI', 'DOSYA BULUNAMADI']);
  esit('Ana Excel: her dosya bir satır', ae.length - 1, 9);

  const hs = kuyruk.hacizSayfasi(false).satirlar;
  esit('Haciz Tarihleri sayfası: başlık ve satır sayısı', [hs[0].length, hs.length - 1, kuyruk.hacizSayfasi(false).genislikler.length], [21, 9, 21]);
  const hsSatir = function (n) { return hs.filter(function (r) { return r[1] === '2030/' + n; })[0]; };
  esit('Haciz sayfası 2001', hsSatir('2001').slice(3, 9), ['Haciz evrakı var', '05.10.2030', '05.10.2030 Haciz şerhi eklendi (34ABC123) / 21.11.2030 mahrumiyet kaldırıldı (34ABC123)', '07.10.2030', '07.10.2030 İcrai Haciz: Örnekil/Örnekilçe, Deneme Mah., ada 100 parsel 5; Örnekil/Örnekilçe, Çayır Köyü, parsel 42', '12.10.2030 / 14.10.2030']);
  esit('Haciz sayfası: evrak yok, kapalı, bulunamadı', [hsSatir('2002')[3], hsSatir('2007')[3], hsSatir('2007')[18], hsSatir('2099')[3]], ['Haciz evrakı görünmüyor', 'DOSYA KAPALI', 'Kapalı (İnfaz)', 'DOSYA BULUNAMADI']);
  const kss = kuyruk.kesinlesmeSayfasi(false).satirlar;
  esit('Kesinleşme sayfası: başlık ve satır sayısı', [kss[0].length, kss.length - 1, kuyruk.kesinlesmeSayfasi(false).genislikler.length], [13, 9, 13]);
  const k2001 = kss.filter(function (r) { return r[1] === '2030/2001'; })[0];
  esit('Kesinleşme sayfası 2001', [k2001[3], k2001[4].toISOString().slice(0, 10), k2001[6], k2001[7]], ['Kesinleşmiş', '2030-09-02', 1, 1]);
  esit('Kesinleşme sayfası: kapalı dosya', kss.filter(function (r) { return r[1] === '2030/2007'; })[0][3], 'DOSYA KAPALI');

  /* Yalnız yeni sorgular: yeni sayfalar öne geçer, dosya adı ilk sayfadan */
  const yalniz = K.olustur({ adaptor: U.SAHTE, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  const sahteListe = [['İcra Dairesi', 'Dosya No', 'Borçlu']];
  for (let i = 1; i <= 30; i++) sahteListe.push(['Örnekköy 1. İcra Dairesi', '2031/' + i, 'ÖRNEK KİŞİ ' + i]);
  yalniz.yukle(K.isleriCikar(sahteListe, ['hacizler', 'kesinlesme']).isler);
  await yalniz.baslat();
  esit('yalnız yeni sorgular: Ana Excel Sütunları ilk sayfa', yalniz.sonucSayfalari(true).map(function (s) { return s.ad; }), ['Ana Excel Sütunları', 'Haciz Tarihleri', 'Kesinleşme Durumu', 'Sorgu Sonuçları']);
  dogru('sahte sonuçlar işaretli', yalniz.hacizSayfasi(true).satirlar.slice(1).every(function (r) { return /^SAHTE SONUÇ/.test(r[20]); }) && yalniz.anaExcelSayfasi(true).satirlar.slice(1).every(function (r) { return /^SAHTE SONUÇ/.test(r[19]); }));
  dogru('sahte bağlantı kesinleşme ve haciz sonucu üretir', yalniz.veri().isler.some(function (i) { return i.sonuc.kesinlesme && i.sonuc.kesinlesme.ek.durum === 'Kesinleşmiş'; }) && yalniz.veri().isler.some(function (i) { return i.sonuc.hacizler && i.sonuc.hacizler.ek.satir.banka; }));
  /* Eski sorgulardan oluşan liste: yeni sayfa ve sütun çıkmaz */
  const eski = K.olustur({ adaptor: U.SAHTE, ayar: { aralikSn: 0 }, enAzAralik: 0, bekle: function () { return Promise.resolve(); } });
  eski.yukle(K.isleriCikar([['İcra Dairesi', 'Dosya No'], ['Örnekköy 1. İcra Dairesi', '2030/1'], ['Örnekköy 1. İcra Dairesi', '2030/2']], ['tebligat']).isler);
  await eski.baslat();
  esit('eski sorgular: tek sayfa, 21 sütun, yeni sayfalar yok', [eski.sonucSayfalari(true).map(function (x) { return x.ad; }), eski.sonucSayfasi(true).satirlar[0].length, eski.anaExcelSayfasi(true), eski.hacizSayfasi(true), eski.kesinlesmeSayfasi(true)], [['Sorgu Sonuçları'], 21, null, null, null]);

  const bayt = await Y.bayt(sayfalar, { paylasimliMetin: true });
  dogru('Excel üretildi', bayt.length > 2000 && bayt[0] === 0x50 && bayt[1] === 0x4B);
  if (process.argv[2]) { fs.writeFileSync(process.argv[2], bayt); console.log('Excel yazıldı: ' + process.argv[2]); }

  console.log((kalan ? 'BAŞARISIZ' : 'TAMAM') + ': ' + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.log('TEST ÇÖKTÜ: ' + (e && e.stack ? e.stack : JSON.stringify(e))); process.exit(2); });

  } });

  /* ===== test-maas.js (eklenti 0.13.0, değiştirilmeden) ===== */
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

  /* ===== test-maascevap.js (eklenti 0.13.0, değiştirilmeden) ===== */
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
    /* Tarama okuyucu bu testte yok sayılır (taranmış evrak test-tarama.js'te sahte okuyucuyla denenir) */
    ocr: null,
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
  esit('4114: biçimi tanınmayan evrak', [ilk('4114').durum, ilk('4114').not], [D.okunamadi, 'Evrak TIFF resim; tarama okuyucu bu sayfada çalışmıyor. Elle bakın.']);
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

  /* ===== test-tarama.js (eklenti 0.13.0, değiştirilmeden) ===== */
  testler.push({ ad: "test-tarama.js", govde: function (require, process, Buffer, console) {
/*
 * UYAP Sorgu Aracı: taranmış evrakın (OCR) maaş haczi cevabı sorgusuna bağlanmasının testleri
 *
 * Çalıştırma:  node test/test-tarama.js
 * UYAP'a bağlanmaz, tarama okuyucuyu (Tesseract) çalıştırmaz. Bütün adlar, numaralar, tutarlar ve metinler uydurmadır;
 * sahte bir "UYAP" (fetch) ve sahte bir tarama okuyucu ile sorgu baştan sona çalıştırılır. Okuyucunun kendisi
 * (ocr/cerceve.mjs) tarayıcıda, ocr/tiff.js'in çözücüsü bu dosyanın sonunda denenir.
 */
'use strict';
const zlib = require('zlib');

globalThis.ExcelOkuyucu = require('../okuyucu.js').ExcelOkuyucu;
globalThis.ExcelYazici = require('../yazici.js').ExcelYazici;
require('../kuyruk.js');
require('../adaptor.js');
const TiffOkuyucu = require('../ocr/tiff.js').TiffOkuyucu || require('../ocr/tiff.js');
const U = globalThis.UyapBaglanti, K = globalThis.SorguKuyrugu;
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
/* Sıkıştırılmış (deflate) girişlerden zip: UDF, DOCX ve e-Yazışma paketi bununla kurulur */
function zipYap(girisler) {
  const yereller = [], merkezler = [];
  let konum = 0;
  girisler.forEach(function (g) {
    const veri = Buffer.from(g.veri), sikisik = zlib.deflateRawSync(veri), ad = Buffer.from(g.ad, 'utf8'), crc = zlib.crc32(veri);
    const yerel = Buffer.alloc(30); yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(0x0800, 6); yerel.writeUInt16LE(8, 8); yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(sikisik.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(ad.length, 26);
    const merkez = Buffer.alloc(46); merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(20, 4); merkez.writeUInt16LE(20, 6); merkez.writeUInt16LE(0x0800, 8); merkez.writeUInt16LE(8, 10); merkez.writeUInt32LE(crc, 16); merkez.writeUInt32LE(sikisik.length, 20); merkez.writeUInt32LE(veri.length, 24); merkez.writeUInt16LE(ad.length, 28); merkez.writeUInt32LE(konum, 42);
    yereller.push(yerel, ad, sikisik); merkezler.push(merkez, ad);
    konum += 30 + ad.length + sikisik.length;
  });
  const mb = Buffer.concat(merkezler);
  const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(girisler.length, 8); son.writeUInt16LE(girisler.length, 10); son.writeUInt32LE(mb.length, 12); son.writeUInt32LE(konum, 16);
  return new Uint8Array(Buffer.concat(yereller.concat([mb, son])));
}
function duzSayfa(satirlar) { return [satirlar.map(function (s, i) { return { m: s, x: 40, y: 780 - i * 14 }; })]; }
const BORCLU = 'DENEME BORÇLU';
function antetliYazi(firma, dosya, govde) {
  return [firma, 'Örnek Mah. Deneme Cad. No:1 Örnekköy', 'Sayı : 2030/118', 'Tarih : 12.11.2030', 'T.C. ÖRNEKKÖY 1. İCRA DAİRESİ MÜDÜRLÜĞÜ\'NE', 'Dosya No : 2030/' + dosya + ' E.',
    'Borçlu : ' + BORCLU + ' (T.C. 1*********0)', 'İlgi : 03.11.2030 tarihli maaş haciz müzekkereniz.'].concat(govde).concat(['Bilgilerinize arz ederiz.']);
}
const KESINTI_YAZISI = function (dosya) {
  return antetliYazi('ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', dosya, ['İlgi yazınız ile bildirilen maaş haciz müzekkeresi tarafımıza tebliğ edilmiştir. Adı geçen şirketimiz çalışanı olup',
    'haciz kayıtlarımıza işlenmiştir. Hakedişi doğduğunda kesinti yapılarak dosyanıza gönderilecektir.']);
};
const KALIP_YAZI = function (dosya) {
  return ['MAAŞ HACİZ MÜZEKKERESİNE CEVAP VEREN : ÖRNEK LOJİSTİK HİZMETLERİ A.Ş. (1234567890)', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : ' + BORCLU, 'İCRA DAİRESİ / DOSYA NO : ÖRNEKKÖY 1. İCRA DAİRESİ 2030/' + dosya + ' ESAS',
    'Borçlu şirketimizde çalışmakta olup aylık net 31.480,25 TL ücret (maaş) almaktadır.', 'Borçlunun maaşı üzerine haciz şerhiniz 2. sıradan işlenmiştir. Sırası geldiğinde kesinti yapılarak dosyanıza gönderilecektir.',
    'Borçlunun Maaşı Üzerindeki Haciz Sıralaması:', '1.T.C. ÖRNEKKÖY 3. İCRA DAİRESİ. 2029/555 ESAS', '2.T.C. ÖRNEKKÖY 1. İCRA DAİRESİ. 2030/' + dosya + ' ESAS'];
};
const AYRILMIS_YAZISI = function (dosya) {
  return antetliYazi('ÖRNEK GIDA SANAYİ LTD. ŞTİ.', dosya, ['İlgi yazınızda adı geçen ' + BORCLU + ' 30.09.2030 tarihinde şirketimizden işten ayrılmıştır.', 'Bu nedenle maaşından kesinti yapılamamaktadır.']);
};
const MUZEKKERE_FOTOKOPISI = ['T.C.', 'ÖRNEKKÖY 1. İCRA DAİRESİ', '2030/5111 ESAS', 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', 'ALACAKLI : ÖRNEK ALACAKLI A.Ş.', 'BORÇLU : ' + BORCLU,
  'Borçlunun almakta olduğu maaş veya ücretinin 1/4 ünün haczine karar verilmiştir. Kesintinin yapılarak dairemiz hesabına gönderilmesi,', 'İ.İ.K\'nun 355. maddesi gereğince yedi gün içinde bildirilmesi rica olunur.'];
const SICIL_YAZISI = ['T.C.', 'ÖRNEKKÖY TİCARET SİCİLİ MÜDÜRLÜĞÜ', 'Sayı : E-2030/77', 'İlgi yazınız ile borçlunun ortağı olduğu şirketteki hisselerine haciz konulması istenilmiştir.', 'Haciz şerhi sicil kayıtlarına işlenmiştir. Bilgilerinize rica olunur.'];
const KEP_KAPAGI = '<html><head><meta charset="utf-8"><title>KEP</title></head><body><p>Sayın Yetkili,</p><p>PTT KEPHS\'den bir Elektronik Postanız var.</p><p>Gönderen: ornek.firma@hs01.kep.tr</p><p>Konu: 2030/5108 E. sayılı dosyanız hk.</p></body></html>';
const KEP_KAPAK_PDF = ['PTT KEPHS\'den bir Elektronik Postanız var.'];
const EL_YAZISI = ['Tbl edlmştr ksnti yplck', 'imza kaşe 12 11 2030', 'muhasebe brm iletld', 'personel md yrd'];

/* ---------- sahte UYAP ve sahte tarama okuyucu ---------- */
let evrakNo = 9000;
const BELGE = {};
const TENSIP_EKI = 'Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, ';
function ev(tur, tarih, belge, o) {
  const e = Object.assign({ evrakId: String(++evrakNo), tur: tur, onaylandigiTarih: tarih + ' 10:15', gonderenYerKisi: 'Örnekköy 1. İcra Dairesi' }, o || {});
  if (belge) BELGE[e.evrakId] = belge;
  return e;
}
const pdf = function () { return { pdf: Array.prototype.slice.call(arguments).reduce(function (t, s) { return t.concat(duzSayfa(s)); }, []) }; };
function olagan() {
  return [ev('Kapalı Tebligat', '01/10/2030'), ev('Tensip zaptı', '02/11/2030', null, { ekEvrakListesi: [{ ekTuru: TENSIP_EKI }] }), ev('Haciz Karar Yazısı', '03/11/2030')];
}
const cevap = function (tarih, belge, o) { return ev('Maaş Bilgisi Evrakı', tarih, belge, Object.assign({ gonderenYerKisi: 'ornek.firma@hs01.kep.tr' }, o || {})); };
function ek(ad, belge) { const id = String(++evrakNo); if (belge) BELGE[id] = belge; return { evrakId: id, ekTuru: ad }; }

/*
 * Taranmış evrak: { tarama: 'pdf' | 'tiff' | 'jpeg' | 'png', sayfalar: [{ satirlar, guven, sayilar, aci }] }
 * sayilar verilmezse metindeki rakamlı sözcüklerin hepsi sayfa güveniyle döner (okuyucunun yaptığı gibi).
 */
const SIHIR = { tiff: [0x49, 0x49, 0x2A, 0x00], jpeg: [0xFF, 0xD8, 0xFF, 0xE0], png: [0x89, 0x50, 0x4E, 0x47], ole: [0xD0, 0xCF, 0x11, 0xE0], bmp: [0x42, 0x4D] };
function tarama(bicim, sayfalar, o) { return Object.assign({ tarama: bicim, sayfalar: sayfalar }, o || {}); }
function sayfa(satirlar, guven, sayilar) { return { satirlar: satirlar, guven: guven, sayilar: sayilar || null }; }
function hamBayt(bicim, id) { return new Uint8Array(SIHIR[bicim].concat(Array.from(Buffer.from(' KIMLIK:' + id + ' ' + 'x'.repeat(40))))); }

const DOSYA = {};
/* 5101: taranmış PDF, temiz baskı (güven 92): kesinti yapılacak */
DOSYA['5101'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(KESINTI_YAZISI('5101'), 92)]))]);
/* 5102: taranmış TIFF, kalıp yazı (güven 93): net maaş, sıra, önceki haciz yazılır */
DOSYA['5102'] = olagan().concat([cevap('13/11/2030', tarama('tiff', [sayfa(KALIP_YAZI('5102'), 93)]))]);
/* 5103: aynı yazı ama maaş tutarı şüpheli okunmuş (sözcük güveni 62) */
DOSYA['5103'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(KALIP_YAZI('5103'), 91, [['31.480,25', 62], ['2029/555', 95], ['2030/5103', 96], ['2.', 90]])]))]);
/* 5104: önceki haczin dosya numarası şüpheli okunmuş (70); maaş sağlam */
DOSYA['5104'] = olagan().concat([cevap('13/11/2030', tarama('jpeg', [sayfa(KALIP_YAZI('5104'), 90, [['31.480,25', 94], ['2029/555', 70], ['2030/5104', 96]])]))]);
/* 5105: orta güven (72): durum ve özet yazılır, sayılar yazılmaz */
DOSYA['5105'] = olagan().concat([cevap('13/11/2030', tarama('tiff', [sayfa(KALIP_YAZI('5105'), 72)]))]);
/* 5106: düşük güven (45): okunamadı */
DOSYA['5106'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(EL_YAZISI, 45)]))]);
/* 5107: boş sayfa */
DOSYA['5107'] = olagan().concat([cevap('13/11/2030', tarama('png', [{ satirlar: [], guven: 0, bos: true }]))]);
/* 5108: asıl evrak KEP kapağı (PDF, tek satır); cevap ekteki taranmış TIFF'te. Vekaletname ve zarf açılmaz */
DOSYA['5108'] = olagan().concat([cevap('14/11/2030', pdf(KEP_KAPAK_PDF), { ekEvrakListesi: [ek('gelen_kep_gönderisi.eml'), ek('Vekaletname.pdf', pdf(['VEKALETNAME'])), ek('tarama0001.tif', tarama('tiff', [sayfa(AYRILMIS_YAZISI('5108'), 88)]))] })]);
/* 5109: asıl evrak KEP kapağı (HTML); cevap e-Yazışma paketinin (EYP) içindeki üst yazıda */
DOSYA['5109'] = olagan().concat([cevap('14/11/2030', { html: KEP_KAPAGI }, { ekEvrakListesi: [ek('E-Posta Yazısı.html', { html: KEP_KAPAGI }), ek('yazi.eyp', { paket: [{ ad: 'Ekler/liste.pdf', pdf: duzSayfa(['EK LİSTESİ']) }, { ad: 'UstYazi/UstYazi.pdf', pdf: duzSayfa(KESINTI_YAZISI('5109')) }, { ad: '[Content_Types].xml', duz: '<Types/>' }] })] })]);
/* 5110: cevap Word belgesi (.docx) olarak eklenmiş */
DOSYA['5110'] = olagan().concat([cevap('14/11/2030', pdf(KEP_KAPAK_PDF), { ekEvrakListesi: [ek('cevap yazısı.docx', { docx: AYRILMIS_YAZISI('5110') })] })]);
/* 5111: iki sayfalı tarama: birinci sayfa cevap, ikinci sayfa müzekkerenin fotokopisi */
DOSYA['5111'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(KESINTI_YAZISI('5111'), 90), sayfa(MUZEKKERE_FOTOKOPISI, 88)]))]);
/* 5112: üç sayfalı tarama: cevap, el yazılı sayfa (güven 35), boş sayfa */
DOSYA['5112'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(KESINTI_YAZISI('5112'), 91), sayfa(EL_YAZISI, 35), { satirlar: [], guven: 0, bos: true }]))]);
/* 5113: taranmış ticaret sicili yazısı (güven 90): başka evrak */
DOSYA['5113'] = olagan().concat([cevap('20/11/2030', tarama('pdf', [sayfa(SICIL_YAZISI, 90)]), { gonderenYerKisi: 'Örnekköy Ticaret Sicili Müdürlüğü' })]);
/* 5114: aynı yazı orta güvenle (70): başka evrak denmez, okunamadı sayılır */
DOSYA['5114'] = olagan().concat([cevap('20/11/2030', tarama('pdf', [sayfa(SICIL_YAZISI, 70)]))]);
/* 5115: tarama okuyucu hata veriyor (taranmış PDF ve resim) */
DOSYA['5115'] = olagan().concat([cevap('12/11/2030', tarama('pdf', [], { hata: 'Sayfa zamanında okunamadı' })), cevap('13/11/2030', tarama('jpeg', [], { hata: 'Sayfa zamanında okunamadı' }))]);
/* 5116: eski Word belgesi (.doc) */
DOSYA['5116'] = olagan().concat([cevap('13/11/2030', { ham: hamBayt('ole', 0) })]);
/* 5117: KEP kapağı; ekleri yalnız zarf ve imza dosyası */
DOSYA['5117'] = olagan().concat([cevap('14/11/2030', pdf(KEP_KAPAK_PDF), { ekEvrakListesi: [ek('gelen_kep_gönderisi.eml'), ek('imza.p7s')] })]);
/* 5118: cevap başka adla kaydedilmiş ve taranmış; orta güvenle okunan yazı cevap sayılmaz */
DOSYA['5118'] = olagan().concat([ev('Müzekkere Cevabı', '15/11/2030', tarama('pdf', [sayfa(KESINTI_YAZISI('5118'), 71)]), { gonderenYerKisi: 'Örnek Yapı İnşaat A.Ş.' })]);
/* 5119: cevap başka adla kaydedilmiş ve taranmış; yüksek güvenle okunur */
DOSYA['5119'] = olagan().concat([ev('Müzekkere Cevabı', '15/11/2030', tarama('pdf', [sayfa(KESINTI_YAZISI('5119'), 89)]), { gonderenYerKisi: 'Örnek Yapı İnşaat A.Ş.' })]);
/* 5120: işten ayrılış tarihi şüpheli okunmuş (58) */
DOSYA['5120'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(AYRILMIS_YAZISI('5120'), 86, [['30.09.2030', 58], ['12.11.2030', 93], ['03.11.2030', 92], ['2030/5120', 95]])]))]);
/* 5121: satır sonunda tireyle bölünmüş sözcük: "çalışma-" / "maktadır" */
DOSYA['5121'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(antetliYazi('ÖRNEK YAPI İNŞAAT A.Ş.', '5121', ['Adı geçen şahıs şirketimizde çalışma-', 'maktadır. Şirketimizde personel kaydı bulunmamaktadır.']), 90)]))]);
/* 5122: metinli PDF (tarama değil): okuyucu çağrılmaz */
DOSYA['5122'] = olagan().concat([cevap('13/11/2030', pdf(KESINTI_YAZISI('5122')))]);
/* 5123: OCR'ın "1.T.C." yazısını "1.7.C." okuduğu kalıp yazı */
DOSYA['5123'] = olagan().concat([cevap('13/11/2030', tarama('pdf', [sayfa(KALIP_YAZI('5123').map(function (s) { return s.replace('1.T.C.', '1.7.C.'); }), 92)]))]);

/* 5124: KEP kapağının PDF metni alınamamış, kapak okuyucuya gitmiş (güven 91); eki yalnız zarf: "başka evrak" denmez */
DOSYA['5124'] = olagan().concat([cevap('14/11/2030', tarama('pdf', [sayfa(KEP_KAPAK_PDF, 91)]), { ekEvrakListesi: [ek('gelen_kep_gönderisi.eml')] })]);
/* 5125: aynı kapak OCR'da "Elektronik Postanlz var" okunmuş; cevap ekteki taranmış PDF'te */
DOSYA['5125'] = olagan().concat([cevap('14/11/2030', tarama('pdf', [sayfa(['PTT KEPHS\'den bir Elektronik Postanlz var.'], 84)]), { ekEvrakListesi: [ek('gelen_kep_gönderisi.eml'), ek('cevap.pdf', tarama('pdf', [sayfa(KESINTI_YAZISI('5125'), 90)]))] })]);

const giden = [], okunanlar = [];
function yanit(durum, govde) {
  const bayt = govde instanceof Uint8Array ? govde : new TextEncoder().encode(typeof govde === 'string' ? govde : JSON.stringify(govde));
  return { status: durum, ok: durum >= 200 && durum < 300, text: async function () { return new TextDecoder().decode(bayt); }, arrayBuffer: async function () { return bayt.buffer.slice(bayt.byteOffset, bayt.byteOffset + bayt.byteLength); } };
}
const sahtePdf = function (id) { return new TextEncoder().encode('%PDF-sahte ' + id + ' '); };
function belgeBayti(id) {
  const b = BELGE[id];
  if (b.html) return b.html;
  if (b.ham) return b.ham;
  if (b.tarama) return b.tarama === 'pdf' ? sahtePdf(id) : hamBayt(b.tarama, id);
  if (b.docx) return zipYap([{ ad: '[Content_Types].xml', veri: '<Types/>' }, { ad: 'word/document.xml', veri: '<?xml version="1.0" encoding="UTF-8"?><w:document><w:body>' + b.docx.map(function (s) { return '<w:p><w:r><w:t xml:space="preserve">' + s.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</w:t></w:r></w:p>'; }).join('') + '</w:body></w:document>' }]);
  if (b.paket) return zipYap(b.paket.map(function (g, i) { if (g.pdf) { BELGE[id + '-' + i] = { pdf: g.pdf }; return { ad: g.ad, veri: sahtePdf(id + '-' + i) }; } return { ad: g.ad, veri: g.duz }; }));
  return sahtePdf(id);
}
async function sahteUyap(url, secenek) {
  const g = secenek && secenek.body ? JSON.parse(secenek.body) : {};
  const evrak = (url.match(/evrakId=([^&]+)/) || [])[1];
  giden.push(url.replace(/\?.*$/, '').replace(/^.*\//, '') + (evrak ? '#' + evrak : ''));
  if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit(200, [{ birimAdi: 'Örnekköy 1. İcra Dairesi', birimId: '100' }]);
  if (/search_phrase_detayli/.test(url)) return yanit(200, [g.dosyaDurumKod === 0 && DOSYA[g.dosyaSira] ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'D' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: 'Açık', birimTuru2: '1101' }] : []]);
  if (/ws_sorgu_bakiyesi/.test(url)) return yanit(200, { sorguKalanIslemSayisi: 5 });
  if (/list_dosya_evraklar/.test(url)) return yanit(200, { tumEvraklar: { 'Dosya Evrakları': g.pageNumber === 1 ? DOSYA[String(g.dosyaId).slice(1)] : [] }, pageTotal: 1 });
  if (/view_document_brd/.test(url)) return BELGE[evrak] ? yanit(200, belgeBayti(evrak)) : yanit(200, '<html><body>Belge görüntülenemiyor</body></html>');
  throw new Error('Beklenmeyen istek: ' + url);
}
const kimlik = function (bayt) { const m = new TextDecoder('latin1').decode(bayt).match(/(?:%PDF-sahte |KIMLIK:)([\d-]+)/); return m ? m[1] : ''; };
const ayniBayt = function (a, b) { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
/* Sahte tarama okuyucu: gerçek okuyucunun döndürdüğü biçimde yanıt verir */
async function sahteOcr(bayt, secenek) {
  const id = kimlik(bayt), b = BELGE[id];
  okunanlar.push({ id: id, enCokSayfa: secenek && secenek.enCokSayfa, bicim: U.evrakBicimi(bayt) });
  if (!b || !b.tarama) throw new Error('Sahte okuyucu: tarama değil');
  if (b.hata) throw new Error(b.hata);
  return {
    bicim: b.tarama, sayfaSayisi: b.sayfalar.length,
    sayfalar: b.sayfalar.slice(0, (secenek && secenek.enCokSayfa) || 6).map(function (s) {
      const metin = s.satirlar.join('\n');
      return { metin: metin, guven: s.guven, aci: s.aci || 0, bos: !!s.bos, sayilar: s.sayilar || (metin.match(/\S*\d\S*/g) || []).map(function (x) { return [x, s.guven]; }) };
    })
  };
}
const SIMDI = Date.UTC(2030, 11, 1, 9, 0, 0);
function baglantiKur(ocr) {
  return U.gercek({
    fetch: sahteUyap, konum: { hostname: '127.0.0.1', host: '127.0.0.1:3000' }, taban: '/sunucu/', simdi: function () { return SIMDI; },
    bekle: function () { return Promise.resolve(); }, ocr: ocr,
    pdfMetni: function (bayt) { const b = BELGE[kimlik(bayt)]; return Promise.resolve(b && b.pdf ? b.pdf : [[]]); }
  });
}

(async function () {
  /* ---------- 1. Yardımcılar ---------- */
  const B = function () { return new Uint8Array(Array.prototype.slice.call(arguments).concat(new Array(30).fill(0))); };
  esit('biçim: PDF, zip, JPEG, PNG', [U.evrakBicimi(B(0x25, 0x50, 0x44, 0x46)), U.evrakBicimi(B(0x50, 0x4B, 3, 4)), U.evrakBicimi(B(0xFF, 0xD8, 0xFF, 0xE1)), U.evrakBicimi(B(0x89, 0x50, 0x4E, 0x47))], ['pdf', 'zip', 'jpeg', 'png']);
  esit('biçim: TIFF (iki bayt sırası), BMP, GIF', [U.evrakBicimi(B(0x49, 0x49, 0x2A, 0)), U.evrakBicimi(B(0x4D, 0x4D, 0, 0x2A)), U.evrakBicimi(B(0x42, 0x4D, 1, 2)), U.evrakBicimi(B(0x47, 0x49, 0x46, 0x38))], ['tiff', 'tiff', 'bmp', 'gif']);
  esit('biçim: eski Word, RTF, WebP', [U.evrakBicimi(B(0xD0, 0xCF, 0x11, 0xE0)), U.evrakBicimi(B(0x7B, 0x5C, 0x72, 0x74)), U.evrakBicimi(B(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))], ['ole', 'rtf', 'webp']);
  esit('biçim: tanınmayan, boş, HTML', [U.evrakBicimi(B(1, 2, 3, 4)), U.evrakBicimi(new Uint8Array(0)), U.evrakBicimi(new TextEncoder().encode('<html><body>merhaba</body></html>'))], ['', '', '']);
  esit('satır sonu tiresi birleşir', U.tireBirlestir('şirketimizde çalışma-\nmaktadır. Dosya no 2030-\n15 ve A-\nB'), 'şirketimizde çalışmamaktadır. Dosya no 2030-\n15 ve A-\nB');
  esit('Word metni: paragraflar, sekme, kaçışlar', U.docxMetni('<w:document><w:body><w:p><w:r><w:t>ÖRNEK A.Ş.</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Net maaş </w:t></w:r><w:r><w:tab/><w:t>30.000,00 TL</w:t></w:r></w:p><w:p><w:r><w:t>A &amp; B &lt;deneme&gt;</w:t></w:r></w:p><w:p/></w:body></w:document>'), 'ÖRNEK A.Ş.\nNet maaş 30.000,00 TL\nA & B <deneme>');
  esit('ek sırası: okuyucu yokken resim, EYP ve HTML açılmaz', ['yazi.pdf', 'yazi.udf', 'yazi.docx', 'tarama.tif', 'foto.JPG', 'yazi.eyp', 'kapak.html', 'zarf.eml', 'imza.p7s', 'Vekaletname.pdf', 'ek'].map(function (a) { return U.cevapEkiSirasi(a); }), [0, 0, 1, -1, -1, -1, -1, -1, -1, -1, 1]);
  esit('ek sırası: okuyucu varken resim, Word ve EYP açılır; HTML en sonda', ['yazi.pdf', 'yazi.udf', 'yazi.docx', 'tarama.tif', 'foto.JPG', 'yazi.eyp', 'kapak.html', 'zarf.eml', 'imza.p7s', 'Vekaletname.pdf', 'ek', 'belgeler.zip'].map(function (a) { return U.cevapEkiSirasi(a, true); }), [0, 0, 1, 1, 1, 1, 3, -1, -1, -1, 2, 1]);
  const SAYILAR = [['31.480,25', 91], ['2029/555', 96], ['(2029/555)', 60], ['12.11.2030', 42], ['30.09.2030', 93], ['Tarih:30.09.2030', 88], ['1*********0', 5]];
  esit('sayı güveni: tutar; aynı sayının en düşük güveni; bulunmayan sayı', [U.ocrSayiGuveni(SAYILAR, '31.480,25'), U.ocrSayiGuveni(SAYILAR, '2029/555'), U.ocrSayiGuveni(SAYILAR, '2028/77'), U.ocrSayiGuveni(SAYILAR, '')], [91, 60, null, null]);
  esit('tarih güveni: eğik çizgili ya da noktalı yazım, en düşük güven', [U.ocrTarihGuveni(SAYILAR, '30.09.2030'), U.ocrTarihGuveni(SAYILAR, '12.11.2030'), U.ocrTarihGuveni(SAYILAR, '01.01.2030'), U.ocrTarihGuveni(SAYILAR, '')], [88, 42, null, null]);
  let s = U.taramaSecimi({ tip: 'tarama', sayfaMetinleri: [KESINTI_YAZISI('1').join('\n'), EL_YAZISI.join('\n'), ''], ocr: { sayfalar: [{ guven: 90, harf: 400 }, { guven: 30, harf: 60 }, { guven: 0, harf: 0 }] } });
  esit('sayfa seçimi: güveni düşük ve boş sayfa metne girmez', [s.guven, s.okunan, s.yazili, /kesinti yapılarak/.test(s.metin), /ksnti/.test(s.metin)], [90, 1, 2, true, false]);
  s = U.taramaSecimi({ tip: 'tarama', sayfaMetinleri: [KESINTI_YAZISI('1').join('\n'), MUZEKKERE_FOTOKOPISI.join('\n')], ocr: { sayfalar: [{ guven: 80, harf: 300 }, { guven: 90, harf: 300 }] } });
  esit('sayfa seçimi: müzekkere fotokopisi metne ve güvene girmez', [s.guven, s.okunan, /355/.test(s.metin)], [80, 2, false]);
  s = U.taramaSecimi({ tip: 'tarama', sayfaMetinleri: [EL_YAZISI.join('\n'), EL_YAZISI.join('\n')], ocr: { sayfalar: [{ guven: 50, harf: 100 }, { guven: 30, harf: 300 }] } });
  esit('sayfa seçimi: hiçbir sayfa okunamadıysa metin boş, güven yazılı sayfaların ortalaması', [s.metin, s.guven, s.okunan, s.yazili], ['', 35, 0, 2]);
  s = U.taramaSecimi({ tip: 'tarama', sayfaMetinleri: [KESINTI_YAZISI('1').join('\n'), AYRILMIS_YAZISI('1').join('\n')], ocr: { sayfalar: [{ guven: 90, harf: 100 }, { guven: 70, harf: 300 }] } });
  esit('sayfa seçimi: güven harf sayısıyla ağırlıklı ortalama', [s.guven, s.okunan], [75, 2]);
  let c = U.maasCevabiCoz(KALIP_YAZI('5102').map(function (x) { return x.replace('1.T.C.', '1.7.C.'); }).join('\n'), { dosyaNo: '2030/5102' });
  esit('"1.7.C." diye okunan "T.C." daire adına girmez', c.oncekiHacizler, ['ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555']);
  c = U.maasCevabiCoz(antetliYazi('ÖRNEK A.Ş.', '5102', ['Borçlunun maaşı üzerinde K. Örnekköy 2. İcra Müdürlüğü 2028/77 E. sayılı dosyadan haciz bulunmaktadır. Haciziniz kayıtlarımıza alınmıştır.']).join('\n'), { dosyaNo: '2030/5102' });
  esit('başka tek harfli kısaltma daire adında kalır', c.oncekiHacizler, ['K. ÖRNEKKÖY 2. İCRA MÜDÜRLÜĞÜ 2028/77']);
  esit('net maaşın yazıdaki hali saklanır', U.maasCevabiCoz(KALIP_YAZI('5102').join('\n'), { dosyaNo: '2030/5102' }).netMaasYazi, '31.480,25');

  /* ---------- 2. Sorgu: sahte UYAP ve sahte tarama okuyucu ---------- */
  const baglanti = baglantiKur(sahteOcr);
  const sorgu = async function (sira) { const d = await baglanti.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/' + sira, borclu: BORCLU }); return (await baglanti.sorgula(d, 'maascevap')).ek.satirlar; };
  const OCR_NOTU = function (guven, bicim) { return 'Evrak taranmış görüntü (' + bicim + '); metni OCR ile okundu (güven %' + guven + ').'; };
  const DOGRULA = ' Sonucu, tutar ve tarihleri evraktan doğrulayın.';

  let r = (await sorgu(5101))[0];
  esit('5101 taranmış PDF, temiz baskı: sonuç ve not', [r.durum, r.cevapVeren, r.not], [D.kesinti, 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', OCR_NOTU(92, 'PDF') + DOGRULA]);
  esit('5101 okuyucuya en çok üç sayfa istenir', okunanlar[okunanlar.length - 1].enCokSayfa, 3);
  r = (await sorgu(5102))[0];
  esit('5102 taranmış TIFF, kalıp yazı: sayılar yazılır', [r.durum, r.netMaas, r.sira, r.oncekiHacizler, r.not], [D.sirada, 31480.25, 2, 'ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555', OCR_NOTU(93, 'TIFF resim') + DOGRULA]);
  r = (await sorgu(5103))[0];
  esit('5103 şüpheli okunan maaş tutarı yazılmaz', [r.durum, r.netMaas, r.sira, r.oncekiHacizler, r.not], [D.sirada, null, 2, 'ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555', OCR_NOTU(91, 'PDF') + ' OCR\'da şüpheli okunduğu için yazılmadı: net maaş.' + DOGRULA]);
  r = (await sorgu(5104))[0];
  esit('5104 şüpheli okunan önceki haciz dosya numarası yazılmaz', [r.durum, r.netMaas, r.oncekiHacizler, r.not], [D.sirada, 31480.25, '', OCR_NOTU(90, 'JPEG resim') + ' OCR\'da şüpheli okunduğu için yazılmadı: önceki haciz dosya numarası (1).' + DOGRULA]);
  r = (await sorgu(5105))[0];
  esit('5105 orta güven: sonuç kesin yazılmaz (elle okuyun), olası sonuç Not\'ta, sayılar yok', [r.durum, r.netMaas, r.sira, r.oncekiHacizler, r.ayrilisTarihi, r.ozet.length > 40, r.not],
    [D.belirsiz, null, null, '', '', true, 'Evrak taranmış görüntü (TIFF resim); OCR güveni orta (%72): sonuç kesin yazılmadı, tutar, sıra ve tarih de yazılmadı. OCR\'ın okuduğuna göre olası sonuç: HACİZ SIRADA. Evraktan doğrulayın.']);
  r = (await sorgu(5106))[0];
  esit('5106 düşük güven: okunamadı, neden yazılır', [r.durum, r.ozet, r.not], [D.okunamadi, '', 'Evrak taranmış görüntü (PDF); OCR ile okunamadı (okuma güveni %45: el yazısı, silik ya da eğik tarama olabilir). Elle bakın.']);
  r = (await sorgu(5107))[0];
  esit('5107 boş sayfa', [r.durum, r.not], [D.okunamadi, 'Evrak taranmış görüntü (PNG resim); OCR ile okunabilir yazı çıkmadı (boş sayfa ya da resim olabilir). Elle bakın.']);

  okunanlar.length = 0; giden.length = 0;
  r = (await sorgu(5108))[0];
  esit('5108 KEP kapağı (PDF) + taranmış TIFF ek: cevap ekten', [r.durum, r.ayrilisTarihi, r.cevapVeren, r.not], [D.ayrilmis, '30.09.2030', 'ÖRNEK GIDA SANAYİ LTD. ŞTİ.', OCR_NOTU(88, 'TIFF resim') + DOGRULA + ' Asıl evrak kapak yazısı; cevap ek evraktan okundu.']);
  esit('5108 kapak okuyucuya verilmez; yalnız TIFF ek okutulur, zarf ve vekaletname açılmaz', [okunanlar.map(function (x) { return x.bicim; }), giden.filter(function (g) { return /^view_document/.test(g); }).length], [['tiff'], 2]);
  r = (await sorgu(5109))[0];
  esit('5109 e-Yazışma paketi: içindeki üst yazı okunur', [r.durum, r.cevapVeren, r.not], [D.kesinti, 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', 'Asıl evrak kapak yazısı; cevap ek evraktan okundu.']);
  r = (await sorgu(5110))[0];
  esit('5110 Word belgesi (.docx) ek', [r.durum, r.ayrilisTarihi, r.not], [D.ayrilmis, '30.09.2030', 'Asıl evrak kapak yazısı; cevap ek evraktan okundu.']);
  r = (await sorgu(5111))[0];
  esit('5111 iki sayfalı tarama: müzekkere fotokopisi cevap sayılmaz', [r.durum, r.not], [D.kesinti, OCR_NOTU(90, 'PDF') + DOGRULA]);
  r = (await sorgu(5112))[0];
  esit('5112 el yazılı ikinci sayfa: okunan sayfa sayısı söylenir', [r.durum, r.not], [D.kesinti, OCR_NOTU(91, 'PDF') + ' 2 sayfadan 1 tanesi okunabildi.' + DOGRULA]);
  r = (await sorgu(5113))[0];
  esit('5113 taranmış başka evrak (güven 90)', [r.durum, r.not.indexOf('Evrakta maaş, ücret ya da çalışma ilişkisinden söz edilmiyor; başka bir yazışmanın cevabı olabilir. Evrak taranmış görüntü (PDF); metni OCR ile okundu (güven %90), evraktan doğrulayın.')], [D.baska, 0]);
  r = (await sorgu(5114))[0];
  esit('5114 orta güvenle okunan başka konulu yazı: "başka evrak" denmez', [r.durum, r.ozet, r.not], [D.okunamadi, '', 'Evrak taranmış görüntü (PDF); OCR ile okundu (güven %70) ama maaş haczi cevabı olduğu anlaşılamadı. Elle bakın.']);
  let rr = await sorgu(5115);
  esit('5115 okuyucu hata verirse (resim): biçim ve neden', [rr[0].durum, rr[0].not], [D.okunamadi, 'Evrak JPEG resim; tarama okuyucu açamadı: Sayfa zamanında okunamadı. Elle bakın.']);
  esit('5115 okuyucu hata verirse (taranmış PDF)', [rr[1].durum, rr[1].not], [D.okunamadi, 'Evrakta metin yok (taranmış görüntü); tarama okuyucu açamadı: Sayfa zamanında okunamadı. Elle bakın.']);
  r = (await sorgu(5116))[0];
  esit('5116 eski Word belgesi: biçim adıyla', [r.durum, r.not], [D.okunamadi, 'Evrak eski Word ya da Excel (.doc/.xls) biçiminde; araç bu biçimi okuyamıyor, elle bakın.']);
  r = (await sorgu(5117))[0];
  esit('5117 KEP kapağı, okunabilir ek yok: ek türleri söylenir', [r.durum, r.not], [D.okunamadi, 'Asıl evrak yalnız KEP kapağı (e-posta bildirimi); cevap yazısı eklerinde olmalı. Evrakın 2 eki var (.EML, .P7S); okunabilir türde ek yok.']);
  r = (await sorgu(5118))[0];
  esit('5118 başka adla kaydedilmiş, orta güvenle okunan tarama cevap sayılmaz', [r.durum, r.cevapTarihi], [D.cevapYok, '']);
  r = (await sorgu(5119))[0];
  esit('5119 başka adla kaydedilmiş, yüksek güvenle okunan tarama', [r.durum, r.cevapTarihi, /OCR ile okundu \(güven %89\)/.test(r.not)], [D.kesinti, '15.11.2030', true]);
  r = (await sorgu(5120))[0];
  esit('5120 şüpheli okunan ayrılış tarihi yazılmaz', [r.durum, r.ayrilisTarihi, r.not], [D.ayrilmis, '', OCR_NOTU(86, 'PDF') + ' OCR\'da şüpheli okunduğu için yazılmadı: işten ayrılış tarihi.' + DOGRULA]);
  r = (await sorgu(5121))[0];
  esit('5121 satır sonunda bölünen sözcük birleştirilir', [r.durum], [D.calismiyor]);
  okunanlar.length = 0;
  r = (await sorgu(5122))[0];
  esit('5122 metinli PDF okuyucuya verilmez, not yok', [r.durum, r.not, okunanlar.length], [D.kesinti, '', 0]);
  r = (await sorgu(5123))[0];
  esit('5123 "1.7.C." okunan sıralama satırı', [r.durum, r.sira, r.oncekiHacizler], [D.sirada, 2, 'ÖRNEKKÖY 3. İCRA DAİRESİ 2029/555']);
  r = (await sorgu(5124))[0];
  esit('5124 okuyucuya gitmiş KEP kapağı da kapaktır: "başka evrak" denmez', [r.durum, r.ozet, r.not], [D.okunamadi, '', 'Asıl evrak yalnız KEP kapağı (e-posta bildirimi); cevap yazısı eklerinde olmalı. Evrakın 1 eki var (.EML); okunabilir türde ek yok.']);
  r = (await sorgu(5125))[0];
  esit('5125 OCR\'da harfi karışmış kapak; cevap ekteki taranmış PDF\'ten', [r.durum, r.cevapVeren, r.not], [D.kesinti, 'ÖRNEK TEKSTİL SANAYİ VE TİCARET A.Ş.', OCR_NOTU(90, 'PDF') + DOGRULA + ' Asıl evrak kapak yazısı; cevap ek evraktan okundu.']);

  /* Tanı kaydı: biçim, boyut ve güven yazılır; evrak metni, ad ve numara yazılmaz */
  const kayitlar = baglanti.taniKaydi().filter(function (k) { return k.kalem === 'maasCevapTarama'; });
  dogru('tanı: tarama kayıtları var ve sınırlı', kayitlar.length >= 5 && kayitlar.length <= 14);
  dogru('tanı: OCR kaydında biçim, güven ve sayfa', kayitlar.some(function (k) { return k.sonuc === 'ocr' && k.bicim === 'tiff' && k.guven === 93 && k.sayfa === '1/1/1'; }));
  dogru('tanı: evrak metni ve numarası yok', !/ÖRNEK|DENEME|2030\/|31\.480|Örnekköy/.test(JSON.stringify(kayitlar)));

  /* ---------- 3. Tarama okuyucu olmayan ortam: eski davranış ---------- */
  const okuyucusuz = baglantiKur(null);
  const sorgu2 = async function (sira) { const d = await okuyucusuz.dosyaBul({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: '2030/' + sira, borclu: BORCLU }); return (await okuyucusuz.sorgula(d, 'maascevap')).ek.satirlar; };
  r = (await sorgu2(5101))[0];
  esit('okuyucu yok: taranmış PDF okunamadı, eski not', [r.durum, r.not], [D.okunamadi, 'Evrakta okunabilir metin yok (taranmış görüntü olabilir); elle bakın.']);
  r = (await sorgu2(5102))[0];
  esit('okuyucu yok: resim evrak, biçim adıyla', [r.durum, r.not], [D.okunamadi, 'Evrak TIFF resim; tarama okuyucu bu sayfada çalışmıyor. Elle bakın.']);
  giden.length = 0;
  r = (await sorgu2(5108))[0];
  esit('okuyucu yok: resim ek açılmaz', [r.durum, giden.filter(function (g) { return /^view_document/.test(g); }).length, r.not], [D.okunamadi, 1, 'Asıl evrak yalnız KEP kapağı (e-posta bildirimi); cevap yazısı eklerinde olmalı. Evrakın 3 eki var (.EML, .PDF, .TIF); okunabilir türde ek yok.']);
  r = (await sorgu2(5122))[0];
  esit('okuyucu yok: metinli PDF eskisi gibi', [r.durum, r.not], [D.kesinti, '']);

  /* ---------- 4. TIFF çözücü (ocr/tiff.js) ---------- */
  function tiffYap(w, h, o) {
    /* Tek şeritli, sıkıştırmasız 8 bit gri TIFF (küçük bayt sırası) */
    const veri = Buffer.alloc(w * h); for (let i = 0; i < veri.length; i++) veri[i] = (i * 7) & 255;
    const sik = o && o.packBits ? Buffer.concat(Array.from({ length: h }, function (_, y) { const satir = veri.subarray(y * w, (y + 1) * w); return Buffer.concat([Buffer.from([w - 1]), satir]); })) : veri;
    const alanlar = [[256, 3, w], [257, 3, h], [258, 3, 8], [259, 3, o && o.packBits ? 32773 : 1], [262, 3, 1], [273, 4, 8], [277, 3, 1], [278, 3, h], [279, 4, sik.length]];
    const ifd = Buffer.alloc(2 + alanlar.length * 12 + 4); ifd.writeUInt16LE(alanlar.length, 0);
    alanlar.forEach(function (a, i) { const p = 2 + i * 12; ifd.writeUInt16LE(a[0], p); ifd.writeUInt16LE(a[1], p + 2); ifd.writeUInt32LE(1, p + 4); if (a[1] === 3) ifd.writeUInt16LE(a[2], p + 8); else ifd.writeUInt32LE(a[2], p + 8); });
    const bas = Buffer.alloc(8); bas[0] = 0x49; bas[1] = 0x49; bas.writeUInt16LE(42, 2); bas.writeUInt32LE(8 + sik.length, 4);
    return { bayt: new Uint8Array(Buffer.concat([bas, sik, ifd])), veri: veri };
  }
  let t = tiffYap(16, 9), y = TiffOkuyucu.coz(t.bayt, 3);
  esit('TIFF: sıkıştırmasız gri sayfa', [y.sayfalar.length, y.sayfalar[0].w, y.sayfalar[0].h, y.sayfalar[0].tur, ayniBayt(y.sayfalar[0].veri, t.veri)], [1, 16, 9, 'gri', true]);
  t = tiffYap(20, 6, { packBits: true }); y = TiffOkuyucu.coz(t.bayt, 3);
  esit('TIFF: PackBits', [y.sayfalar[0].w, y.sayfalar[0].h, ayniBayt(y.sayfalar[0].veri, t.veri)], [20, 6, true]);
  let hata = '';
  try { TiffOkuyucu.coz(new Uint8Array([0x49, 0x49, 0x2B, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 3); } catch (e) { hata = String(e.message || e); }
  dogru('TIFF: BigTIFF okunmaz, hata verir', hata.length > 0);

  console.log((kalan ? 'BAŞARISIZ: ' : 'TAMAM: ') + gecen + ' geçti, ' + kalan + ' kaldı');
  process.exit(kalan ? 1 : 0);
})().catch(function (h) { console.log('HATA', h && h.stack || h); process.exit(1); });

  } });


  (async function () {
    let gecen = 0, kalan = 0, bozuk = 0;
    const sonuclar = [await kabukTesti()];
    for (const t of testler) sonuclar.push(await kos(t));
    ozet.textContent = 'Tarama okuyucu deneniyor (dil verisi ilk seferde iner)…';
    sonuclar.push(await taramaTesti());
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
