// Fişlik: tarayıcıda çalışan fiş tarayıcı. Arayüz, fotoğraf işleme akışı, yazı tanıma kuyruğu, dışa aktarma.

import * as depo from './depo.js';
import { fisleriBul, cikisBoyutu, koseleriSirala, okumaSirasi } from './bulucu.js';
import { perspektifDuzelt, temizle, dondur, kenarKirp } from './goruntu.js';
import { hazirla as ocrHazirla, fisiOku } from './ocr.js';
import { KATEGORILER, OKUYUCU_SURUM, dogrulamalar, guven } from './okuyucu.js';
import { okumaUygula, masrafTutari, masrafKdv, matrah, kismi, uyarilar, kontrolGerekli, durumYazisi, bugunYaz } from './fis.js';
import { paraYaz, paraTl, paraOku, sade } from './metin.js';
import { PdfBelge } from './pdf.js';
import { fisSayfalari, ozetSayfalari, dosyaAdi, belgeYazisi } from './ozet.js';
import { excelYap } from './xlsx.js';
import { zipYap } from './zip.js';

const SURUM = '1.0.0';
const KAYNAK_UZUN = 4096; // saklanan fotoğrafın uzun kenarı (perspektif düzeltme bundan yapılır)
const BULMA_UZUN = 1000; // fiş bulma bu boyutta çalışır

// ---- Durum ----
const durum = {
  fisler: [],
  okunan: new Set(),
  secim: null, // null ya da Set (seçim kipi)
  kucukler: new Map(),
  ilerleme: null, // { metin, oran }
  saticilar: {},
};
const kok = document.getElementById('uygulama');

// ---- Küçük yardımcılar ----
const kac = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const nefes = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const bugun = () => bugunYaz();

const SIMGE = {
  kamera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  galeri: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="15" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v11"/><path d="M3 16l4-4 3 3 3-3 5 5"/></svg>',
  belge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.2"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="16" cy="12" r="1" fill="currentColor"/></svg>',
  geri: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
};

function bildir(metin, sure = 3200) {
  const b = el(`<div class="bildirim">${kac(metin)}</div>`);
  document.body.appendChild(b);
  setTimeout(() => b.remove(), sure);
}

function ilerlemeGoster(metin, oran = null) {
  durum.ilerleme = metin ? { metin, oran } : null;
  const k = document.querySelector('.ilerleme');
  if (!k) { if (!document.querySelector('.katman')) listeCiz(); return; }
  if (!metin) { k.remove(); return; }
  k.querySelector('.m').textContent = metin;
  const c = k.querySelector('.cubuk span');
  if (c) c.style.width = oran == null ? '30%' : Math.round(oran * 100) + '%';
}

// ---- Görüntü yardımcıları (tarayıcı) ----
function kanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function bosalt(c) { if (c) { c.width = 0; c.height = 0; } }
function kanvasBlob(c, tur = 'image/jpeg', kalite = 0.9) {
  return new Promise((coz, red) => c.toBlob((b) => (b ? coz(b) : red(new Error('Görüntü kaydedilemedi'))), tur, kalite));
}
function veridenKanvas(veri, w, h) {
  const c = kanvas(w, h);
  c.getContext('2d').putImageData(new ImageData(veri, w, h), 0, 0);
  return c;
}
async function blobdanKanvas(blob, enUzun = Infinity) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const o = Math.min(1, enUzun / Math.max(img.naturalWidth, img.naturalHeight));
    const c = kanvas(Math.round(img.naturalWidth * o), Math.round(img.naturalHeight * o));
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
const kanvasVeri = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
function olcekliKanvas(kaynak, o) {
  const c = kanvas(Math.max(1, Math.round(kaynak.width * o)), Math.max(1, Math.round(kaynak.height * o)));
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(kaynak, 0, 0, c.width, c.height);
  return c;
}

// ---- Satıcı hafızası: VKN'ye göre düzeltilmiş unvan ve kategori ----
const BASLANGIC_SATICILAR = {
  '0010800363': { firma: 'ADALET TEŞKİLATINI GÜÇLENDİRME VAKFI KEŞİF İCRA ARAÇLARI İKTİSADİ İŞLETMESİ', kategori: 'Dava ve icra masrafı' },
};
function saticiUygula(f) {
  if (!f.vkn) return f;
  const s = durum.saticilar[f.vkn];
  if (!s) return f;
  return { ...f, firma: s.firma || f.firma, kategori: s.kategori || f.kategori };
}
async function saticiOgren(f) {
  if (!f.vkn || !f.firma) return;
  durum.saticilar[f.vkn] = { firma: f.firma, kategori: f.kategori };
  await depo.ayarKaydet('saticilar', durum.saticilar);
}

// ---- Fiş görselleri ----
/** Kaynak fotoğraftan fişi keser, döndürür, temizler; ham, temiz ve küçük görselleri saklar. */
async function gorselleriUret(f, kaynakKanvas, kaynakVeri) {
  const { g, h } = cikisBoyutu(f.kose);
  let ham = perspektifDuzelt(kaynakVeri, kaynakKanvas.width, kaynakKanvas.height, f.kose, g, h);
  let w = g; let hh = h;
  // Kenarda kalan masa ve kağıt kenarı gölgesi: birkaç piksel içeriden kırp
  { const kk = kenarKirp(ham, w, hh, Math.round(w * 0.006) + 2); ham = kk.veri; w = kk.w; hh = kk.h; }
  if (f.don) { const d = dondur(ham, w, hh, f.don); ham = d.veri; w = d.w; hh = d.h; }
  await nefes();
  const temiz = temizle(ham, w, hh, f.mod || 'temiz');
  const hamK = veridenKanvas(ham, w, hh);
  const temizK = veridenKanvas(temiz, w, hh);
  const kucukK = olcekliKanvas(temizK, Math.min(1, 360 / w));
  const [hamB, temizB, kucukB] = await Promise.all([kanvasBlob(hamK, 'image/jpeg', 0.92), kanvasBlob(temizK, 'image/jpeg', f.mod === 'sb' ? 0.8 : 0.86), kanvasBlob(kucukK, 'image/jpeg', 0.8)]);
  await Promise.all([depo.dosyaKaydet('ham:' + f.id, hamB), depo.dosyaKaydet('temiz:' + f.id, temizB), depo.dosyaKaydet('kucuk:' + f.id, kucukB)]);
  kucukGuncelle(f.id, kucukB);
  bosalt(hamK); bosalt(temizK); bosalt(kucukK);
  return { ...f, genislik: w, yukseklik: hh };
}

function kucukGuncelle(id, blob) {
  const eski = durum.kucukler.get(id);
  if (eski) URL.revokeObjectURL(eski);
  if (blob) durum.kucukler.set(id, URL.createObjectURL(blob)); else durum.kucukler.delete(id);
}

/** Kayıtlı fotoğraftan yeniden üretim (döndürme, görüntü kipi, kırpma değişince). */
async function yenidenUret(f) {
  const blob = await depo.dosyaAl('kaynak:' + f.kaynakId);
  if (!blob) throw new Error('Kaynak fotoğraf bulunamadı');
  const k = await blobdanKanvas(blob);
  const v = kanvasVeri(k);
  const yeni = await gorselleriUret(f, k, v);
  bosalt(k);
  return yeni;
}

// ---- Fotoğraf ekleme ----
const fotoKuyrugu = [];
let fotoIsleniyor = false;

async function fotograflariAl(dosyalar) {
  for (const d of dosyalar) fotoKuyrugu.push(d);
  if (fotoIsleniyor) return;
  fotoIsleniyor = true;
  try {
    while (fotoKuyrugu.length) {
      const dosya = fotoKuyrugu.shift();
      try { await fotografiIsle(dosya, fotoKuyrugu.length); } catch (e) { console.error(e); bildir('Fotoğraf açılamadı: ' + (e.message || e)); }
    }
  } finally { fotoIsleniyor = false; ilerlemeGoster(null); }
}

async function fotografiIsle(dosya, kalan) {
  ilerlemeGoster('Fotoğraf açılıyor' + (kalan ? ` (${kalan} fotoğraf daha var)` : ''), 0.2);
  await nefes();
  const k = await blobdanKanvas(dosya, KAYNAK_UZUN);
  ilerlemeGoster('Fişler aranıyor', 0.5);
  await nefes();
  const o = Math.min(1, BULMA_UZUN / Math.max(k.width, k.height));
  const kucuk = olcekliKanvas(k, o);
  let kutular = [];
  const tamVeri = kanvasVeri(k);
  try {
    const tam = { veri: tamVeri, w: k.width, h: k.height };
    kutular = fisleriBul(kanvasVeri(kucuk), kucuk.width, kucuk.height, { tam }).map((q) => q.kose.map(([x, y]) => [x / o, y / o]));
  } catch (e) { console.error(e); }
  bosalt(kucuk);
  ilerlemeGoster(null);
  const secilen = await ayirmaEkrani(k, kutular, { yeni: true });
  if (!secilen || !secilen.length) { bosalt(k); return; }
  // Elle eklenen kutular da okuma sırasına girer (satır satır, soldan sağa)
  const sonuc = okumaSirasi(secilen.map((kose) => ({ kose }))).map((q) => q.kose);
  // Kaynağı sakla, her fişi kes ve temizle
  const kaynakId = yeniId();
  ilerlemeGoster(`${sonuc.length} fiş hazırlanıyor`, 0.1);
  const kaynakB = await kanvasBlob(k, 'image/jpeg', 0.92);
  await depo.dosyaKaydet('kaynak:' + kaynakId, kaynakB);
  const veri = tamVeri;
  const zaman = Date.now();
  for (let i = 0; i < sonuc.length; i++) {
    ilerlemeGoster(`${sonuc.length} fiş hazırlanıyor (${i + 1})`, (i + 0.5) / sonuc.length);
    await nefes();
    let f = { id: yeniId(), eklenme: zaman + i, kaynakId, kose: sonuc[i], don: 0, mod: 'temiz', okundu: false, kategori: 'Diğer', kalemler: [], firma: '' };
    f = await gorselleriUret(f, k, veri);
    await depo.fisKaydet(f);
    durum.fisler.push(f);
    durum.okunan.add(f.id);
    listeCiz();
    okumaKuyrugunaEkle(f.id);
  }
  bosalt(k);
  ilerlemeGoster(null);
  listeCiz();
  if (sonuc.length > 1) bildir(`${sonuc.length} fiş eklendi, tutarlar okunuyor`);
}

// ---- Yazı tanıma kuyruğu ----
const okumaKuyrugu = [];
let okumaCalisiyor = false;

function okumaKuyrugunaEkle(id) {
  if (!okumaKuyrugu.includes(id)) okumaKuyrugu.push(id);
  durum.okunan.add(id);
  kartGuncelle(id);
  okumayiCalistir();
}

async function okumayiCalistir() {
  if (okumaCalisiyor) return;
  okumaCalisiyor = true;
  try {
    try {
      await ocrHazirla((oran, metin) => ilerlemeGoster(metin, oran));
    } catch (e) {
      console.error(e);
      bildir('Yazı tanıma başlatılamadı. İnternet bağlantısını denetleyip sayfayı yenile.');
      okumaKuyrugu.length = 0;
      durum.okunan.clear();
      listeCiz();
      return;
    }
    ilerlemeGoster(null);
    while (okumaKuyrugu.length) {
      const id = okumaKuyrugu[0];
      const kalan = okumaKuyrugu.length;
      if (!document.querySelector('.katman')) ilerlemeGoster(`Tutarlar okunuyor (${kalan} belge)`, null);
      try { await fisiOkuVeKaydet(id); } catch (e) { console.error(e); }
      okumaKuyrugu.shift();
      durum.okunan.delete(id);
      kartGuncelle(id);
      fisEkraniniTazele(id);
    }
    ilerlemeGoster(null);
  } finally {
    okumaCalisiyor = false;
    if (!document.querySelector('.katman')) listeCiz();
  }
}

async function fisiOkuVeKaydet(id) {
  let f = durum.fisler.find((x) => x.id === id);
  if (!f) return;
  const temizB = await depo.dosyaAl('temiz:' + id);
  if (!temizB) return;
  const k = await blobdanKanvas(temizB);
  // Yazı tanıma dar görüntüde zayıflar: en az 1000 piksel genişlik
  const okunacak = k.width < 1000 ? olcekliKanvas(k, 1000 / k.width) : k;
  const ikinci = async () => {
    const hamB = await depo.dosyaAl('ham:' + id);
    const hk = await blobdanKanvas(hamB);
    const sb = temizle(kanvasVeri(hk), hk.width, hk.height, 'sb');
    const c = veridenKanvas(sb, hk.width, hk.height);
    const o = Math.max(1.3, 1300 / hk.width);
    const buyuk = olcekliKanvas(c, Math.min(2, o));
    bosalt(hk); bosalt(c);
    return buyuk;
  };
  const r = await fisiOku(okunacak, ikinci);
  f = durum.fisler.find((x) => x.id === id);
  if (!f || f.elle) return; // okunurken silinmiş ya da elle düzeltilmiş
  let yeni = okumaUygula(f, r.okuma, r.not);
  yeni.genislikMm = r.genislikMm;
  yeni.hamMetin = r.ham;
  yeni = saticiUygula(yeni);
  if (r.don) {
    yeni.don = ((f.don || 0) + r.don) % 360;
    try { yeni = await yenidenUret(yeni); } catch (e) { console.error(e); }
  }
  bosalt(k);
  await fisGuncelle(yeni);
}

async function fisGuncelle(f) {
  const i = durum.fisler.findIndex((x) => x.id === f.id);
  if (i >= 0) durum.fisler[i] = f;
  await depo.fisKaydet(f);
}

// ---- Liste ekranı ----
function gorunenFisler() { return durum.fisler; }

function listeCiz() {
  const fisler = gorunenFisler();
  const secim = durum.secim;
  const hedef = secim && secim.size ? fisler.filter((f) => secim.has(f.id)) : fisler;
  const ust = secim
    ? `<header class="ust"><button class="dugme-metin" data-e="secim-bitir">Bitti</button><h2>${secim.size} seçili</h2>
        <button class="dugme-metin" data-e="hepsini-sec">Tümü</button><button class="dugme-metin" data-e="secili-sil" ${secim.size ? '' : 'disabled'}>Sil</button></header>`
    : `<header class="ust"><h1>Fişlik</h1>${fisler.length ? '<button class="dugme-metin" data-e="secim-ac">Seç</button>' : ''}
        <button class="dugme-simge" data-e="menu" aria-label="Menü">${SIMGE.menu}</button></header>`;
  const serit = seritHtml();
  const ilerleme = durum.ilerleme ? `<div class="ilerleme"><span class="m">${kac(durum.ilerleme.metin)}</span><div class="cubuk"><span style="width:${durum.ilerleme.oran == null ? 30 : Math.round(durum.ilerleme.oran * 100)}%"></span></div></div>` : '';
  const govde = fisler.length ? `<main class="izgara">${fisler.map(kartHtml).join('')}</main>` : bosHtml();
  const alt = `<footer class="alt-cubuk">
      ${fisler.length ? `<div class="satir"><button class="dugme" data-e="aktar">${SIMGE.belge}${secim && secim.size ? `Seçilenlerden PDF (${secim.size})` : `PDF hazırla (${fisler.length})`}</button></div>` : ''}
      <div class="satir"><button class="dugme birincil" data-e="kamera">${SIMGE.kamera}Fotoğraf çek</button><button class="dugme" data-e="galeri">${SIMGE.galeri}Galeriden</button></div>
    </footer>`;
  kok.innerHTML = ust + serit + ilerleme + govde + alt;
}

function seritHtml() {
  const fisler = gorunenFisler();
  if (!fisler.length) return '';
  const secim = durum.secim;
  const hedef = secim && secim.size ? fisler.filter((f) => secim.has(f.id)) : fisler;
  const toplam = hedef.reduce((a, f) => a + masrafTutari(f), 0);
  const kdv = hedef.reduce((a, f) => a + masrafKdv(f), 0);
  const bekleyen = hedef.filter((f) => kontrolGerekli(f, bugun())).length;
  const okunan = durum.okunan.size;
  return `<div class="serit"><b>${hedef.length} belge</b> · toplam <b>${paraTl(toplam)}</b> · KDV <b>${paraTl(kdv)}</b>
      ${okunan ? `<br>${okunan} belge okunuyor` : ''}${bekleyen ? `<br><span class="uyari">${bekleyen} belge kontrol bekliyor: turuncu işaretlilere dokunup bak</span>` : ''}</div>`;
}

function kartHtml(f) {
  const okunuyor = durum.okunan.has(f.id);
  const kontrol = kontrolGerekli(f, bugun());
  const dogru = f.okundu && !kontrol && !f.masrafDisi && f.toplam != null;
  const secili = durum.secim && durum.secim.has(f.id);
  const url = durum.kucukler.get(f.id);
  const rozet = okunuyor ? '' : kontrol ? '<span class="rozet kontrol">Kontrol et</span>' : dogru ? '<span class="rozet tamam">✓</span>' : '';
  return `<button class="kart${secili ? ' secili' : ''}" data-e="kart" data-id="${f.id}">
      <div class="gorsel">${url ? `<img src="${url}" alt="">` : ''}${rozet}${durum.secim ? '<span class="isaret"></span>' : ''}
        ${okunuyor ? '<div class="bekle"><div class="donen"></div></div>' : ''}</div>
      <div class="ad">${kac(f.firma || (okunuyor ? 'Okunuyor…' : f.okundu ? 'Satıcı okunamadı' : 'Sırada'))}</div>
      <div class="alt">${kac([f.tarih, okunuyor ? null : durumYazisi(f, false)].filter(Boolean).join(' · '))}</div>
    </button>`;
}

function kartGuncelle(id) {
  const k = kok.querySelector(`.kart[data-id="${id}"]`);
  const f = durum.fisler.find((x) => x.id === id);
  if (!k || !f) return;
  k.replaceWith(el(kartHtml(f)));
  const s = kok.querySelector('.serit');
  if (s) s.replaceWith(el(seritHtml()));
}

function bosHtml() {
  return `<div class="bos">
    <svg class="cizim" viewBox="0 0 320 170" role="img" aria-label="Koyu zemin üstünde yan yana dizilmiş fişler">
      <rect width="320" height="170" rx="16" fill="#3b3a3e"/>
      ${[0, 1, 2, 3].map((i) => `<g transform="translate(${34 + i * 68} ${22 + (i % 2) * 8}) rotate(${[-3, 2, -1, 3][i]})"><rect width="52" height="${118 - (i % 2) * 14}" rx="2" fill="#f6f5f1"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((j) => `<rect x="7" y="${12 + j * 11}" width="${j % 3 === 2 ? 22 : 38}" height="3" rx="1.5" fill="#9a9a9e"/>`).join('')}</g>`).join('')}
    </svg>
    <h2>Fişlerini yan yana koy, tek fotoğraf çek</h2>
    <ul>
      <li>Fişleri <b>koyu bir zemine</b> (koyu masa, dosya kapağı) diz; aralarında biraz boşluk bırak, üst üste binmesinler.</li>
      <li>Telefonu <b>tam üstten</b> tut; bir fotoğrafa 4 ile 6 fiş en iyi sonucu verir.</li>
      <li>Fişlik her fişi ayrı keser, eğikliği düzeltir, temizler ve tutarı, KDV'yi, fatura numarasını okur. Sayılar birbirini tutmazsa "Kontrol et" der.</li>
      <li>Bitince her fişi ayrı PDF olarak ya da tek PDF'te, muhasebe özeti ve Excel listesiyle paylaş.</li>
    </ul>
    <p>Fişler yalnız bu telefonda işlenir ve saklanır; hiçbir sunucuya gönderilmez.</p>
  </div>`;
}

// ---- Ayırma (köşe düzeltme) ekranı ----
/**
 * Fotoğrafı ve bulunan dörtgenleri gösterir; kullanıcı köşeleri düzeltir, kutu ekler ya da siler.
 * Dönüş: onaylanan dörtgenler (kaynak pikselinde) ya da vazgeçilirse null.
 */
function ayirmaEkrani(kaynakKanvas, kutular, { yeni = true, baslik = null } = {}) {
  return new Promise((coz) => {
    const W = kaynakKanvas.width;
    const H = kaynakKanvas.height;
    const varsayilan = () => { const m = Math.min(W, H) * 0.06; return [[m, m], [W - m, m], [W - m, H - m], [m, H - m]]; };
    let liste = kutular.length ? kutular.map((k) => k.map((p) => p.slice())) : (yeni ? [varsayilan()] : []);
    let secili = -1;
    const k = el(`<div class="katman ayir">
        <header class="ust"><button class="dugme-metin" data-e="vazgec">Vazgeç</button><h2></h2><button class="dugme-metin" data-e="ekle">Fiş ekle</button></header>
        <div class="alan"><div class="sahne"><img alt="Fotoğraf"><svg class="ust-katman" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"></svg></div><div class="buyutec gizli"></div></div>
        <div class="alt"><div class="ipucu"></div><div class="satir" style="display:flex;gap:10px"><button class="dugme" data-e="sil">Seçili kutuyu sil</button><button class="dugme birincil" data-e="tamam"></button></div></div>
      </div>`);
    document.body.appendChild(k);
    const img = k.querySelector('img');
    const svg = k.querySelector('svg');
    const sahne = k.querySelector('.sahne');
    const alan = k.querySelector('.alan');
    const buyutec = k.querySelector('.buyutec');
    let gorselUrl = null;
    kaynakKanvas.toBlob((b) => { gorselUrl = URL.createObjectURL(b); img.src = gorselUrl; buyutec.style.backgroundImage = `url(${gorselUrl})`; }, 'image/jpeg', 0.85);
    const yerlestir = () => {
      const o = Math.min(alan.clientWidth / W, alan.clientHeight / H);
      sahne.style.width = W * o + 'px';
      sahne.style.height = H * o + 'px';
      img.style.width = '100%';
      img.style.height = '100%';
      ciz();
    };
    const olcek = () => W / (sahne.getBoundingClientRect().width || W);
    const ciz = () => {
      const s = olcek();
      const r = 11 * s;
      svg.innerHTML = liste.map((q, i) => {
        const cx = q.reduce((a, p) => a + p[0], 0) / 4;
        const cy = q.reduce((a, p) => a + p[1], 0) / 4;
        return `<polygon class="kutu${i === secili ? ' secili' : ''}" data-k="${i}" points="${q.map((p) => p.join(',')).join(' ')}"/>` +
          `<text class="kutu-no" x="${cx}" y="${cy}" font-size="${28 * s}" text-anchor="middle" dominant-baseline="middle">${i + 1}</text>` +
          (i === secili || liste.length === 1 ? q.map((p, j) => `<circle class="tutamak" data-k="${i}" data-j="${j}" cx="${p[0]}" cy="${p[1]}" r="${r}"/>`).join('') : '');
      }).join('');
      k.querySelector('h2').textContent = baslik || (liste.length ? `${liste.length} fiş` : 'Fiş bulunamadı');
      const tamam = k.querySelector('[data-e="tamam"]');
      tamam.textContent = yeni ? (liste.length ? `${liste.length} fişi ekle` : 'Ekle') : 'Kaydet';
      tamam.disabled = !liste.length;
      k.querySelector('[data-e="sil"]').disabled = secili < 0;
      k.querySelector('.ipucu').textContent = liste.length
        ? (secili >= 0 || liste.length === 1 ? 'Köşeleri fişin köşesine sürükle; kutuyu içinden tutup taşıyabilirsin.' : 'Kutular doğruysa ekle. Düzeltmek için kutuya dokun; eksik fiş için "Fiş ekle".')
        : 'Fiş bulunamadı. "Fiş ekle" ile kutuyu kendin yerleştir ya da fişleri koyu zemine koyup yeniden çek.';
    };
    const bitir = (sonuc) => {
      window.removeEventListener('resize', yerlestir);
      if (gorselUrl) URL.revokeObjectURL(gorselUrl);
      k.remove();
      coz(sonuc);
    };
    k.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]');
      if (!b) return;
      const ne = b.dataset.e;
      if (ne === 'vazgec') bitir(null);
      else if (ne === 'tamam') bitir(liste.map((q) => koseleriSirala(q)));
      else if (ne === 'sil' && secili >= 0) { liste.splice(secili, 1); secili = -1; ciz(); }
      else if (ne === 'ekle') {
        const g = W * 0.22; const h = H * 0.5; const x = W / 2 - g / 2 + (liste.length % 3) * W * 0.04; const y = H / 2 - h / 2;
        liste.push([[x, y], [x + g, y], [x + g, y + h], [x, y + h]]);
        secili = liste.length - 1;
        ciz();
      }
    });
    // Sürükleme
    let tut = null;
    const nokta = (e) => {
      const r = sahne.getBoundingClientRect();
      return [Math.max(0, Math.min(W, (e.clientX - r.left) * (W / r.width))), Math.max(0, Math.min(H, (e.clientY - r.top) * (H / r.height)))];
    };
    const buyutecGoster = (e, p) => {
      const r = sahne.getBoundingClientRect();
      const ar = alan.getBoundingClientRect();
      const zum = 2.5;
      buyutec.classList.remove('gizli');
      buyutec.style.backgroundSize = `${r.width * zum}px ${r.height * zum}px`;
      const bx = (p[0] / W) * r.width * zum - 55;
      const by = (p[1] / H) * r.height * zum - 55;
      buyutec.style.backgroundPosition = `${-bx}px ${-by}px`;
      let lx = e.clientX - ar.left - 55;
      let ly = e.clientY - ar.top - 150;
      if (ly < 0) ly = e.clientY - ar.top + 40;
      buyutec.style.left = Math.max(0, Math.min(ar.width - 110, lx)) + 'px';
      buyutec.style.top = ly + 'px';
    };
    svg.addEventListener('pointerdown', (e) => {
      const t = e.target;
      if (t.classList.contains('tutamak')) {
        tut = { k: +t.dataset.k, j: +t.dataset.j };
        secili = tut.k;
        svg.setPointerCapture(e.pointerId);
        buyutecGoster(e, liste[tut.k][tut.j]);
        ciz();
        e.preventDefault();
      } else if (t.classList.contains('kutu')) {
        const i = +t.dataset.k;
        tut = { k: i, tasi: nokta(e) };
        secili = i;
        svg.setPointerCapture(e.pointerId);
        ciz();
        e.preventDefault();
      } else { secili = -1; ciz(); }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!tut) return;
      const p = nokta(e);
      if (tut.j !== undefined) { liste[tut.k][tut.j] = p; buyutecGoster(e, p); }
      else { const dx = p[0] - tut.tasi[0]; const dy = p[1] - tut.tasi[1]; liste[tut.k] = liste[tut.k].map(([x, y]) => [x + dx, y + dy]); tut.tasi = p; }
      ciz();
    });
    const birak = () => { tut = null; buyutec.classList.add('gizli'); };
    svg.addEventListener('pointerup', birak);
    svg.addEventListener('pointercancel', birak);
    window.addEventListener('resize', yerlestir);
    img.addEventListener('load', yerlestir);
    requestAnimationFrame(yerlestir);
  });
}

// ---- Fiş ekranı ----
let acikFisId = null;

async function fisEkrani(id) {
  const f = durum.fisler.find((x) => x.id === id);
  if (!f) return;
  acikFisId = id;
  const k = el(`<div class="katman fis-ekrani"><header class="ust"><button class="dugme-metin" data-e="kapat">‹ Geri</button><h2>Belge</h2><button class="dugme-metin" data-e="fis-sil" style="color:#d70015">Sil</button></header><div class="icerik"></div></div>`);
  document.body.appendChild(k);
  k.addEventListener('click', fisEkraniTik);
  k.addEventListener('change', fisEkraniDegisim);
  k.addEventListener('input', fisEkraniGirdi);
  await fisEkraniniCiz();
}

let fisGorselUrl = null;
async function fisEkraniniCiz() {
  const k = document.querySelector('.fis-ekrani');
  const f = durum.fisler.find((x) => x.id === acikFisId);
  if (!k || !f) return;
  const okunuyor = durum.okunan.has(f.id);
  const b = await depo.dosyaAl('temiz:' + f.id);
  if (fisGorselUrl) URL.revokeObjectURL(fisGorselUrl);
  fisGorselUrl = b ? URL.createObjectURL(b) : null;
  const icerik = k.querySelector('.icerik');
  const kaydirma = icerik.scrollTop;
  icerik.innerHTML = `
    <div class="fis-gorsel" data-e="buyut">${fisGorselUrl ? `<img src="${fisGorselUrl}" alt="Fişin temizlenmiş görüntüsü">` : ''}</div>
    <div class="not-kucuk">Büyütmek için görüntüye dokun</div>
    <div class="arac-satiri">
      <div class="parcali" style="flex:1 1 100%">${[['temiz', 'Temiz'], ['sb', 'Siyah beyaz'], ['renkli', 'Renkli']].map(([m, a]) => `<button data-e="mod" data-mod="${m}" class="${(f.mod || 'temiz') === m ? 'secili' : ''}">${a}</button>`).join('')}</div>
      <button class="dugme" data-e="dondur">Döndür</button>
      <button class="dugme" data-e="kirp">Kırpmayı düzelt</button>
      <button class="dugme" data-e="yeniden-oku" ${okunuyor ? 'disabled' : ''}>Yeniden oku</button>
    </div>
    ${okunuyor ? '<div class="bolum"><div style="display:flex;gap:10px;align-items:center"><div class="donen koyu"></div>Okunuyor…</div></div>' : dogrulamaHtml(f)}
    ${tutarHtml(f)}
    <div class="baslik-k">Belge</div>
    <div class="alanlar">
      ${alan('firma', 'Satıcı unvanı', f.firma, { tam: true })}
      ${alan('vkn', 'VKN / TCKN', f.vkn, { mod: 'numeric' })}
      ${alan('vergiDairesi', 'Vergi dairesi', f.vergiDairesi)}
      <div class="alan-k"><label>Belge türü</label><select data-alan="belgeTuru">${['Fiş', 'e-Arşiv Fatura', 'e-Fatura', 'Fatura', 'Makbuz', 'Serbest meslek makbuzu', 'Gider pusulası'].map((t) => `<option ${f.belgeTuru === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${alan('belgeNo', 'Belge no', f.belgeNo)}
      ${alan('tarih', 'Tarih (gg.aa.yyyy)', f.tarih, { mod: 'numeric', desen: '\\d{2}\\.\\d{2}\\.\\d{4}' })}
      ${alan('saat', 'Saat', f.saat)}
      ${alan('toplam', 'Toplam, KDV dahil (TL)', f.toplam != null ? paraYaz(f.toplam) : '', { para: true, mod: 'decimal' })}
      ${alan('kdv', 'KDV (TL)', f.kdv != null ? paraYaz(f.kdv) : '', { para: true, mod: 'decimal' })}
      <div class="alan-k"><label>KDV oranı</label><select data-alan="kdvOrani"><option value="">Bilinmiyor ya da çeşitli</option>${[0, 1, 10, 20].map((o) => `<option value="${o}" ${f.kdvOrani === o ? 'selected' : ''}>%${o}</option>`).join('')}</select></div>
      <div class="alan-k"><label>Matrah (KDV hariç)</label><input value="${kac(paraYaz(matrah(f)))}" disabled></div>
      ${alan('odeme', 'Ödeme', f.odeme)}
      ${alan('dosyaNo', 'Dosya no', f.dosyaNo)}
      ${alan('birim', 'Birim (icra, mahkeme)', f.birim, { tam: true })}
      ${alan('not', 'Not (muhasebeci için, ör. müvekkil, dosya)', f.not, { tam: true })}
    </div>
    <div class="baslik-k">Kategori</div>
    <div class="cipler">${KATEGORILER.map((c) => `<button class="cip ${f.kategori === c ? 'secili' : ''}" data-e="kategori" data-k="${kac(c)}">${kac(c)}</button>`).join('')}</div>
    <div class="anahtar-satir" style="border:0;margin:0 0 6px"><span>Belgenin tamamı masraf dışı</span><label class="anahtar"><input type="checkbox" data-alan="masrafDisi" ${f.masrafDisi ? 'checked' : ''}><span></span></label></div>
    ${kalemlerHtml(f)}
    ${f.hamMetin ? `<details style="margin-top:18px"><summary class="baslik-k" style="display:inline">Okunan metin</summary><pre style="white-space:pre-wrap;font-size:12px;color:var(--gri)">${kac(f.hamMetin[0].join('\n'))}</pre></details>` : ''}
  `;
  icerik.scrollTop = kaydirma;
}

function alan(ad, etiket, deger, { tam = false, mod = 'text', para = false, desen = null } = {}) {
  return `<div class="alan-k${tam ? ' tam' : ''}"><label>${kac(etiket)}</label><input data-alan="${ad}" ${para ? 'data-para="1"' : ''} inputmode="${mod}" ${desen ? `pattern="${desen}"` : ''} value="${kac(deger ?? '')}" autocomplete="off"></div>`;
}

function dogrulamaHtml(f) {
  if (!f.okundu) return '';
  const d = dogrulamalar(f);
  const u = uyarilar(f, bugun());
  const g = guven(f);
  const sinif = f.masrafDisi ? '' : u.length ? 'uyari' : 'tamam';
  const baslik = f.masrafDisi ? 'Masraf dışı' : u.length ? 'Kontrol et' : g === 'yuksek' ? 'Sayılar birbirini doğruluyor' : 'Tutarlı';
  const satirlar = d.map((x) => `<li><span class="i ${x.tutuyor ? 'var' : 'yok'}">${x.tutuyor ? '✓' : '✗'}</span><span>${kac(x.ad)} <span class="acik">${kac(x.aciklama)}</span></span></li>`);
  for (const x of u) if (!d.some((y) => x.startsWith(y.ad.replace(/ tutuyor$| aynı$| çıkıyor$/, '')))) satirlar.push(`<li><span class="i yok">!</span><span>${kac(x)}</span></li>`);
  return `<div class="bolum ${sinif}"><h3>${baslik}</h3>
      ${d.length ? '' : '<div style="font-size:14px;color:var(--gri)">Fişte toplamı doğrulayacak başka bilgi (ara toplam, yazıyla tutar, ödenen tutar) okunamadı.</div>'}
      <ul>${satirlar.join('')}</ul>
      ${u.length ? '<div style="font-size:13px;color:var(--gri);margin-top:8px">Görüntüyle karşılaştır; yanlış olanı aşağıda düzelt.</div>' : ''}
      <div class="anahtar-satir"><span>Kontrol ettim, değerler doğru</span><label class="anahtar"><input type="checkbox" data-alan="kontrolEdildi" ${f.kontrolEdildi ? 'checked' : ''}><span></span></label></div>
    </div>`;
}

function tutarHtml(f) {
  return `<div class="buyuk-tutar"><div><span>Masraf (KDV dahil)</span><b>${paraTl(masrafTutari(f))}</b></div><div><span>KDV</span><b>${paraTl(masrafKdv(f))}</b></div><div><span>Matrah</span><b>${paraTl(matrah(f))}</b></div></div>`;
}

function kalemlerHtml(f) {
  const l = f.kalemler || [];
  return `<div class="baslik-k">Kalemler</div>
    <div style="font-size:13px;color:var(--gri);margin-bottom:4px">${l.length ? 'İşaretli kalemler masraf sayılır. Sigara, alkol gibi kişisel görünenler işaretsiz gelir; son kararı muhasebecin verir.' : 'Satır okunamadı; belgenin toplamı masraf sayılır.'}</div>
    ${l.map((x, i) => `<label class="kalem"><input type="checkbox" data-kalem="${i}" ${x.masraf ? 'checked' : ''} ${f.masrafDisi ? 'disabled' : ''}><span class="ad">${kac(x.ad)}</span>${x.kdvOrani != null ? `<span class="oran">%${x.kdvOrani}</span>` : ''}<b>${paraYaz(x.tutar)}</b></label>`).join('')}`;
}

function fisEkraniniTazele(id) { if (acikFisId === id && document.querySelector('.fis-ekrani')) fisEkraniniCiz(); }

async function elleDegistir(degisim, { yenidenCiz = true, ogren = false } = {}) {
  const f = durum.fisler.find((x) => x.id === acikFisId);
  if (!f) return;
  let yeni = { ...f, ...degisim, elle: true };
  if ('toplam' in degisim || 'kdv' in degisim) yeni.okumaNotu = '';
  if (!('kontrolEdildi' in degisim) && ('toplam' in degisim || 'kdv' in degisim)) yeni.kontrolEdildi = false;
  await fisGuncelle(yeni);
  if (ogren) await saticiOgren(yeni);
  if (yenidenCiz) await fisEkraniniCiz();
}

let girdiZamanlayici = null;
function fisEkraniGirdi(e) {
  const t = e.target;
  if (!t.dataset.alan || t.type === 'checkbox' || t.tagName === 'SELECT') return;
  if (t.dataset.para) t.classList.toggle('hatali', !!t.value.trim() && paraOku(t.value) == null);
}

async function fisEkraniDegisim(e) {
  const t = e.target;
  const f = durum.fisler.find((x) => x.id === acikFisId);
  if (!f) return;
  if (t.dataset.kalem !== undefined) {
    const kalemler = f.kalemler.map((x, i) => (i === +t.dataset.kalem ? { ...x, masraf: t.checked } : x));
    return elleDegistir({ kalemler });
  }
  const ad = t.dataset.alan;
  if (!ad) return;
  if (t.type === 'checkbox') return elleDegistir({ [ad]: t.checked });
  if (ad === 'kdvOrani') return elleDegistir({ kdvOrani: t.value === '' ? null : +t.value });
  if (t.dataset.para) {
    const v = t.value.trim() ? paraOku(t.value) : null;
    if (t.value.trim() && v == null) return;
    return elleDegistir({ [ad]: v });
  }
  let v = t.value.trim();
  if (ad === 'tarih' && v) {
    const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(v);
    if (m) v = `${m[1].padStart(2, '0')}.${m[2].padStart(2, '0')}.${m[3].length === 2 ? '20' + m[3] : m[3]}`;
  }
  return elleDegistir({ [ad]: v || null }, { ogren: ad === 'firma' });
}

async function fisEkraniTik(e) {
  const b = e.target.closest('[data-e]');
  if (!b) return;
  const f = durum.fisler.find((x) => x.id === acikFisId);
  const ne = b.dataset.e;
  if (ne === 'kapat') { fisEkraniniKapat(); return; }
  if (!f) return;
  if (ne === 'buyut') b.classList.toggle('buyuk');
  else if (ne === 'kategori') await elleDegistir({ kategori: b.dataset.k }, { ogren: true });
  else if (ne === 'fis-sil') {
    if (!confirm('Bu belge silinsin mi? Görüntüsü ve bilgileri bu telefondan kalıcı olarak silinir.')) return;
    await fisleriSil([f.id]);
    fisEkraniniKapat();
  } else if (ne === 'mod' || ne === 'dondur') {
    const degisim = ne === 'mod' ? { mod: b.dataset.mod } : { don: ((f.don || 0) + 90) % 360 };
    b.disabled = true;
    try {
      const yeni = await yenidenUret({ ...f, ...degisim });
      await fisGuncelle(yeni);
      if (ne === 'dondur') { await fisGuncelle({ ...yeni, elle: false }); okumaKuyrugunaEkle(f.id); }
    } catch (err) { bildir(err.message); }
    await fisEkraniniCiz();
  } else if (ne === 'kirp') {
    const blob = await depo.dosyaAl('kaynak:' + f.kaynakId);
    if (!blob) { bildir('Kaynak fotoğraf bulunamadı'); return; }
    const kk = await blobdanKanvas(blob);
    const sonuc = await ayirmaEkrani(kk, [f.kose], { yeni: false, baslik: 'Kırpmayı düzelt' });
    if (sonuc && sonuc[0]) {
      const yeni = await gorselleriUret({ ...f, kose: sonuc[0], elle: false }, kk, kanvasVeri(kk));
      await fisGuncelle(yeni);
      okumaKuyrugunaEkle(f.id);
    }
    bosalt(kk);
    await fisEkraniniCiz();
  } else if (ne === 'yeniden-oku') {
    if (f.elle && !confirm('Bu belgede elle yaptığın düzeltmeler silinir, değerler görüntüden baştan okunur. Devam edilsin mi?')) return;
    await fisGuncelle({ ...f, elle: false });
    okumaKuyrugunaEkle(f.id);
    await fisEkraniniCiz();
  }
}

function fisEkraniniKapat() {
  document.querySelector('.fis-ekrani')?.remove();
  acikFisId = null;
  if (fisGorselUrl) { URL.revokeObjectURL(fisGorselUrl); fisGorselUrl = null; }
  listeCiz();
}

async function fisleriSil(idler) {
  for (const id of idler) {
    const f = durum.fisler.find((x) => x.id === id);
    await depo.fisSil(id);
    await Promise.all(['ham:', 'temiz:', 'kucuk:'].map((o) => depo.dosyaSil(o + id)));
    kucukGuncelle(id, null);
    durum.fisler = durum.fisler.filter((x) => x.id !== id);
    const qi = okumaKuyrugu.indexOf(id);
    if (qi > 0) okumaKuyrugu.splice(qi, 1);
    // Kaynak fotoğrafı başka fiş kullanmıyorsa sil
    if (f && !durum.fisler.some((x) => x.kaynakId === f.kaynakId)) await depo.dosyaSil('kaynak:' + f.kaynakId);
  }
}

// ---- Dışa aktarma ----
function aktarmaSirasi(fisler) {
  const anahtar = (f) => (f.tarih ? f.tarih.split('.').reverse().join('') : '99999999') + (f.saat || '') + String(f.eklenme).padStart(15, '0');
  return fisler.slice().sort((a, b) => anahtar(a).localeCompare(anahtar(b)));
}

async function aktarmaEkrani() {
  const hedef = durum.secim && durum.secim.size ? durum.fisler.filter((f) => durum.secim.has(f.id)) : durum.fisler;
  if (!hedef.length) return;
  const ayar = await depo.ayarAl('aktarma', { ayri: true, ozet: true, excel: true, duzen: 'tek' });
  const k = el(`<div class="ortu"><div class="sayfa-alt"><div class="tutac"></div><div class="govde"></div></div></div>`);
  document.body.appendChild(k);
  const govde = k.querySelector('.govde');
  const okunan = hedef.filter((f) => durum.okunan.has(f.id)).length;
  const bekleyen = hedef.filter((f) => kontrolGerekli(f, bugun())).length;
  const secenekCiz = () => {
    govde.innerHTML = `<h3>${hedef.length} belgeden PDF</h3>
      <label class="secenek"><input type="radio" name="tur" value="ayri" ${ayar.ayri ? 'checked' : ''}><span>Her belge ayrı PDF<small>${hedef.length} PDF; adları sıra numarası, tarih, satıcı ve tutarla başlar</small></span></label>
      <label class="secenek"><input type="radio" name="tur" value="tek" ${ayar.ayri ? '' : 'checked'}><span>Hepsi tek PDF'te<small>Başta özet, sonra belgeler</small></span></label>
      ${ayar.ayri ? '' : `<label class="secenek"><input type="radio" name="duzen" value="tek" ${ayar.duzen === 'tek' ? 'checked' : ''}><span>Her belgeye bir sayfa<small>Fiş gerçek boyutunda, üstünde belge bilgileri</small></span></label>
      <label class="secenek"><input type="radio" name="duzen" value="sik" ${ayar.duzen === 'sik' ? 'checked' : ''}><span>Sayfaya birden çok belge<small>Daha az sayfa</small></span></label>`}
      <label class="secenek"><input type="checkbox" name="ozet" ${ayar.ozet ? 'checked' : ''}><span>Masraf özeti<small>Toplam, matrah, KDV oranlarına göre döküm, belge listesi</small></span></label>
      <label class="secenek"><input type="checkbox" name="excel" ${ayar.excel ? 'checked' : ''}><span>Excel listesi (.xlsx)<small>Belge başına bir satır: tarih, belge no, satıcı, VKN, matrah, KDV, toplam</small></span></label>
      ${bekleyen ? `<p style="color:var(--turuncu);font-size:14px">${bekleyen} belgenin değerleri kontrol edilmedi; özette ve listede "kontrol edilmedi" diye işaretlenecek.</p>` : ''}
      ${okunan ? `<p style="color:var(--gri);font-size:14px">${okunan} belge hala okunuyor; bitmesini beklemek iyi olur.</p>` : ''}
      <div class="dugme-dikey"><button class="dugme birincil" data-e="hazirla">Hazırla</button><button class="dugme" data-e="kapat">Vazgeç</button></div>`;
  };
  secenekCiz();
  k.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'tur') ayar.ayri = t.value === 'ayri';
    if (t.name === 'duzen') ayar.duzen = t.value;
    if (t.name === 'ozet') ayar.ozet = t.checked;
    if (t.name === 'excel') ayar.excel = t.checked;
    depo.ayarKaydet('aktarma', ayar);
    if (t.name === 'tur') secenekCiz();
  });
  let paket = null;
  k.addEventListener('click', async (e) => {
    if (e.target === k) { k.remove(); return; }
    const b = e.target.closest('[data-e]');
    if (!b) return;
    const ne = b.dataset.e;
    if (ne === 'kapat') k.remove();
    else if (ne === 'hazirla') {
      govde.innerHTML = '<h3>Hazırlanıyor…</h3><div class="ilerleme" style="margin:0"><span class="m">Belgeler hazırlanıyor</span><div class="cubuk"><span style="width:5%"></span></div></div>';
      try {
        paket = await paketHazirla(aktarmaSirasi(hedef), ayar, (oran, metin) => {
          const c = govde.querySelector('.cubuk span'); if (c) c.style.width = Math.round(oran * 100) + '%';
          const m = govde.querySelector('.m'); if (m) m.textContent = metin;
        });
        sonucCiz(govde, paket, hedef.length);
      } catch (err) {
        console.error(err);
        govde.innerHTML = `<h3>Hazırlanamadı</h3><p>${kac(err.message || err)}</p><div class="dugme-dikey"><button class="dugme" data-e="kapat">Kapat</button></div>`;
      }
    } else if (ne === 'paylas' && paket) {
      let dosyalar = paket.dosyalar.map((d) => new File([d.veri], d.ad, { type: d.tur }));
      if (navigator.canShare && !navigator.canShare({ files: dosyalar })) {
        // Bazı telefonlar Excel dosyasını paylaşım listesine almıyor: yalnız PDF'ler
        dosyalar = dosyalar.filter((d) => d.type === 'application/pdf');
        bildir('Excel listesi paylaşıma eklenemedi; "ZIP olarak indir" ile hepsini alabilirsin.', 5000);
      }
      try {
        await navigator.share({ files: dosyalar, title: paket.ad });
      } catch (err) { if (err.name !== 'AbortError') bildir('Paylaşılamadı: ' + err.message); }
    } else if (ne === 'zip' && paket) {
      indir(new Blob([zipYap(paket.dosyalar.map((d) => ({ ad: `${paket.ad}/${d.ad}`, veri: d.veri })))], { type: 'application/zip' }), paket.ad + '.zip');
    } else if (ne === 'indir' && paket) {
      const d = paket.dosyalar[+b.dataset.i];
      indir(new Blob([d.veri], { type: d.tur }), d.ad);
    } else if (ne === 'temizle' && paket) {
      if (!confirm(`${hedef.length} belge bu telefondan silinsin mi? İndirdiğin ya da paylaştığın dosyalar etkilenmez.`)) return;
      await fisleriSil(hedef.map((f) => f.id));
      durum.secim = null;
      k.remove();
      listeCiz();
    }
  });
}

function sonucCiz(govde, paket, adet) {
  const boyut = paket.dosyalar.reduce((a, d) => a + d.veri.length, 0);
  const paylasilir = !!(navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], 'a.pdf', { type: 'application/pdf' })] }));
  govde.innerHTML = `<div class="sonuc"><div class="simge">✓</div><h3>${paket.dosyalar.length} dosya hazır</h3>
      <p>${adet} belge · ${(boyut / 1048576).toFixed(1).replace('.', ',')} MB<br>${kac(paket.ad)}</p></div>
    <div class="dugme-dikey">
      ${paylasilir ? '<button class="dugme birincil" data-e="paylas">Paylaş (muhasebeciye gönder)</button>' : ''}
      ${paket.dosyalar.length > 1 ? `<button class="dugme ${paylasilir ? '' : 'birincil'}" data-e="zip">Hepsini ZIP olarak indir</button>` : ''}
      ${paket.dosyalar.length <= 3 ? paket.dosyalar.map((d, i) => `<button class="dugme" data-e="indir" data-i="${i}">${kac(d.ad)} indir</button>`).join('') : ''}
      <button class="dugme tehlike" data-e="temizle">Gönderdim, bu belgeleri telefondan sil</button>
      <button class="dugme" data-e="kapat">Kapat</button>
    </div>`;
}

function indir(blob, ad) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** PDF'leri ve Excel'i üretir. Dönüş: { ad, dosyalar: [{ ad, veri, tur }] } */
async function paketHazirla(fisler, ayar, ilerleme) {
  const simdi = new Date();
  const iki = (n) => String(n).padStart(2, '0');
  const ad = `Fişler ${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())} ${iki(simdi.getHours())}.${iki(simdi.getMinutes())}`;
  const hazirlanma = bugunYaz(simdi);
  const secenek = { bugun: bugun(), hazirlanma };
  const kayitlar = [];
  for (let i = 0; i < fisler.length; i++) {
    ilerleme(0.05 + (0.55 * i) / fisler.length, `Görüntüler alınıyor (${i + 1}/${fisler.length})`);
    const b = await depo.dosyaAl('temiz:' + fisler[i].id);
    if (!b) continue;
    kayitlar.push({ no: i + 1, fis: fisler[i], jpeg: new Uint8Array(await b.arrayBuffer()) });
  }
  const dosyalar = [];
  if (ayar.ayri) {
    if (ayar.ozet) {
      const p = new PdfBelge('Masraf Özeti');
      ozetSayfalari(p, kayitlar, secenek);
      dosyalar.push({ ad: '00 Masraf Özeti.pdf', veri: p.olustur(), tur: 'application/pdf' });
    }
    for (let i = 0; i < kayitlar.length; i++) {
      ilerleme(0.6 + (0.35 * i) / kayitlar.length, `PDF'ler yazılıyor (${i + 1}/${kayitlar.length})`);
      if (i % 4 === 0) await nefes();
      const p = new PdfBelge(dosyaAdi(kayitlar[i].no, kayitlar[i].fis));
      fisSayfalari(p, [kayitlar[i]], { duzen: 'tek', ...secenek });
      dosyalar.push({ ad: dosyaAdi(kayitlar[i].no, kayitlar[i].fis) + '.pdf', veri: p.olustur(), tur: 'application/pdf' });
      kayitlar[i].dosya = dosyalar[dosyalar.length - 1].ad;
    }
  } else {
    ilerleme(0.7, 'PDF yazılıyor');
    await nefes();
    const p = new PdfBelge(ad);
    if (ayar.ozet) ozetSayfalari(p, kayitlar, secenek);
    fisSayfalari(p, kayitlar, { duzen: ayar.duzen || 'tek', ...secenek });
    dosyalar.push({ ad: ad + '.pdf', veri: p.olustur(), tur: 'application/pdf' });
    kayitlar.forEach((x) => { x.dosya = ad + '.pdf'; });
  }
  if (ayar.excel) {
    ilerleme(0.97, 'Excel listesi yazılıyor');
    dosyalar.splice(ayar.ayri && ayar.ozet ? 1 : 0, 0, { ad: (ayar.ayri ? '00 ' : '') + 'Masraf Listesi.xlsx', veri: excelYap(kayitlar, { bugun: bugun() }), tur: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  ilerleme(1, 'Hazır');
  return { ad, dosyalar };
}

// ---- Menü ve yardım ----
function menuAc() {
  const k = el(`<div class="ortu"><div class="sayfa-alt"><div class="tutac"></div><h3>Fişlik</h3>
      <button class="menu-oge" data-e="yeniden">Hepsini yeniden oku<small>Elle düzelttiğin belgeler olduğu gibi kalır</small></button>
      <button class="menu-oge" data-e="yardim">Nasıl daha iyi sonuç alırım?</button>
      <button class="menu-oge" data-e="saticilar">Satıcı hafızası<small>Düzelttiğin unvanlar vergi numarasına göre hatırlanır</small></button>
      <a class="menu-oge" href="../" style="text-decoration:none;color:inherit">Büro araçlarına dön</a>
      <div class="menu-oge" style="color:var(--gri);font-size:13px" data-bilgi>Sürüm ${SURUM} · belgeler yalnız bu telefonda</div>
    </div></div>`);
  document.body.appendChild(k);
  depo.alanBilgisi().then((a) => {
    if (!a) return;
    const b = k.querySelector('[data-bilgi]');
    if (b) b.textContent += ` · ${(a.usage / 1048576).toFixed(0)} MB kullanılıyor`;
  });
  k.addEventListener('click', async (e) => {
    if (e.target === k) { k.remove(); return; }
    const b = e.target.closest('[data-e]');
    if (!b) return;
    k.remove();
    if (b.dataset.e === 'yeniden') {
      for (const f of durum.fisler) if (!f.elle) okumaKuyrugunaEkle(f.id);
    } else if (b.dataset.e === 'yardim') yardimAc();
    else if (b.dataset.e === 'saticilar') saticilarAc();
  });
}

function yardimAc() {
  const k = el(`<div class="katman"><header class="ust"><button class="dugme-metin" data-e="kapat">‹ Geri</button><h2>Daha iyi sonuç için</h2><span style="width:60px"></span></header>
    <div class="icerik yardim">
      <h3>Çekim</h3>
      <ul><li>Fişleri koyu ve düz bir zemine koy (koyu masa, koyu dosya kapağı). Beyaz masada fişler zeminden ayrılmaz.</li>
      <li>Fişlerin arasında bir parmak boşluk bırak, üst üste binmesinler. Değseler de genellikle ayrılır ama boşluk en sağlamıdır.</li>
      <li>Telefonu fişlere paralel, tam üstten tut. Hafif eğiklik sorun değil, düzeltilir.</li>
      <li>Bir fotoğrafa 4 ile 6 fiş koy. Daha çok fiş, her fişin daha küçük çıkması ve rakamların zor okunması demek.</li>
      <li>Gölgen fişlerin üstüne düşmesin; flaş yerine oda ışığı daha iyidir. Buruşuk fişi elinle düzelt.</li></ul>
      <h3>Doğrulama</h3>
      <p>Fişlik toplamı fişteki başka bilgilerle karşılaştırır: ara toplam ile KDV'nin toplamı, KDV oranı, yazıyla yazılan tutar, karttan çekilen tutar, kalemlerin toplamı. En az ikisi tutarsa belge doğrulanmış sayılır (✓). Tutmayan ya da doğrulanamayan belge turuncu "Kontrol et" ile gelir; görüntüye bakıp düzeltince "Kontrol ettim" anahtarını aç.</p>
      <h3>Muhasebeci için</h3>
      <p>Her belge ayrı PDF olarak, fiş gerçek boyutunda ve üstünde tarih, satıcı, VKN, belge no, matrah ve KDV bilgisiyle hazırlanır. Masraf özetinde KDV oranlarına göre döküm, Excel listesinde belge başına bir satır vardır.</p>
      <h3>Gizlilik</h3>
      <p>Fotoğraflar ve okunan bilgiler yalnız bu telefonda (tarayıcının deposunda) saklanır. Yazı tanıma da telefonda çalışır. Safari'de siteyi "Ana Ekrana Ekle" ile eklemek, verilerin kalıcı olmasını sağlar.</p>
    </div></div>`);
  document.body.appendChild(k);
  k.addEventListener('click', (e) => { if (e.target.closest('[data-e="kapat"]')) k.remove(); });
}

function saticilarAc() {
  const l = Object.entries(durum.saticilar);
  const k = el(`<div class="katman"><header class="ust"><button class="dugme-metin" data-e="kapat">‹ Geri</button><h2>Satıcı hafızası</h2><span style="width:60px"></span></header>
    <div class="icerik">${l.length ? l.map(([v, s]) => `<div class="kalem"><span class="ad"><b>${kac(s.firma)}</b><br><small style="color:var(--gri)">VKN ${kac(v)} · ${kac(s.kategori || '')}</small></span><button class="dugme-metin" data-sil="${kac(v)}">Unut</button></div>`).join('') : '<p style="color:var(--gri)">Henüz yok. Bir belgede satıcı unvanını ya da kategoriyi düzelttiğinde, aynı vergi numaralı sonraki belgelere kendiliğinden uygulanır.</p>'}</div></div>`);
  document.body.appendChild(k);
  k.addEventListener('click', async (e) => {
    if (e.target.closest('[data-e="kapat"]')) { k.remove(); return; }
    const s = e.target.closest('[data-sil]');
    if (s) { delete durum.saticilar[s.dataset.sil]; await depo.ayarKaydet('saticilar', durum.saticilar); k.remove(); saticilarAc(); }
  });
}

// ---- Liste olayları ----
let basiliTut = null;
kok.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-e]');
  if (!b) return;
  const ne = b.dataset.e;
  if (ne === 'kamera') document.getElementById('kamera').click();
  else if (ne === 'galeri') document.getElementById('galeri').click();
  else if (ne === 'aktar') aktarmaEkrani();
  else if (ne === 'menu') menuAc();
  else if (ne === 'secim-ac') { durum.secim = new Set(); listeCiz(); }
  else if (ne === 'secim-bitir') { durum.secim = null; listeCiz(); }
  else if (ne === 'hepsini-sec') { durum.secim = new Set(durum.fisler.map((f) => f.id)); listeCiz(); }
  else if (ne === 'secili-sil') {
    if (!durum.secim.size || !confirm(`${durum.secim.size} belge silinsin mi? Görüntüleri ve bilgileri bu telefondan kalıcı olarak silinir.`)) return;
    await fisleriSil([...durum.secim]);
    durum.secim = null;
    listeCiz();
  } else if (ne === 'kart') {
    if (basiliTut === 'oldu') { basiliTut = null; return; }
    const id = b.dataset.id;
    if (durum.secim) { durum.secim.has(id) ? durum.secim.delete(id) : durum.secim.add(id); listeCiz(); }
    else fisEkrani(id);
  }
});
// Uzun basınca seçim
kok.addEventListener('pointerdown', (e) => {
  const kart = e.target.closest('.kart');
  if (!kart || durum.secim) return;
  const z = setTimeout(() => { basiliTut = 'oldu'; durum.secim = new Set([kart.dataset.id]); listeCiz(); }, 550);
  const iptal = () => { clearTimeout(z); window.removeEventListener('pointerup', iptal); window.removeEventListener('pointermove', hareket); };
  const bas = [e.clientX, e.clientY];
  const hareket = (m) => { if (Math.hypot(m.clientX - bas[0], m.clientY - bas[1]) > 10) iptal(); };
  window.addEventListener('pointerup', iptal);
  window.addEventListener('pointermove', hareket);
});

for (const id of ['kamera', 'galeri']) {
  document.getElementById(id).addEventListener('change', (e) => {
    const l = [...e.target.files];
    e.target.value = '';
    if (l.length) fotograflariAl(l);
  });
}

// Masaüstünde sürükle bırak
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const l = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (l.length) fotograflariAl(l);
});

// ---- Başlangıç ----
async function basla() {
  listeCiz();
  try {
    durum.saticilar = { ...BASLANGIC_SATICILAR, ...(await depo.ayarAl('saticilar', {})) };
    durum.fisler = await depo.fisleriYukle();
    for (const f of durum.fisler) {
      const b = await depo.dosyaAl('kucuk:' + f.id);
      if (b) durum.kucukler.set(f.id, URL.createObjectURL(b));
    }
  } catch (e) {
    console.error(e);
    bildir('Kayıtlı belgeler okunamadı: ' + e.message, 6000);
  }
  listeCiz();
  depo.kaliciIste();
  // Okunmamış ya da eski okuyucuyla okunmuş (elle düzeltilmemiş) belgeler
  for (const f of durum.fisler) if (!f.okundu || (f.surum < OKUYUCU_SURUM && !f.elle)) okumaKuyrugunaEkle(f.id);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/[?&]sw=0/.test(location.search)) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Çevrimdışı çalışma kurulamadı', e));
  }
}

// Deneme sayfası için dışa açık
window.fislik = { durum, fotograflariAl, paketHazirla, aktarmaSirasi };

basla();
