// Fiş ve fatura metninden alanları çıkarır. Girdi: yazı tanımadan gelen satırlar (soldan sağa birleştirilmiş,
// yukarıdan aşağı sıralı). Türkiye'deki yazar kasa fişleri, e-Arşiv faturalar ve A4 e-Faturalar için.
// Android sürümündeki FisOkuyucu.kt'den taşındı; muhasebe alanları (belge no, VKN, matrah) ve bağımsız
// doğrulamalar (yazıyla tutar, ödenen tutar) eklendi.

import { anahtar, sade, unvanYaz, paraYaz } from './metin.js';

/** Okuyucu değişince artar: eski sürümle okunmuş ve elle düzeltilmemiş fişler yeniden okunur. */
export const OKUYUCU_SURUM = 1;

export const KATEGORILER = [
  'Dava ve icra masrafı', 'Yemek ve ikram', 'Akaryakıt', 'Ulaşım ve otopark', 'Konaklama',
  'Kırtasiye ve ofis', 'İletişim', 'Market', 'Diğer',
];

const GECERLI_ORANLAR = [0, 1, 8, 10, 18, 20];

const TARIH = /(^|[^\d])(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})(?!\d)/;
const TARIH_G = /(^|[^\d])(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})(?!\d)/g;
const SAAT = /(^|[^\d])(\d{1,2})[:.](\d{2})(?::\d{2})?(?![\d,.]?\d)/;
const SAAT_G = /(^|[^\d])(\d{1,2}):(\d{2})(:\d{2})?(?!\d)/g;
const TUTAR = /(\*)?\s?(\d{1,3}(?:\.\d{3})+|\d+)\s?[,.]\s?(\d{2})(?![\d.,])/g;
const ORAN = /%\s?(\d{1,2})(?!\d)/;
const ORAN_ONDALIK_G = /%\s?\d{1,2}(?:[.,]\d{1,2})?/g;
const MIKTAR = /\d+([.,]\d+)?\s*(AD|ADET|KG|LT|GR|PK)?\.?\s*[X×]\s*\*?\d/;

const BASLIK_DISI = [
  'TARIH', 'SAAT', 'FIS', 'TEL', 'VKN', 'TCKN', 'V.D', 'VD:', 'MERSIS', 'KASIYER', 'ADRES', 'WWW', 'NO:',
  'HAZINE', 'MALIYE', 'GELIR', 'IDARESI', 'BASKANLIG', 'ARSIV', 'FATURA', 'WEBSITE', 'SERI', 'SURET', 'ETTN',
  'E-POSTA', '@', 'SAYIN', 'ALICI',
];
const ADRES = /\b(MAH|MAHALLESI|CAD|CADDESI|SOK|SOKAK|SOKAGI|BLV|BULVARI|APT|KAT|DAIRE|PK)\b/;
const SIRKET = /\b(VAKFI|VAKIF|A\.? ?S|ANONIM|LTD|LIMITED|STI|SIRKETI|TIC|TICARET|SAN|SANAYI|ISLETMESI|MARKET|MAGAZA|MAGAZACILIK|PETROL|AKARYAKIT|RESTORAN|RESTAURANT|LOKANTA|CAFE|KAFE|OTEL|ECZANESI|NOTERLIGI|KOOP|KOOPERATIFI|BELEDIYESI|MUDURLUGU|BASKANLIGI)\b/;
const SIRKET_DEVAM = /\b(ISLETMESI|SUBESI|SIRKETI|TIC|TICARET|SAN|SANAYI|LTD|STI|A\.? ?S|MAGAZACILIK|PAZARLAMA|GIDA|TURIZM|INSAAT)\b/;
const KALEM_DISI = /\b(TOPLAM|TOPKDV|TOP|KDV|NAKIT|KREDI|KART|PARA ?USTU|TARIH|TARIHI|SAAT|FIS|Z ?NO|EKU|MF|VKN|TCKN|KASIYER|BANKA|ONAY|PROVIZYON|TERMINAL|BATCH|TUTAR|TUTARI|ODENEN|ALINAN|BAKIYE|TEL|MERSIS|ACIKLAMA|ADET|MATRAH|ODENECEK|LIRASI|ETTN|SERI|FATURA|DOSYA|CEKILEN|KARTTAN|STAN|PRV|BILGI)\b/;
const KISISEL = /\b(SIGARA|TUTUN|PURO|MARLBORO|PARLIAMENT|WINSTON|CAMEL|LUCKY|CHESTERFIELD|MURATTI|BIRA|EFES|TUBORG|CARLSBERG|BOMONTI|RAKI|SARAP|VISKI|VOTKA|LIKOR|CIN|ALKOL|ICKI|KONYAK|TEKILA)\b/;

const KATEGORI_IPUCU = [
  ['Dava ve icra masrafı', /\b(ICRA|ADLIYE|ADLIYESI|MAHKEME|MAHKEMESI|KESIF|TEBLIGAT|HARC|ATGV|ADALET TESKILATI|NOTER|NOTERLIGI|BILIRKISI|BARO|BAROSU|UYAP|DOSYA NO|TALIMAT)\b/],
  ['Akaryakıt', /\b(AKARYAKIT|BENZIN|MOTORIN|DIZEL|LPG|OPET|SHELL|PETROL OFISI|AYTEMIZ|PETROL|KURSUNSUZ|EURODIESEL|ULTRAFORCE|V\/MAX)\b/],
  ['Ulaşım ve otopark', /\b(OTOPARK|TAKSI|HGS|OGS|ISPARK|OTOBUS|BILET|KOPRU|OTOYOL|METRO)\b/],
  ['Konaklama', /\b(OTEL|HOTEL|KONAKLAMA|PANSIYON|HOSTEL)\b/],
  ['Yemek ve ikram', /\b(RESTORAN|RESTAURANT|LOKANTA|CAFE|KAFE|KAHVE|COFFEE|STARBUCKS|BURGER|PIZZA|PIDE|KEBAP|DONER|PASTANE|FIRIN|SIMIT|CAY|YEMEK|MENU|ESPRESSO|LATTE|TOST|CORBA|BAKLAVA)\b/],
  ['Kırtasiye ve ofis', /\b(KIRTASIYE|KALEM|DEFTER|KAGIT|FOTOKOPI|TONER|KARTUS|ZARF|D&R|OFIS|KLASOR|A4)\b/],
  ['İletişim', /\b(TURKCELL|VODAFONE|TELEKOM|TT MOBIL)\b/],
  ['Market', /\b(MIGROS|A101|BIM|SOK MARKET|CARREFOUR|CARREFOURSA|MACROCENTER|MARKET|BAKKAL|HAKMAR)\b/],
];

const ikiHane = (n) => String(n).padStart(2, '0');

/** Satırdaki bütün tutarlar (tarih, saat ve yüzde oranları çıkarıldıktan sonra). */
export function tutarlar(satir) {
  const temiz = satir
    .replace(TARIH_G, (m, p) => p + ' ')
    .replace(SAAT_G, (m, p) => p + ' ')
    .replace(ORAN_ONDALIK_G, ' ');
  const sonuc = [];
  TUTAR.lastIndex = 0;
  let m;
  while ((m = TUTAR.exec(temiz))) {
    const yildiz = !!m[1];
    const once = temiz[m.index - 1];
    if (!yildiz && once && /[\d.,]/.test(once)) { TUTAR.lastIndex = m.index + 1; continue; }
    const tam = m[2].replace(/\./g, '');
    sonuc.push({ deger: Number(tam) * 100 + Number(m[3]), yildiz });
  }
  return sonuc;
}

/** Satırın tutarı: yıldızlı olan tercih edilir, yoksa sondaki. */
export function tutarBul(satir) {
  const l = tutarlar(satir);
  if (!l.length) return null;
  const yildizli = l.filter((t) => t.yildiz);
  return (yildizli.length ? yildizli[yildizli.length - 1] : l[l.length - 1]).deger;
}

/** Satırda harf olarak yalnız para birimi varsa (ör. "250.00 TL") tutarı. */
function yalnizTutar(satir) {
  if (satir == null) return null;
  const harfler = sade(satir).replace(/\b(TL|TRY)\b/g, '').replace(/[^A-Z]/g, '');
  return harfler.length === 0 ? tutarBul(satir) : null;
}

/** KDV dahil tutardan, verilen orana göre içindeki KDV. */
export const orandanKdv = (toplam, oran) => Math.round((toplam * oran) / (100 + oran));

// ---- Yazıyla tutar ("BinBeşYüz Türk Lirası" -> 150000) ----

const SAYI_SOZ = [
  ['MILYON', 1e6], ['ALTMIS', 60], ['YETMIS', 70], ['SEKSEN', 80], ['DOKSAN', 90], ['YIRMI', 20], ['OTUZ', 30],
  ['KIRK', 40], ['ELLI', 50], ['DOKUZ', 9], ['SEKIZ', 8], ['YEDI', 7], ['ALTI', 6], ['DORT', 4], ['BIN', 1000],
  ['YUZ', 100], ['BIR', 1], ['IKI', 2], ['UC', 3], ['BES', 5], ['ON', 10],
];

/** Yalnız harflerden oluşan sayı sözünü çözer ("IKIBINOTUZ" -> 2030); anlaşılmayan harf varsa null. */
export function sozSayi(harfler) {
  let i = 0;
  let toplam = 0;
  let grup = 0;
  let bulundu = false;
  while (i < harfler.length) {
    let es = null;
    for (const k of SAYI_SOZ) if (harfler.startsWith(k[0], i) && (!es || k[0].length > es[0].length)) es = k;
    if (!es) return null;
    i += es[0].length;
    bulundu = true;
    const v = es[1];
    if (v === 100) grup = (grup === 0 ? 1 : grup) * 100;
    else if (v === 1000 || v === 1e6) { toplam += (grup === 0 ? 1 : grup) * v; grup = 0; }
    else grup += v;
  }
  return bulundu ? toplam + grup : null;
}

/** Satırdaki yazıyla tutarı kuruş olarak çözer; "LİRA" geçmiyorsa ya da çözülemiyorsa null. */
export function yaziylaTutar(satir) {
  const h = sade(satir).replace(/[^A-Z]/g, '');
  const lira = h.indexOf('LIRA');
  if (lira < 0) return null;
  let once = h.slice(0, lira).replace(/TURK$/, '').replace(/^.*?YALNIZ/, '');
  if (once.endsWith('TURK')) once = once.slice(0, -4);
  if (!once) return null;
  const tl = sozSayi(once);
  if (tl == null) return null;
  let kurus = 0;
  const sonra = h.slice(lira + 4).replace(/^SI/, '').replace(/^DIR/, '');
  const k = sonra.indexOf('KURUS');
  if (k > 0) {
    const ks = sozSayi(sonra.slice(0, k));
    if (ks != null && ks < 100) kurus = ks;
  }
  return tl * 100 + kurus;
}

// ---- Yazı tanıma yanılgılarının düzeltilmesi ----

const ORAN_DEGERLERI = '(?:1|8|10|18|20)';

/**
 * Tesseract'ın fişlerde sık yaptığı hataları düzeltir: kenar çizgisi "|", "%" yerine "$", "§", "8" ya da "s",
 * rakam içinde O, l, I, S, B harfleri.
 */
export function ocrDuzelt(satir) {
  let s = satir.replace(/^[\s|“”"'`_—–~]+/, '').replace(/[\s|“”"'`_—–~]+$/, '');
  // Satır başında yalnız kalmış tek harf (kenar gölgesi): "I  MİGROS" -> "MİGROS"
  s = s.replace(/^[A-Za-zİı]\s{2,}(?=\S{3,})/, '');
  // Yüzde işareti: "$20", "§20" -> "%20"; kalem satırında "s1 *50,00" -> "%1 *50,00"
  s = s.replace(new RegExp('[$§]\\s?(' + ORAN_DEGERLERI + ')(?![\\d])', 'g'), '%$1');
  s = s.replace(new RegExp('\\s[sS](' + ORAN_DEGERLERI + ')(?=\\s+\\*)', 'g'), ' %$1');
  // "KDV 820.00   250.00 TL": oranın % işareti 8 okunmuş (satırda başka tutar varsa)
  if (/KDV/i.test(s)) {
    const yeni = s.replace(new RegExp('(KDV\\s*)8(' + ORAN_DEGERLERI + ')([.,]00)(?=\\s+\\S*\\d)', 'i'), '$1%$2$3');
    if (yeni !== s && tutarlar(yeni).length >= 1) s = yeni;
  }
  // Rakam içindeki harfler: "125O,40" -> "1250,40", "1.2S0,00" -> "1.250,00"
  s = s.replace(/[*]?[\dOolIS|B][\dOolIS|B.,]*[.,][\dOolIS|B]{2}(?![\p{L}\d])/gu, (t) => {
    const rakam = (t.match(/\d/g) || []).length;
    if (rakam < 2) return t;
    return t.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/S/g, '5').replace(/B/g, '8');
  });
  return s;
}

// ---- Ana çözümleme ----

/**
 * Satırlardan alanları çıkarır.
 * Dönüş: { firma, tarih, saat, toplam, kdv, araToplam, kdvOrani, kalemler, kategori, odenen, yaziyla,
 *          vkn, vergiDairesi, belgeNo, belgeTuru, odeme, dosyaNo, birim, toplamOdemeden }
 */
export function coz(satirlar) {
  const sat = satirlar.map((s) => ocrDuzelt(s.trim())).filter(Boolean);
  const sd = sat.map(anahtar);
  const n = sat.length;
  const buyuk = sat.map((s) => s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase());

  // Tarih ve saat: "TARİH" geçen satır öncelikli
  let tarih = null;
  let saat = null;
  const adaylar = [];
  for (let i = 0; i < n; i++) {
    const m = TARIH.exec(sat[i]);
    if (!m) continue;
    const g = +m[2];
    const a = +m[3];
    let y = +m[4];
    if (y < 100) y += 2000;
    if (g >= 1 && g <= 31 && a >= 1 && a <= 12 && y >= 2000 && y <= 2100) {
      adaylar.push({ i, t: `${ikiHane(g)}.${ikiHane(a)}.${y}`, oncelik: /TARIH/.test(sd[i]) ? 0 : 1 });
    }
  }
  adaylar.sort((p, q) => p.oncelik - q.oncelik || p.i - q.i);
  if (adaylar.length) {
    tarih = adaylar[0].t;
    const satir = sat[adaylar[0].i].replace(TARIH_G, (m, p) => p + ' ');
    const s = SAAT.exec(satir);
    if (s && +s[2] < 24 && +s[3] < 60) saat = `${ikiHane(+s[2])}:${s[3]}`;
  }
  if (!saat) {
    for (let i = 0; i < n && !saat; i++) {
      if (!/SAAT/.test(sd[i])) continue;
      const s = SAAT.exec(sat[i].replace(TARIH_G, (m, p) => p + ' '));
      if (s && +s[2] < 24 && +s[3] < 60) saat = `${ikiHane(+s[2])}:${s[3]}`;
    }
  }

  // Firma: üstteki anlamlı satırlardan şirket sözcüğü geçen, yoksa büyük harfle yazılmış ilki
  const uygun = (i) => {
    const s = sat[i];
    const harf = [...s].filter((c) => /\p{L}/u.test(c)).length;
    const rakam = [...s].filter((c) => c >= '0' && c <= '9').length;
    return harf >= 3 && rakam <= harf / 2 && !BASLIK_DISI.some((k) => sd[i].includes(k)) && !ADRES.test(sd[i]);
  };
  const aday = [];
  for (let i = 0; i < Math.min(12, n); i++) if (uygun(i)) aday.push(i);
  const buyukHarfli = (i) => {
    const h = [...sat[i]].filter((c) => /\p{L}/u.test(c));
    return h.length >= 5 && h.filter((c) => c === c.toUpperCase()).length >= h.length * 0.7;
  };
  let firmaSatiri = aday.find((i) => SIRKET.test(sd[i]));
  if (firmaSatiri === undefined) firmaSatiri = aday.find(buyukHarfli);
  if (firmaSatiri === undefined) firmaSatiri = aday.length ? aday[0] : -1;
  let firma = firmaSatiri >= 0 ? sat[firmaSatiri] : '';
  if (firmaSatiri >= 0 && firmaSatiri + 1 < n && uygun(firmaSatiri + 1) && SIRKET_DEVAM.test(sd[firmaSatiri + 1]) &&
      buyukHarfli(firmaSatiri + 1) && !SIRKET_DEVAM.test(sd[firmaSatiri].split(/\s+/).slice(-1)[0] || '')) {
    firma += ' ' + sat[firmaSatiri + 1];
  }
  firma = firma.replace(/[!|]/g, 'I').replace(/\s{2,}/g, ' ').replace(/[\s,:;-]+$/, '').trim();

  // Toplam: "GENEL TOPLAM", "ÖDENECEK", "VERGİLER DAHİL" esas; e-Arşiv'deki düz TOPLAM ve MATRAH ara toplamdır
  const GENEL = /\b(GENEL ?TOPLAM|ODENECEK|VERGILER DAHIL|KDV DAHIL)\b/;
  const ARA = /\b(ARA ?TOPLAM|ARATOP|MATRAH|MAL HIZMET TOPLAM|KDV HARIC)\b/;
  let toplam = null;
  let araToplam = null;
  let toplamSatiri = -1;
  let genelVar = false;
  let toplamOdemeden = false;
  for (let i = 0; i < n; i++) {
    const s = sd[i];
    const genel = GENEL.test(s);
    const ara = !genel && ARA.test(s);
    const top = !genel && !ara && /\b(TOPLAM|TOP)\b/.test(s) && !/KDV|ADET|MIKTAR|ISKONTO|INDIRIM/.test(s);
    if (!genel && !ara && !top) continue;
    const t = tutarBul(sat[i]) ?? yalnizTutar(sat[i + 1]);
    if (t == null) continue;
    if (toplamSatiri < 0) toplamSatiri = i;
    if (ara) { araToplam = t; continue; }
    if (genel) {
      if (!genelVar && toplam != null && araToplam == null) araToplam = toplam;
      toplam = t;
      genelVar = true;
    } else if (!genelVar) {
      toplam = t;
    }
  }
  if (toplam == null) {
    for (let i = 0; i < n; i++) {
      if (/\b(NAKIT|KREDI|KART|TUTAR|TUTARI)\b/.test(sd[i])) {
        const t = tutarBul(sat[i]);
        if (t != null) { toplam = Math.max(toplam ?? 0, t); toplamOdemeden = true; }
      }
    }
  }

  // KDV
  let kdv = null;
  let ilkKdvSatiri = -1;
  const oranliKdv = [];
  for (let i = 0; i < n; i++) {
    const s = sd[i];
    if (!/KDV/.test(s) || /DAHIL|HARIC/.test(s)) continue;
    const t = tutarBul(sat[i]) ?? yalnizTutar(sat[i + 1]);
    if (t == null) continue;
    if (ilkKdvSatiri < 0 && (toplamSatiri < 0 || i >= toplamSatiri - 3)) ilkKdvSatiri = i;
    if (/TOP ?KDV|TOPLAM ?KDV|KDV ?TOPLAM/.test(s)) { kdv = t; break; }
    if (t !== toplam) oranliKdv.push(t);
  }
  if (kdv == null && oranliKdv.length) kdv = oranliKdv.reduce((a, b) => a + b, 0);
  const oranlar = [...new Set(sd.filter((s) => /KDV/.test(s))
    .map((s) => { const m = ORAN.exec(s); return m ? +m[1] : null; })
    .filter((o) => o != null && GECERLI_ORANLAR.includes(o)))];
  const kdvOrani = oranlar.length === 1 ? oranlar[0] : null;

  // Kalemler: toplamdan (ya da KDV özetinden) önceki, tutarlı ve yıldızlı, oranlı ya da fatura düzenindeki satırlar
  const bitis = [toplamSatiri, ilkKdvSatiri].filter((i) => i >= 0).reduce((a, b) => Math.min(a, b), n);
  let baslik = -1;
  for (let i = 0; i < bitis; i++) if (/\b(ACIKLAMA|URUN|HIZMET ADI|MAL HIZMET)\b/.test(sd[i])) { baslik = i; break; }
  const TL_SONU = /\d[,.]\d{2}\s*(TL|TRY)\s*$/;
  let kalemler = [];
  for (let i = 0; i < bitis; i++) {
    const s = sat[i];
    const d = sd[i];
    if (KALEM_DISI.test(d) || MIKTAR.test(d)) continue;
    const t = tutarBul(s);
    if (t == null) continue;
    const om = ORAN.exec(s);
    const oran = om ? +om[1] : null;
    const yildizli = s.includes('*');
    const faturaKalemi = baslik >= 0 && baslik < i && TL_SONU.test(d);
    if (!yildizli && oran == null && !faturaKalemi) continue;
    const indirim = /\b(INDIRIM|ISKONTO)\b/.test(d);
    let ad = s.replace(ORAN_ONDALIK_G, ' ');
    ad = ad.replace(/(\*)?\s?(\d{1,3}(?:\.\d{3})+|\d+)\s?[,.]\s?(\d{2})(?![\d.,])/g, ' ').replace(/\*/g, ' ')
      .replace(/\b(TL|TRY)\b|₺/g, ' ').replace(/\s+/g, ' ').trim().replace(/[-:]+$/, '').trim() || 'Kalem';
    kalemler.push({
      ad,
      tutar: indirim ? -t : t,
      kdvOrani: oran != null && GECERLI_ORANLAR.includes(oran) ? oran : null,
      masraf: !KISISEL.test(d),
    });
  }
  // Fatura kalemleri KDV hariç yazılır: toplamları KDV hariç tutara eşitse KDV dahile çevrilir
  if (toplam != null && kdv != null && kalemler.length) {
    const kdvsiz = toplam - kdv;
    const ks = kalemler.reduce((a, k) => a + k.tutar, 0);
    if (kdvsiz > 0 && Math.abs(ks - kdvsiz) <= 100 && ks !== toplam) {
      const carpan = toplam / kdvsiz;
      kalemler = kalemler.map((k) => ({ ...k, tutar: Math.round(k.tutar * carpan), kdvOrani: k.kdvOrani ?? kdvOrani }));
      // Yuvarlama farkı tek kalemde kapatılır
      const fark = toplam - kalemler.reduce((a, k) => a + k.tutar, 0);
      if (fark && Math.abs(fark) <= kalemler.length) kalemler[kalemler.length - 1].tutar += fark;
    }
  }

  // Ödenen tutar (kart, nakit): toplamı bağımsız doğrular
  const odemeler = [];
  let paraUstu = 0;
  let odeme = null;
  for (let i = 0; i < n; i++) {
    const s = sd[i];
    if (/PARA ?USTU/.test(s)) { paraUstu += tutarBul(sat[i]) ?? 0; continue; }
    if (/KARTLI|KREDI KARTI|BANKA KARTI|KARTTAN/.test(s)) odeme = odeme || 'Kart';
    else if (/\bNAKIT\b/.test(s)) odeme = odeme || 'Nakit';
    if (/KARTTAN CEKILEN|CEKILEN TUTAR|KREDI KARTI|BANKA KARTI|\bNAKIT\b|\bODENEN\b|TAHSIL EDILEN/.test(s)) {
      const t = tutarBul(sat[i]);
      if (t != null) odemeler.push(t);
    }
  }
  let odenen = null;
  if (odemeler.length) {
    const toplamOdeme = odemeler.reduce((a, b) => a + b, 0) - paraUstu;
    if (toplam != null && odemeler.includes(toplam)) odenen = toplam;
    else if (toplam != null && toplamOdeme === toplam) odenen = toplamOdeme;
    else odenen = Math.max(...odemeler);
  }

  // Yazıyla tutar
  let yaziyla = null;
  for (let i = 0; i < n && yaziyla == null; i++) if (/LIRA/.test(sd[i])) yaziyla = yaziylaTutar(sat[i]);

  // Vergi numarası ve vergi dairesi
  let vkn = null;
  let vergiDairesi = null;
  for (let i = 0; i < n && !vkn; i++) {
    const vd = /([A-Za-zÇĞİÖŞÜçğıöşü][A-Za-zÇĞİÖŞÜçğıöşü .]{1,30}?)\s*V\.?\s?D\.?\s*[:.]?\s*(\d{10,11})(?!\d)/.exec(sat[i]);
    if (vd) { vergiDairesi = unvanYaz(vd[1].replace(/\b(VERGI|VERGİ)\b/gi, '').trim()); vkn = vd[2]; break; }
    const m = /\b(?:VKN|VERGI ?(?:NO|NUMARASI)|TCKN|TC ?KIMLIK ?NO)\s*[:.]?\s*(\d{10,11})(?!\d)/.exec(sd[i].replace(/\./g, ''));
    if (m) vkn = m[1];
  }
  if (!vergiDairesi) {
    for (let i = 0; i < n; i++) {
      // "BEŞİKTAŞ VERGİ DAİRESİ" ya da "VERGİ DAİRESİ: BEŞİKTAŞ"
      let m = /([A-ZÇĞİÖŞÜ]{3,}(?: [A-ZÇĞİÖŞÜ]{3,})?)\s+VERGİ DAİRESİ/.exec(buyuk[i]);
      if (m && !/^(VKN|TCKN|NO)$/.test(m[1])) { vergiDairesi = unvanYaz(m[1]); break; }
      m = /VERGİ DAİRESİ\s*[:.]\s*([A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ ]{2,30})/.exec(buyuk[i]);
      if (m) {
        const ad = m[1].replace(/\s+(VKN|VERGİ|NO|TCKN)\b.*$/, '').trim();
        if (ad && !/^(VKN|TCKN|NO)$/.test(ad)) { vergiDairesi = unvanYaz(ad); break; }
      }
    }
  }

  // Belge türü ve numarası
  const tum = sd.join(' ');
  let belgeTuru = 'Fiş';
  if (/ARSIV/.test(tum) && /FATURA/.test(tum)) belgeTuru = 'e-Arşiv Fatura';
  else if (/E-?FATURA/.test(tum)) belgeTuru = 'e-Fatura';
  else if (/SERBEST MESLEK MAKBUZU/.test(tum)) belgeTuru = 'Serbest meslek makbuzu';
  else if (/GIDER PUSULASI/.test(tum)) belgeTuru = 'Gider pusulası';
  else if (/\bFATURA\b/.test(tum)) belgeTuru = 'Fatura';
  else if (/MAKBUZ/.test(tum)) belgeTuru = 'Makbuz';
  let belgeNo = null;
  for (let i = 0; i < n && !belgeNo; i++) {
    const g = /\b([A-Z0-9]{3}20\d{2}\d{9})\b/.exec(buyuk[i].replace(/\s+/g, ' '));
    if (g && /FATURA|BELGE|NO/.test(sd[i])) belgeNo = g[1];
  }
  if (!belgeNo) {
    let fisNo = null;
    let zNo = null;
    for (let i = 0; i < n; i++) {
      const f = /\bFIS ?NO\s*[:.]?\s*(\d{1,8})\b/.exec(sd[i]);
      if (f && !fisNo) fisNo = f[1];
      const z = /\bZ ?NO\s*[:.]?\s*(\d{1,8})\b/.exec(sd[i]);
      if (z && !zNo) zNo = z[1];
      const fn = /\b(?:FATURA|BELGE|MAKBUZ) ?NO\s*[:.]?\s*([A-Z0-9][A-Z0-9-/]{2,24})\b/.exec(buyuk[i]);
      if (fn && !belgeNo && /\d/.test(fn[1])) belgeNo = fn[1];
    }
    if (!belgeNo && (fisNo || zNo)) belgeNo = [zNo ? `Z ${zNo}` : null, fisNo ? `Fiş ${fisNo}` : null].filter(Boolean).join(' / ');
  }

  // İcra ve dava masrafları: dosya numarası ve birim
  let dosyaNo = null;
  for (let i = 0; i < n && !dosyaNo; i++) {
    const m = /\b(?:DOSYA|ESAS|E\.)\s*(?:NO|NUMARASI)?\s*[:.]?\s*(\d{4})\s?\/\s?(\d{1,7})\b/.exec(sd[i]);
    if (m) dosyaNo = `${m[1]}/${m[2]}`;
  }
  let birim = null;
  const birimler = [];
  for (let i = 0; i < n; i++) {
    if (/\b(ICRA (MUDURLUGU|DAIRESI)|MAHKEMESI|ADLIYESI|NOTERLIGI|CUMHURIYET BASSAVCILIGI)\b/.test(sd[i]) && !SIRKET_DEVAM.test(sd[i])) {
      birimler.push(sat[i].replace(/\s*\/\s*/g, ' / ').replace(/(\d)\.\s?(?=\p{L})/u, '$1. '));
    }
  }
  if (birimler.length) birim = birimler.slice(0, 2).reverse().map(unvanYaz).join(', ');

  // Kategori: önce firma adına, sonra bütün fişe
  const ust = firmaSatiri >= 0 ? sd.slice(firmaSatiri, firmaSatiri + 2).join(' ') : '';
  const kat = KATEGORI_IPUCU.find(([, r]) => r.test(ust)) || KATEGORI_IPUCU.find(([, r]) => r.test(tum));

  return {
    firma, tarih, saat, toplam, kdv, araToplam, kdvOrani, kalemler,
    kategori: kat ? kat[0] : 'Diğer',
    odenen, yaziyla, vkn, vergiDairesi, belgeNo, belgeTuru, odeme, dosyaNo, birim, toplamOdemeden,
  };
}

// ---- Doğrulama ----

/**
 * Fişteki sayıların birbirini bağımsız olarak doğrulayıp doğrulamadığı.
 * Girdi: toplam, kdv, araToplam, kdvOrani, kalemler, odenen, yaziyla alanları olan nesne (okuma ya da fiş).
 * Dönüş: [{ ad, tutuyor, aciklama }]
 */
export function dogrulamalar(o) {
  const t = o.toplam;
  const l = [];
  if (t == null) return l;
  const tl = (k) => (k == null ? '?' : paraYaz(k));
  if (o.kdv != null && o.araToplam != null) {
    l.push({ ad: 'Ara toplam ile KDV toplanınca fiş toplamı çıkıyor', tutuyor: Math.abs(o.araToplam + o.kdv - t) <= 1,
      aciklama: `${tl(o.araToplam)} + ${tl(o.kdv)} = ${tl(o.araToplam + o.kdv)}` });
  }
  if (o.kdv != null && o.kdvOrani) {
    const b = orandanKdv(t, o.kdvOrani);
    l.push({ ad: `KDV, fişteki %${o.kdvOrani} oranla tutuyor`, tutuyor: Math.abs(b - o.kdv) <= 2,
      aciklama: `beklenen ${tl(b)}, okunan ${tl(o.kdv)}` });
  }
  if (o.yaziyla != null) {
    l.push({ ad: 'Yazıyla yazılan tutar aynı', tutuyor: o.yaziyla === t, aciklama: `yazıyla ${tl(o.yaziyla)}` });
  }
  if (o.odenen != null && !o.toplamOdemeden) {
    l.push({ ad: 'Ödenen (kart, nakit) tutar aynı', tutuyor: o.odenen === t, aciklama: `ödenen ${tl(o.odenen)}` });
  }
  const kal = o.kalemler || [];
  if (kal.length) {
    const k = kal.reduce((a, x) => a + x.tutar, 0);
    const net = o.kdv != null && Math.abs(k - (t - o.kdv)) <= 100;
    l.push({ ad: 'Kalemlerin toplamı tutuyor', tutuyor: Math.abs(k - t) <= 100 || net, aciklama: `kalemler ${tl(k)}` });
    const oranli = kal.filter((x) => x.kdvOrani != null);
    if (o.kdv != null && !o.kdvOrani && oranli.length && oranli.length === kal.length) {
      const h = Math.round(oranli.reduce((a, x) => a + (x.tutar * x.kdvOrani) / (100 + x.kdvOrani), 0));
      l.push({ ad: 'Kalemlerin oranlarından hesaplanan KDV tutuyor', tutuyor: Math.abs(h - o.kdv) <= Math.max(100, kal.length * 2),
        aciklama: `hesaplanan ${tl(h)}` });
    }
  }
  return l;
}

/** Güven: "yuksek" (en az iki bağımsız doğrulama tuttu, tutmayan yok), "orta", "dusuk", "yok" (toplam yok). */
export function guven(o) {
  if (o.toplam == null) return 'yok';
  const d = dogrulamalar(o);
  if (d.some((x) => !x.tutuyor)) return 'dusuk';
  const n = d.filter((x) => x.tutuyor).length;
  return n >= 2 ? 'yuksek' : n === 1 ? 'orta' : 'dusuk';
}

/** Bir okumanın kendi içinde ne kadar tutarlı olduğu; yüksek olan daha güvenilir. */
export function puan(o) {
  let p = 0;
  if (o.toplam != null) p += 3;
  if (o.tarih) p += 1;
  if (o.firma) p += 1;
  if (o.kdv != null && o.toplam != null && o.kdv >= 0 && o.kdv < o.toplam && o.kdv <= (o.toplam * 0.2) / 1.2 + 100) p += 1;
  for (const d of dogrulamalar(o)) p += d.tutuyor ? 4 : -4;
  return p;
}

const BILGI_ALANLARI = ['tarih', 'saat', 'firma', 'vkn', 'vergiDairesi', 'belgeNo', 'odeme', 'dosyaNo', 'birim', 'yaziyla', 'odenen'];

/**
 * İki ayrı okumadan güvenilir olanı seçer; seçilende eksik kalan bilgi alanlarını öbüründen tamamlar.
 * Toplam ya da KDV farklıysa ve seçilen okuma aritmetikle doğrulanmıyorsa not düşer.
 */
export function sec(a, b) {
  if (!b) return { okuma: a, not: '' };
  if (!a) return { okuma: b, not: '' };
  const en = puan(b) > puan(a) ? b : a;
  const diger = en === a ? b : a;
  const okuma = { ...en };
  for (const k of BILGI_ALANLARI) if (okuma[k] == null || okuma[k] === '') okuma[k] = diger[k];
  // Öbür okumadan gelen yazıyla ya da ödenen tutar seçileni bozuyorsa alma
  if (guven(okuma) === 'dusuk' && guven(en) !== 'dusuk') { okuma.yaziyla = en.yaziyla; okuma.odenen = en.odenen; }
  const notlar = [];
  if (guven(okuma) !== 'yuksek') {
    const tl = (k) => (k / 100).toFixed(2).replace('.', ',') + ' TL';
    if (a.toplam != null && b.toplam != null && a.toplam !== b.toplam) {
      notlar.push(`İki okumada farklı toplam çıktı (${tl(en.toplam)} seçildi, öbürü ${tl(diger.toplam)})`);
    }
    if (a.kdv != null && b.kdv != null && a.kdv !== b.kdv) {
      notlar.push(`İki okumada farklı KDV çıktı (${tl(en.kdv)} seçildi, öbürü ${tl(diger.kdv)})`);
    }
  }
  return { okuma, not: notlar.join('; ') };
}
