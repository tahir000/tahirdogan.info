// Fişlik test örnekleri. Hepsi uydurmadır: satıcı adları, adresler, vergi, fatura, dosya, araç ve kart numaraları gerçek değildir.
import { homografi } from '../js/goruntu.js';

/** e-Arşiv fatura düzeni (termal yazıcı): düz TOPLAM KDV hariç, GENEL TOPLAM esas; altta ödeme ve POS satırları. */
export const EARSIV = [
  'T.C. Hazine ve Maliye Bakanlığı', 'Gelir İdaresi Başkanlığı', 'e-Arsiv Fatura', 'Qwy fhy',
  'ÖRNEK ADLİ DESTEK VAKFI', 'ÖRNEK KEŞİF ARAÇLARI İKTİSADİ İŞLETMESİ',
  'Örnek Mah. Deneme Caddesi', 'No: 1 Çankaya/Ankara', 'Tel: (312) 000 00 00',
  'Websitesi: www.ornek.test', 'Örnektepe V.D. 1234567890', 'Mersis No: 0000000000000001',
  'SERİ, SIRA NO: Z 000101 / 2. SURET', 'FATURA TARİHİ: 24.11.2026 13:15', 'FATURA NO: ABC2026000000101',
  'ÖRNEK ADLİYESİ/ÖRNEKKENT', '2.İCRA MÜDÜRLÜĞÜ', 'DOSYA NO: 2026/101 (TALİMAT)',
  'AÇIKLAMA   ADET   TUTAR', 'TAŞIMA HİZMETİ   1.00   1691.67 TL', 'TOPLAM   1691.67 TL', 'KDV %20.00   338.33 TL',
  'GENEL TOPLAM   2030.00 TL', 'İkiBinOtuz Türk Lirası',
  'TH: 0000000000000001 / Ödeme Tipi: Kartlı', '00 ABC 000 Şoför: Deneme Sürücü',
  'P:00000001/000000000000001 T:M00/00000001', 'NO:0001/0001 PRV:000001 STAN:000001 BİLGİ:DENEME',
  '************0000', 'KARTTAN ÇEKİLEN TUTAR: 2030.00 TL',
];

/** Yazar kasa fişi (miktar satırı kalemin üstünde, sigara kişisel sayılır). */
export const MARKET = [
  'ÖRNEK MARKET TİCARET A.Ş.', 'DENEME CAD. NO:12 ÖRNEKKÖY', 'ÖRNEKKÖY V.D. 1111111111', 'TARİH: 27.11.2026  SAAT: 14:05',
  'FİŞ NO: 0042', 'EKMEK   %1   *10,00', '2 AD X 25,00', 'SÜT 1 LT   %1   *50,00', 'SİGARA   %20   *95,00',
  'A4 FOTOKOPİ KAĞIDI   %20   *180,00', 'TOPKDV   *46,33', 'TOPLAM   *335,00', 'KREDİ KARTI   *335,00', 'Z NO: 1234   EKÜ NO: 0001',
];

/** A4 e-Fatura. */
export const EFATURA = [
  'ÖRNEK BİLİŞİM HİZMETLERİ LTD. ŞTİ.', 'Örnektepe Vergi Dairesi VKN: 2222222222', 'e-FATURA',
  'Fatura No: XYZ2026000000123', 'Fatura Tarihi: 15.11.2026', 'Mal Hizmet   Miktar   Birim Fiyat   Tutar',
  'Yazılım bakım hizmeti   1   1.000,00 TL   1.000,00 TL', 'Mal Hizmet Toplam Tutarı   1.000,00 TL',
  'Hesaplanan KDV(%20)   200,00 TL', 'Vergiler Dahil Toplam Tutar   1.200,00 TL', 'Ödenecek Tutar   1.200,00 TL',
  'YALNIZ: BİNİKİYÜZ TÜRK LİRASIDIR',
];

/* ---- Fotoğraf denemesi için çizilecek fişler: satırlar [sol, sağ, kalın] ("^" ortalı) ve beklenen değerler ---- */

const tl = (k) => (k / 100).toFixed(2);
export function earsivCiz(toplam, tarih, saat, sira, dosya) {
  const kdv = Math.round((toplam * 20) / 120);
  const ara = toplam - kdv;
  const yazi = { 75000: 'YediYüzElli', 85000: 'SekizYüzElli', 150000: 'BinBeşYüz', 203000: 'İkiBinOtuz' }[toplam];
  const no = `ABC2026000000${String(sira).padStart(3, '0')}`;
  return {
    satirlar: [
      ['^e-Arsiv Fatura', null, 'b'], ['', null], ['^ÖRNEK ADLİ DESTEK VAKFI'], ['^ÖRNEK KEŞİF ARAÇLARI İKTİSADİ İŞLETMESİ'], ['', null],
      ['^Örnek Mah. Deneme Caddesi'], ['^No: 1 Çankaya/Ankara'], ['^Tel: (312) 000 00 00'], ['^Websitesi: www.ornek.test'],
      ['^Örnektepe V.D. 1234567890'], ['^Mersis No: 0000000000000001'], ['', null],
      [`SERİ, SIRA NO: Z 000${String(sira).padStart(3, '0')} / 2. SURET`], [`FATURA TARİHİ: ${tarih} ${saat}`], [`FATURA NO: ${no}`], ['-'.repeat(40)],
      ['ÖRNEK ADLİYESİ/ÖRNEKKENT'], ['2.İCRA MÜDÜRLÜĞÜ'], [`DOSYA NO: ${dosya} (TALİMAT)`], ['-'.repeat(40)],
      ['AÇIKLAMA            ADET', 'TUTAR'], ['TAŞIMA HİZMETİ      1.00', `${tl(ara)} TL`], ['TOPLAM', `${tl(ara)} TL`], ['KDV %20.00', `${tl(kdv)} TL`],
      ['GENEL TOPLAM', `${tl(toplam)} TL`], [`${yazi} Türk Lirası`], ['', null],
      ['TH: 0000000000000001 / Ödeme Tipi: Kartlı'], ['00 ABC 000 Şoför: Deneme Sürücü'], ['************0000'], [`KARTTAN ÇEKİLEN TUTAR: ${tl(toplam)} TL`],
    ],
    beklenen: { toplam, kdv, tarih, belgeNo: no, vkn: '1234567890', ad: `e-Arşiv ${tl(toplam)} TL` },
  };
}
export function marketCiz() {
  return {
    satirlar: [
      ['^ÖRNEK MARKET TİCARET A.Ş.', null, 'b'], ['^DENEME CAD. NO:12 ÖRNEKKÖY'], ['^ÖRNEKKÖY V.D. 1111111111'], ['', null],
      ['TARİH: 27.11.2026', 'SAAT: 14:05'], ['FİŞ NO: 0042'], ['', null],
      ['EKMEK            %1', '*10,00'], ['SÜT 1 LT         %1', '*50,00'], ['DETERJAN         %20', '*120,00'], ['A4 KAĞIT         %20', '*180,00'],
      ['', null], ['TOPKDV', '*50,59'], ['TOPLAM', '*360,00', 'b'], ['KREDİ KARTI', '*360,00'], ['', null], ['Z NO: 1234      EKÜ NO: 0001'],
    ],
    beklenen: { toplam: 36000, kdv: 5059, tarih: '27.11.2026', belgeNo: 'Z 1234 / Fiş 0042', vkn: '1111111111', ad: 'market fişi' },
  };
}
export function akaryakitCiz() {
  return {
    satirlar: [
      ['^ÖRNEK PETROL A.Ş.', null, 'b'], ['^DENEMETEPE V.D. 3333333333'], ['', null], ['28/11/2026', '09:12'], ['FİŞ NO: 0315'],
      ['KURŞUNSUZ 95       %20', '*1.250,40'], ['', null], ['TOPKDV', '*208,40'], ['TOPLAM', '*1.250,40', 'b'], ['NAKİT', '*1.300,00'], ['PARA ÜSTÜ', '*49,60'],
      ['', null], ['Z NO: 0871'],
    ],
    beklenen: { toplam: 125040, kdv: 20840, tarih: '28.11.2026', belgeNo: 'Z 0871 / Fiş 0315', vkn: '3333333333', ad: 'akaryakıt fişi' },
  };
}
export function lokantaCiz() {
  return {
    satirlar: [
      ['^ÖRNEK LOKANTASI GIDA TİC. LTD. ŞTİ.', null, 'b'], ['^DENEMEKÖY V.D. 4444444444'], ['', null], ['TARİH: 29.11.2026', 'SAAT: 13:40'], ['FİŞ NO: 0108'],
      ['MERCİMEK ÇORBA    %10', '*90,00'], ['IZGARA KÖFTE      %10', '*340,00'], ['AYRAN             %10', '*45,00'], ['', null],
      ['TOPKDV', '*43,18'], ['TOPLAM', '*475,00', 'b'], ['KREDİ KARTI', '*475,00'], ['', null], ['Z NO: 0457'],
    ],
    beklenen: { toplam: 47500, kdv: 4318, tarih: '29.11.2026', belgeNo: 'Z 0457 / Fiş 0108', vkn: '4444444444', ad: 'lokanta fişi' },
  };
}

/** Tekrarlanabilir sözde rastgele sayı üreteci. */
export function rastgele(tohum) { let s = tohum >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ---- Fiş bulma için yapay sahneler (tarayıcı gerekmez) ---- */

/**
 * Zemin (renk, doku, ışık eğimi, gölge) üstüne dörtgen fişler çizer (beyaz kağıt, yazı satırları, koyu logo).
 * fisler: [{ kose: [[x,y] x4] }]; kose[0] -> kose[1] kağıdın üst kenarı.
 */
export function sahne(w, h, fisler, { zemin = [92, 70, 52], doku = 18, egim = 0, golge = 0, tohum = 1, kagit = [244, 242, 236], kenarIzi = true } = {}) {
  const r = rastgele(tohum);
  const px = new Uint8ClampedArray(w * h * 4);
  const isikAl = (x, y) => 1 - egim * (x / w) - golge * Math.max(0, 1 - Math.hypot(x - w * 0.2, y - h * 0.3) / (w * 0.35));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const isik = isikAl(x, y);
    const t = (Math.sin(y * 0.15 + Math.sin(x * 0.02) * 3) * 0.5 + 0.5) * doku + (r() - 0.5) * 8;
    for (let k = 0; k < 3; k++) px[i + k] = (zemin[k] + t) * isik;
    px[i + 3] = 255;
  }
  for (const f of fisler) {
    const H = homografi(f.kose, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const xs = f.kose.map((p) => p[0]); const ys = f.kose.map((p) => p[1]);
    const gpx = Math.hypot(f.kose[1][0] - f.kose[0][0], f.kose[1][1] - f.kose[0][1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(h, Math.ceil(Math.max(...ys))); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(w, Math.ceil(Math.max(...xs))); x++) {
        const z = H[6] * x + H[7] * y + 1;
        const u = (H[0] * x + H[1] * y + H[2]) / z;
        const v = (H[3] * x + H[4] * y + H[5]) / z;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        const i = (y * w + x) * 4;
        let c = kagit;
        const satir = Math.floor(v * 60);
        if (u > 0.08 && u < 0.92 && v > 0.04 && v < 0.96 && satir % 2 === 0 && ((u * 37 + satir * 3) % 1) < 0.7) c = [40, 40, 40];
        if (u > 0.35 && u < 0.65 && v > 0.05 && v < 0.12) c = [20, 20, 20];
        if (kenarIzi && Math.min(u, 1 - u) * gpx < 1.2) c = c.map((q) => q * 0.8);
        const isik = isikAl(x, y);
        for (let k = 0; k < 3; k++) px[i + k] = c[k] * isik + (r() - 0.5) * 6;
      }
    }
  }
  return px;
}

/** Eksen hizalı fişi döndürüp perspektif ekleyerek köşeler üretir. */
export function fis(cx, cy, g, h, derece = 0, persp = 0) {
  const a = (derece * Math.PI) / 180;
  const ham = [[(-g / 2) * (1 - persp), -h / 2], [(g / 2) * (1 - persp), -h / 2], [g / 2, h / 2], [-g / 2, h / 2]];
  return { kose: ham.map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]) };
}

/* ---- Tarayıcıda: fişleri çizip yan yana dizilmiş bir telefon fotoğrafı üretir ---- */

export function fisCiz({ satirlar }, r, { genislik = 640, boy = 34, punto = 23 } = {}) {
  const h = satirlar.length * boy + 90;
  const c = document.createElement('canvas'); c.width = genislik; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f6f1'; x.fillRect(0, 0, genislik, h);
  satirlar.forEach(([sol, sag, kalin], i) => {
    const y = 60 + i * boy;
    x.font = `${kalin ? 'bold ' : ''}${punto}px "Courier New", Courier, monospace`;
    x.fillStyle = `rgba(30,30,30,${0.78 + r() * 0.17})`;
    let s = sol || '';
    if (s.startsWith('^')) { s = s.slice(1); x.textAlign = 'center'; x.fillText(s, genislik / 2, y); x.textAlign = 'left'; } else x.fillText(s, 26, y);
    if (sag) { x.textAlign = 'right'; x.fillText(sag, genislik - 26, y); x.textAlign = 'left'; }
  });
  return c;
}

export function fotoUret(fisler, r, { W = 4000, H = 3000, zemin = [70, 52, 40], golge = 0.25, perspektif = 0.06, dolu = 0.78 } = {}) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, `rgb(${zemin.join(',')})`); g.addColorStop(1, `rgb(${zemin.map((v) => v * 0.8).join(',')})`);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Ahşap damarı
  for (let i = 0; i < 400; i++) {
    x.strokeStyle = `rgba(0,0,0,${r() * 0.08})`; x.lineWidth = 2 + r() * 6; x.beginPath();
    const yy = r() * H; x.moveTo(0, yy);
    x.bezierCurveTo(W / 3, yy + (r() - 0.5) * 80, (2 * W) / 3, yy + (r() - 0.5) * 80, W, yy + (r() - 0.5) * 60); x.stroke();
  }
  const img = x.getImageData(0, 0, W, H);
  const px = img.data;
  const asil = [];
  const aralik = W / fisler.length;
  fisler.forEach((f, i) => {
    const kaynak = f.kanvas;
    const kv = kaynak.getContext('2d').getImageData(0, 0, kaynak.width, kaynak.height).data;
    const olcek = Math.min((aralik * dolu) / kaynak.width, (H * 0.86) / kaynak.height);
    const gw = kaynak.width * olcek; const gh = kaynak.height * olcek;
    const cx = aralik * (i + 0.5) + (r() - 0.5) * aralik * 0.06; const cy = H / 2 + (r() - 0.5) * H * 0.04;
    const a = ((r() - 0.5) * 10 * Math.PI) / 180;
    const p = perspektif; // üst kenar biraz dar: telefon hafif eğik tutulmuş
    const ham = [[(-gw / 2) * (1 - p), -gh / 2], [(gw / 2) * (1 - p), -gh / 2], [gw / 2, gh / 2], [-gw / 2, gh / 2]];
    const kose = ham.map(([u, v]) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)]);
    asil.push(kose);
    const Hm = homografi(kose, [[0, 0], [kaynak.width, 0], [kaynak.width, kaynak.height], [0, kaynak.height]]);
    const xs = kose.map((q) => q[0]); const ys = kose.map((q) => q[1]);
    for (let yy = Math.floor(Math.min(...ys)); yy < Math.ceil(Math.max(...ys)); yy++) {
      for (let xx = Math.floor(Math.min(...xs)); xx < Math.ceil(Math.max(...xs)); xx++) {
        const z = Hm[6] * xx + Hm[7] * yy + 1;
        const u = (Hm[0] * xx + Hm[1] * yy + Hm[2]) / z; const v = (Hm[3] * xx + Hm[4] * yy + Hm[5]) / z;
        if (u < 0 || v < 0 || u >= kaynak.width - 1 || v >= kaynak.height - 1) continue;
        const ui = u | 0; const vi = v | 0; const fu = u - ui; const fv = v - vi;
        const o = (yy * W + xx) * 4;
        for (let k = 0; k < 3; k++) {
          const i00 = (vi * kaynak.width + ui) * 4 + k;
          const ust = kv[i00] + (kv[i00 + 4] - kv[i00]) * fu;
          const alt = kv[i00 + kaynak.width * 4] + (kv[i00 + kaynak.width * 4 + 4] - kv[i00 + kaynak.width * 4]) * fu;
          px[o + k] = ust + (alt - ust) * fv;
        }
        if (u < 1.5 || u > kaynak.width - 2.5) for (let k = 0; k < 3; k++) px[o + k] *= 0.85;
      }
    }
  });
  // Sol üstte gölge ve sensör gürültüsü
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const o = (yy * W + xx) * 4;
    const isik = 1 - golge * Math.max(0, 1 - Math.hypot(xx - W * 0.25, yy - H * 0.2) / (W * 0.4));
    for (let k = 0; k < 3; k++) px[o + k] = px[o + k] * isik + (r() - 0.5) * 7;
  }
  x.putImageData(img, 0, 0);
  return { kanvas: c, asil };
}
