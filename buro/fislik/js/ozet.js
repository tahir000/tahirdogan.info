// Muhasebeciye gidecek belgeler: fiş sayfaları (A4, fiş gerçek boyutta), masraf özeti (yatay A4), dosya adları.

import { PdfBelge, A4, A4_YATAY, MM, kirp, sar, genislik } from './pdf.js';
import { paraYaz, paraTl } from './metin.js';
import { masrafTutari, masrafKdv, matrah, kdvDokumu, kismi, uyarilar, kontrolGerekli } from './fis.js';

const KENAR = 34;
const FIS_GENISLIGI = 80 * MM; // termal fişlerin yaygın genişliği

/** Ayrı PDF'in adı: "03 24.11.2026 ADALET TEŞKİLATINI 2.030,00 TL". No özetteki ile aynı. */
export function dosyaAdi(no, f) {
  // Dosya adında yasak karakterler atılır; "A.Ş." gibi noktalar korunur (sondaki nokta hariç)
  let firma = (f.firma || '').replace(/[\\/:*?"<>|!,;]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
  if (firma.length > 32) firma = firma.slice(0, 32).replace(/\s+\S*$/, '') || firma.slice(0, 32);
  return [String(no).padStart(2, '0'), f.tarih, firma || null, f.toplam != null ? paraTl(f.toplam) : null].filter(Boolean).join(' ');
}

/** Fişin kısa künyesi (birden çok fişli sayfalarda görüntünün altına). */
export function kunye(no, f) {
  let s = `No ${no}`;
  if (f.tarih) s += ` · ${f.tarih}`;
  if (f.toplam != null) s += ` · ${paraTl(f.toplam)}`;
  if (f.masrafDisi) s += ' · masraf dışı';
  else if (kismi(f)) s += ` · masraf ${paraTl(masrafTutari(f))}`;
  return s;
}

const oranYaz = (o) => (o == null ? '?' : `%${o}`);

/** Belge türü ve numarası tek yazı ("Fiş Fiş 0042" gibi tekrar olmadan). */
export function belgeYazisi(f, kisa = false) {
  const tur = kisa && f.belgeTuru === 'e-Arşiv Fatura' ? 'e-Arşiv' : f.belgeTuru;
  if (f.belgeNo && /^(Fiş|Z )/.test(f.belgeNo)) return f.belgeNo;
  return [tur, f.belgeNo].filter(Boolean).join(' ');
}

/** Fişin başlık satırları (her fişe bir sayfa düzeninde görüntünün üstüne). */
function basliklar(no, f, bugun) {
  const l = [];
  const ust = [`Fiş ${String(no).padStart(2, '0')}`, f.tarih ? f.tarih + (f.saat ? ' ' + f.saat : '') : null, f.toplam != null ? paraTl(f.toplam) : null].filter(Boolean).join('   ·   ');
  l.push({ s: ust, boy: 12, kalin: true });
  if (f.firma) l.push({ s: f.firma, boy: 9 });
  const belge = belgeYazisi(f);
  const vergi = [f.vergiDairesi ? f.vergiDairesi + ' V.D.' : null, f.vkn ? 'VKN ' + f.vkn : null].filter(Boolean).join(' ');
  const satir2 = [belge || null, vergi || null].filter(Boolean).join('   ·   ');
  if (satir2) l.push({ s: satir2, boy: 8.5, renk: 'gri' });
  if (!f.masrafDisi && f.toplam != null) {
    const d = kdvDokumu(f);
    const k = d.map((x) => `KDV ${oranYaz(x.oran)}: ${paraYaz(x.kdv)} TL (matrah ${paraYaz(x.matrah)} TL)`).join('   ·   ');
    if (k) l.push({ s: k, boy: 8.5, renk: 'gri' });
  }
  const dosya = [f.dosyaNo ? 'Dosya ' + f.dosyaNo : null, f.birim].filter(Boolean).join('   ·   ');
  if (dosya) l.push({ s: dosya, boy: 8.5, renk: 'gri' });
  if (f.masrafDisi) l.push({ s: 'Bu belgenin tamamı masraf dışı bırakıldı', boy: 8.5, kalin: true });
  else if (kismi(f)) {
    const cikan = f.kalemler.filter((x) => !x.masraf).map((x) => `${x.ad} ${paraYaz(x.tutar)}`).join(', ');
    l.push({ s: `Masraf sayılan: ${paraTl(masrafTutari(f))} (çıkarılan: ${cikan})`, boy: 8.5, kalin: true });
  }
  if (f.not) l.push({ s: 'Not: ' + f.not, boy: 8.5 });
  if (kontrolGerekli(f, bugun)) l.push({ s: 'Değerler kontrol edilmedi: ' + uyarilar(f, bugun)[0], boy: 8.5, kalin: true, renk: 'turuncu' });
  return l;
}

function altbilgi(s, sol, sag) {
  s.cizgi(KENAR, s.h - 30, s.g - KENAR, s.h - 30);
  s.yazi(KENAR, s.h - 19, sol, 7, { renk: 'gri' });
  s.yazi(s.g - KENAR, s.h - 19, sag, 7, { renk: 'gri', hiza: 'sag' });
}

/** Fiş görüntüsünün sayfadaki boyutu: fiş gerçek boyutta (80 mm), belge (A4 fatura gibi) sayfaya sığdırılır. */
function gorselBoyut(bilgi, enGenis, enYuksek, genislikMm = null) {
  const oran = bilgi.genislik / bilgi.yukseklik;
  // Gerçek genişlik yazı boyundan tahmin edildiyse o, yoksa dar ve uzun görüntü fiş (80 mm), geniş olan belge sayılır
  let g = genislikMm ? Math.min(genislikMm * MM, enGenis) : oran > 0.62 ? enGenis : Math.min(FIS_GENISLIGI, enGenis);
  let h = g / oran;
  if (h > enYuksek) { h = enYuksek; g = h * oran; }
  return { g, h };
}

/**
 * Fiş sayfalarını belgeye ekler.
 * kayitlar: [{ no, fis, jpeg }]; duzen: 'tek' (her fişe bir sayfa, başlıklı) | 'sik' (sayfaya birden çok fiş)
 */
export function fisSayfalari(belge, kayitlar, { duzen = 'tek', bugun, hazirlanma }) {
  if (duzen === 'tek') {
    for (const k of kayitlar) {
      const s = belge.sayfa(A4);
      let y = KENAR + 14;
      for (const b of basliklar(k.no, k.fis, bugun)) {
        for (const satir of sar(b.s, b.boy, s.g - 2 * KENAR, b.kalin)) {
          s.yazi(KENAR, y, satir, b.boy, { kalin: b.kalin, renk: b.renk || 'murekkep' });
          y += b.boy + 4;
        }
        if (b.boy >= 12) y += 2;
      }
      y += 4;
      s.cizgi(KENAR, y, s.g - KENAR, y);
      y += 14;
      const no = belge.resimEkle(k.jpeg);
      const bilgi = belge.resimVerisi[no].bilgi;
      const { g, h } = gorselBoyut(bilgi, s.g - 2 * KENAR, s.h - y - 44, k.fis.genislikMm);
      const x = (s.g - g) / 2;
      s.resim(no, x, y, g, h);
      s.kutu(x, y, g, h, { cizgi: 'acikGri', kalinlik: 0.5 });
      altbilgi(s, `Fişlik · ${hazirlanma} tarihinde hazırlandı`, kunye(k.no, k.fis));
    }
    return;
  }
  // Sayfaya birden çok fiş: iki sütun, fiş gerçek genişlikte, kısa sütuna eklenir
  const sutunG = (A4.g - 2 * KENAR - 14) / 2;
  const alt = 12;
  let s = null;
  let dip = [0, 0];
  const yeni = () => { s = belge.sayfa(A4); dip = [KENAR, KENAR]; altbilgi(s, `Fişlik · ${hazirlanma} tarihinde hazırlandı`, `Sayfa ${belge.sayfalar.length}`); };
  const sinir = A4.h - 40;
  for (const k of kayitlar) {
    const no = belge.resimEkle(k.jpeg);
    const bilgi = belge.resimVerisi[no].bilgi;
    const genis = k.fis.genislikMm ? k.fis.genislikMm > 120 : bilgi.genislik / bilgi.yukseklik > 0.62;
    const { g, h } = gorselBoyut(bilgi, genis ? A4.g - 2 * KENAR : sutunG, sinir - KENAR - alt, k.fis.genislikMm);
    if (!s) yeni();
    if (genis) {
      let ust = Math.max(dip[0], dip[1]);
      if (ust + h + alt > sinir) { yeni(); ust = KENAR; }
      const x = (A4.g - g) / 2;
      s.resim(no, x, ust, g, h); s.kutu(x, ust, g, h, { cizgi: 'acikGri' });
      s.yazi(x, ust + h + 9, kunye(k.no, k.fis), 7.5, { renk: 'gri' });
      dip = [ust + h + alt + 14, ust + h + alt + 14];
      continue;
    }
    let sut = dip[0] <= dip[1] ? 0 : 1;
    if (dip[sut] + h + alt > sinir) {
      if (dip[1 - sut] + h + alt <= sinir) sut = 1 - sut; else { yeni(); sut = 0; }
    }
    const x = KENAR + sut * (sutunG + 14) + (sutunG - g) / 2;
    s.resim(no, x, dip[sut], g, h); s.kutu(x, dip[sut], g, h, { cizgi: 'acikGri' });
    s.yazi(x, dip[sut] + h + 9, kunye(k.no, k.fis), 7.5, { renk: 'gri' });
    dip[sut] += h + alt + 14;
  }
}

/** KDV oranlarına göre toplam döküm: [{ oran, matrah, kdv, toplam }] */
export function kdvOzeti(fisler) {
  const m = new Map();
  for (const f of fisler) {
    for (const d of kdvDokumu(f)) {
      if (!d.toplam && !d.kdv) continue;
      const k = d.oran == null ? 'bilinmiyor' : d.oran;
      const v = m.get(k) || { oran: d.oran, matrah: 0, kdv: 0, toplam: 0 };
      v.matrah += d.matrah; v.kdv += d.kdv; v.toplam += d.toplam;
      m.set(k, v);
    }
  }
  return [...m.values()].sort((a, b) => (a.oran ?? 99) - (b.oran ?? 99));
}

/** Masraf özeti sayfalarını (yatay A4) belgeye ekler. satirlar: [{ no, fis }] */
export function ozetSayfalari(belge, satirlar, { bugun, hazirlanma }) {
  const fisler = satirlar.map((x) => x.fis);
  const toplam = fisler.reduce((a, f) => a + masrafTutari(f), 0);
  const kdv = fisler.reduce((a, f) => a + masrafKdv(f), 0);
  const belgeToplami = fisler.reduce((a, f) => a + (f.toplam ?? 0), 0);
  const tarihler = fisler.map((f) => f.tarih).filter(Boolean).sort((a, b) => a.split('.').reverse().join('').localeCompare(b.split('.').reverse().join('')));
  const kontrolsuz = fisler.filter((f) => kontrolGerekli(f, bugun)).length;
  const okunamayan = fisler.filter((f) => f.toplam == null).length;
  const G = A4_YATAY.g;
  const SAG = G - KENAR;
  let s = belge.sayfa(A4_YATAY);
  let sayfaNo = 1;
  let y = KENAR + 20;

  s.yazi(KENAR, y, 'Masraf Özeti', 20, { kalin: true });
  y += 17;
  const aralik = tarihler.length ? ` · ${tarihler[0]} ile ${tarihler[tarihler.length - 1]} arası` : '';
  s.yazi(KENAR, y, `${fisler.length} belge${aralik} · ${hazirlanma} tarihinde hazırlandı`, 9, { renk: 'gri' });
  y += 30;

  const buyuk = (x, etiket, deger) => { s.yazi(x, y, etiket, 8, { renk: 'gri' }); s.yazi(x, y + 19, deger, 16, { kalin: true }); };
  buyuk(KENAR, 'Masraf toplamı (KDV dahil)', paraTl(toplam));
  buyuk(KENAR + 200, 'Matrah (KDV hariç)', paraTl(toplam - kdv));
  buyuk(KENAR + 380, 'KDV', paraTl(kdv));
  buyuk(KENAR + 530, 'Belge sayısı', String(fisler.length));
  y += 42;
  const notlar = [];
  if (belgeToplami !== toplam) notlar.push(`Belgelerin toplamı ${paraTl(belgeToplami)}; ${paraTl(belgeToplami - toplam)} masraf dışı bırakıldı (aşağıda belge belge).`);
  if (kontrolsuz) notlar.push(`${kontrolsuz} belgenin değerleri bağımsız olarak doğrulanamadı ve kontrol edilmedi; aşağıda turuncu işaretli.`);
  if (okunamayan) notlar.push(`${okunamayan} belgenin tutarı okunamadı; toplamlara eklenmedi, belge görüntüsüne bakınız.`);
  for (const n of notlar) { s.yazi(KENAR, y, n, 8, { renk: 'gri' }); y += 12; }
  y += 12;

  // KDV dökümü ve kategoriler yan yana
  const tabloBasla = y;
  s.yazi(KENAR, y, 'KDV oranına göre', 11, { kalin: true });
  y += 16;
  const kx = [KENAR, KENAR + 150, KENAR + 240, KENAR + 330];
  s.yazi(kx[0], y, 'KDV oranı', 7.5, { renk: 'gri' });
  s.yazi(kx[1], y, 'Matrah', 7.5, { renk: 'gri', hiza: 'sag' });
  s.yazi(kx[2], y, 'KDV', 7.5, { renk: 'gri', hiza: 'sag' });
  s.yazi(kx[3], y, 'Toplam', 7.5, { renk: 'gri', hiza: 'sag' });
  y += 5; s.cizgi(KENAR, y, kx[3], y, { renk: 'acikGri' }); y += 12;
  for (const d of kdvOzeti(fisler)) {
    s.yazi(kx[0], y, d.oran == null ? 'Oran okunamadı' : `%${d.oran}`, 8.5);
    s.yazi(kx[1], y, paraYaz(d.matrah), 8.5, { hiza: 'sag' });
    s.yazi(kx[2], y, paraYaz(d.kdv), 8.5, { hiza: 'sag' });
    s.yazi(kx[3], y, paraYaz(d.toplam), 8.5, { hiza: 'sag' });
    y += 5; s.cizgi(KENAR, y, kx[3], y); y += 11;
  }
  s.yazi(kx[0], y, 'Toplam', 8.5, { kalin: true });
  s.yazi(kx[1], y, paraYaz(toplam - kdv), 8.5, { kalin: true, hiza: 'sag' });
  s.yazi(kx[2], y, paraYaz(kdv), 8.5, { kalin: true, hiza: 'sag' });
  s.yazi(kx[3], y, paraYaz(toplam), 8.5, { kalin: true, hiza: 'sag' });
  const solBitis = y;

  y = tabloBasla;
  const cx = KENAR + 400;
  s.yazi(cx, y, 'Kategoriye göre', 11, { kalin: true });
  y += 16;
  s.yazi(cx, y, 'Kategori', 7.5, { renk: 'gri' });
  s.yazi(cx + 200, y, 'Belge', 7.5, { renk: 'gri', hiza: 'sag' });
  s.yazi(cx + 280, y, 'KDV', 7.5, { renk: 'gri', hiza: 'sag' });
  s.yazi(cx + 370, y, 'Toplam', 7.5, { renk: 'gri', hiza: 'sag' });
  y += 5; s.cizgi(cx, y, cx + 370, y, { renk: 'acikGri' }); y += 12;
  const gruplar = new Map();
  for (const f of fisler) {
    if (!masrafTutari(f)) continue;
    const v = gruplar.get(f.kategori) || { n: 0, kdv: 0, t: 0 };
    v.n++; v.kdv += masrafKdv(f); v.t += masrafTutari(f);
    gruplar.set(f.kategori, v);
  }
  for (const [kat, v] of [...gruplar.entries()].sort((a, b) => b[1].t - a[1].t)) {
    s.yazi(cx, y, kat, 8.5);
    s.yazi(cx + 200, y, String(v.n), 8.5, { hiza: 'sag' });
    s.yazi(cx + 280, y, paraYaz(v.kdv), 8.5, { hiza: 'sag' });
    s.yazi(cx + 370, y, paraYaz(v.t), 8.5, { hiza: 'sag' });
    y += 5; s.cizgi(cx, y, cx + 370, y); y += 11;
  }
  y = Math.max(y, solBitis) + 30;

  // Belge listesi
  const SUT = { no: KENAR, tarih: KENAR + 22, belge: KENAR + 76, satici: KENAR + 196, vkn: KENAR + 396, kat: KENAR + 456,
    matrah: KENAR + 600, oran: KENAR + 630, kdv: KENAR + 690, toplam: SAG };
  const baslik = () => {
    s.yazi(KENAR, y, 'Belgeler', 11, { kalin: true }); y += 16;
    s.yazi(SUT.no, y, 'No', 7.5, { renk: 'gri' });
    s.yazi(SUT.tarih, y, 'Tarih', 7.5, { renk: 'gri' });
    s.yazi(SUT.belge, y, 'Belge', 7.5, { renk: 'gri' });
    s.yazi(SUT.satici, y, 'Satıcı', 7.5, { renk: 'gri' });
    s.yazi(SUT.vkn, y, 'VKN', 7.5, { renk: 'gri' });
    s.yazi(SUT.kat, y, 'Kategori', 7.5, { renk: 'gri' });
    s.yazi(SUT.matrah, y, 'Matrah', 7.5, { renk: 'gri', hiza: 'sag' });
    s.yazi(SUT.oran, y, 'KDV %', 7.5, { renk: 'gri', hiza: 'sag' });
    s.yazi(SUT.kdv, y, 'KDV', 7.5, { renk: 'gri', hiza: 'sag' });
    s.yazi(SUT.toplam, y, 'Toplam', 7.5, { renk: 'gri', hiza: 'sag' });
    y += 5; s.cizgi(KENAR, y, SAG, y, { renk: 'acikGri' }); y += 12;
  };
  const altSinir = A4_YATAY.h - 46;
  const yeniSayfa = () => {
    altbilgi(s, 'Fişlik · masraf özeti · tutarlar belge görüntülerinden okunmuştur, asıl belge kendisidir', `Sayfa ${sayfaNo}`);
    s = belge.sayfa(A4_YATAY); sayfaNo++; y = KENAR + 12; baslik();
  };
  if (y + 60 > altSinir) yeniSayfa(); else baslik();

  for (const { no, fis: f } of satirlar) {
    const ekler = [];
    if (f.dosyaNo || f.birim) ekler.push({ s: [f.dosyaNo ? 'Dosya ' + f.dosyaNo : null, f.birim].filter(Boolean).join(' · ') });
    if (f.masrafDisi) ekler.push({ s: `Belgenin tamamı masraf dışı (belge toplamı ${paraTl(f.toplam)})` });
    else if (kismi(f)) ekler.push({ s: `Belge toplamı ${paraTl(f.toplam)}; çıkarılan: ` + f.kalemler.filter((x) => !x.masraf).map((x) => `${x.ad} ${paraYaz(x.tutar)}`).join(', ') });
    if (f.not) ekler.push({ s: 'Not: ' + f.not });
    if (kontrolGerekli(f, bugun)) ekler.push({ s: 'Kontrol edilmedi: ' + uyarilar(f, bugun)[0], kalin: true, renk: 'turuncu' });
    if (y + 14 + ekler.length * 10 > altSinir) yeniSayfa();
    const d = kdvDokumu(f);
    const oran = d.length === 1 ? oranYaz(d[0].oran) : d.length > 1 ? 'çeşitli' : '';
    s.yazi(SUT.no, y, String(no), 8);
    s.yazi(SUT.tarih, y, f.tarih || '?', 8);
    s.yazi(SUT.belge, y, kirp(belgeYazisi(f, true), 8, SUT.satici - SUT.belge - 8), 8);
    s.yazi(SUT.satici, y, kirp(f.firma || '(okunamadı)', 8, SUT.vkn - SUT.satici - 8), 8);
    s.yazi(SUT.vkn, y, f.vkn || '', 8);
    s.yazi(SUT.kat, y, kirp(f.kategori || '', 8, SUT.matrah - SUT.kat - 50), 8);
    s.yazi(SUT.matrah, y, paraYaz(matrah(f)), 8, { hiza: 'sag' });
    s.yazi(SUT.oran, y, oran, 8, { hiza: 'sag' });
    s.yazi(SUT.kdv, y, paraYaz(masrafKdv(f)), 8, { hiza: 'sag' });
    s.yazi(SUT.toplam, y, paraYaz(masrafTutari(f)), 8, { hiza: 'sag', kalin: masrafTutari(f) !== (f.toplam ?? 0) });
    for (const e of ekler) {
      y += 10;
      s.yazi(SUT.satici, y, kirp(e.s, 7, SAG - SUT.satici), 7, { kalin: !!e.kalin, renk: e.renk || 'gri' });
    }
    y += 5; s.cizgi(KENAR, y, SAG, y); y += 11;
  }
  if (y + 16 > altSinir) yeniSayfa();
  s.yazi(SUT.satici, y, 'Toplam', 8, { kalin: true });
  s.yazi(SUT.matrah, y, paraYaz(toplam - kdv), 8, { kalin: true, hiza: 'sag' });
  s.yazi(SUT.kdv, y, paraYaz(kdv), 8, { kalin: true, hiza: 'sag' });
  s.yazi(SUT.toplam, y, paraYaz(toplam), 8, { kalin: true, hiza: 'sag' });
  y += 18;
  s.yazi(KENAR, y, 'Belge görüntüleri ayrı sayfalarda; sayfa başlığındaki numara bu listedeki No ile aynıdır.', 7.5, { renk: 'gri' });
  altbilgi(s, 'Fişlik · masraf özeti · tutarlar belge görüntülerinden okunmuştur, asıl belge kendisidir', `Sayfa ${sayfaNo}`);
}

export { genislik };
