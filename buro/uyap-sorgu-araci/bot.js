/*
 * UYAP Sorgu Aracı: site sürümü (yer imiyle yüklenir)
 *
 * Bu dosya elle düzenlenmez. Büronun "UYAP Sorgu Aracı" tarayıcı eklentisinin
 * dosyaları (Excel okuyucu ve yazıcı, sorgu motoru, UYAP bağlantısı, PDF köprüsü,
 * ekran) hiç değiştirilmeden tek dosyada birleştirilerek üretilir; sorgu kodu
 * eklentidekiyle aynıdır. Eklentiden farkı yalnız bu kabuktur:
 *   - Eklenti sayfaya kendiliğinden yerleşir; bu dosyayı yer imi yükler.
 *   - Liste ve sonuçlar eklentinin deposu yerine açık sayfanın (UYAP Avukat Portal
 *     ya da İmza Pro) tarayıcı veritabanında (IndexedDB) tutulur; tarayıcıdan dışarı
 *     gönderilmez. Kayıt adrese bağlıdır: İmza Pro'da yüklenen liste UYAP'ın kendi
 *     adresinde görünmez, tersi de öyle.
 *   - Aynı sayfada eklenti zaten çalışıyorsa ikinci kopya açılmaz.
 *   - UYAP Avukat Portal ya da İmza Pro'ya benzemeyen sayfada sormadan çalışmaz.
 *     UYAP'ın kendi adresinde (avukat.uyap.gov.tr) sormadan açılır; orada istekler
 *     kök yola gider, PTT barkod sorgusu yoktur (0.13.0, bkz. adaptor.js "ortam").
 *   - Taranmış evrakı okuyan çerçeve (ocr/cerceve.html) eklentinin klasöründen değil,
 *     bu dosyanın yüklendiği klasörden açılır. Evrak çerçeveye tarayıcının içinde
 *     verilir; siteye ya da başka bir yere gönderilmez.
 *
 * Yalnız sorgular. Giriş yapmaz, talep göndermez, ücret yatırmaz.
 */
(function () {
  'use strict';
  var kok = window, belge = document;
  var SURUM = "0.13.0";

  /* Tarama okuyucu çerçevesinin adresi: bu dosyanın yüklendiği klasörün ocr/ altı */
  if (!kok.__uspOcrYol) {
    var ocrYol = 'https://tahirdogan.info/buro/uyap-sorgu-araci/ocr/';
    try {
      var kaynak = belge.currentScript && belge.currentScript.src;
      if (kaynak && /^https?:/.test(kaynak)) ocrYol = new URL('ocr/', kaynak).href;
    } catch (e) { /* adres okunamadıysa sitenin adresi kullanılır */ }
    kok.__uspOcrYol = ocrYol;
  }

  /* Yer imine yeniden tıklanırsa dosya ikinci kez çalışmaz, panel açılır */
  if (kok.UyapSorguAraci) {
    if (typeof kok.UyapSorguAraci.panel === 'function') kok.UyapSorguAraci.panel();
    return;
  }

  /* Test sayfası ekranı açtırmaz; deneme sayfası kendini meta etiketiyle tanıtır (sahte bağlantı) */
  var TEST = !!kok.__uyapSorguTest;
  var DENEME = !!belge.querySelector('meta[name="uyap-sorgu-deneme"]');
  var ONAY_ANAHTARI = 'uyapSorgu.siteOnay';
  var STIL = "/* UYAP Sorgu Aracı paneli. Bütün kurallar .usp altında; portalın kendi görünümüne dokunmaz. */\n.usp-yuzen { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; max-width: calc(100vw - 32px); }\n.usp-yuzen.usp-kapali > .usp { display: none; }\n.usp-yuzen > .usp { order: -1; width: 520px; max-width: 100%; max-height: calc(100vh - 90px); overflow: auto; box-shadow: 0 8px 30px rgba(20, 30, 50, .25); }\n.usp-ac { font: 600 14px/1 system-ui, -apple-system, \"Segoe UI\", Roboto, Arial, sans-serif; background: #1f4e79; color: #fff; border: 0; border-radius: 22px; padding: 12px 18px; cursor: pointer; box-shadow: 0 4px 14px rgba(20, 30, 50, .3); }\n.usp-ac:focus-visible { outline: 3px solid #9cc0e6; outline-offset: 2px; }\n\n.usp { box-sizing: border-box; background: #fff; color: #1c2433; border: 1px solid #dce2ea; border-radius: 10px; padding: 16px 18px; font: 14px/1.5 system-ui, -apple-system, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif; text-align: left; }\n.usp *, .usp *::before, .usp *::after { box-sizing: border-box; }\n.usp h2 { font-size: 17px; margin: 0 0 8px; color: #1c2433; }\n.usp p { margin: 8px 0 0; }\n.usp-baglanti { padding: 7px 10px; border-radius: 7px; font-size: 13.5px; }\n.usp-baglanti.usp-iyi { background: #e5f3eb; color: #1d7246; }\n.usp-baglanti.usp-uyari { background: #fdf2dc; color: #5d4200; }\n.usp-baglanti.usp-hata { background: #fbe8e6; color: #b3261e; }\n.usp-ortam-notu { font-size: 13px; color: #5d4200; }\n.usp-alan { display: flex; flex-direction: column; gap: 4px; margin-top: 12px; font-weight: 600; }\n.usp-alan input { font: inherit; font-weight: 400; }\n.usp-kalemler { margin: 12px 0 0; padding: 8px 12px 10px; border: 1px solid #dce2ea; border-radius: 8px; min-width: 0; }\n.usp-kalemler legend { padding: 0 6px; font-size: 13px; color: #5a6578; width: auto; float: none; margin: 0; }\n.usp-kalemler label { display: flex; align-items: flex-start; gap: 8px; margin-top: 4px; font-weight: 400; }\n.usp-altkalem { display: flex; flex-wrap: wrap; gap: 0 18px; margin: 0 0 4px 24px; }\n.usp-kalemler .usp-altkalem label { margin-top: 2px; gap: 6px; }\n.usp-ayarlar { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px 16px; margin-top: 12px; }\n.usp-ayarlar label { display: flex; align-items: center; justify-content: space-between; gap: 10px; }\n.usp-ayarlar label.usp-onay { grid-column: 1 / -1; justify-content: flex-start; }\n.usp input[type=number] { font: inherit; width: 84px; padding: 5px 8px; border: 1px solid #c3ccd8; border-radius: 6px; background: #fff; color: #1c2433; }\n.usp input[type=checkbox] { width: 17px; height: 17px; accent-color: #1f4e79; flex: none; }\n.usp-dugmeler { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }\n.usp button { font: inherit; border-radius: 7px; border: 1px solid #c3ccd8; background: #fff; color: #1c2433; padding: 7px 14px; cursor: pointer; }\n.usp button:hover:not(:disabled) { border-color: #1f4e79; }\n.usp button.usp-ana { background: #1f4e79; border-color: #1f4e79; color: #fff; font-weight: 600; }\n.usp button:disabled { opacity: .45; cursor: default; }\n.usp button:focus-visible, .usp input:focus-visible { outline: 3px solid #9cc0e6; outline-offset: 1px; }\n.usp-cubuk { height: 8px; border-radius: 4px; background: #e7eff8; margin-top: 14px; overflow: hidden; }\n.usp-cubuk-ic { height: 100%; width: 0; background: #1d7246; transition: width .2s; }\n.usp-sayilar { font-size: 13.5px; color: #5a6578; font-variant-numeric: tabular-nums; }\n.usp-durum:empty { display: none; }\n.usp-neden { font-weight: 600; }\n.usp-hata { color: #b3261e; }\n.usp-tablo { overflow-x: auto; margin-top: 10px; }\n.usp table { border-collapse: collapse; width: 100%; font-size: 13px; }\n.usp th, .usp td { text-align: left; padding: 5px 8px; border: 0; border-bottom: 1px solid #edf0f4; vertical-align: top; color: #1c2433; }\n.usp th { background: #f7f9fc; font-weight: 600; }\n";

  function bildir(metin) {
    try {
      var eski = belge.getElementById('usp-site-bildirim');
      if (eski) eski.remove();
      var k = belge.createElement('div');
      k.id = 'usp-site-bildirim';
      k.setAttribute('role', 'status');
      k.title = 'Kapatmak için tıklayın';
      k.textContent = metin;
      k.style.cssText = 'position:fixed;right:16px;top:16px;z-index:2147483001;max-width:420px;padding:12px 16px;border-radius:10px;background:#1c2433;color:#fff;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 8px 30px rgba(20,30,50,.35);cursor:pointer';
      k.addEventListener('click', function () { k.remove(); });
      (belge.body || belge.documentElement).appendChild(k);
      kok.setTimeout(function () { k.remove(); }, 15000);
    } catch (e) { /* bildirim gösterilemezse sessiz kalır */ }
  }

  /* Sağ alttaki kutu kapalıysa açar. Panel henüz kurulmadıysa false döner. */
  function paneliAc() {
    var kutu = belge.querySelector('.usp-yuzen');
    if (!kutu) return !!belge.querySelector('#uyap-sorgu-kok.usp');
    if (kutu.classList.contains('usp-kapali')) {
      var dugme = kutu.querySelector('.usp-ac');
      if (dugme) dugme.click();
    }
    return true;
  }
  /* Ekran, kayıtlı liste okunduktan sonra kurulur; kurulana kadar kısa aralıkla bakılır */
  function panel() {
    if (paneliAc()) return;
    var deneme = 0;
    var zamanlayici = kok.setInterval(function () {
      if (paneliAc() || ++deneme >= 100) kok.clearInterval(zamanlayici);
    }, 100);
  }

  /*
   * Aynı sayfada iki kopya aynı hesapla aynı anda sorgu atar; UYAP bunu reddeder.
   * Eklenti sayfaya açılışta yerleştiği için paneli burada görünüyorsa site sürümü kurulmaz.
   */
  if (!TEST && belge.querySelector('.usp-yuzen, #uyap-sorgu-kok.usp')) {
    paneliAc();
    bildir('Bu tarayıcıda UYAP Sorgu Aracı eklentisi kurulu ve bu sayfada çalışıyor. Site sürümü ayrıca yüklenmedi; eklentinin paneli açıldı.');
    kok.UyapSorguAraci = { surum: SURUM, eklenti: true, panel: paneliAc };
    return;
  }

  /* Sayfa (ya da aynı kökenli çerçeveleri) kendi adresi altında UYAP isteği atmış mı */
  function uyapIstegiVar() {
    try {
      var pencereler = [kok];
      belge.querySelectorAll('iframe').forEach(function (f) {
        try { if (f.contentWindow && f.contentWindow.performance) pencereler.push(f.contentWindow); } catch (e) { /* başka kökenli çerçeve */ }
      });
      var bas = kok.location.origin + '/';
      for (var p = 0; p < pencereler.length; p++) {
        var kayitlar;
        try { kayitlar = pencereler[p].performance.getEntriesByType('resource'); } catch (e) { continue; }
        for (var i = 0; i < kayitlar.length; i++) {
          var ad = String(kayitlar[i].name);
          if (ad.indexOf(bas) === 0 && /^https?:\/\/[^\/]+\/(?:[^\/?#]+\/)*[A-Za-z0-9_]+\.(?:ajx|uyap)(?:[?#]|$)/.test(ad)) return true;
        }
      }
    } catch (e) { /* sayfa dışı ortam */ }
    return false;
  }

  /*
   * Araç, listedeki daire, dosya numarası ve borçlu adlarını açık sayfanın adresine
   * istek olarak gönderir. Yer imine yanlış sitede tıklanırsa bu bilgi o siteye gider;
   * bu yüzden tanınmayan sayfada bir kez sorulur.
   */
  function sayfaUygun() {
    var ad = String(kok.location.hostname || '');
    if (/(^|\.)uyap\.gov\.tr$/.test(ad) || /(^|\.)imza\.co$/.test(ad)) return true;
    if (uyapIstegiVar()) return true;
    try { if (kok.localStorage.getItem(ONAY_ANAHTARI) === '1') return true; } catch (e) { /* depo kapalı */ }
    var tamam = kok.confirm('UYAP Sorgu Aracı\n\nBu sayfada (' + kok.location.host + ') UYAP Avukat Portal isteği görülmedi. ' +
      'Araç burada çalıştırılırsa listedeki icra dairesi, dosya numarası ve borçlu adları bu adrese gönderilir.\n\n' +
      'Burası büronun İmza Pro adresiyse ve UYAP Avukat ana sayfası açıksa Tamam\'a, değilse İptal\'e basın.');
    if (tamam) { try { kok.localStorage.setItem(ONAY_ANAHTARI, '1'); } catch (e) { /* depo kapalı */ } }
    return tamam;
  }
  if (!TEST && !DENEME && !sayfaUygun()) return;

  /*
   * Ekran kodu eklentinin deposunu (chrome.storage.local) arar. Sayfada o yok; aynı
   * arayüzü tarayıcı veritabanıyla (IndexedDB) veren küçük bir karşılığı buradan görür.
   * Büyük listeler tarayıcı deposuna (localStorage, yaklaşık 5 MB) sığmayabildiği için
   * veritabanı kullanılır; veritabanı açılamazsa tarayıcı deposuna yazılır.
   */
  function depoYap() {
    var VT = 'uyapSorguAraci', KASA = 'kayit', acik = null;
    function ac() {
      if (acik) return acik;
      acik = new Promise(function (coz) {
        try {
          if (!kok.indexedDB) { coz(null); return; }
          var istek = kok.indexedDB.open(VT, 1);
          istek.onupgradeneeded = function () {
            if (!istek.result.objectStoreNames.contains(KASA)) istek.result.createObjectStore(KASA);
          };
          istek.onsuccess = function () {
            var vt = istek.result;
            vt.onversionchange = function () { vt.close(); acik = null; };
            coz(vt);
          };
          istek.onerror = function () { coz(null); };
          istek.onblocked = function () { coz(null); };
        } catch (e) { coz(null); }
      });
      return acik;
    }
    function islem(vt, kip, is) {
      return new Promise(function (coz, red) {
        var t, r;
        try { t = vt.transaction(KASA, kip); r = is(t.objectStore(KASA)); } catch (e) { red(e); return; }
        t.oncomplete = function () { coz(r ? r.result : undefined); };
        t.onerror = t.onabort = function () { red(t.error || new Error('Kayıt işlemi tamamlanamadı')); };
      });
    }
    function yerelOku(k) {
      try { var m = kok.localStorage.getItem(k); return m === null ? undefined : JSON.parse(m); } catch (e) { return undefined; }
    }
    return {
      /* chrome.storage.local.get(k) gibi: { [k]: değer } ya da kayıt yoksa {} */
      get: async function (k) {
        var v, vt = await ac();
        if (vt) {
          try {
            var m = await islem(vt, 'readonly', function (s) { return s.get(k); });
            if (typeof m === 'string') v = JSON.parse(m);
          } catch (e) { v = undefined; }
        }
        if (v === undefined) v = yerelOku(k);
        var o = {};
        if (v !== undefined) o[k] = v;
        return o;
      },
      /* chrome.storage.local.set({ k: değer }) gibi. Değer JSON metni olarak saklanır. */
      set: async function (o) {
        var vt = await ac(), adlar = Object.keys(o || {});
        for (var i = 0; i < adlar.length; i++) {
          var k = adlar[i], metin = JSON.stringify(o[k]), yazildi = false;
          if (metin === undefined) continue;
          if (vt) {
            try { await islem(vt, 'readwrite', function (s) { return s.put(metin, k); }); yazildi = true; } catch (e) { yazildi = false; }
          }
          if (yazildi) { try { kok.localStorage.removeItem(k); } catch (e) { /* depo kapalı */ } }
          else kok.localStorage.setItem(k, metin);
        }
      },
      remove: async function (k) {
        var vt = await ac();
        if (vt) { try { await islem(vt, 'readwrite', function (s) { return s.delete(k); }); } catch (e) { /* kayıt yok */ } }
        try { kok.localStorage.removeItem(k); } catch (e) { /* depo kapalı */ }
      }
    };
  }
  var chrome = { storage: { local: depoYap() } };

  function stilEkle() {
    if (belge.getElementById('usp-site-stil')) return;
    var st = belge.createElement('style');
    st.id = 'usp-site-stil';
    st.textContent = STIL;
    (belge.head || belge.documentElement).appendChild(st);
  }

  
  /* ===== okuyucu.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * Excel Birleştirme: Excel okuyucu
 *
 * .xlsx / .xlsm (zip içinde XML), Excel 2003 XML, HTML tablolu .xls ve CSV
 * dosyalarını tarayıcıda okur. Dış kütüphane kullanmaz; dosya içeriği
 * hiçbir sunucuya gönderilmez.
 *
 * Dönen değer: [{ ad: 'Sayfa adı', satirlar: [[hücre, ...], ...] }]
 * Hücreler: metin, sayı, Date (tarih), true/false ya da null.
 */
(function (kok) {
  'use strict';

  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const SS_NS = 'urn:schemas-microsoft-com:office:spreadsheet';

  async function oku(tampon, dosyaAdi) {
    const b = tampon instanceof Uint8Array ? tampon : new Uint8Array(tampon);
    const ad = dosyaAdi || 'Dosya';
    if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04) return xlsxOku(b);
    if (b.length >= 4 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
      throw new Error('"' + ad + '" eski Excel 97-2003 (.xls) biçiminde. Dosyayı Excel\'de açıp "Farklı Kaydet > Excel Çalışma Kitabı (.xlsx)" ile kaydedin ve yeniden yükleyin.');
    }
    const metin = metneCevir(b);
    if (!metin.trim()) return [];
    if (metin.indexOf(SS_NS) !== -1) return xml2003Oku(metin);
    if (/^\s*</.test(metin) && /<table[\s>]/i.test(metin)) return htmlOku(metin);
    return [{ ad: ad.replace(/\.[^.]+$/, '') || 'Sayfa1', satirlar: csvOku(metin) }];
  }

  /* ---------------- Metin dosyaları ---------------- */

  function metneCevir(b) {
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
    let metin;
    try {
      metin = new TextDecoder('utf-8', { fatal: true }).decode(b);
    } catch (e) {
      metin = new TextDecoder('windows-1254').decode(b);
    }
    if (metin.charCodeAt(0) === 0xFEFF) metin = metin.slice(1);
    return metin;
  }

  function csvOku(metin) {
    const ilk = metin.split(/\r\n|\n|\r/).slice(0, 10).join('\n');
    function say(ayrac) {
      let n = 0, tirnak = false;
      for (let i = 0; i < ilk.length; i++) {
        const c = ilk[i];
        if (c === '"') tirnak = !tirnak;
        else if (!tirnak && c === ayrac) n++;
      }
      return n;
    }
    let ayrac = ',', en = -1;
    [';', ',', '\t', '|'].forEach(function (a) { const n = say(a); if (n > en) { en = n; ayrac = a; } });
    const satirlar = [];
    let r = [], f = '', tirnak = false;
    for (let i = 0; i < metin.length; i++) {
      const c = metin[i];
      if (tirnak) {
        if (c === '"') {
          if (metin[i + 1] === '"') { f += '"'; i++; } else tirnak = false;
        } else f += c;
      } else if (c === '"' && f === '') tirnak = true;
      else if (c === ayrac) { r.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && metin[i + 1] === '\n') i++;
        r.push(f); satirlar.push(r); r = []; f = '';
      } else f += c;
    }
    if (f !== '' || r.length) { r.push(f); satirlar.push(r); }
    return satirlar.map(function (x) {
      return x.map(function (v) { const t = v.trim(); return t === '' ? null : t; });
    });
  }

  function htmlOku(metin) {
    const doc = new DOMParser().parseFromString(metin, 'text/html');
    const tablolar = Array.prototype.slice.call(doc.querySelectorAll('table'))
      .filter(function (t) { return !t.querySelector('table'); });
    return tablolar.map(function (t, i) {
      const satirlar = Array.prototype.map.call(t.rows, function (tr) {
        const r = [];
        Array.prototype.forEach.call(tr.cells, function (td) {
          const v = td.textContent.replace(/\s+/g, ' ').trim();
          r.push(v === '' ? null : v);
          const yayilma = Math.min(td.colSpan || 1, 100);
          for (let k = 1; k < yayilma; k++) r.push(null);
        });
        return r;
      });
      return { ad: tablolar.length > 1 ? 'Tablo ' + (i + 1) : 'Sayfa1', satirlar: satirlar };
    }).filter(function (s) { return s.satirlar.length; });
  }

  function xml2003Oku(metin) {
    const doc = xmlCoz(metin);
    return etiketler(doc, 'Worksheet').map(function (ws, i) {
      const satirlar = [];
      etiketler(ws, 'Row').forEach(function (row) {
        const ri = parseInt(row.getAttributeNS(SS_NS, 'Index'), 10);
        if (ri) while (satirlar.length < ri - 1) satirlar.push([]);
        const r = [];
        cocuklar(row, 'Cell').forEach(function (c) {
          const ci = parseInt(c.getAttributeNS(SS_NS, 'Index'), 10);
          if (ci) while (r.length < ci - 1) r.push(null);
          const d = cocuklar(c, 'Data')[0];
          let v = null;
          if (d) {
            const tur = d.getAttributeNS(SS_NS, 'Type');
            const t = d.textContent;
            if (tur === 'Number') v = Number(t);
            else if (tur === 'DateTime') {
              const x = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(t) ? t : t + 'Z');
              v = isNaN(x.getTime()) ? t : x;
            } else if (tur === 'Boolean') v = t === '1';
            else v = t === '' ? null : t;
          }
          r.push(v);
          const birlesik = parseInt(c.getAttributeNS(SS_NS, 'MergeAcross'), 10) || 0;
          for (let k = 0; k < birlesik; k++) r.push(null);
        });
        satirlar.push(r);
      });
      return { ad: ws.getAttributeNS(SS_NS, 'Name') || 'Sayfa' + (i + 1), satirlar: satirlar };
    });
  }

  /* ---------------- .xlsx ---------------- */

  async function xlsxOku(b) {
    const zip = zipAc(b);
    async function dosya(yol) {
      let e = zip.get(yol);
      if (!e) {
        const k = yol.toLowerCase();
        zip.forEach(function (v, ad) { if (!e && ad.toLowerCase() === k) e = v; });
      }
      return e ? new TextDecoder('utf-8').decode(await ac(b, e)) : null;
    }
    let kitapYolu = 'xl/workbook.xml';
    const kokIliski = await dosya('_rels/.rels');
    if (kokIliski) {
      etiketler(xmlCoz(kokIliski), 'Relationship').forEach(function (r) {
        if (/\/officeDocument$/.test(r.getAttribute('Type') || '')) kitapYolu = yolCoz('', r.getAttribute('Target') || '');
      });
    }
    const kitapMetni = await dosya(kitapYolu);
    if (!kitapMetni) throw new Error('Excel dosyasının içi okunamadı (çalışma kitabı bulunamadı).');
    const kitap = xmlCoz(kitapMetni);
    const iliskiYolu = kitapYolu.replace(/[^\/]+$/, function (ad) { return '_rels/' + ad + '.rels'; });
    const iliskiMetni = await dosya(iliskiYolu);
    const hedefler = {};
    let paylasimliYol = null, stilYolu = null;
    if (iliskiMetni) {
      etiketler(xmlCoz(iliskiMetni), 'Relationship').forEach(function (r) {
        const yol = yolCoz(kitapYolu, r.getAttribute('Target') || '');
        const tur = r.getAttribute('Type') || '';
        hedefler[r.getAttribute('Id')] = yol;
        if (/\/sharedStrings$/.test(tur)) paylasimliYol = yol;
        else if (/\/styles$/.test(tur)) stilYolu = yol;
      });
    }
    const paylasimli = [];
    const psMetni = paylasimliYol ? await dosya(paylasimliYol) : null;
    if (psMetni) cocuklar(xmlCoz(psMetni).documentElement, 'si').forEach(function (si) { paylasimli.push(siMetni(si)); });
    const tarihStilleri = stilleriOku(stilYolu ? await dosya(stilYolu) : null);
    const ozellik = etiketler(kitap, 'workbookPr')[0];
    const tarih1904 = !!ozellik && /^(1|true)$/i.test(ozellik.getAttribute('date1904') || '');
    const sayfalar = [];
    for (const s of etiketler(kitap, 'sheet')) {
      const durum = s.getAttribute('state');
      if (durum === 'hidden' || durum === 'veryHidden') continue;
      const yol = hedefler[kimlikBul(s)];
      if (!yol) continue;
      const sx = await dosya(yol);
      if (!sx) continue;
      sayfalar.push({ ad: s.getAttribute('name') || 'Sayfa', satirlar: sayfaOku(xmlCoz(sx), paylasimli, tarihStilleri, tarih1904) });
    }
    return sayfalar;
  }

  function kimlikBul(el) {
    const v = el.getAttributeNS(R_NS, 'id');
    if (v) return v;
    for (const a of Array.from(el.attributes)) if (a.localName === 'id') return a.value;
    return null;
  }

  function yolCoz(taban, hedef) {
    if (hedef.charAt(0) === '/') return hedef.slice(1);
    const parcalar = taban.split('/');
    parcalar.pop();
    hedef.split('/').forEach(function (p) {
      if (p === '..') parcalar.pop();
      else if (p !== '.' && p !== '') parcalar.push(p);
    });
    return parcalar.filter(Boolean).join('/');
  }

  function stilleriOku(metin) {
    const tarihli = new Set();
    if (!metin) return tarihli;
    const doc = xmlCoz(metin);
    const ozel = {};
    etiketler(doc, 'numFmt').forEach(function (n) { ozel[n.getAttribute('numFmtId')] = n.getAttribute('formatCode') || ''; });
    const xfs = etiketler(doc, 'cellXfs')[0];
    if (!xfs) return tarihli;
    cocuklar(xfs, 'xf').forEach(function (xf, i) {
      const id = parseInt(xf.getAttribute('numFmtId') || '0', 10);
      if (tarihBicimiMi(id, ozel[id])) tarihli.add(i);
    });
    return tarihli;
  }

  function tarihBicimiMi(id, kod) {
    if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
    if (!kod) return false;
    const temiz = kod.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
    return /[dmyhs]/i.test(temiz) && !/general/i.test(temiz);
  }

  function sayfaOku(doc, paylasimli, tarihli, tarih1904) {
    const satirlar = [];
    let siradaki = 0;
    etiketler(doc, 'row').forEach(function (row) {
      const rn = parseInt(row.getAttribute('r'), 10);
      const ri = isNaN(rn) ? siradaki : rn - 1;
      siradaki = ri + 1;
      let r = null, sira = 0;
      cocuklar(row, 'c').forEach(function (c) {
        const ref = c.getAttribute('r');
        const ci = ref ? kolonIndeksi(ref) : sira;
        sira = ci + 1;
        const v = hucreDegeri(c, paylasimli, tarihli, tarih1904);
        if (v === null || v === undefined || v === '') return;
        if (!r) r = satirlar[ri] = [];
        r[ci] = v;
      });
    });
    for (let i = 0; i < satirlar.length; i++) {
      const r = satirlar[i] || (satirlar[i] = []);
      for (let j = 0; j < r.length; j++) if (r[j] === undefined) r[j] = null;
    }
    return satirlar;
  }

  function hucreDegeri(c, paylasimli, tarihli, tarih1904) {
    const tur = c.getAttribute('t') || 'n';
    const vEl = cocuklar(c, 'v')[0];
    const v = vEl ? vEl.textContent : null;
    if (tur === 's') return v === null ? null : (paylasimli[parseInt(v, 10)] !== undefined ? paylasimli[parseInt(v, 10)] : null);
    if (tur === 'inlineStr') { const is = cocuklar(c, 'is')[0]; return is ? siMetni(is) : null; }
    if (tur === 'str' || tur === 'e') return v;
    if (tur === 'b') return v === '1' || v === 'true';
    if (tur === 'd') { const d = new Date(v); return isNaN(d.getTime()) ? v : d; }
    if (v === null || v === '') return null;
    const x = Number(v);
    if (isNaN(x)) return v;
    const stil = parseInt(c.getAttribute('s') || '0', 10);
    if (tarihli.has(stil)) return seriTarih(x, tarih1904);
    return x;
  }

  function seriTarih(x, tarih1904) {
    const gun = tarih1904 ? x + 1462 : x;
    return new Date(Math.round((gun - 25569) * 86400000));
  }

  function siMetni(si) {
    let s = '';
    etiketler(si, 't').forEach(function (t) {
      let p = t.parentNode, fonetik = false;
      while (p && p !== si) { if (p.localName === 'rPh') { fonetik = true; break; } p = p.parentNode; }
      if (!fonetik) s += t.textContent;
    });
    return s;
  }

  function kolonIndeksi(ref) {
    let n = 0;
    for (let i = 0; i < ref.length; i++) {
      const k = ref.charCodeAt(i);
      if (k >= 65 && k <= 90) n = n * 26 + (k - 64);
      else if (k >= 97 && k <= 122) n = n * 26 + (k - 96);
      else break;
    }
    return n - 1;
  }

  /* ---------------- Zip ve XML ---------------- */

  function zipAc(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let son = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { son = i; break; }
    }
    if (son < 0) throw new Error('Excel dosyası bozuk görünüyor (zip dizini bulunamadı).');
    const adet = dv.getUint16(son + 10, true);
    let p = dv.getUint32(son + 16, true);
    const girisler = new Map();
    const cozucu = new TextDecoder('utf-8');
    for (let k = 0; k < adet; k++) {
      if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50) break;
      const yontem = dv.getUint16(p + 10, true);
      const sikisik = dv.getUint32(p + 20, true);
      const adUz = dv.getUint16(p + 28, true), ekUz = dv.getUint16(p + 30, true), yorumUz = dv.getUint16(p + 32, true);
      const yerel = dv.getUint32(p + 42, true);
      const ad = cozucu.decode(b.subarray(p + 46, p + 46 + adUz));
      girisler.set(ad, { yontem: yontem, sikisik: sikisik, yerel: yerel });
      p += 46 + adUz + ekUz + yorumUz;
    }
    return girisler;
  }

  async function ac(b, e) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const adUz = dv.getUint16(e.yerel + 26, true), ekUz = dv.getUint16(e.yerel + 28, true);
    const bas = e.yerel + 30 + adUz + ekUz;
    const veri = b.subarray(bas, bas + e.sikisik);
    if (e.yontem === 0) return veri;
    if (e.yontem !== 8) throw new Error('Excel dosyasında desteklenmeyen sıkıştırma var (' + e.yontem + ').');
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Bu tarayıcı Excel dosyasını açamıyor. Güncel Chrome, Edge, Safari ya da Firefox kullanın.');
    }
    const akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }

  function xmlCoz(metin) {
    const doc = new DOMParser().parseFromString(metin, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Excel dosyasındaki XML okunamadı.');
    return doc;
  }

  function etiketler(kap, ad) { return Array.from(kap.getElementsByTagNameNS('*', ad)); }

  function cocuklar(el, ad) {
    const l = [];
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === ad) l.push(c);
    return l;
  }

  kok.ExcelOkuyucu = { oku: oku, _ic: { zipAc: zipAc, ac: ac, xmlCoz: xmlCoz, csvOku: csvOku, metneCevir: metneCevir } };
})(typeof window !== 'undefined' ? window : this);


  /* ===== yazici.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * Excel Birleştirme: Excel yazıcı
 *
 * Biçimli .xlsx üretir: kalın ve dondurulmuş başlık satırı, filtre, sütun
 * genişlikleri, metin biçimli sütunlar (dosya no ve kimlik no bozulmasın diye).
 * Dış kütüphane kullanmaz.
 *
 * Girdi: [{ ad, satirlar: [[...], ...], baslikSatirlari: [0], genislikler: [..], dondur, filtre }]
 */
(function (kok) {
  'use strict';

  const ANA_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const P_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const ILISKI = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const XML_BASI = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const STIL = { NORMAL: 0, BASLIK: 1, METIN: 2, TARIH: 3 };

  const STILLER = XML_BASI +
    '<styleSheet xmlns="' + ANA_NS + '">' +
    '<fonts count="2">' +
    '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '</fonts>' +
    '<fills count="3">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE3EBF5"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FF8EA3BC"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>' +
    '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  async function olustur(sayfalar, secenek) {
    return new Blob([await bayt(sayfalar, secenek)], { type: MIME });
  }

  async function bayt(sayfalar, secenek) {
    secenek = secenek || {};
    if (!sayfalar || !sayfalar.length) sayfalar = [{ ad: 'Sayfa1', satirlar: [] }];
    const ps = secenek.paylasimliMetin ? { liste: [], harita: new Map(), toplam: 0 } : null;
    const adlar = benzersizAdlar(sayfalar.map(function (s) { return s.ad; }));
    const xmller = sayfalar.map(function (s, i) { return sayfaXml(s, i === 0, ps); });
    const dosyalar = [
      ['[Content_Types].xml', icerikTurleri(sayfalar.length, !!ps)],
      ['_rels/.rels', XML_BASI + '<Relationships xmlns="' + P_NS + '"><Relationship Id="rId1" Type="' + ILISKI + 'officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', calismaKitabi(adlar, xmller)],
      ['xl/_rels/workbook.xml.rels', kitapIliskileri(sayfalar.length, !!ps)],
      ['xl/styles.xml', STILLER]
    ];
    xmller.forEach(function (x, i) { dosyalar.push(['xl/worksheets/sheet' + (i + 1) + '.xml', x.xml]); });
    if (ps) dosyalar.push(['xl/sharedStrings.xml', paylasimliXml(ps)]);
    const kodla = new TextEncoder();
    return zipYaz(dosyalar.map(function (d) { return [d[0], kodla.encode(d[1])]; }), secenek.sikistirma !== false);
  }

  function sayfaXml(s, ilk, ps) {
    const satirlar = s.satirlar || [];
    const baslikSatirlari = new Set(s.baslikSatirlari || []);
    let genislik = 0;
    satirlar.forEach(function (r) { if (r && r.length > genislik) genislik = r.length; });
    const harfler = [];
    for (let j = 0; j < genislik; j++) harfler.push(kolonHarfi(j));
    const p = [];
    p.push(XML_BASI + '<worksheet xmlns="' + ANA_NS + '" xmlns:r="' + R_NS + '">');
    p.push('<dimension ref="A1' + (genislik && satirlar.length ? ':' + harfler[genislik - 1] + satirlar.length : '') + '"/>');
    const dondur = s.dondur && satirlar.length > 1;
    p.push('<sheetViews><sheetView workbookViewId="0"' + (ilk ? ' tabSelected="1"' : '') + '>' +
      (dondur ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' : '') +
      '</sheetView></sheetViews>');
    p.push('<sheetFormatPr defaultRowHeight="15"/>');
    if (s.genislikler && s.genislikler.length) {
      p.push('<cols>');
      s.genislikler.forEach(function (g, j) {
        p.push('<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + (Number(g) || 12) + '" style="' + STIL.METIN + '" customWidth="1"/>');
      });
      p.push('</cols>');
    }
    p.push('<sheetData>');
    satirlar.forEach(function (r, i) {
      if (!r || !r.length) return;
      const baslik = baslikSatirlari.has(i);
      const hucreler = [];
      for (let j = 0; j < r.length; j++) {
        const h = hucre(r[j], harfler[j] + (i + 1), baslik, ps);
        if (h) hucreler.push(h);
      }
      if (!hucreler.length) return;
      p.push('<row r="' + (i + 1) + '"' + (baslik ? ' ht="32" customHeight="1"' : '') + '>' + hucreler.join('') + '</row>');
    });
    p.push('</sheetData>');
    const filtre = s.filtre && genislik > 0 && satirlar.length > 0 ? 'A1:' + harfler[genislik - 1] + satirlar.length : '';
    if (filtre) p.push('<autoFilter ref="' + filtre + '"/>');
    p.push('<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>');
    p.push('</worksheet>');
    return { xml: p.join(''), filtre: filtre };
  }

  function hucre(v, ref, baslik, ps) {
    if (v === null || v === undefined || v === '') return '';
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return '';
      return '<c r="' + ref + '" s="' + (baslik ? STIL.BASLIK : STIL.TARIH) + '"><v>' + (v.getTime() / 86400000 + 25569) + '</v></c>';
    }
    if (typeof v === 'number') {
      return isFinite(v) ? '<c r="' + ref + '"' + (baslik ? ' s="' + STIL.BASLIK + '"' : ' s="' + STIL.NORMAL + '"') + '><v>' + v + '</v></c>' : '';
    }
    if (typeof v === 'boolean') {
      return '<c r="' + ref + '" s="' + (baslik ? STIL.BASLIK : STIL.NORMAL) + '" t="b"><v>' + (v ? 1 : 0) + '</v></c>';
    }
    const metin = temizMetin(String(v));
    if (metin === '') return '';
    const stil = baslik ? STIL.BASLIK : STIL.METIN;
    if (ps) {
      let i = ps.harita.get(metin);
      if (i === undefined) { i = ps.liste.length; ps.liste.push(metin); ps.harita.set(metin, i); }
      ps.toplam++;
      return '<c r="' + ref + '" s="' + stil + '" t="s"><v>' + i + '</v></c>';
    }
    return '<c r="' + ref + '" s="' + stil + '" t="inlineStr"><is><t xml:space="preserve">' + kacis(metin) + '</t></is></c>';
  }

  function paylasimliXml(ps) {
    return XML_BASI + '<sst xmlns="' + ANA_NS + '" count="' + ps.toplam + '" uniqueCount="' + ps.liste.length + '">' +
      ps.liste.map(function (m) { return '<si><t xml:space="preserve">' + kacis(m) + '</t></si>'; }).join('') + '</sst>';
  }

  function icerikTurleri(n, ps) {
    let x = XML_BASI + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    for (let i = 1; i <= n; i++) {
      x += '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }
    if (ps) x += '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>';
    return x + '</Types>';
  }

  function calismaKitabi(adlar, xmller) {
    const tanimlar = [];
    xmller.forEach(function (x, i) {
      if (!x.filtre) return;
      const uc = x.filtre.split(':');
      tanimlar.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' +
        kacis("'" + adlar[i].replace(/'/g, "''") + "'!" + mutlak(uc[0]) + ':' + mutlak(uc[1])) + '</definedName>');
    });
    return XML_BASI + '<workbook xmlns="' + ANA_NS + '" xmlns:r="' + R_NS + '"><workbookPr/>' +
      '<bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
      adlar.map(function (a, i) { return '<sheet name="' + kacis(a) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') +
      '</sheets>' + (tanimlar.length ? '<definedNames>' + tanimlar.join('') + '</definedNames>' : '') + '</workbook>';
  }

  function kitapIliskileri(n, ps) {
    let x = XML_BASI + '<Relationships xmlns="' + P_NS + '">';
    for (let i = 1; i <= n; i++) x += '<Relationship Id="rId' + i + '" Type="' + ILISKI + 'worksheet" Target="worksheets/sheet' + i + '.xml"/>';
    x += '<Relationship Id="rId' + (n + 1) + '" Type="' + ILISKI + 'styles" Target="styles.xml"/>';
    if (ps) x += '<Relationship Id="rId' + (n + 2) + '" Type="' + ILISKI + 'sharedStrings" Target="sharedStrings.xml"/>';
    return x + '</Relationships>';
  }

  function mutlak(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    return m ? '$' + m[1] + '$' + m[2] : ref;
  }

  /* ---------------- Yardımcılar ---------------- */

  function sayfaAdiTemizle(ad) {
    let s = String(ad === null || ad === undefined ? '' : ad).replace(/[\[\]:*?\/\\]/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^'+/, '').replace(/'+$/, '');
    s = s.slice(0, 31).trim();
    return s || 'Sayfa';
  }

  function benzersizAdlar(adlar) {
    const gorulen = new Set();
    return adlar.map(function (a) {
      const taban = sayfaAdiTemizle(a);
      let s = taban, n = 2;
      while (gorulen.has(s.toLocaleUpperCase('tr-TR'))) {
        const ek = ' (' + n++ + ')';
        s = taban.slice(0, 31 - ek.length) + ek;
      }
      gorulen.add(s.toLocaleUpperCase('tr-TR'));
      return s;
    });
  }

  function kolonHarfi(j) {
    let s = '';
    let n = j + 1;
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function kacis(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function gecersizKarakter(k) {
    return (k < 32 && k !== 9 && k !== 10 && k !== 13) || k === 0xFFFE || k === 0xFFFF;
  }

  function temizMetin(s) {
    let temiz = true;
    for (let i = 0; i < s.length; i++) if (gecersizKarakter(s.charCodeAt(i))) { temiz = false; break; }
    if (!temiz) {
      let o = '';
      for (let i = 0; i < s.length; i++) if (!gecersizKarakter(s.charCodeAt(i))) o += s[i];
      s = o;
    }
    return s.length > 32767 ? s.slice(0, 32767) : s;
  }

  /* ---------------- Zip ---------------- */

  const CRC_TABLOSU = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(b) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC_TABLOSU[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  async function sikistir(veri) {
    const akis = new Blob([veri]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }

  async function zipYaz(girisler, sikistirmaIste) {
    const simdi = new Date();
    const dosSaat = (simdi.getHours() << 11) | (simdi.getMinutes() << 5) | (simdi.getSeconds() >> 1);
    const dosTarih = ((Math.max(simdi.getFullYear(), 1980) - 1980) << 9) | ((simdi.getMonth() + 1) << 5) | simdi.getDate();
    const sikistirabilir = sikistirmaIste && typeof CompressionStream !== 'undefined';
    const parcalar = [], merkez = [];
    let ofset = 0;
    for (const giris of girisler) {
      const adB = new TextEncoder().encode(giris[0]);
      const veri = giris[1];
      const crc = crc32(veri);
      let govde = veri, yontem = 0;
      if (sikistirabilir && veri.length > 128) {
        const s = await sikistir(veri);
        if (s.length < veri.length) { govde = s; yontem = 8; }
      }
      const yerel = new Uint8Array(30 + adB.length);
      const yv = new DataView(yerel.buffer);
      yv.setUint32(0, 0x04034b50, true);
      yv.setUint16(4, 20, true);
      yv.setUint16(6, 0x0800, true);
      yv.setUint16(8, yontem, true);
      yv.setUint16(10, dosSaat, true);
      yv.setUint16(12, dosTarih, true);
      yv.setUint32(14, crc, true);
      yv.setUint32(18, govde.length, true);
      yv.setUint32(22, veri.length, true);
      yv.setUint16(26, adB.length, true);
      yv.setUint16(28, 0, true);
      yerel.set(adB, 30);
      parcalar.push(yerel, govde);
      const m = new Uint8Array(46 + adB.length);
      const mv = new DataView(m.buffer);
      mv.setUint32(0, 0x02014b50, true);
      mv.setUint16(4, 20, true);
      mv.setUint16(6, 20, true);
      mv.setUint16(8, 0x0800, true);
      mv.setUint16(10, yontem, true);
      mv.setUint16(12, dosSaat, true);
      mv.setUint16(14, dosTarih, true);
      mv.setUint32(16, crc, true);
      mv.setUint32(20, govde.length, true);
      mv.setUint32(24, veri.length, true);
      mv.setUint16(28, adB.length, true);
      mv.setUint32(42, ofset, true);
      m.set(adB, 46);
      merkez.push(m);
      ofset += yerel.length + govde.length;
    }
    let merkezBoyu = 0;
    merkez.forEach(function (m) { merkezBoyu += m.length; });
    const son = new Uint8Array(22);
    const sv = new DataView(son.buffer);
    sv.setUint32(0, 0x06054b50, true);
    sv.setUint16(8, girisler.length, true);
    sv.setUint16(10, girisler.length, true);
    sv.setUint32(12, merkezBoyu, true);
    sv.setUint32(16, ofset, true);
    const tum = parcalar.concat(merkez, [son]);
    let toplam = 0;
    tum.forEach(function (x) { toplam += x.length; });
    const cikti = new Uint8Array(toplam);
    let p = 0;
    tum.forEach(function (x) { cikti.set(x, p); p += x.length; });
    return cikti;
  }

  kok.ExcelYazici = { olustur: olustur, bayt: bayt, MIME: MIME, sayfaAdiTemizle: sayfaAdiTemizle, kolonHarfi: kolonHarfi, zipYaz: zipYaz };
})(typeof window !== 'undefined' ? window : this);


  /* ===== kuyruk.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * UYAP Sorgu Aracı: sorgu motoru
 *
 * Bir dosya listesini sırayla işler: dosyayı bulur, istenen kalemleri (araç,
 * tapu, SGK, banka, adres, safahat) sorgular, sonucu kaydeder. UYAP ile
 * konuşan kısım "bağlantı" (adaptor) olarak dışarıdan verilir; motor yalnız
 * sırayı, hızı ve durma kurallarını yönetir. DOM kullanmaz, Node'da da çalışır.
 *
 * Durma kuralları (bilerek katı):
 *  - Güvenlik doğrulaması, erişim kısıtı ya da oturum kapanması: hemen durur,
 *    kendiliğinden yeniden denemez.
 *  - Art arda hata: durur.
 *  - Aynı dosyada günlük ücretsiz sorgu hakkı (5) dolunca kalan kalemleri atlar.
 *  - Günlük dosya tavanı dolunca durur.
 *  - İstekler arasında sabit süre bekler (UYAP'ı yormamak için).
 */
(function (kok) {
  'use strict';

  const KALEM_ADI = { arac: 'Araç', tapu: 'Tapu', sgk: 'SGK / Maaş', banka: 'Banka', adres: 'Adres', tebligat: 'Tebligat Durumu', maas: 'Maaş Haczi Tebligatı', maascevap: 'Maaş Haczi Cevabı', avans: 'Avans İadesi', kapanma: 'Kapanma Kontrolü', safahat: 'Safahat',
    kamu: 'SGK Kamu Çalışanı', firma: 'Firma Sorgusu', alacakli: 'Alacaklı Olduğu Dosya', hacizler: 'Haciz Tarihleri', kesinlesme: 'Kesinleşme Durumu' };
  /* Hak darsa en değerli kalemler önce: araç, tapu, banka; ücretsiz olanlar sonra */
  /* Kapanma kontrolü tebligattan sonra gelir: tebliğ tarihini onun sonucundan alır */
  /* Maaş haczi cevabı maaş haczi tebligatının hemen ardından gelir: ikisi aynı evrak listesini kullanır, liste bir kez okunur */
  /* Haciz tarihleri ve kesinleşme durumu da aynı evrak listesini kullandığı için onların ardından gelir */
  const KALEM_SIRASI = ['arac', 'tapu', 'banka', 'sgk', 'kamu', 'firma', 'alacakli', 'adres', 'tebligat', 'maas', 'maascevap', 'hacizler', 'kesinlesme', 'avans', 'kapanma', 'safahat'];
  /*
   * 0.11.0 ile gelen sorguların sorgu türü metnindeki yazılışları. Genel sözcüklerle karışmamaları için metinden onlardan
   * önce ayrılırlar ("araç haciz tarihi" araç sorgusu, "SGK kamu çalışanı" SGK sorgusu sayılmasın).
   *  Haciz tarihleri: "haciz tarihleri", "araç haciz tarihi", "banka ve maaş haciz tarihi", "hacizler", "alacaklı olduğu dosya haczi"
   *  Kesinleşme: "kesinleşme durumu", "takip kesinleşmiş mi", "takip açılış tarihi"
   *  Alacaklı olduğu dosya: "alacaklı olduğu dosya sorgusu", "icra dosyası sorgusu"
   *  Firma: "firma sorgusu", "firma sorgu haciz", "şirket ortaklığı"
   *  Kamu çalışanı: "kamu çalışanı", "SGK kamu çalışanı bilgileri"
   */
  const HACIZ_TARIHLERI = /(?:(?:ARAÇ|TAŞIT|TAŞINMAZ|TAPU|BANKA|MAAŞ|DOSYA|ALACAĞI\S*|ALACAKLI|OLDUĞU|VE)\s+)*(?:HACİZ|HACZİ)\s+TARİH\S*(?:\s+(?:SORGU\S*|KONTROL\S*))*|HACİZLER(?![A-ZÇĞİÖŞÜ])|ALACAKLI\s+OLDUĞU\s+(?:İCRA\s+)?DOSYA[A-ZÇĞİÖŞÜ]*\s+HAC\S*/g;   /* "alacaklı olduğu dosya, haciz tarihleri" iki ayrı sorgudur: araya virgül girerse birleşmez */
  const KESINLESME_SORGUSU = /(?:TAKİP\S*\s+)?KESİNLEŞ\S*(?:\s+(?:Mİ|MI|DURUM\S*|SORGU\S*|KONTROL\S*|TARİH\S*|BİLGİ\S*))*|(?:TAKİP\s+)?AÇILIŞ\s+TARİH\S*/g;
  const ALACAKLI_DOSYA = /ALACAKLI\s+OLDUĞU\s+(?:İCRA\s+)?DOSYA\S*(?:\s+(?:SORGU\S*|BİLGİ\S*|LİSTE\S*))*|İCRA\s+DOSYASI\s+SORGU\S*/g;
  const FIRMA_SORGUSU = /FİRMA\S*(?:\s+(?:SORGU\S*|KAYD\S*|KAYIT\S*|BİLGİ\S*|ORTAKLI\S*|HACİZ|HACZİ))*|ŞİRKET\S*\s+ORTAKLI\S*(?:\s+SORGU\S*)?/g;
  const KAMU_SORGUSU = /(?:SGK\s+)?KAMU(?![A-ZÇĞİÖŞÜ])(?:\s+(?:ÇALIŞAN\S*|PERSONEL\S*|GÖREVLİ\S*|SORGU\S*|BİLGİ\S*))*/g;
  const ANA_EXCEL_SAYFA_ADI = 'Ana Excel Sütunları', HACIZ_SAYFA_ADI = 'Haciz Tarihleri', KESINLESME_SAYFA_ADI = 'Kesinleşme Durumu';
  /* Ayrıntısı kendi sayfasında ya da "Ana Excel Sütunları" sayfasında duran sorgular: listede yalnız bunlar varsa o sayfalar öne alınır */
  const EK_SAYFALI_KALEMLER = ['maas', 'maascevap', 'avans', 'hacizler', 'kesinlesme', 'kamu', 'firma', 'alacakli'];
  const ANA_EXCEL_KALEMLERI = ['hacizler', 'kesinlesme', 'kamu', 'firma', 'alacakli'];
  /*
   * Sorgu türü metninde maaş haczi cevabı: "maaş haczi cevabı", "maaş haczine gelen cevap yazısı", "maaş müzekkeresi
   * cevabı", "işveren cevabı". Aynı parçada tebligat da geçiyorsa ("maaş haczi tebligatı ve cevabı") ikisi birden istenmiştir.
   */
  const MAAS_CEVABI = /(?:MAAŞ\s+(?:HAC|MÜZEKKERE)[^,;+\/]{0,60}?|İŞVEREN\S*\s+)CEVA[PB]\S*(?:\s+(?:YAZI\S*|DURUM\S*|SORGU\S*|KONTROL\S*))*/g;
  const MAASCEVAP_SAYFA_ADI = 'Maaş Haczi Cevabı';
  /*
   * Sorgu türü metninde avans iadesi: "avans iadesi", "masraf avansı iade kontrolü", "avans iade talebi gönderilmiş
   * dosyalarda iade yapılmış mı". "Avans" sözcüğünden sonraki ayırıcıya (virgül, noktalı virgül, artı, eğik çizgi)
   * kadar olan kısım bu sorguya aittir; içindeki "ödeme durumu" gibi sözler başka sorgu sayılmaz.
   */
  const AVANS_IADESI = /(?:(?:MASRAF|GİDER)\s+)?AVANS[^,;+\/]*/g;
  const AVANS_SAYFA_ADI = 'Avans İadesi';
  /*
   * Sorgu türü metninde maaş haczi tebligatı: "maaş haczi tebligatı", "maaş haciz tebliğ mazbatası",
   * "maaş haczi çıkan dosyalarda tebliğ mazbatalarının durumu". Arada virgül, noktalı virgül, artı ya da eğik çizgi
   * varsa iki ayrı sorgu sayılır ("maaş haczi, tebligat").
   */
  const MAAS_TEBLIGATI = /MAAŞ\s+HAC[^,;+\/]{0,40}?(?:TEBLİĞ|TEBLİGAT|MAZBATA)\S*(?:\s+(?:MAZBATA\S*|DURUM\S*|SORGU\S*|KONTROL\S*))*/g;
  const MAAS_SAYFA_ADI = 'Maaş Haczi Tebligatı';
  const MAL_KALEMLERI = ['arac', 'tapu', 'sgk', 'banka'];
  const MAL_KISA = { arac: 'araç', tapu: 'tapu', sgk: 'SGK', banka: 'banka' };
  const DURDURAN = {
    CAPTCHA: 'UYAP güvenlik doğrulaması istedi. UYAP ekranında elle bir dosya sorgulayın, çıkan güvenlik kodunu kendiniz girin; sonra sürdürün (araç kodu girmez).',
    KISIT: 'Erişim reddedildi ya da kısıtlandı (UYAP ya da İmza Pro). Bugün devam etmeyin, önce nedenini öğrenin.',
    OTURUM: 'UYAP oturumu kapanmış. Yeniden giriş yapıp sürdürün.',
    MESGUL: 'UYAP "eş zamanlı olarak birden fazla sorgulama yapamazsınız" dedi: aynı avukat hesabıyla şu anda başka bir sorgu yürüyor (başka bir kullanıcı ya da araç). O bitince sürdürün.',
    ESLENMEDI: 'UYAP bağlantısı henüz kurulmadı; bu sürüm gerçek sorgu yapamaz.'
  };
  const VARSAYILAN = { aralikSn: 8, gunlukTavan: 500, ucretsizHak: 5, ucretliIzin: false, ardArdaHata: 5 };
  /*
   * Günlük ücretsiz haktan (dosya başına 5) düşen kalemler. 15 Kasım 2026 pilotunda
   * UYAP sayacıyla ölçüldü: araç, tapu, banka ve safahat düşüyor; SGK çalışan ve
   * MERNİS adres düşmüyor. "Kayıt yok" dönen sorgu da düşmüyor.
   */
  const UCRETLI_KALEMLER = ['arac', 'tapu', 'banka', 'safahat'];
  /*
   * Haktan düşüp düşmediği henüz ölçülmemiş borçlu kutusu sorguları (kamu çalışanı, firma, alacaklı olduğu dosya).
   * Düştükleri varsayılır; bağlantı bunları yalnız dosyada ücretsiz hak varken yapar, hak yoksa "HAKYOK" ile geri çevirir.
   * "Ücretli sorguya izin ver" ayarı bunları kapsamaz: hiçbir ayarda ücretli başlatılmazlar. Hak sayımını bağlantı
   * UYAP'ın sayacından yapar ve motora bildirir (dosya.kalanHak, dosya.hakYenilendi).
   */
  const HAK_KORUMALI = ['kamu', 'firma', 'alacakli'];
  /* Borçlu seçmeden, dosyanın evrak ve taraf kayıtlarından okunan sorgular: çok borçlu dosyada da yapılır */
  const BORCLU_SECMEYEN = ['hacizler', 'kesinlesme'];

  /* UYAP'ın kuralı gereği verilmeyen yanıt, bağlantı sorunu değildir: art arda gelse de çalışma durdurulmaz */
  const KURAL_HATASI = /PRTL_AVKT_10104|\d+ DAKİKADA \d+ DEFA/;
  /* Aynı borçlunun sorgusu 60 dakikada bir yapılabilir: süre dolunca liste yeniden yüklenirse dosya yeniden sıraya girer */
  const SURE_SINIRI = /\d+ DAKİKADA \d+ DEFA/;

  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  function daireDuzelt(v) { return buyuk(v).replace(/^T\.? ?C\.? /, '').replace(/MÜDÜRLÜĞÜ|DAİRESİ/g, '').replace(/\s+/g, ' ').trim(); }
  /* Başlık ve içerik karşılaştırması için: büyük harf, Türkçe harfler sade, harf ve rakam dışı her şey boşluk */
  function sade(v) { return buyuk(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim(); }
  /*
   * Dosya numarası: yıl / sıra. Hücrede başka yazı da olabilir ("... İcra Dairesi 2024/123 E."); eğik çizginin
   * başka yazılışları kabul edilir, sıranın başındaki sıfırlar atılır. Tarih (2024/12/09) numara sayılmaz.
   */
  const NO_ICINDE = /(?:^|[^\d])((?:19|20)\d{2})\s*[\/\uFF0F\u2215\u2044\\]\s*(\d{1,7})(?!\d|\s*[\/.\-]\s*\d)/;
  const NO_TAM = /^\s*(?:19|20)\d{2}\s*[\/\uFF0F\u2215\u2044\\]\s*\d{1,7}\s*(?:E\.?|ESAS)?\s*$/i;
  function noCoz(v) {
    if (v instanceof Date) return '';
    const m = metin(v).match(NO_ICINDE);
    return m ? m[1] + '/' + String(parseInt(m[2], 10)) : '';
  }
  /* Excel "2024/5" yazısını 1 Mayıs 2024 tarihine çevirir; ayın biri olan tarih hücresi buna geri çevrilir */
  function tarihtenNo(v) {
    if (!(v instanceof Date) || isNaN(v.getTime()) || v.getUTCDate() !== 1) return '';
    return v.getUTCFullYear() + '/' + (v.getUTCMonth() + 1);
  }
  function dosyaNoDuzelt(v) {
    return noCoz(v) || buyuk(v).replace(/\s+/g, '').replace(/E\.?$/, '');
  }
  function kolonHarfi(j) { let h = ''; for (let n = j + 1; n > 0; n = Math.floor((n - 1) / 26)) h = String.fromCharCode(65 + (n - 1) % 26) + h; return h; }
  function noBasligiMi(h) {
    const t = sade(h);
    return /(^| )(DOSYA|ESAS|TAKIP) ?(NO|NUMARASI|NUMARA)( |$)/.test(t) || /^(DOSYA|ESAS|DOSYA ESAS|ESAS DOSYA|ICRA DOSYA|ICRA DOSYASI)$/.test(t);
  }
  function anahtar(daire, dosyaNo) { return daireDuzelt(daire) + '|' + dosyaNoDuzelt(dosyaNo); }
  /* Tarih hücresi ya da "gg.aa.yyyy" yazısı -> "gg.aa.yyyy"; tarih değilse '' */
  function tarihMetni(v) {
    const iki = function (n) { return (n < 10 ? '0' : '') + n; };
    if (v instanceof Date) return isNaN(v.getTime()) ? '' : iki(v.getUTCDate()) + '.' + iki(v.getUTCMonth() + 1) + '.' + v.getUTCFullYear();
    const m = metin(v).match(/^(\d{1,2})[.\/\-](\d{1,2})[.\/\-](\d{4})(?:\D|$)/);
    return m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12 ? iki(+m[1]) + '.' + iki(+m[2]) + '.' + m[3] : '';
  }
  function bugunMetni() {
    const d = new Date(), iki = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate());
  }

  function ayarTamamla(a, enAzAralik) {
    const t = Object.assign({}, VARSAYILAN);
    a = a || {};
    ['aralikSn', 'gunlukTavan', 'ucretsizHak', 'ardArdaHata'].forEach(function (k) {
      const v = Number(a[k]);
      if (a[k] !== undefined && a[k] !== '' && isFinite(v) && v >= 0) t[k] = v;
    });
    t.ucretliIzin = !!a.ucretliIzin;
    const taban = enAzAralik === undefined ? 1 : enAzAralik;
    if (t.aralikSn < taban) t.aralikSn = taban;
    if (t.gunlukTavan < 1) t.gunlukTavan = 1;
    if (t.ardArdaHata < 1) t.ardArdaHata = 1;
    return t;
  }

  /*
   * Sorgu türü metninden kalemler. Tür boşsa "varsayilan" (ekrandaki seçim) kullanılır.
   * Tebligat durumu evraktan ve barkoddan okunur, ücretsiz haktan düşmez; safahat
   * yalnız açıkça istenirse çekilir, çünkü haktan düşer.
   */
  function kalemleriBul(sorguTuru, varsayilan) {
    let s = buyuk(sorguTuru);
    const l = [];
    if (!s) return (varsayilan && varsayilan.length ? varsayilan : MAL_KALEMLERI).slice();
    /* "Maaş haczi cevabı" da ayrı bir sorgudur (işverenin cevap yazısı); SGK / maaş sorgusu sayılmaması için en önce ayrılır */
    const cevapParcalari = s.match(MAAS_CEVABI);
    const cevapVar = !!cevapParcalari;
    const cevaplaTebligat = cevapVar && cevapParcalari.some(function (p) { return /TEBLİĞ|TEBLİGAT|MAZBATA/.test(p); });
    if (cevapVar) s = metin(s.replace(MAAS_CEVABI, ' '));
    /* "Maaş haczi tebligatı" ayrı bir sorgudur: SGK / maaş sorgusu ve borçlunun tebligat durumu sayılmaz, o yüzden önce ayrılır */
    MAAS_TEBLIGATI.lastIndex = 0;
    const maasVar = MAAS_TEBLIGATI.test(s) || cevaplaTebligat;
    MAAS_TEBLIGATI.lastIndex = 0;
    s = metin(s.replace(MAAS_TEBLIGATI, ' '));
    /* Avans iadesi de ayrı bir sorgudur ve aynı nedenle önce ayrılır */
    AVANS_IADESI.lastIndex = 0;
    const avansVar = AVANS_IADESI.test(s);
    if (avansVar) { AVANS_IADESI.lastIndex = 0; s = metin(s.replace(AVANS_IADESI, ' ')); }
    /*
     * 0.11.0 sorguları, yukarıdaki üç özel sorgudan sonra ama genel sözcüklere (araç, tapu, SGK, banka) bakılmadan önce
     * ayrılır; haciz tarihleri "alacaklı olduğu dosya haczi"ni de kapsadığı için aralarında ilk sırada.
     */
    const ayir = function (re) { re.lastIndex = 0; const gecti = re.test(s); re.lastIndex = 0; if (gecti) s = metin(s.replace(re, ' ')); return gecti; };
    const hacizlerVar = ayir(HACIZ_TARIHLERI), kesinlesmeVar = ayir(KESINLESME_SORGUSU), alacakliVar = ayir(ALACAKLI_DOSYA), firmaVar = ayir(FIRMA_SORGUSU), kamuVar = ayir(KAMU_SORGUSU);
    if (/MALVARLI|MAL VARLI/.test(s)) MAL_KALEMLERI.forEach(function (k) { l.push(k); });
    if (/ARAÇ|EGM/.test(s) && l.indexOf('arac') === -1) l.push('arac');
    if (/TAPU|TAKBİS/.test(s) && l.indexOf('tapu') === -1) l.push('tapu');
    if (/SGK|MAAŞ/.test(s) && l.indexOf('sgk') === -1) l.push('sgk');
    if (/BANKA/.test(s) && l.indexOf('banka') === -1) l.push('banka');
    if (/ADRES|MERNİS|MERSİS/.test(s)) l.push('adres');
    if (/TEBLİGAT|TEBLİĞ/.test(s)) l.push('tebligat');
    else if (/SAFAHAT/.test(s)) l.push('safahat');
    if (maasVar) l.push('maas');
    if (cevapVar) l.push('maascevap');
    if (avansVar) l.push('avans');
    if (/KAPANMA|ÖDEME DURUM|TAHSİLAT/.test(s)) l.push('kapanma');
    if (kamuVar) l.push('kamu');
    if (firmaVar) l.push('firma');
    if (alacakliVar) l.push('alacakli');
    if (hacizlerVar) l.push('hacizler');
    if (kesinlesmeVar) l.push('kesinlesme');
    return l.length ? l : MAL_KALEMLERI.slice();
  }

  /* Excel satırlarından iş listesi. Plan Excel'inin "Bugünün Sorguları" sayfası ya da Dosya No sütunu olan herhangi bir liste */
  function isleriCikar(satirlar, varsayilan) {
    const SINIR = 400;
    const hucre = function (i, j) { return (satirlar[i] || [])[j]; };
    const gecerli = function (v) { return noCoz(v) || tarihtenNo(v); };
    const puan = function (b, j) { let n = 0; for (let i = b + 1; i < Math.min(satirlar.length, b + 1 + SINIR); i++) if (gecerli(hucre(i, j))) n++; return n; };
    /*
     * Dosya No sütunu başlığa bakılarak değil, içindeki yıl/sıra biçimli değerlere bakılarak seçilir: ilk 15 satırda
     * başlığı uyan her hücre adaydır, altında en çok geçerli numara olan kazanır. Böylece "Dosya Notu" gibi benzer
     * başlıklar, büro dosya numarası sütunu ya da üstteki açıklama satırı yanıltmaz.
     */
    let b = -1, cNo = -1, enCok = -1, ilkB = -1, ilkC = -1;
    for (let i = 0; i < Math.min(satirlar.length, 15); i++) {
      (satirlar[i] || []).forEach(function (h, j) {
        if (!noBasligiMi(h)) return;
        if (ilkB === -1) { ilkB = i; ilkC = j; }
        const p = puan(i, j);
        if (p > enCok) { enCok = p; b = i; cNo = j; }
      });
    }
    let icerikten = false;
    if (enCok <= 0) {
      /* Başlığı uyan sütun yok ya da altında geçerli numara yok: hücrenin tamamı yıl/sıra olan sütun aranır */
      const genislik = satirlar.slice(0, SINIR).reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0);
      let iyi = -1, kac = 0, ilk = -1;
      for (let j = 0; j < genislik; j++) {
        let n = 0, dolu = 0, ilkSatir = -1;
        for (let i = 0; i < Math.min(satirlar.length, SINIR); i++) {
          const v = hucre(i, j);
          if (metin(v) === '') continue;
          dolu++;
          if (!(v instanceof Date) && NO_TAM.test(metin(v))) { n++; if (ilkSatir === -1) ilkSatir = i; }
        }
        if (n > kac && n >= dolu / 2) { kac = n; iyi = j; ilk = ilkSatir; }
      }
      if (iyi !== -1) { cNo = iyi; b = ilk - 1; icerikten = true; }
      else if (ilkB !== -1) { b = ilkB; cNo = ilkC; }
      else return { isler: [], atlanan: 0, bicimsiz: 0, ornek: '', tarihten: 0, hata: 'Dosya No sütunu bulunamadı.', turVar: false, sutun: null };
    }
    const bas = (b >= 0 ? satirlar[b] || [] : []).map(sade);
    function sutun(re, haric) { for (let j = 0; j < bas.length; j++) if (j !== cNo && re.test(bas[j]) && !(haric && haric.test(bas[j]))) return j; return -1; }
    let cDaire = sutun(/ICRA DAIRE|ICRA MUD|^DAIRE|^BIRIM|^MAHKEME/);
    if (cDaire === -1) {
      /* Başlığı tanınmayan daire sütunu: değerlerinin çoğunda "icra dairesi" ya da "icra müdürlüğü" geçen sütun */
      const genislik = satirlar.slice(b + 1, b + 1 + 200).reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0);
      let kac = 0;
      for (let j = 0; j < genislik; j++) {
        if (j === cNo) continue;
        let n = 0, dolu = 0;
        for (let i = b + 1; i < Math.min(satirlar.length, b + 1 + 200); i++) {
          const t = sade(hucre(i, j));
          if (!t) continue;
          dolu++;
          if (/ICRA (DAIRE|MUD)/.test(t)) n++;
        }
        if (n > kac && n >= dolu / 2) { kac = n; cDaire = j; }
      }
    }
    const cBorclu = sutun(/BORCLU|KARSI YAN/, /TCKN|VKN|KIMLIK|SAYISI/), cTur = sutun(/SORGU TUR/);
    /* Avans iade talebinin gönderildiği tarih (varsa): talep evrakı dosyada bulunamazsa avans iadesi sorgusu bu tarihi kullanır */
    const cTalep = [/(AVANS|IADE).*TALE[BP].*(TARIH|GONDER)/, /TALE[BP][A-Z]* (TARIH|GONDER)/].reduce(function (c, re) { return c !== -1 ? c : sutun(re); }, -1);
    const harita = new Map();
    let atlanan = 0, bicimsiz = 0, ornek = '', tarihten = 0, tarihOrnek = '', daireHucreden = false;
    for (let i = b + 1; i < satirlar.length; i++) {
      const r = satirlar[i] || [];
      const v = r[cNo];
      let no = noCoz(v);
      if (!no && tarihtenNo(v)) { no = tarihtenNo(v); tarihten++; if (!tarihOrnek) tarihOrnek = no; }
      if (!no) {
        const ham = v instanceof Date && !isNaN(v.getTime()) ? 'tarih: ' + v.toISOString().slice(0, 10).split('-').reverse().join('.') : metin(v);
        if (/\d/.test(ham)) { bicimsiz++; if (!ornek) ornek = ham.length > 40 ? ham.slice(0, 40) + '...' : ham; }
        else if (r.some(function (h) { return metin(h); })) atlanan++;
        continue;
      }
      let daire = cDaire === -1 ? '' : metin(r[cDaire]);
      if (!daire) {
        /* Daire ayrı sütunda değilse numarayla aynı hücrede olabilir: "İstanbul 5. İcra Dairesi 2024/123" */
        const ham = metin(v), k = ham.search(NO_ICINDE);
        const once = k > 0 ? ham.slice(0, k + 1).replace(/[\s\-:,;(]+$/, '').trim() : '';
        if (/ICRA|DAIRE|MUD/.test(sade(once))) { daire = once; daireHucreden = true; }
      }
      const a = anahtar(daire, no);
      const kalemler = kalemleriBul(cTur === -1 ? '' : r[cTur], varsayilan);
      const eski = harita.get(a);
      const talepTarihi = cTalep === -1 ? '' : tarihMetni(r[cTalep]);
      if (eski) kalemler.forEach(function (k) { if (eski.kalemler.indexOf(k) === -1) eski.kalemler.push(k); });
      else harita.set(a, { anahtar: a, daire: daire, dosyaNo: no, borclu: cBorclu === -1 ? '' : metin(r[cBorclu]), kalemler: kalemler });
      if (talepTarihi && !harita.get(a).talepTarihi) harita.get(a).talepTarihi = talepTarihi;
    }
    const isler = Array.from(harita.values());
    isler.forEach(function (is) { is.kalemler.sort(function (x, y) { return KALEM_SIRASI.indexOf(x) - KALEM_SIRASI.indexOf(y); }); });
    const ad = function (j) { const t = b >= 0 ? metin(hucre(b, j)) : ''; return t ? '"' + t + '"' : kolonHarfi(j); };
    return {
      isler: isler, atlanan: atlanan, bicimsiz: bicimsiz, ornek: ornek, tarihten: tarihten, tarihOrnek: tarihOrnek, hata: '', turVar: cTur !== -1,
      sutun: Object.assign({ no: ad(cNo), daire: cDaire === -1 ? '' : ad(cDaire), daireHucreden: daireHucreden, icerikten: icerikten }, isler.some(function (is) { return is.talepTarihi; }) ? { talep: ad(cTalep) } : {})
    };
  }

  function olustur(o) {
    const adaptor = o.adaptor;
    const bekle = o.bekle || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const bugun = o.bugun || bugunMetni;
    const kaydet = o.kaydet || function () { return Promise.resolve(); };
    const bildir = o.bildir || function () {};
    let ayar = ayarTamamla(o.ayar, o.enAzAralik);
    const d = o.durum && Array.isArray(o.durum.isler) ? o.durum : { gun: bugun(), isler: [], haklar: {}, dosyaSayisi: 0, istek: 0 };
    d.haklar = d.haklar || {}; d.dosyaSayisi = d.dosyaSayisi || 0; d.istek = d.istek || 0;
    let calisiyor = false, durIstegi = false, durmaNedeni = '', sonIs = '';
    if (adaptor && adaptor.hizAyarla) adaptor.hizAyarla(ayar.aralikSn * 1000);

    function gunKontrol() {
      if (d.gun !== bugun()) { d.gun = bugun(); d.haklar = {}; d.dosyaSayisi = 0; d.istek = 0; }
    }

    /*
     * 0.13.0: UYAP'ın kendi adresinde PTT barkod sorgusu yoktur; orada alınan tebligat ve maaş haczi tebligatı sonucu
     * PTT'siz kalır (bağlantı sonucu "pttYok" diye işaretler). Aynı liste aynı gün PTT sorgusu olan yerde (İmza Pro)
     * yeniden yüklenirse listede istenen bu sorgular yinelenir. Bağlantı nerede çalıştığını bildirmiyorsa
     * (deneme bağlantısı) ya da orada PTT yoksa hiçbir şey yinelenmez.
     */
    const pttVar = function () { return !!(adaptor && typeof adaptor.ortam === 'function' && (adaptor.ortam() || {}).ptt); };
    function pttEksikKalemler(is, istenen) {
      const s = is.sonuc || {}, k = [];
      if (istenen.indexOf('tebligat') !== -1 && s.tebligat && s.tebligat.ek && s.tebligat.ek.pttYok) k.push('tebligat');
      if (istenen.indexOf('maas') !== -1 && s.maas && s.maas.ek && Array.isArray(s.maas.ek.satirlar) && s.maas.ek.satirlar.some(function (r) { return r && r.pttYok; })) k.push('maas');
      return k;
    }

    /* Yeni liste: bugün işlenmiş dosyalar olduğu gibi kalır, öncekiler yeniden sıraya girer */
    function yukle(isler) {
      gunKontrol();
      const eski = new Map();
      d.isler.forEach(function (is) { eski.set(is.anahtar, is); });
      let eklenen = 0, bugunYapilmis = 0, ekSorgu = 0, pttYeniden = 0;
      const pttBurada = pttVar();
      isler.forEach(function (y) {
        const e = eski.get(y.anahtar);
        if (e && e.durum !== 'bekliyor' && e.gun === d.gun) {
          /* Bugün sorgulanmış dosya: aynı sorgu yinelenmez. Yalnız bugün hiç istenmemiş bir kalem seçildiyse
             (sabah tapu, öğleden sonra araç gibi) o kalem eklenir; alınmış sonuçlar ve bulunan dosya korunur */
          const yeniKalem = y.kalemler.filter(function (k) { return e.kalemler.indexOf(k) === -1; });
          const pttEksik = pttBurada && ['tamam', 'kismi', 'hata'].indexOf(e.durum) !== -1 ? pttEksikKalemler(e, y.kalemler) : [];
          if (!yeniKalem.length && !pttEksik.length && e.sureSiniri) { e.sureSiniri = false; e.durum = 'bekliyor'; eklenen++; return; }
          if ((!yeniKalem.length && !pttEksik.length) || ['tamam', 'kismi', 'hata'].indexOf(e.durum) === -1) { bugunYapilmis++; return; }
          if (pttEksik.length) {
            pttEksik.forEach(function (k) { delete e.sonuc[k]; });
            /* Kapanma kontrolü tebliğ tarihini tebligat sonucundan alır: tebligat yineleniyorsa o da yeniden hesaplanır */
            if (pttEksik.indexOf('tebligat') !== -1 && e.sonuc.kapanma) delete e.sonuc.kapanma;
            /* Dosya öbür adreste bulunmuştu: kimliği burada yeniden alınır (sayaç da yeniden okunur) */
            delete e.dosya;
            e.sureSiniri = false;
            pttYeniden++;
          }
          yeniKalem.forEach(function (k) { e.kalemler.push(k); });
          e.kalemler.sort(function (x, z) { return KALEM_SIRASI.indexOf(x) - KALEM_SIRASI.indexOf(z); });
          if (y.talepTarihi) e.talepTarihi = y.talepTarihi;
          e.durum = 'bekliyor';
          eklenen++; if (yeniKalem.length) ekSorgu++;
          return;
        }
        const yeni = { anahtar: y.anahtar, daire: y.daire, dosyaNo: y.dosyaNo, borclu: y.borclu || '', kalemler: y.kalemler.slice(), durum: 'bekliyor', sonuc: {}, not: '', gun: '' };
        if (y.talepTarihi) yeni.talepTarihi = y.talepTarihi;
        if (e) d.isler[d.isler.indexOf(e)] = yeni; else d.isler.push(yeni);
        eski.set(y.anahtar, yeni);
        eklenen++;
      });
      return { eklenen: eklenen, bugunYapilmis: bugunYapilmis, ekSorgu: ekSorgu, pttYeniden: pttYeniden };
    }

    /* Bağlantı istekler arası beklemeyi kendisi uyguluyorsa (gerçek UYAP bağlantısı) çağrılar arasında ikinci kez beklenmez */
    async function cagir(fn) {
      d.istek++;
      try { return await fn(); } finally { if (!(adaptor && adaptor.kendiBekler)) await bekle(ayar.aralikSn * 1000); }
    }
    const hakGerekli = function (is) { return is.kalemler.some(function (k) { return !is.sonuc[k] && (UCRETLI_KALEMLER.indexOf(k) !== -1 || HAK_KORUMALI.indexOf(k) !== -1); }); };

    async function birIs(is) {
      is.not = '';
      if (!is.dosya) {
        let dosya;
        /* Hak sayacı yalnız haktan düşen bir sorgu (araç, tapu, banka, safahat) yapılacaksa okunur */
        try { dosya = await cagir(function () { return adaptor.dosyaBul(is, { hakOku: hakGerekli(is) }); }); }
        catch (e) {
          if (e && DURDURAN[e.kod]) throw e;
          if (e && e.kod === 'ATLA') { is.durum = 'atlandi'; is.gun = d.gun; is.not = e.message || 'Atlandı'; return; }
          if (e && e.kod === 'KAPALI') { is.durum = 'kapali'; is.gun = d.gun; is.dosyaDurumu = e.message || 'Kapalı'; is.not = 'UYAP\'ta kapalı, sorgu yapılmadı'; return; }
          is.durum = 'hata'; is.gun = d.gun; is.not = 'Dosya aranamadı: ' + (e && e.message ? e.message : 'bilinmeyen hata');
          return;
        }
        if (!dosya) { is.durum = 'bulunamadi'; is.gun = d.gun; is.not = 'Bu daire ve dosya numarasıyla açık ya da kapalı dosya bulunamadı (başka avukatta olabilir ya da daire farklı)'; return; }
        is.dosya = dosya;
        /* UYAP dosyanın kalan ücretsiz hakkını bildirdiyse yerel sayaç ona eşitlenir */
        if (typeof dosya.kalanHak === 'number') d.haklar[is.anahtar] = Math.max(0, ayar.ucretsizHak - dosya.kalanHak);
      }
      if (!is.sayildi) { is.sayildi = true; d.dosyaSayisi++; }
      let hata = 0, atlanan = 0, kapaliAtlanan = 0, kuralHatasi = 0;
      is.sureSiniri = false; is.kuralHatasi = false;
      const notlar = [], hakYokAtlanan = [];
      /* Kapalı dosya yalnız avans iadesi istendiyse açılır; öteki sorgular kapalı dosyada yapılmaz */
      const kapaliDosya = !!is.dosya.kapali;
      if (kapaliDosya) is.dosyaDurumu = is.dosya.dosyaDurum || 'Kapalı';
      /* Dosya sayaç okunmadan bulunduysa (önce yalnız ücretsiz sorgu istenmişti) haktan düşen ilk sorgudan önce sayaç okunur */
      if (!kapaliDosya && adaptor.hakOku && !is.dosya.hakOkundu && typeof is.dosya.kalanHak !== 'number' && hakGerekli(is)) {
        try { await cagir(function () { return adaptor.hakOku(is.dosya); }); }
        catch (e) { if (e && DURDURAN[e.kod]) throw e; }
        if (typeof is.dosya.kalanHak === 'number') d.haklar[is.anahtar] = Math.max(0, ayar.ucretsizHak - is.dosya.kalanHak);
      }
      /* Bağlantı sayacı yeniden okuduysa (tebligatta GİB ve İSKİ adresi sorgusundan sonra) yerel sayım ona eşitlenir */
      const hakEsitle = function () {
        if (!is.dosya || !is.dosya.hakYenilendi) return;
        is.dosya.hakYenilendi = false;
        if (typeof is.dosya.kalanHak === 'number') d.haklar[is.anahtar] = Math.max(0, ayar.ucretsizHak - is.dosya.kalanHak);
      };
      /*
       * Borçlu sorgusu dosyayı atlattıysa (çok borçlu dosya gibi) kalan sorgular yapılmaz; yalnız borçlu seçmeden evraktan
       * okunan haciz tarihleri ve kesinleşme durumu yine yapılır.
       */
      let atlaNotu = '', atlaNotSayisi = 0;
      for (const k of is.kalemler) {
        if (is.sonuc[k]) continue;
        if (atlaNotu && BORCLU_SECMEYEN.indexOf(k) === -1) continue;
        if (kapaliDosya && k !== 'avans') { kapaliAtlanan++; continue; }
        hakEsitle();
        const ucretli = UCRETLI_KALEMLER.indexOf(k) !== -1;
        const hak = d.haklar[is.anahtar] || 0;
        if (ucretli && hak >= ayar.ucretsizHak && !ayar.ucretliIzin) { atlanan++; continue; }
        if (ucretli) d.haklar[is.anahtar] = hak + 1;
        try {
          const r = await cagir(function () { return adaptor.sorgula(is.dosya, k, is); });
          is.sonuc[k] = { deger: r && r.deger ? r.deger : 'bilinmiyor', ozet: metin(r && r.ozet) };
          if (r && r.ek) is.sonuc[k].ek = r.ek;
        } catch (e) {
          if (e && DURDURAN[e.kod]) throw e;
          if (e && e.kod === 'ATLA') {
            if (ucretli) d.haklar[is.anahtar] = hak;
            if (!atlaNotu) { atlaNotu = e.message || 'Atlandı'; atlaNotSayisi = notlar.length; }
            continue;
          }
          /* Hak korumalı sorgu (kamu çalışanı, firma, alacaklı olduğu dosya): ücretsiz hak yoksa bağlantı sorguyu yapmaz */
          if (e && e.kod === 'HAKYOK') { hakYokAtlanan.push(KALEM_ADI[k] + (e.message ? ' (' + e.message + ')' : '')); continue; }
          hata++;
          if (KURAL_HATASI.test(buyuk(e && e.message))) kuralHatasi++;
          if (SURE_SINIRI.test(buyuk(e && e.message))) is.sureSiniri = true;
          notlar.push(KALEM_ADI[k] + ' sorgulanamadı: ' + (e && e.message ? e.message : 'bilinmeyen hata'));
        }
      }
      if (atlaNotu) {
        is.gun = d.gun; is.not = [atlaNotu].concat(notlar.slice(atlaNotSayisi)).join('; ');
        is.durum = Object.keys(is.sonuc).length ? 'kismi' : 'atlandi';
        return;
      }
      hakEsitle();
      if (is.sonuc.tebligat && is.sonuc.tebligat.ek && is.sonuc.tebligat.ek.oneriNotu) notlar.push(is.sonuc.tebligat.ek.oneriNotu);
      /* Malvarlığının yalnız bir kısmı istendiyse sonuçta belli olsun: boş sütun "yok" sanılmasın */
      const istenenMal = is.kalemler.filter(function (k) { return MAL_KALEMLERI.indexOf(k) !== -1; });
      if (istenenMal.length && istenenMal.length < MAL_KALEMLERI.length) notlar.push('Malvarlığında yalnız ' + istenenMal.map(function (k) { return MAL_KISA[k]; }).join(', ') + ' sorgusu istendi');
      if (atlanan) notlar.push(atlanan + ' kalem, dosyanın günlük ücretsiz sorgu hakkı dolduğu için atlandı');
      if (hakYokAtlanan.length) notlar.push('Ücretsiz hak olmadığı için yapılmadı (bu sorgular ücretli başlatılmaz): ' + hakYokAtlanan.join(', '));
      if (kapaliAtlanan) notlar.push('Dosya UYAP\'ta kapalı: yalnız avans iadesine bakıldı, öteki ' + kapaliAtlanan + ' sorgu yapılmadı');
      is.gun = d.gun;
      is.kuralHatasi = hata > 0 && hata === kuralHatasi;
      is.not = notlar.join('; ');
      is.durum = hata && !Object.keys(is.sonuc).length ? 'hata' : (hata || atlanan || kapaliAtlanan || hakYokAtlanan.length) ? 'kismi' : 'tamam';
    }

    async function baslat() {
      if (calisiyor) return;
      calisiyor = true; durIstegi = false; durmaNedeni = '';
      let ardArda = 0;
      bildir({ tur: 'basladi' });
      try {
        for (const is of d.isler) {
          if (is.durum !== 'bekliyor') continue;
          if (durIstegi) { durmaNedeni = 'Duraklatıldı.'; break; }
          gunKontrol();
          if (d.dosyaSayisi >= ayar.gunlukTavan) { durmaNedeni = 'Günlük dosya tavanına (' + ayar.gunlukTavan + ') ulaşıldı.'; break; }
          sonIs = (is.daire ? is.daire + ' ' : '') + is.dosyaNo;
          try {
            await birIs(is);
          } catch (e) {
            durmaNedeni = (e && DURDURAN[e.kod]) || ('Beklenmeyen hata: ' + (e && e.message ? e.message : e));
            await kaydet(d);
            break;
          }
          ardArda = is.durum !== 'hata' ? 0 : is.kuralHatasi ? ardArda : ardArda + 1;
          await kaydet(d);
          bildir({ tur: 'ilerleme', is: is });
          if (ardArda >= ayar.ardArdaHata) { durmaNedeni = 'Art arda ' + ardArda + ' dosyada hata alındı; durduruldu.'; break; }
        }
      } finally {
        calisiyor = false;
        await kaydet(d);
        bildir({ tur: durmaNedeni ? 'durdu' : 'bitti', neden: durmaNedeni });
      }
    }

    function durum() {
      const s = { toplam: d.isler.length, bekliyor: 0, tamam: 0, kismi: 0, hata: 0, bulunamadi: 0, atlandi: 0, kapali: 0, kalanIstek: 0 };
      d.isler.forEach(function (is) {
        s[is.durum] = (s[is.durum] || 0) + 1;
        /* Gerçek istek sayısı: dosyayı bulmak 2 (arama, hak sayacı), borçlu listesi 1, tebligat 3 ila 4, öteki kalemler 1 */
        if (is.durum === 'bekliyor') {
          const kalan = is.kalemler.filter(function (k) { return !is.sonuc[k]; });
          /* Maaş haczi tebligatı: evrak listesi, müzekkere, bir iki tebligat evrakı, barkod ya da mazbata; ortalama 7 istek */
          /* Avans iadesi: evrak listesi, talep evrakı, bir iki reddiyat makbuzu, kaynak tahsilat makbuzu, dekont; ortalama 6 istek */
          /* Maaş haczi cevabı: evrak listesi ve bir iki cevap evrakı; cevap yoksa yalnız liste. Ortalama 3 istek */
          /* Dosyayı bulmak: arama (kapalıysa iki), haktan düşen sorgu varsa hak sayacı */
          /* Haciz tarihleri: evrak listesi (bir iki sayfa) ve içeriği okunan haciz evrakları; ortalama 6 istek. Kesinleşme: borçlu listesi ve kesinleşen borçlu listesi */
          s.kalanIstek += (is.dosya ? 0 : hakGerekli(is) ? 3 : 2) + kalan.reduce(function (t, k) { return t + (k === 'tebligat' ? 4 : k === 'maas' ? 7 : k === 'avans' ? 6 : k === 'hacizler' ? 6 : k === 'maascevap' ? 3 : k === 'kapanma' || k === 'kesinlesme' ? 2 : 1); }, 0);
        }
      });
      s.istek = d.istek; s.dosyaSayisi = d.dosyaSayisi; s.gun = d.gun;
      s.calisiyor = calisiyor; s.durmaNedeni = durmaNedeni; s.sonIs = sonIs;
      s.tahminiSn = Math.round(s.kalanIstek * ayar.aralikSn);
      return s;
    }

    const SONUC = { tamam: 'Tamam', kismi: 'Kısmi', hata: 'Hata', bulunamadi: 'Bulunamadı', atlandi: 'Atlandı', kapali: 'Kapalı' };
    function gunTarihi(t) { const m = metin(t).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/); return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null; }
    function isGunu(is) { const p = (is.gun || d.gun).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }

    /*
     * Maaş haczi tebligatı sayfası: maaş haczi tebligatı istenmiş her dosya için en az bir satır; dosyada birden çok
     * maaş haczi müzekkeresi ya da tebligatı varsa her biri ayrı satır (yeniden eskiye). Sorgulanamayan dosya da
     * (bulunamadı, kapalı, hata) nedeni ile yazılır ki listede eksik kalmasın. Maaş haczi sorgusu yoksa null döner.
     */
    function maasSayfasi(sahte) {
      const baslik = ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'Tebliğ Tarihi', 'İade / Son İşlem Tarihi', 'Açıklama', 'İşveren (Müzekkere Muhatabı)', 'Müzekkere Tarihi', 'Tebligat Türü', 'Tebligat Evrak Tarihi', 'Barkod', 'Tebligat Adresi', 'İşveren Cevabı', 'Kontrol Tarihi', 'Not'];
      const satirlar = [baslik];
      const onEk = sahte ? 'SAHTE SONUÇ (deneme). ' : '';
      d.isler.forEach(function (is) {
        if (is.kalemler.indexOf('maas') === -1) return;
        const r = is.sonuc.maas;
        if (!r) {
          if (is.durum === 'bekliyor') return;
          const neden = { bulunamadi: 'DOSYA BULUNAMADI', kapali: 'DOSYA KAPALI', atlandi: 'ATLANDI' }[is.durum] || 'SORGULANAMADI';
          satirlar.push([is.daire, is.dosyaNo, is.borclu, neden, null, null, '', '', null, '', null, '', '', '', isGunu(is), onEk + [is.dosyaDurumu, is.not].filter(Boolean).join('. ')]);
          return;
        }
        const l = r.ek && Array.isArray(r.ek.satirlar) && r.ek.satirlar.length ? r.ek.satirlar : [{ durum: '', not: r.ozet }];
        l.forEach(function (x) {
          const teblig = /^TEBLİĞ EDİLDİ/.test(metin(x.durum));
          satirlar.push([is.daire, is.dosyaNo, is.borclu, x.durum || '', teblig ? gunTarihi(x.sonucTarihi) : null, teblig ? null : gunTarihi(x.sonucTarihi), x.aciklama || '', x.isveren || '', gunTarihi(x.muzekkereTarihi),
            x.tebligatTuru || '', gunTarihi(x.tebligatTarihi), x.barkod || '', x.adres || '', x.isverenCevabi || '', isGunu(is), onEk + (x.not || '')]);
        });
      });
      if (satirlar.length < 2) return null;
      return { ad: MAAS_SAYFA_ADI, satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 28, 30, 13, 14, 40, 40, 13, 13, 13, 16, 44, 28, 13, 70], dondur: true, filtre: true };
    }

    /*
     * Maaş haczi cevabı sayfası: maaş haczi cevabı istenmiş her dosya için en az bir satır; dosyada birden çok cevap
     * evrakı varsa her biri ayrı satır (maaş haczi cevabı olduğu anlaşılanlar önde, yeniden eskiye). Sorgulanamayan
     * dosya da (bulunamadı, kapalı, hata) nedeni ile yazılır. Maaş haczi cevabı sorgusu yoksa null döner.
     */
    function maasCevapSayfasi(sahte) {
      const baslik = ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'Cevap Tarihi', 'Cevap Veren', 'Net Maaş (TL)', 'Haciz Sırası', 'Önceki Hacizler', 'İşten Ayrılış Tarihi', 'Cevabın Özeti', 'Evrak Türü', 'Müzekkere Tarihi', 'Maaş Haczi Talep Tarihi', 'Cevapsız Geçen Gün', 'Kontrol Tarihi', 'Not'];
      const satirlar = [baslik];
      const onEk = sahte ? 'SAHTE SONUÇ (deneme). ' : '';
      d.isler.forEach(function (is) {
        if (is.kalemler.indexOf('maascevap') === -1) return;
        const r = is.sonuc.maascevap;
        if (!r) {
          if (is.durum === 'bekliyor') return;
          const neden = { bulunamadi: 'DOSYA BULUNAMADI', kapali: 'DOSYA KAPALI', atlandi: 'ATLANDI' }[is.durum] || 'SORGULANAMADI';
          satirlar.push([is.daire, is.dosyaNo, is.borclu, neden, null, '', '', '', '', null, '', '', null, null, '', isGunu(is), onEk + [is.dosyaDurumu, is.not].filter(Boolean).join('. ')]);
          return;
        }
        const l = r.ek && Array.isArray(r.ek.satirlar) && r.ek.satirlar.length ? r.ek.satirlar : [{ durum: '', not: r.ozet }];
        l.forEach(function (x) {
          satirlar.push([is.daire, is.dosyaNo, is.borclu, x.durum || '', gunTarihi(x.cevapTarihi), x.cevapVeren || '', typeof x.netMaas === 'number' ? x.netMaas : '', typeof x.sira === 'number' ? x.sira : '', x.oncekiHacizler || '',
            gunTarihi(x.ayrilisTarihi), x.ozet || '', x.evrakTuru || '', gunTarihi(x.muzekkereTarihi), gunTarihi(x.talepTarihi), typeof x.bekleme === 'number' ? x.bekleme : '', isGunu(is), onEk + (x.not || '')]);
        });
      });
      if (satirlar.length < 2) return null;
      return { ad: MAASCEVAP_SAYFA_ADI, satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 28, 30, 13, 36, 14, 10, 44, 13, 80, 24, 13, 13, 11, 13, 70], dondur: true, filtre: true };
    }

    /*
     * Avans iadesi sayfası: avans iadesi istenmiş her dosya için bir satır. Sorgulanamayan dosya da (bulunamadı,
     * atlandı, hata) nedeni ile yazılır ki listede eksik kalmasın. Avans iadesi sorgusu yoksa null döner.
     */
    function avansSayfasi(sahte) {
      const baslik = ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'İade Tarihi', 'İade Tutarı (TL)', 'Alıcı', 'IBAN', 'Banka Dekontu (EFT)', 'Talep Tarihi', 'Talepten Beri (gün)', 'Talep Evrakı', 'Müdürlük Kararı', 'Reddiyat Açıklaması', 'Kaynak Tahsilat', 'Dosya Durumu', 'Kontrol Tarihi', 'Not'];
      const satirlar = [baslik];
      const onEk = sahte ? 'SAHTE SONUÇ (deneme). ' : '';
      d.isler.forEach(function (is) {
        if (is.kalemler.indexOf('avans') === -1) return;
        const r = is.sonuc.avans;
        const dosyaDurumu = is.dosyaDurumu || (is.dosya && is.dosya.dosyaDurum) || '';
        if (!r) {
          if (is.durum === 'bekliyor') return;
          const neden = { bulunamadi: 'DOSYA BULUNAMADI', kapali: 'DOSYA KAPALI', atlandi: 'ATLANDI' }[is.durum] || 'SORGULANAMADI';
          satirlar.push([is.daire, is.dosyaNo, is.borclu, neden, null, '', '', '', '', gunTarihi(is.talepTarihi), '', '', '', '', '', dosyaDurumu, isGunu(is), onEk + (is.not || '')]);
          return;
        }
        const x = r.ek && r.ek.satir ? r.ek.satir : { durum: '', not: r.ozet };
        satirlar.push([is.daire, is.dosyaNo, is.borclu, x.durum || '', gunTarihi(x.iadeTarihi), typeof x.iadeTutari === 'number' ? x.iadeTutari : '', x.alici || '', x.iban || '', x.dekont || '',
          gunTarihi(x.talepTarihi), typeof x.bekleme === 'number' ? x.bekleme : '', x.talepEvraki || '', x.karar || '', x.aciklama || '', x.kaynak || '', dosyaDurumu, isGunu(is), onEk + (x.not || '')]);
      });
      if (satirlar.length < 2) return null;
      return { ad: AVANS_SAYFA_ADI, satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 28, 34, 13, 14, 34, 30, 18, 13, 12, 30, 60, 30, 46, 16, 13, 80], dondur: true, filtre: true };
    }

    /* Sorgu Planlayıcı'nın doğrudan okuyabildiği sonuç sayfası */
    function sonucSayfasi(sahte) {
      const baslik = ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Araç', 'Tapu', 'SGK / Maaş', 'Banka', 'Adres', 'Tebligat Durumu', 'Önerilen İş', 'Tebliğ Tarihi', 'Tebligat Adresi', 'Tebligat Kontrol Tarihi', 'Son Sorgu Tarihi', 'Kapanma Kontrolü', 'Tahsilat (TL)', 'Kalan Borç (TL)', 'Haciz Süresi Sonu', 'Dosya Durumu', 'Sonuç', 'Not'];
      /* Maaş haczi tebligatı ve avans iadesi özeti yalnız o sorgu yapıldıysa, en sona eklenir: planlayıcının okuduğu sütunların yeri değişmez */
      const maasVar = d.isler.some(function (is) { return is.sonuc && is.sonuc.maas; });
      const avansVar = d.isler.some(function (is) { return is.sonuc && is.sonuc.avans; });
      /* Maaş haczi cevabı özeti en sonda: önceki sürümlerde var olan sütunların yeri değişmez */
      const cevapVar = d.isler.some(function (is) { return is.sonuc && is.sonuc.maascevap; });
      if (maasVar) baslik.push(KALEM_ADI.maas);
      if (avansVar) baslik.push(KALEM_ADI.avans);
      if (cevapVar) baslik.push(KALEM_ADI.maascevap);
      /*
       * 0.11.0 sütunları da yalnız o bilgi varsa ve hep en sonda: araç, taşınmaz ve SGK işyeri ayrıntısı (sorgunun kendi
       * yanıtından), ardından kamu çalışanı, firma, alacaklı olduğu dosya, haciz tarihleri ve kesinleşme durumu özeti.
       */
      const ayrintiVar = function (k) { return d.isler.some(function (is) { return is.sonuc && is.sonuc[k] && is.sonuc[k].ek && is.sonuc[k].ek.ayrinti; }); };
      const sonSutunlar = [['arac', 'Araç Ayrıntısı', 60], ['tapu', 'Taşınmaz Ayrıntısı', 70], ['sgk', 'SGK İşyeri', 60]].filter(function (x) { return ayrintiVar(x[0]); }).map(function (x) { return { k: x[0], ad: x[1], genislik: x[2], ayrinti: true }; })
        .concat(ANA_EXCEL_KALEMLERI.slice().sort(function (x, y) { return KALEM_SIRASI.indexOf(x) - KALEM_SIRASI.indexOf(y); }).filter(function (k) { return d.isler.some(function (is) { return is.sonuc && is.sonuc[k]; }); }).map(function (k) { return { k: k, ad: KALEM_ADI[k], genislik: 60 }; }));
      sonSutunlar.forEach(function (x) { baslik.push(x.ad); });
      const satirlar = [baslik];
      d.isler.forEach(function (is) {
        if (is.durum === 'bekliyor' && !Object.keys(is.sonuc).length) return;
        const h = function (k) {
          const r = is.sonuc[k];
          if (!r || r.deger === 'bilinmiyor') return r && r.ozet ? r.ozet : '';
          if (k === 'adres' || k === 'safahat' || k === 'tebligat' || k === 'kapanma' || ANA_EXCEL_KALEMLERI.indexOf(k) !== -1) return r.ozet;
          if (r.deger === 'yok') return 'Yok';
          return /^VAR/.test(buyuk(r.ozet)) ? r.ozet : 'Var' + (r.ozet ? ': ' + r.ozet : '');
        };
        /* Malvarlığı sorgusunun ve tebligat kontrolünün tarihi ayrı sütunlarda: planlayıcı ikisini ayrı izler */
        const gunu = isGunu(is);
        /* Son Sorgu Tarihi tam malvarlığı sorgusunun tarihidir: dört kalemden biri eksikse yazılmaz, yoksa planlayıcı
           sorgulanmayan kalemleri de sorgulanmış sayar */
        const tarih = MAL_KALEMLERI.every(function (k) { return is.sonuc[k]; }) ? gunu : null;
        const tebligatKontrol = ['tebligat', 'safahat', 'adres'].some(function (k) { return is.sonuc[k]; }) ? gunu : null;
        const teb = is.sonuc.tebligat && is.sonuc.tebligat.ek ? is.sonuc.tebligat.ek : {};
        const kap = is.sonuc.kapanma && is.sonuc.kapanma.ek ? is.sonuc.kapanma.ek : {};
        const satir = [is.daire, is.dosyaNo, is.borclu, h('arac'), h('tapu'), h('sgk'), h('banka'), h('adres'), h('tebligat') || h('safahat'), teb.onerilenIs || '', gunTarihi(teb.tebligTarihi), teb.tebligatAdresi || '', tebligatKontrol, tarih,
          h('kapanma'), typeof kap.tahsilat === 'number' ? kap.tahsilat : '', typeof kap.kalan === 'number' ? kap.kalan : '', gunTarihi(kap.sureSonu), is.dosyaDurumu || (is.dosya && is.dosya.dosyaDurum) || '',
          is.durum === 'bekliyor' ? 'Yarıda kaldı' : SONUC[is.durum], (sahte ? 'SAHTE SONUÇ (deneme). ' : '') + (is.not || '')];
        if (maasVar) satir.push(h('maas'));
        if (avansVar) satir.push(h('avans'));
        if (cevapVar) satir.push(h('maascevap'));
        sonSutunlar.forEach(function (x) { const r = is.sonuc[x.k]; satir.push(x.ayrinti ? (r && r.ek && r.ek.ayrinti) || '' : h(x.k)); });
        satirlar.push(satir);
      });
      return { ad: 'Sorgu Sonuçları', satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 28, 22, 22, 22, 22, 30, 60, 60, 13, 40, 14, 14, 70, 14, 14, 14, 26, 12, 60].concat(maasVar ? [70] : []).concat(avansVar ? [70] : []).concat(cevapVar ? [70] : []).concat(sonSutunlar.map(function (x) { return x.genislik; })), dondur: true, filtre: true };
    }

    const NEDEN = { bulunamadi: 'DOSYA BULUNAMADI', kapali: 'DOSYA KAPALI', atlandi: 'ATLANDI' };
    const onEki = function (sahte) { return sahte ? 'SAHTE SONUÇ (deneme). ' : ''; };
    const hacizSatiri = function (is) { const r = is.sonuc.hacizler; return r && r.ek && r.ek.satir ? r.ek.satir : null; };

    /*
     * Haciz tarihleri sayfası: haciz tarihleri istenmiş her dosya için bir satır. Tarihler evrakın UYAP'taki tarihidir,
     * bir kalemde birden çok tarih eskiden yeniye " / " ile yazılır (ana Excel'deki yazılış). Sorgulanamayan dosya da
     * nedeni ile yazılır. Haciz tarihleri sorgusu yoksa null döner.
     */
    function hacizSayfasi(sahte) {
      const baslik = ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'Araç Haciz Tarihi', 'Araç Haczi Ayrıntısı', 'Taşınmaz Haciz Tarihi', 'Taşınmaz Haczi Ayrıntısı', 'Banka Haciz Tarihi', 'Banka 89/1 İhbarnamesi', 'Banka Haciz Yazısı', 'Banka 89/1 Muhatapları',
        'Maaş Haciz Tarihi', 'Maaş Haczi İşvereni', 'Alacaklı Olduğu Dosya Haczi', 'Haczedilen Dosyalar', 'Banka Dışı 89/1', 'Sınıflanmayan Haciz Evrakı', 'Dosya Durumu', 'Kontrol Tarihi', 'Not'];
      const satirlar = [baslik];
      d.isler.forEach(function (is) {
        if (is.kalemler.indexOf('hacizler') === -1) return;
        const r = is.sonuc.hacizler, x = hacizSatiri(is);
        const dosyaDurumu = is.dosyaDurumu || (is.dosya && is.dosya.dosyaDurum) || '';
        if (!r) {
          if (is.durum === 'bekliyor') return;
          satirlar.push([is.daire, is.dosyaNo, is.borclu, NEDEN[is.durum] || 'SORGULANAMADI', '', '', '', '', '', '', '', '', '', '', '', '', '', '', dosyaDurumu, isGunu(is), onEki(sahte) + (is.not || '')]);
          return;
        }
        if (!x) { satirlar.push([is.daire, is.dosyaNo, is.borclu, r.ozet || '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', dosyaDurumu, isGunu(is), onEki(sahte)]); return; }
        const varMi = x.arac || x.tasinmaz || x.banka || x.maas || x.dosyaAlacagi || x.diger891;
        satirlar.push([is.daire, is.dosyaNo, is.borclu, varMi ? 'Haciz evrakı var' : 'Haciz evrakı görünmüyor', x.arac || '', x.aracAyrinti || '', x.tasinmaz || '', x.tasinmazAyrinti || '', x.banka || '', x.bankaIhbarname || '', x.bankaYazi || '', x.bankaAyrinti || '',
          x.maas || '', x.maasAyrinti || '', x.dosyaAlacagi || '', x.dosyaAlacagiAyrinti || '', x.diger891 || '', x.digerEvrak || '', dosyaDurumu, isGunu(is), onEki(sahte) + (x.not || '')]);
      });
      if (satirlar.length < 2) return null;
      return { ad: HACIZ_SAYFA_ADI, satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 28, 22, 24, 50, 24, 60, 24, 24, 24, 60, 24, 44, 24, 50, 50, 50, 16, 13, 80], dondur: true, filtre: true };
    }

    /*
     * Kesinleşme durumu sayfası: kesinleşme durumu istenmiş her dosya için bir satır. Sorgulanamayan dosya da nedeni ile
     * yazılır (kapalı dosyada "DOSYA KAPALI"). Kesinleşme sorgusu yoksa null döner.
     */
    function kesinlesmeSayfasi(sahte) {
      const baslik = ['İcra Dairesi', 'Dosya No', 'Borçlu', 'Durum', 'Takip Açılış Tarihi', 'Kesinleşme Tarihi', 'Borçlu Sayısı', 'Kesinleşen Borçlu', 'Borçlu Bazında', 'İtiraz ve İlgili Evrak', 'Dosya Durumu', 'Kontrol Tarihi', 'Not'];
      const satirlar = [baslik];
      d.isler.forEach(function (is) {
        if (is.kalemler.indexOf('kesinlesme') === -1) return;
        const r = is.sonuc.kesinlesme;
        const dosyaDurumu = is.dosyaDurumu || (is.dosya && is.dosya.dosyaDurum) || '';
        const acilis = gunTarihi((r && r.ek && r.ek.acilisTarihi) || (is.dosya && is.dosya.acilisTarihi));
        if (!r) {
          if (is.durum === 'bekliyor') return;
          satirlar.push([is.daire, is.dosyaNo, is.borclu, NEDEN[is.durum] || 'SORGULANAMADI', acilis, null, '', '', '', '', dosyaDurumu, isGunu(is), onEki(sahte) + (is.not || '')]);
          return;
        }
        const x = r.ek || {};
        satirlar.push([is.daire, is.dosyaNo, is.borclu, x.durum || r.ozet || '', acilis, gunTarihi(x.kesinlesmeTarihi), typeof x.borcluSayisi === 'number' ? x.borcluSayisi : '', typeof x.kesinlesen === 'number' ? x.kesinlesen : '', x.borclular || '', x.evrak || '',
          dosyaDurumu, isGunu(is), onEki(sahte) + (x.not || '')]);
      });
      if (satirlar.length < 2) return null;
      return { ad: KESINLESME_SAYFA_ADI, satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 28, 30, 14, 14, 10, 11, 60, 70, 16, 13, 70], dondur: true, filtre: true };
    }

    /*
     * "Ana Excel Sütunları" sayfası: büronun ana Excel'iyle aynı sütunlar, aynı sırada (Birim ... FİRMA SORGU HACİZ), ki
     * sonuç oraya sütun sütun aktarılabilsin. Yalnız 0.11.0 sorgularından biri (haciz tarihleri, kesinleşme, kamu
     * çalışanı, firma, alacaklı olduğu dosya) istenmişse üretilir. Sorgulanmamış bilginin hücresi boş kalır ("yok" yazmaz);
     * "ÖDEME PLANI OLANLAR" UYAP'ta olmadığı için hep boştur. Son iki sütun (Kontrol Tarihi, Not) ana Excel'de yoktur.
     */
    function anaExcelSayfasi(sahte) {
      const baslik = ['Birim', 'EsasNo', 'Birim/Esas No', 'Borçlu', 'Takip Açılış Tarihi', 'ÖDEME PLANI OLANLAR', 'Durum', 'Araç Sorgu Sonucu', 'Araç Haciz Tarihi', 'Taşınmaz Sorgu Sonucu', 'Taşınmaz Haciz Tarihi', 'Alacaklı Olduğu Dosya Sorgusu', 'Alacaklı Olduğu Dosya Haczi',
        'Banka Sorgu', 'Banka Haciz', 'Maaş Sorgu', 'Maaş Haciz', 'FİRMA SORGU HACİZ', 'Kontrol Tarihi', 'Not'];
      const satirlar = [baslik];
      d.isler.forEach(function (is) {
        if (!is.kalemler.some(function (k) { return ANA_EXCEL_KALEMLERI.indexOf(k) !== -1; })) return;
        if (is.durum === 'bekliyor' && !Object.keys(is.sonuc).length) return;
        const s = is.sonuc, hac = hacizSatiri(is), kes = s.kesinlesme && s.kesinlesme.ek ? s.kesinlesme.ek : null;
        const istendi = function (k) { return is.kalemler.indexOf(k) !== -1; };
        const neden = NEDEN[is.durum] || 'SORGULANAMADI';
        const ayrinti = function (k) { return (s[k] && s[k].ek && s[k].ek.ayrinti) || ''; };
        const varsiz = function (k) { return metin(s[k].ozet).replace(/^Var:\s*/i, ''); };
        /* Durum: kesinleşme sonucu; kesinleşmemiş dosyada itiraz gibi evrak varsa parantez içinde belirtilir */
        let durum = '';
        if (s.kesinlesme) {
          const isaretler = (metin(kes && kes.evrak).match(/(İtiraz|Yetkisizlik|Durdurma|Kesinleştirme) evrakı:/g) || []).map(function (p) { return p.replace(':', '').toLocaleLowerCase('tr') + ' var'; });
          durum = ((kes && kes.durum) || s.kesinlesme.ozet) + (isaretler.length ? ' (' + isaretler.join(', ') + ')' : '');
        } else if (istendi('kesinlesme') && is.durum !== 'bekliyor') durum = is.durum !== 'kapali' ? neden : /^KAPALI/.test(buyuk(is.dosyaDurumu)) ? is.dosyaDurumu : 'Kapalı' + (is.dosyaDurumu ? ' (' + is.dosyaDurumu + ')' : '');   /* UYAP'taki yazılışıyla: "Kapalı (İnfaz)" */
        const arac = !s.arac ? '' : s.arac.deger === 'yok' ? 'Araç kaydı yok' : s.arac.deger === 'var' ? varsiz('arac') + (ayrinti('arac') ? ': ' + ayrinti('arac') : '') : s.arac.ozet;
        const tapu = !s.tapu ? '' : s.tapu.deger === 'yok' ? 'Kişiye ait taşınmaz kaydı yok.' : s.tapu.deger === 'var' ? (ayrinti('tapu') ? varsiz('tapu').replace(/\s*\(.*$/, '') + ': ' + ayrinti('tapu') : varsiz('tapu')) : s.tapu.ozet;
        const banka = !s.banka ? '' : s.banka.deger === 'yok' ? 'Banka kaydı yok' : s.banka.deger === 'var' ? varsiz('banka') : s.banka.ozet;
        const maas = [!s.sgk ? '' : s.sgk.deger === 'yok' ? 'SGK: aktif çalışan kaydı yok' : s.sgk.deger === 'var' ? ayrinti('sgk') || 'SGK: ' + varsiz('sgk') : 'SGK: ' + s.sgk.ozet,
          !s.kamu ? '' : s.kamu.deger === 'yok' ? 'Kamu: kayıt yok' : s.kamu.deger === 'var' ? s.kamu.ozet : 'Kamu: ' + s.kamu.ozet].filter(Boolean).join(' / ');
        const hacizHucresi = function (alan) { return hac ? hac[alan] || '' : (istendi('hacizler') && is.durum !== 'bekliyor' && !s.hacizler ? neden : ''); };
        const notlar = [hac && hac.not, kes && kes.not, is.not].filter(Boolean);
        satirlar.push([is.daire, is.dosyaNo, metin(is.daire + ' ' + is.dosyaNo), is.borclu, gunTarihi((kes && kes.acilisTarihi) || (is.dosya && is.dosya.acilisTarihi)), '', durum, arac, hacizHucresi('arac'), tapu, hacizHucresi('tasinmaz'),
          s.alacakli ? s.alacakli.ozet : '', hacizHucresi('dosyaAlacagi'), banka, hacizHucresi('banka'), maas, hacizHucresi('maas'), s.firma ? s.firma.ozet : '', isGunu(is), onEki(sahte) + notlar.join(' ')]);
      });
      if (satirlar.length < 2) return null;
      return { ad: ANA_EXCEL_SAYFA_ADI, satirlar: satirlar, baslikSatirlari: [0], genislikler: [24, 14, 34, 28, 14, 12, 30, 50, 22, 60, 22, 50, 22, 30, 22, 60, 22, 50, 13, 80], dondur: true, filtre: true };
    }

    /*
     * İndirilecek Excel'in sayfaları. Maaş haczi tebligatı, maaş haczi cevabı ya da avans iadesi sorgulandıysa ayrıntısı
     * ayrı sayfadadır; listede başka sorgu yoksa o sayfalar öne alınır, varsa planlayıcının okuduğu "Sorgu Sonuçları"
     * ilk sayfa olarak kalır.
     */
    function sonucSayfalari(sahte) {
      /* 0.11.0 sayfaları eskilerin ardından gelir: "Ana Excel Sütunları", "Haciz Tarihleri", "Kesinleşme Durumu" */
      const ana = sonucSayfasi(sahte), ekler = [maasSayfasi(sahte), maasCevapSayfasi(sahte), avansSayfasi(sahte), anaExcelSayfasi(sahte), hacizSayfasi(sahte), kesinlesmeSayfasi(sahte)].filter(Boolean);
      if (!ekler.length) return [ana];
      const yalnizEk = d.isler.every(function (is) { return is.kalemler.every(function (k) { return EK_SAYFALI_KALEMLER.indexOf(k) !== -1; }); });
      return yalnizEk ? ekler.concat([ana]) : [ana].concat(ekler);
    }

    return {
      yukle: yukle, baslat: baslat, durum: durum, sonucSayfasi: sonucSayfasi, maasSayfasi: maasSayfasi, maasCevapSayfasi: maasCevapSayfasi, avansSayfasi: avansSayfasi, sonucSayfalari: sonucSayfalari,
      anaExcelSayfasi: anaExcelSayfasi, hacizSayfasi: hacizSayfasi, kesinlesmeSayfasi: kesinlesmeSayfasi,
      duraklat: function () { if (calisiyor) durIstegi = true; },
      temizle: function () { if (calisiyor) return false; d.isler = []; durmaNedeni = ''; sonIs = ''; return true; },
      ayarla: function (a) {
        ayar = ayarTamamla(Object.assign({}, ayar, a), o.enAzAralik);
        if (adaptor && adaptor.hizAyarla) adaptor.hizAyarla(ayar.aralikSn * 1000);
        return ayar;
      },
      ayar: function () { return Object.assign({}, ayar); },
      veri: function () { return d; }
    };
  }

  kok.SorguKuyrugu = {
    olustur: olustur, isleriCikar: isleriCikar, kalemleriBul: kalemleriBul, ayarTamamla: ayarTamamla, anahtar: anahtar,
    KALEM_ADI: KALEM_ADI, DURDURAN: DURDURAN, VARSAYILAN: VARSAYILAN, UCRETLI_KALEMLER: UCRETLI_KALEMLER, MAL_KALEMLERI: MAL_KALEMLERI,
    KALEM_SIRASI: KALEM_SIRASI, HAK_KORUMALI: HAK_KORUMALI, ANA_EXCEL_KALEMLERI: ANA_EXCEL_KALEMLERI
  };
})(typeof window !== 'undefined' ? window : globalThis);


  /* ===== anaexcel.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * UYAP Sorgu Aracı: SGK / maaş sonucunu ana Excel'e yazma (0.12.0)
 *
 * Kullanıcının seçtiği ana Excel'in bir KOPYASINDA "MAAŞ SORGU UYAP" sütununu doldurur. Kitap yeniden üretilmez: yalnız o
 * sütunun hücreleri, sütunun genişliği ve gereken yeni biçimler eklenir; öteki sayfalar, formüller, süzgeç aynen kalır.
 *
 * Kural (kullanıcının sözü, 23.12.2026): aktif maaşı varsa yeşil; en son maaş aldığı tarih 2 aydan eskiyse kırmızı ve en son
 * işverenin bilgileri. "En son maaş" SGK'nın son bildirim döneminin son günüdür. İşten çıkış tarihi varsa kırmızıdır.
 * Sorgulanamayan ya da karar verilemeyen dosya renksiz kalır; "maaşı yok" sayılmaz.
 */
(function (kok) {
  'use strict';

  const BASLIK = 'MAAŞ SORGU UYAP';
  const GENISLIK = 45;
  const RENK = { yesil: { dolgu: 'FFC6EFCE', yazi: 'FF006100' }, kirmizi: { dolgu: 'FFFFC7CE', yazi: 'FF9C0006' } };

  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  const iki = function (n) { return ('0' + n).slice(-2); };

  /* ---------------- Karar ---------------- */

  /* "gg.aa.yyyy" -> gün sayısı; okunamazsa null */
  function gun(t) {
    const m = metin(t).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000 : null;
  }
  /* "yyyy-aa-gg" gününden iki takvim ayı öncesi (31 Aralık -> 31 Ekim, 30 Nisan -> 28/29 Şubat) */
  function ikiAyOnce(bugun) {
    const p = bugun.split('-').map(Number);
    const sonGun = new Date(Date.UTC(p[0], p[1] - 2, 0)).getUTCDate();
    return Date.UTC(p[0], p[1] - 3, Math.min(p[2], sonGun)) / 86400000;
  }
  function donemSonu(d) { return d ? Date.UTC(d.yil, d.ay, 0) / 86400000 : null; }

  /* Kaydın durumu: aktif, eski, cikmis ya da belirsiz */
  function kayitDurumu(k, bugun) {
    const sinir = ikiAyOnce(bugun), giris = gun(k.giris), cikis = gun(k.cikis), son = donemSonu(k.donem);
    if (cikis !== null && (giris === null || cikis >= giris)) return 'cikmis';
    if (son !== null) return son >= sinir ? 'aktif' : 'eski';
    if (k.aktif === false) return 'eski';
    if (k.aktif === true || (giris !== null && giris >= sinir)) return 'aktif';
    return 'belirsiz';
  }
  function yenilik(k) { return Math.max(donemSonu(k.donem) || 0, gun(k.cikis) || 0, gun(k.giris) || 0); }

  function kayitYaz(k, etiket) {
    return [
      etiket + ': ' + (k.isveren || 'adı UYAP yanıtında yok'),
      k.adres ? 'Adres: ' + k.adres : '',
      k.vkn ? 'Vergi No: ' + k.vkn : '',
      k.sicil ? 'İşyeri Sicil No: ' + k.sicil : '',
      k.asil && k.asil !== k.isveren ? 'Asıl işveren: ' + k.asil + (k.asilVkn ? ' (Vergi No: ' + k.asilVkn + ')' : '') : '',
      k.donem ? 'Son maaş dönemi: ' + iki(k.donem.ay) + '/' + k.donem.yil : 'Son maaş dönemi: UYAP yanıtında yok',
      k.ucret ? 'Maaş: ' + k.ucret : '',
      k.giris ? 'İşe giriş: ' + k.giris : '',
      k.cikis ? 'İşten çıkış: ' + k.cikis : ''
    ].filter(Boolean);
  }

  /* Bir işin T hücresi: { renk: 'yesil' | 'kirmizi' | '', metin, kesin }; yazılacak bir şey yoksa null */
  function hucreMetni(is, bugunYedek) {
    const s = is.sonuc || {}, sgk = s.sgk, kamu = s.kamu;
    const bugun = is.gun || bugunYedek;
    if (!sgk && !kamu) {
      if (is.durum === 'bekliyor' || !(is.kalemler || []).some(function (k) { return k === 'sgk' || k === 'kamu'; })) return null;
      const neden = is.durum === 'kapali' ? 'dosya UYAP\'ta kapalı' + (is.dosyaDurumu ? ' (' + is.dosyaDurumu + ')' : '')
        : metin(is.not).replace(/;?\s*Malvarlığında yalnız [^;]* sorgusu istendi/, '') || 'neden bildirilmedi';
      return { renk: '', kesin: false, metin: 'SORGULANAMADI: ' + neden };
    }
    const tarih = 'Sorgu tarihi: ' + bugun.split('-').reverse().join('.');
    const kayitlar = ((sgk && sgk.ek && sgk.ek.maas) || []).slice().sort(function (a, b) { return yenilik(b) - yenilik(a); });
    const aktifler = kayitlar.filter(function (k) { return kayitDurumu(k, bugun) === 'aktif'; });
    /* Kamu çalışanında dönem gelmez: kayıt varsa ve ayrıldığı yazmıyorsa çalışıyor sayılır */
    const kamuVar = !!kamu && kamu.deger === 'var', kamuAktif = kamuVar && !/AYRIL|TERK|PASİF|PASIF|EMEKLİ|İSTİFA|ÇIKIŞ|SONA ER/.test(buyuk(kamu.ozet));
    const kamuSatiri = kamuVar ? kamu.ozet : kamu ? (kamu.deger === 'yok' ? 'Kamu çalışanı kaydı yok' : 'Kamu çalışanı: ' + kamu.ozet) : 'Kamu çalışanı sorgulanmadı';

    if (aktifler.length || kamuAktif) {
      const l = ['AKTİF MAAŞ VAR'];
      aktifler.slice(0, 3).forEach(function (k) { l.push.apply(l, kayitYaz(k, 'İşveren')); });
      if (kamuVar) l.push(kamu.ozet);
      return { renk: 'yesil', kesin: true, metin: l.concat([tarih]).join('\n') };
    }
    if (kayitlar.length) {
      const k = kayitlar[0], durum = kayitDurumu(k, bugun);
      if (durum === 'belirsiz') return { renk: '', kesin: false, metin: ['ELLE BAKIN: SGK kaydı var, son maaş dönemi okunamadı'].concat(kayitYaz(k, 'İşveren'), [kamuSatiri, tarih]).join('\n') };
      return { renk: 'kirmizi', kesin: true, metin: [durum === 'cikmis' ? 'AKTİF MAAŞ YOK: işten çıkmış' : 'AKTİF MAAŞ YOK: son maaş 2 aydan eski'].concat(kayitYaz(k, 'Son işveren'), [kamuSatiri, tarih]).join('\n') };
    }
    if (sgk && sgk.deger === 'yok') return { renk: 'kirmizi', kesin: true, metin: ['AKTİF MAAŞ YOK: SGK\'da (4/A) aktif çalışma kaydı yok', kamuSatiri, tarih].join('\n') };
    return { renk: '', kesin: false, metin: [sgk ? (/^Tüzel/.test(sgk.ozet) ? sgk.ozet : 'ELLE BAKIN: ' + (sgk.ozet || 'SGK yanıtı okunamadı')) : 'SGK çalışan sorgusu yapılmadı', sgk && /^Tüzel/.test(sgk.ozet) ? '' : kamuSatiri, tarih].filter(Boolean).join('\n') };
  }

  /* ---------------- Ana Excel'de satırlar ---------------- */

  /* Başlıkları ada göre bulur: { sayfa, satir, daire, no, hedef } ya da null */
  function sutunlariBul(sayfalar) {
    for (const s of sayfalar) {
      for (let i = 0; i < Math.min(s.satirlar.length, 15); i++) {
        const b = (s.satirlar[i] || []).map(function (h) { return buyuk(h).replace(/\s+/g, ' '); });
        const hedef = b.indexOf(BASLIK);
        if (hedef === -1) continue;
        const no = b.findIndex(function (h) { return /^(ESAS ?NO|DOSYA ?NO)$/.test(h); }), daire = b.findIndex(function (h) { return /^(BİRİM|BIRIM|İCRA DAİRESİ)$/.test(h); });
        if (no !== -1 && daire !== -1) return { sayfa: s.ad, satirlar: s.satirlar, satir: i, daire: daire, no: no, hedef: hedef };
      }
    }
    return null;
  }

  /* Hangi satıra ne yazılacak. Dolu bir hücrenin üstüne ancak kesin bir sonuç yazılır. */
  function plan(sutun, isler, anahtar, bugun) {
    const harita = new Map();
    isler.forEach(function (is) { const h = hucreMetni(is, bugun); if (h) harita.set(is.anahtar, h); });
    const yazilar = new Map(), kullanilan = new Set(), sayi = { yesil: 0, kirmizi: 0, renksiz: 0, korunan: 0, eslesmeyen: 0 };
    for (let i = sutun.satir + 1; i < sutun.satirlar.length; i++) {
      const r = sutun.satirlar[i] || [];
      if (!metin(r[sutun.no])) continue;
      const a = anahtar(r[sutun.daire], r[sutun.no]), h = harita.get(a);
      if (!h) continue;
      kullanilan.add(a);
      if (!h.kesin && metin(r[sutun.hedef])) { sayi.korunan++; continue; }
      yazilar.set(i + 1, h);
      sayi[h.renk || 'renksiz']++;
    }
    harita.forEach(function (h, a) { if (!kullanilan.has(a)) sayi.eslesmeyen++; });
    return { yazilar: yazilar, sayi: sayi };
  }

  /* ---------------- xlsx içine yazma ---------------- */

  function kacis(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function coz(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&#(\d+);/g, function (m, n) { return String.fromCodePoint(+n); }).replace(/&amp;/g, '&'); }
  function oz(etiket, ad) { const m = etiket.match(new RegExp('\\s' + ad + '="([^"]*)"')); return m ? m[1] : null; }
  function kolonNo(ref) { let n = 0; for (const c of ref.replace(/\d+$/, '')) n = n * 26 + c.charCodeAt(0) - 64; return n; }

  /* Verilen temel biçimlerin yeşil ve kırmızı eşlerini ekler; { xml, stil(temel, renk) } */
  function stilEkle(xml, istenen) {
    const bolum = function (ad) {
      const m = xml.match(new RegExp('<' + ad + '\\b[^>]*>[\\s\\S]*?</' + ad + '>'));
      if (!m) throw new Error('Excel\'in biçim bölümü okunamadı (' + ad + ').');
      return m[0];
    };
    const dizi = function (b, ad) { return b.replace(/^<[^>]*>/, '').match(new RegExp('<' + ad + '\\b[^>]*?/>|<' + ad + '\\b[^>]*>[\\s\\S]*?</' + ad + '>', 'g')) || []; };
    const fontB = bolum('fonts'), dolguB = bolum('fills'), xfB = bolum('cellXfs');
    const fontlar = dizi(fontB, 'font'), dolgular = dizi(dolguB, 'fill'), xfler = dizi(xfB, 'xf');
    const yeniFont = [], yeniDolgu = [], yeniXf = [], harita = {}, dolguNo = {};
    istenen.forEach(function (anahtar) {
      const p = anahtar.split('|'), renk = RENK[p[1]], xf = xfler[+p[0]] || xfler[0];
      if (dolguNo[p[1]] === undefined) {
        dolguNo[p[1]] = dolgular.length + yeniDolgu.length;
        yeniDolgu.push('<fill><patternFill patternType="solid"><fgColor rgb="' + renk.dolgu + '"/><bgColor indexed="64"/></patternFill></fill>');
      }
      let f = fontlar[+(oz(xf, 'fontId') || 0)] || '<font><sz val="11"/><name val="Calibri"/></font>';
      const c = '<color rgb="' + renk.yazi + '"/>';
      f = /<color\b[^>]*\/>/.test(f) ? f.replace(/<color\b[^>]*\/>/, c) : /<sz\b[^>]*\/>/.test(f) ? f.replace(/<sz\b[^>]*\/>/, function (m) { return m + c; }) : f;
      const fontNo = fontlar.length + yeniFont.length;
      yeniFont.push(f);
      let bas = xf.match(/^<xf\b[^>]*?(?=\/?>)/)[0].replace(/\s(fontId|fillId|applyFont|applyFill|applyAlignment)="[^"]*"/g, '');
      bas += ' fontId="' + fontNo + '" fillId="' + dolguNo[p[1]] + '" applyFont="1" applyFill="1" applyAlignment="1"';
      harita[anahtar] = xfler.length + yeniXf.length;
      yeniXf.push(bas + '><alignment vertical="center" wrapText="1"/></xf>');
    });
    const ekle = function (b, ad, eski, yeni) {
      const n = eski.length + yeni.length;
      return b.replace(/^<[^>]*>/, function (m) { return /\scount="/.test(m) ? m.replace(/\scount="\d+"/, ' count="' + n + '"') : m; }).replace(new RegExp('</' + ad + '>$'), function () { return yeni.join('') + '</' + ad + '>'; });
    };
    const degis = function (x, a, b) { return x.replace(a, function () { return b; }); };
    xml = degis(xml, fontB, ekle(fontB, 'fonts', fontlar, yeniFont));
    xml = degis(xml, dolguB, ekle(dolguB, 'fills', dolgular, yeniDolgu));
    xml = degis(xml, xfB, ekle(xfB, 'cellXfs', xfler, yeniXf));
    return { xml: xml, stil: function (temel, renk) { return renk ? harita[temel + '|' + renk] : temel; } };
  }

  /* Sayfa XML'inde kolon (1'den sayılan) hücrelerini yazar. "stilBul" iki kez kullanılır: önce gereken biçimler toplanır */
  function sayfaYaz(xml, kolon, harf, yazilar, stilBul) {
    let kolonStili = 0;
    (xml.match(/<col\b[^>]*\/>/g) || []).forEach(function (c) { if (+oz(c, 'min') <= kolon && +oz(c, 'max') >= kolon) kolonStili = +(oz(c, 'style') || 0); });
    let yazilan = 0;
    const cikti = xml.replace(/<row\b[^>]*?\/>|<row\b[^>]*>[\s\S]*?<\/row>/g, function (satir) {
      const bas = satir.match(/^<row\b[^>]*>/)[0], n = +oz(bas, 'r'), h = yazilar.get(n);
      if (!h) return satir;
      const bos = /\/>$/.test(bas), ic = bos ? '' : satir.slice(bas.length, -6);
      const hucreler = ic.match(/<c\b[^>]*?\/>|<c\b[^>]*>[\s\S]*?<\/c>/g) || [];
      let temel = /\scustomFormat="1"/.test(bas) ? +(oz(bas, 's') || 0) : kolonStili, yer = hucreler.length, sil = 0;
      for (let i = 0; i < hucreler.length; i++) {
        const k = kolonNo(oz(hucreler[i].match(/^<c\b[^>]*>/)[0], 'r'));
        if (k < kolon) continue;
        yer = i;
        if (k === kolon) { sil = 1; temel = +(oz(hucreler[i].match(/^<c\b[^>]*>/)[0], 's') || 0); }
        break;
      }
      hucreler.splice(yer, sil, '<c r="' + harf + n + '" s="' + stilBul(temel, h.renk) + '" t="inlineStr"><is><t xml:space="preserve">' + kacis(h.metin) + '</t></is></c>');
      yazilan++;
      return (bos ? bas.replace(/\/>$/, '>') : bas) + hucreler.join('') + '</row>';
    });
    return { xml: cikti, yazilan: yazilan };
  }

  function genislet(xml, kolon) {
    return xml.replace(/<col\b[^>]*\/>/g, function (c) {
      if (+oz(c, 'min') !== kolon || +oz(c, 'max') !== kolon || +(oz(c, 'width') || 0) >= GENISLIK) return c;
      c = c.replace(/\swidth="[^"]*"/, ' width="' + GENISLIK + '"');
      return /\scustomWidth=/.test(c) ? c : c.replace(/\/>$/, ' customWidth="1"/>');
    });
  }

  function yolCoz(hedef) { return hedef.charAt(0) === '/' ? hedef.slice(1) : 'xl/' + hedef.replace(/^\.\//, ''); }

  /* Kitabın baytlarında sayfanın kolonunu (0'dan sayılan) doldurur, yeni kitabın baytlarını döndürür */
  async function kitabaYaz(b, sayfaAdi, kolonSifirdan, yazilar) {
    const ic = kok.ExcelOkuyucu._ic, Y = kok.ExcelYazici;
    const zip = ic.zipAc(b), dosyalar = [];
    for (const [ad, e] of zip) if (!/\/$/.test(ad)) dosyalar.push([ad, await ic.ac(b, e)]);
    const bul = function (yol) { const d = dosyalar.find(function (x) { return x[0].toLowerCase() === yol.toLowerCase(); }); if (!d) throw new Error('Excel\'in içinde ' + yol + ' bulunamadı.'); return d; };
    const oku = function (yol) { return new TextDecoder('utf-8').decode(bul(yol)[1]); };
    const yaz = function (yol, x) { bul(yol)[1] = new TextEncoder().encode(x); };
    const sayfa = (oku('xl/workbook.xml').match(/<sheet\b[^>]*\/>/g) || []).find(function (s) { return coz(oz(s, 'name') || '') === sayfaAdi; });
    if (!sayfa) throw new Error('"' + sayfaAdi + '" sayfası bulunamadı.');
    const iliskiler = oku('xl/_rels/workbook.xml.rels').match(/<Relationship\b[^>]*\/>/g) || [];
    const kimlik = oz(sayfa, 'r:id'), sayfaYolu = yolCoz(oz(iliskiler.find(function (r) { return oz(r, 'Id') === kimlik; }), 'Target'));
    const stilYolu = yolCoz(oz(iliskiler.find(function (r) { return /\/styles$/.test(oz(r, 'Type') || ''); }), 'Target'));
    const kolon = kolonSifirdan + 1, harf = Y.kolonHarfi(kolonSifirdan), xml = oku(sayfaYolu);
    const gereken = new Set();
    sayfaYaz(xml, kolon, harf, yazilar, function (t, r) { if (r) gereken.add(t + '|' + r); return t; });
    const st = stilEkle(oku(stilYolu), Array.from(gereken));
    const s = sayfaYaz(xml, kolon, harf, yazilar, st.stil);
    if (s.yazilan !== yazilar.size) throw new Error('Yazılması gereken ' + yazilar.size + ' satırın ' + s.yazilan + ' tanesi bulundu; dosya üretilmedi.');
    yaz(stilYolu, st.xml);
    yaz(sayfaYolu, genislet(s.xml, kolon));
    return Y.zipYaz(dosyalar, true);
  }

  /* Baştan sona: ana Excel baytları + sorgu sonuçları -> { bayt, sayi, sayfa } */
  async function doldur(tampon, dosyaAdi, isler, anahtar, bugun) {
    const b = tampon instanceof Uint8Array ? tampon : new Uint8Array(tampon);
    if (!(b[0] === 0x50 && b[1] === 0x4B)) throw new Error('Ana Excel .xlsx biçiminde olmalı.');
    const sutun = sutunlariBul(await kok.ExcelOkuyucu.oku(b, dosyaAdi));
    if (!sutun) throw new Error('"' + dosyaAdi + '" içinde Birim, EsasNo ve "' + BASLIK + '" başlıkları olan bir sayfa bulunamadı.');
    const p = plan(sutun, isler, anahtar, bugun);
    if (!p.yazilar.size) throw new Error('Bu Excel\'deki dosyalar için yazılacak SGK / maaş sonucu yok.' + (p.sayi.korunan ? ' ' + p.sayi.korunan + ' dolu hücre korundu.' : ''));
    return { bayt: await kitabaYaz(b, sutun.sayfa, sutun.hedef, p.yazilar), sayi: p.sayi, sayfa: sutun.sayfa };
  }

  kok.AnaExcel = { doldur: doldur, hucreMetni: hucreMetni, kayitDurumu: kayitDurumu, ikiAyOnce: ikiAyOnce, sutunlariBul: sutunlariBul, plan: plan, kitabaYaz: kitabaYaz, BASLIK: BASLIK };
})(typeof window !== 'undefined' ? window : globalThis);


  /* ===== ocr.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * UYAP Sorgu Aracı: tarama okuyucu (OCR) istemcisi
 *
 * Taranmış evrakın (metni olmayan PDF, TIFF, JPEG, PNG) metnini okutur. Okuma işi, sayfaya konan görünmeyen bir
 * çerçevede yapılır (ocr/cerceve.html): Tesseract'ın Türkçe modeli ve pdf.js orada çalışır. Eklentide çerçeve
 * eklentinin kendi klasöründen, siteden yüklenen sürümde sitenin kendi klasöründen açılır. Evrak çerçeveye bu
 * bilgisayarın içinde verilir; hiçbir yere gönderilmez.
 *
 *   UspOcr.oku(bayt, { enCokSayfa }) -> Promise<{ bicim, sayfaSayisi, sayfalar: [{ metin, guven, aci, ms }] }>
 */
(function (kok) {
  'use strict';

  const HAZIR_BEKLEME_MS = 30000;      /* çerçevenin açılması */
  const ACILIS_MS = 90000;             /* motorun ve dil verisinin ilk yüklenişi */
  const SAYFA_MS = 150000;             /* bir sayfanın okunması (en kötü durumda dört yön denenir) */
  let cerceve = null, hazir = null, sira = Promise.resolve(), sayac = 0;

  function yol() {
    try { if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) return chrome.runtime.getURL('ocr/'); } catch (e) { /* eklenti bağlamı yok */ }
    return kok.__uspOcrYol || '';
  }
  function varMi() { return typeof document !== 'undefined' && !!yol(); }

  function kapat() {
    if (cerceve && cerceve.parentNode) cerceve.parentNode.removeChild(cerceve);
    cerceve = null; hazir = null;
  }

  function ac() {
    if (hazir) return hazir;
    const bekleyen = new Promise(function (coz, red) {
      const taban = yol();
      if (!taban || typeof document === 'undefined') { red(new Error('Tarama okuyucu bu sayfada yok')); return; }
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.setAttribute('tabindex', '-1'); f.title = 'UYAP Sorgu Aracı tarama okuyucu';
      f.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;border:0;opacity:0;pointer-events:none;z-index:-1';
      function dinle(e) {
        const v = e.data;
        if (e.source !== f.contentWindow || !v || v.tip !== 'usp-ocr-hazir') return;
        temizle(); coz(f);
      }
      function temizle() { clearTimeout(zaman); kok.removeEventListener('message', dinle); }
      const zaman = setTimeout(function () { temizle(); kapat(); red(new Error('Tarama okuyucu açılamadı (çerçeve yanıt vermedi)')); }, HAZIR_BEKLEME_MS);
      kok.addEventListener('message', dinle);
      f.src = taban + 'cerceve.html';
      cerceve = f;
      (document.body || document.documentElement).appendChild(f);
    });
    hazir = bekleyen;
    bekleyen.catch(function () { if (hazir === bekleyen) hazir = null; });
    return bekleyen;
  }

  function istek(is, ek, aktar, sure) {
    return ac().then(function (f) {
      return new Promise(function (coz, red) {
        const id = 'o' + (++sayac) + Math.random().toString(36).slice(2, 8);
        function dinle(e) {
          const v = e.data;
          if (e.source !== f.contentWindow || !v || v.tip !== 'usp-ocr-yanit' || v.id !== id) return;
          clearTimeout(zaman); kok.removeEventListener('message', dinle);
          if (v.hata) red(new Error(v.hata)); else coz(v);
        }
        /* Yanıt gelmediyse çerçeve takılmıştır: kaldırılır, sonraki evrak yeni çerçeveyle okunur */
        const zaman = setTimeout(function () { kok.removeEventListener('message', dinle); kapat(); red(new Error('Tarama okuyucu yanıt vermedi')); }, sure);
        kok.addEventListener('message', dinle);
        try { f.contentWindow.postMessage(Object.assign({ tip: 'usp-ocr', id: id, is: is }, ek), new URL(f.src).origin, aktar || []); }
        catch (hata) { clearTimeout(zaman); kok.removeEventListener('message', dinle); red(new Error('Tarama okuyucuya evrak verilemedi')); }
      });
    });
  }

  /* İstekler sırayla işlenir: aynı anda tek evrak okunur */
  function sirayla(is) { const s = sira.then(is, is); sira = s.catch(function () {}); return s; }

  function oku(bayt, secenek) {
    const enCok = Math.max(1, Math.min(6, (secenek && secenek.enCokSayfa) || 3));
    return sirayla(function () {
      const kopya = new Uint8Array(bayt).slice().buffer;
      return istek('oku', { veri: kopya, enCokSayfa: enCok }, [kopya], ACILIS_MS + enCok * SAYFA_MS);
    });
  }
  function hazirla() { return sirayla(function () { return istek('hazirla', {}, [], ACILIS_MS); }); }

  kok.UspOcr = { varMi: varMi, oku: oku, hazirla: hazirla, kapat: kapat };
})(typeof window !== 'undefined' ? window : globalThis);


  /* ===== adaptor.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * UYAP Sorgu Aracı: bağlantılar
 *
 * Motorun UYAP ile konuştuğu tek yer burasıdır. Her bağlantı iki işlev verir:
 *   dosyaBul({ daire, dosyaNo, borclu })  -> dosya nesnesi ya da null
 *   sorgula(dosya, kalem, is)             -> { deger: 'var' | 'yok' | 'bilinmiyor', ozet: 'metin' }
 * Durması gereken hallerde { kod: 'CAPTCHA' | 'KISIT' | 'OTURUM' }, dosyanın
 * atlanması gereken hallerde { kod: 'ATLA', message } fırlatır.
 *
 * Gerçek bağlantı, Avukat Portal'ın kendi ekranlarının attığı isteklerin
 * aynısını atar (15 Kasım 2026'da açık oturumda gözlendi):
 *   avukat_mahkemeleri_sorgula.ajx   daire listesi (ad -> birimId)
 *   search_phrase_detayli.ajx        daire + yıl/sıra ile dosya
 *   ws_sorgu_bakiyesi.ajx            dosyanın kalan ücretsiz sorgu hakkı
 *   dosya_borclu_list.ajx            dosyanın borçluları
 *   borclu_bilgileri_goruntule_*.ajx borçlu sorguları
 *   dosya_safahat_bilgileri_brd.ajx  safahat
 *   list_dosya_evraklar.ajx          evrak listesi (tebligat evrakını bulmak için)
 *   view_document_brd.uyap           evrakın PDF'i (maaş haczi sorgusunda UDF gelirse content.xml'i okunur; maaş haczi
 *                                    cevabı sorgusunda KEP kapağı olan HTML evrak da okunur)
 *   ptt_barkod_sorgula.ajx           İmza Pro'nun PTT barkod sorgusu (UYAP'ın değil)
 *   dosyaAyrintiBilgileri_brd.ajx    alacak kalemleri ve yapılmış tahsilat (kapanma kontrolü)
 *   dosya_tahsilat_reddiyat_bilgileri_brd.ajx  Tahsilat/Reddiyat sekmesi (avans iadesi sorgusunda yalnız karşılaştırma için;
 *                                    yanıt biçimi henüz doğrulanmadı)
 *   getTakibiKesinlesenBorcluListesi_brd.ajx   takibi kesinleşen borçlular (kesinleşme durumu; 21 Aralık 2026'da iki
 *                                    gerçek dosyada denendi: kesinleşmiş dosyada borçlu döndü, kesinleşmemişte boş liste)
 *   dosya_icra_kesinlesme_bilgileri_brd.ajx    borçlu bazında kesinleşme (yalnız liste eşleşmezse)
 *   borclu_bilgileri_goruntule_firma.ajx, …_icra_dosyasi.ajx, …_sgk_kamuCalisaniBilgileri.ajx
 *                                    firma kaydı, alacaklı olduğu icra dosyaları, SGK kamu çalışanı. Bu üçünün yanıt
 *                                    biçimi portalın kendi kodundan okundu, gerçek sorguyla henüz doğrulanmadı;
 *                                    haktan düşüp düşmedikleri de ölçülmedi (bkz. hakKorumaliIstek)
 * İstekler JSON gövdeli POST'tur, oturum çereziyle gider. Portal İmza Pro
 * üzerinden açıldıysa İmza Pro'nun denetim başlıkları (X-Dosya-No vb.) da
 * portalın kendi yaptığı gibi doldurulur.
 *
 * UYAP'ın kendi adresinde (avukat.uyap.gov.tr; 0.13.0, 29 Aralık 2026): uçlar kök
 * yoldadır, denetim başlıkları gönderilmez. Yukarıdaki uçların PTT barkod sorgusu
 * dışındaki hepsi portalın kendi kodunda aynı adla vardır (girişsiz bakıldı);
 * PTT barkod sorgusu İmza Pro'nundur, burada yapılmaz. Oturum yokken uçlar 401 ve
 * <root><error>nosessionobject</error></root> döndürür. Açık oturumla gerçek
 * dosyada henüz denenmedi.
 *
 * Yanıt biçimleri 15 Kasım 2026'da gerçek dosyalarla doğrulandı: araç (EGM),
 * tapu (TAKBİS), banka, SGK (SSK çalışan), adres (MERNİS ve MERSİS), safahat,
 * evrak listesi, tebligat evrakı ve PTT barkod yanıtı (tebliğ ve iade). UYAP
 * "kayıt yok" sonucunu hata işaretiyle ve düz metinle bildirir ("Kişiye ait
 * taşınmaz kaydı yok."); hasData alanı güvenilir değildir, sonuç içerikten okunur.
 * Tanınmayan her yanıt "bilinmiyor" döner ve biçimi (değerleri değil) tanı
 * kaydına yazılır.
 */
(function (kok) {
  'use strict';

  const CAPTCHA_KODLARI = ['PRTL_GNL_100063', 'PRTL_GNL_100063-1'];
  const OTURUM_KODLARI = ['PRTL_GNL_100026', 'PRTL_GNL_100026-1', 'PRTL_GNL_100032'];
  const ICRA = { yargiTuru: '2', birimTuru2: '1101', birimTuru3: '2', icraDosyasiTurKod: 35 };
  const UCLAR = {
    birimler: 'avukat_mahkemeleri_sorgula.ajx',
    ara: 'search_phrase_detayli.ajx',
    bakiye: 'ws_sorgu_bakiyesi.ajx',
    borclular: 'dosya_borclu_list.ajx',
    arac: 'borclu_bilgileri_goruntule_egm_brd.ajx',
    tapu: 'borclu_bilgileri_goruntule_takbis.ajx',
    banka: 'borclu_bilgileri_goruntule_banka.ajx',
    sgk: 'borclu_bilgileri_goruntule_sgk_sskCalisaniBilgileri.ajx',
    mernis: 'borclu_bilgileri_goruntule_mernis.ajx',
    mersis: 'borclu_bilgileri_goruntule_mersis.ajx',
    safahat: 'dosya_safahat_bilgileri_brd.ajx',
    evraklar: 'list_dosya_evraklar.ajx',
    belge: 'view_document_brd.uyap',
    ptt: 'ptt_barkod_sorgula.ajx',
    ayrinti: 'dosyaAyrintiBilgileri_brd.ajx',
    tahRed: 'dosya_tahsilat_reddiyat_bilgileri_brd.ajx',
    gib: 'borclu_bilgileri_goruntule_gib_adres.ajx',
    iski: 'borclu_bilgileri_goruntule_iski.ajx',
    kesinlesenler: 'getTakibiKesinlesenBorcluListesi_brd.ajx',
    kesinlesme: 'dosya_icra_kesinlesme_bilgileri_brd.ajx',
    firma: 'borclu_bilgileri_goruntule_firma.ajx',
    alacakli: 'borclu_bilgileri_goruntule_icra_dosyasi.ajx',
    kamu: 'borclu_bilgileri_goruntule_sgk_kamuCalisaniBilgileri.ajx'
  };
  /* Haktan düşüp düşmediği ölçülmemiş borçlu kutusu sorguları: yalnız ücretsiz hak varken yapılır, ücretli başlatılmaz */
  const HAK_KORUMALI = ['kamu', 'firma', 'alacakli'];
  const HAK_OLCUM_SAYISI = 2;            /* her sorgu ve sonuç türü için sayaçla kaç kez ölçüm yapılacağı */
  const HAK_TAZE_MS = 5 * 60000;         /* bundan eski sayaç bilgisine güvenilmez, sayaç yeniden okunur */
  /* Dosyada adres araştırması yapıldığını gösteren evrak adları (gerçek evrak adlarıyla doğrulanmadı) */
  const ARASTIRMA_EVRAKI = /TİCARET SİCİL|SİCİL MÜDÜR|ADRES ARAŞTIR|ADRES TESPİT|ADRES SOR/;
  /* UYAP aynı hesapla aynı anda ikinci sorguya izin vermez: "Eş zamanlı olarak birden fazla sorgulama yapamazsınız!" */
  const MESGUL_KODU = 'PRTL_GNL_10001-61';
  const MESGUL_BEKLEME_MS = 20000;
  const MESGUL_DENEME = 2;
  const SURE_UYARI_GUN = 60;
  const EN_COK_BELGE = 3;
  const EN_COK_EVRAK_SAYFASI = 3;

  const YOK_KALIBI = /KAYDI YOK|KAYIT YOK|KAYDI BULUNAMA|KAYIT BULUNAMA|BULUNMAMAKTADIR|BULUNAMAMIŞTIR|BULUNAMADI/;

  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  /* Adres nesnesindeki metinleri sırasıyla birleştirir (kimlik no, tarih ve kod alanları hariç) */
  function adresMetni(a) {
    const parcalar = [];
    (function gez(o, d) {
      if (!o || typeof o !== 'object' || d > 3) return;
      Object.keys(o).forEach(function (k) {
        if (/kimlik|tarih|adresno|kod|^id$/i.test(k)) return;
        const v = o[k];
        if (typeof v === 'string') { const t = metin(v); if (t && parcalar.indexOf(t) === -1) parcalar.push(t); }
        else if (v && typeof v === 'object') gez(v, d + 1);
      });
    })(a, 0);
    return parcalar.join(' ').slice(0, 300);
  }
  function daireDuzelt(v) { return buyuk(v).replace(/^T\.? ?C\.? /, '').replace(/MÜDÜRLÜĞÜ|DAİRESİ/g, '').replace(/\s+/g, ' ').trim(); }

  /* "gg/aa/yyyy" ya da "gg.aa.yyyy" -> sıralanabilir sayı (yyyymmgg); okunamazsa 0 */
  function tarihSayisi(t) {
    const m = metin(t).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
    return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0;
  }
  /* "gg/aa/yyyy" ya da "gg.aa.yyyy" -> gün sayısı (1970'ten beri); okunamazsa null */
  function gunSayisi(t) {
    const m = metin(t).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
    return m ? Math.round(Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000) : null;
  }
  function gundenTarih(g) {
    const d = new Date(g * 86400000);
    return ('0' + d.getUTCDate()).slice(-2) + '.' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '.' + d.getUTCFullYear();
  }
  function birYilSonra(g) {
    const d = new Date(g * 86400000);
    const s = Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate());
    return Math.round(s / 86400000);
  }
  function para(n) { return (Math.round(n * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  /*
   * Ödeme durumu: dosya ayrıntısındaki alacak kalemleri ile yapılmış tahsilat karşılaştırılır.
   * Toplam, takipten sonra işleyen faizi içermez; kesin tutar için dosya hesabına bakılmalıdır.
   */
  function odemeDurumu(a) {
    const sayi = function (k) { return a && typeof a[k] === 'number' && isFinite(a[k]) ? a[k] : null; };
    if (sayi('alacakKalemToplamTutar') === null || sayi('yapilmisBorcTahsilati') === null) return null;
    const toplam = ['alacakKalemToplamTutar', 'alacakKalemFaizTutar', 'takipSonrasiMasraf', 'vekaletUcreti', 'tahsilHarci'].reduce(function (t, k) { return t + (sayi(k) || 0); }, 0);
    const tahsilat = sayi('yapilmisBorcTahsilati'), kalan = Math.max(0, toplam - tahsilat), oran = toplam > 0 ? tahsilat / toplam : 0;
    const yuzde = '%' + Math.floor(oran * 100);
    const s = { tahsilat: Math.round(tahsilat * 100) / 100, toplam: Math.round(toplam * 100) / 100, kalan: Math.round(kalan * 100) / 100, isaret: '' };
    if (toplam > 0 && oran >= 0.995) { s.isaret = 'ödenmiş'; s.metin = 'Borç ödenmiş görünüyor, kapatılabilir: tahsilat ' + para(tahsilat) + ' TL, alacak kalemleri toplamı ' + para(toplam) + ' TL'; }
    else if (oran >= 0.9) { s.isaret = 'büyük kısmı ödenmiş'; s.metin = 'Büyük kısmı tahsil edilmiş (' + yuzde + '): tahsilat ' + para(tahsilat) + ' TL, kalan yaklaşık ' + para(kalan) + ' TL'; }
    else if (tahsilat > 0) s.metin = 'Kısmi tahsilat (' + yuzde + '): tahsilat ' + para(tahsilat) + ' TL, kalan yaklaşık ' + para(kalan) + ' TL';
    else s.metin = 'Tahsilat yok; alacak kalemleri toplamı ' + para(toplam) + ' TL';
    return s;
  }

  /*
   * Haciz isteme süresi (İİK 78): ödeme emrinin tebliğinden itibaren bir yıl içinde haciz
   * istenmezse hak düşer ve dosya işlemden kaldırılır. Süresinde haciz istenmişse hak düşmez;
   * süre her haciz talebiyle yeniden başlamaz (Yargıtay 12. HD, E.2016/14156 K.2017/5854).
   * İtiraz, dava ve taksit süreleri hesaba katılmaz; program bunları bilemez.
   */
  function sureDurumu(evraklar, tebligGunu, tebligKesinMi, bugun) {
    const tarihli = (evraklar || []).map(function (e) { return { tur: buyuk(e.tur), gun: gunSayisi(e.onaylandigiTarih) }; }).filter(function (e) { return e.gun !== null; });
    const hacizler = tarihli.filter(function (e) { return /HACİZ|HACZİ|MAHRUMİYET|İHBARNAME/.test(e.tur) && !/FEK|HACZİN KALDIRILMASI|MAZBATA/.test(e.tur); }).map(function (e) { return e.gun; }).sort(function (x, y) { return x - y; });
    const s = { isaret: '', sureSonu: '', metin: '' };
    const sonEvrak = tarihli.length ? Math.max.apply(null, tarihli.map(function (e) { return e.gun; })) : null;
    const sonEvrakMetni = sonEvrak !== null ? 'Son evrak ' + gundenTarih(sonEvrak) + ' (' + Math.max(0, bugun - sonEvrak) + ' gün önce)' : '';
    if (hacizler.length) {
      s.metin = 'Haciz istenmiş (ilk haciz evrakı ' + gundenTarih(hacizler[0]) + (hacizler.length > 1 ? ', son ' + gundenTarih(hacizler[hacizler.length - 1]) : '') + ')';
      if (tebligGunu !== null && hacizler[0] > birYilSonra(tebligGunu)) { s.isaret = 'süre geçmiş'; s.metin += '; ilk haciz evrakı tebliğden bir yıl sonra, yenileme yapılmış mı bakılmalı'; }
    } else if (tebligGunu === null) {
      s.metin = 'Haciz evrakı yok; tebliğ tarihi bilinmediği için haciz isteme süresi hesaplanamadı';
    } else {
      const son = birYilSonra(tebligGunu), kalan = son - bugun;
      s.sureSonu = gundenTarih(son);
      const yaklasik = tebligKesinMi ? '' : ' (tebliğ tarihi bilinmiyor, tebligat evrakının tarihinden hesaplandı)';
      if (kalan < 0) { s.isaret = 'süre geçmiş'; s.metin = 'Haciz istenmemiş ve haciz isteme süresi ' + s.sureSonu + ' tarihinde dolmuş; dosya işlemden kaldırılabilir, yenileme gerekebilir' + yaklasik; }
      else if (kalan <= SURE_UYARI_GUN) { s.isaret = 'süre doluyor'; s.metin = 'Haciz istenmemiş; haciz isteme süresi ' + kalan + ' gün sonra (' + s.sureSonu + ') doluyor' + yaklasik; }
      else s.metin = 'Haciz istenmemiş; haciz isteme süresi ' + s.sureSonu + ' tarihinde doluyor' + yaklasik;
    }
    if (sonEvrakMetni) s.metin += '. ' + sonEvrakMetni;
    return s;
  }

  function noktaliTarih(t) {
    const m = metin(t).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
    return m ? ('0' + m[1]).slice(-2) + '.' + ('0' + m[2]).slice(-2) + '.' + m[3] : metin(t);
  }

  /*
   * UYAP'ın ürettiği tebligat evrakından (PDF metin öğeleri: { m, x, y }) barkodu,
   * alıcıyı, adresi ve zarfın içeriğini çıkarır. Evrakta "Adı ve Soyadı:" etiketinin
   * sağındaki blok sırasıyla ad, kimlik satırı ve adres satırlarıdır; barkod iki
   * yıldız arasında 13 hanedir; 5 ile başlayan barkod e-tebligattır.
   */
  function tebligatBelgesiCoz(sayfalar, borcluAdi) {
    const ogeler = ((sayfalar && sayfalar[0]) || []).filter(function (o) { return o && metin(o.m); });
    const tum = ogeler.map(function (o) { return o.m; }).join(' ');
    const B = buyuk(tum);
    const sonuc = { barkod: (tum.match(/\*(\d{13})\*/) || [])[1] || '', icerik: '', alici: '', adres: '', eTebligat: false };
    const ic = B.match(/BU ZARFTA\s+(.{0,200}?)\s*VARDIR/);
    sonuc.icerik = ic ? metin(ic[1]) : '';
    sonuc.eTebligat = /^5/.test(sonuc.barkod) || /E-TEBLİGAT/.test(B);
    const etiket = ogeler.filter(function (o) { return /^ADI VE SOYADI/.test(buyuk(o.m)); }).sort(function (a, b) { return b.y - a.y; })[0];
    if (!etiket) return sonuc;
    const alt = ogeler.filter(function (o) { return o.y < etiket.y - 20 && o.x < etiket.x + 20 && o.x > etiket.x - 20; }).sort(function (a, b) { return b.y - a.y; })[0];
    const altY = alt ? alt.y : etiket.y - 75;
    const satirlar = [];
    ogeler.filter(function (o) { return o.x > etiket.x + 20 && o.y <= etiket.y + 2 && o.y > altY; })
      .sort(function (a, b) { return b.y - a.y || a.x - b.x; })
      .forEach(function (o) {
        const s = satirlar[satirlar.length - 1];
        if (s && Math.abs(s.y - o.y) <= 2) s.m += ' ' + metin(o.m); else satirlar.push({ y: o.y, m: metin(o.m) });
      });
    if (!satirlar.length) return sonuc;
    sonuc.alici = metin(satirlar[0].m.replace(/\(.*$/, ''));
    if (sonuc.eTebligat) {
      /* E-tebligatta adres yerine köşeli parantez içinde UETS adresi yazar */
      const u = satirlar.map(function (s) { return s.m; }).join(' ').match(/\[([^\]]+)\]/);
      sonuc.adres = u ? 'UETS ' + u[1] : '';
      return sonuc;
    }
    let kimlikSon = -1;
    satirlar.forEach(function (s, i) { if (/TC:|VKN|VERGİ|MERSİS|DOĞUMLU|\*{2,}/.test(buyuk(s.m))) kimlikSon = i; });
    const duzelt = function (a) { return metin(a).replace(/\s*\/\s*/g, '/'); };
    if (kimlikSon === -1 && borcluAdi) {
      /* Şirketlerde kimlik satırı yoktur ve ad birkaç satıra bölünebilir: bloğun başından adı düş */
      const blok = metin(satirlar.map(function (s) { return s.m; }).join(' ')), ad = metin(borcluAdi);
      if (ad && buyuk(blok).indexOf(buyuk(ad)) === 0) { sonuc.alici = ad; sonuc.adres = duzelt(blok.slice(ad.length)); return sonuc; }
    }
    sonuc.adres = duzelt(satirlar.slice(Math.max(kimlikSon, 0) + 1).map(function (s) { return s.m; }).join(' '));
    return sonuc;
  }

  /*
   * PTT barkod sorgusunun yanıtını yorumlar. İşlem adımları (dongu) sıra numarasıyla
   * gelir. Tebligat muhataba ulaşınca "TESLİM EDİLDİ ..." yazılır; mazbatanın
   * gönderene dönüşü de sonradan ayrı bir "TESLİM EDİLDİ" adımıdır, o yüzden ilk
   * teslim adımına bakılır. İade adımı "İADE <neden>" diye gelir ("İADE Tanınmıyor",
   * "İADE Muhatap Adresi Değişmiş/Yeni Adres Bulunumadı"), sonra "İADE Göndericisine
   * Teslim Edildi" yazılır. Teslim alanın adı " / " ile ayrılır; "21/2. Maddeye Göre
   * Muhtara Teslim" içindeki çizgi ayraç değildir. Gerçek yanıtlarla doğrulandı.
   */
  function pttCoz(v) {
    if (!v || v.errorCode === '-1' || /SİSTEM HATASI/.test(buyuk(v.sonucAciklama)) || !Array.isArray(v.dongu)) return { sonuc: 'bilinmiyor', tarih: '', aciklama: 'Barkod sorgulanamadı' };
    const adimlar = v.dongu.slice().sort(function (a, b) { return (Number(a.siraNo) || 0) - (Number(b.siraNo) || 0); })
      .map(function (d) { return { tarih: metin(d.ITARIH), islem: buyuk(String(d.ISLEM || '').replace(/\s\/(\s.*)?$/, '')), merkez: metin(d.IMERK) }; });
    if (!adimlar.length) return { sonuc: 'bilinmiyor', tarih: '', aciklama: 'PTT\'de işlem kaydı yok' };
    const olumsuz = /İADE|EDİLEMEDİ|TANINMIYOR|TAŞINMIŞ|AYRILMIŞ|ADRES YETERSİZ|ADRESTE YOK|ADRESTE BULUNAMADI|KABUL ETMEDİ|İMTİNA/;
    for (let i = 0; i < adimlar.length; i++) {
      const a = adimlar[i];
      if (olumsuz.test(a.islem)) return { sonuc: 'iade', tarih: a.tarih, aciklama: metin(a.islem.replace(/^İADE( EDİLDİ)?/, '')) || a.islem, adim: a.islem };
      if (/TESLİM EDİLDİ/.test(a.islem)) return { sonuc: 'teblig', tarih: a.tarih, aciklama: metin(a.islem.replace(/TESLİM EDİLDİ/, '')), adim: a.islem };
    }
    const son = adimlar[adimlar.length - 1];
    return { sonuc: 'yolda', tarih: son.tarih, aciklama: son.islem, adim: son.islem };
  }

  /* Adres karşılaştırması: genel sözcükler atılır, kalan parçalar (mahalle, sokak adı, kapı numaraları, ilçe, il) karşılaştırılır */
  const ADRES_GENEL = /^(MAH|MAHALLE|MAHALLESİ|MH|SK|SOK|SOKAK|SOKAĞI|CAD|CD|CADDE|CADDESİ|BLV|BULV|BULVAR|BULVARI|NO|DIŞ|İÇ|KAPI|DAİRE|D|KAT|K|APT|AP|APARTMANI|SİTESİ|SİT|BLOK|BL)$/;
  function adresParcalari(a) {
    return buyuk(a).replace(/[.,:;()]/g, ' ').replace(/\//g, ' ').replace(/(\d)([A-ZÇĞİÖŞÜ])/g, '$1 $2').replace(/([A-ZÇĞİÖŞÜ])(\d)/g, '$1 $2')
      .split(/\s+/).filter(function (t) { return t && !ADRES_GENEL.test(t); });
  }
  function adresKarsilastir(a, b) {
    const A = adresParcalari(a), Bp = adresParcalari(b);
    if (A.length < 3 || Bp.length < 3) return 'karsilastirilamadi';
    const sA = new Set(A), sB = new Set(Bp);
    let ortak = 0;
    sA.forEach(function (t) { if (sB.has(t)) ortak++; });
    const oran = ortak / Math.max(sA.size, sB.size);
    return oran === 1 ? 'ayni' : oran >= 0.75 ? 'benzer' : 'farkli';
  }
  /* MERNİS / MERSİS yanıtından kayıtlı adresin metni */
  function kayitliAdresMetni(veri) {
    const s = veri && veri.sorguSonucDVO;
    /* MERSİS'te (şirket) adres doğrudan metin olarak gelir */
    if (typeof s === 'string') return veri.hasError ? '' : metin(s);
    if (!s || typeof s !== 'object') return '';
    const l = s.mernisAdres && s.mernisAdres.adresler;
    if (Array.isArray(l)) {
      if (!l.length) return '';
      const a = l[0];
      const hazir = Object.keys(a).map(function (k) { return a[k] && typeof a[k] === 'object' && typeof a[k].adres === 'string' ? metin(a[k].adres) : ''; }).filter(Boolean)[0];
      const m = hazir || adresMetni(a);
      /* MERNİS'te adresi olmayan kişide adres yerine "Bilinmiyor" gelir */
      return adresBilinmiyorMu(m) ? '' : m;
    }
    return typeof s.adres === 'string' ? metin(s.adres) : '';
  }
  function adresBilinmiyorMu(m) { return /^(BİLİNMİYOR|ADRES BİLİNMİYOR|YOK)?$/.test(buyuk(m)); }

  /* İSKİ ve GİB adres yanıtından adres metni. Bu yanıtlar gerçek veriyle görülmedi; tanınmayan biçim boş döner */
  function digerAdresMetni(veri) {
    if (!veri || Array.isArray(veri)) return '';
    const s = veri.sorguSonucDVO;
    if (typeof s === 'string') return veri.hasError || adresBilinmiyorMu(s) ? '' : metin(s);
    const tek = Array.isArray(s) ? s[0] : s;
    if (!tek || typeof tek !== 'object') return '';
    if (typeof tek.adres === 'string' && metin(tek.adres).length > 8 && !adresBilinmiyorMu(tek.adres)) return metin(tek.adres);
    const p = [tek.mahalleSemt, tek.caddeSokak, tek.kapiNo ? 'No:' + metin(tek.kapiNo) : '', tek.daireNo ? 'Daire:' + metin(tek.daireNo) : '', tek.ilceAdi, tek.ilAdi].map(metin).filter(Boolean);
    return p.length >= 3 ? p.join(' ') : '';
  }

  /*
   * Tebligat kontrolünden sonra yapılacak iş: büronun şablonu (Tahir'in notu, 16 Kasım 2026).
   *  Şahıs:  MERNİS adresi varsa ve tebligat iade döndüyse 21/2 talebi. MERNİS adresi yoksa
   *          İSKİ ya da GİB adresi varsa o adrese normal tebligat, yoksa SGK adres araştırması.
   *  Şirket: tebligat MERSİS'ten başka adrese çıktıysa önce MERSİS'e tebligat. MERSİS'e çıkan
   *          tebligat iade döndüyse ticaret sicil adres araştırması; dosyada araştırma varsa 35 talebi.
   * Dayanak: Tebligat Kanunu 10/2 (adres kayıt sistemindeki adres bilinen son adres sayılır),
   * 21/2 (o adreste muhtara teslim ve kapıya ihbarname), 35/4 (tüzel kişide resmi kayıtlardaki adres).
   * "Tebliğ edilmiş" için öneri şablonda yok; büronun tebligat kontrol tablosundan alındı.
   *
   * o: { tur: 'kisi' | 'kurum', sonuc: 'teblig' | 'iade' | 'yolda' | 'etebligat' | 'evrakYok' | 'bilinmiyor',
   *      kayitli: 'var' | 'yok' | 'alinamadi', karsilastirma, kayitliAdreseCikmis, digerAdres: { kaynak, adres },
   *      digerBakildi, arastirmaVar, arastirmaEvraki }
   */
  function onerilenIs(o) {
    if (!o) return '';
    if (o.sonuc === 'teblig') return 'Kesinleştirme: tebliğ edilmiş, itiraz yoksa süre dolunca kesinleştirme talebi';
    if (o.sonuc === 'yolda') return 'Bekle: tebligat yolda';
    if (o.sonuc === 'etebligat') return 'E-tebliğ mazbatasını kontrol et';
    if (o.sonuc === 'evrakYok') return 'Tebligat çıkarılmış mı kontrol et';
    if (o.sonuc !== 'iade') return 'Elle bak: tebligat sonucu okunamadı';
    if (o.tur === 'kisi') {
      if (o.kayitli === 'var') {
        return o.karsilastirma === 'ayni' ? '21/2 talebi: MERNİS adresine çıkan tebligat iade dönmüş'
          : o.karsilastirma === 'farkli' ? '21/2 talebi: tebligat başka adrese çıkıp iade dönmüş, MERNİS adresine 21/2\'ye göre tebligat'
          : '21/2 talebi: MERNİS adresi var; tebligat adresiyle elle karşılaştır';
      }
      if (o.kayitli === 'yok') {
        if (o.digerAdres) return o.digerAdres.kaynak + ' adresine normal tebligat talebi: ' + o.digerAdres.adres;
        return o.digerBakildi ? 'SGK adres araştırması talebi: MERNİS, İSKİ ve GİB adresi yok'
          : 'MERNİS adresi yok: İSKİ ve GİB adresine elle bak; varsa o adrese normal tebligat, yoksa SGK adres araştırması';
      }
      return 'Elle bak: MERNİS adresi alınamadı';
    }
    if (o.kayitli === 'var') {
      if (o.kayitliAdreseCikmis) {
        return o.arastirmaVar ? '35 talebi: MERSİS\'e çıkan tebligat iade dönmüş, dosyada adres araştırması var' + (o.arastirmaEvraki ? ' (' + o.arastirmaEvraki + ')' : '')
          : 'Ticaret sicil adres araştırması talebi: MERSİS\'e çıkan tebligat iade dönmüş, dosyada adres araştırması görünmüyor';
      }
      if (o.karsilastirma === 'farkli') return 'Önce MERSİS adresine tebligat talebi: tebligat başka adrese çıkmış';
      return 'Elle karşılaştır: tebligat adresi MERSİS adresiyle aynıysa ticaret sicil adres araştırması (dosyada varsa 35 talebi), değilse önce MERSİS adresine tebligat';
    }
    return o.kayitli === 'yok' ? 'Elle bak: şirketin MERSİS adresi yok (şablonda bu durum yok)' : 'Elle bak: MERSİS adresi alınamadı';
  }

  /* ---------- Maaş haczi tebligatı ---------- */
  /*
   * Maaş haczinin dosyadaki izi (Eylül-Kasım 2026'da indirilmiş 12 gerçek icra dosyasının evrak listesinden):
   *   "Avukat Portal Haciz Talebi"
   *   -> "Tensip zaptı" (eki "Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, ")
   *   -> "Haciz Karar Yazısı": işverene yazılan maaş haczi müzekkeresi (bazı daireler "İcra Dairesi Genel Yazı" olarak yazar)
   *   -> aynı gün ya da birkaç gün sonra "Kapalı Tebligat": zarfında bu yazı vardır
   *   -> "Kapalı E-Tebliğ Mazbatası" (e-tebligat) ya da "Tebliğ Mazbatası" (PTT; taranmış resim, okunmaz)
   *   -> işverenin cevabı: "Maaş Bilgisi Evrakı"
   * Aynı günlerde bankalara giden 89/1 ihbarnamelerinin ("İcra Daireleri Haciz Tebliğ Yazısı", "İcra Daireleri Banka
   * Haciz Yazısı") ve borçluya giden ödeme emrinin tebligatları ile mazbataları da listededir; bunlar maaş haczine ait
   * değildir. Ayrım evrak adından değil içerikten yapılır: müzekkerenin metni maaş haczini ve muhatabını (işveren)
   * verir; tebligat evrakının alıcısı o işverense ya da zarfın içeriği ("BU ZARFTA … VARDIR") o yazıysa tebligat maaş
   * haczine aittir.
   */
  const MAAS_DURUM = {
    teblig: 'TEBLİĞ EDİLDİ', iade: 'İADE', yolda: 'YOLDA', eBekliyor: 'E-TEBLİGAT: MAZBATA YOK', eEslesmedi: 'E-TEBLİGAT: MAZBATA EŞLEŞTİRİLEMEDİ',
    sorgulanamadi: 'BARKOD SORGULANAMADI', tebligatYok: 'TEBLİGAT EVRAKI BULUNAMADI', muzekkereYok: 'MÜZEKKERE BULUNAMADI', yok: 'MAAŞ HACZİ EVRAKI YOK'
  };
  /* Dosya başına sınırlar: her evrak açma bir istektir ve istekler arası bekleme vardır */
  const MAAS_EVRAK_SAYFASI = 8;          /* evrak listesinden okunacak en çok sayfa */
  const MAAS_EN_COK_YAZI = 5;            /* içeriğine bakılacak en çok "Haciz Karar Yazısı" */
  const MAAS_EN_COK_GENEL_YAZI = 4;      /* onlardan müzekkere çıkmazsa içeriğine bakılacak en çok genel yazı */
  const MAAS_EN_COK_MUZEKKERE = 3;       /* raporlanacak en çok maaş haczi müzekkeresi (yeniden eskiye) */
  const MAAS_EN_COK_TEBLIGAT = 5;        /* bir müzekkere için açılacak en çok tebligat evrakı */
  const MAAS_EN_COK_TEBLIGAT_TOPLAM = 9;
  const MAAS_EN_COK_MAZBATA = 6;         /* bir e-tebligat için okunacak en çok e-tebliğ mazbatası */
  const MAAS_PENCERE_GUN = 30;           /* tebligat, müzekkereden en çok bu kadar gün sonra aranır */
  const MAAS_MAZBATA_GUN = 25;           /* e-tebliğ mazbatası, tebligattan en çok bu kadar gün sonra aranır */

  /* Müzekkerenin muhatap satırlarından gösterilecek ad: ilk satır; ikinci satır adın devamıysa (rakamsız, kısa) o da */
  function isverenAdi(isverenler) {
    const l = isverenler || [];
    if (!l.length) return '';
    return l.length > 1 && !/\d/.test(l[1]) && l[1].length <= 60 && !/MAH|CAD|SOK|BULV/.test(buyuk(l[1])) ? l[0] + ' ' + l[1] : l[0];
  }

  /* UDF'nin content.xml'indeki düz metin */
  function udfIcerik(xml) {
    const m = String(xml || '').match(/<content>([\s\S]*?)<\/content>/);
    return (m ? m[1] : String(xml || '')).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  }
  /* PDF metin öğelerinden ({ m, x, y }) satır satır düz metin: aynı hizadaki öğeler tek satır */
  function pdfSatirlari(sayfalar) {
    const cikti = [];
    (sayfalar || []).forEach(function (sayfa) {
      const satirlar = [];
      (sayfa || []).filter(function (o) { return o && metin(o.m); }).sort(function (a, b) { return b.y - a.y || a.x - b.x; }).forEach(function (o) {
        const s = satirlar[satirlar.length - 1];
        if (s && Math.abs(s.y - o.y) <= 2) s.ogeler.push(o); else satirlar.push({ y: o.y, ogeler: [o] });
      });
      satirlar.forEach(function (s) { cikti.push(s.ogeler.sort(function (a, b) { return a.x - b.x; }).map(function (o) { return metin(o.m); }).join(' ')); });
    });
    return cikti.join('\n');
  }

  /* Evrak listesi satırının sade hali ve maaş haczi sürecindeki yeri (sinif) */
  /*
   * Ek evraklar ve maaş haczi tensibinin eki ("Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, ")
   * yanıtta hangi alanla gelirse gelsin okunur: evrak satırının dizi alanlarındaki nesneler ek sayılır, tür ve
   * açıklama dışındaki kısa metin alanları ile eklerin metin alanları "ekTurleri"nde toplanır.
   */
  function ekNesneleri(e) {
    const l = [];
    Object.keys(e || {}).forEach(function (k) { if (Array.isArray(e[k])) e[k].forEach(function (y) { if (y && typeof y === 'object' && !Array.isArray(y)) l.push(y); }); });
    return l;
  }
  function evrakSade(e) {
    e = e || {};
    const ATLA = /^(tur|aciklama|gonderenYerKisi|onaylandigiTarih|sistemeGonderildigiTarih|evrakId|dosyaId)$/;
    const metinler = function (o, haric) {
      return Object.keys(o).filter(function (k) { return typeof o[k] === 'string' && !(haric && haric.test(k)) && o[k].length <= 300; }).map(function (k) { return metin(o[k]); }).filter(Boolean);
    };
    const ek = metinler(e, ATLA).concat(ekNesneleri(e).reduce(function (t, y) { return t.concat(metinler(y, /^(gonderenYerKisi|onaylandigiTarih|sistemeGonderildigiTarih)$/)); }, []));
    const s = { evrakId: e.evrakId, tur: metin(e.tur), aciklama: metin(e.aciklama), tarih: noktaliTarih(metin(e.onaylandigiTarih) || metin(e.sistemeGonderildigiTarih)),
      gonderen: metin(e.gonderenYerKisi), ekTurleri: ek.join(' ; ').slice(0, 800) };
    s.gun = gunSayisi(s.tarih);
    s.sinif = maasEvrakSinifi(s);
    return s;
  }
  /* Evrak listesinin maaş haczi süreciyle ilgili satırları. Bir evrakın eki olarak gelen tebligat, mazbata ve cevaplar da ayrı satır olur (ust: bağlı olduğu evrak) */
  function maasEvraklari(ham) {
    const liste = [];
    (ham || []).forEach(function (e) {
      if (!e) return;
      const s = evrakSade(e);
      if (s.sinif) liste.push(s);
      ekNesneleri(e).forEach(function (y) {
        if (y.evrakId === undefined || y.evrakId === null || y.evrakId === e.evrakId) return;
        const k = evrakSade(Object.assign({}, y, { tur: y.tur || y.ekTuru || y.evrakTuru, onaylandigiTarih: y.onaylandigiTarih || y.sistemeGonderildigiTarih || e.onaylandigiTarih }));
        if (['tebligat', 'eMazbata', 'mazbata', 'cevap'].indexOf(k.sinif) === -1) return;
        k.ust = e.evrakId;
        liste.push(k);
      });
    });
    return liste;
  }
  /*
   * Evrakın maaş haczi sürecindeki yeri; ilgisizse null.
   *  tebligat: "Kapalı Tebligat"   eMazbata: "Kapalı E-Tebliğ Mazbatası"   mazbata: "Tebliğ Mazbatası"
   *  muzekkere: "Haciz Karar Yazısı" (adında maaş geçen müzekkere de)   genelYazi: "İcra Dairesi Genel Yazı" (içeriğine bakılır)
   *  tensip, talep: maaş haczi talebine ait olanlar   cevap: "Maaş Bilgisi Evrakı"
   */
  function maasEvrakSinifi(e) {
    const t = buyuk(e && e.tur), a = buyuk(e && e.aciklama), ek = buyuk(e && e.ekTurleri);
    if (!t) return null;
    if (/(^|\s)(E-?\s?|ELEKTRONİK\s+)TEBLİ[ĞG]\S*\s+MAZBATA/.test(t)) return 'eMazbata';
    if (/MAZBATA/.test(t)) return 'mazbata';
    if (/TEBLİGAT/.test(t) && !/TALEB|TALEP|ÜCRET|MASRAF|MAKBUZ|SORGU/.test(t)) return 'tebligat';
    if (/MAAŞ BİLGİSİ/.test(t) || (/MAAŞ/.test(t) && /CEVA[PB]/.test(t))) return 'cevap';
    if (/TENSİP/.test(t)) return /MAAŞ/.test(t + ' ' + ek) ? 'tensip' : null;
    if (/TALEB|TALEP/.test(t)) return /MAAŞ/.test(t + ' ' + a + ' ' + ek) ? 'talep' : null;
    if (/HACİZ KARAR YAZISI/.test(t) || (/MAAŞ/.test(t) && /MÜZEKKERE|YAZI/.test(t))) return 'muzekkere';
    if (/GENEL YAZI/.test(t)) return 'genelYazi';
    return null;
  }

  /*
   * Müzekkere metni maaş haczi mi, muhatabı kim. Gerçek iki biçim görüldü; ikisinde de dosya numarası satırından
   * sonra muhatabın adı, sonra "ALACAKLI :" gelir ve metinde "maaş veya ücretinin … haczine karar verilmiştir" ile
   * "İ.İ.K'nun 355. maddesi" geçer. Banka 89/1 ihbarnamesinde de "maaş" sözcüğü geçer ("Maaş Hesabı Hariç");
   * o yüzden haciz ihbarnamesi maaş haczi sayılmaz.
   */
  function maasMuzekkereCoz(ham) {
    /* "Maaş hesabı hariç" kaydı maaş haczi demek değildir; 355 yalnız madde numarası olarak sayılır (dosya numarası ya da tutarın içinde değil) */
    const B = buyuk(ham).replace(/MAAŞ\s+HESA\S*\s+HARİÇ/g, ' ');
    const r = { maasMi: false, isverenler: [] };
    const madde355 = /(^|[^\d.,\/])355([^\d,\/]|$)/.test(B) && /İ\.?\s?İ\.?\s?K|MADDE/.test(B);
    r.maasMi = /MAAŞ/.test(B) && !/HACİZ İHBARNAMESİ/.test(B) &&
      (madde355 || /MAAŞ\S*( VEYA ÜCRET\S*)? (HACİZ|HACZ)/.test(B) || /MAAŞ[^.]{0,250}HACZİNE KARAR/.test(B));
    const sat = String(ham || '').split(/\r?\n/).map(metin);
    const i = sat.findIndex(function (x) { return /\d{4}\s*\/\s*\d+\s*ESAS/i.test(x); });
    if (i < 0) return r;
    for (let j = i + 1; j < sat.length && r.isverenler.length < 4; j++) {
      const x = sat[j], X = buyuk(x);
      if (!x) continue;
      if (/^(ALACAKLI|VEKİLİ|BORÇLU|İLGİ|KONU|BORÇ MİKTARI)(?![A-ZÇĞİÖŞÜ])/.test(X)) break;
      if (/^\d{1,2}[\/.]\d{1,2}[\/.]\d{4}$/.test(x) || /MÜZEKKERE/.test(X) || /^(SAYI|ÖRNEK NO)(?![A-ZÇĞİÖŞÜ])/.test(X)) continue;
      if (/^(MAAŞ\s+)?(HACİZ|HACZİ)\s+(KARAR\s+)?YAZISI$/.test(X)) continue;   /* evrak başlığı işveren adı değildir */
      r.isverenler.push(x.replace(/['’]\s*(N[EA]|[EA]|Y[EA])$/i, '').slice(0, 160));
    }
    return r;
  }

  /* Ad karşılaştırması: yalnız harf ve rakam. Biri ötekinin başıysa (tebligat evrakında uzun ad satır sonunda kesilir) ya da baştan büyük kısmı aynıysa eşleşir */
  function adAnahtari(v) { return buyuk(v).replace(/[^A-ZÇĞİÖŞÜ0-9]/g, ''); }
  function adEslesir(a, b) {
    const A = adAnahtari(a), Bn = adAnahtari(b);
    const kisa = Math.min(A.length, Bn.length);
    if (kisa < 6) return false;
    let ortak = 0;
    while (ortak < kisa && A.charCodeAt(ortak) === Bn.charCodeAt(ortak)) ortak++;
    if (ortak === kisa) return kisa >= 8;
    return ortak >= 12 && ortak >= kisa * 0.8;
  }
  /* Çözülmüş tebligat evrakı (tebligatBelgesiCoz) bu müzekkerenin tebligatı mı: 'alici' | 'icerik' | '' */
  function maasTebligatiMi(c, isverenler, muzekkereTuru) {
    if (!c) return '';
    const ic = buyuk(c.icerik);
    /* Zarfın içeriği başka bir evraksa (ödeme emri, haciz ihbarnamesi) alıcı tutsa da bu tebligat o değildir */
    if (/ÖDEME EMRİ|İCRA EMRİ|İHBARNAME|TAAHHÜT|KIYMET TAKDİR|SATIŞ İLAN|103/.test(ic)) return '';
    /* Müzekkerede uzun ad iki satıra bölünmüş olabilir: satırlar tek tek ve birleşik denenir */
    const adlar = (isverenler || []).concat((isverenler || []).length > 1 ? [isverenler.slice(0, 2).join(' ')] : []);
    if (adlar.some(function (ad) { return adEslesir(c.alici, ad); })) return 'alici';
    if (/MAAŞ/.test(ic) || /HACİZ KARAR YAZISI/.test(ic)) return 'icerik';
    const mt = buyuk(muzekkereTuru);
    if (mt && !/GENEL YAZI/.test(mt) && ic && ic.indexOf(mt) !== -1) return 'icerik';
    return '';
  }

  /*
   * E-tebliğ mazbatasının düz metninden barkod, muhatap ve tarihler. Mazbatanın gerçek biçimi bu sürüm yazılırken
   * görülmedi; etiketler geniş tutuldu, tanınmayan mazbata boş alanlarla döner ve tanı kaydına biçimi yazılır.
   */
  function eMazbataCoz(ham, arananBarkod, arananAdlar) {
    const T = metin(ham), B = buyuk(T);
    const r = { barkod: '', tebligTarihi: '', okunmaTarihi: '', ulasmaTarihi: '', tarihler: [], metinVar: T.length > 20, barkodUyuyor: false, adUyuyor: false };
    const rakamli = T.replace(/(\d)[ \u00a0](?=\d)/g, '$1');
    const bk = rakamli.match(/(?:^|\D)(\d{13})(?!\d)/);
    r.barkod = bk ? bk[1] : '';
    /* Bu mazbata aranan tebligatın mı: barkodu ya da muhatabın adı metinde geçiyor mu */
    r.barkodUyuyor = !!arananBarkod && rakamli.indexOf(String(arananBarkod)) !== -1;
    const anahtar = adAnahtari(T);
    r.adUyuyor = (arananAdlar || []).some(function (ad) { const a = adAnahtari(ad); return a.length >= 8 && anahtar.indexOf(a.slice(0, 25)) !== -1; });
    const TARIH = '(\\d{1,2}[./]\\d{1,2}[./]\\d{4})';
    const bul = function (etiket) { const m = B.match(new RegExp('(?:' + etiket + ')[^0-9]{0,60}' + TARIH)); return m ? noktaliTarih(m[1]) : ''; };
    r.tebligTarihi = bul('TEBLİĞ\\s+(?:EDİL\\S*\\s+|EDİLMİŞ\\s+SAYIL\\S*\\s+)?TARİH\\S*|TEBELLÜĞ\\s+TARİH\\S*|TEBLİĞ\\s+EDİLMİŞ\\s+SAYIL\\S*');
    r.okunmaTarihi = bul('OKUN\\S*(?:\\s+TARİH\\S*)?|AÇIL\\S*\\s+TARİH\\S*');
    r.ulasmaTarihi = bul('ULAŞ\\S*(?:\\s+TARİH\\S*)?|İLET\\S*\\s+TARİH\\S*|TESLİM\\s+TARİH\\S*');
    (B.match(new RegExp(TARIH, 'g')) || []).forEach(function (t) { const n = noktaliTarih(t); if (r.tarihler.indexOf(n) === -1) r.tarihler.push(n); });
    return r;
  }

  /*
   * Evrak listesinden maaş haczi planı: hangi yazıların içeriğine bakılacak (yeniden eskiye), tebligatlar, mazbatalar.
   * "Genel yazı" yalnız dosyada maaş haczi talebi, tensibi ya da işveren cevabı varsa ve ondan en çok 30 gün sonra
   * (cevaptan en çok 30 gün önce) yazıldıysa adaydır; değilse başka bir yazışmadır.
   */
  function maasPlani(liste) {
    const l = (liste || []).filter(function (e) { return e && e.sinif; });
    const al = function (k) { return l.filter(function (e) { return e.sinif === k; }); };
    const gunlu = function (x) { return x.filter(function (e) { return e.gun !== null; }); };
    const p = { talepler: al('talep'), tensipler: al('tensip'), cevaplar: al('cevap'), tebligatlar: gunlu(al('tebligat')), eMazbatalar: gunlu(al('eMazbata')), mazbatalar: gunlu(al('mazbata')) };
    const dayanak = gunlu(p.talepler.concat(p.tensipler)), cevap = gunlu(p.cevaplar);
    const genel = gunlu(al('genelYazi')).filter(function (y) {
      return dayanak.some(function (d) { return y.gun >= d.gun && y.gun <= d.gun + 30; }) || cevap.some(function (c) { return c.gun >= y.gun && c.gun <= y.gun + 30; });
    });
    p.yazilar = gunlu(al('muzekkere')).concat(genel).sort(function (x, y) { return y.gun - x.gun || (x.sinif === 'muzekkere' ? 0 : 1) - (y.sinif === 'muzekkere' ? 0 : 1); });
    return p;
  }
  /* Bir müzekkerenin tebligat adayları: müzekkere gününden sonraki "pencere" gün içinde; gününde tek olan önce, sonra yakın gün, sonra evrak numarası yakın olan */
  function maasTebligatAdaylari(tebligatlar, muzekkere, pencere) {
    const gunSay = {};
    tebligatlar.forEach(function (e) { gunSay[e.gun] = (gunSay[e.gun] || 0) + 1; });
    const no = function (e) { const n = Number(e.evrakId); return isFinite(n) ? n : null; };
    const m = no(muzekkere);
    return tebligatlar.filter(function (e) { return e.gun >= muzekkere.gun && e.gun <= muzekkere.gun + pencere; }).sort(function (x, y) {
      const a = (gunSay[x.gun] === 1 ? 0 : 1) - (gunSay[y.gun] === 1 ? 0 : 1) || x.gun - y.gun;
      if (a || m === null || no(x) === null || no(y) === null) return a;
      return Math.abs(no(x) - m) - Math.abs(no(y) - m);
    });
  }

  /* Tek satırlık dosya özeti: en yeni müzekkerenin son tebligatına göre */
  function maasOzeti(s) {
    const r = s && s.satirlar && s.satirlar[0];
    if (!r) return MAAS_DURUM.yok;
    const kucuk = function (v) { return metin(v).toLocaleLowerCase('tr'); };
    const p = [];
    if (r.durum === MAAS_DURUM.teblig) p.push('Tebliğ edildi ' + r.sonucTarihi + (r.aciklama ? ' (' + kucuk(r.aciklama) + ')' : ''));
    else if (r.durum === MAAS_DURUM.iade) p.push('İade ' + r.sonucTarihi + (r.aciklama ? ' (' + kucuk(r.aciklama) + ')' : ''));
    else if (r.durum === MAAS_DURUM.yolda) p.push('Tebligat yolda' + (r.aciklama ? ': ' + kucuk(r.aciklama) : '') + (r.sonucTarihi ? ' ' + r.sonucTarihi : ''));
    else if (r.durum === MAAS_DURUM.eBekliyor) p.push('E-tebligat çıkmış, dosyada e-tebliğ mazbatası henüz yok');
    else if (r.durum === MAAS_DURUM.eEslesmedi) p.push('E-tebligat çıkmış, mazbatası eşleştirilemedi');
    else if (r.durum === MAAS_DURUM.sorgulanamadi) p.push('Tebligat çıkmış, barkod sorgulanamadı');
    else if (r.durum === MAAS_DURUM.tebligatYok) p.push('Müzekkere yazılmış, tebligat evrakı bulunamadı');
    else if (r.durum === MAAS_DURUM.muzekkereYok) p.push('Maaş haczi talebi ya da cevabı var, işverene yazılmış müzekkere bulunamadı');
    else p.push('Dosyada maaş haczi evrakı yok');
    if (r.isveren) p.push('İşveren: ' + r.isveren);
    if (r.muzekkereTarihi) p.push('müzekkere ' + r.muzekkereTarihi);
    if (r.tebligatTarihi) p.push((r.tebligatTuru === 'E-tebligat' ? 'e-tebligat ' : 'tebligat ') + r.tebligatTarihi);
    if (r.isverenCevabi) p.push('işveren cevabı ' + r.isverenCevabi);
    if (s.satirlar.length > 1) p.push('dosyada ' + s.satirlar.length + ' kayıt var');
    return p.join('. ') + '.';
  }

  /*
   * Maaş haczi cevabı
   *
   * İşverenin (ya da kurumun) maaş haczi müzekkeresine verdiği cevap. Evrak listesinde "Maaş Bilgisi Evrakı" adıyla
   * durur; gelen evraktır, asıl yazı çoğu kez PDF'tir (KEP ile geldiyse ekinde "E-Posta Yazısı.html" ve .eml de olur).
   * Gerçek dosyalarda (Aralık 2026) iki biçim görüldü: işverenin kendi antetli yazısı ve "MAAŞ HACİZ MÜZEKKERESİNE
   * CEVAP VEREN :" başlıklı kalıp yazı (net ücret, haciz sırası ve "Borçlunun Maaşı Üzerindeki Haciz Sıralaması"
   * listesiyle). Kalem bu evrak adını gevşek kullanıyor: aynı adla 89/1 cevabı ve ticaret sicili yazısı da
   * kaydedilmiş; o yüzden evrakın maaş haczi cevabı olup olmadığına içeriğinden bakılır. Bazı kayıtlarda asıl evrak
   * yalnız KEP kapağıdır ("… Elektronik Postanız var"), yazı ektedir; o zaman ekteki PDF okunur.
   * "Kesinti yapılacak" ve "sırada" cümleleri gerçek iki örnekle doğrulandı. İşten ayrılma, çalışmama ve kesinti
   * yapılamama kalıpları örnek görülmeden, bu yazılarda kullanılan olağan ifadelerle yazıldı; tanınmayan cevap
   * "elle okuyun" diye döner ve cevabın ilgili cümleleri özet sütununa yazılır.
   */
  const MAASCEVAP_DURUM = {
    kesinti: 'KESİNTİ YAPILACAK', sirada: 'HACİZ SIRADA', ayrilmis: 'İŞTEN AYRILMIŞ', calismiyor: 'ÇALIŞMIYOR', yapilamiyor: 'KESİNTİ YAPILAMIYOR',
    belirsiz: 'CEVAP VAR, ELLE OKUYUN', okunamadi: 'CEVAP VAR, OKUNAMADI', baska: 'EVRAK MAAŞ HACZİ CEVABI DEĞİL', cevapYok: 'CEVAP YOK', yok: 'MAAŞ HACZİ EVRAKI YOK'
  };
  const MAASCEVAP_EN_COK = 3;            /* okunacak en çok cevap evrakı (yeniden eskiye) */
  const MAASCEVAP_EN_COK_EK = 3;         /* asıl evrak yalnız kapaksa açılacak en çok ek */
  const MAASCEVAP_EN_COK_OLASI = 2;      /* "Maaş Bilgisi Evrakı" yoksa içeriğine bakılacak başka adlı gelen cevap */
  const MAASCEVAP_EN_COK_ACMA = 7;       /* bir dosyada açılacak en çok evrak */
  const MAASCEVAP_MUZEKKERE_GUN = 120;   /* cevap, en çok bu kadar gün önce yazılmış müzekkereyle eşlenir */

  /* HTML evrakın (KEP kapağı) düz metni */
  function htmlDuzMetin(html) {
    return String(html || '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<\s*(?:br|\/p|\/div|\/tr|\/li|\/h\d)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#(\d{2,5});/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&amp;/gi, '&')
      .split('\n').map(metin).filter(Boolean).join('\n');
  }
  /* İndirilen şey HTML bir evrak mı: giriş ya da uygulama sayfası (form, betik, çerçeve) evrak sayılmaz */
  function htmlEvrakMi(ham) {
    const s = String(ham || '');
    return /^\s*(?:<!doctype html[^>]*>\s*)?<(?:html|head|body|meta|div|p|table)\b/i.test(s.slice(0, 400)) && !/<script|<form|<input|<iframe|nosessionobject/i.test(s);
  }
  /* Müzekkerenin kendi metni mi (cevabın ekine fotokopisi konur; cevap değildir) */
  function muzekkereMetniMi(t) { const B = buyuk(t); return /HACZİNE KARAR VERİLMİŞTİR/.test(B) && /BİLDİRİLMESİ|(^|[^\d.,\/])355([^\d,\/]|$)/.test(B); }
  /* Okunan evrakın (belgeMetni sonucu) cevap sayılacak metni: çok sayfalı PDF'te müzekkere fotokopisi olan sayfalar atılır */
  function maasCevapMetni(b) {
    if (!b) return '';
    if (b.tip === 'tarama' && b.ocr) return taramaSecimi(b).metin;
    if (b.tip !== 'pdf' || !Array.isArray(b.sayfalar) || b.sayfalar.length < 2) return b.duz || '';
    const sayfalar = b.sayfalar.map(function (s) { return pdfSatirlari([s]); });
    const kalan = sayfalar.filter(function (s) { return !muzekkereMetniMi(s); });
    return (kalan.length ? kalan : sayfalar).join('\n');
  }

  /*
   * Taranmış evrak (0.10.0)
   *
   * Metin katmanı olmayan PDF ve resim evrak (TIFF, JPEG, PNG) tarama okuyucuya (ocr.js: Tesseract'ın Türkçe modeli,
   * bu bilgisayarda çalışır) verilir. Okuyucu her sayfanın metnini, okuma güvenini (0-100) ve içinde rakam geçen
   * sözcüklerin güvenini döndürür. Eşikler uydurma ve gerçek taramalarla ölçülerek seçildi (Aralık 2026): temiz
   * basılı taramada güven 85-94; 100 dpi faksta 62-74 ve harflerin yüzde 11-14'ü yanlış; el yazısı, kaşe ve kimlik
   * fotokopisi olan sayfalarda 27-56. Yanlış okunan tarih ve dosya numaralarının sözcük güveni 42-83, doğru
   * okunanlarınki 89-96 çıktı.
   */
  const OCR_EN_COK_SAYFA = 3;            /* taranmış evrakta okunacak en çok sayfa */
  const OCR_METIN_ESIGI = 40;            /* PDF'in metin katmanı bundan kısaysa tarama sayılır */
  const OCR_YUKSEK_GUVEN = 80;           /* bu güvenden itibaren OCR metni yazı gibi değerlendirilir */
  const OCR_ORTA_GUVEN = 60;             /* bunun altındaki sayfa okunmamış sayılır */
  const OCR_SAYI_GUVENI = 85;            /* tutar, tarih ve dosya numarası bu güvenin altında okunduysa yazılmaz */
  const RESIM_BICIMI = /^(?:jpeg|png|tiff|bmp|gif|webp)$/;
  const BICIM_ADI = { pdf: 'PDF', zip: 'zip', udf: 'UDF', html: 'HTML', docx: 'Word (.docx)', jpeg: 'JPEG resim', png: 'PNG resim', tiff: 'TIFF resim', bmp: 'BMP resim', gif: 'GIF resim', webp: 'WebP resim', ole: 'eski Word ya da Excel (.doc/.xls)', rtf: 'RTF' };
  const KEP_KAPAK = /ELEKTRON[İI]K\s+POSTAN[IİL1]Z\s+VAR/;   /* OCR ile okunmuş kapakta İ/I ve I/l karışabilir */
  const KAPAK_EN_COK = 600;              /* KEP kapağı (e-posta bildirimi) bundan uzun olmaz; uzunsa içinde yazı vardır */

  /* İndirilen evrakın biçimi (ilk baytlarından); tanınmıyorsa boş */
  function evrakBicimi(b) {
    if (!b || b.length < 4) return '';
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';
    if (b[0] === 0x50 && b[1] === 0x4B) return 'zip';
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpeg';
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'png';
    if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2A && b[3] === 0) || (b[0] === 0x4D && b[1] === 0x4D && b[2] === 0 && b[3] === 0x2A)) return 'tiff';
    if (b[0] === 0x42 && b[1] === 0x4D && b.length >= 26) return 'bmp';
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
    if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
    if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) return 'ole';
    if (b[0] === 0x7B && b[1] === 0x5C && b[2] === 0x72 && b[3] === 0x74) return 'rtf';
    return '';
  }
  /* Satır sonunda tireyle bölünmüş sözcükler birleştirilir ("çalışma-" + "maktadır"): OCR metni satır satır gelir */
  function tireBirlestir(m) { return String(m || '').replace(/([A-Za-zÇĞİÖŞÜçğıöşü])[-\u2010\u2011\u2013]\n[ \t]*([a-zçğıöşü])/g, '$1$2'); }
  function harfSay(m) { return (String(m || '').match(/[A-Za-zÇĞİÖŞÜçğıöşü]/g) || []).length; }
  /* Word (.docx) belgesinin document.xml'indeki düz metin: paragraf paragraf */
  function docxMetni(xml) {
    return String(xml || '').split(/<\/w:p>/).map(function (p) {
      const s = p.replace(/<w:(?:tab|br|cr)\b[^>]*\/>/g, '<w:t> </w:t>');
      return (s.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(function (x) { return x.replace(/<[^>]+>/g, ''); }).join('')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&#(\d{2,5});/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, '&');
    }).map(metin).filter(Boolean).join('\n');
  }
  /*
   * OCR ile okunan evrakın cevap sayılacak metni ve güveni. Güveni düşük sayfalar (el yazısı, kaşe, kimlik fotokopisi)
   * ve müzekkere fotokopisi metne girmez; güven, metne giren sayfaların harf sayısıyla ağırlıklı ortalamasıdır.
   * Hiçbir sayfa okunamadıysa metin boştur, güven yazı çıkan sayfalarınkidir.
   */
  function taramaSecimi(b) {
    const s = ((b && b.ocr && b.ocr.sayfalar) || []).map(function (p, i) { return { guven: +p.guven || 0, harf: +p.harf || 0, metin: (b.sayfaMetinleri && b.sayfaMetinleri[i]) || '' }; }).filter(function (x) { return x.harf >= 20; });
    const okunan = s.filter(function (x) { return x.guven >= OCR_ORTA_GUVEN; });
    const cevap = okunan.filter(function (x) { return !muzekkereMetniMi(x.metin); });
    const sec = cevap.length ? cevap : okunan, kaynak = sec.length ? sec : s;
    const toplam = kaynak.reduce(function (t, x) { return t + x.harf; }, 0);
    return { metin: sec.map(function (x) { return x.metin; }).join('\n'), guven: toplam ? Math.round(kaynak.reduce(function (t, x) { return t + x.guven * x.harf; }, 0) / toplam) : 0, okunan: okunan.length, yazili: s.length };
  }
  /* OCR'ın okuduğu bir sayının sözcük güveni (yalnız rakamlar karşılaştırılır); sözcük bulunamazsa null */
  function ocrSayiGuveni(sayilar, deger) {
    const d = String(deger === null || deger === undefined ? '' : deger).replace(/\D/g, '');
    if (!d) return null;
    let en = null;
    (sayilar || []).forEach(function (s) {
      const sd = String(s[0]).replace(/\D/g, '');
      if (sd === d || (d.length >= 5 && sd.indexOf(d) !== -1)) en = en === null ? +s[1] : Math.min(en, +s[1]);
    });
    return en;
  }
  function ocrTarihGuveni(sayilar, tarih) {
    if (!tarih) return null;
    let en = null;
    (sayilar || []).forEach(function (s) {
      const m = String(s[0]).match(/\d{1,2}[.\/]\d{1,2}[.\/]\d{4}/);
      if (m && noktaliTarih(m[0]) === tarih) en = en === null ? +s[1] : Math.min(en, +s[1]);
    });
    return en;
  }
  /*
   * OCR'dan çıkan cevapta (c: maasCevabiCoz sonucu, c.ocr.sayilar ile) sözcük güveni düşük sayılar silinir.
   * Dönen dizi, silinen alanların adlarıdır.
   */
  function ocrSupheliSayilar(c) {
    const sayilar = (c.ocr && c.ocr.sayilar) || [], atilan = [];
    const dusuk = function (g) { return g !== null && g < OCR_SAYI_GUVENI; };
    if (c.netMaas !== null && dusuk(ocrSayiGuveni(sayilar, c.netMaasYazi))) { c.netMaas = null; atilan.push('net maaş'); }
    const kalan = c.oncekiHacizler.filter(function (h) { const m = h.match(/(\d{4}\/\d+)$/); return !(m && dusuk(ocrSayiGuveni(sayilar, m[1]))); });
    if (kalan.length !== c.oncekiHacizler.length) { atilan.push('önceki haciz dosya numarası (' + (c.oncekiHacizler.length - kalan.length) + ')'); c.oncekiHacizler = kalan; }
    if (c.ayrilisTarihi && dusuk(ocrTarihGuveni(sayilar, c.ayrilisTarihi))) { c.ayrilisTarihi = ''; atilan.push('işten ayrılış tarihi'); }
    return atilan;
  }

  /* Metnin son cümle başından sonrası: tarih, tutar ve "A.Ş." içindeki nokta cümle sonu sayılmaz (noktadan önce en az üç harf aranır) */
  function cumleSonu(s) { return String(s || '').replace(/^[\s\S]*[A-Za-zÇĞİÖŞÜçğıöşü]{3}[.!?]\s+/, ''); }

  const SIRA_SOZLERI = { 'BİRİNCİ': 1, 'İLK': 1, 'İKİNCİ': 2, 'ÜÇÜNCÜ': 3, 'DÖRDÜNCÜ': 4, 'BEŞİNCİ': 5, 'ALTINCI': 6, 'YEDİNCİ': 7, 'SEKİZİNCİ': 8, 'DOKUZUNCU': 9, 'ONUNCU': 10 };
  /* Geçmiş zamanla söylenmiş ayrılma; "ayrılması halinde bildirilecektir" gibi koşul cümleleri sayılmaz */
  const CEVAP_AYRILDI = /İŞTEN\s+(?:AYRILMIŞ|AYRILDI(?!Ğ)|ÇIKMIŞ|ÇIKTI(?!Ğ)|ÇIKARILMIŞ|ÇIKARILDI(?!Ğ))|İŞ\s+(?:AKDİ|SÖZLEŞMESİ)\S*\s+(?:[^.]|\.\d){0,50}?(?:SONA\s+ERMİŞ|SONA\s+ERDİ(?!Ğ)|FESHEDİLMİŞ|FESHEDİLDİ(?!Ğ)|FESİH\s+EDİLMİŞ|SONLANDIRILMIŞ|SONLANMIŞ)|(?:İŞTEN\s+)?ÇIKIŞ\S*\s+(?:İŞLEMİ\s+)?(?:YAPILMIŞ|VERİLMİŞ)|İLİŞİĞİ\s+KESİLMİŞ|İSTİFA\s+ETMİŞ|AYRILMIŞTIR|AYRILMIŞ\s+OL|GÖREVİNDEN\s+AYRIL(?:MIŞ|DI(?!Ğ))/;
  const CEVAP_CALISMIYOR = /ÇALIŞMAMAKTA|ÇALIŞMAMIŞTIR|ÇALIŞMADIĞI|(?:ÇALIŞANIMIZ|ÇALIŞANI|PERSONELİMİZ|PERSONELİ|İŞÇİMİZ|SİGORTALIMIZ)\s+(?:DEĞİL|OLMA|BULUNMA)|(?:PERSONEL|ÇALIŞAN|SİGORTALI|İŞÇİ|İŞE\s+GİRİŞ)\S*\s+KAYDI\S*\s+(?:BULUNMA|YOK|RASTLAN|MEVCUT\s+DEĞİL)|KAYDINA\s+RASTLAN[AI]?MA|(?:ÇALIŞAN|PERSONEL)\S*\s+(?:BULUNMA|YOKTUR)|HİÇBİR\s+(?:İLGİSİ|İLİŞKİSİ|BAĞI)|(?:İLİŞKİSİ|İLGİSİ|BAĞI)\s+(?:BULUNMA|YOK)/;
  const CEVAP_KESINTI_YOK = /KESİNTİ\S*\s+(?:YAPILAMA|YAPILMAMIŞ|YAPILMAMAKTA|YAPILMAYACAK)|HACİZ\S*\s+(?:UYGULANAMA|İŞLENEME|KONULAMA|YAPILAMA)|HACZEDİLEME|HACZİ\s+(?:MÜMKÜN|KABİL)\s+(?:DEĞİL|OLMA)|KESİLEME|MUVAFAKAT\S*\s+(?:BULUNMA|YOK|OLMA|VERME|ALINMA)|ÜCRETSİZ\s+İZİN|(?:MAAŞ|ÜCRET)\S*\s+(?:ALMAMAKTA|ÖDENMEMEKTE)|HAK\s?EDİŞİ?\s+(?:BULUNMA|YOK|DOĞMA)/;
  const CEVAP_KESINTI = /KESİNTİ\S*\s+(?:YAPILARAK|YAPILACAK|YAPILMAKTA|YAPILMIŞ|YAPILMAYA\s+BAŞLA|BAŞLA)|KESİNTİYE\s+BAŞLA|KESİLEREK|KESİLECEK|KESİLMEKTE|KESİLMEYE\s+BAŞLA|KAYITLARIMIZA\s+(?:İŞLEN|ALIN)|(?:HACİZ|HACZİ|HACZİNİZ|ŞERH\S*)\s+[^.]{0,40}?(?:İŞLENMİŞ|İŞLENECEK|UYGULANMAYA|UYGULANMAKTA|UYGULANMIŞ|UYGULANACAK|KONULMUŞ|KONULACAK)|GÖNDERİLECEK|YATIRILACAK/;
  const CEVAP_CALISIYOR = /ÇALIŞMAKTA(?:DIR|\s+OL)|GÖREV\s+YAPMAKTA|İSTİHDAM\s+EDİLMEKTE|İŞ\s+AKDİ\s+DEVAM|PERSONELİMİZDİR|ÇALIŞANIMIZDIR|(?:ÇALIŞANIMIZ|PERSONELİMİZ)\s+OL(?:UP|AN)/;
  const CEVAP_SIRA = /SIRAYA\s+(?:ALIN|KON|GİR|KAYDED|KAYDOL)|SIRASI\s+GEL|SIRA\s+(?:BEKLE|GEL)|SIRADA\s+(?:BEKLE|OLUP|BULUN|OLDUĞU)|ÖNCEKİ\s+HACİZ|HACİZ\s+SIRALAMASI|BAŞKA\s+(?:BİR\s+)?(?:HACİZ|İCRA)|DEVAM\s+EDEN\s+[^.]{0,40}?(?:HACİZ|KESİNTİ|İCRA)|NAFAKA\s+KESİNTİ|(?:HACİZ|KESİNTİ|DOSYA)\S*\s+BİT(?:İMİNDE|TİĞİNDE|İNCE)/;
  const CEVAP_KURUM = /A\.\s?Ş\.?|ANONİM|LİMİTED|LTD|ŞTİ|ŞİRKETİ|BELEDİYE|MÜDÜRLÜĞÜ|BAŞKANLIĞI|ÜNİVERSİTE|HASTANE|KURUMU|BAKANLIĞI|VAKFI|KOOPERATİF|HOLDİNG|DERNEĞİ|ODASI/;
  /* "T." ve "C.": OCR'ın "1.T.C." yazısını "1.7.C." gibi okuduğunda kalan parça (başka tek harfli kısaltma, "K. Maraş", atılmaz) */
  const CEVAP_DAIRE_ONU = /^(?:T\.?\s?C\.?|TC|[TC]\.|VE|İLE|ÖNCE|ÖNCEKİ|AYRICA|OLAN|OLARAK|SIRADA|SIRA|DOSYA|DOSYASI|BORÇLUNUN|HACİZ|HACZİ|SAYILI|TARİHLİ|İLGİ|DAHA|DİĞER|BAŞKA|BİR)$/;

  /*
   * Cevap yazısının düz metninden sonuç. o.dosyaNo verilirse haciz sıralamasında kendi dosyamız sayılmaz.
   * Sıra: ayrılmış, çalışmıyor, kesinti yapılamıyor, sırada, kesinti yapılacak; hiçbiri çıkmazsa "elle okuyun".
   */
  function maasCevabiCoz(ham, o) {
    o = o || {};
    const duz = String(ham || ''), T = metin(duz), B = buyuk(T);
    const r = { metinVar: T.length >= 40, maasMi: false, muzekkere: false, durum: '', cevapVeren: '', netMaas: null, netMaasYazi: '', sira: null, oncekiHacizler: [], ayrilisTarihi: '', ozet: '', calisiyor: false };
    if (!r.metinVar) return r;
    r.muzekkere = muzekkereMetniMi(B);
    const isIliskisi = /ÇALIŞMA|ÇALIŞAN|PERSONEL|İŞ\s+(?:AKDİ|SÖZLEŞMESİ)|İŞTEN\s|İŞÇİ|SİGORTALI|İŞVEREN|İSTİHDAM|GÖREV\s+YAP|BORDRO/.test(B);
    const maasSozu = /MAAŞ|ÜCRET(?!SİZ)|AYLIĞ|EMEKLİ\s+(?:AYLI|MAAŞ)/.test(B);
    const bankaYazisi = /BANKAMIZ|ŞUBEMİZ|MEVDUAT|HESAP\s+(?:NO|BAKİYE|TÜRÜ)|HACİZ\s+İHBARNAME|89\s*\/\s*[123]/.test(B);
    r.maasMi = (maasSozu || isIliskisi) && !(bankaYazisi && !isIliskisi);
    if (!r.maasMi || r.muzekkere) { r.durum = MAASCEVAP_DURUM.baska; r.ozet = T.slice(0, 220); return r; }

    /* Haciz sırası: "2. sıradan işlenmiştir", "ikinci sırada" */
    const sm = B.match(/(?:^|[^\d\/.,])(\d{1,2})\s*[.']?\s*(?:İNCİ|NCİ|INCI|NCI|ÜNCÜ|UNCU)?\s*SIRA(?:DADIR|DAN|DA|YA|SINDA|SINA|SI)?(?![A-ZÇĞİÖŞÜ])/);
    if (sm && +sm[1] >= 1 && +sm[1] <= 50) r.sira = +sm[1];
    else { const sz = B.match(/(BİRİNCİ|İLK|İKİNCİ|ÜÇÜNCÜ|DÖRDÜNCÜ|BEŞİNCİ|ALTINCI|YEDİNCİ|SEKİZİNCİ|DOKUZUNCU|ONUNCU)\s+SIRA/); if (sz) r.sira = SIRA_SOZLERI[sz[1]]; }

    /*
     * Maaş üzerindeki öbür hacizler: "… İcra Dairesi 2030/123" (kendi dosyamız hariç). Daire adı büyük harfle başlayan
     * sözcüklerden okunur; cümle içindeki küçük harfli sözler ("maaşı üzerinde Örnekköy 2. İcra …") ada girmez.
     */
    const kendi = metin(o.dosyaNo).replace(/\s/g, '');
    const hz = /((?:[A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü.]*\s+){1,3}\d{0,3}\.?\s*(?:Genel\s+|GENEL\s+)?(?:[İi]cra|İCRA)\s+(?:[Dd]airesi|DAİRESİ|[Mm]üdürlüğü|MÜDÜRLÜĞÜ))\S*(?:\s+(?:[Mm]üdürlüğü|MÜDÜRLÜĞÜ)\S*)?\s*[.,:\-]?\s*(\d{4}\s*\/\s*\d+)/g;
    let m;
    while ((m = hz.exec(T)) && r.oncekiHacizler.length < 12) {
      const no = m[2].replace(/\s/g, '');
      if (kendi && no === kendi) continue;
      /* Listede "1.T.C. … İCRA DAİRESİ" diye yazılır: "T.C." ve daire adından önceki bağlaç atılır */
      const sozcukler = buyuk(m[1]).split(/\s+/);
      while (sozcukler.length > 3 && CEVAP_DAIRE_ONU.test(sozcukler[0])) sozcukler.shift();
      const ad = metin(sozcukler.join(' ').replace(/^T\.?\s?C\.?\s+/, '')) + ' ' + no;
      if (r.oncekiHacizler.indexOf(ad) === -1) r.oncekiHacizler.push(ad);
    }

    /* Net maaş: tutardan hemen önce (aynı cümlede) "net", "maaş", "ücret" ya da "aylık" geçer; borç, kesinti ve haciz tutarları sayılmaz */
    const tut = /(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{3,7}(?:,\d{1,2})?)\s*(?:TL|₺|YTL|TÜRK\s+LİRASI)/g;
    const BASKA_TUTAR = /BORC|BORÇ(?!LU)|ALACA[KĞ](?!LI)|KESİNTİ|KESİL|HACİZ|HACZ|TAHSİL|TOPLAM|MASRAF|HAR[ÇC]/;
    while ((m = tut.exec(B))) {
      const on = cumleSonu(B.slice(Math.max(0, m.index - 45), m.index)).replace(/^[\s\S]*\d/, ''), art = B.slice(m.index + m[0].length, m.index + m[0].length + 28);
      /* "Aylık 5.000,00 TL kesinti yapılacaktır", "5.000 TL'lik kesinti": tutardan hemen sonra kesinti, haciz ya da borç geliyorsa maaş değildir */
      if (BASKA_TUTAR.test(on) || /^\s*(?:['’][A-ZÇĞİÖŞÜ]{1,6}\s+)?(?:KESİNTİ|KESİL|HACİZ|HACZ|BOR[CÇ]|TAHSİL)/.test(art)) continue;
      if (/NET|MAAŞ|ÜCRET|AYLI[KĞ]/.test(on) || /^\s*\(?(?:NET\s+)?(?:ÜCRET|MAAŞ|AYLIK)/.test(art)) { r.netMaas = paraOku(m[1]); r.netMaasYazi = m[1]; break; }
    }

    const ayr = B.match(CEVAP_AYRILDI), cyok = CEVAP_CALISMIYOR.test(B), kyok = CEVAP_KESINTI_YOK.test(B), kes = CEVAP_KESINTI.test(B);
    r.calisiyor = CEVAP_CALISIYOR.test(B) && !ayr && !cyok;
    let anahtar;
    if (ayr) {
      r.durum = MAASCEVAP_DURUM.ayrilmis; anahtar = CEVAP_AYRILDI;
      /* Ayrılış tarihi: ayrılma sözünün içindeki, yoksa aynı cümlede ondan önceki en yakın, o da yoksa hemen sonrasındaki tarih */
      const TARIH = /\d{1,2}[.\/]\d{1,2}[.\/]\d{4}/g;
      const icinde = ayr[0].match(TARIH), once = cumleSonu(B.slice(Math.max(0, ayr.index - 130), ayr.index)).match(TARIH), sonra = B.slice(ayr.index + ayr[0].length, ayr.index + ayr[0].length + 60).match(TARIH);
      r.ayrilisTarihi = noktaliTarih(icinde ? icinde[icinde.length - 1] : once ? once[once.length - 1] : sonra ? sonra[0] : '');
    } else if (cyok) { r.durum = MAASCEVAP_DURUM.calismiyor; anahtar = CEVAP_CALISMIYOR; }
    else if (kyok) { r.durum = MAASCEVAP_DURUM.yapilamiyor; anahtar = CEVAP_KESINTI_YOK; }
    else if (r.sira === 1 && !r.oncekiHacizler.length) { r.durum = MAASCEVAP_DURUM.kesinti; anahtar = CEVAP_KESINTI; }
    else if ((r.sira && r.sira >= 2) || r.oncekiHacizler.length || CEVAP_SIRA.test(B)) { r.durum = MAASCEVAP_DURUM.sirada; anahtar = CEVAP_SIRA; }
    else if (kes) { r.durum = MAASCEVAP_DURUM.kesinti; anahtar = CEVAP_KESINTI; }
    else r.durum = MAASCEVAP_DURUM.belirsiz;
    if (r.durum !== MAASCEVAP_DURUM.sirada && r.durum !== MAASCEVAP_DURUM.kesinti) { r.sira = r.durum === MAASCEVAP_DURUM.belirsiz ? r.sira : null; }

    /* Cevap veren: kalıp yazıdaki etiket, yoksa antetteki kurum adı */
    const etiket = B.match(/CEVAP\s+VEREN\s*:\s*(.{3,160}?)(?=\s*\(\s*\d{10,11}\s*\)|\s+ALACAKLI(?![A-ZÇĞİÖŞÜ])|\s+BORÇLU(?![A-ZÇĞİÖŞÜ])|\s+KONU(?![A-ZÇĞİÖŞÜ])|$)/);
    if (etiket) r.cevapVeren = metin(etiket[1]);
    else {
      const satirlar = duz.split(/\r?\n/).map(metin).filter(Boolean).slice(0, 8);
      const antet = satirlar.filter(function (s) { const S = buyuk(s); return s.length <= 120 && CEVAP_KURUM.test(S) && !/İCRA|MAHKEME|ALACAKLI|BORÇLU|SAYIN|DOSYA/.test(S); })[0];
      if (antet) r.cevapVeren = antet;
    }

    /* Özet: sonucu söyleyen cümleler (kısaltmalardaki nokta cümle sonu sayılmaz) */
    const cumleler = T.split(/(?<=[A-Za-zÇĞİÖŞÜçğıöşü]{4}[.!?])\s+/);
    const ilgili = cumleler.filter(function (c) { const C = buyuk(c); return c.length <= 420 && ((anahtar && anahtar.test(C)) || CEVAP_CALISIYOR.test(C) || CEVAP_KESINTI.test(C) || CEVAP_KESINTI_YOK.test(C) || CEVAP_CALISMIYOR.test(C) || CEVAP_AYRILDI.test(C) || /SIRA(?:DA|DAN|YA|SI)/.test(C)); });
    r.ozet = (ilgili.length ? ilgili.slice(0, 3).join(' ') : T.slice(0, 300)).slice(0, 500);
    return r;
  }

  /* Ek evrakın adı: ek nesnesindeki kısa metin alanları (kimlik ve tarih alanları hariç) */
  function ekAdi(y) {
    return Object.keys(y || {}).filter(function (k) { return typeof y[k] === 'string' && y[k].length <= 200 && !/id$|tarih/i.test(k); }).map(function (k) { return metin(y[k]); }).filter(Boolean).join(' ; ');
  }
  /*
   * Cevabın eki okunmaya değer mi: KEP zarfı, e-posta kapağı, resim ve vekaletname değil; PDF ya da UDF önce.
   * tarama doğruysa (tarama okuyucu var; 0.10.0) resim ekler, e-Yazışma paketi (EYP), zip ve en sonda e-postanın
   * kendi yazısı (HTML) da okunur.
   */
  function cevapEkiSirasi(ad, tarama) {
    const A = buyuk(ad);
    if (/VEKALET/.test(A)) return -1;
    if (tarama) {
      if (/\.(?:EML|XML|P7S)(?![A-Z])/.test(A)) return -1;
      if (/\.HTML?(?![A-Z])/.test(A)) return 3;
      return /\.(?:PDF|UDF)(?![A-Z])/.test(A) ? 0 : /\.(?:DOCX|T[Iİ]FF?|JPE?G|PNG|BMP|EYP|Z[Iİ]P)(?![A-Z])/.test(A) ? 1 : 2;
    }
    /* Küçük harfli ".tif" ve ".zip" Türkçe büyütmede ".TİF", ".ZİP" olur; ikisi de aranır */
    if (/\.(?:EML|EYP|HTML?|XML|T[Iİ]FF?|JPE?G|PNG|P7S|Z[Iİ]P)(?![A-Z])/.test(A)) return -1;
    return /\.(?:PDF|UDF)(?![A-Z])/.test(A) ? 0 : 1;
  }
  /* Ek adlarındaki bilinen dosya uzantıları (tanı ve not için; adın kendisi yazılmaz) */
  function ekUzantilari(adlar) {
    const u = [];
    (adlar || []).forEach(function (ad) {
      (String(ad || '').toUpperCase().match(/\.(?:PDF|UDF|DOCX?|XLSX?|TIFF?|JPE?G|PNG|BMP|GIF|EML|MSG|EYP|HTML?|XML|P7S|ZIP|RAR|TXT|RTF)(?![A-Z0-9])/g) || []).forEach(function (x) { if (u.indexOf(x) === -1) u.push(x); });
    });
    return u;
  }

  /*
   * Evrak listesinden maaş haczi cevabı planı.
   *  cevaplar: "Maaş Bilgisi Evrakı" (ekleriyle), yeniden eskiye
   *  olasi: o yoksa içeriğine bakılacak, başka adla kaydedilmiş gelen cevaplar (banka, 89/1, tapu, araç, adres ve
   *         talimat cevapları hariç); yalnız maaş haczi talebi, tensibi ya da "Haciz Karar Yazısı"ndan sonrakiler
   *  dayanaklar: maaş haczi talebi ve tensibi; muzekkereler: "Haciz Karar Yazısı" (içeriğine bakılmaz)
   */
  function maasCevapPlani(ham, secenek) {
    const p = { cevaplar: [], olasi: [], dayanaklar: [], muzekkereler: [] };
    const digerleri = [], tarama = !!(secenek && secenek.tarama);
    (ham || []).forEach(function (e) {
      if (!e) return;
      const s = evrakSade(e);
      if (s.sinif === 'cevap') {
        const hepsi = ekNesneleri(e).filter(function (y) { return y.evrakId !== undefined && y.evrakId !== null && y.evrakId !== e.evrakId; })
          .map(function (y) { const ad = ekAdi(y); return { evrakId: y.evrakId, ad: ad, sira: cevapEkiSirasi(ad, tarama) }; });
        const ekler = hepsi.filter(function (y) { return y.sira >= 0; }).sort(function (x, y) { return x.sira - y.sira; });
        p.cevaplar.push({ evrak: s, ekler: ekler, ekSayisi: hepsi.length, ekUzantilari: ekUzantilari(hepsi.map(function (y) { return y.ad; })) });
      } else if ((s.sinif === 'tensip' || s.sinif === 'talep') && s.gun !== null) p.dayanaklar.push(s);
      else if (s.sinif === 'muzekkere' && s.gun !== null) p.muzekkereler.push(s);
      else if (!s.sinif && s.gun !== null) digerleri.push(s);
    });
    const yeni = function (x, y) { return (y.gun === null ? -1 : y.gun) - (x.gun === null ? -1 : x.gun); };
    p.cevaplar.sort(function (x, y) { return yeni(x.evrak, y.evrak); });
    p.dayanaklar.sort(yeni); p.muzekkereler.sort(yeni);
    const hepsi = p.dayanaklar.concat(p.muzekkereler);
    if (hepsi.length) {
      const bas = Math.min.apply(null, hepsi.map(function (e) { return e.gun; }));
      p.olasi = digerleri.filter(function (s) {
        const t = buyuk(s.tur);
        return s.gun >= bas && /CEVA[PB]|GELEN\s+(?:YAZI|EVRAK)/.test(t) && !/TALEB|TALEP|TENSİP|MAKBUZ|BANKA|89\s*\/|İHBARNAME|TAPU|TAŞINMAZ|TAŞIT|ARAÇ|ADRES|TALİMAT|SİCİL|MERNİS|EGM|POSTA|PTT|KOLLUK|\.[A-Z0-9]{2,4}$/.test(t);
      }).sort(yeni).map(function (s) { return { evrak: s, ekler: [] }; });
    }
    return p;
  }

  /* Tek satırlık dosya özeti: ilk satıra (en yeni gerçek cevap) göre */
  function maasCevapOzeti(s) {
    const r = s && s.satirlar && s.satirlar[0];
    if (!r) return 'Dosyada maaş haczi evrakı yok.';
    const D = MAASCEVAP_DURUM;
    let bas;
    if (r.durum === D.kesinti) bas = 'Kesinti yapılacak' + (r.sira === 1 ? ', 1. sıra' : '');
    else if (r.durum === D.sirada) bas = 'Haciz sırada' + (r.sira ? ', ' + r.sira + '. sıra' : '') + (r.oncekiHacizler ? ', önünde ' + r.oncekiHacizler : '');
    else if (r.durum === D.ayrilmis) bas = 'Borçlu işten ayrılmış' + (r.ayrilisTarihi ? ', ' + r.ayrilisTarihi : '');
    else if (r.durum === D.calismiyor) bas = 'Borçlu o işyerinde çalışmıyor';
    else if (r.durum === D.yapilamiyor) bas = 'İşveren kesinti yapılamadığını bildirmiş';
    else if (r.durum === D.belirsiz) bas = 'Cevap gelmiş, sonucu yazıdan elle okunmalı';
    else if (r.durum === D.okunamadi) bas = 'Cevap gelmiş ama evrak okunamadı';
    else if (r.durum === D.baska) bas = '"' + (r.evrakTuru || 'Maaş Bilgisi Evrakı') + '" adıyla kayıtlı evrak maaş haczi cevabı değil';
    else if (r.durum === D.cevapYok) bas = 'Cevap yok' + (typeof r.bekleme === 'number' ? ': ' + (r.muzekkereTarihi ? 'müzekkere ' + r.muzekkereTarihi : 'talep ' + r.talepTarihi) + ', ' + r.bekleme + ' gündür cevap gelmemiş' : '');
    else return 'Dosyada maaş haczi evrakı yok.';
    /* Ayrıntı ayraç içinde: kurum adları noktayla bittiği için ("A.Ş.") cümle gibi dizilmez */
    const ayrinti = [[r.cevapTarihi ? 'cevap ' + r.cevapTarihi : '', r.cevapVeren].filter(Boolean).join(', '), typeof r.netMaas === 'number' ? 'net maaş ' + para(r.netMaas) + ' TL' : '',
      s.satirlar.length > 1 ? 'dosyada ' + s.satirlar.length + ' cevap kaydı var' : ''].filter(Boolean);
    return bas + (ayrinti.length ? ' (' + ayrinti.join('; ') + ')' : '') + '.';
  }

  /*
   * Avans iadesi
   *
   * Avans iade talebi gönderilmiş dosyada iade yapılmış mı. İade, icra dairesinin kestiği "Reddiyat makbuzu" ile
   * görünür; banka yoluyla ödendiyse ayrıca "Reddiyat Banka Ödeme Dekontu" oluşur. Dosyadaki reddiyatların çoğu avans
   * iadesi değildir: tebligat ücreti PTT'ye, tahsil edilen borç alacaklıya reddedilir. Makbuz, paranın hangi tahsilattan
   * çıktığını yazar ("TAH. SİS. NO", tahsilatın tarihi ve tutarı); o tahsilatın makbuzunda da türü yazar ("Masraf Avansı
   * Tahsilatı"). Kural: PTT'ye, harca ya da başka bir masrafa yapılmamış ve kaynağı masraf avansı tahsilatı olan
   * reddiyat avans iadesidir. Makbuz, tahsilat makbuzu ve dekont düzeni gerçek evrakla doğrulandı (Aralık 2026). Avans
   * iade talebinin evrak listesindeki adı ve iade makbuzunun "Açıklama" metni gerçek örnekle görülmedi; o yüzden talep
   * hem adından hem genel talep evrakının içeriğinden aranır, iade de açıklamadan değil kaynağından tanınır.
   */
  const AVANS_DURUM = {
    yapildi: 'İADE YAPILDI', dekontYok: 'İADE REDDİYATI VAR, DEKONT YOK', belirsiz: 'REDDİYAT VAR, AVANS İADESİ Mİ BELİRSİZ',
    yapilmadi: 'İADE YAPILMAMIŞ', talepYok: 'İADE TALEBİ BULUNAMADI'
  };
  const AVANS_EVRAK_SAYFASI = 8;         /* evrak listesinden okunacak en çok sayfa */
  const AVANS_EN_COK_TALEP = 4;          /* içeriğine bakılacak en çok genel talep evrakı */
  const AVANS_EN_COK_MAKBUZ = 6;         /* açılacak en çok reddiyat makbuzu (yeniden eskiye) */
  const AVANS_EN_COK_TAHSILAT = 3;       /* kaynağı doğrulamak için açılacak en çok tahsilat makbuzu */
  const AVANS_EN_COK_DEKONT = 3;         /* açılacak en çok banka dekontu */
  const AVANS_EN_COK_TENSIP = 2;         /* iade yoksa müdürlük kararı için açılacak en çok tensip */
  const AVANS_DEKONT_GUN = 15;           /* dekont, makbuzdan en çok bu kadar gün sonra aranır */
  const AVANS_TENSIP_GUN = 15;           /* talebin tensibi, talepten en çok bu kadar gün sonra aranır */
  const TUTAR_KALIBI = '(\\d{1,3}(?:\\.\\d{3})+,\\d{2}|\\d+,\\d{2})';

  /* "7.346,90" -> 7346.9; "7346.9" -> 7346.9; okunamazsa null */
  function paraOku(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = metin(v);
    if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s);
    const m = s.match(/\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?/);
    if (!m) return null;
    const n = Number(m[0].replace(/\./g, '').replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  /*
   * Evrakın avans iadesi sürecindeki yeri; ilgisizse null.
   *  reddiyat: "Reddiyat makbuzu"   dekont: "Reddiyat Banka Ödeme Dekontu"   fis: "Reddiyat Fişi (…)"   tahsilat: "Tahsilat makbuzu"
   *  talep: adında avans ve iade geçen evrak   genelTalep: "Avukat Portal Genel Talebi" ve dilekçeler (içeriğine bakılır)
   *  tensipAvans: ekinde avans iadesi geçen tensip   tensip: öbür tensipler
   */
  function avansEvrakSinifi(e) {
    const t = buyuk(e && e.tur);
    if (!t) return null;
    if (/REDDİYAT/.test(t)) return /DEKONT/.test(t) ? 'dekont' : /MAKBUZ/.test(t) ? 'reddiyat' : /FİŞ/.test(t) ? 'fis' : null;
    if (/TAHSİLAT\s+(MAKBUZ|FİŞ)/.test(t)) return 'tahsilat';
    if (/MAKBUZ|DEKONT/.test(t)) return null;
    const hepsi = t + ' ' + buyuk(e.aciklama) + ' ' + buyuk(e.ekTurleri);
    const avans = /AVANS/.test(hepsi) && /İADE/.test(hepsi);
    if (/TENSİP/.test(t)) return avans ? 'tensipAvans' : 'tensip';
    if (avans) return 'talep';
    /* Haciz, tebligat, satış ve takip talepleri avans iadesi içermez; kalan talep ve dilekçelerin içeriğine bakılır */
    if (/TALEB|TALEP|DİLEKÇE/.test(t) && !/HACİZ TALEB|TEBLİGAT TALEB|SATIŞ TALEB|TAKİP TALEB|HACİZ TALEP|TEBLİGAT TALEP|SATIŞ TALEP|TAKİP TALEP/.test(t)) return 'genelTalep';
    return null;
  }
  /* Evrak listesinin avans iadesiyle ilgili satırları ("asinif" alanıyla). Bir evrakın eki olarak gelen makbuz, dekont ve talepler de ayrı satır olur */
  function avansEvraklari(ham) {
    const liste = [];
    (ham || []).forEach(function (e) {
      if (!e) return;
      const s = evrakSade(e);
      s.asinif = avansEvrakSinifi(s);
      if (s.asinif) liste.push(s);
      ekNesneleri(e).forEach(function (y) {
        if (y.evrakId === undefined || y.evrakId === null || y.evrakId === e.evrakId) return;
        const k = evrakSade(Object.assign({}, y, { tur: y.tur || y.ekTuru || y.evrakTuru, onaylandigiTarih: y.onaylandigiTarih || y.sistemeGonderildigiTarih || e.onaylandigiTarih }));
        k.asinif = avansEvrakSinifi(k);
        if (['reddiyat', 'dekont', 'tahsilat', 'talep', 'genelTalep'].indexOf(k.asinif) === -1) return;
        k.ust = e.evrakId;
        liste.push(k);
      });
    });
    return liste;
  }
  /*
   * Talep evrakının metni avans iadesi mi istiyor; istiyorsa iadenin isteneceği IBAN(lar) ve talebi imzalayan avukat.
   * "Avans" ile "iadesi / iade edilmesi" aynı cümlede yakın geçmelidir: "tebligat iade döndü", "avans yatırılmıştır,
   * ödeme emrinin iadesi…" ve "avans faizi" avans iadesi talebi sayılmaz.
   */
  function avansTalebiCoz(duz) {
    const ibanlar = [];
    let B = buyuk(duz).replace(/TR\d{2}(?:\s?\d){22}/g, function (m) { const i = m.replace(/\s/g, ''); if (ibanlar.indexOf(i) === -1) ibanlar.push(i); return ' IBAN '; });
    B = metin(B.replace(/AVANS\s+FAİZ\S*/g, ' '));
    const ARA = '(?:\\s+(?!TALEP\\s+EDER|TEBLİ|YATIR|ÖDEME\\s+EMR|MAZBATA|EVRAK)\\S+)';
    const avansMi = new RegExp('AVANS\\S*' + ARA + '{0,14}?\\s+İADE(?:Sİ|\\s+EDİL|\\s+OLUN|\\s+YAPIL)').test(B) ||
      /AVANS\S*\s+İADE/.test(B) || /İADE(?:Sİ|\s+EDİLMESİ)\s+GEREKEN\s+(?:\S+\s+){0,2}AVANS/.test(B) ||
      new RegExp('AVANS\\S*' + ARA + '{0,14}?\\s+(?:HESAB\\S*|IBAN)' + ARA + '{0,6}?\\s+(?:GÖNDERİLME|AKTARILMA|ÖDENME|HAVALE|EFT)').test(B);
    const av = B.match(/(?:^|\s)AV\.?\s+[A-ZÇĞİÖŞÜ]{2,}(?:\s+[A-ZÇĞİÖŞÜ]{2,}){1,3}/g);
    return { avansMi: avansMi, ibanlar: ibanlar, imzalayan: av ? metin(av[av.length - 1]).replace(/^AV\.?\s+/, '') : '' };
  }

  /*
   * Reddiyat makbuzunun düz metninden alıcı ("Alacaklının İsmi"), IBAN, açıklama, kaynak tahsilat(lar), tutar ve tarih.
   * İcra dairesi makbuzu: "<yev. no> THS2030/<sıra no>- 19.9.2030 9.000,00 TL 7.346,90 TL" satırı paranın çıktığı
   * tahsilatı, tahsilatın tutarını ve ondan reddedilen miktarı verir. Mahkeme veznesi makbuzunda bu satır yoktur.
   */
  function reddiyatMakbuzuCoz(duz) {
    const B = buyuk(duz);
    const r = { makbuzMu: /REDDİYAT\s+MAKBUZU/.test(B), yatiran: '', alici: '', iban: '', aciklama: '', kaynaklar: [], tutar: null, verilecek: null, tarih: '', dosyaTuru: '' };
    const ara = function (re) { const m = B.match(re); return m ? metin(m[1]) : ''; };
    /* "Borçlunun İsmi" parayı yatıranı gösterir: masraf avansından yapılan reddiyatta alacaklının adıdır */
    r.yatiran = ara(/BORÇLUNUN\s+İSMİ\s*:\s*(.*?)\s*(?:ALACAKLININ\s+İSMİ\s*:|IBAN\s*NO\s*:|AÇIKLAMA\s*:|REDDİYAT\s+MAKBUZU|$)/);
    r.alici = ara(/ALACAKLININ\s+İSMİ\s*:\s*(.*?)\s*(?:IBAN\s*NO\s*:|AÇIKLAMA\s*:|REDDİYAT\s+MAKBUZU|$)/);
    const ib = B.match(/IBAN\s*NO\s*:\s*(TR\d{2}(?:\s?\d){22})/);
    r.iban = ib ? ib[1].replace(/\s/g, '') : '';
    r.aciklama = ara(/AÇIKLAMA\s*:\s*(.*?)\s*(?:REDDİYAT\s+MAKBUZU|BEYANI|TAH\.|$)/);
    r.dosyaTuru = ara(/DOSYA\s+NO\s*:\s*\d{4}\/\d+\s*\(([^)]*)\)/);
    const kaynak = new RegExp('(THS\\s*\\d{4}\\s*\\/\\s*\\d+)\\s*-?\\s+(\\d{1,2}[.\\/]\\d{1,2}[.\\/]\\d{4})\\s+' + TUTAR_KALIBI + '\\s*(?:TL)?\\s+' + TUTAR_KALIBI, 'g');
    let m;
    while ((m = kaynak.exec(B)) && r.kaynaklar.length < 6) r.kaynaklar.push({ no: m[1].replace(/\s/g, ''), tarih: noktaliTarih(m[2]), tutar: paraOku(m[3]), reddedilen: paraOku(m[4]) });
    const t = B.match(new RegExp('(?:^|\\s)TUTARI\\s*:?\\s*' + TUTAR_KALIBI));
    r.tutar = t ? paraOku(t[1]) : null;
    const v = B.match(new RegExp('VERİLMESİ\\s+LAZIM\\s+GELEN\\s*:?\\s*' + TUTAR_KALIBI));
    r.verilecek = v ? paraOku(v[1]) : null;
    /* Makbuzun kendi tarihi eğik çizgiyle yazılır (05/11/2026); kaynak tahsilatın tarihi noktalıdır */
    const tarihler = B.match(/\d{1,2}\/\d{1,2}\/\d{4}(?!\s*(?:NOLU|ESAS|İCRA|TALİMAT))/g) || [];
    const mezkur = B.match(/(\d{1,2}\/\d{1,2}\/\d{4})\s+MEZKUR/);
    r.tarih = mezkur ? noktaliTarih(mezkur[1]) : tarihler.length ? noktaliTarih(tarihler[tarihler.length - 1]) : '';
    return r;
  }
  /* Reddiyat bir masraf ödemesi mi (tebligat ücreti, pul, harç, yolluk, bilirkişi…): öyleyse avans iadesi değildir */
  function reddiyatMasrafMi(c) {
    const a = c.aciklama || '', k = c.alici || '';
    if (/AVANS/.test(a) && /İADE/.test(a)) return false;
    return /ÜCRET|PUL|TEBLİGAT|POSTA|HARÇ|HARC|YOLLUK|BİLİRKİŞİ|YEDİEMİN|MUHAFAZA|KEŞİF|VERGİ/.test(a) || (/MASRAF/.test(a) && !/AVANS/.test(a)) ||
      /^PTT(\s|$)|POSTA VE TELGRAF|TAHSİL HARCI|HARÇ HESABI|VERGİ DAİRESİ|MALİYE VEZNE|ÜCRETİ$/.test(k);
  }

  /*
   * Bir reddiyatın ne olduğu. c: çözülmüş reddiyat makbuzu, t: kaynağı olan tahsilatın çözülmüş makbuzu (bulunamadıysa null).
   *  masraf:     tebligat ücreti, harç, yolluk gibi bir masraf ödemesi
   *  iade:       avans iadesi: kaynağı masraf avansı, alıcısı avansı yatıran (alacaklı ya da onun adına yatıran vekil) ya da
   *              talimat dosyasında asıl dosya; ya da açıklamasında avans iadesi yazıyor
   *  ucuncu:     kaynağı masraf avansı ama alıcısı avansı yatıran değil: üçüncü kişiye masraf ödemesi olabilir (taşıt ücreti gibi)
   *  diger:      kaynağı başka bir tahsilat (borç tahsilatı): alacaklıya yapılan ödeme, avans iadesi değil
   *  bilinmiyor: kaynağı olan tahsilat makbuzu bulunamadı
   * ayniKisi: alıcı, parayı yatıranla aynı kişi mi (kaynak doğrulanamadığında kullanılır)
   */
  function reddiyatTuru(c, t) {
    if (reddiyatMasrafMi(c)) return { tur: 'masraf', ayniKisi: false };
    const ayni = function (a, b) { const x = adAnahtari(a), y = adAnahtari(b); return (x.length >= 4 && x === y) || adEslesir(a, b); };
    const adlar = [c.yatiran].concat(t ? [t.yatiran, t.adina] : []).filter(Boolean);
    const ayniKisi = adlar.some(function (ad) { return ayni(c.alici, ad); });
    if (/AVANS/.test(c.aciklama) && /İADE/.test(c.aciklama)) return { tur: 'iade', ayniKisi: ayniKisi };
    if (!t) return { tur: 'bilinmiyor', ayniKisi: ayniKisi };
    if (!t.avansMi) return { tur: 'diger', ayniKisi: ayniKisi };
    const asilDosya = /\d{4}\/\d+\s+(?:İCRA\s+|ESAS\s+|TALİMAT\s+)?DOSYASI/.test(c.alici);
    return { tur: ayniKisi || asilDosya ? 'iade' : 'ucuncu', ayniKisi: ayniKisi };
  }

  /*
   * Tahsilat makbuzunun düz metninden sistem numarası (seri/sıra: reddiyat makbuzundaki "TAH. SİS. NO"), tutarı, türü ve
   * yatıran: "Alacaklıya verilmek üzere <alacaklı> [adına <vekil>] tarafından …"
   */
  function tahsilatMakbuzuCoz(duz) {
    const B = buyuk(duz);
    const r = { makbuzMu: /TAHSİLAT\s+MAKBUZU/.test(B), no: '', tutar: null, tur: '', avansMi: false, yatiran: '', adina: '' };
    const y = B.match(/VERİLMEK\s+ÜZERE\s+(.*?)\s+TARAFINDAN/);
    if (y) {
      const p = y[1].split(/\s+ADINA\s+/);
      r.yatiran = metin(p[0]); r.adina = metin(p[1] || '');
    }
    const seri = B.match(/SERİ\s+NO\s*:\s*([A-ZÇĞİÖŞÜ]{2,5}\s*\d{4})/), sira = B.match(/(?:^|[^A-ZÇĞİÖŞÜ])SIRA\s+NO\s*:\s*(\d{3,})/);
    if (seri && sira) r.no = seri[1].replace(/\s/g, '') + '/' + sira[1];
    const g = B.match(/TAHSİLAT\s+MAKBUZU\s+(.*?)(?:\s+TUTARI(?:\s|$)|$)/);
    const govde = g ? g[1] : B;
    const k = govde.match(new RegExp(TUTAR_KALIBI + '\\s*TL\\s+(.{0,80}?)(?:\\s+-\\s|\\s+' + TUTAR_KALIBI + '\\s*TL|$)'));
    if (k) { r.tutar = paraOku(k[1]); r.tur = metin(k[2]); }
    r.avansMi = /MASRAF\s+AVANSI|GİDER\s+AVANSI|AVANS\S*\s+TAHSİLAT/.test(govde);
    return r;
  }

  /*
   * Banka ödeme dekontu ("UYAP-VAKIFBANK İŞLEM DEKONTU"). Etiketler harf aralıklı yazıldığı için ("T u t a r") etikete
   * değil değerin biçimine bakılır: tarih ve saat, TL tutarı, TR ile başlayan IBAN; alıcı açıklama cümlesinden
   * ("… Iban Nolu <alıcı> Adına Yapılan Eft.") okunur.
   */
  function dekontCoz(duz) {
    const B = buyuk(duz);
    const r = { dekontMu: /DEKONT/.test(B.replace(/\s/g, '')), alici: '', iban: '', tarih: '', saat: '', tutar: null };
    const t = B.match(/(\d{2}[.\/]\d{2}[.\/]\d{4})\s+(\d{2}:\d{2})/);
    if (t) { r.tarih = noktaliTarih(t[1]); r.saat = t[2]; }
    const p = B.match(new RegExp(TUTAR_KALIBI + '\\s*TL'));
    r.tutar = p ? paraOku(p[1]) : null;
    /* Dekontta gönderen dairenin IBAN'ı da yazabilir: önce alıcı satırındaki, sonra açıklama cümlesindeki, en son ilk görülen */
    const ib = B.match(/ALICI\s*IBAN\s*NO\s*:?\s*(TR\d{2}(?:\s?\d){22})/) || B.match(/(TR\d{2}(?:\s?\d){22})\s*IBAN\s*NOLU/) || B.match(/(TR\d{2}(?:\s?\d){22})/);
    r.iban = ib ? ib[1].replace(/\s/g, '') : '';
    const a = B.match(/IBAN\s*NOLU\s+(.*?)\s+ADINA\s+YAPILAN/);
    r.alici = a ? metin(a[1]) : '';
    return r;
  }

  /* Tensip metninde avansla ilgili cümleler (müdürlüğün talebe verdiği karar) ve ret ya da kabul ifadesi */
  function avansKarariCoz(duz) {
    const ilgili = metin(duz).split(/(?<=[.;])\s+/).filter(function (c) { return /AVANS/.test(buyuk(c)); });
    const karar = ilgili.slice(0, 3).join(' ').slice(0, 300);
    const B = buyuk(karar);
    return { karar: karar, ret: /REDDİNE|REDDEDİL|RED\s+EDİL|YER\s+OLMADIĞINA|BULUNMADIĞI/.test(B), kabul: /KABUL|İADESİNE|İADE\s+EDİLMESİNE|ÖDENMESİNE|GÖNDERİLMESİNE/.test(B) };
  }

  /*
   * Tahsilat ve reddiyat bilgileri yanıtından satırlar. Yanıtın biçimi bu sürüm yazılırken görülmedi: tarih ve tutar
   * taşıyan her nesne bir satır sayılır, yolundaki ya da kendi alan adlarındaki "reddiyat" / "tahsilat" sözcüğüne göre
   * ayrılır. Yalnız uyarı üretmek için kullanılır; "iade yapıldı" sonucu bu yanıttan çıkarılmaz.
   */
  function tahRedTara(veri) {
    const r = { reddiyatlar: [], tahsilatlar: [], satir: 0 };
    (function gez(o, yol, d) {
      if (!o || typeof o !== 'object' || d > 6) return;
      if (Array.isArray(o)) { o.slice(0, 500).forEach(function (x) { gez(x, yol, d + 1); }); return; }
      const adlar = Object.keys(o);
      let tarih = '', tutar = null;
      const metinler = [];
      adlar.forEach(function (k) {
        const v = o[k];
        if (typeof v === 'string') {
          if (!tarih && /tarih/i.test(k) && gunSayisi(v) !== null) tarih = noktaliTarih(v);
          else if (tutar === null && /miktar|tutar/i.test(k) && paraOku(v) !== null) tutar = paraOku(v);
          else if (v.length <= 200) metinler.push(metin(v));
        } else if (typeof v === 'number' && tutar === null && /miktar|tutar/i.test(k)) tutar = v;
      });
      if (tarih && tutar !== null) {
        r.satir++;
        const kayit = { tarih: tarih, gun: gunSayisi(tarih), tutar: tutar, metin: metinler.filter(Boolean).join(' ').slice(0, 200) };
        const y = yol.toLowerCase(), a = adlar.join(' ').toLowerCase();
        if (/reddiyat/.test(y) || (!/tahsilat/.test(y) && /reddiyat/.test(a))) r.reddiyatlar.push(kayit);
        else if (/tahsilat/.test(y) || /tahsilat/.test(a)) r.tahsilatlar.push(kayit);
      }
      adlar.forEach(function (k) { if (o[k] && typeof o[k] === 'object') gez(o[k], yol + ' ' + k, d + 1); });
    })(veri, '', 0);
    return r;
  }

  /* Tek satırlık dosya özeti */
  function avansOzeti(r) {
    if (!r) return '';
    const p = [];
    const t = typeof r.iadeTutari === 'number' ? r.iadeTutari : r.reddiyatTutari;
    const tutar = typeof t === 'number' ? para(t) + ' TL' : '';
    const kime = [tutar, r.alici ? 'alıcı ' + r.alici : ''].filter(Boolean).join(', ');
    if (r.durum === AVANS_DURUM.yapildi) p.push('Avans iadesi yapıldı ' + r.iadeTarihi + (kime ? ': ' + kime : '') + ' (banka dekontu var)');
    else if (r.durum === AVANS_DURUM.dekontYok) p.push('Avans iadesi reddiyatı yapılmış ' + r.iadeTarihi + (kime ? ': ' + kime : '') + '; banka dekontu dosyada yok');
    else if (r.durum === AVANS_DURUM.belirsiz) p.push('Reddiyat var' + (r.reddiyatTarihi || kime ? ' (' + [r.reddiyatTarihi, kime].filter(Boolean).join(', ') + ')' : '') + ', avans iadesi olduğu doğrulanamadı; elle bakın');
    else if (r.durum === AVANS_DURUM.yapilmadi) p.push('Avans iadesi yapılmamış' + (typeof r.bekleme === 'number' ? ': talepten beri ' + r.bekleme + ' gün geçmiş' : ''));
    else p.push('Avans iade talebi bulunamadı, avans iadesi reddiyatı da yok');
    if (r.talepTarihi) p.push('Talep ' + r.talepTarihi);
    if (r.karar && r.durum === AVANS_DURUM.yapilmadi) p.push('Müdürlük kararı ' + r.karar.replace(/[.\s]+$/, ''));
    return p.join('. ') + '.';
  }

  /* ---------- 0.11.0: haciz tarihleri, kesinleşme durumu, firma, alacaklı olduğu dosya, kamu çalışanı ---------- */
  const HACIZ_EVRAK_SAYFASI = 8;         /* evrak listesinden okunacak en çok sayfa */
  const HACIZ_EN_COK_ARAC = 4;           /* içeriği okunacak en çok taşıt mahrumiyet evrakı (yeniden eskiye) */
  const HACIZ_EN_COK_IHBARNAME = 6;      /* içeriği okunacak en çok haciz ihbarnamesi (gün başına en çok iki) */
  const HACIZ_EN_COK_MAAS = 4;           /* içeriği okunacak en çok "Haciz Karar Yazısı" */
  const HACIZ_EN_COK_TASINMAZ = 3;       /* şerh türü ve taşınmazlar için okunacak en çok şerh ekleme yazısı */
  const HACIZ_EN_COK_DOSYA = 2;          /* haczedilen dosyaların listesi için okunacak en çok evrak */
  const KESINLESME_DURUM = { kesin: 'Kesinleşmiş', degil: 'Kesinleşmemiş', kismen: 'Kısmen kesinleşmiş', belirsiz: 'Belirsiz' };
  const YOK_OZETI = { firma: 'Kişiye ait firma kaydı yok.', alacakli: 'Alacaklı olduğu icra dosyası yok', kamu: 'Kamu çalışanı kaydı yok' };

  /* { date: { year, month, day } }, "gg/aa/yyyy", "yyyy-aa-gg" ya da sayı (ms) -> "gg.aa.yyyy"; okunamazsa '' */
  function tarihYaz(v) {
    const iki = function (n) { return ('0' + n).slice(-2); };
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') {
      if (!(v > 1e11)) return '';
      const d = new Date(v + 3 * 3600000);   /* UYAP saatleri Türkiye saatiyledir (UTC+3) */
      return iki(d.getUTCDate()) + '.' + iki(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear();
    }
    if (typeof v === 'object') {
      const d = v.date && typeof v.date === 'object' ? v.date : v;
      return d && +d.year > 1900 && +d.month >= 1 && +d.month <= 12 && +d.day >= 1 && +d.day <= 31 ? iki(+d.day) + '.' + iki(+d.month) + '.' + (+d.year) : '';
    }
    const s = metin(v);
    let m = s.match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
    if (m) return iki(m[1]) + '.' + iki(m[2]) + '.' + m[3];
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '.' + m[2] + '.' + m[1] : '';
  }
  /* Gün sayıları -> yinelenmeden, eskiden yeniye "gg.aa.yyyy / gg.aa.yyyy" */
  function gunleriYaz(gunler) {
    const g = [];
    (gunler || []).forEach(function (x) { if (typeof x === 'number' && g.indexOf(x) === -1) g.push(x); });
    return g.sort(function (a, b) { return a - b; }).map(gundenTarih).join(' / ');
  }

  /*
   * Şablonlu UDF'nin <data> bölümü: { alan: [değerler] }. Şablonlu evrakta content bölümündeki metin yer tutucudur
   * (alan adları yazar), asıl değerler <data> içindeki yaprak etiketlerdedir; etiketler gruplar içinde iç içedir. Aynı
   * alan birden çok kez geçebilir (tablo satırları); sıra korunur, boş değer de (<alan/> biçiminde yazılsa bile) yerini
   * tutar ki satırların alanları birbirine kaymasın.
   */
  function udfVerisi(xml) {
    const m = String(xml || '').match(/<data(?:\s[^<>]*)?>([\s\S]*)<\/data>/);
    const veri = {};
    if (!m) return veri;
    const re = /<([^\s<>\/!?]+)(?:\s[^<>]*?)?(?:\/>|>((?:[^<]|<!\[CDATA\[[\s\S]*?\]\]>)*)<\/\1>)/g;
    let x;
    while ((x = re.exec(m[1]))) {
      const deger = metin((x[2] || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'')
        .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, '&'));
      (veri[x[1]] = veri[x[1]] || []).push(deger);
    }
    return veri;
  }

  /*
   * Evrakın haciz sürecindeki yeri (evrak türünün adından); ilgisizse null. Adlar gerçek dosyalarda görüldü.
   *  aracSerh: "Taşıt Mahrumiyet Ekleme/Kaldırma Evrakı" (ekleme mi kaldırma mı içeriğinden anlaşılır)
   *  tasinmazYazi: "Taşınmaz Şerh Ekleme Yazısı"   tasinmazCevap: "Taşınmaz Şerh Ekleme Cevap Evrakı"
   *  ihbarname: "İcra Daireleri Haciz Tebliğ Yazısı" (89/1 haciz ihbarnamesi; muhatabı içeriğinden)
   *  ihbarnameCevap: "89/1 Haciz İhbarnamesi Cevabı" (muhatabın cevabı; yalnız sayılır)
   *  bankaYazi: "İcra Daireleri Banka Haciz Yazısı"   maasYazi: "Haciz Karar Yazısı" (maaş haczi mi, içeriğinden)
   *  dosyaAlacagi: "Dosya Alacağına Haciz Ekleme Evrakı"
   */
  function hacizEvrakSinifi(tur) {
    const t = buyuk(tur);
    if (!t) return null;
    if (/MAHRUMİYET/.test(t)) return 'aracSerh';
    if (/TAŞINMAZ/.test(t) && /ŞERH/.test(t)) return /KALDIR|TERKİN/.test(t) ? 'tasinmazKaldirma' : /CEVA[PB]/.test(t) ? 'tasinmazCevap' : 'tasinmazYazi';
    if (/DOSYA ALACAĞI/.test(t) && /HACİZ|HACZ/.test(t)) return /KALDIR/.test(t) ? 'dosyaAlacagiKaldirma' : 'dosyaAlacagi';
    if (/BANKA HACİZ YAZISI/.test(t)) return 'bankaYazi';
    /* "89/1 Haciz İhbarnamesi Cevabı" ihbarnamenin kendisi değil, muhatabın (bankanın) cevabıdır: tarihi haciz tarihi sayılmaz */
    if (/HACİZ İHBARNAME/.test(t) && /CEVA[PB]/.test(t)) return 'ihbarnameCevap';
    if (/HACİZ TEBLİĞ YAZISI|HACİZ İHBARNAME/.test(t)) return 'ihbarname';
    if (/HACİZ KARAR YAZISI/.test(t) || (/MAAŞ/.test(t) && /MÜZEKKERE|HACİZ YAZI/.test(t))) return 'maasYazi';
    return null;
  }

  /*
   * Taşıt mahrumiyet evrakı (PDF). Gerçek metin: "… aşağıda belirtilen plaka(lar) üzerine yukarıda numarası yazılı
   * dosya üzerinden mahrumiyet eklenmiştir." Şerh türü ("Haciz") ve plaka ayrı satırlardadır.
   */
  function aracSerhCoz(duz) {
    const B = buyuk(duz);
    const r = { islem: '', serhTuru: '', plakalar: [] };
    /* Evrak adı ikisi için de aynıdır ("Ekleme/Kaldırma"); işlem cümlenin fiilinden anlaşılır. İkisi de geçiyorsa belirsizdir */
    const eklendi = /EKLENMİŞ|EKLENDİ/.test(B), kaldirildi = /KALDIRILMIŞ|KALDIRILDI/.test(B);
    if (eklendi !== kaldirildi) r.islem = eklendi ? 'ekleme' : 'kaldirma';
    const tek = function (s) { return new RegExp('(^|[^A-ZÇĞİÖŞÜ])' + s + '([^A-ZÇĞİÖŞÜ]|$)').test(B); };
    const turler = [];
    if (/İHTİYATİ\s+HACİZ/.test(B)) turler.push('İhtiyati Haciz'); else if (tek('HACİZ')) turler.push('Haciz');
    if (tek('YAKALAMA')) turler.push('Yakalama');
    if (/İHTİYATİ\s+TEDBİR/.test(B)) turler.push('İhtiyati Tedbir');
    if (tek('REHİN')) turler.push('Rehin');
    r.serhTuru = turler.join(' + ');
    const re = /(?:^|[^0-9A-Z])((?:0[1-9]|[1-7][0-9]|8[01])\s?[A-Z]{1,3}\s?\d{2,4})(?![0-9A-Z])/g;
    let m;
    while ((m = re.exec(B)) && r.plakalar.length < 6) { const p = m[1].replace(/\s+/g, ''); if (r.plakalar.indexOf(p) === -1) r.plakalar.push(p); }
    return r;
  }

  /*
   * 89/1 haciz ihbarnamesi ("İcra Daireleri Haciz Tebliğ Yazısı"). Şablonlu UDF'de muhataplar <data> bölümündeki
   * ucuncuSahisAdiSoyadi alanında virgülle sıralıdır; şablonsuz yazıda dosya numarası satırından sonraki satırlardır.
   * Muhatap adlarından birinde "BANK" geçiyorsa bankalara gönderilmiş ihbarnamedir. Şablondaki bankaAdi ve ibanNo
   * alanları muhatap değildir: icra dairesinin kendi tahsilat hesabıdır (gerçek evrakta hepsinde aynı), bakılmaz.
   */
  function ihbarnameCoz(veri, duz) {
    veri = veri || {};
    const adlar = [];
    const ekle = function (v) { v = metin(v); if (v && adlar.indexOf(v) === -1) adlar.push(v); };
    (veri.ucuncuSahisAdiSoyadi || []).forEach(ekle);
    /* Şablonlu evrakın metni yer tutucudur; metne yalnız veri bölümü hiç yoksa (şablonsuz yazı) bakılır */
    if (!adlar.length && duz && !Object.keys(veri).length) maasMuzekkereCoz(duz).isverenler.forEach(ekle);
    const tum = adlar.join(', ');
    return { okundu: adlar.length > 0, banka: /BANK/.test(buyuk(tum)), muhatap: tum.length > 300 ? tum.slice(0, 300) + '…' : tum };
  }

  /* "Taşınmaz Şerh Ekleme Yazısı" (şablonlu UDF): şerh türü ve taşınmazlar <data> bölümündedir */
  function tasinmazSerhCoz(veri) {
    veri = veri || {};
    const al = function (k, i) { return metin((veri[k] || [])[i]); };
    const n = Math.max((veri.adaNo || []).length, (veri.parsel || []).length, (veri.ili_ilcesi || []).length, (veri.mah_Koy || []).length);
    const l = [];
    for (let i = 0; i < n && l.length < 8; i++) {
      const ap = [al('adaNo', i) ? 'ada ' + al('adaNo', i) : '', al('parsel', i) ? 'parsel ' + al('parsel', i) : ''].filter(Boolean).join(' ');
      const t = [al('ili_ilcesi', i).replace(/\s*\/\s*/g, '/'), al('mah_Koy', i), ap].filter(Boolean).join(', ');
      if (t && l.indexOf(t) === -1) l.push(t);
    }
    return { serh: al('serh', 0), tasinmazlar: l, toplam: n };
  }

  /*
   * "Dosya Alacağına Haciz Ekleme Evrakı" (PDF). Gerçek metin: "… 'nin aşağıda belirtilen dosyalardaki alacakları
   * üzerine yukarıda numarası yazılı dosyadan haciz konulmuştur." Dosyalar "… İcra Dairesi - 2030/123, 2030/456"
   * biçiminde sıralıdır.
   */
  function dosyaAlacagiCoz(duz) {
    const B = buyuk(duz);
    const r = { konuldu: /HACİZ\s+KONULMUŞ/.test(B), dosyalar: [] };
    /* Daire adı: en çok dört sözcük (cümle sonu noktasıyla biten sözcük ada girmez), varsa sıra numarası, "İCRA DAİRESİ" */
    const re = /((?:[A-ZÇĞİÖŞÜ]+(?:\.[A-ZÇĞİÖŞÜ]+)*\s+){1,4}?(?:\d{1,3}\.\s*)?İCRA\s+(?:DAİRESİ|MÜDÜRLÜĞÜ))\s*-\s*((?:19|20)\d{2}\/\d+(?:\s*,\s*(?:19|20)\d{2}\/\d+)*)/g;
    const ETIKET = /^(DOSYA|DOSYALAR|DOSYASI|HACİZ|HACZİ|EKLENEN|KONULAN|NO|NUMARASI|BİLGİSİ|BİLGİLERİ|ALACAKLI|ALACAK|BORÇLU|VE|T\.C\.)$/;
    let m;
    while ((m = re.exec(B)) && r.dosyalar.length < 12) {
      const s = metin(m[1]).split(' ');
      while (s.length > 2 && ETIKET.test(s[0])) s.shift();
      const daire = s.join(' ');
      m[2].split(/\s*,\s*/).forEach(function (no) { const d = daire + ' ' + no; if (r.dosyalar.indexOf(d) === -1 && r.dosyalar.length < 12) r.dosyalar.push(d); });
    }
    return r;
  }

  /* Haciz tarihleri sorgusunun tek satırlık özeti */
  function hacizOzeti(r) {
    if (!r) return '';
    const p = [];
    if (r.arac) p.push('Araç: ' + r.arac);
    if (r.tasinmaz) p.push('Taşınmaz: ' + r.tasinmaz);
    if (r.bankaIhbarname) p.push('Banka 89/1: ' + r.bankaIhbarname);
    if (r.bankaYazi) p.push('Banka haciz yazısı: ' + r.bankaYazi);
    if (r.maas) p.push('Maaş: ' + r.maas);
    if (r.dosyaAlacagi) p.push('Dosya alacağı: ' + r.dosyaAlacagi);
    if (r.diger891) p.push('Banka dışı 89/1: ' + r.diger891);
    return p.length ? p.join('; ') : 'Dosyada haciz evrakı görünmüyor';
  }

  /*
   * Borçluları, takibi kesinleşen borçlu listesiyle eşler. Önce kimlikle (kisiKurumId), sonra adla; eşleşmeyenler
   * sayıdan anlaşılıyorsa (listede kalan kayıt hiç yoksa ya da kalan borçlu sayısı kadarsa) öyle belirlenir, yoksa
   * kesin alanı null kalır (borçlu bazında sorulur). liste null ise (alınamadı) hepsi null döner.
   */
  function kesinlesmeCoz(borclular, liste) {
    const satirlar = (borclular || []).map(function (b) { return { ad: metin(b && b.taraf).replace(/\s+-\s+\d+$/, ''), kesin: null, tarih: '' }; });
    if (!Array.isArray(liste)) return satirlar;
    const l = liste.filter(function (x) { return x && typeof x === 'object'; });
    const kimlik = function (x) {
      return [x.kisiKurumId, x.guncelKisiKurumId, x.ilkKisiKurumId, (x.kisiKurumBilgileriDVO || {}).kisiKurumId, (x.dosyaKisiDVO || {}).kisiKurumId]
        .filter(function (k) { return k !== undefined && k !== null && k !== ''; }).map(String);
    };
    const adi = function (x) { const k = (x.kisiKurumBilgileriDVO || {}).kisiTumDVO || x.kisiTumDVO || {}; return metin(x.tarafAdi) || metin(metin(k.adi) + ' ' + metin(k.soyadi)); };
    const tarihi = function (x) {
      const k = Object.keys(x).filter(function (a) { return /kesinle.*tar/i.test(a); })[0];
      return k ? tarihYaz(x[k]) : '';
    };
    const kullanildi = l.map(function () { return false; });
    const esle = function (s, i) { kullanildi[i] = true; s.kesin = true; s.tarih = tarihi(l[i]); };
    satirlar.forEach(function (s, n) {
      const kk = borclular[n] && borclular[n].kisiKurumId;
      if (kk === undefined || kk === null || kk === '') return;
      const i = l.findIndex(function (x, j) { return !kullanildi[j] && kimlik(x).indexOf(String(kk)) !== -1; });
      if (i !== -1) esle(s, i);
    });
    satirlar.forEach(function (s) {
      if (s.kesin || !s.ad) return;
      const i = l.findIndex(function (x, j) { return !kullanildi[j] && adi(x) && adEslesir(adi(x), s.ad); });
      if (i !== -1) esle(s, i);
    });
    const kalanKayit = kullanildi.filter(function (k) { return !k; }).length;
    const kalanBorclu = satirlar.filter(function (s) { return s.kesin === null; });
    if (!kalanKayit) kalanBorclu.forEach(function (s) { s.kesin = false; });
    else if (kalanKayit >= kalanBorclu.length) kalanBorclu.forEach(function (s) { s.kesin = true; s.sayidan = true; });
    return satirlar;
  }
  function kesinlesmeDurumu(satirlar) {
    const n = (satirlar || []).length;
    const kesin = (satirlar || []).filter(function (s) { return s.kesin === true; }).length;
    const belirsiz = (satirlar || []).filter(function (s) { return s.kesin === null; }).length;
    if (!n) return { kod: 'belirsiz', metin: KESINLESME_DURUM.belirsiz + ': dosyada borçlu görünmüyor', kesin: 0, toplam: 0 };
    if (belirsiz) return { kod: 'belirsiz', metin: KESINLESME_DURUM.belirsiz + (n > 1 ? ' (' + n + ' borçludan ' + belirsiz + ' tanesi öğrenilemedi)' : ''), kesin: kesin, toplam: n };
    if (kesin === n) return { kod: 'kesin', metin: KESINLESME_DURUM.kesin, kesin: kesin, toplam: n };
    if (!kesin) return { kod: 'degil', metin: KESINLESME_DURUM.degil, kesin: 0, toplam: n };
    return { kod: 'kismen', metin: KESINLESME_DURUM.kismen + ' (' + n + ' borçludan ' + kesin + ')', kesin: kesin, toplam: n };
  }
  /* Kesinleşmemiş dosyada nedenini gösterebilecek evraklar (adından): itiraz, yetkisizlik, durdurma, kesinleştirme */
  function kesinlesmeEvraklari(ham) {
    const GRUP = [['İtiraz evrakı', /İTİRAZ/], ['Yetkisizlik evrakı', /YETKİSİZLİK/], ['Durdurma evrakı', /DURDUR/], ['Kesinleştirme evrakı', /KESİNLEŞ/]];
    const bulunan = GRUP.map(function () { return []; });
    (ham || []).forEach(function (e) {
      if (!e) return;
      const s = evrakSade(e), T = buyuk(s.tur);
      GRUP.some(function (g, i) { if (!g[1].test(T)) return false; bulunan[i].push(s); return true; });
    });
    return GRUP.map(function (g, i) {
      const l = bulunan[i].sort(function (x, y) { return (y.gun || 0) - (x.gun || 0); });
      return l.length ? g[0] + ': ' + l.slice(0, 3).map(function (s) { return metin(s.tarih + ' ' + s.tur); }).join('; ') + (l.length > 3 ? ' (+' + (l.length - 3) + ')' : '') : '';
    }).filter(Boolean).join('. ');
  }

  /* İç içe yanıtta, verilen alanlardan birini taşıyan nesneleri bulur (dizi içindeyse hepsini, tek nesneyse onu) */
  function kayitlariBul(v, alanlar, d) {
    d = d || 0;
    if (!v || typeof v !== 'object' || d > 5) return null;
    const tasir = function (o) { return !!o && typeof o === 'object' && !Array.isArray(o) && alanlar.some(function (a) { return Object.prototype.hasOwnProperty.call(o, a); }); };
    if (Array.isArray(v)) {
      if (v.some(tasir)) return v.filter(tasir);
      for (let i = 0; i < Math.min(v.length, 5); i++) { const r = kayitlariBul(v[i], alanlar, d + 1); if (r) return r; }
      return null;
    }
    if (tasir(v)) return [v];
    const anahtarlar = Object.keys(v);
    for (let i = 0; i < anahtarlar.length; i++) { const r = kayitlariBul(v[anahtarlar[i]], alanlar, d + 1); if (r) return r; }
    return null;
  }
  /* Yanıtın ilk düzeylerindeki kısa metinlerde "kayıt yok" bildirimi var mı (hata işareti olmadan da gelebilir) */
  function yokBildirimi(veri) {
    let bulundu = false;
    (function gez(o, d) {
      if (bulundu || o === null || o === undefined || d > 3) return;
      if (typeof o === 'string') { if (o.length <= 200 && YOK_KALIBI.test(buyuk(o))) bulundu = true; return; }
      if (typeof o !== 'object') return;
      (Array.isArray(o) ? o.slice(0, 5) : Object.keys(o).map(function (k) { return o[k]; })).forEach(function (x) { gez(x, d + 1); });
    })(veri, 0);
    return bulundu;
  }

  /*
   * Firma sorgusu (yalnız gerçek kişi borçlu). Portal satırları sorguSonucDVO.data.liste içinde gösterir; alanlar
   * firmaUnvani, aktifPasif, ortaklikTuru, tur, merkezSube, mersisNo. Aynı firmanın birden çok satırı (ortak ve müdür
   * gibi) tek firmada toplanır. Tanınmayan yanıtta null döner.
   */
  function firmaCoz(veri) {
    const s = veri && veri.sorguSonucDVO;
    const bilinen = s && typeof s === 'object' && s.data && Array.isArray(s.data.liste) ? s.data.liste : null;
    const kayitlar = (bilinen ? bilinen.filter(function (x) { return x && typeof x === 'object'; }) : kayitlariBul(veri, ['firmaUnvani'])) || [];
    if (!kayitlar.length) return bilinen || yokBildirimi(veri) ? { deger: 'yok', ozet: YOK_OZETI.firma } : null;
    const firmalar = [];
    kayitlar.forEach(function (x) {
      const unvan = metin(x.firmaUnvani);
      const anahtar = metin(x.mersisNo) || adAnahtari(unvan);
      if (!anahtar) return;
      let f = firmalar.filter(function (a) { return a.anahtar === anahtar; })[0];
      if (!f) { f = { anahtar: anahtar, unvan: unvan, roller: [], aktif: false, sube: false }; firmalar.push(f); }
      if (!f.unvan) f.unvan = unvan;
      [x.ortaklikTuru, x.tur].forEach(function (r) { r = metin(r); if (r && f.roller.indexOf(r) === -1) f.roller.push(r); });
      const ap = buyuk(x.aktifPasif);
      if (!(/^(P|PASİF|PASIF|0|FALSE|HAYIR)$/.test(ap) || x.aktifPasif === false || x.aktifPasif === 0)) f.aktif = true;
      if (/ŞUBE/.test(buyuk(x.merkezSube))) f.sube = true;
    });
    if (!firmalar.length) return null;
    const yaz = function (f) { const ek = f.roller.concat(f.sube ? ['şube'] : []); return (f.unvan || 'Unvanı okunamayan firma') + (ek.length ? ' (' + ek.join(', ') + ')' : ''); };
    const aktif = firmalar.filter(function (f) { return f.aktif; }), pasif = firmalar.filter(function (f) { return !f.aktif; });
    if (!aktif.length) return { deger: 'yok', ozet: 'PASİF FİRMA KAYDI: ' + pasif.slice(0, 5).map(yaz).join(' / ') + (pasif.length > 5 ? ' / +' + (pasif.length - 5) + ' firma daha' : ''), ek: { aktif: 0, pasif: pasif.length } };
    return { deger: 'var', ozet: aktif.slice(0, 8).map(yaz).join(' / ') + (aktif.length > 8 ? ' / +' + (aktif.length - 8) + ' firma daha' : '') + (pasif.length ? ' / ayrıca ' + pasif.length + ' pasif firma kaydı' : ''),
      ek: { aktif: aktif.length, pasif: pasif.length } };
  }

  /*
   * İcra Dosyası sorgusu: borçlunun ALACAKLI olduğu icra dosyaları. Portal sorguSonucDVO'yu dizi ya da tek nesne olarak
   * okur; alanlar birimAdi, dosyaNo, dosyaTurKoduAciklama, dosyaDurumuAciklama, dosyaAcilisTarihiStr,
   * dosyaKapanisTarihiStr. Açık dosyalar önde, yeniden eskiye. Tanınmayan yanıtta null döner.
   */
  function alacakliCoz(veri) {
    const s = veri && veri.sorguSonucDVO;
    const dosyaMi = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x) && (x.dosyaNo !== undefined || x.birimAdi !== undefined); };
    const kayitlar = (Array.isArray(s) ? s.filter(dosyaMi) : dosyaMi(s) ? [s] : kayitlariBul(veri, ['dosyaDurumuAciklama', 'dosyaAcilisTarihiStr', 'dosyaTurKoduAciklama'])) || [];
    if (!kayitlar.length) return Array.isArray(s) || yokBildirimi(veri) ? { deger: 'yok', ozet: YOK_OZETI.alacakli } : null;
    const l = kayitlar.map(function (x) {
      const r = { birim: metin(x.birimAdi), no: metin(x.dosyaNo), tur: metin(x.dosyaTurKoduAciklama) || metin(x.takipTurAciklamasi), durum: metin(x.dosyaDurumuAciklama), acilis: tarihYaz(x.dosyaAcilisTarihiStr), kapanis: tarihYaz(x.dosyaKapanisTarihiStr) };
      r.acik = r.durum ? /AÇIK|DERDEST/.test(buyuk(r.durum)) : !r.kapanis;
      return r;
    });
    l.sort(function (a, b) { return (b.acik ? 1 : 0) - (a.acik ? 1 : 0) || tarihSayisi(b.acilis) - tarihSayisi(a.acilis); });
    const acik = l.filter(function (r) { return r.acik; }).length;
    const yaz = function (r) { const ek = [r.durum || (r.acik ? 'Açık' : 'Kapalı'), r.acilis ? 'açılış ' + r.acilis : ''].filter(Boolean).join(', '); return metin(r.birim + ' ' + r.no) + (ek ? ' (' + ek + ')' : ''); };
    return { deger: 'var', ozet: l.length + ' dosya (' + acik + ' açık): ' + l.slice(0, 12).map(yaz).join(' / ') + (l.length > 12 ? ' / +' + (l.length - 12) + ' dosya daha' : '') + (l.length >= 100 ? ' (ilk 100 dosya; devamı olabilir)' : ''),
      ek: { toplam: l.length, acik: acik } };
  }

  /*
   * SGK kamu çalışanı sorgusu. Portalın gösterdiği alanlar: kurum, kurumIl, kurumIlce, unvan, iseBaslamaTarihi,
   * durumKapsami, durumAciklamasi. Tanınmayan ya da alanları boş gelen yanıtta null döner ("yok" denmez).
   */
  function kamuCoz(veri) {
    const kayitlar = (kayitlariBul(veri, ['iseBaslamaTarihi', 'kurumIl', 'kurumIlce', 'durumKapsami']) || []).filter(function (x) { return metin(x.kurum) || metin(x.unvan); });
    if (!kayitlar.length) return yokBildirimi(veri) ? { deger: 'yok', ozet: YOK_OZETI.kamu } : null;
    return { deger: 'var', ozet: kayitlar.slice(0, 3).map(function (x) {
      const yer = [metin(x.kurumIl), metin(x.kurumIlce)].filter(Boolean).join('/');
      const tarih = tarihYaz(x.iseBaslamaTarihi), durum = [metin(x.durumKapsami), metin(x.durumAciklamasi)].filter(Boolean).join(', ');
      return 'Kamu: ' + (metin(x.kurum) || 'kurum adı yok') + (yer ? ' (' + yer + ')' : '') + (metin(x.unvan) ? ', ' + metin(x.unvan) : '') + (tarih ? ', işe başlama ' + tarih : '') + (durum ? ', durum: ' + durum : '');
    }).join(' / ') };
  }

  /* Var olan araç, tapu ve SGK sorgularının yanıtındaki ayrıntı (ek istek atmadan); ana Excel'deki yazılışa yakın */
  function aracAyrintisi(a) {
    const p = (a && Array.isArray(a.aracList) ? a.aracList : []).map(function (x) {
      if (!x || typeof x !== 'object') return '';
      return [metin(metin(x.plaka) + ' ' + metin(x.cins)), [x.model, x.marka, x.ticariAd].map(metin).filter(Boolean).join(' ')].filter(Boolean).join(', ');
    }).filter(Boolean);
    return p.slice(0, 10).join(' / ') + (p.length > 10 ? ' / +' + (p.length - 10) + ' araç daha' : '');
  }
  function tapuAyrintisi(s) {
    const p = (Array.isArray(s) ? s : []).map(function (x) {
      const t = x && x.tasinmazDVO;
      if (!t || typeof t !== 'object') return '';
      const yaz = function (v) { return typeof v === 'string' || typeof v === 'number' ? metin(v) : ''; };
      const ap = [yaz(t.ada) ? 'ada ' + yaz(t.ada) : '', yaz(t.parsel) ? 'parsel ' + yaz(t.parsel) : ''].filter(Boolean).join(' ');
      return [[yaz(t.il), yaz(t.ilce)].filter(Boolean).join('/'), yaz(t.mahalle), ap, yaz(t.nitelik)].filter(Boolean).join(', ');
    }).filter(Boolean);
    return p.slice(0, 10).join(' / ') + (p.length > 10 ? ' / +' + (p.length - 10) + ' taşınmaz daha' : '');
  }
  function sgkAyrintisi(veri) {
    const k = kayitlariBul(veri, ['isyeriUnvan', 'isyeriAdresi', 'isyeriSicilNo']) || [];
    return k.slice(0, 3).map(function (x) {
      const ad = metin(metin(x.isyeriUnvan) + ' ' + metin(x.isyeriAdresi));
      if (!ad) return '';
      const giris = tarihYaz(x.sonIseGirisTarihi), cikis = tarihYaz(x.istenCikisTarihi);
      const ek = [metin(x.vergiNo) ? 'VKN ' + metin(x.vergiNo) : '', metin(x.araciTuru), giris ? 'işe giriş ' + giris : '', cikis ? 'işten çıkış ' + cikis : ''].filter(Boolean);
      return 'SGK: ' + ad + (ek.length ? ' (' + ek.join(', ') + ')' : '');
    }).filter(Boolean).join(' / ');
  }

  /* SGK bildirim dönemi ("2026/9", "202609", "09/2026", "01.09.2026", tarih nesnesi) -> { yil, ay }; okunamazsa null */
  function donemCoz(v) {
    const t = v && typeof v === 'object' ? tarihYaz(v) : metin(v);
    let m = t.match(/^((?:19|20)\d{2})\D?(0?[1-9]|1[0-2])(?!\d)/);
    if (m) return { yil: +m[1], ay: +m[2] };
    m = t.match(/(?:^|\D)(0?[1-9]|1[0-2])\D((?:19|20)\d{2})(?!\d)/);
    return m ? { yil: +m[2], ay: +m[1] } : null;
  }
  /*
   * SGK (SSK çalışan) yanıtındaki işyeri kayıtları, ana Excel'in maaş sütunu için (0.12.0). Alan adları portalın ekran
   * kodundan: isyeriUnvan, isyeriAdresi, isyeriSicilNo, vergiNo, donem, sonIseGirisTarihi, istenCikisTarihi, asilIsveren...
   * Kaydın içinde olmayan alan, onu saran nesneden alınır. Portal maaş tutarı göstermiyor; yanıtta ücret / kazanç adlı
   * bir alan gelirse yine de okunur. Kayıt yoksa boş dizi.
   */
  const SGK_ALANLARI = ['isyeriUnvan', 'isyeriAdresi', 'isyeriSicilNo', 'vergiNo', 'donem', 'sonIseGirisTarihi', 'istenCikisTarihi', 'asilIsverenUnvan', 'asilIsverenVergiNo', 'aktif'];
  const SGK_KAYIT_ALANLARI = ['isyeriUnvan', 'isyeriAdresi', 'isyeriSicilNo', 'donem', 'sonIseGirisTarihi', 'istenCikisTarihi', 'asilIsverenUnvan'];
  function sgkMaasKayitlari(veri) {
    const dolu = function (v) { return v !== null && v !== undefined && metin(typeof v === 'object' ? tarihYaz(v) : v) !== ''; };
    const UCRET = /ucret|kazanc|maas/i;
    const gez = function (o, ust, d) {
      if (!o || typeof o !== 'object' || d > 6) return [];
      if (Array.isArray(o)) return o.reduce(function (l, x) { return l.concat(gez(x, ust, d + 1)); }, []);
      const ben = Object.assign({}, ust);
      let kayitMi = false, alt = [];
      Object.keys(o).forEach(function (k) {
        if (SGK_ALANLARI.indexOf(k) !== -1) { if (dolu(o[k])) { ben[k] = o[k]; if (SGK_KAYIT_ALANLARI.indexOf(k) !== -1) kayitMi = true; } }
        else if (UCRET.test(k) && (typeof o[k] === 'number' || (typeof o[k] === 'string' && /\d/.test(o[k])))) ben.__ucret = o[k];
      });
      Object.keys(o).forEach(function (k) { if (SGK_ALANLARI.indexOf(k) === -1) alt = alt.concat(gez(o[k], ben, d + 1)); });
      return alt.length ? alt : kayitMi ? [ben] : [];
    };
    return gez(veri, {}, 0).slice(0, 20).map(function (x) {
      const r = { isveren: metin(x.isyeriUnvan), adres: metin(x.isyeriAdresi), vkn: metin(x.vergiNo), sicil: metin(x.isyeriSicilNo), donem: donemCoz(x.donem), giris: tarihYaz(x.sonIseGirisTarihi), cikis: tarihYaz(x.istenCikisTarihi),
        asil: metin(x.asilIsverenUnvan), asilVkn: metin(x.asilIsverenVergiNo), ucret: typeof x.__ucret === 'number' ? para(x.__ucret) + ' TL' : metin(x.__ucret) };
      if (typeof x.aktif === 'boolean') r.aktif = x.aktif;
      return r;
    });
  }

  /* Yanıtın yalnız biçimini çıkarır: alan adları ve türler, hiçbir değer yok */
  function sekil(v, d) {
    d = d || 0;
    if (v === null) return 'boş';
    if (Array.isArray(v)) return v.length ? ['dizi(' + v.length + ')', d < 4 ? sekil(v[0], d + 1) : '...'] : 'dizi(0)';
    if (typeof v === 'object') {
      if (d >= 4) return '{...}';
      const o = {};
      Object.keys(v).slice(0, 60).forEach(function (k) { o[k] = sekil(v[k], d + 1); });
      return o;
    }
    return typeof v === 'string' ? 'metin' : typeof v;
  }

  /*
   * Aracın açıldığı yer (0.13.0). UYAP'ın kendi adresinde (avukat.uyap.gov.tr) uçlar kök yoldadır, İmza Pro'nun denetim
   * başlıkları gönderilmez ve PTT barkod sorgusu yoktur (o uç İmza Pro'nundur; portalın kendi kodunda karşılığı yok).
   * Portalın giriş sayfasının yolu "/giris" ile başlar; orada oturum yoktur.
   */
  function ortam(konum) {
    konum = konum || {};
    /* Sonu noktalı yazılmış alan adı ("avukat.uyap.gov.tr.") da aynı sitedir */
    const uyap = /(^|\.)uyap\.gov\.tr$/.test(String(konum.hostname || '').toLowerCase().replace(/\.$/, ''));
    return {
      uyap: uyap, ptt: !uyap,
      girisSayfasi: uyap && /^\/giris(?:[\/?#]|$)/.test(String(konum.pathname || '')),
      ad: uyap ? 'UYAP Avukat Portal (doğrudan)' : 'UYAP Avukat Portal (İmza Pro üzerinden)'
    };
  }

  /*
   * Tebligattan sonraki 60 gün içinde dosyaya giren kâğıt tebliğ mazbataları (maaş haczi planındaki "mazbata" sınıfı;
   * e-tebliğ mazbatası ayrı sınıftır). Taranmış resim oldukları için sonuçları okunamaz; sayıları ve ilk dört tarihleri
   * not edilir. Tebligat durumu ve maaş haczi tebligatı sorguları aynı sayımı ve aynı cümleyi kullanır.
   */
  function sonrakiMazbatalar(mazbatalar, tebligatGunu) {
    if (tebligatGunu === null || tebligatGunu === undefined) return [];
    return (mazbatalar || []).filter(function (m) { return m.gun >= tebligatGunu && m.gun <= tebligatGunu + 60; });
  }
  function mazbataCumlesi(maz) {
    return 'Dosyada tebligattan sonra tarihli ' + maz.length + ' tebliğ mazbatası var (' + maz.slice(0, 4).map(function (m) { return m.tarih; }).join(', ') + '); taranmış resim olduğu için hangisinin bu tebligata ait olduğu okunamaz';
  }

  function gercek(o) {
    o = o || {};
    const getir = o.fetch || (typeof fetch !== 'undefined' ? fetch.bind(kok) : null);
    const konum = o.konum || (typeof location !== 'undefined' ? location : { hostname: '', host: '' });
    const simdi = o.simdi || function () { return Date.now(); };
    const bekle = o.bekle || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const uyapMi = ortam(konum).uyap;
    let bulunanOnek = o.taban || null;
    /*
     * İmza Pro portalı kendi adresi altında bir önekle çağırır (örneğin /sunucu-adı/uc.ajx).
     * Önek, portalın kendi isteklerinden okunur; böylece İmza Pro hangi adresten açılırsa açılsın çalışır.
     */
    function yolOneki() {
      if (uyapMi) return '/';
      if (bulunanOnek) return bulunanOnek;
      try {
        const pencereler = [];
        kok.document.querySelectorAll('iframe').forEach(function (f) { try { if (f.contentWindow) pencereler.push(f.contentWindow); } catch (e) { /* başka kökenli çerçeve */ } });
        pencereler.push(kok);
        for (let p = 0; p < pencereler.length; p++) {
          const g = pencereler[p].performance.getEntriesByType('resource');
          for (let i = g.length - 1; i >= 0; i--) {
            const ad = String(g[i].name);
            if (/ptt_barkod/.test(ad)) continue;
            const m = ad.match(/^(https?:\/\/[^\/]+)(\/(?:[^\/?#]+\/)*)[A-Za-z0-9_]+\.(?:ajx|uyap)(?:[?#]|$)/);
            if (m && m[1] === kok.location.origin) { bulunanOnek = m[2]; return bulunanOnek; }
          }
        }
      } catch (e) { /* sayfa dışı ortam */ }
      return '/' + konum.host + '/';
    }
    let aralik = 8000, sonIstek = 0, birimler = null, istekSay = 0, avansTaniSayisi = 0, tahRedTaniSayisi = 0, tahRedTanindi = false, maasCevapTaniSayisi = 0, taramaTaniSayisi = 0;
    /*
     * Tarama okuyucu (ocr.js). o.ocr verilirse o kullanılır (testlerde sahte okuyucu; null verilirse okuyucu yok sayılır).
     * İşlev: (bayt, { enCokSayfa }) -> Promise<{ sayfaSayisi, sayfalar: [{ metin, guven, aci, sayilar }] }>
     */
    const ocrAl = function () {
      if (o.ocr !== undefined) return o.ocr || null;
      const u = kok.UspOcr;
      return u && typeof u.oku === 'function' && (!u.varMi || u.varMi()) ? function (bayt, s) { return u.oku(bayt, s); } : null;
    };
    const bicimHatasi = function (mesaj, bicim, boyut) { const h = new Error(mesaj); h.bicim = bicim || ''; h.boyut = boyut || 0; return h; };
    const kesif = [];
    const evrakOnbellek = new Map();
    /*
     * Üzerinde çalışılan dosyanın kalan ücretsiz hakkı: { dosyaId, kalan, kesin }. "kesin" sayaçtan az önce okunduğunu
     * gösterir; haktan düşen bir sorgu (araç, tapu, banka, safahat) yapılınca kalan bir azaltılır ve alt sınır olur
     * ("kayıt yok" sonucu haktan düşmediği için gerçek değer daha yüksek olabilir). hakOlcum: ölçülen düşüşler.
     */
    let hakBilgi = null;
    const hakOlcum = {}, bicimYazildi = {};
    /*
     * PDF metnini portalın kendi PDF okuyucusu çıkarır. Eklenti sayfadan yalıtık
     * çalıştığı için istek, sayfa bağlamındaki küçük köprüye (kopru.js) iletilir.
     */
    const pdfMetni = o.pdfMetni || function (bayt) {
      return new Promise(function (coz, red) {
        const id = 'usp' + Math.random().toString(36).slice(2);
        const zaman = setTimeout(function () { kok.removeEventListener('message', dinle); red(new Error('PDF okuyucu yanıt vermedi')); }, 25000);
        function dinle(e) {
          const v = e.data;
          if (!v || v.tip !== 'usp-pdf-metin-yanit' || v.id !== id) return;
          clearTimeout(zaman); kok.removeEventListener('message', dinle);
          if (v.hata) red(new Error(v.hata)); else coz(v.sayfalar);
        }
        kok.addEventListener('message', dinle);
        kok.postMessage({ tip: 'usp-pdf-metin', id: id, veri: bayt }, location.origin);
      });
    };

    function basliklar(b) {
      const h = { 'Accept': 'application/json, text/plain, */*', 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache', 'Expires': '0' };
      if (uyapMi) return h;
      b = b || {};
      const k = function (v) { return encodeURIComponent(v === undefined || v === null || v === '' ? 'undefined' : v); };
      h['X-Dosya-No'] = k(b.dosyaNo); h['X-Birim-Turu2'] = k(b.birimTuru2); h['X-Birim-Id'] = k(b.birimId);
      h['X-Birim-Adi'] = k(b.birimAdi); h['X-Borclu'] = k(b.borclu); h['X-Dosya-Durum'] = k(b.dosyaDurum);
      return h;
    }

    /* Her istek bir öncekinden en az "aralik" kadar sonra gider */
    async function cagri(url, secenek) {
      istekSay++;
      const gecen = simdi() - sonIstek;
      if (sonIstek && gecen < aralik) await bekle(aralik - gecen);
      sonIstek = simdi();
      let yanit;
      try { yanit = await getir(url, secenek); } catch (e) { throw new Error('Bağlantı kurulamadı'); }
      if (yanit.status === 429 || yanit.status === 403) throw { kod: 'KISIT' };
      if (yanit.status === 401) throw { kod: 'OTURUM' };
      return yanit;
    }

    async function istek(uc, govde, baglam) {
      for (let deneme = 0; ; deneme++) {
        try { return await tekIstek(uc, govde, baglam); }
        catch (hata) {
          /* Hesap başka bir sorguyla meşgulse kısa süre bekleyip yeniden dener; sürerse durur */
          if (!hata || hata.kod !== 'MESGUL' || deneme >= MESGUL_DENEME) throw hata;
          await bekle(MESGUL_BEKLEME_MS);
        }
      }
    }

    async function tekIstek(uc, govde, baglam) {
      const yanit = await cagri(yolOneki() + uc, { method: 'POST', credentials: 'include', headers: basliklar(baglam), body: JSON.stringify(govde || {}) });
      let ham;
      try { ham = await yanit.text(); } catch (e) { throw new Error('Bağlantı kurulamadı'); }
      let veri;
      try { veri = JSON.parse(ham); } catch (e) {
        /* Oturum kapanınca UYAP JSON yerine <root><error>nosessionobject</error></root> döndürür */
        if (/nosessionobject/i.test(ham) || /<html|<!doctype/i.test(ham.slice(0, 400))) throw { kod: 'OTURUM' };
        throw new Error('UYAP anlaşılır yanıt vermedi (durum ' + yanit.status + ')');
      }
      const kod = veri && !Array.isArray(veri) && veri.errorCode;
      if (kod) {
        if (CAPTCHA_KODLARI.indexOf(kod) !== -1) throw { kod: 'CAPTCHA' };
        if (kod === MESGUL_KODU) throw { kod: 'MESGUL' };
        if (OTURUM_KODLARI.indexOf(kod) !== -1) throw { kod: 'OTURUM' };
        throw new Error(metin(veri.error || veri.message || 'UYAP hata döndürdü') + ' (' + kod + ')');
      }
      if (!yanit.ok) throw new Error('UYAP hata durumu döndürdü (' + yanit.status + ')');
      return veri;
    }

    function tani(kalem, veri) {
      if (kesif.length >= 60) kesif.shift();
      kesif.push({ kalem: kalem, sekil: sekil(veri) });
    }

    async function birimBul(daire) {
      if (!birimler) {
        const l = await istek(UCLAR.birimler, { yargiTuru: ICRA.yargiTuru, yargiBirimi: ICRA.birimTuru2, dosyaKapaliMi: false });
        if (!Array.isArray(l)) throw new Error('İcra dairesi listesi alınamadı');
        birimler = l.filter(function (b) { return b && b.birimId; }).map(function (b) { return { ad: metin(b.birimAdi), duz: daireDuzelt(b.birimAdi), birimId: String(b.birimId) }; });
      }
      const aranan = daireDuzelt(daire);
      if (!aranan) return null;
      const tam = birimler.filter(function (b) { return b.duz === aranan; });
      if (tam.length === 1) return tam[0];
      /* "İstanbul 1." hem "İstanbul 1. İcra" hem "İstanbul 1. İflas" dairesine uyar: önce icra dairesi */
      const icra = birimler.filter(function (b) { return b.duz === aranan + ' İCRA'; });
      if (icra.length === 1) return icra[0];
      /* "İstanbul 26." gibi kısaltılmış ad: bu sözcüklerle başlayan tek daire */
      const onEk = birimler.filter(function (b) { return b.duz.indexOf(aranan + ' ') === 0; });
      if (onEk.length === 1) return onEk[0];
      if (onEk.length > 1) return null;
      /* "Adana 1. Genel İcra" ile "Adana 1. İcra" gibi ad farkları: sözcükleri sırasıyla içeren tek daire */
      const sozcukler = aranan.split(' ');
      const yakin = birimler.filter(function (b) {
        let i = 0;
        b.duz.split(' ').forEach(function (s) { if (s === sozcukler[i]) i++; });
        return i === sozcukler.length;
      });
      return yakin.length === 1 ? yakin[0] : null;
    }

    /* Dosyanın bugünkü kalan ücretsiz sorgu hakkı (UYAP'ın kendi sayacı); alınamazsa motor kendi sayar */
    async function hakSayaciOku(dosya) {
      dosya.hakOkundu = true;
      try {
        const b = await istek(UCLAR.bakiye, { dosyaId: dosya.dosyaId }, dosya);
        if (b && typeof b.sorguKalanIslemSayisi === 'number') { dosya.kalanHak = b.sorguKalanIslemSayisi; hakBilgi = { dosyaId: dosya.dosyaId, kalan: b.sorguKalanIslemSayisi, kesin: true, an: simdi() }; }
        else tani('bakiye', b);
      } catch (e) {
        if (e && e.kod) throw e;
      }
      return dosya.kalanHak;
    }

    /*
     * secenek.hakOku === false ise hak sayacı okunmaz: haktan düşen sorgu (araç, tapu, banka, safahat) istenmemiş listede
     * sayaç gereksiz bir istektir. Sonradan öyle bir sorgu istenirse motor sayacı hakOku ile okur.
     */
    async function dosyaBul(is, secenek) {
      const m = metin(is.dosyaNo).match(/^(\d{4})\/(\d+)$/);
      if (!m) throw { kod: 'ATLA', message: 'Dosya numarası yıl/sıra biçiminde değil (okunan: "' + metin(is.dosyaNo).slice(0, 40) + '")' };
      const birim = await birimBul(is.daire);
      if (!birim) throw { kod: 'ATLA', message: 'İcra dairesi, avukatın UYAP\'taki daire listesinde bulunamadı ya da adı birden çok daireye uyuyor' };
      const baglam = { dosyaNo: m[0], birimTuru2: ICRA.birimTuru2, birimId: birim.birimId, birimAdi: birim.ad, dosyaDurum: 'Açık' };
      /* dosyaDurumKod: 0 açık, 1 kapalı dosyalar (portaldaki "Dosya Durumu" anahtarı) */
      const ara = async function (durumKod) {
        const r = await istek(UCLAR.ara, { dosyaDurumKod: durumKod, pageSize: 500, pageNumber: 1, dosyaYil: m[1], dosyaSira: m[2], birimId: birim.birimId, birimTuru2: ICRA.birimTuru2, birimTuru3: ICRA.birimTuru3 }, baglam);
        const liste = Array.isArray(r) && Array.isArray(r[0]) ? r[0] : [];
        const u = liste.filter(function (d) { return d && metin(d.dosyaNo) === m[0]; });
        return u.length > 1 ? u.filter(function (d) { return d.dosyaTurKod === ICRA.icraDosyasiTurKod; }) : u;
      };
      let uyan = await ara(0), kapaliMi = false;
      if (!uyan.length) {
        /* Açıklarda yoksa kapanmış olabilir: kapalıysa sorgu yapılmaz, UYAP'taki durumu bildirilir */
        const kapali = await ara(1);
        if (!kapali.length) return null;
        /* Avans iadesi çoğu kez dosya kapanırken istenir: o sorgu kapalı dosyada da yapılır (öteki sorgular yapılmaz) */
        if ((is.kalemler || []).indexOf('avans') === -1) throw { kod: 'KAPALI', message: metin(kapali[0].dosyaDurum) || 'Kapalı' };
        uyan = kapali; kapaliMi = true;
      }
      if (uyan.length > 1) throw { kod: 'ATLA', message: 'Aynı numarayla birden çok dosya çıktı; elle bakılmalı' };
      const d = uyan[0];
      const dosya = { dosyaId: d.dosyaId, dosyaNo: m[0], birimId: birim.birimId, birimAdi: birim.ad, birimTuru2: metin(d.birimTuru2) || ICRA.birimTuru2, dosyaDurum: metin(d.dosyaDurum) || (kapaliMi ? 'Kapalı' : 'Açık'), dosyaTurKod: d.dosyaTurKod };
      /* Takip açılış tarihi arama sonucundadır ({ date: { year, month, day } }); kesinleşme sorgusu ve ana Excel sayfası kullanır */
      const acilis = tarihYaz(d.dosyaAcilisTarihi);
      if (acilis) dosya.acilisTarihi = acilis;
      if (kapaliMi) { dosya.kapali = true; return dosya; }
      if (!secenek || secenek.hakOku !== false) await hakSayaciOku(dosya);
      return dosya;
    }

    async function borclulariAl(dosya) {
      if (dosya.borclular) return dosya.borclular;
      const l = await istek(UCLAR.borclular, { dosyaId: dosya.dosyaId }, dosya);
      if (!Array.isArray(l)) throw new Error('Borçlu listesi alınamadı');
      dosya.borclular = l.map(function (t) {
        const kisi = t.turu === 0 || (!t.kurumDVO && !!t.kisiTumDVO);
        if (!kisi) { const ku = t.kurumDVO || {}; return { kisiKurumId: t.kisiKurumId, kurum: true, taraf: metin(ku.kurumAdi) + (ku.vergiNo ? ' - ' + ku.vergiNo : '') }; }
        const k = t.kisiTumDVO || {};
        return { kisiKurumId: t.kisiKurumId, kurum: false, taraf: metin(metin(k.adi) + ' ' + metin(k.soyadi)) + (k.tcKimlikNo ? ' - ' + k.tcKimlikNo : '') };
      });
      return dosya.borclular;
    }

    function safahatOzeti(veri) {
      const l = Array.isArray(veri) ? veri : (veri && Array.isArray(veri.safahatlar) ? veri.safahatlar : null);
      if (!l) { tani('safahat', veri); return { deger: 'bilinmiyor', ozet: '' }; }
      const tebligat = l.filter(function (r) { return /TEBLİĞ|TEBLİGAT/.test(buyuk(r.safahatTuruAciklama) + ' ' + buyuk(r.aciklama)); });
      if (!tebligat.length) return { deger: 'bilinmiyor', ozet: 'Safahatta tebligat kaydı yok' };
      const gun = function (r) { const x = metin(r.safahatTarihiSTR).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/); return x ? +x[3] * 10000 + +x[2] * 100 + +x[1] : 0; };
      tebligat.sort(function (a, b) { return gun(b) - gun(a); });
      const r = tebligat[0];
      return { deger: 'bilinmiyor', ozet: metin(metin(r.safahatTarihiSTR) + ' ' + metin(r.safahatTuruAciklama) + (r.aciklama ? ': ' + metin(r.aciklama) : '')).slice(0, 300) };
    }

    /*
     * Dosyanın evrak listesi; en çok "enCok" sayfa okunur (verilmezse EN_COK_EVRAK_SAYFASI). Aynı dosya için daha çok
     * sayfa istenirse kaldığı sayfadan devam eder. Dönen dizinin "tamam" alanı listenin sonuna kadar okunup okunmadığını söyler.
     */
    async function evraklariAl(dosya, enCok) {
      enCok = enCok || EN_COK_EVRAK_SAYFASI;
      let k = evrakOnbellek.get(dosya.dosyaId);
      if (k && (k.bitti || k.sayfa >= enCok)) return k.hepsi;
      if (!k) k = { hepsi: [], sayfa: 0, bitti: false };
      for (let sayfa = k.sayfa + 1; sayfa <= enCok; sayfa++) {
        const v = await istek(UCLAR.evraklar, { dosyaId: dosya.dosyaId, pageNumber: sayfa }, dosya);
        const t = v && v.tumEvraklar;
        if (!t || typeof t !== 'object') { tani('evraklar', v); k.bitti = true; break; }
        Object.keys(t).forEach(function (g) { (Array.isArray(t[g]) ? t[g] : []).forEach(function (e) { k.hepsi.push(e); }); });
        k.sayfa = sayfa;
        if (!(Number(v.pageTotal) > sayfa)) { k.bitti = true; break; }
      }
      k.hepsi.tamam = k.bitti;
      evrakOnbellek.clear();
      evrakOnbellek.set(dosya.dosyaId, k);
      return k.hepsi;
    }

    async function belgeAl(dosya, evrak, baglam) {
      const h = basliklar(baglam);
      h['Content-Type'] = 'application/octet-stream';
      delete h['Accept'];
      const yanit = await cagri(yolOneki() + UCLAR.belge + '?evrakId=' + encodeURIComponent(evrak.evrakId) + '&dosyaId=' + encodeURIComponent(dosya.dosyaId), { method: 'GET', credentials: 'include', headers: h });
      let bayt;
      try { bayt = new Uint8Array(await yanit.arrayBuffer()); } catch (e) { throw new Error('Evrak indirilemedi'); }
      const bas = String.fromCharCode.apply(null, bayt.subarray(0, 60));
      if (/nosessionobject/i.test(bas)) throw { kod: 'OTURUM' };
      if (bas.indexOf('%PDF') !== 0) throw new Error('Evrak PDF değil');
      return bayt;
    }

    /*
     * Evrakın içeriği: PDF ise metin öğeleri (sayfalar) ve satır satır düz metni, UDF ise content.xml'indeki düz metin.
     * Art arda evrak isteğinde UYAP düz metinle "Eş zamanlı olarak birden fazla sorgulama yapamazsınız!" döndürebilir;
     * o zaman bekleyip yeniden dener.
     */
    async function belgeMetni(dosya, evrak, baglam, secenek) {
      secenek = secenek || {};
      let bayt, bicim;
      for (let deneme = 0; ; deneme++) {
        const h = basliklar(baglam);
        h['Content-Type'] = 'application/octet-stream';
        delete h['Accept'];
        const yanit = await cagri(yolOneki() + UCLAR.belge + '?evrakId=' + encodeURIComponent(evrak.evrakId) + '&dosyaId=' + encodeURIComponent(dosya.dosyaId), { method: 'GET', credentials: 'include', headers: h });
        try { bayt = new Uint8Array(await yanit.arrayBuffer()); } catch (e) { throw new Error('Evrak indirilemedi'); }
        const bas = String.fromCharCode.apply(null, bayt.subarray(0, 160));
        if (/nosessionobject/i.test(bas)) throw { kod: 'OTURUM' };
        bicim = evrakBicimi(bayt);
        if (bicim === 'pdf' || bicim === 'zip') break;
        if (/zamanl/i.test(bas) && deneme < MESGUL_DENEME) { await bekle(MESGUL_BEKLEME_MS); continue; }
        /* Resim evrak (taranmış TIFF, JPEG, PNG); yalnız isteyen sorgu (maaş haczi cevabı) tarama okuyucuyla okur */
        if (secenek.ocr && RESIM_BICIMI.test(bicim)) break;
        /* KEP ile gelen evrakın kapağı HTML'dir; yalnız isteyen sorgu (maaş haczi cevabı) okur */
        if (secenek.html && bayt.length <= 300000) {
          const html = new TextDecoder('utf-8').decode(bayt);
          if (htmlEvrakMi(html)) { const duz = htmlDuzMetin(html); return { tip: 'html', sayfalar: null, duz: duz, kapak: !!secenek.ocr && duz.length < KAPAK_EN_COK && KEP_KAPAK.test(buyuk(duz)) }; }
        }
        throw bicimHatasi('Evrak biçimi tanınmadı', bicim, bayt.length);
      }
      if (bicim === 'pdf') return pdfIcerigi(bayt, secenek);
      if (bicim !== 'zip') return taramaOku(bayt, bicim);
      const zip = kok.ExcelOkuyucu && kok.ExcelOkuyucu._ic;
      if (!zip) throw new Error('UDF okuyucu yüklenmedi');
      let girisler = null, giris = null;
      try { girisler = zip.zipAc(bayt); giris = girisler.get('content.xml'); } catch (e) { girisler = null; }
      if (giris) {
        let xml;
        try { xml = new TextDecoder('utf-8').decode(await zip.ac(bayt, giris)); } catch (e) { throw new Error('UDF açılamadı'); }
        const udf = { tip: 'udf', sayfalar: null, duz: udfIcerik(xml) };
        /* Şablonlu evrakın alan değerleri; yalnız isteyen sorgu (haciz tarihleri) kullanır */
        if (secenek.veri) udf.veri = udfVerisi(xml);
        return udf;
      }
      if (!secenek.ocr || !girisler) throw bicimHatasi('UDF açılamadı', 'zip', bayt.length);
      return zipIcerigi(bayt, zip, girisler, secenek);
    }

    /*
     * PDF'in içeriği. Metin katmanı yoksa (taranmış görüntü) ve sorgu istediyse tarama okuyucuya verilir; okuyucu
     * çalışmazsa metinsiz PDF olarak döner (taramaHatasi nedeni söyler). KEP kapağı ("… Elektronik Postanız var")
     * tarama değildir, okutulmaz.
     */
    async function pdfIcerigi(bayt, secenek) {
      let sayfalar;
      try { sayfalar = await pdfMetni(bayt); }
      catch (hata) {
        if (!secenek.ocr || !ocrAl()) throw hata;
        try { return await taramaOku(bayt, 'pdf'); } catch (h2) { if (h2 && h2.kod) throw h2; throw hata; }
      }
      const b = { tip: 'pdf', sayfalar: sayfalar, duz: pdfSatirlari(sayfalar) };
      if (!secenek.ocr) return b;
      const duz = metin(b.duz);
      if (duz.length < KAPAK_EN_COK && KEP_KAPAK.test(buyuk(duz))) { b.kapak = true; return b; }
      if (duz.length >= OCR_METIN_ESIGI || !ocrAl()) return b;
      try { return await taramaOku(bayt, 'pdf'); }
      catch (hata) { if (hata && hata.kod) throw hata; b.taramaHatasi = String((hata && hata.message) || hata); return b; }
    }

    /* Taranmış evrakı (metinsiz PDF ya da resim) tarama okuyucuya okutur */
    async function taramaOku(bayt, bicim) {
      const oku = ocrAl();
      if (!oku) throw bicimHatasi('Tarama okuyucu yok', bicim, bayt.length);
      let y;
      try { y = await oku(bayt, { enCokSayfa: OCR_EN_COK_SAYFA }); }
      catch (hata) { throw bicimHatasi('Tarama okuyucu açamadı: ' + String((hata && hata.message) || hata).slice(0, 140), bicim, bayt.length); }
      const sayfalar = (y && y.sayfalar) || [];
      const metinler = sayfalar.map(function (s) { return tireBirlestir(s && s.metin); });
      /* PDF'in metni alınamadığı için okutulmuş KEP kapağı da kapaktır (yazı ektedir), "başka evrak" değil */
      const tumu = metin(metinler.join('\n'));
      return { tip: 'tarama', bicim: bicim, sayfalar: null, sayfaMetinleri: metinler, duz: metinler.join('\n'), kapak: tumu.length < KAPAK_EN_COK && KEP_KAPAK.test(buyuk(tumu)),
        ocr: { sayfalar: sayfalar.map(function (s, i) { return { guven: +(s && s.guven) || 0, harf: harfSay(metinler[i]), aci: (s && s.aci) || 0 }; }), sayfaSayisi: (y && y.sayfaSayisi) || sayfalar.length,
          sayilar: sayfalar.reduce(function (t, s) { return t.concat((s && s.sayilar) || []); }, []), boyut: bayt.length } };
    }

    /*
     * UDF olmayan zip: Word belgesi (.docx) ise metni, e-Yazışma paketi (EYP) ya da başka bir zip ise içindeki asıl
     * yazı (üst yazı PDF'i, yoksa ilk PDF, UDF ya da resim) okunur. Yalnız maaş haczi cevabı sorgusu kullanır.
     */
    async function zipIcerigi(bayt, zip, girisler, secenek) {
      const docx = girisler.get('word/document.xml');
      if (docx) {
        let xml;
        try { xml = new TextDecoder('utf-8').decode(await zip.ac(bayt, docx)); } catch (e) { throw bicimHatasi('Word belgesi açılamadı', 'docx', bayt.length); }
        return { tip: 'docx', sayfalar: null, duz: docxMetni(xml) };
      }
      const adlar = Array.from(girisler.keys()).filter(function (a) { return !/__MACOSX|(?:^|\/)\._/.test(a); });
      const sec = function (re) {
        return adlar.filter(function (a) { return re.test(a); }).sort(function (x, y) { return (/ustyazi/i.test(y) ? 1 : 0) - (/ustyazi/i.test(x) ? 1 : 0) || x.length - y.length; })[0];
      };
      const ic = sec(/\.pdf$/i) || sec(/\.udf$/i) || sec(/\.(?:tiff?|jpe?g|png)$/i);
      if (!ic) throw bicimHatasi('Zip içinde okunacak yazı yok', 'zip', bayt.length);
      let icBayt;
      try { icBayt = new Uint8Array(await zip.ac(bayt, girisler.get(ic))).slice(); } catch (e) { throw bicimHatasi('Zip içindeki yazı açılamadı', 'zip', bayt.length); }
      const icBicim = evrakBicimi(icBayt);
      let b;
      if (icBicim === 'pdf') b = await pdfIcerigi(icBayt, secenek);
      else if (RESIM_BICIMI.test(icBicim)) b = await taramaOku(icBayt, icBicim);
      else if (icBicim === 'zip') {
        let xml;
        try { const g = zip.zipAc(icBayt).get('content.xml'); if (!g) throw new Error('content.xml yok'); xml = new TextDecoder('utf-8').decode(await zip.ac(icBayt, g)); }
        catch (e) { throw bicimHatasi('Zip içindeki UDF açılamadı', 'zip', bayt.length); }
        b = { tip: 'udf', sayfalar: null, duz: udfIcerik(xml) };
      } else throw bicimHatasi('Zip içindeki yazının biçimi tanınmadı', 'zip', bayt.length);
      b.paket = true;
      return b;
    }

    /*
     * Maaş haczi tebligatı: dosyada işverene yazılmış maaş haczi müzekkeresi bulunur (içeriği okunarak doğrulanır),
     * sonra o müzekkerenin tebligat evrakı seçilir (alıcısı müzekkeredeki işveren ya da zarfın içeriği o yazı),
     * en son tebligatın sonucu öğrenilir: PTT tebligatında barkod sorgusu, e-tebligatta e-tebliğ mazbatası.
     * Dosyadaki öbür tebligatlar ve mazbatalar (ödeme emri, bankalara 89/1) sonuca girmez.
     * Yalnız okur; ücretsiz haktan düşen hiçbir sorgu yapmaz. Sonuç en yeni müzekkereden eskiye satır satırdır.
     */
    async function maasTebligatSorgula(dosya) {
      const ham = await evraklariAl(dosya, MAAS_EVRAK_SAYFASI);
      const plan = maasPlani(maasEvraklari(ham));
      const sonuc = { satirlar: [] };
      const genelNot = ham.tamam === false ? 'Evrak listesinin ilk ' + MAAS_EVRAK_SAYFASI + ' sayfası okundu; listenin devamında başka evrak olabilir' : '';
      const satir = function (o) {
        return Object.assign({ muzekkereTarihi: '', muzekkereTuru: '', isveren: '', tebligatTuru: '', tebligatTarihi: '', barkod: '', durum: '', sonucTarihi: '', aciklama: '', adres: '', isverenCevabi: '', not: '' }, o);
      };
      const notEkle = function (r, m) { if (m) r.not = r.not ? r.not + ' ' + m : m; };
      const bitir = function () {
        sonuc.satirlar.forEach(function (r) { notEkle(r, genelNot); });
        return { deger: 'bilinmiyor', ozet: maasOzeti(sonuc), ek: { durum: sonuc.satirlar[0].durum, satirlar: sonuc.satirlar } };
      };
      const cevapMetni = function (c) { return c ? c.tarih + ' ' + c.tur : ''; };
      const enEski = function (l) { return l.slice().sort(function (x, y) { return x.gun - y.gun; })[0] || null; };
      const tarihli = function (l) { return l.filter(function (e) { return e.gun !== null; }); };

      /* 1. Müzekkere adayı yazılar okunur, maaş haczi müzekkeresi olanlar ayrılır */
      /* Önce "Haciz Karar Yazısı" türündekiler; hiçbiri çıkmazsa (müzekkereyi genel yazı olarak yazan daireler) genel yazılar */
      const muzekkereler = [];
      let bakilanYazi = 0, okunamayanYazi = 0, genelBakilan = 0;
      const sirali = plan.yazilar.filter(function (y) { return y.sinif === 'muzekkere'; }).concat(plan.yazilar.filter(function (y) { return y.sinif !== 'muzekkere'; }));
      for (const y of sirali) {
        if (muzekkereler.length >= MAAS_EN_COK_MUZEKKERE) break;
        if (y.sinif === 'muzekkere') { if (bakilanYazi >= MAAS_EN_COK_YAZI) continue; }
        else if (muzekkereler.some(function (M) { return M.evrak.sinif === 'muzekkere'; }) || genelBakilan >= MAAS_EN_COK_GENEL_YAZI) break;
        else genelBakilan++;
        bakilanYazi++;
        let c;
        try { c = maasMuzekkereCoz((await belgeMetni(dosya, y, dosya)).duz); }
        catch (hata) {
          if (hata && hata.kod) throw hata;
          okunamayanYazi++;
          /* "Haciz Karar Yazısı" okunamadıysa yok sayılmaz: tebligatı zarf içeriğinden aranır */
          if (y.sinif === 'muzekkere') muzekkereler.push({ evrak: y, isverenler: [], okunamadi: true });
          continue;
        }
        if (c.maasMi) muzekkereler.push({ evrak: y, isverenler: c.isverenler });
      }
      muzekkereler.sort(function (x, y) { return y.evrak.gun - x.evrak.gun; });
      if (!muzekkereler.length) {
        const dayanak = tarihli(plan.tensipler).concat(tarihli(plan.talepler)).sort(function (x, y) { return y.gun - x.gun; })[0];
        const cevap = enEski(tarihli(plan.cevaplar));
        const r = satir({ durum: (dayanak || cevap) ? MAAS_DURUM.muzekkereYok : MAAS_DURUM.yok, isverenCevabi: cevapMetni(cevap) });
        if (dayanak) notEkle(r, 'Maaş haczi ' + (dayanak.sinif === 'tensip' ? 'tensibi' : 'talebi') + ' ' + dayanak.tarih + '.');
        if (bakilanYazi) notEkle(r, bakilanYazi + ' yazıya bakıldı' + (okunamayanYazi ? ' (' + okunamayanYazi + ' tanesi okunamadı)' : '') + ', maaş haczi müzekkeresi çıkmadı.');
        if (plan.yazilar.length > bakilanYazi) notEkle(r, 'Daha eski ' + (plan.yazilar.length - bakilanYazi) + ' yazıya bakılmadı.');
        sonuc.satirlar.push(r);
        const turler = [];
        ham.forEach(function (e) { const t = metin(e && e.tur); if (t && turler.indexOf(t) === -1) turler.push(t); });
        if (kesif.length >= 60) kesif.shift();
        kesif.push({ kalem: 'maasEvrakTurleri', turler: turler.slice(0, 80) });
        return bitir();
      }

      /* 2. Her müzekkerenin tebligatı ve sonucu */
      const gunSay = {};
      plan.tebligatlar.forEach(function (e) { gunSay[e.gun] = (gunSay[e.gun] || 0) + 1; });
      const kullanilan = new Set(), cozulmus = new Map(), mazbataMetni = new Map();
      let acilan = 0;
      for (let i = 0; i < muzekkereler.length; i++) {
        const M = muzekkereler[i];
        const sonrakiGun = i > 0 ? muzekkereler[i - 1].evrak.gun : Infinity;
        const cevap = enEski(tarihli(plan.cevaplar).filter(function (c) { return c.gun >= M.evrak.gun && c.gun < sonrakiGun; }));
        const ortak = { muzekkereTarihi: M.evrak.tarih, muzekkereTuru: M.evrak.tur, isveren: isverenAdi(M.isverenler), isverenCevabi: cevapMetni(cevap) };
        const adaylar = maasTebligatAdaylari(plan.tebligatlar, M.evrak, MAAS_PENCERE_GUN).filter(function (e) { return !kullanilan.has(e.evrakId); });
        const eslesen = [];
        let zayif = null, bakilan = 0, okunamayan = 0;
        for (const e of adaylar) {
          /* Tebligat bulunduktan sonra toplu çıkmış günlere (bankalara 89/1) bakılmaz */
          if (eslesen.length && gunSay[e.gun] > 2) break;
          let c = cozulmus.get(e.evrakId);
          if (!c) {
            if (bakilan >= MAAS_EN_COK_TEBLIGAT || acilan >= MAAS_EN_COK_TEBLIGAT_TOPLAM) break;
            bakilan++; acilan++;
            try {
              const b = await belgeMetni(dosya, e, dosya);
              if (b.tip !== 'pdf') throw new Error('Tebligat evrakı PDF değil');
              c = tebligatBelgesiCoz(b.sayfalar, isverenAdi(M.isverenler));
            } catch (hata) { if (hata && hata.kod) throw hata; okunamayan++; continue; }
            cozulmus.set(e.evrakId, c);
          }
          const nasil = maasTebligatiMi(c, M.isverenler, M.evrak.tur);
          if (nasil === 'alici') { eslesen.push({ evrak: e, c: c, nasil: nasil }); kullanilan.add(e.evrakId); }
          else if (nasil === 'icerik' && !zayif) zayif = { evrak: e, c: c, nasil: nasil };
        }
        if (!eslesen.length && zayif) { eslesen.push(zayif); kullanilan.add(zayif.evrak.evrakId); }
        if (!eslesen.length) {
          const r = satir(Object.assign({}, ortak, { durum: MAAS_DURUM.tebligatYok }));
          notEkle(r, adaylar.length ? 'Müzekkereden sonraki ' + MAAS_PENCERE_GUN + ' günde ' + adaylar.length + ' tebligat evrakı var; ' + bakilan + ' tanesine bakıldı' + (okunamayan ? ' (' + okunamayan + ' tanesi okunamadı)' : '') + ', hiçbiri bu müzekkereye ait değil.'
            : 'Müzekkereden sonraki ' + MAAS_PENCERE_GUN + ' günde tebligat evrakı yok.');
          if (M.okunamadi) notEkle(r, 'Müzekkere metni okunamadı; maaş haczine ait olduğu doğrulanamadı.');
          /* Aynı işverene daha yeni bir müzekkere de yazılmışsa tebligat o satırdadır */
          const yenisi = muzekkereler.slice(0, i).filter(function (Y) { return Y.isverenler.length && M.isverenler.length && adEslesir(Y.isverenler[0], M.isverenler[0]); })[0];
          if (yenisi) notEkle(r, 'Aynı işverene ' + yenisi.evrak.tarih + ' tarihli müzekkere de var; tebligat için o satıra bakın.');
          sonuc.satirlar.push(r);
          continue;
        }
        eslesen.sort(function (x, y) { return y.evrak.gun - x.evrak.gun; });
        for (const t of eslesen) {
          const c = t.c;
          const r = satir(Object.assign({}, ortak, { tebligatTuru: c.eTebligat ? 'E-tebligat' : 'PTT', tebligatTarihi: t.evrak.tarih, barkod: c.barkod, adres: c.adres }));
          if (!r.isveren && c.alici) r.isveren = c.alici;
          if (M.okunamadi) notEkle(r, 'Müzekkere metni okunamadı; tebligat zarfın içeriğine ("' + c.icerik + '") göre seçildi, elle doğrulayın.');
          else if (t.nasil === 'icerik' && M.isverenler.length) notEkle(r, 'Tebligatın alıcısı (' + c.alici + ') müzekkeredeki adla birebir eşleşmedi; zarfın içeriğine göre seçildi, elle doğrulayın.');
          if (c.eTebligat) await eTebligatDurumu(r, t, M);
          else await pttDurumu(r, t);
          sonuc.satirlar.push(r);
        }
      }
      return bitir();

      /* E-tebligat: tebligattan sonraki e-tebliğ mazbataları okunur; barkodu ya da muhatabı tutan mazbata bu tebligatındır */
      async function eTebligatDurumu(r, t, M) {
        const c = t.c;
        const adlar = M.isverenler.concat(c.alici ? [c.alici] : []);
        /*
         * Okuma sırası: tebligatın eki olarak gelen mazbata, sonra listedeki satırında barkodu ya da muhatabın adı
         * geçen, sonra tarihi beklenen güne en yakın olan (e-tebligat, ulaştığı günü izleyen beşinci günün sonunda
         * tebliğ edilmiş sayılır; mazbata o gün oluşur).
         */
        const oncelik = function (m) {
          if (m.ust === t.evrak.evrakId) return 0;
          const ipucu = eMazbataCoz(m.tur + ' ' + m.aciklama + ' ' + m.gonderen + ' ' + m.ekTurleri, c.barkod, adlar);
          return ipucu.barkodUyuyor || ipucu.adUyuyor ? 1 : 2;
        };
        const adaylar = plan.eMazbatalar.filter(function (m) { return m.gun >= t.evrak.gun && m.gun <= t.evrak.gun + MAAS_MAZBATA_GUN; })
          .sort(function (x, y) { return oncelik(x) - oncelik(y) || Math.abs(x.gun - t.evrak.gun - 5) - Math.abs(y.gun - t.evrak.gun - 5) || x.gun - y.gun; });
        if (!adaylar.length) { r.durum = MAAS_DURUM.eBekliyor; return; }
        const uyan = [];
        let okunan = 0, okunamayan = 0;
        for (const m of adaylar) {
          /* Tebliğ tarihi okunan mazbata bulununca ya da iki mazbata eşleşince durur */
          if (uyan.length >= 2 || uyan.some(function (u) { return u.coz.tebligTarihi; })) break;
          let z = mazbataMetni.get(m.evrakId);
          if (z === undefined) {
            if (okunan + okunamayan >= MAAS_EN_COK_MAZBATA) break;
            try { z = (await belgeMetni(dosya, m, dosya)).duz; okunan++; }
            catch (hata) { if (hata && hata.kod) throw hata; z = null; okunamayan++; }
            mazbataMetni.set(m.evrakId, z);
          }
          if (z === null) continue;
          const coz = eMazbataCoz(z, c.barkod, adlar);
          if (coz.barkodUyuyor || coz.adUyuyor || m.ust === t.evrak.evrakId) uyan.push({ evrak: m, coz: coz });
          else if (!coz.barkod && !coz.tarihler.length) {
            /* Biçimi tanınmayan mazbata: yalnız hangi bilinen sözcüklerin geçtiği tanıya yazılır, değer yazılmaz */
            const B = buyuk(z);
            if (kesif.length >= 60) kesif.shift();
            kesif.push({ kalem: 'maasEMazbata', uzunluk: z.length, sozcukler: ['MAZBATA', 'BARKOD', 'MUHATAP', 'TEBLİĞ TARİHİ', 'OKUNMA', 'ULAŞ', 'TEBLİĞ EDİLMİŞ SAYIL', 'E-TEBLİGAT'].filter(function (s) { return B.indexOf(s) !== -1; }) });
          }
        }
        if (!uyan.length) {
          r.durum = MAAS_DURUM.eEslesmedi;
          notEkle(r, 'Tebligattan sonraki ' + MAAS_MAZBATA_GUN + ' günde ' + adaylar.length + ' e-tebliğ mazbatası var (' + adaylar.slice(0, 4).map(function (m) { return m.tarih; }).join(', ') + '); ' + okunan + ' tanesi okundu' + (okunamayan ? ', ' + okunamayan + ' tanesi okunamadı' : '') + ', bu tebligata ait olan belirlenemedi.');
          return;
        }
        uyan.sort(function (x, y) { return x.evrak.gun - y.evrak.gun; });
        const al = function (k) { for (let j = uyan.length - 1; j >= 0; j--) if (uyan[j].coz[k]) return uyan[j].coz[k]; return ''; };
        r.durum = MAAS_DURUM.teblig;
        r.sonucTarihi = al('tebligTarihi');
        const p = ['E-tebliğ mazbatası ' + uyan.map(function (u) { return u.evrak.tarih; }).join(', ')];
        if (al('ulasmaTarihi')) p.push('ulaşma ' + al('ulasmaTarihi'));
        if (al('okunmaTarihi')) p.push('okunma ' + al('okunmaTarihi'));
        r.aciklama = p.join('; ');
        if (!r.sonucTarihi) notEkle(r, 'Tebliğ tarihi mazbatadan okunamadı; mazbataya elle bakın.');
      }

      /* PTT tebligatı: barkod sorgusu */
      async function pttDurumu(r, t) {
        const c = t.c;
        if (!c.barkod) { r.durum = MAAS_DURUM.sorgulanamadi; notEkle(r, 'Tebligat evrakında barkod okunamadı.'); return; }
        /* Tebligattan sonra dosyaya mazbata girmişse sayısı ve tarihleri yazılır: barkoddan sonuç alınamayan hallerde elle bakılacak yeri gösterir */
        const mazbataNotu = function () {
          const maz = sonrakiMazbatalar(plan.mazbatalar, t.evrak.gun);
          if (maz.length) notEkle(r, mazbataCumlesi(maz) + '.');
        };
        /*
         * 0.13.0: UYAP'ın kendi adresinde PTT sorgusu yok; istek atılmaz, dosyadaki mazbatalar not edilir.
         * pttYok: sonuç PTT'siz kaldı. Aynı liste PTT sorgusu olan yerde (İmza Pro) yeniden yüklenirse motor bu sorguyu yineler.
         */
        if (uyapMi) { r.durum = MAAS_DURUM.sorgulanamadi; r.pttYok = true; notEkle(r, 'Barkod sorgusu yalnız İmza Pro üzerinden yapılabiliyor.'); mazbataNotu(); return; }
        const hamPtt = await pttSorgula(c.barkod);
        const ptt = pttCoz(hamPtt);
        r.sonucTarihi = noktaliTarih(ptt.tarih);
        r.aciklama = metin(ptt.aciklama);
        if (ptt.sonuc === 'teblig') { r.durum = MAAS_DURUM.teblig; return; }
        if (ptt.sonuc === 'iade') { r.durum = MAAS_DURUM.iade; return; }
        if (ptt.sonuc === 'yolda') { r.durum = MAAS_DURUM.yolda; return; }
        if (hamPtt) tani('ptt', hamPtt);
        r.durum = MAAS_DURUM.sorgulanamadi; r.sonucTarihi = ''; r.aciklama = '';
        notEkle(r, 'PTT\'de kaydı yok ya da barkod sorgulanamadı.');
        mazbataNotu();
      }
    }

    /*
     * Maaş haczi cevabı: dosyada işverenin maaş haczi müzekkeresine verdiği cevap ("Maaş Bilgisi Evrakı") bulunur,
     * yazısı okunur ve sonucu çıkarılır (kesinti yapılacak, sırada, işten ayrılmış, çalışmıyor, kesinti yapılamıyor).
     * Asıl evrak yalnız KEP kapağıysa ekteki yazıya bakılır. Cevap evrakı yoksa müzekkerenin ya da talebin tarihi ve
     * kaç gündür cevap beklendiği yazılır. Yalnız okur; ücretsiz haktan düşen hiçbir sorgu yapmaz.
     * Sonuç en yeni cevaptan eskiye satır satırdır; maaş haczi cevabı olduğu anlaşılan evrak öndedir.
     */
    async function maasCevapSorgula(dosya) {
      const D = MAASCEVAP_DURUM;
      const ham = await evraklariAl(dosya, MAAS_EVRAK_SAYFASI);
      const plan = maasCevapPlani(ham, { tarama: !!ocrAl() });
      const bugun = Math.floor(simdi() / 86400000);
      const sonuc = { satirlar: [] };
      const genelNot = ham.tamam === false ? 'Evrak listesinin ilk ' + MAAS_EVRAK_SAYFASI + ' sayfası okundu; listenin devamında başka evrak olabilir.' : '';
      const satir = function (o) {
        return Object.assign({ durum: '', cevapTarihi: '', cevapVeren: '', netMaas: null, sira: null, oncekiHacizler: '', ayrilisTarihi: '', ozet: '', evrakTuru: '', muzekkereTarihi: '', talepTarihi: '', bekleme: null, not: '' }, o);
      };
      const notEkle = function (r, m) { if (m) r.not = r.not ? r.not + ' ' + m : m; };
      const bitir = function () {
        sonuc.satirlar.forEach(function (r) { notEkle(r, genelNot); });
        return { deger: 'bilinmiyor', ozet: maasCevapOzeti(sonuc), ek: { durum: sonuc.satirlar[0].durum, satirlar: sonuc.satirlar } };
      };
      /* Cevabın karşılığı sayılan yazılar: cevaptan önceki en yakın "Haciz Karar Yazısı" ve maaş haczi talebi ya da tensibi */
      const oncekiMuzekkere = function (gun) { return plan.muzekkereler.filter(function (m) { return gun === null || (m.gun <= gun && m.gun >= gun - MAASCEVAP_MUZEKKERE_GUN); })[0] || null; };
      const oncekiDayanak = function (gun) { return plan.dayanaklar.filter(function (t) { return gun === null || t.gun <= gun; })[0] || null; };
      let acilan = 0;
      /* Tanı kaydı: okunamayan ve tarama okuyucuyla okunan evrakın biçimi, boyutu ve nedeni (içerik ve ad yazılmaz) */
      const taramaTani = function (k) {
        if (taramaTaniSayisi >= 14) return;
        taramaTaniSayisi++;
        if (kesif.length >= 60) kesif.shift();
        kesif.push(Object.assign({ kalem: 'maasCevapTarama' }, k));
      };
      /*
       * Evrakı açıp çözer. Açma sınırı dolduysa undefined; açılamadıysa { okunamadi, neden, bicim }.
       * Taranmış evrak tarama okuyucuyla okunur (sonuçta ocr: { guven, … } olur); güveni düşük sayfalar metne girmez.
       */
      const oku = async function (evrak, ekMi) {
        if (acilan >= MAASCEVAP_EN_COK_ACMA) return undefined;
        acilan++;
        let b;
        try { b = await belgeMetni(dosya, evrak, dosya, { html: true, ocr: true }); }
        catch (hata) {
          if (hata && hata.kod) throw hata;
          const neden = String((hata && hata.message) || hata).slice(0, 200), bicim = (hata && hata.bicim) || '';
          taramaTani({ sonuc: 'okunamadi', bicim: bicim, kb: Math.round(((hata && hata.boyut) || 0) / 1024), neden: neden, ek: !!ekMi });
          return { okunamadi: true, neden: neden, bicim: bicim, metinVar: false };
        }
        const c = maasCevabiCoz(maasCevapMetni(b), { dosyaNo: dosya.dosyaNo });
        c.bicim = b.tip; c.kapak = !!b.kapak; c.taramaHatasi = b.taramaHatasi || '';
        if (b.ocr) {
          const s = taramaSecimi(b);
          c.ocr = { guven: s.guven, bicim: b.bicim, sayfaSayisi: b.ocr.sayfaSayisi, okunanSayfa: s.okunan, yaziliSayfa: s.yazili, sayilar: b.ocr.sayilar };
          taramaTani({ sonuc: 'ocr', bicim: b.bicim, kb: Math.round((b.ocr.boyut || 0) / 1024), guven: s.guven, sayfa: s.okunan + '/' + b.ocr.sayfalar.length + '/' + b.ocr.sayfaSayisi, sayfaGuvenleri: b.ocr.sayfalar.map(function (p) { return p.guven; }), ek: !!ekMi, paket: !!b.paket });
        } else if (b.taramaHatasi) taramaTani({ sonuc: 'okuyucu-calismadi', bicim: 'pdf', neden: b.taramaHatasi.slice(0, 200), ek: !!ekMi });
        return c;
      };
      const gercekMi = function (c) { return !!c && c.metinVar && c.maasMi && !c.muzekkere; };
      /* OCR ile okunmuş ama güveni yüksek olmayan metin: maaş haczi cevabı olduğu anlaşılmadıkça sonuç sayılmaz */
      const ocrZayif = function (c) { return !!c && !!c.ocr && c.ocr.guven < OCR_YUKSEK_GUVEN; };
      const taramaAdi = function (c) { return c.ocr && BICIM_ADI[c.ocr.bicim] ? ' (' + BICIM_ADI[c.ocr.bicim] + ')' : ''; };
      const kucukBas = function (s) { s = String(s || ''); return s.charAt(0).toLocaleLowerCase('tr') + s.slice(1); };
      const okuyucuNedeni = function (neden) { return /Tarama okuyucu yok/.test(neden) ? 'tarama okuyucu bu sayfada çalışmıyor' : kucukBas(neden); };
      /* Okunamayan evrakın notu: biçim ve neden adıyla söylenir */
      const okunamadiNotu = function (c) {
        if (c === undefined) return 'Bu dosyada açılan evrak sayısı sınıra ulaştı (' + MAASCEVAP_EN_COK_ACMA + '); evraka bakılmadı.';
        if (c.okunamadi) {
          if (RESIM_BICIMI.test(c.bicim) || /Tarama okuyucu/.test(c.neden)) return 'Evrak ' + (RESIM_BICIMI.test(c.bicim) ? BICIM_ADI[c.bicim] : 'taranmış görüntü') + '; ' + okuyucuNedeni(c.neden) + '. Elle bakın.';
          if (c.bicim === 'ole' || c.bicim === 'rtf') return 'Evrak ' + BICIM_ADI[c.bicim] + ' biçiminde; araç bu biçimi okuyamıyor, elle bakın.';
          return 'Evrak açılamadı ya da biçimi tanınmadı' + (c.neden && !/biçimi tanınmadı/.test(c.neden) ? ' (' + kucukBas(c.neden) + ')' : '') + '; elle bakın.';
        }
        if (c.kapak) return 'Asıl evrak yalnız KEP kapağı (e-posta bildirimi); cevap yazısı eklerinde olmalı.';
        if (c.ocr && c.metinVar) return 'Evrak taranmış görüntü' + taramaAdi(c) + '; OCR ile okundu (güven %' + c.ocr.guven + ') ama maaş haczi cevabı olduğu anlaşılamadı. Elle bakın.';
        if (c.ocr) return c.ocr.yaziliSayfa && !c.ocr.okunanSayfa ? 'Evrak taranmış görüntü' + taramaAdi(c) + '; OCR ile okunamadı (okuma güveni %' + c.ocr.guven + ': el yazısı, silik ya da eğik tarama olabilir). Elle bakın.'
          : 'Evrak taranmış görüntü' + taramaAdi(c) + '; OCR ile okunabilir yazı çıkmadı (boş sayfa ya da resim olabilir). Elle bakın.';
        if (c.taramaHatasi) return 'Evrakta metin yok (taranmış görüntü); ' + okuyucuNedeni(c.taramaHatasi) + '. Elle bakın.';
        return 'Evrakta okunabilir metin yok (taranmış görüntü olabilir); elle bakın.';
      };
      /* Bakılan ekin neden cevap sayılmadığı (kısa) */
      const ekNedeni = function (c) {
        if (!c) return '';
        if (c.okunamadi) return BICIM_ADI[c.bicim] ? BICIM_ADI[c.bicim] + ', açılamadı' : 'biçimi tanınmadı';
        if (c.kapak) return 'KEP kapağı';
        if (c.muzekkere) return 'müzekkere fotokopisi';
        if (c.ocr && !(c.metinVar && !ocrZayif(c))) return 'tarama, OCR güveni %' + c.ocr.guven;
        return c.metinVar ? 'başka konuda' : 'metin yok';
      };
      const doldur = function (r, c) {
        r.durum = c.durum; r.netMaas = c.netMaas; r.sira = c.sira; r.oncekiHacizler = c.oncekiHacizler.join('; '); r.ayrilisTarihi = c.ayrilisTarihi; r.ozet = c.ozet;
        if (c.cevapVeren) r.cevapVeren = c.cevapVeren;
        if (c.ocr) {
          /*
           * Taranmış evrak: güven yüksekse yalnız şüpheli okunan sayılar yazılmaz. Güven ortaysa sonuç kesin yazılmaz:
           * durum "elle okuyun" olur, OCR'ın çıkardığı sonuç Not'ta "olası sonuç" diye söylenir, tutar, sıra ve tarih
           * yazılmaz. (Gerçek taramalarda orta güvenle okunan ilgisiz bir tutanaktan "haciz sırada" çıktığı görüldü.)
           */
          const sayfaNotu = c.ocr.yaziliSayfa > c.ocr.okunanSayfa ? ' ' + c.ocr.yaziliSayfa + ' sayfadan ' + c.ocr.okunanSayfa + ' tanesi okunabildi.' : '';
          if (ocrZayif(c)) {
            r.netMaas = null; r.sira = null; r.oncekiHacizler = ''; r.ayrilisTarihi = '';
            r.durum = D.belirsiz;
            notEkle(r, 'Evrak taranmış görüntü' + taramaAdi(c) + '; OCR güveni orta (%' + c.ocr.guven + '): sonuç kesin yazılmadı, tutar, sıra ve tarih de yazılmadı.' +
              (c.durum !== D.belirsiz ? ' OCR\'ın okuduğuna göre olası sonuç: ' + c.durum + '.' : '') + sayfaNotu + ' Evraktan doğrulayın.');
          } else {
            const atilan = ocrSupheliSayilar(c);
            r.netMaas = c.netMaas; r.oncekiHacizler = c.oncekiHacizler.join('; '); r.ayrilisTarihi = c.ayrilisTarihi;
            notEkle(r, 'Evrak taranmış görüntü' + taramaAdi(c) + '; metni OCR ile okundu (güven %' + c.ocr.guven + ').' + (atilan.length ? ' OCR\'da şüpheli okunduğu için yazılmadı: ' + atilan.join(', ') + '.' : '') + sayfaNotu + ' Sonucu, tutar ve tarihleri evraktan doğrulayın.');
          }
        }
        if (c.durum === D.belirsiz) {
          notEkle(r, c.calisiyor ? 'Yazıya göre borçlu çalışıyor; kesinti yapılıp yapılmayacağı anlaşılamadı.' : 'Yazının sonucu tanınmadı; özet sütunundaki metne ve evraka bakın.');
          if (maasCevapTaniSayisi < 3) {
            maasCevapTaniSayisi++;
            const B = buyuk(c.ozet);
            if (kesif.length >= 60) kesif.shift();
            kesif.push({ kalem: 'maasCevap', uzunluk: c.ozet.length, sozcukler: ['MAAŞ', 'ÜCRET', 'ÇALIŞ', 'PERSONEL', 'KESİNTİ', 'HACİZ', 'SIRA', 'AYRIL', 'İŞ AKDİ', 'NAFAKA', 'EMEKLİ', 'SGK', 'ASGARİ', 'MUVAFAKAT', 'İZİN', 'RAPOR', 'BİLDİR'].filter(function (s) { return B.indexOf(s) !== -1; }) });
          }
        }
      };

      /* 1. "Maaş Bilgisi Evrakı" adıyla kayıtlı cevaplar, yeniden eskiye */
      for (const a of plan.cevaplar.slice(0, MAASCEVAP_EN_COK)) {
        const e = a.evrak;
        const m = oncekiMuzekkere(e.gun), t = oncekiDayanak(e.gun);
        const r = satir({ cevapTarihi: e.tarih, evrakTuru: e.tur, muzekkereTarihi: m ? m.tarih : '', talepTarihi: t ? t.tarih : '' });
        if (e.gonderen && !/İCRA|MAHKEME/.test(buyuk(e.gonderen))) r.cevapVeren = e.gonderen;
        let c = await oku(e), ektenMi = false, bakilanEk = 0;
        const ekNedenleri = [];
        /* Asıl evrak kapaksa, okunamadıysa ya da maaş haczinden söz etmiyorsa yazı ekte olabilir */
        if (!gercekMi(c)) {
          for (const y of a.ekler.slice(0, MAASCEVAP_EN_COK_EK)) {
            const ce = await oku(y, true);
            if (ce === undefined) break;
            bakilanEk++;
            if (gercekMi(ce)) { c = ce; ektenMi = true; break; }
            ekNedenleri.push(ekNedeni(ce));
          }
        }
        if (gercekMi(c)) {
          doldur(r, c);
          if (ektenMi) notEkle(r, 'Asıl evrak kapak yazısı; cevap ek evraktan okundu.');
        } else if (c && c.metinVar && !c.kapak && !ocrZayif(c)) {
          r.durum = D.baska; r.ozet = c.ozet;
          notEkle(r, c.muzekkere ? 'Evrak müzekkerenin kendisi; cevap yazısı değil.' : 'Evrakta maaş, ücret ya da çalışma ilişkisinden söz edilmiyor; başka bir yazışmanın cevabı olabilir.');
          if (c.ocr) notEkle(r, 'Evrak taranmış görüntü' + taramaAdi(c) + '; metni OCR ile okundu (güven %' + c.ocr.guven + '), evraktan doğrulayın.');
          if (bakilanEk) notEkle(r, bakilanEk + ' ekine de bakıldı.');
        } else {
          r.durum = D.okunamadi;
          notEkle(r, okunamadiNotu(c));
          if (bakilanEk) notEkle(r, bakilanEk + ' ekine de bakıldı, cevap yazısı çıkmadı' + (ekNedenleri.some(function (n) { return n && n !== 'başka konuda' && n !== 'metin yok'; }) ? ' (' + ekNedenleri.join('; ') + ')' : '') + '.');
          else if (a.ekSayisi) notEkle(r, 'Evrakın ' + a.ekSayisi + ' eki var' + (a.ekUzantilari.length ? ' (' + a.ekUzantilari.join(', ') + ')' : '') + '; okunabilir türde ek yok.');
          if (c !== undefined && (a.ekSayisi || c.okunamadi)) taramaTani({ sonuc: 'cevap-okunamadi', bicim: c.okunamadi ? c.bicim : c.bicim || '', kapak: !!c.kapak, ekSayisi: a.ekSayisi || 0, ekUzantilari: a.ekUzantilari || [], bakilanEk: bakilanEk });
        }
        sonuc.satirlar.push(r);
      }
      if (plan.cevaplar.length > MAASCEVAP_EN_COK && sonuc.satirlar.length) notEkle(sonuc.satirlar[0], 'Dosyada ' + plan.cevaplar.length + ' cevap evrakı var; en yeni ' + MAASCEVAP_EN_COK + ' tanesi okundu.');

      /* 2. O adla evrak yoksa başka adla kaydedilmiş gelen cevaplar (en çok iki tane) */
      let bakilanOlasi = 0;
      if (!plan.cevaplar.length) {
        for (const a of plan.olasi.slice(0, MAASCEVAP_EN_COK_OLASI)) {
          const c = await oku(a.evrak);
          bakilanOlasi++;
          if (!gercekMi(c) || c.durum === D.belirsiz || ocrZayif(c)) continue;
          const e = a.evrak, m = oncekiMuzekkere(e.gun), t = oncekiDayanak(e.gun);
          const r = satir({ cevapTarihi: e.tarih, evrakTuru: e.tur, muzekkereTarihi: m ? m.tarih : '', talepTarihi: t ? t.tarih : '' });
          if (e.gonderen && !/İCRA|MAHKEME/.test(buyuk(e.gonderen))) r.cevapVeren = e.gonderen;
          doldur(r, c);
          notEkle(r, 'Evrak "' + e.tur + '" adıyla kayıtlı; maaş haczi cevabı olduğu içeriğinden anlaşıldı, elle doğrulayın.');
          sonuc.satirlar.push(r);
        }
      }

      /* 3. Hiç cevap yoksa: müzekkere ya da talep ne zaman, kaç gündür bekleniyor */
      if (!sonuc.satirlar.length) {
        const m = plan.muzekkereler[0] || null, t = plan.dayanaklar[0] || null;
        const r = satir({ durum: (m || t) ? D.cevapYok : D.yok, muzekkereTarihi: m ? m.tarih : '', talepTarihi: t ? t.tarih : '' });
        if (m || t) {
          r.bekleme = Math.max(0, bugun - (m || t).gun);
          notEkle(r, 'Dosyada "Maaş Bilgisi Evrakı" yok.');
          if (!t) notEkle(r, 'Maaş haczi talebi ya da tensibi listede görünmüyor; "' + m.tur + '" var, içeriğine bakılmadı (maaş haczi müzekkeresi olmayabilir).');
          if (!m) notEkle(r, 'Maaş haczi ' + (t.sinif === 'tensip' ? 'tensibi' : 'talebi') + ' var, işverene yazılmış "Haciz Karar Yazısı" listede görünmüyor.');
          if (bakilanOlasi) notEkle(r, 'Başka adla kayıtlı ' + bakilanOlasi + ' gelen cevaba bakıldı; maaş haczi cevabı değil.');
        }
        sonuc.satirlar.push(r);
        return bitir();
      }

      /* Gerçek cevaplar önde (yeniden eskiye), sonra okunamayanlar, sonra başka konudaki evrak */
      const agirlik = function (r) { return r.durum === D.baska ? 2 : r.durum === D.okunamadi ? 1 : 0; };
      sonuc.satirlar = sonuc.satirlar.map(function (r, i) { return { r: r, i: i }; }).sort(function (x, y) { return agirlik(x.r) - agirlik(y.r) || x.i - y.i; }).map(function (x) { return x.r; });
      /* O adla kayıtlı evrakın hiçbiri maaş haczi cevabı değilse cevap gelmemiş demektir: bekleme süresi yine yazılır */
      if (sonuc.satirlar.every(function (r) { return r.durum === D.baska; })) {
        const m = plan.muzekkereler[0] || null, t = plan.dayanaklar[0] || null;
        if (m || t) {
          sonuc.satirlar[0].bekleme = Math.max(0, bugun - (m || t).gun);
          notEkle(sonuc.satirlar[0], 'Dosyada maaş haczi cevabı sayılabilecek başka evrak yok; ' + (m ? m.tarih + ' tarihli "' + m.tur + '"' : t.tarih + ' tarihli maaş haczi ' + (t.sinif === 'tensip' ? 'tensibi' : 'talebi')) + ' üzerinden ' + sonuc.satirlar[0].bekleme + ' gün geçmiş.');
        }
      }
      /* En yeni cevaptan sonra yazılmış müzekkere varsa ona cevap gelmemiştir */
      const sonCevapGun = Math.max.apply(null, plan.cevaplar.concat(plan.olasi).map(function (a) { return a.evrak.gun === null ? -1 : a.evrak.gun; }));
      const sonraki = plan.muzekkereler.filter(function (m) { return m.gun > sonCevapGun; })[0];
      if (sonraki) notEkle(sonuc.satirlar[0], 'Son cevaptan sonra ' + sonraki.tarih + ' tarihli "' + sonraki.tur + '" var; ona cevap görünmüyor (' + Math.max(0, bugun - sonraki.gun) + ' gün).');
      return bitir();
    }

    /* İmza Pro'nun PTT barkod sorgusu; UYAP'ın kendi adresinde böyle bir uç yok */
    async function pttSorgula(barkod) {
      const yanit = await cagri('/' + UCLAR.ptt, { method: 'POST', credentials: 'include', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ barcode: barkod }) });
      let ham;
      try { ham = await yanit.text(); } catch (e) { throw new Error('Bağlantı kurulamadı'); }
      if (/nosessionobject/i.test(ham)) throw { kod: 'OTURUM' };
      try { return JSON.parse(ham); } catch (e) { return null; }
    }

    /*
     * Dosyadaki tebligat durumu: borçluya giden son tebligat evrakı bulunur, barkodu
     * PTT'de sorgulanır. Tebliğ edildiyse tarihi ve şekli, iade döndüyse tebligat
     * adresinin MERNİS / MERSİS adresiyle aynı olup olmadığı yazılır.
     * PTT'den gelen mazbata taranmış resim olduğu için okunmaz; sonuç barkoddan alınır.
     */
    async function tebligatSorgula(dosya) {
      const borclular = await borclulariAl(dosya);
      if (!borclular.length) throw { kod: 'ATLA', message: 'Dosyada borçlu görünmüyor' };
      if (borclular.length > 1) throw { kod: 'ATLA', message: 'Çok borçlu dosya (' + borclular.length + ' borçlu); elle bakılmalı' };
      const b = borclular[0];
      const baglam = Object.assign({}, dosya, { borclu: b.taraf });
      const borcluAdi = buyuk(b.taraf.replace(/ - \d+$/, ''));
      const evraklar = await evraklariAl(dosya);
      const tebligatlar = evraklar.filter(function (e) { const t = buyuk(e.tur); return /TEBLİGAT/.test(t) && !/MAZBATA|TALEB|ÜCRET|MASRAF|MAKBUZ/.test(t); });
      const tur = b.kurum ? 'kurum' : 'kisi';
      if (!tebligatlar.length) return { deger: 'bilinmiyor', ek: { onerilenIs: onerilenIs({ tur: tur, sonuc: 'evrakYok' }) }, ozet: 'Dosyada tebligat evrakı yok' };
      /* Bankalara giden yazılar aynı gün toplu çıkar; gününde tek olan tebligat önce, yeniden eskiye */
      const gunSay = {};
      tebligatlar.forEach(function (e) { gunSay[e.onaylandigiTarih] = (gunSay[e.onaylandigiTarih] || 0) + 1; });
      const adaylar = tebligatlar.slice().sort(function (x, y) {
        return (gunSay[x.onaylandigiTarih] === 1 ? 0 : 1) - (gunSay[y.onaylandigiTarih] === 1 ? 0 : 1) || tarihSayisi(y.onaylandigiTarih) - tarihSayisi(x.onaylandigiTarih);
      });
      const evrakiCoz = async function (e) { return tebligatBelgesiCoz(await pdfMetni(await belgeAl(dosya, e, baglam)), b.taraf.replace(/ - \d+$/, '')); };
      const borcluyaMi = function (c) {
        const alici = buyuk(c.alici);
        return (alici.length >= 5 && borcluAdi.length >= 5 && (alici.indexOf(borcluAdi) === 0 || borcluAdi.indexOf(alici) === 0)) || /ÖDEME EMRİ|İCRA EMRİ/.test(buyuk(c.icerik));
      };
      let secilen = null, bakilan = 0, okunamayan = 0;
      for (const e of adaylar) {
        if (bakilan >= EN_COK_BELGE) break;
        bakilan++;
        let c;
        try { c = await evrakiCoz(e); }
        catch (hata) { if (hata && hata.kod) throw hata; okunamayan++; continue; }
        if (borcluyaMi(c)) { c.evrak = e; secilen = c; break; }
      }
      if (!secilen) return { deger: 'bilinmiyor', ek: { onerilenIs: onerilenIs({ tur: tur, sonuc: 'bilinmiyor' }) }, ozet: 'Borçluya giden tebligat evrakı bulunamadı (' + bakilan + ' tebligat evrakına bakıldı' + (okunamayan ? ', ' + okunamayan + ' tanesi okunamadı' : '') + ')' };
      const evrakTarihi = noktaliTarih(secilen.evrak.onaylandigiTarih);
      const ek = { barkod: secilen.barkod, tebligatAdresi: secilen.adres, evrakTarihi: evrakTarihi };
      if (secilen.eTebligat) {
        const maz = evraklar.filter(function (e) { return /E-TEBLİĞ MAZBATASI/.test(buyuk(e.tur)) && tarihSayisi(e.onaylandigiTarih) >= tarihSayisi(secilen.evrak.onaylandigiTarih); })
          .sort(function (x, y) { return tarihSayisi(x.onaylandigiTarih) - tarihSayisi(y.onaylandigiTarih); })[0];
        ek.onerilenIs = onerilenIs({ tur: tur, sonuc: 'etebligat' });
        return { deger: 'bilinmiyor', ek: ek, ozet: 'E-tebligat, ' + evrakTarihi + ' tarihli (barkod sorgulanamaz); ' + (maz ? 'dosyada ' + noktaliTarih(maz.onaylandigiTarih) + ' tarihli e-tebliğ mazbatası var' : 'dosyada e-tebliğ mazbatası henüz yok') };
      }
      ek.onerilenIs = onerilenIs({ tur: tur, sonuc: 'bilinmiyor' });
      if (!secilen.barkod) return { deger: 'bilinmiyor', ek: ek, ozet: evrakTarihi + ' tarihli tebligat evrakında barkod okunamadı' };
      if (uyapMi) {
        /*
         * 0.13.0: UYAP'ın kendi adresinde PTT sorgusu yok; tebligattan sonraki 60 gün içinde dosyaya giren mazbataların sayısı
         * ve tarihleri yazılır (maaş haczi tebligatındaki sayımın aynısı). pttYok: sonuç PTT'siz kaldı; aynı liste PTT sorgusu
         * olan yerde (İmza Pro) yeniden yüklenirse motor bu sorguyu yineler.
         */
        ek.pttYok = true;
        const maz = sonrakiMazbatalar(maasPlani(maasEvraklari(evraklar)).mazbatalar, gunSayisi(secilen.evrak.onaylandigiTarih));
        return { deger: 'bilinmiyor', ek: ek, ozet: evrakTarihi + ' tarihli tebligat, barkod ' + secilen.barkod + '; barkod sorgusu yalnız İmza Pro üzerinden yapılabiliyor' +
          (maz.length ? '. ' + mazbataCumlesi(maz) + ', elle bakın' : '') };
      }
      const hamPtt = await pttSorgula(secilen.barkod);
      const ptt = pttCoz(hamPtt);
      const tarih = noktaliTarih(ptt.tarih);
      const kucuk = function (s) { return metin(s).toLocaleLowerCase('tr'); };
      if (ptt.sonuc === 'teblig') {
        ek.tebligTarihi = tarih;
        ek.onerilenIs = onerilenIs({ tur: tur, sonuc: 'teblig' });
        return { deger: 'bilinmiyor', ek: ek, ozet: 'Tebliğ edildi ' + tarih + (ptt.aciklama ? ' (' + kucuk(ptt.aciklama) + ')' : '') + '. Adres: ' + secilen.adres };
      }
      if (ptt.sonuc === 'iade') {
        const kaynak = b.kurum ? 'MERSİS' : 'MERNİS';
        let kayitli = '', neden = '';
        try {
          const veri = await istek(b.kurum ? UCLAR.mersis : UCLAR.mernis, { dosyaId: dosya.dosyaId, kisiKurumId: b.kisiKurumId }, baglam);
          if (kayitYokMu(veri)) neden = 'kayıt yok';
          else {
            kayitli = kayitliAdresMetni(veri);
            if (!kayitli) {
              if (/BİLİNMİYOR/.test(buyuk(adresMetni(veri && veri.sorguSonucDVO)))) neden = 'kayıtlı adres bilinmiyor';
              else { neden = 'yanıt biçimi tanınmadı'; tani(b.kurum ? 'mersis' : 'mernis', veri); }
            }
          }
        } catch (hata) { if (hata && hata.kod) throw hata; neden = metin(hata && hata.message).slice(0, 120) || 'bilinmeyen hata'; }
        ek.kayitliAdres = kayitli;
        const k = kayitli ? adresKarsilastir(secilen.adres, kayitli) : 'karsilastirilamadi';
        ek.adresKarsilastirma = k;
        /* Şablonun gerektirdiği ek olgular */
        const olgu = { tur: tur, sonuc: 'iade', karsilastirma: k, kayitliAdreseCikmis: k === 'ayni', digerAdres: null, digerBakildi: false, arastirmaVar: false, arastirmaEvraki: '',
          kayitli: kayitli ? 'var' : (neden === 'kayıt yok' || neden === 'kayıtlı adres bilinmiyor') ? 'yok' : 'alinamadi' };
        if (!b.kurum && olgu.kayitli === 'yok') {
          /* MERNİS adresi yok: GİB ve İSKİ adresine bakılır. Bu iki sorgunun günlük ücretsiz haktan düşüp düşmediği
             ölçülmedi; düştüğü varsayılır. Sayaç önce okunur, hak yoksa ya da okunamazsa sorgu yapılmaz (araç ücretli
             sorgu başlatmaz); sonra yeniden okunup motorun sayımı düzeltilir ve fark tanıya yazılır. */
          const hakOku = async function () {
            try {
              const h = await istek(UCLAR.bakiye, { dosyaId: dosya.dosyaId }, baglam);
              return h && typeof h.sorguKalanIslemSayisi === 'number' ? h.sorguKalanIslemSayisi : null;
            } catch (hata) { if (hata && hata.kod) throw hata; return null; }
          };
          const kaynaklar = [['GİB', UCLAR.gib, 'gib'], ['İSKİ', UCLAR.iski, 'iski']];
          const once = await hakOku();
          let kalan = once === null ? 0 : once, yapilan = 0;
          let bakilanKaynak = 0;
          if (kalan < 1) ek.oneriNotu = once === null ? 'Kalan ücretsiz hak okunamadığı için GİB ve İSKİ adresi sorgulanmadı' : 'Dosyanın günlük ücretsiz hakkı bittiği için GİB ve İSKİ adresi sorgulanmadı';
          for (let i = 0; i < kaynaklar.length && !olgu.digerAdres && kalan > 0; i++) {
            try {
              const v = await istek(kaynaklar[i][1], { dosyaId: dosya.dosyaId, kisiKurumId: b.kisiKurumId }, baglam);
              yapilan++; kalan--;
              bakilanKaynak++;
              if (kayitYokMu(v)) continue;
              const m = digerAdresMetni(v);
              if (m) olgu.digerAdres = { kaynak: kaynaklar[i][0], adres: m };
              else { tani(kaynaklar[i][2], v); bakilanKaynak--; }
            } catch (hata) { if (hata && hata.kod) throw hata; }
          }
          olgu.digerBakildi = bakilanKaynak === kaynaklar.length;
          if (yapilan) {
            const sonra = await hakOku();
            if (sonra !== null) { dosya.kalanHak = sonra; dosya.hakYenilendi = true; hakBilgi = { dosyaId: dosya.dosyaId, kalan: sonra, kesin: true, an: simdi() }; }
            else if (hakBilgi && hakBilgi.dosyaId === dosya.dosyaId) { hakBilgi.kalan -= yapilan; hakBilgi.kesin = false; }
            if (kesif.length >= 60) kesif.shift();
            kesif.push({ kalem: 'digerAdresHak', once: once, sonra: sonra, sorgu: yapilan });
          }
        }
        if (b.kurum && olgu.kayitli === 'var') {
          if (k === 'farkli') {
            /* Son tebligat başka adrese çıkmış: daha önce MERSİS adresine tebligat çıkmış mı (en çok iki eski evrak) */
            const eskiler = adaylar.filter(function (e) { return e !== secilen.evrak && tarihSayisi(e.onaylandigiTarih) <= tarihSayisi(secilen.evrak.onaylandigiTarih); })
              .sort(function (x, y) { return tarihSayisi(y.onaylandigiTarih) - tarihSayisi(x.onaylandigiTarih); }).slice(0, 2);
            for (let i = 0; i < eskiler.length && !olgu.kayitliAdreseCikmis; i++) {
              try {
                const c = await evrakiCoz(eskiler[i]);
                if (borcluyaMi(c) && c.adres && adresKarsilastir(c.adres, kayitli) === 'ayni') olgu.kayitliAdreseCikmis = true;
              } catch (hata) { if (hata && hata.kod) throw hata; }
            }
          }
          const ar = evraklar.filter(function (e) { return ARASTIRMA_EVRAKI.test(buyuk(e.tur)); });
          olgu.arastirmaVar = ar.length > 0;
          if (ar.length) olgu.arastirmaEvraki = metin(ar[0].tur) + ', ' + noktaliTarih(ar[0].onaylandigiTarih);
          /* Evrak adları kişisel veri içermez; araştırma evrakının gerçek adını öğrenmek için tanıya yazılır */
          const turler = [];
          evraklar.forEach(function (e) { const t = metin(e.tur); if (t && turler.indexOf(t) === -1) turler.push(t); });
          if (kesif.length >= 60) kesif.shift();
          kesif.push({ kalem: 'evrakTurleri', turler: turler.slice(0, 80) });
        }
        ek.onerilenIs = onerilenIs(olgu);
        const cumle = k === 'ayni' ? kaynak + ' adresinden iade döndü.'
          : k === 'farkli' ? 'Tebligat ' + kaynak + ' adresine gitmemiş. ' + kaynak + ' adresi: ' + kayitli + '.'
          : k === 'benzer' ? 'Tebligat adresi ' + kaynak + ' adresine benziyor, elle karşılaştırın. ' + kaynak + ' adresi: ' + kayitli + '.'
          : kayitli ? kaynak + ' adresiyle karşılaştırılamadı, elle bakın. ' + kaynak + ' adresi: ' + kayitli + '.'
          : kaynak + ' adresi alınamadı (' + neden + ').';
        return { deger: 'bilinmiyor', ek: ek, ozet: 'İade ' + tarih + (ptt.aciklama ? ' (' + kucuk(ptt.aciklama) + ')' : '') + '. ' + cumle + ' Tebligat adresi: ' + secilen.adres };
      }
      if (ptt.sonuc === 'yolda') ek.onerilenIs = onerilenIs({ tur: tur, sonuc: 'yolda' });
      if (ptt.sonuc === 'yolda') return { deger: 'bilinmiyor', ek: ek, ozet: 'Tebligat yolda: ' + kucuk(ptt.aciklama) + ' ' + tarih + '. Adres: ' + secilen.adres };
      if (hamPtt) tani('ptt', hamPtt);
      return { deger: 'bilinmiyor', ek: ek, ozet: evrakTarihi + ' tarihli tebligat; PTT\'de kaydı yok ya da barkod sorgulanamadı (eski tebligatlarda olur). Adres: ' + secilen.adres };
    }

    /*
     * Kapanma kontrolü: (1) borç ödenmiş mi, (2) haciz isteme süresi dolmak üzere mi.
     * İki istek atar (dosya ayrıntısı, evrak listesi); ikisi de ücretsiz haktan düşmez.
     * Tebliğ tarihi aynı çalıştırmadaki tebligat sonucundan alınır; yoksa tebligat
     * evrakının tarihi kullanılır ve bu açıkça yazılır.
     */
    async function kapanmaSorgula(dosya, is) {
      const ek = {}, parcalar = [];
      const a = await istek(UCLAR.ayrinti, { dosyaId: dosya.dosyaId }, dosya);
      const odeme = odemeDurumu(a);
      if (odeme) { ek.tahsilat = odeme.tahsilat; ek.toplam = odeme.toplam; ek.kalan = odeme.kalan; ek.isaret = odeme.isaret; parcalar.push(odeme.metin); }
      else { tani('ayrinti', a); parcalar.push('Ödeme bilgisi okunamadı'); }
      const evraklar = await evraklariAl(dosya);
      const teb = is && is.sonuc && is.sonuc.tebligat && is.sonuc.tebligat.ek ? is.sonuc.tebligat.ek : null;
      let tebligGunu = teb && teb.tebligTarihi ? gunSayisi(teb.tebligTarihi) : null;
      const kesin = tebligGunu !== null;
      if (!kesin) {
        const gunler = evraklar.filter(function (e) { const t = buyuk(e.tur); return /TEBLİGAT/.test(t) && !/MAZBATA|TALEB|ÜCRET|MASRAF|MAKBUZ/.test(t); }).map(function (e) { return gunSayisi(e.onaylandigiTarih); }).filter(function (g) { return g !== null; });
        /* Tebliğ, en eski tebligat evrakından önce olamaz: en erken dolma tarihini verir */
        if (gunler.length) tebligGunu = Math.min.apply(null, gunler);
      }
      const bugun = Math.floor(simdi() / 86400000);
      const sure = sureDurumu(evraklar, tebligGunu, kesin, bugun);
      if (sure.sureSonu) ek.sureSonu = sure.sureSonu;
      if (sure.isaret) ek.isaret = ek.isaret ? ek.isaret + ', ' + sure.isaret : sure.isaret;
      parcalar.push(sure.metin);
      return { deger: 'bilinmiyor', ek: ek, ozet: parcalar.join('. ') + '.' };
    }

    /*
     * Avans iadesi: avans iade talebi gönderilmiş dosyada iade yapılmış mı.
     *  1. Talep bulunur: evrak adından, yoksa talep evraklarının içeriğinden, o da yoksa avans iadesi tensibinden ya da
     *     Excel'deki talep tarihinden. Talepte yazan IBAN ve talebi imzalayan avukat da okunur.
     *  2. Talepten sonraki reddiyat makbuzları açılır (talep bulunamadıysa en yeniler). Masraf ödemeleri (PTT, harç)
     *     elenir; kalanların kaynağı olan tahsilatın makbuzu açılıp türüne bakılır (reddiyatTuru).
     *  3. İade reddiyatının banka dekontu aranır: aynı tutar, aynı IBAN ya da alıcı.
     *  4. İade yoksa müdürlüğün talebe verdiği karar (tensip) okunur ve Tahsilat/Reddiyat sekmesiyle karşılaştırılır.
     * Yalnız okur; ücretsiz haktan düşen hiçbir sorgu yapmaz. Kapalı dosyada da çalışır.
     */
    async function avansIadeSorgula(dosya, is) {
      const ham = await evraklariAl(dosya, AVANS_EVRAK_SAYFASI);
      const liste = avansEvraklari(ham);
      const sinifli = function (s) { return liste.filter(function (e) { return e.asinif === s && e.gun !== null; }).sort(function (x, y) { return y.gun - x.gun; }); };
      const bugun = Math.floor(simdi() / 86400000);
      const r = { durum: '', iadeTarihi: '', iadeTutari: null, alici: '', iban: '', dekont: '', talepTarihi: '', bekleme: null, talepEvraki: '', karar: '', aciklama: '', kaynak: '', reddiyatTarihi: '', reddiyatTutari: null, not: '' };
      const notlar = [];
      const tl = function (n) { return typeof n === 'number' ? para(n) + ' TL' : 'tutarı okunamayan'; };
      const tutari = function (c) { return c.verilecek !== null ? c.verilecek : c.tutar; };
      const oku = async function (e) {
        try { return (await belgeMetni(dosya, e, dosya)).duz; }
        catch (hata) { if (hata && hata.kod) throw hata; return null; }
      };
      const bitir = function () {
        if (ham.tamam === false) notlar.push('Evrak listesinin ilk ' + AVANS_EVRAK_SAYFASI + ' sayfası okundu; listenin devamında başka evrak olabilir.');
        r.not = notlar.join(' ');
        return { deger: 'bilinmiyor', ozet: avansOzeti(r), ek: { durum: r.durum, satir: r } };
      };

      /* 1. Avans iade talebi */
      let talep = null;
      const adli = sinifli('talep'), genel = sinifli('genelTalep'), avansTensipleri = sinifli('tensipAvans');
      if (adli.length) {
        const yeni = adli[0], ilk = adli[adli.length - 1];
        /* Adından tanınan talebin metni (IBAN, imzalayan) yalnız gerekirse okunur: alıcısı avansı yatıran olmayan bir reddiyat çıkarsa */
        talep = { gun: yeni.gun, ilkGun: ilk.gun, tarih: yeni.tarih, tur: yeni.tur, ibanlar: [], imzalayan: '', belge: yeni };
        if (adli.length > 1) notlar.push(adli.length + ' avans iade talebi var; ilki ' + ilk.tarih + '.');
      } else {
        let bakilan = 0, okunamayan = 0;
        for (const e of genel) {
          if (bakilan >= AVANS_EN_COK_TALEP) break;
          bakilan++;
          const d = await oku(e);
          if (d === null) { okunamayan++; continue; }
          const c = avansTalebiCoz(d);
          if (!c.avansMi) continue;
          talep = { gun: e.gun, ilkGun: e.gun, tarih: e.tarih, tur: e.tur, ibanlar: c.ibanlar, imzalayan: c.imzalayan };
          break;
        }
        if (!talep) {
          const listeGun = is && is.talepTarihi ? gunSayisi(is.talepTarihi) : null;
          if (avansTensipleri.length) {
            const t = avansTensipleri[avansTensipleri.length - 1];
            talep = { gun: t.gun, ilkGun: t.gun, tarih: t.tarih, tur: 'Avans iadesi tensibi (talep evrakı bulunamadı)', ibanlar: [], imzalayan: '' };
          } else if (listeGun !== null) {
            talep = { gun: listeGun, ilkGun: listeGun, tarih: gundenTarih(listeGun), tur: 'Excel listesindeki talep tarihi (talep evrakı bulunamadı)', ibanlar: [], imzalayan: '' };
          }
          const bakildi = bakilan ? 'Son ' + bakilan + ' talep evrakının içeriğine bakıldı' + (okunamayan ? ' (' + okunamayan + ' tanesi okunamadı)' : '') + ', avans iadesi talebi çıkmadı.' : 'Dosyada içeriğine bakılacak talep evrakı yok.';
          notlar.push(bakildi + (genel.length > bakilan ? ' Daha eski ' + (genel.length - bakilan) + ' talep evrakına bakılmadı.' : ''));
          /* Talebin evrak listesindeki adı öğrenilsin diye evrak türleri (yalnız tür adları) tanı kaydına yazılır; kayıt dolmasın diye en çok üç dosya için */
          if (avansTaniSayisi < 3) {
            avansTaniSayisi++;
            const turler = [];
            ham.forEach(function (e) { const t = metin(e && e.tur); if (t && turler.indexOf(t) === -1) turler.push(t); });
            if (kesif.length >= 60) kesif.shift();
            kesif.push({ kalem: 'avansEvrakTurleri', turler: turler.slice(0, 80) });
          }
        }
      }
      if (talep) { r.talepTarihi = talep.tarih; r.talepEvraki = talep.tur; }

      /* 2. Reddiyat makbuzları: talepten sonrakiler, yeniden eskiye */
      const baslangic = talep ? talep.ilkGun : null;
      const tumMakbuzlar = sinifli('reddiyat');
      const makbuzlar = tumMakbuzlar.filter(function (e) { return baslangic === null || e.gun >= baslangic; });
      const tahsilatlar = sinifli('tahsilat'), dekontlar = sinifli('dekont');
      const tahsilatOnbellek = new Map(), dekontOnbellek = new Map();
      let acilanTahsilat = 0, acilanDekont = 0, bakilanMakbuz = 0, okunamayanMakbuz = 0, masraf = 0, alacak = 0;
      /* Reddiyatın kaynağı olan tahsilatın makbuzu: tarihi uyan tahsilat makbuzları açılır, sistem numarası tutan alınır */
      const kaynakBul = async function (c) {
        for (const k of c.kaynaklar) {
          const g = gunSayisi(k.tarih);
          if (g === null) continue;
          const adaylar = tahsilatlar.filter(function (t) { return Math.abs(t.gun - g) <= 1; }).sort(function (x, y) { return Math.abs(x.gun - g) - Math.abs(y.gun - g); });
          for (const t of adaylar) {
            let tc = tahsilatOnbellek.get(t.evrakId);
            if (tc === undefined) {
              if (acilanTahsilat >= AVANS_EN_COK_TAHSILAT) break;
              acilanTahsilat++;
              const d = await oku(t);
              tc = d === null ? null : tahsilatMakbuzuCoz(d);
              tahsilatOnbellek.set(t.evrakId, tc);
            }
            if (!tc) continue;
            if (tc.no && tc.no === k.no) return { t: tc, k: k };
            if (!tc.no && adaylar.length === 1 && tc.tutar !== null && k.tutar !== null && Math.abs(tc.tutar - k.tutar) < 0.005) return { t: tc, k: k };
          }
        }
        return null;
      };
      const borcluMu = async function (ad) {
        let l;
        try { l = await borclulariAl(dosya); } catch (hata) { if (hata && hata.kod) throw hata; return null; }
        return l.some(function (b) { const a = b.taraf.split(' - ')[0]; return (adAnahtari(a).length >= 4 && adAnahtari(a) === adAnahtari(ad)) || adEslesir(a, ad); });
      };
      const iadeler = [], belirsizler = [];
      for (const e of makbuzlar) {
        if (bakilanMakbuz >= AVANS_EN_COK_MAKBUZ) break;
        bakilanMakbuz++;
        const d = await oku(e);
        const c = d === null ? null : reddiyatMakbuzuCoz(d);
        if (!c || (!c.makbuzMu && tutari(c) === null && !c.alici)) { okunamayanMakbuz++; continue; }
        if (reddiyatMasrafMi(c)) { masraf++; continue; }
        const acik = /AVANS/.test(c.aciklama) && /İADE/.test(c.aciklama);
        const k = acik ? null : await kaynakBul(c);
        const s = reddiyatTuru(c, k ? k.t : null);
        if (s.tur === 'diger') { alacak++; continue; }
        const x = { evrak: e, c: c, kaynak: k, tarih: c.tarih || e.tarih, neden: '', belirsizlik: '', dekont: '' };
        let tur = s.tur;
        if (tur !== 'iade') {
          /* Alıcı avansı yatıran değilse ya da kaynak doğrulanamadıysa talepteki IBAN'a ve talebi imzalayan avukata bakılır */
          if (talep && talep.belge) {
            const tm = await oku(talep.belge);
            talep.belge = null;
            if (tm !== null) { const tc = avansTalebiCoz(tm); talep.ibanlar = tc.ibanlar; talep.imzalayan = tc.imzalayan; }
          }
          if (talep && c.iban && talep.ibanlar.indexOf(c.iban) !== -1) { tur = 'iade'; x.neden = 'Reddiyat, talepte yazan IBAN\'a yapılmış.'; }
          else if (tur === 'ucuncu' && talep && talep.imzalayan && adEslesir(c.alici, talep.imzalayan)) { tur = 'iade'; x.neden = 'Alıcı, talebi imzalayan avukat.'; }
          else if (tur === 'bilinmiyor' && s.ayniKisi && (await borcluMu(c.alici)) === false) { tur = 'iade'; x.neden = 'Kaynağı olan tahsilat makbuzu bulunamadı; alıcı parayı yatıran kişi ve borçlu değil.'; }
        } else if (acik) x.neden = 'Makbuzun açıklamasında avans iadesi yazıyor.';
        if (tur === 'iade') { iadeler.push(x); continue; }
        x.belirsizlik = x.tarih + ' tarihli ' + tl(tutari(c)) + ' reddiyat: ' + (tur === 'ucuncu'
          ? 'kaynağı masraf avansı ama alıcı avansı yatıran kişi değil (üçüncü kişiye masraf ödemesi olabilir).'
          : 'kaynağı olan tahsilat makbuzu bulunamadı; avans iadesi mi başka bir ödeme mi ayırt edilemedi.');
        belirsizler.push(x);
      }
      const makbuzOzeti = function () {
        if (!bakilanMakbuz) return (talep ? 'Talepten sonra' : 'Dosyada') + ' reddiyat makbuzu yok.';
        const p = [];
        if (masraf) p.push(masraf + ' masraf ödemesi (PTT, harç)');
        if (alacak) p.push(alacak + ' alacak ödemesi');
        if (okunamayanMakbuz) p.push(okunamayanMakbuz + ' okunamadı');
        return (talep ? 'Talepten sonraki ' : 'En yeni ') + bakilanMakbuz + ' reddiyat makbuzuna bakıldı' + (p.length ? ': ' + p.join(', ') : '') + '.' +
          (makbuzlar.length > bakilanMakbuz ? ' Daha eski ' + (makbuzlar.length - bakilanMakbuz) + ' makbuza bakılmadı.' : '');
      };
      const kaynakMetni = function (x) {
        if (x.kaynak) return x.kaynak.k.tarih + ' tarihli ' + tl(x.kaynak.k.tutar) + (x.kaynak.t.avansMi ? ' masraf avansı tahsilatı' : ' tahsilat') + ' (' + x.kaynak.k.no + ')';
        const k = x.c.kaynaklar[0];
        return k ? k.tarih + ' tarihli ' + tl(k.tutar) + ' tahsilat (' + k.no + '), türü doğrulanamadı' : '';
      };
      const doldur = function (x) { r.alici = x.c.alici; r.iban = x.c.iban; r.aciklama = x.c.aciklama; r.kaynak = kaynakMetni(x); };

      /* 3. İade reddiyatının banka dekontu */
      if (iadeler.length) {
        let bakilmayan = 0;
        for (const x of iadeler) {
          const tutar = tutari(x.c);
          const adaylar = dekontlar.filter(function (d) { return d.gun >= x.evrak.gun && d.gun <= x.evrak.gun + AVANS_DEKONT_GUN; })
            .sort(function (a, b) { return (b.ust === x.evrak.evrakId ? 1 : 0) - (a.ust === x.evrak.evrakId ? 1 : 0) || a.gun - b.gun; });
          for (const d of adaylar) {
            let dc = dekontOnbellek.get(d.evrakId);
            if (dc === undefined) {
              if (acilanDekont >= AVANS_EN_COK_DEKONT) { bakilmayan++; continue; }
              acilanDekont++;
              const m = await oku(d);
              dc = m === null ? null : dekontCoz(m);
              dekontOnbellek.set(d.evrakId, dc);
            }
            if (!dc || dc.kullanildi) continue;
            const tutarUyar = tutar !== null && dc.tutar !== null && Math.abs(dc.tutar - tutar) < 0.005;
            const kisiUyar = (!!dc.iban && dc.iban === x.c.iban) || adEslesir(dc.alici, x.c.alici) || (adAnahtari(dc.alici).length >= 4 && adAnahtari(dc.alici) === adAnahtari(x.c.alici)) || (!dc.iban && !dc.alici);
            if (tutarUyar && kisiUyar) { dc.kullanildi = true; x.dekont = dc.tarih + (dc.saat ? ' ' + dc.saat : ''); break; }
          }
        }
        const ana = iadeler[0];
        doldur(ana);
        r.iadeTarihi = ana.tarih; r.dekont = ana.dekont;
        r.iadeTutari = iadeler.reduce(function (t, x) { return t + (tutari(x.c) || 0); }, 0);
        r.durum = iadeler.every(function (x) { return x.dekont; }) ? AVANS_DURUM.yapildi : AVANS_DURUM.dekontYok;
        if (iadeler.length > 1) notlar.push(iadeler.length + ' iade reddiyatı: ' + iadeler.map(function (x) { return x.tarih + ' ' + tl(tutari(x.c)) + (x.dekont ? '' : ' (dekont yok)'); }).join('; ') + '.');
        if (ana.neden) notlar.push(ana.neden);
        if (r.durum === AVANS_DURUM.dekontYok) notlar.push('Reddiyat makbuzu kesilmiş ama aynı tutarlı banka dekontu dosyada görünmüyor: para henüz gönderilmemiş ya da elden / posta ile ödenmiş olabilir.' + (bakilmayan ? ' ' + bakilmayan + ' dekonta bakılmadı.' : ''));
        if (!talep) notlar.unshift('Avans iade talebi evrakı bulunamadı; iade reddiyattan tespit edildi.');
        if (belirsizler.length) notlar.push('Ayrıca türü belirlenemeyen ' + belirsizler.length + ' reddiyat var: ' + belirsizler[0].belirsizlik);
        return bitir();
      }

      /* 4. İade yok: belirsiz reddiyat, müdürlük kararı, Tahsilat/Reddiyat sekmesi */
      if (belirsizler.length || okunamayanMakbuz) {
        r.durum = AVANS_DURUM.belirsiz;
        if (belirsizler.length) {
          const x = belirsizler[0];
          doldur(x);
          r.reddiyatTarihi = x.tarih; r.reddiyatTutari = tutari(x.c);
          belirsizler.forEach(function (b) { notlar.push(b.belirsizlik); });
        } else notlar.push(okunamayanMakbuz + ' reddiyat makbuzu okunamadı; avans iadesi olup olmadığı anlaşılamadı.');
      } else if (talep) {
        r.durum = AVANS_DURUM.yapilmadi;
        r.bekleme = Math.max(0, bugun - talep.gun);
      } else r.durum = AVANS_DURUM.talepYok;
      notlar.push(makbuzOzeti());

      if (talep) {
        /* Müdürlüğün talebe verdiği karar: önce avans iadesi tensibi, yoksa talepten sonraki ilk tensipler */
        const tensipler = avansTensipleri.filter(function (t) { return t.gun >= talep.ilkGun; }).sort(function (x, y) { return y.gun - x.gun; })
          .concat(sinifli('tensip').filter(function (t) { return t.gun >= talep.gun && t.gun <= talep.gun + AVANS_TENSIP_GUN; }).sort(function (x, y) { return x.gun - y.gun; }));
        for (const t of tensipler.slice(0, AVANS_EN_COK_TENSIP)) {
          const d = await oku(t);
          if (d === null) continue;
          const c = avansKarariCoz(d);
          if (!c.karar) continue;
          r.karar = t.tarih + ': ' + c.karar;
          break;
        }
        if (!r.karar && r.durum === AVANS_DURUM.yapilmadi) notlar.push(tensipler.length ? 'Talepten sonraki tensiplerde avansla ilgili karar bulunamadı.' : 'Talepten sonra tensip (müdürlük kararı) yok.');
      }

      /*
       * Evrak listesinde makbuzu görünmeyen reddiyat var mı: Tahsilat/Reddiyat sekmesiyle karşılaştırma (yanıt biçimi
       * doğrulanmadı, yalnız uyarı üretir). Yalnız sonucu değiştirebileceği yerde sorulur ("iade yapılmamış" denecekse);
       * yanıt üç kez tanınmadıysa bu oturumda bir daha sorulmaz, boşa istek atılmaz.
       */
      if (r.durum !== AVANS_DURUM.yapilmadi || (tahRedTaniSayisi >= 3 && !tahRedTanindi)) return bitir();
      try {
        const v = await istek(UCLAR.tahRed, { dosyaId: dosya.dosyaId, dosyaTurKod: dosya.dosyaTurKod }, dosya);
        const t = tahRedTara(v);
        if (!t.satir) { if (tahRedTaniSayisi < 3) { tahRedTaniSayisi++; tani('tahRed', v); } }
        else {
          tahRedTanindi = true;
          const gorulen = tumMakbuzlar.map(function (e) { return e.gun; });
          const fazla = t.reddiyatlar.filter(function (x) {
            return x.gun !== null && (baslangic === null || x.gun >= baslangic) && !gorulen.some(function (g) { return Math.abs(g - x.gun) <= 1; }) && !/PTT|TEBLİGAT|ÜCRET|HARÇ|HARC/.test(buyuk(x.metin));
          });
          if (fazla.length) {
            if (r.durum === AVANS_DURUM.yapilmadi) { r.durum = AVANS_DURUM.belirsiz; r.bekleme = null; }
            notlar.push('Tahsilat/Reddiyat sekmesinde evrak listesinde makbuzu görünmeyen ' + fazla.length + ' reddiyat var (' + fazla.slice(0, 3).map(function (x) { return x.tarih + ' ' + tl(x.tutar); }).join('; ') + '); elle bakın.');
          }
        }
      } catch (hata) { if (hata && hata.kod) throw hata; }
      return bitir();
    }

    /*
     * Haciz tarihleri: dosyanın evrak listesindeki haciz evrakları (taşıt mahrumiyet, taşınmaz şerh ekleme yazısı, 89/1
     * haciz ihbarnamesi, banka haciz yazısı, maaş haczi yazısı, dosya alacağına haciz) türlerinden bulunur; gerekenlerin
     * içeriği okunur: mahrumiyet eklenmiş mi kaldırılmış mı, ihbarnamenin muhatabı banka mı, "Haciz Karar Yazısı" maaş
     * haczi mi. Tarihler evrakın UYAP'taki tarihidir; aynı kalemde birden çok tarih eskiden yeniye " / " ile yazılır.
     * Yalnız okur; borçlu listesini istemez (çok borçlu dosyada da çalışır), ücretsiz haktan düşen sorgu yapmaz.
     */
    async function hacizSorgula(dosya) {
      const ham = await evraklariAl(dosya, HACIZ_EVRAK_SAYFASI);
      const liste = [], tarihsiz = [], diger = [];
      ham.forEach(function (e) {
        if (!e) return;
        const s = evrakSade(e);
        const sinif = hacizEvrakSinifi(s.tur);
        if (!sinif) {
          if (/HACİZ|HACZ|ŞERH|İHBARNAME/.test(buyuk(s.tur)) && !/TALEB|TALEP|TENSİP|MASRAF|MAKBUZ|HARÇ|HARC|TEBLİGAT|MAZBATA/.test(buyuk(s.tur))) diger.push(s);
          return;
        }
        s.hsinif = sinif;
        if (s.gun === null) tarihsiz.push(s); else liste.push(s);
      });
      const sinifi = function (ad) { return liste.filter(function (e) { return e.hsinif === ad; }).sort(function (x, y) { return y.gun - x.gun; }); };
      const tarihListesi = function (l) { return gunleriYaz(l.map(function (e) { return e.gun; })); };
      const ayrintiYaz = function (l) { return l.sort(function (x, y) { return x.gun - y.gun; }).map(function (x) { return x.metin; }).join(' / '); };
      const r = { arac: '', aracAyrinti: '', tasinmaz: '', tasinmazAyrinti: '', banka: '', bankaIhbarname: '', bankaYazi: '', bankaAyrinti: '', maas: '', maasAyrinti: '', dosyaAlacagi: '', dosyaAlacagiAyrinti: '', diger891: '', digerEvrak: '', not: '' };
      const notlar = [];
      const oku = async function (e, secenek) {
        try { return await belgeMetni(dosya, e, dosya, secenek); }
        catch (hata) { if (hata && hata.kod) throw hata; return null; }
      };

      /* 1. Araç: taşıt mahrumiyet evrakının içeriği ekleme mi kaldırma mı söyler */
      const araclar = sinifi('aracSerh'), aracEkleme = [], aracAyr = [], aracOkunamayan = [];
      for (let i = 0; i < araclar.length && i < HACIZ_EN_COK_ARAC; i++) {
        const e = araclar[i], b = await oku(e), c = b ? aracSerhCoz(b.duz) : null;
        if (!c || !c.islem) { aracOkunamayan.push(e); continue; }
        const plaka = c.plakalar.length ? ' (' + c.plakalar.join(', ') + ')' : '';
        if (c.islem === 'kaldirma') { aracAyr.push({ gun: e.gun, metin: e.tarih + ' mahrumiyet kaldırıldı' + plaka }); continue; }
        if (c.serhTuru && !/HACİZ/.test(buyuk(c.serhTuru))) { aracAyr.push({ gun: e.gun, metin: e.tarih + ' ' + c.serhTuru + ' şerhi eklendi' + plaka + ' (haciz değil)' }); continue; }
        aracEkleme.push(e);
        aracAyr.push({ gun: e.gun, metin: e.tarih + ' ' + (c.serhTuru ? c.serhTuru + ' şerhi' : 'mahrumiyet') + ' eklendi' + plaka });
      }
      r.arac = tarihListesi(aracEkleme);
      r.aracAyrinti = ayrintiYaz(aracAyr);
      if (aracOkunamayan.length) notlar.push(aracOkunamayan.length + ' taşıt mahrumiyet evrakı okunamadı (' + tarihListesi(aracOkunamayan) + '); ekleme mi kaldırma mı elle bakın.');
      if (araclar.length > HACIZ_EN_COK_ARAC) notlar.push('Taşıt mahrumiyet evraklarının en yeni ' + HACIZ_EN_COK_ARAC + ' tanesi okundu; daha eski ' + (araclar.length - HACIZ_EN_COK_ARAC) + ' evrak (' + tarihListesi(araclar.slice(HACIZ_EN_COK_ARAC)) + ') okunmadı.');

      /* 2. Taşınmaz: şerh ekleme yazılarının tarihi; şerh türü ve taşınmazlar birkaç yazının içeriğinden */
      const tYazi = sinifi('tasinmazYazi'), tCevap = sinifi('tasinmazCevap'), tKaldirma = sinifi('tasinmazKaldirma'), tAyr = [];
      r.tasinmaz = tarihListesi(tYazi);
      for (let i = 0; i < tYazi.length && i < HACIZ_EN_COK_TASINMAZ; i++) {
        const e = tYazi[i], b = await oku(e, { veri: true });
        const c = b && b.veri ? tasinmazSerhCoz(b.veri) : null;
        if (!c || (!c.serh && !c.tasinmazlar.length)) continue;
        tAyr.push({ gun: e.gun, metin: e.tarih + ' ' + (c.serh || 'şerh') + (c.tasinmazlar.length ? ': ' + c.tasinmazlar.join('; ') + (c.toplam > c.tasinmazlar.length ? '; …' : '') : '') });
        if (c.serh && !/HACİZ/.test(buyuk(c.serh))) notlar.push(e.tarih + ' tarihli taşınmaz şerh yazısının şerh türü "' + c.serh + '"; haciz olmayabilir.');
      }
      r.tasinmazAyrinti = ayrintiYaz(tAyr);
      if (tYazi.length) {
        notlar.push(tCevap.length ? 'Tapu müdürlüğü cevabı: ' + tCevap.length + ' evrak (' + tarihListesi(tCevap) + ').' : 'Taşınmaz şerh yazısına tapu müdürlüğü cevabı dosyada görünmüyor.');
        if (tYazi.length > tAyr.length) notlar.push(tYazi.length + ' taşınmaz şerh yazısından ' + tAyr.length + ' tanesinin içeriği okundu.');
      }
      if (tKaldirma.length) notlar.push('Taşınmaz şerh kaldırma evrakı: ' + tarihListesi(tKaldirma) + '.');

      /* 3. 89/1 haciz ihbarnamesi: muhatabı banka mı, içeriğinden; aynı günün ihbarnamelerinden en çok ikisi okunur */
      const ihb = sinifi('ihbarname'), ihbGunleri = [], bankaGun = [], belirsizGun = [], bankaAyr = [], digerAyr = [], kismiGun = [], sinirGun = [];
      ihb.forEach(function (e) { if (ihbGunleri.indexOf(e.gun) === -1) ihbGunleri.push(e.gun); });
      let ihbOkunan = 0;
      for (const g of ihbGunleri) {
        /* Okuma sınırı dolduysa kalan (daha eski) günlerin ihbarnamesi açılmaz; "okunamadı" değil "açılmadı" diye bildirilir */
        if (ihbOkunan >= HACIZ_EN_COK_IHBARNAME) { sinirGun.push(g); continue; }
        const gunun = ihb.filter(function (e) { return e.gun === g; });
        let banka = false, baska = false, okunan = 0;
        for (let i = 0; i < gunun.length && i < 2 && ihbOkunan < HACIZ_EN_COK_IHBARNAME; i++) {
          ihbOkunan++;
          const b = await oku(gunun[i], { veri: true });
          const c = b ? ihbarnameCoz(b.veri, b.duz) : null;
          if (!c || !c.okundu) continue;
          okunan++;
          if (c.banka) { if (!banka) bankaAyr.push({ gun: g, metin: gunun[i].tarih + ': ' + c.muhatap }); banka = true; }
          else { digerAyr.push({ gun: g, metin: gunun[i].tarih + ' ' + c.muhatap }); baska = true; }
        }
        if (banka) bankaGun.push(g);
        if (!banka && !baska) belirsizGun.push(g);
        else if (gunun.length > okunan) kismiGun.push(gundenTarih(g) + ' (' + gunun.length + ' ihbarnameden ' + okunan + ')');
      }
      r.bankaIhbarname = gunleriYaz(bankaGun);
      r.diger891 = ayrintiYaz(digerAyr);
      if (belirsizGun.length) notlar.push('Muhatabı okunamayan haciz ihbarnamesi: ' + gunleriYaz(belirsizGun) + '; banka mı değil mi elle bakın.');
      const ihbCevap = sinifi('ihbarnameCevap');
      if (ihbCevap.length) notlar.push('89/1 haciz ihbarnamesine ' + ihbCevap.length + ' cevap evrakı var (ilki ' + ihbCevap[ihbCevap.length - 1].tarih + ', sonuncusu ' + ihbCevap[0].tarih + ').');
      if (kismiGun.length) notlar.push('Aynı günün haciz ihbarnamelerinin hepsi okunmadı: ' + kismiGun.join(', ') + '.');
      if (sinirGun.length) notlar.push('Haciz ihbarnamelerinin en yeni ' + HACIZ_EN_COK_IHBARNAME + ' tanesi açıldı; şu günlerin ihbarnamesi açılmadı: ' + gunleriYaz(sinirGun) + '; banka mı değil mi elle bakın.');

      /* 4. Banka haciz yazısı: evrak türünden */
      const bYazi = sinifi('bankaYazi');
      r.bankaYazi = tarihListesi(bYazi);
      r.banka = gunleriYaz(bankaGun.concat(bYazi.map(function (e) { return e.gun; })));
      r.bankaAyrinti = ayrintiYaz(bankaAyr);

      /* 5. Maaş haczi: "Haciz Karar Yazısı" içeriği maaş haczi müzekkeresi mi */
      const mYazi = sinifi('maasYazi'), maasGun = [], maasAyr = [], maasOkunamayan = [];
      let maasDisi = 0;
      for (let i = 0; i < mYazi.length && i < HACIZ_EN_COK_MAAS; i++) {
        const e = mYazi[i], b = await oku(e, { veri: true });
        if (!b) { maasOkunamayan.push(e); continue; }
        const c = maasMuzekkereCoz(b.duz);
        if (!c.maasMi) { maasDisi++; continue; }
        maasGun.push(e.gun);
        /* Şablonlu yazıda işveren veri bölümündedir (metin yer tutucudur); şablonsuz yazıda metinden okunur */
        const sablonlu = !!b.veri && Object.keys(b.veri).length > 0;
        const isveren = sablonlu ? metin((b.veri.kurum_FirmaAdi || [])[0]) : isverenAdi(c.isverenler);
        maasAyr.push({ gun: e.gun, metin: e.tarih + (isveren ? ' ' + isveren : '') });
      }
      r.maas = gunleriYaz(maasGun);
      r.maasAyrinti = ayrintiYaz(maasAyr);
      if (maasOkunamayan.length) notlar.push(maasOkunamayan.length + ' "Haciz Karar Yazısı" okunamadı (' + tarihListesi(maasOkunamayan) + '); maaş haczi olabilir, elle bakın.');
      if (maasDisi) notlar.push(maasDisi + ' "Haciz Karar Yazısı" maaş haczi yazısı değil.');
      if (mYazi.length > HACIZ_EN_COK_MAAS) notlar.push('"Haciz Karar Yazısı" evraklarının en yeni ' + HACIZ_EN_COK_MAAS + ' tanesi okundu; daha eski ' + (mYazi.length - HACIZ_EN_COK_MAAS) + ' evrak (' + tarihListesi(mYazi.slice(HACIZ_EN_COK_MAAS)) + ') okunmadı.');

      /* 6. Dosya alacağına haciz: tarihi türünden, haczedilen dosyalar içeriğinden */
      const dYazi = sinifi('dosyaAlacagi'), dKaldirma = sinifi('dosyaAlacagiKaldirma'), dAyr = [];
      r.dosyaAlacagi = tarihListesi(dYazi);
      for (let i = 0; i < dYazi.length && i < HACIZ_EN_COK_DOSYA; i++) {
        const e = dYazi[i], b = await oku(e), c = b ? dosyaAlacagiCoz(b.duz) : null;
        if (c && c.dosyalar.length) dAyr.push({ gun: e.gun, metin: e.tarih + ': ' + c.dosyalar.join(', ') });
      }
      r.dosyaAlacagiAyrinti = ayrintiYaz(dAyr);
      if (dKaldirma.length) notlar.push('Dosya alacağı haczi kaldırma evrakı: ' + tarihListesi(dKaldirma) + '.');

      /* Adı haciz evrakına benzeyen ama sınıflanmayan evraklar: tür adı ve tarihleriyle ayrı sütunda; yeni tür adları tanıya */
      if (diger.length) {
        const turler = [];
        diger.forEach(function (s) { let t = turler.filter(function (x) { return x.tur === s.tur; })[0]; if (!t) { t = { tur: s.tur, gunler: [] }; turler.push(t); } if (s.gun !== null) t.gunler.push(s.gun); });
        r.digerEvrak = turler.slice(0, 6).map(function (t) { return t.tur + (t.gunler.length ? ' (' + gunleriYaz(t.gunler) + ')' : ''); }).join('; ') + (turler.length > 6 ? '; …' : '');
        const yeni = turler.map(function (t) { return t.tur; }).filter(function (t) { return !bicimYazildi['tur:' + t]; });
        if (yeni.length) { yeni.forEach(function (t) { bicimYazildi['tur:' + t] = true; }); if (kesif.length >= 60) kesif.shift(); kesif.push({ kalem: 'hacizEvrakTurleri', turler: yeni.slice(0, 40) }); }
      }
      if (tarihsiz.length) notlar.push(tarihsiz.length + ' haciz evrakının tarihi okunamadı.');
      if (ham.tamam === false) notlar.push('Evrak listesinin ilk ' + HACIZ_EVRAK_SAYFASI + ' sayfası okundu; daha eski haciz evrakı olabilir.');
      r.not = notlar.join(' ');
      return { deger: 'bilinmiyor', ozet: hacizOzeti(r), ek: { satir: r } };
    }

    /*
     * Kesinleşme durumu: dosyanın borçluları, UYAP'ın "takibi kesinleşen borçlular" listesiyle karşılaştırılır. Liste
     * alınamazsa ya da eşleşmezse borçlu bazındaki kesinleşme bilgisi sorulur. Kesinleşmemiş dosyada nedenini
     * gösterebilecek evraklar (itiraz, yetkisizlik, durdurma) evrak listesinden adlarıyla not edilir. Takip açılış
     * tarihi dosya aramasından gelir. Yalnız okur; ücretsiz haktan düşmez, çok borçlu dosyada da çalışır.
     */
    async function kesinlesmeSorgula(dosya) {
      const borclular = await borclulariAl(dosya);
      const notlar = [];
      let liste = null;
      try { liste = await istek(UCLAR.kesinlesenler, { dosyaId: dosya.dosyaId }, dosya); }
      catch (hata) { if (hata && hata.kod) throw hata; notlar.push('Kesinleşen borçlu listesi alınamadı: ' + (metin(hata && hata.message).slice(0, 120) || 'bilinmeyen hata') + '.'); }
      if (liste !== null && !Array.isArray(liste)) { tani('kesinlesenler', liste); liste = null; notlar.push('Kesinleşen borçlu listesinin biçimi tanınmadı.'); }
      const satirlar = kesinlesmeCoz(borclular, liste);
      let tekSorgu = 0;
      for (let i = 0; i < satirlar.length && i < 6; i++) {
        if (satirlar[i].kesin !== null) continue;
        try {
          const v = await istek(UCLAR.kesinlesme, { dosyaId: dosya.dosyaId, kisiKurumId: borclular[i].kisiKurumId }, Object.assign({}, dosya, { borclu: borclular[i].taraf }));
          if (v && typeof v.basarilimi === 'boolean') { satirlar[i].kesin = v.basarilimi; tekSorgu++; } else tani('kesinlesme', v);
        } catch (hata) { if (hata && hata.kod) throw hata; }
      }
      if (tekSorgu) notlar.push('Sonuç borçlu bazındaki kesinleşme bilgisinden alındı.');
      if (satirlar.some(function (s) { return s.sayidan; })) notlar.push('Borçlu, kesinleşen borçlu listesiyle kimlik ya da adla eşleşmedi; sonuç kayıt sayısından çıkarıldı.');
      const durum = kesinlesmeDurumu(satirlar);
      let evrak = '';
      if (durum.kod !== 'kesin') {
        try { evrak = kesinlesmeEvraklari(await evraklariAl(dosya)); }
        catch (hata) { if (hata && hata.kod) throw hata; }
      }
      const yaz = function (s) { return s.kesin === true ? KESINLESME_DURUM.kesin + (s.tarih ? ' (' + s.tarih + ')' : '') : s.kesin === false ? KESINLESME_DURUM.degil : KESINLESME_DURUM.belirsiz; };
      const tekTarih = satirlar.length === 1 && satirlar[0].tarih ? satirlar[0].tarih : '';
      return { deger: durum.kod === 'kesin' ? 'var' : durum.kod === 'degil' ? 'yok' : 'bilinmiyor', ozet: durum.metin + (evrak ? '. ' + evrak : ''),
        ek: { durum: durum.metin, kod: durum.kod, acilisTarihi: dosya.acilisTarihi || '', kesinlesmeTarihi: tekTarih, borcluSayisi: durum.toplam, kesinlesen: durum.kesin,
          borclular: satirlar.length > 1 ? satirlar.map(function (s) { return (s.ad || 'Borçlu') + ': ' + yaz(s); }).join(' / ') : '', evrak: evrak, not: notlar.join(' ') } };
    }

    /* Hak sayacı isteği (dosya nesnesine dokunmaz); okunamazsa null */
    async function sayacOku(dosya, baglam) {
      try {
        const h = await istek(UCLAR.bakiye, { dosyaId: dosya.dosyaId }, baglam || dosya);
        return h && typeof h.sorguKalanIslemSayisi === 'number' ? h.sorguKalanIslemSayisi : null;
      } catch (hata) { if (hata && hata.kod) throw hata; return null; }
    }

    /*
     * Haktan düşüp düşmediği ölçülmemiş borçlu kutusu sorgusu (kamu çalışanı, firma, alacaklı olduğu dosya).
     * Düştüğü varsayılır ve yalnız ücretsiz hak varken yapılır: kalan hak bilinmiyorsa ya da bitmiş görünüyorsa UYAP'ın
     * sayacı okunur; hak yoksa sorgu yapılmaz ({ kod: 'HAKYOK' }). Yani bu sorgular hiçbir ayarda ücretli olarak
     * başlatılmaz. Her sorgu ve sonuç türü (var, yok) için ilk HAK_OLCUM_SAYISI sorguda sayaç sorgudan önce ve sonra
     * okunup fark tanı kaydına yazılır (yalnız sayılar); ölçüm tamamlanınca ölçülen düşüş uygulanır, sayaç her
     * seferinde okunmaz. Ölçüm için fazladan sayaç okuması bir sorgu türünde en çok 6 dosyada yapılır.
     */
    async function hakKorumaliSorgu(dosya, kalem, govde, baglam, coz) {
      const o = hakOlcum[kalem] = hakOlcum[kalem] || { var: [], yok: [], diger: [], deneme: 0 };
      const olcumSuruyor = o.deneme < 6 && (o.var.length < HAK_OLCUM_SAYISI || o.yok.length < HAK_OLCUM_SAYISI);
      let bilgi = hakBilgi && hakBilgi.dosyaId === dosya.dosyaId && simdi() - hakBilgi.an < HAK_TAZE_MS ? hakBilgi : null;
      /* Bilgi yoksa ya da eskiyse, alt sınır bitmiş görünüyorsa ya da ölçüm için kesin değer gerekiyorsa sayaç okunur */
      if (!bilgi || (!bilgi.kesin && (bilgi.kalan < 1 || olcumSuruyor))) {
        const okunan = await sayacOku(dosya, baglam);
        if (okunan === null) throw { kod: 'HAKYOK', message: 'Kalan ücretsiz hak okunamadı' };
        bilgi = hakBilgi = { dosyaId: dosya.dosyaId, kalan: okunan, kesin: true, an: simdi() };
      }
      const yaz = function (kalan, kesin) { bilgi.kalan = kalan; bilgi.kesin = kesin; if (kesin) bilgi.an = simdi(); dosya.kalanHak = Math.max(0, kalan); dosya.hakYenilendi = true; };
      if (bilgi.kalan < 1) { yaz(bilgi.kalan, bilgi.kesin); throw { kod: 'HAKYOK', message: 'Dosyanın günlük ücretsiz hakkı bitmiş' }; }
      const once = bilgi.kalan, kesinOnce = bilgi.kesin;
      if (olcumSuruyor) o.deneme++;
      let r;
      try { r = coz(await istek(UCLAR[kalem], govde, baglam)); }
      catch (hata) { yaz(once - 1, false); throw hata; }
      const tur = r.deger === 'var' ? 'var' : r.deger === 'yok' ? 'yok' : 'diger';
      const olcumler = o[tur];
      if (kesinOnce && olcumler.length < HAK_OLCUM_SAYISI) {
        const sonra = await sayacOku(dosya, baglam);
        if (sonra !== null) {
          olcumler.push(Math.max(0, once - sonra));
          if (kesif.length >= 60) kesif.shift();
          kesif.push({ kalem: 'hakOlcum', sorgu: kalem, sonuc: tur, once: once, sonra: sonra });
          yaz(sonra, true);
          return r;
        }
      }
      /* Ölçüm tamamsa ölçülen en büyük düşüş, değilse bir hak düştüğü varsayılır */
      yaz(once - (olcumler.length >= HAK_OLCUM_SAYISI ? Math.max.apply(null, olcumler) : 1), kesinOnce && olcumler.length >= HAK_OLCUM_SAYISI);
      return r;
    }

    async function sorgula(dosya, kalem, is) {
      if (kalem === 'hacizler') return hacizSorgula(dosya);
      if (kalem === 'kesinlesme') return kesinlesmeSorgula(dosya);
      if (kalem === 'tebligat') return tebligatSorgula(dosya);
      if (kalem === 'maas') return maasTebligatSorgula(dosya);
      if (kalem === 'maascevap') return maasCevapSorgula(dosya);
      if (kalem === 'avans') return avansIadeSorgula(dosya, is);
      if (kalem === 'kapanma') return kapanmaSorgula(dosya, is);
      /* Haktan düşen sorgu: bilinen kalan hak bir azalır ve kesinliğini yitirir ("kayıt yok" sonucu düşmediği için) */
      const hakDustu = function () { if (hakBilgi && hakBilgi.dosyaId === dosya.dosyaId) { hakBilgi.kalan -= 1; hakBilgi.kesin = false; } };
      if (kalem === 'safahat') { hakDustu(); return safahatOzeti(await istek(UCLAR.safahat, { dosyaId: dosya.dosyaId }, dosya)); }
      const borclular = await borclulariAl(dosya);
      if (!borclular.length) throw { kod: 'ATLA', message: 'Dosyada borçlu görünmüyor' };
      if (borclular.length > 1) throw { kod: 'ATLA', message: 'Çok borçlu dosya (' + borclular.length + ' borçlu); elle sorgulanmalı' };
      const b = borclular[0];
      const baglam = Object.assign({}, dosya, { borclu: b.taraf });
      const govde = { dosyaId: dosya.dosyaId, kisiKurumId: b.kisiKurumId };
      if (kalem === 'adres') {
        const veri = await istek(b.kurum ? UCLAR.mersis : UCLAR.mernis, govde, baglam);
        if (kayitYokMu(veri)) return { deger: 'bilinmiyor', ozet: 'Adres kaydı yok' };
        const kayitli = kayitliAdresMetni(veri);
        if (kayitli) return { deger: 'bilinmiyor', ozet: kayitli };
        if (/BİLİNMİYOR/.test(buyuk(adresMetni(veri && veri.sorguSonucDVO)))) return { deger: 'bilinmiyor', ozet: 'Kayıtlı adres bilinmiyor' };
        const l = veri && veri.sorguSonucDVO && veri.sorguSonucDVO.mernisAdres && veri.sorguSonucDVO.mernisAdres.adresler;
        if (!b.kurum && Array.isArray(l)) return { deger: 'bilinmiyor', ozet: l.length ? 'Adres kaydı var' : 'Adres kaydı yok' };
        tani(b.kurum ? 'mersis' : 'mernis', veri);
        return { deger: 'bilinmiyor', ozet: 'Adres yanıtının biçimi henüz doğrulanmadı' };
      }
      if (kalem === 'sgk' && b.kurum) return { deger: 'bilinmiyor', ozet: 'Tüzel kişi: SGK çalışan sorgusu yapılmadı' };
      if (HAK_KORUMALI.indexOf(kalem) !== -1) {
        /* Firma kutusu portalda yalnız gerçek kişide vardır; İcra Dosyası kutusu tüzel kişide il ya da dosya numarası ister */
        if (b.kurum) return { deger: 'bilinmiyor', ozet: kalem === 'kamu' ? 'Tüzel kişi: kamu çalışanı sorgusu yapılmadı' : kalem === 'firma' ? 'Tüzel kişi: firma sorgusu yalnız gerçek kişide yapılır' : 'Tüzel kişi borçlu: portal il ya da dosya numarası istiyor; elle sorgulanmalı' };
        if (kalem === 'alacakli') { govde.pageSize = 100; govde.pageNumber = 1; }
        return hakKorumaliSorgu(dosya, kalem, govde, baglam, function (veri) {
          let r = kalem === 'firma' ? firmaCoz(veri) : kalem === 'alacakli' ? alacakliCoz(veri) : kamuCoz(veri);
          /* Çözümleyici tanımadıysa: UYAP "kayıt yok" diyorsa yok; başka bir hata bildiriyorsa biçimi tanıya yazılıp hata verilir */
          if (!r) { try { if (kayitYokMu(veri)) r = { deger: 'yok', ozet: YOK_OZETI[kalem] }; } catch (hata) { tani(kalem, veri); throw hata; } }
          /* Tanınan ilk yanıtın biçimi de (değerleri değil) tanıya yazılır: canlı doğrulamada alan adları görülsün */
          if (!r || !bicimYazildi[kalem + ':' + r.deger]) { if (r) bicimYazildi[kalem + ':' + r.deger] = true; tani(r ? kalem + 'Bicim' : kalem, veri); }
          if (!r) r = { deger: 'bilinmiyor', ozet: 'Yanıt biçimi henüz doğrulanmadı' };
          return r;
        });
      }
      if (!UCLAR[kalem]) throw new Error('Bilinmeyen sorgu kalemi: ' + kalem);
      if (kalem === 'arac') govde.pageIndex = 0;
      if (kalem === 'arac' || kalem === 'tapu' || kalem === 'banka') hakDustu();
      const veri = await istek(UCLAR[kalem], govde, baglam);
      if (kayitYokMu(veri)) return { deger: 'yok', ozet: '' };
      const s = veri ? veri.sorguSonucDVO : null;
      /* Ayrıntı (araç, taşınmaz, işyeri) aynı yanıttan okunur, ek istek atılmaz; sonuç Excel'inin sonundaki sütunlara yazılır */
      const ayrintili = function (r, ayrinti) { if (ayrinti) r.ek = { ayrinti: ayrinti }; return r; };
      if (kalem === 'arac') {
        const a = s && s.aracBilgileri;
        if (a && typeof a.aracSayisi === 'number') return a.aracSayisi > 0 ? ayrintili({ deger: 'var', ozet: 'Var: ' + a.aracSayisi + ' araç' }, aracAyrintisi(a)) : { deger: 'yok', ozet: '' };
      }
      if (kalem === 'tapu' && Array.isArray(s)) {
        if (!s.length) return { deger: 'yok', ozet: '' };
        const yerler = [];
        s.forEach(function (x) { const t = x && x.tasinmazDVO; const y = t ? metin(metin(t.il) + ' ' + metin(t.ilce)) : ''; if (y && yerler.indexOf(y) === -1) yerler.push(y); });
        return ayrintili({ deger: 'var', ozet: 'Var: ' + s.length + ' taşınmaz' + (yerler.length ? ' (' + yerler.slice(0, 3).join(', ') + (yerler.length > 3 ? ', ...' : '') + ')' : '') }, tapuAyrintisi(s));
      }
      if (kalem === 'banka' && Array.isArray(s)) {
        if (!s.length) return { deger: 'yok', ozet: '' };
        const adlar = s.map(function (x) { return metin(x && x.bankaAdi); }).filter(Boolean);
        return { deger: 'var', ozet: 'Var: ' + s.length + ' banka' + (adlar.length ? ' (' + adlar.join(', ') + ')' : '') };
      }
      /* 0.12.0: işyeri kayıtları (son dönem, giriş, çıkış) sonuca ek olarak konur; ana Excel'in maaş sütunu bunlardan yazılır */
      const maasKayitlari = kalem === 'sgk' ? sgkMaasKayitlari(veri) : [];
      const maasli = function (r) { if (maasKayitlari.length) r.ek = Object.assign({}, r.ek, { maas: maasKayitlari }); return r; };
      if (kalem === 'sgk' && s && s.sskBilgiDetay && typeof s.sskBilgiDetay.aktif === 'boolean') {
        const dt = s.sskBilgiDetay;
        if (!dt.aktif) return maasli({ deger: 'yok', ozet: '' });
        const yer = metin(metin(dt.ilAdi) + ' ' + metin(dt.ilceAdi));
        return maasli(ayrintili({ deger: 'var', ozet: 'Var: aktif SSK çalışanı' + (yer ? ' (işyeri ' + yer + ')' : '') }, sgkAyrintisi(veri)));
      }
      if (kalem === 'sgk') {
        /* Yanıtta bilinen "sskBilgiDetay" yoksa ama portalın gösterdiği işyeri alanları varsa (işyeri unvanı, adresi) onlardan okunur */
        const isyeri = sgkAyrintisi(veri);
        if (isyeri) { tani('sgkIsyeri', veri); return maasli(ayrintili({ deger: 'var', ozet: 'Var: SSK işyeri kaydı' + (/işten çıkış/.test(isyeri) ? ' (işten çıkış tarihi var)' : '') }, isyeri)); }
        /* İşveren adı olmadan yalnız dönem ya da tarih geldiyse kayıt yine vardır; hiç kayıt yoksa ve yanıt "kayıt yok" diyorsa yoktur */
        if (maasKayitlari.length) { tani('sgkIsyeri', veri); return maasli({ deger: 'var', ozet: 'Var: SSK kaydı (işveren adı yanıtta yok)' }); }
        if (yokBildirimi(veri)) { tani('sgkYok', veri); return { deger: 'yok', ozet: '' }; }
      }
      tani(kalem, veri);
      return { deger: 'bilinmiyor', ozet: 'Yanıt biçimi henüz doğrulanmadı' };
    }

    /*
     * UYAP "kayıt yok" sonucunu hasError ve düz metinle bildirir. Metin kayıt
     * olmadığını söylüyorsa true döner; başka bir hata metniyse hata fırlatır.
     */
    function kayitYokMu(veri) {
      if (!veri || Array.isArray(veri)) return false;
      /*
       * 0.12.1 (canlıda görüldü, 23.12.2026): UYAP bildirimi, hasError false iken sorguSonucDVO içinde { level, errorCode, params: [metin] }
       * olarak da gönderir ("Borçlunun 4/A (SSK) kapsamında aktif bir çalışma kaydı bulunmamaktadır.").
       */
      const ic = veri.sorguSonucDVO;
      if (ic && typeof ic === 'object' && !Array.isArray(ic) && ic.errorCode && Array.isArray(ic.params)) {
        const p = metin(ic.params.filter(function (x) { return typeof x === 'string'; }).join(' '));
        if (YOK_KALIBI.test(buyuk(p))) return true;
        throw new Error((p || 'UYAP sorguda hata bildirdi') + ' (' + ic.errorCode + ')');
      }
      const m = typeof veri.sorguSonucDVO === 'string' ? metin(veri.sorguSonucDVO) : (typeof veri.sorguSonucu === 'string' ? metin(veri.sorguSonucu) : '');
      if (!veri.hasError) return false;
      if (YOK_KALIBI.test(buyuk(m))) return true;
      throw new Error(m || 'UYAP sorguda hata bildirdi');
    }

    return {
      ad: ortam(konum).ad,
      /* Ekran, giriş sayfasında olunduğunu ve PTT sorgusunun bulunmadığını buradan öğrenir; her çağrıda sayfanın o anki adresine bakılır */
      ortam: function () { return ortam(konum); },
      hazir: !!getir, sahte: false,
      dosyaBul: dosyaBul, sorgula: sorgula, hakOku: hakSayaciOku,
      /* İstekler arası beklemeyi bağlantı kendisi uygular; motor çağrılar arasında ayrıca beklemez */
      kendiBekler: true,
      hizAyarla: function (ms) { aralik = Math.max(0, Number(ms) || 0); },
      istekSayisi: function () { return istekSay; },
      taniKaydi: function () { return kesif.slice(); }
    };
  }

  function ozet(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* Yalnız deneme sayfasında kullanılır; UYAP'a hiçbir istek atmaz, sonuç uydurur */
  const SAHTE = {
    ad: 'Deneme (sahte sonuç, UYAP\'a bağlanmaz)',
    hazir: true,
    sahte: true,
    dosyaBul: function (is) {
      if (ozet(is.anahtar) % 40 === 0) return Promise.resolve(null);
      return Promise.resolve({ id: 'sahte-' + ozet(is.anahtar) });
    },
    sorgula: function (dosya, kalem) {
      const n = ozet(dosya.id + kalem) % 100;
      if (kalem === 'adres') return Promise.resolve({ deger: 'bilinmiyor', ozet: 'Örnek Mah. Deneme Sk. No:' + (n + 1) + ' (sahte)' });
      if (kalem === 'safahat') return Promise.resolve({ deger: 'bilinmiyor', ozet: n < 60 ? 'Tebliğ edildi (sahte)' : n < 80 ? 'İade (sahte)' : 'Tebligat gönderildi (sahte)' });
      if (kalem === 'kapanma') return Promise.resolve(n < 15 ? { deger: 'bilinmiyor', ozet: 'Borç ödenmiş görünüyor, kapatılabilir: tahsilat 1.000,00 TL, alacak kalemleri toplamı 1.000,00 TL (sahte). Haciz istenmiş.', ek: { tahsilat: 1000, toplam: 1000, kalan: 0, isaret: 'ödenmiş' } } : { deger: 'bilinmiyor', ozet: 'Tahsilat yok; alacak kalemleri toplamı 1.000,00 TL (sahte). Haciz istenmemiş; haciz isteme süresi 30 gün sonra (15.12.2026) doluyor.', ek: { tahsilat: 0, toplam: 1000, kalan: 1000, isaret: 'süre doluyor', sureSonu: '15.12.2026' } });
      if (kalem === 'tebligat') return Promise.resolve(n < 60 ? { deger: 'bilinmiyor', ozet: 'Tebliğ edildi 01.11.2026 (sahte). Adres: Örnek Mah. Deneme Sk. No:' + (n + 1), ek: { tebligTarihi: '01.11.2026', tebligatAdresi: 'Örnek Mah. Deneme Sk. No:' + (n + 1), onerilenIs: onerilenIs({ tur: 'kisi', sonuc: 'teblig' }) } } : { deger: 'bilinmiyor', ozet: 'İade 02.11.2026 (sahte). MERNİS adresinden iade döndü.', ek: { tebligatAdresi: 'Örnek Mah. Deneme Sk. No:' + (n + 1), adresKarsilastirma: 'ayni', onerilenIs: onerilenIs({ tur: 'kisi', sonuc: 'iade', kayitli: 'var', karsilastirma: 'ayni' }) } });
      if (kalem === 'maas') {
        const r = { muzekkereTarihi: '03.11.2026', muzekkereTuru: 'Haciz Karar Yazısı', isveren: 'Örnek Tekstil A.Ş. (sahte)', tebligatTuru: n < 50 ? 'PTT' : 'E-tebligat', tebligatTarihi: '04.11.2026', barkod: (n < 50 ? '27' : '50') + ('0000000000' + ozet(dosya.id)).slice(-11), durum: '', sonucTarihi: '', aciklama: '', adres: n < 50 ? 'Örnek Mah. Deneme Sk. No:' + (n + 1) : 'UETS 00000-00000-00000', isverenCevabi: '', not: '' };
        if (n < 35) { r.durum = MAAS_DURUM.teblig; r.sonucTarihi = '09.11.2026'; r.aciklama = 'İŞYERİNDE DAİMİ ÇALIŞANINA'; r.isverenCevabi = '13.11.2026 Maaş Bilgisi Evrakı'; }
        else if (n < 45) { r.durum = MAAS_DURUM.iade; r.sonucTarihi = '10.11.2026'; r.aciklama = 'TANINMIYOR'; }
        else if (n < 50) { r.durum = MAAS_DURUM.yolda; r.sonucTarihi = '06.11.2026'; r.aciklama = 'DAĞITIMA ÇIKARILDI'; }
        else if (n < 75) { r.durum = MAAS_DURUM.teblig; r.sonucTarihi = '10.11.2026'; r.aciklama = 'E-tebliğ mazbatası 10.11.2026'; }
        else if (n < 85) r.durum = MAAS_DURUM.eBekliyor;
        else if (n < 93) { r.durum = MAAS_DURUM.tebligatYok; r.tebligatTuru = ''; r.tebligatTarihi = ''; r.barkod = ''; r.adres = ''; r.not = 'Müzekkereden sonraki 30 günde tebligat evrakı yok.'; }
        else { r.durum = MAAS_DURUM.yok; r.muzekkereTarihi = ''; r.muzekkereTuru = ''; r.isveren = ''; r.tebligatTuru = ''; r.tebligatTarihi = ''; r.barkod = ''; r.adres = ''; }
        const s = { satirlar: [r] };
        return Promise.resolve({ deger: 'bilinmiyor', ozet: maasOzeti(s) + ' (sahte)', ek: { durum: r.durum, satirlar: s.satirlar } });
      }
      if (kalem === 'maascevap') {
        const D = MAASCEVAP_DURUM;
        const r = { durum: '', cevapTarihi: '13.11.2026', cevapVeren: 'ÖRNEK TEKSTİL A.Ş. (sahte)', netMaas: null, sira: null, oncekiHacizler: '', ayrilisTarihi: '', ozet: '', evrakTuru: 'Maaş Bilgisi Evrakı', muzekkereTarihi: '03.11.2026', talepTarihi: '02.11.2026', bekleme: null, not: '' };
        if (n < 30) { r.durum = D.kesinti; r.netMaas = 28000 + n * 100; r.ozet = 'Haciz kayıtlarımıza işlenmiştir. Hakedişi doğduğunda kesinti yapılarak dosyanıza gönderilecektir.'; }
        else if (n < 50) { r.durum = D.sirada; r.netMaas = 26000 + n * 100; r.sira = 2; r.oncekiHacizler = 'ÖRNEKKÖY 1. İCRA DAİRESİ 2030/' + (100 + n); r.ozet = 'Borçlunun maaşı üzerine haciz şerhiniz 2. sıradan işlenmiştir.'; }
        else if (n < 62) { r.durum = D.ayrilmis; r.ayrilisTarihi = '30.09.2026'; r.ozet = 'Adı geçen 30.09.2026 tarihinde işten ayrılmıştır.'; }
        else if (n < 70) { r.durum = D.calismiyor; r.ozet = 'Adı geçen şirketimizde çalışmamaktadır.'; }
        else if (n < 75) { r.durum = D.belirsiz; r.ozet = 'Yazınız ilgili birime iletilmiştir.'; r.not = 'Yazının sonucu tanınmadı; özet sütunundaki metne ve evraka bakın.'; }
        else if (n < 93) { r.durum = D.cevapYok; r.cevapTarihi = ''; r.cevapVeren = ''; r.evrakTuru = ''; r.bekleme = 45; r.not = 'Dosyada "Maaş Bilgisi Evrakı" yok.'; }
        else { r.durum = D.yok; r.cevapTarihi = ''; r.cevapVeren = ''; r.evrakTuru = ''; r.muzekkereTarihi = ''; r.talepTarihi = ''; }
        const s = { satirlar: [r] };
        return Promise.resolve({ deger: 'bilinmiyor', ozet: maasCevapOzeti(s) + ' (sahte)', ek: { durum: r.durum, satirlar: s.satirlar } });
      }
      if (kalem === 'avans') {
        const r = { durum: '', iadeTarihi: '', iadeTutari: null, alici: '', iban: '', dekont: '', talepTarihi: '20.11.2026', bekleme: null, talepEvraki: 'Avukat Portal Genel Talebi', karar: '', aciklama: '', kaynak: '', reddiyatTarihi: '', reddiyatTutari: null, not: '' };
        const iade = function () { r.alici = 'ÖRNEK BANKASI A.Ş. (sahte)'; r.iban = 'TR000000000000000000000000'; r.kaynak = '01.09.2026 tarihli 1.000,00 TL masraf avansı tahsilatı (THS2026/000000)'; };
        if (n < 45) { iade(); r.durum = AVANS_DURUM.yapildi; r.iadeTarihi = '02.12.2026'; r.iadeTutari = 100 + n * 10; r.dekont = '02.12.2026 14:30'; }
        else if (n < 55) { iade(); r.durum = AVANS_DURUM.dekontYok; r.iadeTarihi = '03.12.2026'; r.iadeTutari = 100 + n * 10; r.not = 'Reddiyat makbuzu kesilmiş ama aynı tutarlı banka dekontu dosyada görünmüyor.'; }
        else if (n < 62) { iade(); r.durum = AVANS_DURUM.belirsiz; r.reddiyatTarihi = '01.12.2026'; r.reddiyatTutari = 100 + n * 10; r.alici = 'ÖRNEK KİŞİ (sahte)'; r.not = '01.12.2026 tarihli reddiyat: kaynağı masraf avansı ama alıcı avansı yatıran kişi değil.'; }
        else if (n < 92) { r.durum = AVANS_DURUM.yapilmadi; r.bekleme = 28; r.karar = '21.11.2026: Dosyada bulunan avansın alacaklı vekilinin bildirdiği hesaba iadesine karar verildi.'; r.not = 'Talepten sonra reddiyat makbuzu yok.'; }
        else { r.durum = AVANS_DURUM.talepYok; r.talepTarihi = ''; r.talepEvraki = ''; r.not = 'Dosyada içeriğine bakılacak talep evrakı yok. Dosyada reddiyat makbuzu yok.'; }
        return Promise.resolve({ deger: 'bilinmiyor', ozet: avansOzeti(r) + ' (sahte)', ek: { durum: r.durum, satir: r } });
      }
      if (kalem === 'hacizler') {
        const r = { arac: '', aracAyrinti: '', tasinmaz: '', tasinmazAyrinti: '', banka: '', bankaIhbarname: '', bankaYazi: '', bankaAyrinti: '', maas: '', maasAyrinti: '', dosyaAlacagi: '', dosyaAlacagiAyrinti: '', diger891: '', digerEvrak: '', not: '' };
        if (n < 25) { r.arac = '05.10.2026'; r.aracAyrinti = '05.10.2026 Haciz şerhi eklendi (34ABC123)'; }
        if (n >= 15 && n < 35) { r.tasinmaz = '07.10.2026'; r.tasinmazAyrinti = '07.10.2026 İcrai Haciz: Örnekil/Örnekilçe, Deneme Mah., ada 100 parsel 5'; r.not = 'Taşınmaz şerh yazısına tapu müdürlüğü cevabı dosyada görünmüyor.'; }
        if (n >= 30 && n < 75) { r.bankaIhbarname = n < 50 ? '12.10.2026' : '12.10.2026 / 16.11.2026'; r.banka = r.bankaIhbarname; r.bankaAyrinti = '12.10.2026: ÖRNEK BANKASI A.Ş., DENEME BANKASI A.Ş. (sahte)'; }
        if (n >= 60 && n < 85) { r.maas = '03.11.2026'; r.maasAyrinti = '03.11.2026 Örnek Tekstil A.Ş. (sahte)'; }
        if (n >= 80 && n < 88) { r.dosyaAlacagi = '20.11.2026'; r.dosyaAlacagiAyrinti = '20.11.2026: ÖRNEKKÖY 1. İCRA DAİRESİ 2030/' + (100 + n); }
        return Promise.resolve({ deger: 'bilinmiyor', ozet: hacizOzeti(r) + ' (sahte)', ek: { satir: r } });
      }
      if (kalem === 'kesinlesme') {
        const kod = n < 70 ? 'kesin' : n < 92 ? 'degil' : 'belirsiz';
        const evrak = kod === 'degil' && n < 78 ? 'İtiraz evrakı: 10.11.2026 Borca İtiraz Dilekçesi' : '';
        return Promise.resolve({ deger: kod === 'kesin' ? 'var' : kod === 'degil' ? 'yok' : 'bilinmiyor', ozet: KESINLESME_DURUM[kod] + (evrak ? '. ' + evrak : '') + ' (sahte)',
          ek: { durum: KESINLESME_DURUM[kod], kod: kod, acilisTarihi: '0' + (1 + n % 9) + '.09.2026', kesinlesmeTarihi: '', borcluSayisi: 1, kesinlesen: kod === 'kesin' ? 1 : 0, borclular: '', evrak: evrak, not: '' } });
      }
      if (kalem === 'kamu') return Promise.resolve(n < 10 ? { deger: 'var', ozet: 'Kamu: Örnek İl Müdürlüğü (Örnekil/Örnekilçe), Memur, işe başlama 01.02.2020 (sahte)' } : { deger: 'yok', ozet: YOK_OZETI.kamu });
      if (kalem === 'firma') return Promise.resolve(n < 10 ? { deger: 'var', ozet: 'ÖRNEK İNŞAAT LİMİTED ŞİRKETİ (Ortak, Müdür) (sahte)', ek: { aktif: 1, pasif: 0 } } : n < 16 ? { deger: 'yok', ozet: 'PASİF FİRMA KAYDI: ÖRNEK GIDA LİMİTED ŞİRKETİ (Ortak) (sahte)', ek: { aktif: 0, pasif: 1 } } : { deger: 'yok', ozet: YOK_OZETI.firma });
      if (kalem === 'alacakli') return Promise.resolve(n < 8 ? { deger: 'var', ozet: '1 dosya (1 açık): ÖRNEKKÖY 2. İCRA DAİRESİ 2030/' + (200 + n) + ' (Açık, açılış 04.05.2026) (sahte)', ek: { toplam: 1, acik: 1 } } : { deger: 'yok', ozet: YOK_OZETI.alacakli });
      if (kalem === 'sgk' && n < 80) {
        const b = new Date(), ay = new Date(Date.UTC(b.getFullYear(), b.getMonth() - (n < 40 ? 1 : 9), 1));
        return Promise.resolve({ deger: 'var', ozet: 'Var: sahte kayıt', ek: { maas: [{ isveren: 'ÖRNEK TEKSTİL A.Ş. (sahte)', adres: 'Örnek Mah. Deneme Sk. No:' + (n + 1), vkn: '1234567890', sicil: '', donem: { yil: ay.getUTCFullYear(), ay: ay.getUTCMonth() + 1 }, giris: '01.02.2020', cikis: '', asil: '', asilVkn: '', ucret: '' }] } });
      }
      if (n < 8) return Promise.resolve({ deger: 'var', ozet: 'Var: sahte kayıt' });
      return Promise.resolve({ deger: 'yok', ozet: '' });
    }
  };

  kok.UyapBaglanti = { gercek: gercek, SAHTE: SAHTE, UCLAR: UCLAR, ortam: ortam, sekil: sekil, tebligatBelgesiCoz: tebligatBelgesiCoz, pttCoz: pttCoz, adresKarsilastir: adresKarsilastir, kayitliAdresMetni: kayitliAdresMetni, odemeDurumu: odemeDurumu, sureDurumu: sureDurumu, gunSayisi: gunSayisi, onerilenIs: onerilenIs, digerAdresMetni: digerAdresMetni,
    MAAS_DURUM: MAAS_DURUM, udfIcerik: udfIcerik, pdfSatirlari: pdfSatirlari, evrakSade: evrakSade, maasEvraklari: maasEvraklari, maasEvrakSinifi: maasEvrakSinifi, maasMuzekkereCoz: maasMuzekkereCoz, adEslesir: adEslesir, maasTebligatiMi: maasTebligatiMi, eMazbataCoz: eMazbataCoz, maasPlani: maasPlani, maasTebligatAdaylari: maasTebligatAdaylari, maasOzeti: maasOzeti, isverenAdi: isverenAdi,
    MAASCEVAP_DURUM: MAASCEVAP_DURUM, maasCevabiCoz: maasCevabiCoz, maasCevapPlani: maasCevapPlani, maasCevapOzeti: maasCevapOzeti, maasCevapMetni: maasCevapMetni, htmlDuzMetin: htmlDuzMetin, htmlEvrakMi: htmlEvrakMi,
    evrakBicimi: evrakBicimi, docxMetni: docxMetni, tireBirlestir: tireBirlestir, taramaSecimi: taramaSecimi, ocrSayiGuveni: ocrSayiGuveni, ocrTarihGuveni: ocrTarihGuveni, ocrSupheliSayilar: ocrSupheliSayilar, cevapEkiSirasi: cevapEkiSirasi, OCR_ESIKLERI: { yuksek: OCR_YUKSEK_GUVEN, orta: OCR_ORTA_GUVEN, sayi: OCR_SAYI_GUVENI, sayfa: OCR_EN_COK_SAYFA },
    AVANS_DURUM: AVANS_DURUM, paraOku: paraOku, avansEvrakSinifi: avansEvrakSinifi, avansEvraklari: avansEvraklari, avansTalebiCoz: avansTalebiCoz, reddiyatMakbuzuCoz: reddiyatMakbuzuCoz, reddiyatMasrafMi: reddiyatMasrafMi, reddiyatTuru: reddiyatTuru, tahsilatMakbuzuCoz: tahsilatMakbuzuCoz, dekontCoz: dekontCoz, avansKarariCoz: avansKarariCoz, tahRedTara: tahRedTara, avansOzeti: avansOzeti,
    HAK_KORUMALI: HAK_KORUMALI, HAK_OLCUM_SAYISI: HAK_OLCUM_SAYISI, KESINLESME_DURUM: KESINLESME_DURUM, YOK_OZETI: YOK_OZETI, tarihYaz: tarihYaz, gunleriYaz: gunleriYaz, udfVerisi: udfVerisi, hacizEvrakSinifi: hacizEvrakSinifi, aracSerhCoz: aracSerhCoz, ihbarnameCoz: ihbarnameCoz, tasinmazSerhCoz: tasinmazSerhCoz, dosyaAlacagiCoz: dosyaAlacagiCoz, hacizOzeti: hacizOzeti,
    kesinlesmeCoz: kesinlesmeCoz, kesinlesmeDurumu: kesinlesmeDurumu, kesinlesmeEvraklari: kesinlesmeEvraklari, kayitlariBul: kayitlariBul, yokBildirimi: yokBildirimi, firmaCoz: firmaCoz, alacakliCoz: alacakliCoz, kamuCoz: kamuCoz, aracAyrintisi: aracAyrintisi, tapuAyrintisi: tapuAyrintisi, sgkAyrintisi: sgkAyrintisi, sgkMaasKayitlari: sgkMaasKayitlari, donemCoz: donemCoz };
})(typeof window !== 'undefined' ? window : globalThis);



  kok.UyapSorguAraci = { surum: SURUM, eklenti: false, panel: panel };
  if (TEST) {
    kok.UyapSorguAraci._depo = chrome.storage.local;
    kok.UyapSorguAraci._uyapIstegiVar = uyapIstegiVar;
    return;
  }

  stilEkle();

  
  /* ===== kopru.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * UYAP Sorgu Aracı: sayfa köprüsü
 *
 * Eklentinin geri kalanı sayfadan yalıtık çalışır. Tebligat evrakının metnini
 * okumak için portalın kendi PDF okuyucusuna (pdfjsLib) ihtiyaç var; o yalnız
 * sayfa bağlamından görülür. Bu dosya sayfa bağlamında çalışır ve tek bir iş
 * yapar: kendisine verilen PDF'in metin öğelerini (metin, x, y) geri verir.
 * Ağa istek atmaz, hiçbir şey saklamaz.
 */
(function () {
  'use strict';
  if (window.__uspKopru) return;
  window.__uspKopru = true;

  function okuyucu() {
    if (window.pdfjsLib) return window.pdfjsLib;
    const cerceveler = document.querySelectorAll('iframe');
    for (let i = 0; i < cerceveler.length; i++) {
      try { if (cerceveler[i].contentWindow && cerceveler[i].contentWindow.pdfjsLib) return cerceveler[i].contentWindow.pdfjsLib; } catch (e) { /* başka kökenli çerçeve */ }
    }
    return null;
  }

  window.addEventListener('message', async function (e) {
    const v = e.data;
    if (e.source !== window || !v || v.tip !== 'usp-pdf-metin' || !v.id) return;
    const yanit = { tip: 'usp-pdf-metin-yanit', id: v.id };
    try {
      const lib = okuyucu();
      if (!lib) throw new Error('Portalın PDF okuyucusu bulunamadı');
      const belge = await lib.getDocument({ data: new Uint8Array(v.veri) }).promise;
      const sayfalar = [];
      for (let i = 1; i <= Math.min(belge.numPages, 3); i++) {
        const sayfa = await belge.getPage(i);
        const icerik = await sayfa.getTextContent();
        sayfalar.push(icerik.items.map(function (x) { return { m: x.str, x: Math.round(x.transform[4]), y: Math.round(x.transform[5]) }; }));
      }
      yanit.sayfalar = sayfalar;
    } catch (hata) {
      yanit.hata = String((hata && hata.message) || hata);
    }
    window.postMessage(yanit, location.origin);
  });
})();


  /* ===== panel.js (eklenti 0.13.0, değiştirilmeden) ===== */
/*
 * UYAP Sorgu Aracı: ekran
 *
 * Avukat Portal sayfasına (eklenti olarak) ya da deneme sayfasına bir panel
 * koyar: sorgu listesini yükle, başlat, duraklat, sonuç Excel'ini indir.
 * Sayfada "uyap-sorgu-kok" kimlikli bir öğe varsa oraya, yoksa sağ alttaki
 * açılır kutuya yerleşir.
 */
(function () {
  'use strict';
  if (window.__uyapSorguPaneli) return;
  window.__uyapSorguPaneli = true;

  const K = window.SorguKuyrugu, O = window.ExcelOkuyucu, Y = window.ExcelYazici, A = window.AnaExcel;
  /* Deneme sayfaları kendini bir meta etiketiyle tanıtır; onun dışında her yerde gerçek bağlantı */
  const denemeSayfasi = !!document.querySelector('meta[name="uyap-sorgu-deneme"]');
  const baglanti = denemeSayfasi ? window.UyapBaglanti.SAHTE : window.UyapBaglanti.gercek();
  const EN_AZ_ARALIK = baglanti.sahte ? 0 : 3;
  /* 0.13.0: yüklü sürüm ekranda yazar. Eklentide manifest'ten, siteden yüklenen sürümde kabuğun bildirdiği numaradan okunur. */
  const SURUM = (function () {
    try { if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') return String(chrome.runtime.getManifest().version || ''); } catch (e) { /* eklenti bağlamı yok */ }
    return String((window.UyapSorguAraci && window.UyapSorguAraci.surum) || '');
  })();
  const DURUM_ANAHTARI = 'uyapSorgu.durum', AYAR_ANAHTARI = 'uyapSorgu.ayar', KALEM_ANAHTARI = 'uyapSorgu.kalem';
  /* Listede "Sorgu Türü" sütunu yoksa hangi sorguların yapılacağı */
  /* Malvarlığı kalemleri tek tek seçilir; ekrandaki sıra sorgu sırasıyla aynı */
  const MAL_SIRASI = ['arac', 'tapu', 'banka', 'sgk'];
  /* 0.11.0 sorguları (ana Excel'in öteki sütunlarını dolduranlar); hepsi kendiliğinden kapalıdır, ekrandaki sırayla */
  const YENI_SIRASI = ['hacizler', 'kesinlesme', 'kamu', 'firma', 'alacakli'];
  const YENI_ETIKET = {
    hacizler: 'Haciz tarihleri (araç, taşınmaz, banka, maaş ve dosya alacağı haczinin tarihleri; dosyadaki haciz evraklarından okunur, çok borçlu dosyada da çalışır)',
    kesinlesme: 'Kesinleşme durumu ve takip açılış tarihi (takip kesinleşmiş mi; kesinleşmemişse itiraz gibi evrak var mı)',
    kamu: 'SGK kamu çalışanı (borçlu kamu kurumunda çalışıyor mu; yalnız dosyada ücretsiz hak varken yapılır)',
    firma: 'Firma sorgusu (borçlunun ortağı ya da yetkilisi olduğu firmalar; yalnız dosyada ücretsiz hak varken yapılır)',
    alacakli: 'Alacaklı olduğu dosya (borçlunun alacaklı olduğu icra dosyaları; yalnız dosyada ücretsiz hak varken yapılır)'
  };
  let secim = { arac: true, tapu: true, banka: true, sgk: true, tebligat: false, maas: false, maascevap: false, avans: false, kapanma: false, hacizler: false, kesinlesme: false, kamu: false, firma: false, alacakli: false };
  function seciliKalemler() { return MAL_SIRASI.filter(function (k) { return secim[k]; }).concat(secim.tebligat ? ['tebligat'] : []).concat(secim.maas ? ['maas'] : []).concat(secim.maascevap ? ['maascevap'] : []).concat(secim.avans ? ['avans'] : []).concat(secim.kapanma ? ['kapanma'] : []).concat(YENI_SIRASI.filter(function (k) { return secim[k]; })); }
  /* Eski kayıtta tek "mal" kutusu vardı: dört kalemin hepsine çevrilir */
  function secimOku(k) {
    const s = { tebligat: !!k.tebligat, maas: !!k.maas, maascevap: !!k.maascevap, avans: !!k.avans, kapanma: !!k.kapanma };
    YENI_SIRASI.forEach(function (m) { s[m] = !!k[m]; });
    const yeni = MAL_SIRASI.some(function (m) { return typeof k[m] === 'boolean'; });
    MAL_SIRASI.forEach(function (m) { s[m] = yeni ? !!k[m] : k.mal !== false; });
    return s;
  }

  /* Eklentideyken eklentinin kendi deposu, deneme sayfasında tarayıcı deposu */
  const depo = (function () {
    const c = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null;
    return {
      oku: async function (k) {
        try {
          if (c) { const r = await c.get(k); return r[k] === undefined ? null : r[k]; }
          return JSON.parse(localStorage.getItem(k) || 'null');
        } catch (e) { return null; }
      },
      yaz: async function (k, v) {
        try { if (c) await c.set({ [k]: v }); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* saklanamazsa oturum boyunca bellekte kalır */ }
      }
    };
  })();

  function el(etiket, ozellik, cocuklar) {
    const e = document.createElement(etiket);
    Object.keys(ozellik || {}).forEach(function (k) {
      if (k === 'metin') e.textContent = ozellik[k];
      else if (k === 'sinif') e.className = ozellik[k];
      else if (k in e) e[k] = ozellik[k];
      else e.setAttribute(k, ozellik[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function sayi(n) { return Number(n).toLocaleString('tr-TR'); }
  function sure(sn) {
    if (sn < 60) return sn + ' sn';
    const dk = Math.round(sn / 60);
    return dk < 60 ? dk + ' dk' : Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk';
  }

  let kuyruk = null;
  const g = {};

  function kur() {
    let kok = document.getElementById('uyap-sorgu-kok');
    if (!kok) {
      const kutu = el('div', { sinif: 'usp-yuzen usp-kapali' });
      const dugme = el('button', { type: 'button', sinif: 'usp-ac', metin: 'Sorgu Aracı', 'aria-expanded': 'false' });
      kok = el('div', { id: 'uyap-sorgu-kok' });
      dugme.addEventListener('click', function () {
        const kapali = kutu.classList.toggle('usp-kapali');
        dugme.setAttribute('aria-expanded', String(!kapali));
      });
      kutu.appendChild(dugme); kutu.appendChild(kok);
      document.body.appendChild(kutu);
    }
    kok.classList.add('usp');

    g.baglanti = el('p', { sinif: 'usp-baglanti' });
    /* 0.13.0: UYAP'ın kendi adresinde çalışırken orada olmayan PTT barkod sorgusu buradan bildirilir */
    g.ortamNotu = el('p', { sinif: 'usp-durum usp-ortam-notu' });
    baglantiYaz();
    /* Portal tek sayfa uygulamasıdır: giriş yapılınca sayfa yenilenmeden adres değişir, uyarı kendiliğinden kalkar */
    if (yer() && yer().uyap) setInterval(baglantiYaz, 2000);

    g.dosya = el('input', { type: 'file', accept: '.xlsx,.xlsm,.xls,.xml,.csv', 'aria-label': 'Sorgu listesi Excel\'i' });
    g.dosya.addEventListener('change', function () { if (g.dosya.files[0]) dosyaYukle(g.dosya.files[0]).then(function () { g.dosya.value = ''; }); });
    g.yukDurum = el('p', { sinif: 'usp-durum', role: 'status' });

    g.aralik = el('input', { type: 'number', min: String(EN_AZ_ARALIK), step: '1' });
    g.tavan = el('input', { type: 'number', min: '1', step: '1' });
    g.ucretli = el('input', { type: 'checkbox' });
    [g.aralik, g.tavan, g.ucretli].forEach(function (x) { x.addEventListener('change', ayarDegisti); });
    /* "Malvarlığı" kutusu dördünü birden açıp kapatır; bir kısmı seçiliyse yarım işaretli görünür */
    g.mal = el('input', { type: 'checkbox' });
    g.kalem = {};
    MAL_SIRASI.forEach(function (k) { g.kalem[k] = el('input', { type: 'checkbox', checked: !!secim[k] }); });
    g.tebligat = el('input', { type: 'checkbox', checked: secim.tebligat });
    g.kapanma = el('input', { type: 'checkbox', checked: secim.kapanma });
    g.maas = el('input', { type: 'checkbox', checked: secim.maas });
    g.maascevap = el('input', { type: 'checkbox', checked: secim.maascevap });
    g.avans = el('input', { type: 'checkbox', checked: secim.avans });
    g.yeni = {};
    YENI_SIRASI.forEach(function (k) { g.yeni[k] = el('input', { type: 'checkbox', checked: !!secim[k] }); });
    const malKutusu = function () {
      const n = MAL_SIRASI.filter(function (k) { return g.kalem[k].checked; }).length;
      g.mal.checked = n === MAL_SIRASI.length;
      g.mal.indeterminate = n > 0 && n < MAL_SIRASI.length;
    };
    const secimKaydet = function () {
      secim = { tebligat: g.tebligat.checked, maas: g.maas.checked, maascevap: g.maascevap.checked, avans: g.avans.checked, kapanma: g.kapanma.checked };
      MAL_SIRASI.forEach(function (k) { secim[k] = g.kalem[k].checked; });
      YENI_SIRASI.forEach(function (k) { secim[k] = g.yeni[k].checked; });
      depo.yaz(KALEM_ANAHTARI, secim);
    };
    g.mal.addEventListener('change', function () { const a = g.mal.checked; MAL_SIRASI.forEach(function (k) { g.kalem[k].checked = a; }); malKutusu(); secimKaydet(); });
    MAL_SIRASI.forEach(function (k) { g.kalem[k].addEventListener('change', function () { malKutusu(); secimKaydet(); }); });
    [g.tebligat, g.maas, g.maascevap, g.avans, g.kapanma].concat(YENI_SIRASI.map(function (k) { return g.yeni[k]; })).forEach(function (x) { x.addEventListener('change', secimKaydet); });
    malKutusu();

    g.baslat = el('button', { type: 'button', sinif: 'usp-ana', metin: 'Başlat' });
    g.duraklat = el('button', { type: 'button', metin: 'Duraklat' });
    g.indir = el('button', { type: 'button', metin: 'Sonuç Excel\'ini indir' });
    /* 0.12.0: SGK / maaş sonucu, seçilen ana Excel'in kopyasında "MAAŞ SORGU UYAP" sütununa renkli yazılır */
    g.anaDosya = el('input', { type: 'file', accept: '.xlsx', hidden: true, 'aria-label': 'Maaş sonucunun yazılacağı ana Excel' });
    g.anaYaz = el('button', { type: 'button', metin: 'Maaş sonucunu ana Excel\'e yaz', title: 'Ana Excel\'i seçin; "MAAŞ SORGU UYAP" sütunu doldurulmuş bir kopyası iner. Aktif maaş yeşil, 2 aydan eski kırmızı' });
    g.anaYaz.addEventListener('click', function () { g.anaDosya.click(); });
    g.anaDosya.addEventListener('change', function () { if (g.anaDosya.files[0]) anaExceleYaz(g.anaDosya.files[0]).then(function () { g.anaDosya.value = ''; }); });
    g.temizle = el('button', { type: 'button', metin: 'Listeyi temizle' });
    g.tani = baglanti.taniKaydi ? el('button', { type: 'button', metin: 'Tanı kaydını indir', title: 'Biçimi henüz doğrulanmamış yanıtların alan adları; kişi ya da dosya bilgisi içermez' }) : null;
    if (g.tani) g.tani.addEventListener('click', function () {
      const url = URL.createObjectURL(new Blob([JSON.stringify(baglanti.taniKaydi(), null, 1)], { type: 'application/json' }));
      const a = el('a', { href: url, download: 'uyap-sorgu-tani.json' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
    g.baslat.addEventListener('click', function () { kuyruk.baslat(); ciz(); });
    g.duraklat.addEventListener('click', function () { kuyruk.duraklat(); g.neden.textContent = 'Başlanan dosya bitince duracak.'; });
    g.indir.addEventListener('click', indir);
    g.temizle.addEventListener('click', function () {
      if (!window.confirm('Listedeki dosyalar ve alınan sonuçlar silinsin mi? İndirmediğiniz sonuçlar kaybolur.')) return;
      if (kuyruk.temizle()) { depo.yaz(DURUM_ANAHTARI, kuyruk.veri()); ciz(); }
    });

    g.cubuk = el('div', { sinif: 'usp-cubuk-ic' });
    g.sayilar = el('p', { sinif: 'usp-sayilar' });
    g.neden = el('p', { sinif: 'usp-durum usp-neden', role: 'status' });
    g.tablo = el('table');

    [
      el('h2', { metin: 'UYAP Sorgu Aracı' }),
      g.baglanti,
      g.ortamNotu,
      el('fieldset', { sinif: 'usp-kalemler' }, [
        el('legend', { metin: 'Listede sorgu türü yazmıyorsa yapılacaklar' }),
        el('label', { sinif: 'usp-onay' }, [g.mal, 'Malvarlığı (hepsi ya da aşağıdan seçin)']),
        el('div', { sinif: 'usp-altkalem', role: 'group', 'aria-label': 'Malvarlığında bakılacaklar' }, MAL_SIRASI.map(function (k) { return el('label', { sinif: 'usp-onay' }, [g.kalem[k], K.KALEM_ADI[k]]); })),
        el('label', { sinif: 'usp-onay' }, [g.tebligat, 'Tebligat durumu (tebligat evrakı, barkod, iadede adres karşılaştırması)']),
        el('label', { sinif: 'usp-onay' }, [g.maas, 'Maaş haczi tebligatı (işverene giden müzekkerenin tebligatı: tebliğ, iade, yolda, e-tebliğ mazbatası)']),
        el('label', { sinif: 'usp-onay' }, [g.maascevap, 'Maaş haczi cevabı (işverenin müzekkereye cevap yazısı: kesinti yapılacak mı, sırada mı, borçlu işten ayrılmış mı; net maaş ve haciz sırası)']),
        el('label', { sinif: 'usp-onay' }, [g.avans, 'Avans iadesi (avans iade talebi gönderilmiş dosyada iade yapılmış mı: reddiyat makbuzu ve banka dekontu; kapalı dosyada da bakılır)']),
        el('label', { sinif: 'usp-onay' }, [g.kapanma, 'Kapanma kontrolü (borç ödenmiş mi, haciz isteme süresi doluyor mu)'])
      ].concat(YENI_SIRASI.map(function (k) { return el('label', { sinif: 'usp-onay' }, [g.yeni[k], YENI_ETIKET[k]]); }))),
      el('label', { sinif: 'usp-alan' }, ['Sorgu listesi (plan Excel\'i ya da Dosya No sütunu olan bir liste)', g.dosya]),
      g.yukDurum,
      el('div', { sinif: 'usp-ayarlar' }, [
        el('label', {}, ['İstekler arası bekleme (sn)', g.aralik]),
        el('label', {}, ['Günlük dosya tavanı', g.tavan]),
        el('label', { sinif: 'usp-onay' }, [g.ucretli, 'Aynı dosyada günde 5 sorgudan sonrasına izin ver (sorgu başına 5 TL)'])
      ]),
      el('div', { sinif: 'usp-dugmeler' }, [g.baslat, g.duraklat, g.indir, g.anaYaz, g.anaDosya, g.temizle, g.tani]),
      el('div', { sinif: 'usp-cubuk', role: 'progressbar', 'aria-label': 'İlerleme' }, [g.cubuk]),
      g.sayilar, g.neden,
      el('div', { sinif: 'usp-tablo' }, [g.tablo])
    ].forEach(function (x) { kok.appendChild(x); });
  }

  /* Aracın açıldığı yer: UYAP'ın kendi adresi mi, giriş sayfası mı, PTT sorgusu var mı (deneme bağlantısında yok sayılır) */
  function yer() { return typeof baglanti.ortam === 'function' ? baglanti.ortam() : null; }
  function baglantiYaz() {
    if (!g.baglanti) return;
    const y = yer(), giris = !!(y && y.girisSayfasi);
    const m = 'Bağlantı: ' + baglanti.ad + (SURUM ? ' · sürüm ' + SURUM : '') + (baglanti.hazir ? '' : '. ' + K.DURDURAN.ESLENMEDI) +
      (giris ? '. UYAP\'a henüz giriş yapılmamış: önce giriş yapın, sonra başlatın.' : '');
    const sinif = 'usp-baglanti ' + (baglanti.sahte || giris ? 'usp-uyari' : baglanti.hazir ? 'usp-iyi' : 'usp-hata');
    if (g.baglanti.textContent !== m) g.baglanti.textContent = m;
    if (g.baglanti.className !== sinif) g.baglanti.className = sinif;
    const not = y && y.uyap && !y.ptt
      ? 'Burası UYAP\'ın kendi adresi: PTT barkod sorgusu burada yok. "Tebligat durumu" ve "Maaş haczi tebligatı" sorgularında PTT ile giden tebligatın tebliğ ya da iade sonucu okunamaz; evrak, barkod ve dosyadaki mazbata tarihleri yazılır. "Kapanma kontrolü" de PTT\'nin tebliğ tarihini alamaz; haciz isteme süresini en eski tebligat evrakının tarihinden hesaplar. Bu sonuçlar için aynı listeyi İmza Pro\'da yeniden yükleyin: PTT\'siz kalan tebligat sorguları orada aynı gün içinde de yeniden yapılır. Öteki sorgular iki yerde aynıdır.'
      : '';
    if (g.ortamNotu && g.ortamNotu.textContent !== not) g.ortamNotu.textContent = not;
  }

  function ayarDegisti() {
    const a = kuyruk.ayarla({ aralikSn: g.aralik.value, gunlukTavan: g.tavan.value, ucretliIzin: g.ucretli.checked });
    depo.yaz(AYAR_ANAHTARI, a);
    ciz();
  }

  async function dosyaYukle(dosya) {
    try {
      const sayfalar = await O.oku(await dosya.arrayBuffer(), dosya.name);
      const sirali = sayfalar.slice().sort(function (a, b) { return (b.ad === 'Bugünün Sorguları' ? 1 : 0) - (a.ad === 'Bugünün Sorguları' ? 1 : 0); });
      const kalemler = seciliKalemler();
      if (!kalemler.length) { g.yukDurum.textContent = 'Önce yapılacak sorgulardan en az birini işaretleyin.'; g.yukDurum.className = 'usp-durum usp-hata'; return; }
      let c = null, okunamayan = null;
      for (const s of sirali) {
        const x = K.isleriCikar(s.satirlar || [], kalemler);
        x.sayfa = s.ad;
        if (x.isler.length) { c = x; break; }
        if (x.bicimsiz && (!okunamayan || x.bicimsiz > okunamayan.bicimsiz)) okunamayan = x;
      }
      if (!c) {
        /* Sütun bulundu ama içindeki değerler numara değil: hangi sütuna bakıldığı ve ne okunduğu söylenir */
        g.yukDurum.textContent = okunamayan
          ? '"' + dosya.name + '": ' + okunamayan.sutun.no + ' sütunundaki değerler yıl/sıra biçiminde değil (okunan örnek: "' + okunamayan.ornek + '"). Dosya numaraları 2024/12345 gibi yazılı olmalı.'
          : '"' + dosya.name + '" içinde dosya numarası (2024/12345 gibi) olan bir sütun bulunamadı.';
        g.yukDurum.className = 'usp-durum usp-hata';
        return;
      }
      let ek = ' Dosya numarası ' + c.sutun.no + ' sütunundan' + (c.sutun.daire ? ', daire ' + c.sutun.daire + ' sütunundan' : c.sutun.daireHucreden ? ', daire aynı hücreden' : '') + ' okundu.';
      if (c.bicimsiz) ek += ' ' + sayi(c.bicimsiz) + ' satırın dosya numarası yıl/sıra biçiminde değil, eklenmedi (okunan örnek: "' + c.ornek + '").';
      if (c.tarihten) ek += ' ' + sayi(c.tarihten) + ' dosya numarasını Excel tarihe çevirmiş; ' + c.tarihOrnek + ' gibi okundu, kontrol edin.';
      if (!c.sutun.daire && !c.sutun.daireHucreden) ek += ' Listede icra dairesi sütunu bulunamadı: daire olmadan dosya aranamaz.';
      if (c.turVar) ek += ' Listede "Sorgu Türü" sütunu var: yapılacak sorgular oradan alındı, kutular yalnız türü boş satırlarda geçerli.';
      if (c.sutun.talep && c.isler.some(function (i) { return i.kalemler.indexOf('avans') !== -1; })) ek += ' Avans iade talebinin tarihi ' + c.sutun.talep + ' sütunundan okundu; talep evrakı dosyada bulunamazsa bu tarih kullanılır.';
      listeEkle(c.isler, '"' + c.sayfa + '" sayfasından ', c.atlanan, ek);
    } catch (e) {
      g.yukDurum.textContent = e && e.message ? e.message : 'Dosya okunamadı.';
      g.yukDurum.className = 'usp-durum usp-hata';
    }
  }

  function listeEkle(isler, onEk, atlanan, sonEk) {
    const r = kuyruk.yukle(isler);
    depo.yaz(DURUM_ANAHTARI, kuyruk.veri());
    g.yukDurum.textContent = (onEk || '') + sayi(r.eklenen) + ' dosya sıraya eklendi.' +
      (r.ekSorgu ? ' Bunların ' + sayi(r.ekSorgu) + ' tanesi bugün sorgulanmış dosya: yalnız yeni seçilen sorgular yapılacak, alınmış sonuçlar duruyor.' : '') +
      (r.pttYeniden ? ' ' + sayi(r.pttYeniden) + ' dosyanın tebligat sonucu bugün UYAP\'ın kendi adresinde PTT sorgusu yapılamadan alınmıştı: tebligat sorguları burada PTT ile yeniden yapılacak, öteki sonuçlar duruyor.' : '') +
      (r.bugunYapilmis ? ' ' + sayi(r.bugunYapilmis) + ' dosya bugün aynı sorguyla zaten sorgulandığı için eklenmedi.' : '') +
      (atlanan ? ' Dosya numarası olmayan ' + sayi(atlanan) + ' satır atlandı.' : '') + (sonEk || '');
    g.yukDurum.className = 'usp-durum';
    ciz();
  }

  async function indir() {
    /* Maaş haczi tebligatı, maaş haczi cevabı ya da avans iadesi sorgulandıysa ayrıntısı ayrı sayfadadır; liste yalnız o sorgulardan oluşuyorsa o sayfa öndedir */
    const sayfalar = kuyruk.sonucSayfalari(baglanti.sahte);
    if (!sayfalar.some(function (s) { return s.satirlar.length >= 2; })) return;
    const b = await Y.bayt(sayfalar, { paylasimliMetin: true });
    kaydet(b, sayfalar[0].ad + ' ' + kuyruk.durum().gun + (baglanti.sahte ? ' (SAHTE)' : '') + '.xlsx');
  }

  async function anaExceleYaz(dosya) {
    try {
      g.yukDurum.className = 'usp-durum'; g.yukDurum.textContent = 'Ana Excel yazılıyor...';
      const r = await A.doldur(await dosya.arrayBuffer(), dosya.name, kuyruk.veri().isler, K.anahtar, kuyruk.durum().gun);
      kaydet(r.bayt, dosya.name.replace(/\.xlsx$/i, '') + ' - Maaş Sorgu ' + kuyruk.durum().gun + (baglanti.sahte ? ' (SAHTE)' : '') + '.xlsx');
      g.yukDurum.textContent = '"' + r.sayfa + '" sayfasına yazıldı: aktif maaş (yeşil) ' + sayi(r.sayi.yesil) + ', aktif maaş yok (kırmızı) ' + sayi(r.sayi.kirmizi) + ', sorgulanamayan ya da elle bakılacak (renksiz) ' + sayi(r.sayi.renksiz) + ' satır.' +
        (r.sayi.korunan ? ' ' + sayi(r.sayi.korunan) + ' dolu hücre korundu.' : '') + (r.sayi.eslesmeyen ? ' Sorgulanan ' + sayi(r.sayi.eslesmeyen) + ' dosya bu Excel\'de bulunamadı.' : '');
    } catch (e) {
      g.yukDurum.textContent = e && e.message ? e.message : 'Ana Excel yazılamadı.';
      g.yukDurum.className = 'usp-durum usp-hata';
    }
  }

  function kaydet(b, ad) {
    const url = URL.createObjectURL(new Blob([b], { type: Y.MIME }));
    const a = el('a', { href: url, download: ad });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function ciz() {
    const s = kuyruk.durum(), a = kuyruk.ayar();
    baglantiYaz();
    if (document.activeElement !== g.aralik) g.aralik.value = String(a.aralikSn);
    if (document.activeElement !== g.tavan) g.tavan.value = String(a.gunlukTavan);
    g.ucretli.checked = a.ucretliIzin;
    const biten = s.toplam - s.bekliyor;
    g.cubuk.style.width = (s.toplam ? Math.round(biten / s.toplam * 100) : 0) + '%';
    g.sayilar.textContent = s.toplam
      ? sayi(biten) + ' / ' + sayi(s.toplam) + ' dosya · tamam ' + sayi(s.tamam) + ' · kısmi ' + sayi(s.kismi) + ' · hata ' + sayi(s.hata) +
        ' · bulunamadı ' + sayi(s.bulunamadi) + ' · atlandı ' + sayi(s.atlandi) + ' · kapalı ' + sayi(s.kapali) + (baglanti.istekSayisi ? ' · bu sayfada ' + sayi(baglanti.istekSayisi()) + ' istek' : '') + (s.bekliyor ? ' · kalan yaklaşık ' + sure(s.tahminiSn) : '')
      : 'Sırada dosya yok.';
    if (s.calisiyor) g.neden.textContent = 'Çalışıyor: ' + s.sonIs;
    else if (s.durmaNedeni) g.neden.textContent = s.durmaNedeni;
    else if (s.toplam && !s.bekliyor) g.neden.textContent = 'Liste bitti.';
    else g.neden.textContent = '';
    g.neden.className = 'usp-durum usp-neden' + (!s.calisiyor && s.durmaNedeni && s.durmaNedeni !== 'Duraklatıldı.' ? ' usp-hata' : '');
    g.baslat.textContent = biten && s.bekliyor ? 'Sürdür' : 'Başlat';
    g.baslat.disabled = s.calisiyor || !s.bekliyor || !baglanti.hazir;
    g.duraklat.disabled = !s.calisiyor;
    g.indir.disabled = !biten;
    g.anaYaz.disabled = !kuyruk.veri().isler.some(function (i) { return i.sonuc && (i.sonuc.sgk || i.sonuc.kamu); });
    g.temizle.disabled = s.calisiyor || !s.toplam;
    g.dosya.disabled = s.calisiyor;

    const son = kuyruk.veri().isler.filter(function (i) { return i.durum !== 'bekliyor'; }).slice(-6).reverse();
    g.tablo.textContent = '';
    if (!son.length) return;
    const AD = { tamam: 'Tamam', kismi: 'Kısmi', hata: 'Hata', bulunamadi: 'Bulunamadı', atlandi: 'Atlandı', kapali: 'Kapalı' };
    g.tablo.appendChild(el('thead', {}, [el('tr', {}, ['Dosya', 'Durum', 'Sonuç'].map(function (b) { return el('th', { metin: b, scope: 'col' }); }))]));
    const govde = el('tbody');
    son.forEach(function (i) {
      const parca = [];
      const mallar = ['arac', 'tapu', 'sgk', 'banka'].filter(function (k) { return i.sonuc[k]; });
      const varlar = mallar.filter(function (k) { return i.sonuc[k].deger === 'var'; }).map(function (k) { return K.KALEM_ADI[k]; });
      /* Malvarlığının yalnız bir kısmı sorgulandıysa "malvarlığı yok" denmez, sorgulanan kalem adıyla yazılır */
      if (mallar.length) parca.push(varlar.length ? 'Malvarlığı var: ' + varlar.join(', ') : mallar.length === K.MAL_KALEMLERI.length ? 'Malvarlığı yok' : mallar.map(function (k) { return K.KALEM_ADI[k]; }).join(', ') + ' yok');
      ['tebligat', 'maas', 'maascevap', 'avans', 'kapanma', 'adres', 'safahat'].forEach(function (k) { if (i.sonuc[k] && i.sonuc[k].ozet) parca.push((k === 'maas' ? 'Maaş haczi tebligatı: ' : k === 'maascevap' ? 'Maaş haczi cevabı: ' : '') + i.sonuc[k].ozet); });
      ['kamu', 'firma', 'alacakli', 'hacizler', 'kesinlesme'].forEach(function (k) {
        const r = i.sonuc[k];
        if (r && r.ozet) parca.push((k === 'hacizler' ? 'Hacizler: ' : r.deger !== 'var' ? '' : k === 'firma' ? 'Firma: ' : k === 'alacakli' ? 'Alacaklı olduğu dosya: ' : '') + r.ozet);
      });
      if (i.sonuc.tebligat && i.sonuc.tebligat.ek && i.sonuc.tebligat.ek.onerilenIs) parca.push('Önerilen iş: ' + i.sonuc.tebligat.ek.onerilenIs);
      govde.appendChild(el('tr', {}, [
        el('td', { metin: (i.daire ? i.daire + ' ' : '') + i.dosyaNo }),
        el('td', { metin: AD[i.durum] || i.durum }),
        el('td', { metin: parca.concat(i.dosyaDurumu ? [i.dosyaDurumu] : []).concat(i.not ? [i.not] : []).join(' · ') })
      ]));
    });
    g.tablo.appendChild(govde);
  }

  async function basla() {
    const kayitliAyar = await depo.oku(AYAR_ANAHTARI), kayitliDurum = await depo.oku(DURUM_ANAHTARI), kayitliSecim = await depo.oku(KALEM_ANAHTARI);
    if (kayitliSecim && typeof kayitliSecim === 'object') secim = secimOku(kayitliSecim);
    kuyruk = K.olustur({
      adaptor: baglanti, ayar: kayitliAyar || {}, durum: kayitliDurum || undefined, enAzAralik: EN_AZ_ARALIK,
      kaydet: function (d) { return depo.yaz(DURUM_ANAHTARI, d); },
      bildir: function () { ciz(); }
    });
    kur();
    ciz();
    window.UyapSorguPaneli = { listeEkle: function (isler) { listeEkle(isler, '', 0); }, dosyaYukle: dosyaYukle, kuyruk: kuyruk, baglanti: baglanti };
  }
  basla();
})();



  panel();
})();
