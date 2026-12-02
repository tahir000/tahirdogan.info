// Metin yardımcıları: Türkçe harfleri sadeleştirme, yazı tanıma hatalarına dayanıklı anahtar kelime eşleşmesi,
// para biçimi. Bu dosyada geriye bakan (lookbehind) düzenli ifade yok: eski iPhone Safari'leri desteklemiyor.

const HARF = (c) => c >= 'A' && c <= 'Z';
const RAKAM = (c) => c >= '0' && c <= '9';

/** Büyük harfe çevirir, Türkçe harfleri sadeleştirir (Ş->S), harf arasındaki 0 ve 1'i O ve I yapar (T0PLAM). */
export function sade(s) {
  let out = '';
  for (const ch of s) {
    switch (ch) {
      case 'ı': case 'i': case 'İ': case 'I': case 'î': case 'Î': out += 'I'; break;
      case 'ş': case 'Ş': out += 'S'; break;
      case 'ğ': case 'Ğ': out += 'G'; break;
      case 'ü': case 'Ü': case 'û': case 'Û': out += 'U'; break;
      case 'ö': case 'Ö': out += 'O'; break;
      case 'ç': case 'Ç': out += 'C'; break;
      case 'â': case 'Â': out += 'A'; break;
      default: out += ch.toUpperCase();
    }
  }
  const a = [...out];
  for (let i = 0; i < a.length; i++) {
    const c = a[i];
    if (c !== '0' && c !== '1') continue;
    const p = a[i - 1] || '';
    const n = a[i + 1] || '';
    if ((HARF(p) || HARF(n)) && !RAKAM(p) && !RAKAM(n)) a[i] = c === '0' ? 'O' : 'I';
  }
  return a.join('');
}

/** Küçük Levenshtein uzaklığı; sınırı aşınca erken çıkar. */
export function uzaklik(a, b, sinir = 3) {
  if (Math.abs(a.length - b.length) > sinir) return sinir + 1;
  let onceki = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) onceki[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const simdi = [i];
    let enAz = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(onceki[j] + 1, simdi[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      simdi.push(v);
      if (v < enAz) enAz = v;
    }
    if (enAz > sinir) return sinir + 1;
    onceki = simdi;
  }
  return onceki[b.length];
}

// Fişlerde sık geçen ve yazı tanımanın bozduğu anahtar kelimeler: bir harf hatasıyla okunanlar düzeltilir
// (TARIH ve NAKIT bilerek yok: TARIK adı ya da NAKİL hizmeti yanlışlıkla dönüşmesin)
const SOZLUK = [
  'TOPLAM', 'GENEL', 'TARIHI', 'FATURA', 'KARTTAN', 'CEKILEN', 'TUTAR', 'TUTARI', 'MUDURLUGU',
  'ADLIYESI', 'ODENECEK', 'MATRAH', 'HESAPLANAN', 'VERGILER', 'DAHIL', 'KREDI', 'ARSIV', 'DOSYA',
  'LIRASI', 'YALNIZ', 'ACIKLAMA', 'TOPKDV', 'MERSIS', 'KASIYER', 'TALIMAT', 'HIZMETI', 'ODENEN', 'TAHSIL',
  'ISKONTO', 'INDIRIM', 'KURUS',
];

/** Satırın sadeleştirilmiş halinde bir harf hatalı anahtar kelimeleri düzeltir (TOPLAN -> TOPLAM, KDY -> KDV). */
export function duzelt(sd) {
  let s = sd.replace(/K\.?\s?D\.?\s?V\.?/g, 'KDV').replace(/\bKD[YU]\b|\bKOV\b|\bXDV\b/g, 'KDV');
  return s.replace(/[A-Z]{5,}/g, (k) => {
    if (SOZLUK.includes(k)) return k;
    let enIyi = null;
    let enAz = 9;
    for (const h of SOZLUK) {
      const sinir = h.length >= 8 ? 2 : 1;
      const d = uzaklik(k, h, sinir);
      if (d <= sinir && d < enAz) { enAz = d; enIyi = h; }
    }
    return enIyi || k;
  });
}

/** Satırın keyword aramaya hazır hali. */
export const anahtar = (s) => duzelt(sade(s));

/** Kuruşu Türkçe biçimde yazar: 123456 -> "1.234,56". */
export function paraYaz(kurus) {
  if (kurus == null || Number.isNaN(kurus)) return '?';
  const eksi = kurus < 0;
  const a = Math.abs(Math.round(kurus));
  const tl = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (eksi ? '-' : '') + tl + ',' + String(a % 100).padStart(2, '0');
}

export const paraTl = (k) => paraYaz(k) + ' TL';

/** "1.234,56", "45,5", "45.00", "45" gibi girişleri kuruşa çevirir; okunamazsa null. */
export function paraOku(girdi) {
  let t = String(girdi).trim().replace(/TL|₺/gi, '').replace(/\*/g, '').replace(/\s/g, '');
  if (!t) return null;
  const eksi = t.startsWith('-');
  t = t.replace(/^-+/, '');
  const sonVirgul = t.lastIndexOf(',');
  const sonNokta = t.lastIndexOf('.');
  let ondalik = -1;
  if (sonVirgul >= 0) ondalik = sonVirgul;
  else if (sonNokta >= 0 && t.length - sonNokta - 1 >= 1 && t.length - sonNokta - 1 <= 2) ondalik = sonNokta;
  let tam;
  let kesir;
  if (ondalik >= 0) {
    tam = t.slice(0, ondalik).replace(/[.,]/g, '');
    kesir = t.slice(ondalik + 1).padEnd(2, '0').slice(0, 2);
  } else {
    tam = t.replace(/[.,]/g, '');
    kesir = '00';
  }
  if (!tam && kesir === '00') return null;
  if (!/^\d*$/.test(tam) || !/^\d{2}$/.test(kesir)) return null;
  const k = Number(tam || '0') * 100 + Number(kesir);
  return eksi ? -k : k;
}

/** Türkçe büyük harfe çevirme (i -> İ). */
export const buyukHarf = (s) => s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();

/** Bir unvanı düzgün yazar: "ADALET TEŞKİLATINI" -> "Adalet Teşkilatını" (A.Ş., LTD. ŞTİ. korunur). */
export function unvanYaz(s) {
  const kucuk = (w) => w.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
  return s.split(/\s+/).filter(Boolean).map((w) => {
    if (/^(A\.?Ş\.?|LTD\.?|ŞTİ\.?|T\.?C\.?|A\.?O\.?)$/i.test(w)) return w.toUpperCase();
    const k = kucuk(w);
    const ilk = k[0] === 'i' ? 'İ' : k[0].toUpperCase();
    return ilk + k.slice(1);
  }).join(' ');
}
