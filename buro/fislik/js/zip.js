// Sıkıştırmasız ZIP yazıcısı (PDF'ler zaten JPEG içerir, sıkıştırma kazandırmaz). Türkçe dosya adları UTF-8.

const TABLO = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABLO[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** dosyalar: [{ ad, veri: Uint8Array }] -> ZIP baytları */
export function zipYap(dosyalar, tarih = new Date()) {
  const enc = new TextEncoder();
  const saat = (tarih.getHours() << 11) | (tarih.getMinutes() << 5) | (tarih.getSeconds() >> 1);
  const gun = ((tarih.getFullYear() - 1980) << 9) | ((tarih.getMonth() + 1) << 5) | tarih.getDate();
  const yerel = [];
  const merkez = [];
  let konum = 0;
  for (const d of dosyalar) {
    const ad = enc.encode(d.ad);
    const crc = crc32(d.veri);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint16(8, 0, true);
    h.setUint16(10, saat, true);
    h.setUint16(12, gun, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, d.veri.length, true);
    h.setUint32(22, d.veri.length, true);
    h.setUint16(26, ad.length, true);
    h.setUint16(28, 0, true);
    yerel.push(new Uint8Array(h.buffer), ad, d.veri);
    const m = new DataView(new ArrayBuffer(46));
    m.setUint32(0, 0x02014b50, true);
    m.setUint16(4, 20, true);
    m.setUint16(6, 20, true);
    m.setUint16(8, 0x0800, true);
    m.setUint16(10, 0, true);
    m.setUint16(12, saat, true);
    m.setUint16(14, gun, true);
    m.setUint32(16, crc, true);
    m.setUint32(20, d.veri.length, true);
    m.setUint32(24, d.veri.length, true);
    m.setUint16(28, ad.length, true);
    m.setUint32(42, konum, true);
    merkez.push(new Uint8Array(m.buffer), ad);
    konum += 30 + ad.length + d.veri.length;
  }
  const merkezBoyut = merkez.reduce((a, b) => a + b.length, 0);
  const son = new DataView(new ArrayBuffer(22));
  son.setUint32(0, 0x06054b50, true);
  son.setUint16(8, dosyalar.length, true);
  son.setUint16(10, dosyalar.length, true);
  son.setUint32(12, merkezBoyut, true);
  son.setUint32(16, konum, true);
  const parcalar = [...yerel, ...merkez, new Uint8Array(son.buffer)];
  const toplam = parcalar.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(toplam);
  let k = 0;
  for (const p of parcalar) { out.set(p, k); k += p.length; }
  return out;
}
