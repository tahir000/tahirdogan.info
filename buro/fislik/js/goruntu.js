// Görüntü işleme temelleri: tipli diziler üzerinde, tarayıcıya ve Node'a bağımlı değil (deneme kolay olsun diye).
// RGBA: Uint8ClampedArray (canvas ImageData düzeni). Gri: Uint8Array ya da Float32Array.

/** Ayrılabilir kutu bulanıklaştırma (kenarlarda yalnız geçerli pikseller ortalanır). */
export function kutuBulanik(src, w, h, r) {
  const ara = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  if (r < 1) { out.set(src); return out; }
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let t = 0;
    let say = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) { t += src[o + x]; say++; }
    for (let x = 0; x < w; x++) {
      ara[o + x] = t / say;
      const cik = x - r;
      const gir = x + r + 1;
      if (cik >= 0) { t -= src[o + cik]; say--; }
      if (gir < w) { t += src[o + gir]; say++; }
    }
  }
  for (let x = 0; x < w; x++) {
    let t = 0;
    let say = 0;
    for (let y = 0; y <= Math.min(r, h - 1); y++) { t += ara[y * w + x]; say++; }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = t / say;
      const cik = y - r;
      const gir = y + r + 1;
      if (cik >= 0) { t -= ara[cik * w + x]; say--; }
      if (gir < h) { t += ara[gir * w + x]; say++; }
    }
  }
  return out;
}

/** Ayrılabilir en büyük (buyuk = true) ya da en küçük süzgeç, kare pencere (van Herk / Gil-Werman). */
export function ucSuzgec(src, w, h, r, buyuk = true) {
  const ara = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const sec = buyuk ? Math.max : Math.min;
  const bos = buyuk ? -Infinity : Infinity;
  const k = 2 * r + 1;
  const tek = (oku, yaz, n) => {
    // oku(i), yaz(i, v) ile 1B dizi; n uzunluk
    const g = new Float32Array(n + k);
    const hh = new Float32Array(n + k);
    const pad = (i) => (i - r >= 0 && i - r < n ? oku(i - r) : bos);
    const m = n + 2 * r;
    for (let i = 0; i < m; i++) g[i] = i % k === 0 ? pad(i) : sec(g[i - 1], pad(i));
    for (let i = m - 1; i >= 0; i--) hh[i] = i === m - 1 || (i + 1) % k === 0 ? pad(i) : sec(hh[i + 1], pad(i));
    for (let i = 0; i < n; i++) yaz(i, sec(hh[i], g[i + 2 * r] !== undefined ? g[i + 2 * r] : bos));
  };
  for (let y = 0; y < h; y++) {
    const o = y * w;
    tek((i) => src[o + i], (i, v) => { ara[o + i] = v; }, w);
  }
  for (let x = 0; x < w; x++) tek((i) => ara[i * w + x], (i, v) => { out[i * w + x] = v; }, h);
  return out;
}

/** Otsu eşiği (0..255 değerlerinin histogramından). */
export function otsu(hist) {
  let n = 0;
  let toplam = 0;
  for (let i = 0; i < 256; i++) { n += hist[i]; toplam += i * hist[i]; }
  let sB = 0;
  let wB = 0;
  let enIyi = -1;
  let esik = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = n - wB;
    if (!wF) break;
    sB += t * hist[t];
    const mB = sB / wB;
    const mF = (toplam - sB) / wF;
    const ara = wB * wF * (mB - mF) * (mB - mF);
    if (ara > enIyi) { enIyi = ara; esik = t; }
  }
  return esik;
}

/** İkili maske genişletme / aşındırma (kare pencere), maske 0/1 Uint8Array. */
export function morf(m, w, h, r, genislet) {
  if (r < 1) return m.slice();
  const ara = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let say = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) say += m[o + x];
    for (let x = 0; x < w; x++) {
      const gen = Math.min(w - 1, x + r) - Math.max(0, x - r) + 1;
      ara[o + x] = genislet ? (say > 0 ? 1 : 0) : (say === gen ? 1 : 0);
      if (x - r >= 0) say -= m[o + x - r];
      if (x + r + 1 < w) say += m[o + x + r + 1];
    }
  }
  for (let x = 0; x < w; x++) {
    let say = 0;
    for (let y = 0; y <= Math.min(r, h - 1); y++) say += ara[y * w + x];
    for (let y = 0; y < h; y++) {
      const boy = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1;
      out[y * w + x] = genislet ? (say > 0 ? 1 : 0) : (say === boy ? 1 : 0);
      if (y - r >= 0) say -= ara[(y - r) * w + x];
      if (y + r + 1 < h) say += ara[(y + r + 1) * w + x];
    }
  }
  return out;
}

/** Kenara değmeyen boşlukları doldurur (fişteki büyük siyah logo, imza gibi). */
export function deliklerDoldur(m, w, h) {
  const dis = new Uint8Array(w * h);
  const yigin = new Int32Array(w * h);
  let ust = 0;
  const it = (p) => { if (!m[p] && !dis[p]) { dis[p] = 1; yigin[ust++] = p; } };
  for (let x = 0; x < w; x++) { it(x); it((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { it(y * w); it(y * w + w - 1); }
  while (ust) {
    const p = yigin[--ust];
    const x = p % w;
    if (x > 0) it(p - 1);
    if (x < w - 1) it(p + 1);
    if (p >= w) it(p - w);
    if (p < (h - 1) * w) it(p + w);
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = dis[i] ? 0 : 1;
  return out;
}

/** Bağlı bölgeler (4 komşuluk). Dönüş: etiket dizisi (-1 boş) ve bölgelerin özeti. */
export function etiketle(m, w, h) {
  const etiket = new Int32Array(w * h).fill(-1);
  const yigin = new Int32Array(w * h);
  const bolgeler = [];
  for (let bas = 0; bas < w * h; bas++) {
    if (!m[bas] || etiket[bas] >= 0) continue;
    const id = bolgeler.length;
    let ust = 0;
    yigin[ust++] = bas;
    etiket[bas] = id;
    let alan = 0;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;
    while (ust) {
      const p = yigin[--ust];
      const x = p % w;
      const y = (p - x) / w;
      alan++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && m[p - 1] && etiket[p - 1] < 0) { etiket[p - 1] = id; yigin[ust++] = p - 1; }
      if (x < w - 1 && m[p + 1] && etiket[p + 1] < 0) { etiket[p + 1] = id; yigin[ust++] = p + 1; }
      if (y > 0 && m[p - w] && etiket[p - w] < 0) { etiket[p - w] = id; yigin[ust++] = p - w; }
      if (y < h - 1 && m[p + w] && etiket[p + w] < 0) { etiket[p + w] = id; yigin[ust++] = p + w; }
    }
    bolgeler.push({ id, alan, minX, maxX, minY, maxY });
  }
  return { etiket, bolgeler };
}

/** Konveks zarf (monoton zincir). noktalar: [[x, y], ...] */
export function konveksZarf(noktalar) {
  const p = noktalar.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const capraz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const alt = [];
  for (const q of p) {
    while (alt.length >= 2 && capraz(alt[alt.length - 2], alt[alt.length - 1], q) <= 0) alt.pop();
    alt.push(q);
  }
  const ust = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (ust.length >= 2 && capraz(ust[ust.length - 2], ust[ust.length - 1], q) <= 0) ust.pop();
    ust.push(q);
  }
  ust.pop();
  alt.pop();
  return alt.concat(ust);
}

/** En küçük alanlı dikdörtgen (konveks zarfın her kenarı yönünde dener). Dönüş: köşeler, kenar uzunlukları, açı. */
export function minAlanDikdortgen(zarf) {
  let enIyi = null;
  const n = zarf.length;
  for (let i = 0; i < n; i++) {
    const a = zarf[i];
    const b = zarf[(i + 1) % n];
    const aci = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = Math.cos(aci);
    const s = Math.sin(aci);
    let uMin = Infinity; let uMax = -Infinity; let vMin = Infinity; let vMax = -Infinity;
    for (const p of zarf) {
      const u = p[0] * c + p[1] * s;
      const v = -p[0] * s + p[1] * c;
      if (u < uMin) uMin = u; if (u > uMax) uMax = u;
      if (v < vMin) vMin = v; if (v > vMax) vMax = v;
    }
    const alan = (uMax - uMin) * (vMax - vMin);
    if (!enIyi || alan < enIyi.alan) enIyi = { alan, aci, c, s, uMin, uMax, vMin, vMax };
  }
  if (!enIyi) return null;
  const { c, s, uMin, uMax, vMin, vMax } = enIyi;
  const geri = (u, v) => [u * c - v * s, u * s + v * c];
  return {
    kose: [geri(uMin, vMin), geri(uMax, vMin), geri(uMax, vMax), geri(uMin, vMax)],
    g: uMax - uMin, h: vMax - vMin, aci: enIyi.aci, alan: enIyi.alan,
  };
}

/** Noktalara toplam en küçük kareler doğrusu: nx*x + ny*y = c (n birim normal). */
export function dogruUydur(noktalar) {
  const n = noktalar.length;
  let mx = 0; let my = 0;
  for (const p of noktalar) { mx += p[0]; my += p[1]; }
  mx /= n; my /= n;
  let sxx = 0; let syy = 0; let sxy = 0;
  for (const p of noktalar) { const dx = p[0] - mx; const dy = p[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  // En küçük özdeğerin özvektörü normaldir
  const teta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const nx = -Math.sin(teta);
  const ny = Math.cos(teta);
  return { nx, ny, c: nx * mx + ny * my };
}

export function kesisim(a, b) {
  const d = a.nx * b.ny - a.ny * b.nx;
  if (Math.abs(d) < 1e-9) return null;
  return [(a.c * b.ny - a.ny * b.c) / d, (a.nx * b.c - a.c * b.nx) / d];
}

/** 4 nokta eşlemesinden homografi: hedef (x, y) -> kaynak (u, v). Dönüş 3x3 (satır düzeni). */
export function homografi(hedef, kaynak) {
  // 8 bilinmeyenli doğrusal sistem: u = (h0 x + h1 y + h2) / (h6 x + h7 y + 1), v = ...
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = hedef[i];
    const [u, v] = kaynak[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    if (Math.abs(A[c][c]) < 1e-12) return null;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const hh = b.map((v, i) => v / A[i][i]);
  return [hh[0], hh[1], hh[2], hh[3], hh[4], hh[5], hh[6], hh[7], 1];
}

/**
 * Dörtgeni dikdörtgene düzeltir (bilinear örnekleme).
 * kaynak: RGBA, sw x sh; kose: [TL, TR, BR, BL] kaynak pikselinde; dw x dh: çıktı boyutu.
 */
export function perspektifDuzelt(kaynak, sw, sh, kose, dw, dh) {
  const H = homografi([[0, 0], [dw, 0], [dw, dh], [0, dh]], kose);
  const out = new Uint8ClampedArray(dw * dh * 4);
  if (!H) return out;
  const [a, b, c, d, e, f, g, hh] = H;
  for (let y = 0; y < dh; y++) {
    const yy = y + 0.5;
    for (let x = 0; x < dw; x++) {
      const xx = x + 0.5;
      const z = g * xx + hh * yy + 1;
      let u = (a * xx + b * yy + c) / z - 0.5;
      let v = (d * xx + e * yy + f) / z - 0.5;
      if (u < 0) u = 0; else if (u > sw - 1.001) u = sw - 1.001;
      if (v < 0) v = 0; else if (v > sh - 1.001) v = sh - 1.001;
      const x0 = u | 0;
      const y0 = v | 0;
      const fx = u - x0;
      const fy = v - y0;
      const i00 = (y0 * sw + x0) * 4;
      const i01 = i00 + 4;
      const i10 = i00 + sw * 4;
      const i11 = i10 + 4;
      const o = (y * dw + x) * 4;
      for (let k = 0; k < 3; k++) {
        const ust = kaynak[i00 + k] + (kaynak[i01 + k] - kaynak[i00 + k]) * fx;
        const alt = kaynak[i10 + k] + (kaynak[i11 + k] - kaynak[i10 + k]) * fx;
        out[o + k] = ust + (alt - ust) * fy;
      }
      out[o + 3] = 255;
    }
  }
  return out;
}

/** Kenarlardan k piksel kırpar (düzeltilmiş fişin kenarında kalan masa ve gölge çizgisi için). */
export function kenarKirp(rgba, w, h, k) {
  if (k <= 0 || w <= 2 * k + 8 || h <= 2 * k + 8) return { veri: rgba, w, h };
  const yw = w - 2 * k;
  const yh = h - 2 * k;
  const out = new Uint8ClampedArray(yw * yh * 4);
  for (let y = 0; y < yh; y++) out.set(rgba.subarray(((y + k) * w + k) * 4, ((y + k) * w + k + yw) * 4), y * yw * 4);
  return { veri: out, w: yw, h: yh };
}

/** RGBA'yı alan ortalamasıyla küçültür. */
export function kucult(rgba, w, h, hedefUzun) {
  const o = Math.min(1, hedefUzun / Math.max(w, h));
  const kw = Math.max(1, Math.round(w * o));
  const kh = Math.max(1, Math.round(h * o));
  const out = new Uint8ClampedArray(kw * kh * 4);
  const sx = w / kw;
  const sy = h / kh;
  for (let y = 0; y < kh; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < kw; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0; let g = 0; let b = 0; let n = 0;
      for (let yy = y0; yy < y1; yy++) {
        let i = (yy * w + x0) * 4;
        for (let xx = x0; xx < x1; xx++, i += 4) { r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
      }
      const o2 = (y * kw + x) * 4;
      out[o2] = r / n; out[o2 + 1] = g / n; out[o2 + 2] = b / n; out[o2 + 3] = 255;
    }
  }
  return { veri: out, w: kw, h: kh };
}

/** RGBA'yı 90 derecenin katı kadar saat yönünde döndürür. */
export function dondur(rgba, w, h, derece) {
  const d = ((derece % 360) + 360) % 360;
  if (!d) return { veri: rgba, w, h };
  const yw = d === 180 ? w : h;
  const yh = d === 180 ? h : w;
  const out = new Uint8ClampedArray(yw * yh * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let nx; let ny;
      if (d === 90) { nx = h - 1 - y; ny = x; } else if (d === 180) { nx = w - 1 - x; ny = h - 1 - y; } else { nx = y; ny = w - 1 - x; }
      const i = (y * w + x) * 4;
      const o = (ny * yw + nx) * 4;
      out[o] = rgba[i]; out[o + 1] = rgba[i + 1]; out[o + 2] = rgba[i + 2]; out[o + 3] = 255;
    }
  }
  return { veri: out, w: yw, h: yh };
}

/**
 * Belgeyi temizler: aydınlatma farkını ve gölgeyi giderir, kağıdı beyaz yapar, yazıyı koyulaştırır, kenarda kalan
 * masa parçalarını beyazlatır. mod: 'temiz' (gri), 'sb' (siyah beyaz), 'renkli'.
 */
export function temizle(rgba, w, h, mod = 'temiz') {
  const n = w * h;
  const L = new Float32Array(n);
  const C = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = rgba[j]; const g = rgba[j + 1]; const b = rgba[j + 2];
    L[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    C[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  // Arka plan (kağıdın aydınlığı): küçük ölçekte blok en büyüğü, sonra en büyük süzgeç ve yumuşatma, sonra büyütme
  const f = 8;
  const kw = Math.ceil(w / f);
  const kh = Math.ceil(h / f);
  const kucuk = new Float32Array(kw * kh);
  for (let y = 0; y < h; y++) {
    const ky = (y / f) | 0;
    for (let x = 0; x < w; x++) {
      const k = ky * kw + ((x / f) | 0);
      if (L[y * w + x] > kucuk[k]) kucuk[k] = L[y * w + x];
    }
  }
  const yumusak = kutuBulanik(ucSuzgec(kucuk, kw, kh, 5, true), kw, kh, 3);
  const zemin = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(kh - 1, Math.max(0, (y + 0.5) / f - 0.5));
    const y0 = fy | 0; const y1 = Math.min(kh - 1, y0 + 1); const ay = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(kw - 1, Math.max(0, (x + 0.5) / f - 0.5));
      const x0 = fx | 0; const x1 = Math.min(kw - 1, x0 + 1); const ax = fx - x0;
      const ust = yumusak[y0 * kw + x0] * (1 - ax) + yumusak[y0 * kw + x1] * ax;
      const alt = yumusak[y1 * kw + x0] * (1 - ax) + yumusak[y1 * kw + x1] * ax;
      zemin[y * w + x] = Math.max(40, ust * (1 - ay) + alt * ay);
    }
  }
  const norm = new Float32Array(n);
  for (let i = 0; i < n; i++) norm[i] = Math.min(255, (L[i] * 255) / zemin[i]);

  // Kenardan girilen, kağıt olmayan bölge (masa): koyu ya da renkli ve kenara bağlı
  const dis = new Uint8Array(n);
  const yigin = new Int32Array(n);
  let ust = 0;
  const kagitDegil = (p) => L[p] < 0.62 * 255 && (C[p] > 28 || norm[p] < 150 || L[p] < 110);
  const it = (p) => { if (!dis[p] && kagitDegil(p)) { dis[p] = 1; yigin[ust++] = p; } };
  for (let x = 0; x < w; x++) { it(x); it((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { it(y * w); it(y * w + w - 1); }
  while (ust) {
    const p = yigin[--ust];
    const x = p % w;
    if (x > 0) it(p - 1);
    if (x < w - 1) it(p + 1);
    if (p >= w) it(p - w);
    if (p < n - w) it(p + w);
  }
  // Kenardan çok içeri giren (yazıya ulaşmış olabilecek) dolgu kabul edilmez: yalnız kenar şeridinde kalanlar silinir
  const serit = Math.max(6, Math.round(Math.min(w, h) * 0.06));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (dis[p] && x > serit && x < w - 1 - serit && y > serit && y < h - 1 - serit) dis[p] = 0;
    }
  }

  // Kenar şeridinde (kenarın %1,2'si) kalan açık gri kağıt kenarı ve masa kırıntısı: kenara bağlıysa beyazlat
  const bant = Math.max(4, Math.round(Math.min(w, h) * 0.012));
  const it2 = (p) => { if (!dis[p] && norm[p] < 232) { dis[p] = 1; yigin[ust++] = p; } };
  for (let x = 0; x < w; x++) { it2(x); it2((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { it2(y * w); it2(y * w + w - 1); }
  while (ust) {
    const p = yigin[--ust];
    const x = p % w;
    const y = (p - x) / w;
    if (x > bant && x < w - 1 - bant && y > bant && y < h - 1 - bant) continue;
    if (x > 0) it2(p - 1);
    if (x < w - 1) it2(p + 1);
    if (p >= w) it2(p - w);
    if (p < n - w) it2(p + w);
  }

  // Siyah noktası: yazının koyu kısmı (en koyu %1)
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) if (!dis[i]) hist[norm[i] | 0]++;
  let say = 0; let siyah = 0;
  const sinir = n * 0.01;
  for (let v = 0; v < 256; v++) { say += hist[v]; if (say >= sinir) { siyah = v; break; } }
  siyah = Math.min(siyah, 120);
  const beyaz = 232;
  const out = new Uint8ClampedArray(n * 4);

  if (mod === 'sb') {
    const m = kutuBulanik(norm, w, h, 15);
    const kare = new Float32Array(n);
    for (let i = 0; i < n; i++) kare[i] = norm[i] * norm[i];
    const m2 = kutuBulanik(kare, w, h, 15);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const sd = Math.sqrt(Math.max(0, m2[i] - m[i] * m[i]));
      const esik = m[i] * (1 + 0.2 * (sd / 128 - 1));
      const v = dis[i] || norm[i] > esik || norm[i] > 225 ? 255 : 0;
      out[j] = out[j + 1] = out[j + 2] = v; out[j + 3] = 255;
    }
    return out;
  }

  const ton = new Float32Array(256);
  for (let v = 0; v < 256; v++) {
    const t = Math.min(1, Math.max(0, (v - siyah) / (beyaz - siyah)));
    ton[v] = 255 * Math.pow(t, 1.45);
  }
  if (mod === 'renkli') {
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      if (dis[i]) { out[j] = out[j + 1] = out[j + 2] = 255; out[j + 3] = 255; continue; }
      const k = 255 / zemin[i];
      for (let c = 0; c < 3; c++) out[j + c] = ton[Math.min(255, rgba[j + c] * k) | 0];
      out[j + 3] = 255;
    }
    return out;
  }
  // Gri: tonlama ve hafif keskinleştirme
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = dis[i] ? 255 : ton[norm[i] | 0];
  const bul = kutuBulanik(g, w, h, 1);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    let v = g[i] + 0.6 * (g[i] - bul[i]);
    if (v > 246) v = 255;
    out[j] = out[j + 1] = out[j + 2] = v; out[j + 3] = 255;
  }
  return out;
}
