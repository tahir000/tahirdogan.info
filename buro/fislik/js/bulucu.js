// Bir fotoğraftaki fişleri bulur (bir ya da yan yana birden çok). Her fiş için dört köşe döner; köşeler perspektif
// düzeltmesinde kullanılır. Adımlar: kağıtlık haritası, gölgeye dayanıklı eşik, delik doldurma, birbirine değen
// fişleri boyundan ya da aradaki ince çizgiden ayırma, her kenara ayrı doğru oturtma.

/** Deneme için: son ayırma denemelerinin özeti (en çok 300 kayıt). */
export const iz = [];
const izPush = iz.push.bind(iz);
iz.push = (...x) => { izPush(...x); if (iz.length > 300) iz.splice(0, iz.length - 300); return iz.length; };

import { kutuBulanik, otsu, morf, deliklerDoldur, etiketle, konveksZarf, minAlanDikdortgen, dogruUydur, kesisim } from './goruntu.js';

/**
 * rgba: küçültülmüş fotoğraf (uzun kenar 800 ile 1200 piksel önerilir).
 * secenek.tam: { veri, w, h } tam çözünürlüklü fotoğraf (varsa birbirine değen fişlerin arasındaki ince gölge
 * çizgisi orada aranır; küçültülmüş görüntüde silikleşir).
 * Dönüş: [{ kose: [[x,y] x4] (sol üst, sağ üst, sağ alt, sol alt), alan, duzgunluk }]
 */
export function fisleriBul(rgba, w, h, secenek = {}) {
  const tam = secenek.tam;
  const parlak = tam
    ? (x, y) => {
      const X = Math.min(tam.w - 1, Math.max(0, Math.round(((x + 0.5) * tam.w) / w - 0.5)));
      const Y = Math.min(tam.h - 1, Math.max(0, Math.round(((y + 0.5) * tam.h) / h - 0.5)));
      const i = (Y * tam.w + X) * 4;
      return (77 * tam.veri[i] + 150 * tam.veri[i + 1] + 29 * tam.veri[i + 2]) >> 8;
    }
    : null;
  const tamOran = tam ? tam.w / w : 1;
  const n = w * h;
  const L = new Uint8Array(n);
  const P = new Float32Array(n);
  const hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = rgba[j]; const g = rgba[j + 1]; const b = rgba[j + 2];
    const l = (77 * r + 150 * g + 29 * b) >> 8;
    const c = Math.max(r, g, b) - Math.min(r, g, b);
    const p = Math.max(0, Math.min(255, l - 1.2 * c));
    L[i] = l;
    P[i] = p;
    hist[p | 0]++;
  }
  // 1) İlk eşik: bütün görüntüde kağıtlık (açık ve renksiz)
  const t0 = otsu(hist);
  let m0 = new Uint8Array(n);
  for (let i = 0; i < n; i++) m0[i] = P[i] > t0 ? 1 : 0;
  // 2) Aydınlatma: kağıt olmayan piksellerden zeminin yerel aydınlığı (gölge ve ışık farkı için)
  const zeminMi = morf(m0, w, h, 2, true);
  const W = new Float32Array(n);
  const PW = new Float32Array(n);
  let zToplam = 0; let zSay = 0;
  for (let i = 0; i < n; i++) {
    const z = zeminMi[i] ? 0 : 1;
    W[i] = z; PW[i] = P[i] * z;
    if (z) { zToplam += P[i]; zSay++; }
  }
  const zOrt = zSay ? zToplam / zSay : 0;
  const R = Math.max(8, Math.round(Math.max(w, h) / 10));
  const pay1 = kutuBulanik(PW, w, h, R);
  const payda1 = kutuBulanik(W, w, h, R);
  const pay2 = kutuBulanik(PW, w, h, R * 3);
  const payda2 = kutuBulanik(W, w, h, R * 3);
  const D = new Float32Array(n);
  const histD = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const zemin = payda1[i] > 0.08 ? pay1[i] / payda1[i] : payda2[i] > 0.02 ? pay2[i] / payda2[i] : zOrt;
    D[i] = P[i] - zemin;
    histD[Math.max(0, Math.min(255, (D[i] + 128) | 0))]++;
  }
  const esik = Math.max(18, otsu(histD) - 128);
  let m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = D[i] > esik ? 1 : 0;
  // 3) Temizlik: kırıntıları at, yazı boşluklarını kapat, iç delikleri (logo, imza) doldur
  // Kapatma küçük tutulur: iç delikler (yazı, logo) ayrıca doldurulur; büyük kapatma yakın fişleri birleştirir
  const rk = 1;
  m = morf(morf(m, w, h, 1, false), w, h, 1, true);
  m = morf(morf(m, w, h, rk, true), w, h, rk, false);
  m = deliklerDoldur(m, w, h);
  // 4) İnce köprüleri kopar (birbirine hafifçe değen fişler)
  const e = Math.max(1, Math.round(Math.min(w, h) / 320));
  const me = morf(m, w, h, e, false);

  const { etiket, bolgeler } = etiketle(me, w, h);
  const enAzAlan = n * 0.004;
  const adaylar = bolgeler.filter((b) => b.alan >= enAzAlan);
  const kisaKenarlar = [];
  const sonuc = [];
  // Fişlerin ortak duruşu: düzgün (tek fiş gibi duran) bölgelerin uzun ekseni (çift açı ortalaması)
  let cs = 0; let sn = 0;
  for (const b of adaylar) {
    const tekB = new Uint8Array(w * h);
    let ok = false;
    for (let y = b.minY; y <= b.maxY; y++) for (let x = b.minX; x <= b.maxX; x++) if (etiket[y * w + x] === b.id) { tekB[y * w + x] = 1; ok = true; }
    if (!ok) continue;
    const d = minAlanDikdortgen(konveksZarf(sinirNoktalari(tekB, w, h, b)));
    if (!d || b.alan / d.alan < 0.93 || Math.min(d.g, d.h) / Math.max(d.g, d.h) > 0.65) continue;
    const a = d.g > d.h ? d.aci : d.aci + Math.PI / 2;
    cs += Math.cos(2 * a) * b.alan; sn += Math.sin(2 * a) * b.alan;
  }
  // Ayrık fiş yoksa dikey: masaya dizilen fişler fotoğrafta neredeyse hep dik durur
  const eksen = cs || sn ? [Math.cos(Math.atan2(sn, cs) / 2), Math.sin(Math.atan2(sn, cs) / 2)] : [0, 1];
  for (const b of adaylar) {
    const bw = b.maxX - b.minX + 1;
    const bh = b.maxY - b.minY + 1;
    if (bw > w * 0.96 && bh > h * 0.96) continue; // bütün kareyi kaplayan bölge zemindir
    const yerel = new Uint8Array(bw * bh);
    const Ly = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const p = (y + b.minY) * w + x + b.minX;
        yerel[y * bw + x] = etiket[p] === b.id ? 1 : 0;
        Ly[y * bw + x] = L[p];
      }
    }
    const parlakYerel = parlak ? (x, y) => parlak(x + b.minX, y + b.minY) : null;
    for (const q of bolgeyiIsle(yerel, Ly, bw, bh, enAzAlan, e, eksen, parlakYerel, tamOran)) {
      q.kose = q.kose.map(([x, y]) => [x + b.minX, y + b.minY]);
      sonuc.push(q);
      kisaKenarlar.push(q.kisa);
    }
  }
  // Çok küçük ya da bütün görüntü kadar olanları ele
  const temiz = sonuc.filter((q) => q.kisa >= Math.min(w, h) * 0.035 && q.uzun >= Math.min(w, h) * 0.08);
  return okumaSirasi(temiz).map((q) => ({ kose: q.kose, alan: q.alan, duzgunluk: q.duzgunluk }));
}

/**
 * Okuma sırası: önce satırlar (yukarıdan aşağı), satır içinde soldan sağa. Dikeyde yarısından çoğu
 * örtüşen fişler aynı satırdadır; boyları ya da merkezleri biraz farklı olsa da sıra karışmaz.
 */
export function okumaSirasi(dortgenler) {
  const l = dortgenler.map((q) => {
    const xs = q.kose.map((p) => p[0]); const ys = q.kose.map((p) => p[1]);
    return { q, x: (xs[0] + xs[1] + xs[2] + xs[3]) / 4, y: (ys[0] + ys[1] + ys[2] + ys[3]) / 4, ust: Math.min(...ys), alt: Math.max(...ys) };
  }).sort((a, b) => a.y - b.y);
  const satirlar = [];
  for (const e of l) {
    const s = satirlar[satirlar.length - 1];
    if (s && Math.min(e.alt, s.alt) - Math.max(e.ust, s.ust) > 0.5 * Math.min(e.alt - e.ust, s.alt - s.ust)) {
      s.l.push(e); s.ust = Math.min(s.ust, e.ust); s.alt = Math.max(s.alt, e.alt);
    } else satirlar.push({ l: [e], ust: e.ust, alt: e.alt });
  }
  return satirlar.flatMap((s) => s.l.sort((a, b) => a.x - b.x)).map((e) => e.q);
}

// ---- Bir bölgeyi (gerekirse bölerek) dörtgenlere çevirir ----

function bolgeyiIsle(mask, Ly, w, h, enAzAlan, asinma, eksen, parlak, tamOran) {
  const kuyruk = [mask];
  const cikti = [];
  let bolme = 0;
  while (kuyruk.length) {
    const mm = kuyruk.pop();
    const { etiket, bolgeler } = etiketle(mm, w, h);
    for (const b of bolgeler) {
      if (b.alan < enAzAlan) continue;
      const tek = new Uint8Array(w * h);
      for (let y = b.minY; y <= b.maxY; y++) for (let x = b.minX; x <= b.maxX; x++) if (etiket[y * w + x] === b.id) tek[y * w + x] = 1;
      const sinir = sinirNoktalari(tek, w, h, b);
      const zarf = konveksZarf(sinir);
      const dik = minAlanDikdortgen(zarf);
      if (!dik || dik.alan < 1) continue;
      const duzgunluk = b.alan / dik.alan;
      iz.push({ tur: 'bolge', alan: b.alan, duzgunluk: +duzgunluk.toFixed(2), oran: +(Math.min(dik.g, dik.h) / Math.max(dik.g, dik.h)).toFixed(2) });
      const kisa = Math.min(dik.g, dik.h);
      const uzun = Math.max(dik.g, dik.h);
      if (bolme < 12) {
        // Boyları farklı, yan yana değen fişler: birleşik şeklin içe dönük köşelerinden kes (görüntü karşıtlığına bağlı değil)
        // (neredeyse dikdörtgen görünse de derin bir çentik varsa: ör. alt uçları değen, üstte kama boşluk kalan fişler)
        if (duzgunluk < 0.97) {
          const parcalar = kusurdanBol(tek, w, h, b, zarf, sinir, dik, enAzAlan, eksen);
          if (parcalar.length > 1) { bolme++; kuyruk.push(...parcalar); continue; }
        }
        // Sonra düz birleşme çizgisi (kenarından değen fişler: boyları farklı olsa da kesim çizgisi doğru olur)
        if (kisa / uzun > 0.42 || duzgunluk < 0.86) {
          const parcalar = dikistenBol(tek, Ly, w, h, dik, enAzAlan, parlak, tamOran);
          if (parcalar.length > 1) { bolme++; kuyruk.push(...parcalar); continue; }
        }
        // Çizgi yoksa boyundan ayır (köşeden ya da kısmen değen fişler)
        if (duzgunluk < 0.86) {
          const parcalar = boyundanBol(tek, w, h, b, enAzAlan);
          if (parcalar.length > 1) { bolme++; kuyruk.push(...parcalar); continue; }
        }
      }
      const kose = dortgenUydur(sinir, dik, asinma + 0.5);
      cikti.push({ kose, alan: b.alan, duzgunluk, kisa, uzun });
    }
  }
  return cikti;
}

function sinirNoktalari(m, w, h, b) {
  const l = [];
  for (let y = b.minY; y <= b.maxY; y++) {
    for (let x = b.minX; x <= b.maxX; x++) {
      const p = y * w + x;
      if (!m[p]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !m[p - 1] || !m[p + 1] || !m[p - w] || !m[p + w]) l.push([x + 0.5, y + 0.5]);
    }
  }
  return l;
}

/** Maskeyi verilen doğru boyunca (2 piksel kalınlık) keser; parçaları döner. */
function dogrudanKes(m, w, h, a, c, enAzAlan, enAzPay) {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const uz = Math.hypot(dx, dy) || 1;
  const nx = -dy / uz;
  const ny = dx / uz;
  const k = nx * a[0] + ny * a[1];
  const kesik = m.slice();
  for (let i = 0; i < w * h; i++) {
    if (!kesik[i]) continue;
    const x = (i % w) + 0.5;
    const y = Math.floor(i / w) + 0.5;
    if (Math.abs(nx * x + ny * y - k) < 1.2) kesik[i] = 0;
  }
  const t = etiketle(kesik, w, h);
  const buyukler = t.bolgeler.filter((x) => x.alan >= Math.max(enAzAlan, enAzPay));
  return buyukler.map((bb) => {
    const p = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (t.etiket[i] === bb.id) p[i] = 1;
    return { maske: p, bolge: bb };
  });
}

/** Parçanın dikdörtgene benzerliği (alan / en küçük dikdörtgen alanı). */
function dikdortgenlik(p, w, h, bb) {
  const z = konveksZarf(sinirNoktalari(p, w, h, bb));
  const d = minAlanDikdortgen(z);
  return d && d.alan > 0 ? bb.alan / d.alan : 0;
}

/**
 * Birleşik şeklin içe dönük en derin noktalarını (konveks zarftan en uzak sınır noktaları) bulur; iki fişin
 * birleşme çizgisi bu noktalardan geçer. Kesim iki dikdörtgene benzer parça veriyorsa kabul edilir.
 */
function kusurdanBol(m, w, h, b, zarf, sinir, dik, enAzAlan, eksen) {
  const n = zarf.length;
  if (n < 3) return [];
  const kisa = Math.min(dik.g, dik.h);
  const uzun = Math.max(dik.g, dik.h);
  const parcaya = (p, a, c) => {
    const vx = c[0] - a[0]; const vy = c[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
  };
  const derin = [];
  for (const p of sinir) {
    let enAz = Infinity;
    for (let i = 0; i < n; i++) { const d = parcaya(p, zarf[i], zarf[(i + 1) % n]); if (d < enAz) enAz = d; }
    if (enAz > kisa * 0.06) derin.push({ p, d: enAz });
  }
  if (!derin.length) return [];
  derin.sort((x, y) => y.d - x.d);
  // Birbirinden uzak en derin dört nokta
  const secilen = [];
  for (const x of derin) {
    if (secilen.every((y) => Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1]) > kisa * 0.15)) secilen.push(x);
    if (secilen.length >= 4) break;
  }
  // Kesim yönü: fotoğraftaki fişlerin ortak uzun ekseni (yan yana fişlerin birleşme çizgisi buna paraleldir),
  // bilinmiyorsa bölgenin uzun ekseni
  let vx; let vy;
  if (eksen) { [vx, vy] = eksen; } else {
    const [k0, k1, , k3] = dik.kose;
    vx = k3[0] - k0[0]; vy = k3[1] - k0[1];
    if (Math.hypot(k1[0] - k0[0], k1[1] - k0[1]) > Math.hypot(vx, vy)) { vx = k1[0] - k0[0]; vy = k1[1] - k0[1]; }
    const vu = Math.hypot(vx, vy); vx /= vu; vy /= vu;
  }
  // Önce iki içe dönük köşeden birden geçen (eksene yakın) kesimler, sonra tek köşeden eksen boyunca
  const ciftler = [];
  for (let i = 0; i < secilen.length; i++) {
    for (let j = i + 1; j < secilen.length; j++) {
      const a = secilen[i].p; const c = secilen[j].p;
      const dx = c[0] - a[0]; const dy = c[1] - a[1]; const uz = Math.hypot(dx, dy);
      if (uz > kisa * 0.3 && Math.abs(dx * vx + dy * vy) / uz > Math.cos((12 * Math.PI) / 180)) ciftler.push([a, c]);
    }
  }
  const adaylar = ciftler.length ? ciftler : secilen.map((d) => [d.p, [d.p[0] + vx * 100, d.p[1] + vy * 100]]);
  const once = b.alan / ((dik.g * dik.h) || 1);
  let enIyi = null;
  for (const [a, c] of adaylar) {
    const parcalar = dogrudanKes(m, w, h, a, c, enAzAlan, b.alan * 0.1);
    if (parcalar.length < 2) continue;
    const toplamAlan = parcalar.reduce((t, x) => t + x.bolge.alan, 0);
    const puan = parcalar.reduce((t, x) => t + x.bolge.alan * dikdortgenlik(x.maske, w, h, x.bolge), 0) / toplamAlan;
    if (!enIyi || puan > enIyi.puan) enIyi = { puan, parcalar };
  }
  iz.push({ tur: 'kusur', derinlik: +(secilen[0].d / kisa).toFixed(2), once: +once.toFixed(2), puan: enIyi ? +enIyi.puan.toFixed(2) : null });
  // Derin çentik (kısa kenarın %30'undan derin) tek bir fişte olmaz: kesim daha esnek kabul edilir
  const derinlik = secilen[0].d / kisa;
  const kabul = enIyi && (enIyi.puan >= Math.min(0.95, once + 0.06) || (derinlik >= 0.3 && enIyi.puan >= 0.85));
  if (!kabul) return [];
  return enIyi.parcalar.map((x) => x.maske);
}

/** Uzaklık dönüşümüyle çekirdekleri bulur; iki ya da daha çok çekirdek varsa bölgeyi aralarında paylaştırır. */
function boyundanBol(m, w, h, b, enAzAlan) {
  const n = w * h;
  const d = new Float32Array(n);
  const BUYUK = 1e9;
  for (let i = 0; i < n; i++) d[i] = m[i] ? BUYUK : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!d[p]) continue;
      let v = d[p];
      if (x > 0) v = Math.min(v, d[p - 1] + 3); else v = Math.min(v, 3);
      if (y > 0) v = Math.min(v, d[p - w] + 3); else v = Math.min(v, 3);
      if (x > 0 && y > 0) v = Math.min(v, d[p - w - 1] + 4);
      if (x < w - 1 && y > 0) v = Math.min(v, d[p - w + 1] + 4);
      d[p] = v;
    }
  }
  let enCok = 0;
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const p = y * w + x;
      if (!d[p]) continue;
      let v = d[p];
      if (x < w - 1) v = Math.min(v, d[p + 1] + 3); else v = Math.min(v, 3);
      if (y < h - 1) v = Math.min(v, d[p + w] + 3); else v = Math.min(v, 3);
      if (x < w - 1 && y < h - 1) v = Math.min(v, d[p + w + 1] + 4);
      if (x > 0 && y < h - 1) v = Math.min(v, d[p + w - 1] + 4);
      d[p] = v;
      if (v > enCok) enCok = v;
    }
  }
  const tohum = new Uint8Array(n);
  for (let i = 0; i < n; i++) tohum[i] = d[i] > enCok * 0.5 ? 1 : 0;
  const t = etiketle(tohum, w, h);
  const buyukler = t.bolgeler.filter((x) => x.alan >= b.alan * 0.03);
  iz.push({ tur: 'boyun', tohum: buyukler.length });
  if (buyukler.length < 2) return [];
  // Çekirdeklerden aynı anda yayılma (bölge içinde en yakın çekirdek)
  const sahip = new Int32Array(n).fill(-1);
  const kuyruk = new Int32Array(n);
  let bas = 0; let son = 0;
  buyukler.forEach((bb, k) => {
    for (let i = 0; i < n; i++) if (t.etiket[i] === bb.id) { sahip[i] = k; kuyruk[son++] = i; }
  });
  while (bas < son) {
    const p = kuyruk[bas++];
    const x = p % w;
    const komsu = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
    for (const q of komsu) {
      if (q < 0 || q >= n || !m[q] || sahip[q] >= 0) continue;
      sahip[q] = sahip[p];
      kuyruk[son++] = q;
    }
  }
  const parcalar = buyukler.map(() => new Uint8Array(n));
  for (let i = 0; i < n; i++) if (sahip[i] >= 0) parcalar[sahip[i]][i] = 1;
  return parcalar.filter((p) => { let a = 0; for (let i = 0; i < n; i++) a += p[i]; return a >= enAzAlan; });
}

/** Uzun eksen boyunca, bölgeyi boydan boya kesen ince koyu çizgi (iki fişin birleşme yeri) arar ve oradan böler. */
function dikistenBol(m, Ly, w, h, dik, enAzAlan, parlak = null, tamOran = 1) {
  const [k0, k1, , k3] = dik.kose;
  // u: kısa kenar yönü, v: uzun kenar yönü
  let ux = k1[0] - k0[0]; let uy = k1[1] - k0[1];
  let vx = k3[0] - k0[0]; let vy = k3[1] - k0[1];
  let G = Math.hypot(ux, uy); let U = Math.hypot(vx, vy);
  let o = k0;
  if (G > U) { [ux, uy, vx, vy] = [vx, vy, ux, uy]; [G, U] = [U, G]; }
  ux /= G; uy /= G; vx /= U; vy /= U;
  const deger = (x, y) => {
    const xi = Math.round(x); const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= w || yi >= h) return -1;
    return yi * w + xi;
  };
  const ARA = 3;
  // Sobel türevleri: çizgiye dik kenar geçişini ölçmek için
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      gx[p] = (Ly[p - w + 1] + 2 * Ly[p + 1] + Ly[p + w + 1] - Ly[p - w - 1] - 2 * Ly[p - 1] - Ly[p + w - 1]) / 4;
      gy[p] = (Ly[p + w - 1] + 2 * Ly[p + w] + Ly[p + w + 1] - Ly[p - w - 1] - 2 * Ly[p - w] - Ly[p - w + 1]) / 4;
    }
  }
  // Bir aday çizginin ölçütü: (kısa kenar boyunca konum du, uzun eksene göre açı)
  const olc = (du, derece) => {
    const a = (derece * Math.PI) / 180;
    const dx = vx * Math.cos(a) + ux * Math.sin(a);
    const dy = vy * Math.cos(a) + uy * Math.sin(a);
    // Ölçüt: en uzun kesintisiz isabet dizisi (yazı satırları kesik kesik, kağıt kenarı kesintisiz)
    let icerde = 0; let toplam = 0; let kosu = 0; let bosluk = 0; let enUzun = 0;
    const vur = (var_) => {
      if (var_) { kosu += 1 + bosluk; bosluk = 0; if (kosu > enUzun) enUzun = kosu; }
      else if (++bosluk > 1) { kosu = 0; bosluk = 0; }
    };
    for (let dv = U * 0.04; dv <= U * 0.96; dv += 2) {
      const x = o[0] + ux * du + dx * dv;
      const y = o[1] + uy * du + dy * dv;
      toplam++;
      const p = deger(x, y);
      if (p < 0 || !m[p]) continue;
      // Çizginin iki yanı da kağıt olmalı: dış kenar boyunca giden çizgi birleşme yeri değildir
      const sol = deger(x - ux * ARA, y - uy * ARA);
      const sag = deger(x + ux * ARA, y + uy * ARA);
      if (sol < 0 || sag < 0 || !m[sol] || !m[sag]) continue;
      icerde++;
      // Yalnız iki yanından koyu ince çizgi (kağıt kenarının gölgesi) sayılır; yazı sütununun basamak kenarı sayılmaz.
      // Çizgi biraz kayık olabilir: çevresindeki en koyu nokta denenir. Tam çözünürlük varsa orada bakılır.
      if (parlak) {
        let enKoyu = 255;
        const adimT = 0.5 / tamOran;
        for (let t = -1.2; t <= 1.2; t += adimT) enKoyu = Math.min(enKoyu, parlak(x + dy * t, y - dx * t));
        const yan = Math.min(parlak(x - ux * ARA, y - uy * ARA), parlak(x + ux * ARA, y + uy * ARA));
        vur(yan - enKoyu > 12);
      } else {
        let enKoyu = Ly[p];
        for (const k of [-1, 1]) {
          const q = deger(x + dy * k, y - dx * k);
          if (q >= 0 && m[q] && Ly[q] < enKoyu) enKoyu = Ly[q];
        }
        vur(Math.min(Ly[sol], Ly[sag]) - enKoyu > 8);
      }
    }
    if (icerde < 30 || icerde < toplam * 0.4) return null;
    return { kapsama: enUzun / icerde, du, dx, dy, derece };
  };
  // Kaba tarama (2 piksel, 1 derece, ±20 derece), sonra en iyinin çevresinde ince tarama
  let enIyi = null;
  for (let du = Math.round(G * 0.18); du <= G * 0.82; du += 2) {
    for (let derece = -20; derece <= 20; derece += 1) {
      const r = olc(du, derece);
      if (r && (!enIyi || r.kapsama > enIyi.kapsama)) enIyi = r;
    }
  }
  if (enIyi) {
    const kaba = enIyi;
    for (let du = kaba.du - 3; du <= kaba.du + 3; du++) {
      for (let derece = kaba.derece - 1; derece <= kaba.derece + 1; derece += 0.25) {
        const r = olc(du, derece);
        if (r && r.kapsama > enIyi.kapsama) enIyi = r;
      }
    }
  }
  iz.push({ tur: 'dikis', kapsama: enIyi ? +enIyi.kapsama.toFixed(2) : null });
  if (!enIyi || enIyi.kapsama < 0.75) return [];
  // Çizgi boyunca kes (iki piksel kalınlık)
  const kesik = m.slice();
  for (let dv = -U * 0.1; dv <= U * 1.1; dv += 0.5) {
    for (const yan of [-1.5, -0.5, 0.5, 1.5]) {
      const p = deger(o[0] + ux * (enIyi.du + yan) + enIyi.dx * dv, o[1] + uy * (enIyi.du + yan) + enIyi.dy * dv);
      if (p >= 0) kesik[p] = 0;
    }
  }
  const t = etiketle(kesik, w, h);
  const parcalar = t.bolgeler.filter((b) => b.alan >= enAzAlan && b.alan >= m.reduce((a, v) => a + v, 0) * 0.12);
  if (parcalar.length < 2) return [];
  return parcalar.map((b) => {
    const p = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (t.etiket[i] === b.id) p[i] = 1;
    return p;
  });
}

/** Sınır noktalarını en küçük dikdörtgenin dört kenarına dağıtır, her kenara doğru oturtur, köşeleri kesiştirir. */
function dortgenUydur(sinir, dik, disaKaydir) {
  const R = dik.kose;
  const kisa = Math.min(dik.g, dik.h);
  const cx = R.reduce((a, p) => a + p[0], 0) / 4;
  const cy = R.reduce((a, p) => a + p[1], 0) / 4;
  const kenarlar = [[], [], [], []];
  for (const p of sinir) {
    let enIyi = -1; let enAz = Infinity;
    for (let k = 0; k < 4; k++) {
      const a = R[k]; const b = R[(k + 1) % 4];
      const vx = b[0] - a[0]; const vy = b[1] - a[1];
      const uz = Math.hypot(vx, vy);
      const t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (uz * uz);
      if (t < 0.08 || t > 0.92) continue;
      const d = Math.abs((p[0] - a[0]) * vy - (p[1] - a[1]) * vx) / uz;
      if (d < enAz) { enAz = d; enIyi = k; }
    }
    if (enIyi >= 0 && enAz < kisa * 0.12) kenarlar[enIyi].push(p);
  }
  const dogrular = kenarlar.map((noktalar, k) => {
    const a = R[k]; const b = R[(k + 1) % 4];
    let d;
    if (noktalar.length >= 10) {
      d = dogruUydur(noktalar);
      // Sağlam yeniden oturtma: sapanları at
      const art = noktalar.map((p) => Math.abs(d.nx * p[0] + d.ny * p[1] - d.c));
      const sirali = art.slice().sort((x, y) => x - y);
      const sinirArt = Math.max(1.5, 2.5 * sirali[sirali.length >> 1]);
      const iyi = noktalar.filter((_, i) => art[i] <= sinirArt);
      if (iyi.length >= 8) d = dogruUydur(iyi);
    } else {
      const vx = b[0] - a[0]; const vy = b[1] - a[1];
      const uz = Math.hypot(vx, vy);
      d = { nx: -vy / uz, ny: vx / uz, c: 0 };
      d.c = d.nx * a[0] + d.ny * a[1];
    }
    // Normal dışarı baksın, sonra aşındırma payı kadar dışarı kaydır
    if (d.nx * cx + d.ny * cy > d.c) { d.nx = -d.nx; d.ny = -d.ny; d.c = -d.c; }
    d.c += disaKaydir;
    return d;
  });
  const kose = [];
  for (let k = 0; k < 4; k++) {
    const p = kesisim(dogrular[(k + 3) % 4], dogrular[k]);
    const r = R[k];
    if (!p || Math.hypot(p[0] - r[0], p[1] - r[1]) > kisa * 0.25) kose.push([r[0], r[1]]);
    else kose.push(p);
  }
  return koseleriSirala(kose);
}

/** Köşeleri sol üst, sağ üst, sağ alt, sol alt sırasına koyar. */
export function koseleriSirala(kose) {
  const cx = kose.reduce((a, p) => a + p[0], 0) / 4;
  const cy = kose.reduce((a, p) => a + p[1], 0) / 4;
  const s = kose.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  // atan2 sırası (y aşağı): saat yönünde. Sol üst: x + y en küçük olan
  let bas = 0;
  for (let i = 1; i < 4; i++) if (s[i][0] + s[i][1] < s[bas][0] + s[bas][1]) bas = i;
  // Fiş fotoğraftaki duruşuyla bırakılır (kısa fişler enine olabilir); ters ya da yan duruyorsa yazı tanıma bulur
  return [0, 1, 2, 3].map((i) => s[(bas + i) % 4]);
}

/** Düzeltilmiş fişin piksel boyutu: kenar uzunluklarından, yazı tanıma için genişlik 1000 ile 1600 arasına getirilir. */
export function cikisBoyutu(kose) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const g = Math.max(d(kose[0], kose[1]), d(kose[3], kose[2]));
  const h = Math.max(d(kose[0], kose[3]), d(kose[1], kose[2]));
  let olcek = 1;
  if (g < 1000) olcek = Math.min(2, 1000 / g);
  if (g > 1600) olcek = 1600 / g;
  return { g: Math.max(8, Math.round(g * olcek)), h: Math.max(8, Math.round(h * olcek)), kaynakGenislik: g };
}
