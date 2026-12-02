/*
 * Fişlik testleri. test.html açılınca çalışır; sonuç sayfaya ve sekme başlığına yazılır ("TEST 90/90").
 * Örnekler uydurmadır (ornekler.js). Node ile de çalışır: node test/testler.js (fotoğraftan okuma bölümü yalnız tarayıcıda).
 */
import { coz, dogrulamalar, guven, puan, sec, sozSayi, yaziylaTutar, tutarBul, ocrDuzelt } from '../js/okuyucu.js';
import { paraYaz, paraOku, sade, duzelt } from '../js/metin.js';
import { okumaUygula, masrafTutari, masrafKdv, kdvDokumu, uyarilar, kontrolGerekli } from '../js/fis.js';
import { PdfBelge, jpegBilgi, kodla } from '../js/pdf.js';
import { fisSayfalari, ozetSayfalari, dosyaAdi } from '../js/ozet.js';
import { excelYap } from '../js/xlsx.js';
import { zipYap, crc32 } from '../js/zip.js';
import { fisleriBul, cikisBoyutu, okumaSirasi } from '../js/bulucu.js';
import { perspektifDuzelt, temizle, kenarKirp } from '../js/goruntu.js';
import { EARSIV, MARKET, EFATURA, earsivCiz, marketCiz, akaryakitCiz, sahne, fis, rastgele, fisCiz, fotoUret } from './ornekler.js';

const tarayici = typeof document !== 'undefined';
const cikti = [];
let gecen = 0;
let kalan = 0;
function eq(gelen, beklenen, ad) {
  const a = JSON.stringify(gelen); const b = JSON.stringify(beklenen);
  if (a === b) { gecen++; cikti.push('ok    ' + ad); } else { kalan++; cikti.push('HATA  ' + ad + '\n        beklenen: ' + b + '\n        gelen:    ' + a); }
}
const ok = (k, ad) => eq(!!k, true, ad);
const goster = (durum) => { if (tarayici) document.getElementById('sonuc').textContent = durum + '\n\n' + cikti.join('\n'); };
const bekle = () => new Promise((r) => setTimeout(r, 0));
const BUGUN = '02.12.2026';

/** Sıkıştırmasız ZIP'in girdileri (ad, crc, veri). */
function zipGirdileri(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const td = new TextDecoder();
  const l = []; let i = 0;
  while (i + 30 <= b.length && dv.getUint32(i, true) === 0x04034b50) {
    const crc = dv.getUint32(i + 14, true); const boy = dv.getUint32(i + 18, true);
    const adBoy = dv.getUint16(i + 26, true); const ekBoy = dv.getUint16(i + 28, true);
    const bas = i + 30 + adBoy + ekBoy;
    l.push({ ad: td.decode(b.subarray(i + 30, i + 30 + adBoy)), yontem: dv.getUint16(i + 8, true), crc, veri: b.subarray(bas, bas + boy) });
    i = bas + boy;
  }
  return l;
}
const latin1 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };

try {
  /* 1) Para ve metin */
  eq([paraYaz(123456), paraYaz(5), paraYaz(-150000)], ['1.234,56', '0,05', '-1.500,00'], 'para yazımı');
  eq(['1.234,56', '45,5', '45.00', '1.234', '45', 'abc'].map(paraOku), [123456, 4550, 4500, 123400, 4500, null], 'para okuma (virgül, nokta, binlik)');
  eq([sade('T0PLAM'), sade('A101'), sade('1CRA')], ['TOPLAM', 'A101', 'ICRA'], 'yazıda 0/O ve 1/I karışıklığı düzelir, rakamlı ad bozulmaz');
  eq([duzelt('GENEL TOPLAN'), duzelt('K.D.V %20'), duzelt('NAKIL HIZMETI')], ['GENEL TOPLAM', 'KDV %20', 'NAKIL HIZMETI'], 'anahtar sözcükler yakın yazımdan tanınır');

  /* 2) Tutar ve yazıyla tutar */
  eq(tutarBul('KDV %20.00'), null, 'KDV oranı tutar sayılmaz');
  eq(tutarBul('KDV %20.00   338.33 TL'), 33833, 'oranın yanındaki tutar okunur');
  eq(tutarBul('FATURA TARİHİ: 24.11.2026 13:15'), null, 'tarih ve saat tutar sayılmaz');
  eq(tutarBul('TAŞIMA HİZMETİ   1.00   1691.67 TL'), 169167, 'adet değil satır sonundaki tutar');
  eq(tutarBul('12 45,00'), 4500, 'boşlukla ayrılmış sayılarda son tutar');
  eq(tutarBul('KURŞUNSUZ 95 %20 *1.250,40'), 125040, 'binlik ayırıcılı yıldızlı tutar');
  eq(['IKIBINOTUZ', 'YEDIYUZELLI', 'BINBESYUZ', 'SEKIZYUZELLI', 'YUZBINIKIYUZ', 'ALTMISYEDI'].map(sozSayi), [2030, 750, 1500, 850, 100200, 67], 'yazıyla sayılar');
  eq(yaziylaTutar('BinBeşYüz Türk Lirası'), 150000, 'yazıyla tutar satırı');
  eq(yaziylaTutar('YALNIZ: İKİYÜZELLİ TÜRK LİRASI YİRMİBEŞ KURUŞ'), 25025, 'yazıyla tutarda kuruş');
  eq([yaziylaTutar('Türk Lirası'), yaziylaTutar('BinBeşYüzx Türk Lirası')], [null, null], 'eksik ya da bozuk yazıyla tutar kabul edilmez');

  /* 3) e-Arşiv fatura: bütün alanlar ve bağımsız doğrulamalar */
  const e = coz(EARSIV);
  eq(e.firma, 'ÖRNEK ADLİ DESTEK VAKFI ÖRNEK KEŞİF ARAÇLARI İKTİSADİ İŞLETMESİ', 'iki satırlık satıcı unvanı birleşir');
  eq([e.tarih, e.saat], ['24.11.2026', '13:15'], 'fatura tarihi ve saati');
  eq([e.toplam, e.araToplam, e.kdv, e.kdvOrani], [203000, 169167, 33833, 20], 'GENEL TOPLAM esas, düz TOPLAM KDV hariç tutar');
  eq([e.yaziyla, e.odenen, e.odeme], [203000, 203000, 'Kart'], 'yazıyla tutar, karttan çekilen tutar, ödeme şekli');
  eq([e.vkn, e.vergiDairesi], ['1234567890', 'Örnektepe'], 'VKN ve vergi dairesi');
  eq([e.belgeNo, e.belgeTuru], ['ABC2026000000101', 'e-Arşiv Fatura'], 'GİB fatura numarası ve belge türü');
  eq([e.dosyaNo, e.birim], ['2026/101', '2. İcra Müdürlüğü, Örnek Adliyesi / Örnekkent'], 'icra dosya numarası ve birim');
  eq(e.kategori, 'Dava ve icra masrafı', 'kategori');
  eq(e.kalemler.map((k) => [k.ad, k.tutar]), [['TAŞIMA HİZMETİ', 203000]], 'KDV hariç kalem KDV dahil tutara çevrilir');
  const d = dogrulamalar(e);
  eq([d.length, d.filter((x) => x.tutuyor).length], [5, 5], 'beş bağımsız doğrulamanın hepsi tutar');
  eq(guven(e), 'yuksek', 'güven yüksek');

  /* 4) Market fişi: kalemler, kişisel harcama, KDV dökümü */
  const m = coz(MARKET);
  eq([m.firma, m.tarih, m.saat], ['ÖRNEK MARKET TİCARET A.Ş.', '27.11.2026', '14:05'], 'fişin satıcısı, tarihi, saati');
  eq([m.toplam, m.kdv, m.vkn, m.vergiDairesi], [33500, 4633, '1111111111', 'Örnekköy'], 'toplam, TOPKDV, VKN, vergi dairesi');
  eq([m.belgeNo, m.belgeTuru, m.kategori], ['Z 1234 / Fiş 0042', 'Fiş', 'Market'], 'Z ve fiş numarası, belge türü, kategori');
  eq(m.kalemler.map((k) => k.tutar), [1000, 5000, 9500, 18000], 'miktar satırı kalem sayılmaz');
  eq(m.kalemler.map((k) => k.masraf), [true, true, false, true], 'sigara masraf dışı işaretlenir');
  eq(guven(m), 'yuksek', 'market fişinde güven yüksek');
  const mf = okumaUygula({ id: 'a' }, m);
  eq([masrafTutari(mf), masrafKdv(mf)], [24000, 3059], 'masraf tutarı ve KDV yalnız işaretli kalemlerden');
  const dok = kdvDokumu(mf);
  eq([dok.map((x) => x.oran), dok.reduce((a, x) => a + x.toplam, 0)], [[1, 20], 24000], 'oranlara göre KDV dökümü');

  /* 5) Yanılgılar ve denetim */
  const kaymis = EARSIV.map((s) => (s === 'TOPLAM   1691.67 TL' ? 'TOPLAM   338.33 TL' : s === 'KDV %20.00   338.33 TL' ? 'KDV %20.00   2030.00 TL' : s === 'GENEL TOPLAM   2030.00 TL' ? 'GENEL TOPLAM' : s));
  const ka = coz(kaymis);
  ok(guven(ka) !== 'yuksek', 'satırları kaymış okumada güven yüksek çıkmaz');
  ok(puan(e) > puan(ka), 'doğru okuma daha yüksek puan alır');
  const s = sec(ka, e);
  eq([s.okuma.toplam, s.not], [203000, ''], 'iki okumadan doğrusu seçilir');
  ok(kontrolGerekli(okumaUygula({ id: 'x' }, ka), BUGUN), 'kaymış okuma kontrol ister');
  eq(coz(EARSIV.flatMap((x) => (x === 'KDV %20.00   338.33 TL' ? ['KDV %20.00', '338.33 TL'] : [x]))).kdv, 33833, 'KDV tutarı alt satırdan alınır, oran tutar sanılmaz');
  eq(coz(EARSIV.map((x) => (x === 'KDV %20.00   338.33 TL' ? 'KDV %20.00' : x))).kdv, null, 'KDV tutarı yoksa uydurulmaz');
  const ef = okumaUygula({ id: 'y' }, e);
  eq(uyarilar(ef, BUGUN), [], 'doğru faturada uyarı yok');
  const yanlis = { ...ef, kdv: 2000 };
  ok(uyarilar(yanlis, BUGUN).some((x) => x.includes('oran')) && kontrolGerekli(yanlis, BUGUN), 'elle yanlış girilen KDV uyarı verir');
  eq([ocrDuzelt('|   TOPLAM   1250.00 TL |'), ocrDuzelt('KDV 820.00   250.00 TL   |'), ocrDuzelt('KDV 820.00 TL')],
    ['TOPLAM   1250.00 TL', 'KDV %20.00   250.00 TL', 'KDV 820.00 TL'], 'kenar çizgileri atılır, "%" yerine okunan 8 düzelir');
  eq([ocrDuzelt('EKMEK   $1   *10,00'), ocrDuzelt('O   SÜT 1LT   s1   *50,00 |')], ['EKMEK   %1   *10,00', 'SÜT 1LT   %1   *50,00'], '"%" yerine okunan $ ve s düzelir');
  eq([ocrDuzelt('GENEL TOPLAM 15O0.00 TL'), ocrDuzelt('TOPLAM *1.2S0,40')], ['GENEL TOPLAM 1500.00 TL', 'TOPLAM *1.250,40'], 'tutardaki O ve S rakama döner');
  const bozuk = coz(EARSIV.map((x) => (x === 'KDV %20.00   338.33 TL' ? '“KDV 820.00   338.33 TL' : '|   ' + x + '   |')));
  eq([bozuk.kdvOrani, bozuk.toplam, guven(bozuk)], [20, 203000, 'yuksek'], 'kenar çizgili ve oranı bozuk okunan fatura yine doğrulanır');

  /* 6) Başka belge düzenleri */
  const a4 = coz(EFATURA);
  eq([a4.firma, a4.belgeTuru, a4.belgeNo, a4.vkn, a4.vergiDairesi], ['ÖRNEK BİLİŞİM HİZMETLERİ LTD. ŞTİ.', 'e-Fatura', 'XYZ2026000000123', '2222222222', 'Örnektepe'], 'A4 e-Fatura künyesi');
  eq([a4.toplam, a4.araToplam, a4.kdv, a4.kdvOrani, a4.yaziyla, guven(a4)], [120000, 100000, 20000, 20, 120000, 'yuksek'], 'A4 e-Fatura tutarları');
  const ak = coz(['ÖRNEK PETROL A.Ş.', '28/11/26 09:12', 'KURŞUNSUZ 95 %20 *1.250,40', 'T0PLAM *1.250,40', 'KDV %20 *208,40', 'NAKİT *1.300,00', 'PARA ÜSTÜ *49,60']);
  eq([ak.tarih, ak.toplam, ak.kdv, ak.kategori, ak.odenen, ak.odeme, guven(ak)], ['28.11.2026', 125040, 20840, 'Akaryakıt', 125040, 'Nakit', 'yuksek'], 'akaryakıt fişi: iki haneli yıl, nakit ve para üstü');
  const kf = coz(['ÖRNEK KAFE', 'LATTE %10 *120,00', 'TOPLAM', '*120,00']);
  eq([kf.toplam, kf.kategori], [12000, 'Yemek ve ikram'], 'alt satırdaki toplam, yemek kategorisi');

  /* 7) PDF, dosya adı, ZIP, Excel */
  const sof = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 17, 0, 31, 3]);
  eq(jpegBilgi(sof), { yukseklik: 17, genislik: 31, kanal: 3 }, 'JPEG boyutu başlıktan okunur');
  eq(kodla('Şişli ığ'), [0xde, 0x69, 0xfe, 0x6c, 0x69, 0x20, 0xfd, 0xf0], 'PDF yazısında Türkçe harfler (Windows-1254)');
  const fisler = [
    ef, mf,
    Object.assign(okumaUygula({ id: '3' }, kf), { not: 'Müvekkil görüşmesi' }),
    { id: '4', okundu: true, firma: '', toplam: null, kalemler: [], kategori: 'Diğer' },
    { ...ef, id: '5', masrafDisi: true },
  ];
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 20, 0, 10, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);
  const satirlar = fisler.map((f, i) => ({ no: i + 1, fis: f, jpeg, dosya: dosyaAdi(i + 1, f) + '.pdf' }));
  const belge = new PdfBelge('Deneme');
  ozetSayfalari(belge, satirlar, { bugun: BUGUN, hazirlanma: BUGUN });
  fisSayfalari(belge, satirlar, { duzen: 'tek', bugun: BUGUN, hazirlanma: BUGUN });
  const pdf = latin1(belge.olustur());
  ok(pdf.startsWith('%PDF-') && pdf.endsWith('%%EOF\n'), 'PDF başı ve sonu tam');
  const xref = Number(pdf.slice(pdf.lastIndexOf('startxref\n') + 10).split('\n')[0]);
  const xs = pdf.slice(xref).split('\n');
  const adet = Number(xs[1].split(' ')[1]);
  let yerinde = pdf.startsWith('xref', xref);
  for (let i = 1; i < adet; i++) yerinde = yerinde && pdf.startsWith(`${i} 0 obj`, Number(xs[2 + i].slice(0, 10)));
  ok(yerinde && adet > 10, `PDF çapraz başvuru tablosu ${adet - 1} nesnenin yerini doğru gösterir`);
  eq(dosyaAdi(3, { tarih: '24.11.2026', firma: 'ÖRNEK ADLİ DESTEK VAKFI ÖRNEK KEŞİF', toplam: 203000 }), '03 24.11.2026 ÖRNEK ADLİ DESTEK VAKFI ÖRNEK 2.030,00 TL', 'uzun unvan sözcük sınırında kısalır');
  eq(dosyaAdi(4, { tarih: '27.11.2026', firma: 'ÖRNEK MARKET TİCARET A.Ş.', toplam: 36000 }), '04 27.11.2026 ÖRNEK MARKET TİCARET A.Ş 360,00 TL', 'unvandaki noktalar korunur, sondaki atılır');
  eq([dosyaAdi(5, { firma: 'ÖRNEK/DENEME: "KAFE"', toplam: 12000 }), dosyaAdi(12, {})], ['05 ÖRNEK DENEME KAFE 120,00 TL', '12'], 'dosya adında yasak karakter kalmaz');
  eq(crc32(new TextEncoder().encode('123456789')), 0xcbf43926, 'CRC-32 denetim değeri');
  const zip = zipYap([{ ad: 'Fişler 2026-12-02/01 Örnek Şişli.pdf', veri: new TextEncoder().encode('%PDF-1.4 deneme') }, { ad: 'Fişler 2026-12-02/00 Masraf Listesi.xlsx', veri: new Uint8Array([1, 2, 3]) }]);
  const zg = zipGirdileri(zip);
  eq(zg.map((x) => x.ad), ['Fişler 2026-12-02/01 Örnek Şişli.pdf', 'Fişler 2026-12-02/00 Masraf Listesi.xlsx'], 'ZIP içinde Türkçe dosya adları');
  ok(zg.every((x) => x.yontem === 0 && crc32(x.veri) === x.crc), 'ZIP girdilerinin CRC değerleri tutar');
  const xl = zipGirdileri(excelYap(satirlar, { bugun: BUGUN }));
  const xa = (ad) => new TextDecoder().decode((xl.find((x) => x.ad === ad) || { veri: new Uint8Array() }).veri);
  ok(['[Content_Types].xml', 'xl/workbook.xml', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml'].every((ad) => xl.some((x) => x.ad === ad)) && xl.every((x) => crc32(x.veri) === x.crc), 'Excel dosyasının parçaları tam');
  const s1 = xa('xl/worksheets/sheet1.xml');
  ok(s1.includes('ÖRNEK ADLİ DESTEK VAKFI') && s1.includes('ABC2026000000101') && s1.includes('Müvekkil görüşmesi'), 'Excel satırlarında satıcı, belge no ve not');
  ok(/<c r="B2" s="\d+"><v>46350<\/v><\/c>/.test(s1), 'belge tarihi Excel\'de gerçek tarih (24.11.2026 = 46350)');
  ok(s1.includes('SUM(N2:N6)') && s1.includes('Doğrulandı (5 bağımsız kontrol)') && s1.includes('Masraf dışı'), 'toplam formülü, kontrol ve durum sütunları');
  ok(xa('xl/worksheets/sheet2.xml').includes('%20') && xa('xl/worksheets/sheet2.xml').includes('%1'), 'KDV özeti oranlara göre');

  /* 8) Fiş bulma: yapay sahnelerde her fiş ayrı bulunur, köşeler fiş genişliğinin %5'inden az sapar */
  goster('Çalışıyor: fiş bulma');
  await bekle();
  const karsilastir = (bulunan, asil) => asil.map((f) => {
    const merkez = (k) => [k.reduce((t, p) => t + p[0], 0) / 4, k.reduce((t, p) => t + p[1], 0) / 4];
    const mm = merkez(f.kose);
    let en = null;
    for (const b of bulunan) { const mb = merkez(b.kose); const dd = Math.hypot(mb[0] - mm[0], mb[1] - mm[1]); if (!en || dd < en.d) en = { d: dd, b }; }
    if (!en) return 9;
    const genis = Math.hypot(f.kose[1][0] - f.kose[0][0], f.kose[1][1] - f.kose[0][1]);
    let hata = 0;
    for (let i = 0; i < 4; i++) hata = Math.max(hata, Math.hypot(en.b.kose[i][0] - f.kose[i][0], en.b.kose[i][1] - f.kose[i][1]));
    return hata / genis;
  });
  const W = 1000; const H = 750;
  const durumlar = {
    'dört fiş, koyu ahşap, aralıklı': { fisler: [fis(150, 380, 150, 560, 4), fis(370, 370, 160, 520, -5), fis(600, 390, 150, 600, 2), fis(830, 360, 140, 480, -3)], ayar: {} },
    'güçlü gölge ve ışık eğimi': { fisler: [fis(170, 380, 170, 560, 3), fis(430, 370, 170, 600, -4), fis(700, 380, 170, 560, 6)], ayar: { egim: 0.35, golge: 0.35 } },
    'eğik çekim (perspektif)': { fisler: [fis(250, 380, 200, 600, 2, 0.14), fis(560, 380, 200, 600, -2, 0.14), fis(840, 380, 180, 560, 1, 0.12)], ayar: {} },
    'gri zemin, düşük karşıtlık': { fisler: [fis(250, 370, 170, 560, 3), fis(520, 380, 170, 600, -2), fis(790, 370, 170, 560, 5)], ayar: { zemin: [150, 148, 144], doku: 10 } },
    'tek büyük fiş': { fisler: [fis(500, 375, 360, 700, 3)], ayar: {} },
    'kenarları değen iki fiş ve bir ayrı': { fisler: [fis(260, 380, 170, 600, 0), fis(430, 380, 170, 600, 0), fis(720, 380, 170, 600, 4)], ayar: {} },
    'üst üste binen, açılı fişler': { fisler: [fis(300, 380, 180, 600, 8), fis(470, 400, 180, 560, -6)], ayar: {}, ustUste: true },
    'boyları farklı, kenarı değen, arada iz yok': { fisler: [fis(250, 380, 170, 640, 0), fis(420, 330, 170, 300, 0), fis(590, 380, 170, 560, 0), fis(820, 360, 170, 420, 3)], ayar: { kenarIzi: false } },
    'altı fiş, iki satır': { fisler: [fis(140, 190, 120, 300, 3), fis(330, 190, 120, 320, -2), fis(520, 185, 120, 300, 4), fis(140, 560, 120, 300, -3), fis(330, 560, 120, 310, 2), fis(520, 560, 120, 300, 0)], ayar: {} },
    'tek sıra, boyları ve hizaları farklı': { fisler: [fis(110, 360, 150, 600, 2), fis(290, 420, 150, 330, -3), fis(470, 385, 150, 250, 1), fis(650, 425, 150, 290, -2), fis(860, 365, 150, 600, 3)], ayar: {} },
  };
  // Örneklerde fişler okuma sırasıyla yazılı: bulunanlar da bu sırayla gelmeli (satır satır, soldan sağa)
  const yakini = (bulunan, asil) => bulunan.map((b) => {
    const mb = [b.kose.reduce((t, p) => t + p[0], 0) / 4, b.kose.reduce((t, p) => t + p[1], 0) / 4];
    let en = -1; let enD = Infinity;
    asil.forEach((f, j) => { const dd = Math.hypot(f.kose.reduce((t, p) => t + p[0], 0) / 4 - mb[0], f.kose.reduce((t, p) => t + p[1], 0) / 4 - mb[1]); if (dd < enD) { enD = dd; en = j; } });
    return en;
  });
  for (const [ad, dd] of Object.entries(durumlar)) {
    const b = fisleriBul(sahne(W, H, dd.fisler, { tohum: ad.length, ...dd.ayar }), W, H);
    const hatalar = karsilastir(b, dd.fisler);
    // Üst üste binmede alttakinin görünmeyen köşesi tahmindir; yalnız sayı denetlenir (köşeyi kullanıcı ayırma ekranında düzeltir)
    const enBuyuk = dd.ustUste ? 0 : Math.max(...hatalar);
    const sira = yakini(b, dd.fisler);
    eq([b.length, enBuyuk < 0.05, sira], [dd.fisler.length, true, dd.fisler.map((_, i) => i)], `fiş bulma: ${ad} (${b.length}/${dd.fisler.length}, köşe sapması en çok %${(enBuyuk * 100).toFixed(1)}, okuma sırası ${sira.map((x) => x + 1).join('-')})`);
    await bekle();
  }
  const kare = (ad, x, y, g, h) => ({ ad, kose: [[x, y], [x + g, y], [x + g, y + h], [x, y + h]] });
  eq(okumaSirasi([kare('C', 300, 40, 50, 100), kare('A', 0, 0, 50, 200), kare('B', 150, 60, 50, 90), kare('D', 10, 300, 50, 100), kare('E', 200, 310, 50, 100)]).map((q) => q.ad).join(''), 'ABCDE',
    'okuma sırası: dikeyde örtüşen fişler bir satır, satırlar yukarıdan aşağı, satır içi soldan sağa');
  const tf = fis(500, 375, 300, 600, 7, 0.1);
  const px = sahne(W, H, [tf], { egim: 0.3 });
  const { g: tg, h: th } = cikisBoyutu(tf.kose);
  const duz = perspektifDuzelt(px, W, H, tf.kose, tg, th);
  const tmz = temizle(duz, tg, th, 'temiz');
  let acik = 0; let koyu = 0;
  for (let i = 0; i < tg * th; i++) { const v = tmz[i * 4]; if (v > 240) acik++; if (v < 80) koyu++; }
  ok(duz.length === tg * th * 4 && acik / (tg * th) > 0.45 && koyu / (tg * th) > 0.1, `perspektif düzeltilir, gölgeli kağıt beyazlaşır, yazı koyu kalır (%${Math.round((acik / (tg * th)) * 100)} beyaz)`);

  /* 9) Uçtan uca (yalnız tarayıcıda): yan yana beş fişli 12 MP fotoğraf -> ayırma -> düzeltme -> yazı tanıma */
  if (tarayici && globalThis.Tesseract && !/[?&]ocr=0/.test(location.search)) {
    const { hazirla, fisiOku, kapat } = await import('../js/ocr.js');
    const r = rastgele(7);
    goster('Çalışıyor: fotoğraf üretiliyor');
    await bekle();
    const sablonlar = [earsivCiz(150000, '26.11.2026', '15:25', 102, '2026/102'), earsivCiz(203000, '24.11.2026', '13:15', 101, '2026/101'), marketCiz(), earsivCiz(85000, '24.11.2026', '11:02', 103, '2026/103'), akaryakitCiz()];
    const cizili = sablonlar.map((x) => ({ ...x, kanvas: fisCiz(x, r) }));
    const { kanvas: foto, asil } = fotoUret(cizili, r);
    const blob = await new Promise((c) => foto.toBlob(c, 'image/jpeg', 0.88));
    const url = URL.createObjectURL(blob);
    const img = new Image(); img.src = url; await img.decode(); URL.revokeObjectURL(url);
    const kanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const veri = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const olcekli = (k, o) => { const c = kanvas(Math.round(k.width * o), Math.round(k.height * o)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, c.width, c.height); return c; };
    const vk = (v, w, h) => { const c = kanvas(w, h); c.getContext('2d').putImageData(new ImageData(v, w, h), 0, 0); return c; };
    const o0 = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight));
    const k = kanvas(Math.round(img.naturalWidth * o0), Math.round(img.naturalHeight * o0)); k.getContext('2d').drawImage(img, 0, 0, k.width, k.height);
    const kv = veri(k);
    const o = Math.min(1, 1000 / Math.max(k.width, k.height));
    const kucuk = olcekli(k, o);
    const t0 = performance.now();
    const kutular = fisleriBul(veri(kucuk), kucuk.width, kucuk.height, { tam: { veri: kv, w: k.width, h: k.height } }).map((q) => q.kose.map(([x, y]) => [x / o, y / o]));
    eq(kutular.length, sablonlar.length, `fotoğraftaki ${sablonlar.length} fiş ayrı ayrı bulunur (${Math.round(performance.now() - t0)} ms)`);
    // Sahneyi bulunan kutularla göster
    const gor = olcekli(k, Math.min(1, 900 / k.width)); const gx = gor.getContext('2d'); const go = gor.width / k.width;
    gx.lineWidth = 3; gx.strokeStyle = '#2f7cf6';
    kutular.forEach((q) => { gx.beginPath(); q.forEach(([x, y], j) => (j ? gx.lineTo(x * go, y * go) : gx.moveTo(x * go, y * go))); gx.closePath(); gx.stroke(); });
    document.getElementById('sahne').appendChild(gor);
    await hazirla((oran, mesaj) => goster(`Çalışıyor: ${mesaj} %${Math.round(oran * 100)}`));
    const merkez = (q) => [q.reduce((t, p) => t + p[0], 0) / 4, q.reduce((t, p) => t + p[1], 0) / 4];
    for (let i = 0; i < kutular.length; i++) {
      goster(`Çalışıyor: yazı tanıma ${i + 1}/${kutular.length}`);
      const t1 = performance.now();
      const { g: g0, h: h0 } = cikisBoyutu(kutular[i]);
      const kk = kenarKirp(perspektifDuzelt(kv, k.width, k.height, kutular[i], g0, h0), g0, h0, Math.round(g0 * 0.006) + 2);
      const tk = vk(temizle(kk.veri, kk.w, kk.h, 'temiz'), kk.w, kk.h);
      const ikinci = async () => olcekli(vk(temizle(kk.veri, kk.w, kk.h, 'sb'), kk.w, kk.h), Math.min(2, Math.max(1.3, 1300 / kk.w)));
      const sonuc = await fisiOku(tk.width < 1000 ? olcekli(tk, 1000 / tk.width) : tk, ikinci);
      // Bulunan kutuyu konumundan asıl fişle eşle (sıra farklı olabilir)
      const mb = merkez(kutular[i].map(([x, y]) => [(x * foto.width) / k.width, (y * foto.width) / k.width]));
      let en = 0; let enD = Infinity;
      asil.forEach((q, j) => { const ma = merkez(q); const dd = Math.hypot(ma[0] - mb[0], ma[1] - mb[1]); if (dd < enD) { enD = dd; en = j; } });
      const bk = sablonlar[en].beklenen; const ok2 = sonuc.okuma;
      eq([ok2.toplam, ok2.kdv, ok2.tarih, ok2.belgeNo, ok2.vkn], [bk.toplam, bk.kdv, bk.tarih, bk.belgeNo, bk.vkn],
        `fotoğraftan okuma, ${bk.ad}: toplam, KDV, tarih, belge no, VKN (${Math.round(performance.now() - t1)} ms, güven ${guven(ok2)})`);
    }
    await kapat();
  }
} catch (h) {
  kalan++; cikti.push('HATA  beklenmeyen: ' + ((h && h.stack) || h));
}

const ozet = `TEST ${gecen}/${gecen + kalan}`;
if (tarayici) {
  document.title = ozet + (kalan ? ' HATA' : '');
  goster(ozet);
} else {
  console.log(cikti.join('\n')); console.log(ozet); if (kalan) process.exitCode = 1;
}
