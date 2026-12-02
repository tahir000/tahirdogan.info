// Fiş modeli: masraf hesabı, KDV dökümü, uyarılar. Tutarlar kuruş (tamsayı).

import { dogrulamalar, guven, OKUYUCU_SURUM } from './okuyucu.js';
import { paraTl } from './metin.js';

/** Okuma sonucunu fişe yazar (elle düzeltmeler ve kontrol onayı sıfırlanır). */
export function okumaUygula(fis, o, not = '') {
  return {
    ...fis,
    firma: o.firma || fis.firma || '',
    tarih: o.tarih || fis.tarih || null,
    saat: o.saat || null,
    toplam: o.toplam,
    kdv: o.kdv,
    araToplam: o.araToplam,
    kdvOrani: o.kdvOrani,
    kalemler: o.kalemler || [],
    kategori: o.kategori || fis.kategori || 'Diğer',
    odenen: o.odenen,
    yaziyla: o.yaziyla,
    toplamOdemeden: !!o.toplamOdemeden,
    vkn: o.vkn,
    vergiDairesi: o.vergiDairesi,
    belgeNo: o.belgeNo,
    belgeTuru: o.belgeTuru,
    odeme: o.odeme,
    dosyaNo: o.dosyaNo,
    birim: o.birim,
    okundu: true,
    surum: OKUYUCU_SURUM,
    elle: false,
    kontrolEdildi: false,
    okumaNotu: not,
  };
}

const hepsiIsaretli = (f) => (f.kalemler || []).every((k) => k.masraf);

/** Masraf sayılan tutar (KDV dahil). */
export function masrafTutari(f) {
  if (f.masrafDisi) return 0;
  if (hepsiIsaretli(f)) return f.toplam ?? (f.kalemler || []).reduce((a, k) => a + k.tutar, 0);
  return f.kalemler.filter((k) => k.masraf).reduce((a, k) => a + k.tutar, 0);
}

/** Masraf sayılan kısmın KDV'si. */
export function masrafKdv(f) {
  if (f.masrafDisi) return 0;
  if (hepsiIsaretli(f) && f.kdv != null) return f.kdv;
  const secili = hepsiIsaretli(f) ? f.kalemler || [] : f.kalemler.filter((k) => k.masraf);
  if (!secili.length) return 0;
  let t = 0;
  for (const k of secili) {
    const oran = k.kdvOrani ?? f.kdvOrani;
    if (oran != null) t += (k.tutar * oran) / (100 + oran);
    else if (f.kdv != null && f.toplam) t += (k.tutar * f.kdv) / f.toplam;
  }
  return Math.round(t);
}

export const matrah = (f) => masrafTutari(f) - masrafKdv(f);

/** Kalemlerin bir kısmı çıkarıldıysa true. */
export const kismi = (f) => !f.masrafDisi && (f.kalemler || []).length > 0 && !hepsiIsaretli(f);

/** Masraf kısmının KDV oranına göre dökümü: [{ oran, matrah, kdv, toplam }]; oran bilinmiyorsa null. */
export function kdvDokumu(f) {
  if (f.masrafDisi) return [];
  const toplam = masrafTutari(f);
  const kdv = masrafKdv(f);
  const kal = (f.kalemler || []).filter((k) => k.masraf);
  const oranli = kal.filter((k) => (k.kdvOrani ?? f.kdvOrani) != null);
  const oranlar = new Set(oranli.map((k) => k.kdvOrani ?? f.kdvOrani));
  if (kal.length && oranli.length === kal.length && (oranlar.size > 1 || kismi(f))) {
    const kova = new Map();
    for (const k of kal) {
      const o = k.kdvOrani ?? f.kdvOrani;
      kova.set(o, (kova.get(o) || 0) + k.tutar);
    }
    const l = [...kova.entries()].sort((a, b) => a[0] - b[0]).map(([oran, t]) => {
      const k = Math.round((t * oran) / (100 + oran));
      return { oran, toplam: t, kdv: k, matrah: t - k };
    });
    // Fişte yazan KDV esas: küçük yuvarlama farkı en büyük kovada kapatılır
    const fark = kdv - l.reduce((a, x) => a + x.kdv, 0);
    if (fark && Math.abs(fark) <= 100 && l.length) {
      const b = l.reduce((m, x) => (x.toplam > m.toplam ? x : m), l[0]);
      b.kdv += fark; b.matrah -= fark;
    }
    return l;
  }
  const oran = f.kdvOrani ?? (oranlar.size === 1 ? [...oranlar][0] : null);
  return [{ oran, toplam, kdv, matrah: toplam - kdv }];
}

/** Fişin kendi içindeki doğrulamaları (toplam ve KDV elle değiştiyse yeni değerlerle). */
export const fisDogrulamalari = (f) => dogrulamalar(f);
export const fisGuveni = (f) => guven(f);

const sira = (t) => t.split('.').reverse().join('');

/** Kullanıcıya gösterilecek uyarılar. bugun: gg.aa.yyyy */
export function uyarilar(f, bugun) {
  if (!f.okundu) return [];
  const l = [];
  if (f.toplam == null) l.push('Fiş toplamı okunamadı');
  else {
    if (f.kdv == null) l.push('KDV okunamadı');
    else if (f.kdv < 0 || f.kdv >= f.toplam) l.push('KDV, fiş toplamından büyük okunmuş');
    else if (f.kdv > (f.toplam * 0.2) / 1.2 + 100) l.push("KDV, en yüksek oran olan yüzde 20'den fazla çıkıyor");
    for (const d of dogrulamalar(f)) if (!d.tutuyor) l.push(`${d.ad.replace(/ tutuyor$| aynı$| çıkıyor$/, '')}: tutmuyor (${d.aciklama})`);
    const g = guven(f);
    if (g === 'orta') l.push('Toplamı yalnız bir bağımsız bilgi doğruluyor; görüntüyle karşılaştır');
    if (g === 'dusuk' && !dogrulamalar(f).some((d) => !d.tutuyor)) l.push('Toplamı fişteki başka bir bilgi doğrulamıyor; görüntüyle karşılaştır');
  }
  if (!f.tarih) l.push('Tarih okunamadı');
  else if (bugun && sira(f.tarih) > sira(bugun)) l.push('Tarih ileri bir gün görünüyor');
  if (!f.firma) l.push('Satıcı adı okunamadı');
  if (f.okumaNotu) l.push(f.okumaNotu);
  return l;
}

/** Kullanıcının bakması gereken fiş mi? */
export const kontrolGerekli = (f, bugun) => !!f.okundu && !f.masrafDisi && !f.kontrolEdildi && uyarilar(f, bugun).length > 0;

/** Fişin kısa durum yazısı (kartlarda). */
export function durumYazisi(f, okunuyor) {
  if (okunuyor) return 'Okunuyor…';
  if (!f.okundu) return 'Sırada';
  if (f.masrafDisi) return 'Masraf dışı';
  if (f.toplam == null) return 'Tutar okunamadı';
  if (kismi(f)) return `${paraTl(masrafTutari(f))} / ${paraTl(f.toplam)}`;
  return paraTl(f.toplam);
}

export const bugunYaz = (d = new Date()) =>
  `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
